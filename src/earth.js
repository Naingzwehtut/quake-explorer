// Realistic Earth, drawn on the GPU to line up exactly with d3.geoOrthographic.
// createEarth(canvas, onReady) returns { draw, done }, or null when WebGL 2 is missing.
// draw() returns false until the imagery has arrived.
const EARTH_VERTEX = `#version 300 es
in vec2 pos;
void main() { gl_Position = vec4(pos, 0.0, 1.0); }`;

const EARTH_FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 center;   // globe centre in device pixels, y up
uniform float radius;  // device pixels
uniform vec2 view;     // longitude, latitude facing the viewer
uniform vec3 sun;      // unit vector in earth space
uniform sampler2D dayMap, nightMap, heightMap;
out vec4 color;
const float PI = 3.14159265;

void main() {
  vec2 p = (gl_FragCoord.xy - center) / radius;
  float r = length(p);
  float cl = cos(view.x), sl = sin(view.x), cp = cos(view.y), sp = sin(view.y);
  vec3 east = vec3(-sl, cl, 0.0);
  vec3 north = vec3(-sp * cl, -sp * sl, cp);
  vec3 front = vec3(cp * cl, cp * sl, sp);

  // Air glow just outside the globe, brighter on the sunlit side.
  vec2 edge = p / max(r, 1e-4);
  float lit = smoothstep(-0.5, 0.7, dot(edge.x * east + edge.y * north, sun));
  float glow = exp(-max(r - 1.0, 0.0) * 34.0) * (0.10 + 0.55 * lit);
  vec4 sky = vec4(vec3(0.30, 0.56, 1.0) * glow, glow);

  float inside = 1.0 - smoothstep(1.0 - 1.0 / radius, 1.0 + 1.0 / radius, r);
  if (inside <= 0.0) { color = sky; return; }

  float z = sqrt(max(0.0, 1.0 - r * r));
  vec3 n = normalize(p.x * east + p.y * north + z * front);
  float lon = atan(n.y, n.x), lat = asin(clamp(n.z, -1.0, 1.0));
  vec2 uv = vec2(lon / (2.0 * PI) + 0.5, 0.5 - lat / PI);

  // Longitude jumps at the date line; use whichever gradient has no jump.
  float u2 = fract(uv.x + 0.5);
  vec2 dx = dFdx(uv), dy = dFdy(uv);
  float ax = dFdx(u2), ay = dFdy(u2);
  if (abs(ax) < abs(dx.x)) dx.x = ax;
  if (abs(ay) < abs(dy.x)) dy.x = ay;

  vec3 day = pow(textureGrad(dayMap, uv, dx, dy).rgb, vec3(2.2));
  vec3 night = textureGrad(nightMap, uv, dx, dy).rgb;
  // Keep the city lights but drop the blue moonlit sea and ice.
  vec3 lights = pow(night, vec3(2.2)) * smoothstep(0.18, 0.5, night.r);

  // Tilt the surface by the terrain so mountains catch the light.
  vec2 t = 1.0 / vec2(textureSize(heightMap, 0));
  float hE = textureGrad(heightMap, uv + vec2(t.x, 0.0), dx, dy).r - textureGrad(heightMap, uv - vec2(t.x, 0.0), dx, dy).r;
  float hN = textureGrad(heightMap, uv - vec2(0.0, t.y), dx, dy).r - textureGrad(heightMap, uv + vec2(0.0, t.y), dx, dy).r;
  vec3 e = vec3(-sin(lon), cos(lon), 0.0);
  vec3 bumped = normalize(n - 2.2 * (hE * e + hN * cross(n, e)));

  float s = dot(n, sun);
  float daylight = smoothstep(-0.12, 0.22, s);
  float shade = max(dot(bumped, sun), 0.0);
  vec3 c = day * (0.2 + daylight * (0.35 + 1.25 * shade));
  c += lights * vec3(1.0, 0.84, 0.6) * 1.5 * (1.0 - daylight);

  // Sun glint on open water.
  float water = smoothstep(0.02, 0.10, day.b - day.r) * (1.0 - smoothstep(0.15, 0.4, day.r));
  c += water * daylight * vec3(1.0, 0.92, 0.78) * 0.14 * pow(max(dot(n, normalize(sun + front)), 0.0), 60.0);

  // Haze towards the rim.
  float rim = pow(1.0 - z, 3.0);
  c = mix(c, vec3(0.16, 0.38, 0.85), rim * (0.12 + 0.6 * daylight));

  c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
  color = mix(sky, vec4(c, 1.0), inside);
}`;

// Large files are fetched this way so the page doesn't wait for them. A script
// tag is used because fetch can't read local files.
function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.onload = resolve;
    script.onerror = () => reject(new Error(`${src} failed to load`));
    document.head.append(script);
  });
}

function createEarth(canvas, onReady) {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true });
  if (!gl) return null;

  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, EARTH_VERTEX], [gl.FRAGMENT_SHADER, EARTH_FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error(gl.getShaderInfoLog(shader));
      return null;
    }
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error(gl.getProgramInfoLog(program));
    return null;
  }
  gl.useProgram(program);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const pos = gl.getAttribLocation(program, "pos");
  gl.enableVertexAttribArray(pos);
  gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
  const at = (name) => gl.getUniformLocation(program, name);
  const u = { center: at("center"), radius: at("radius"), view: at("view"), sun: at("sun") };

  let ready = false;
  const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
  const done = loadScript("data/earth.js").then(() => Promise.all(Object.entries({
    dayMap: EARTH.day, nightMap: EARTH.night, heightMap: EARTH.height,
  }).map(async ([name, src], unit) => {
    const img = await createImageBitmap(await (await fetch(src)).blob()); // decodes off the main thread
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    gl.uniform1i(at(name), unit);
  }))).then(() => { ready = true; onReady(); }, (err) => console.error("Earth imagery failed to load, keeping the plain map:", err));

  const rad = Math.PI / 180;
  return {
    done,
    draw(projection, time, dpr) {
      if (!ready) return false;
      const [x, y] = projection.translate();
      const [l, p] = projection.rotate();
      const sun = sunAt(time).map((d) => d * rad);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(u.center, x * dpr, canvas.height - y * dpr);
      gl.uniform1f(u.radius, projection.scale() * dpr);
      gl.uniform2f(u.view, -l * rad, -p * rad);
      gl.uniform3f(u.sun, Math.cos(sun[1]) * Math.cos(sun[0]), Math.cos(sun[1]) * Math.sin(sun[0]), Math.sin(sun[1]));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return true;
    },
  };
}

// Longitude and latitude where the sun is overhead (good to about a degree or
// two of latitude and four of longitude, plenty for shading).
function sunAt(time) {
  const d = new Date(time);
  const hours = d.getUTCHours() + d.getUTCMinutes() / 60;
  const dayOfYear = (time - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5;
  return [(12 - hours) * 15, -23.44 * Math.cos((2 * Math.PI * (dayOfYear + 10)) / 365)];
}
