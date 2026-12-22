// Large and earthquake-prone cities for "Near a place": name, country, latitude, longitude.
// Coordinates are to about a tenth of a degree, plenty for a 300 km circle.
window.CITIES = `
Tokyo|Japan|35.68|139.69
Osaka|Japan|34.69|135.50
Nagoya|Japan|35.18|136.91
Sendai|Japan|38.27|140.87
Sapporo|Japan|43.06|141.35
Fukuoka|Japan|33.59|130.40
Kumamoto|Japan|32.80|130.71
Kanazawa|Japan|36.56|136.66
Naha|Japan|26.21|127.68
Seoul|South Korea|37.57|126.98
Busan|South Korea|35.18|129.08
Pyongyang|North Korea|39.04|125.76
Beijing|China|39.90|116.41
Shanghai|China|31.23|121.47
Guangzhou|China|23.13|113.26
Shenzhen|China|22.54|114.06
Chengdu|China|30.57|104.07
Chongqing|China|29.56|106.55
Kunming|China|25.04|102.71
Xi'an|China|34.34|108.94
Lanzhou|China|36.06|103.83
Urumqi|China|43.83|87.62
Lhasa|China|29.65|91.14
Tangshan|China|39.63|118.18
Hong Kong|China|22.32|114.17
Taipei|Taiwan|25.03|121.57
Hualien|Taiwan|23.98|121.60
Kaohsiung|Taiwan|22.63|120.30
Ulaanbaatar|Mongolia|47.89|106.91
Manila|Philippines|14.60|120.98
Cebu|Philippines|10.32|123.89
Davao|Philippines|7.19|125.46
Baguio|Philippines|16.40|120.60
Hanoi|Vietnam|21.03|105.85
Ho Chi Minh City|Vietnam|10.82|106.63
Vientiane|Laos|17.98|102.63
Phnom Penh|Cambodia|11.56|104.92
Bangkok|Thailand|13.76|100.50
Chiang Mai|Thailand|18.79|98.99
Phuket|Thailand|7.88|98.39
Yangon|Myanmar|16.84|96.17
Mandalay|Myanmar|21.96|96.09
Naypyidaw|Myanmar|19.75|96.10
Sagaing|Myanmar|21.88|95.98
Taunggyi|Myanmar|20.78|97.04
Sittwe|Myanmar|20.15|92.90
Myitkyina|Myanmar|25.38|97.40
Mawlamyine|Myanmar|16.49|97.63
Kuala Lumpur|Malaysia|3.14|101.69
Kota Kinabalu|Malaysia|5.98|116.07
Singapore|Singapore|1.35|103.82
Bandar Seri Begawan|Brunei|4.90|114.94
Jakarta|Indonesia|-6.21|106.85
Bandung|Indonesia|-6.92|107.61
Yogyakarta|Indonesia|-7.80|110.37
Surabaya|Indonesia|-7.26|112.75
Denpasar|Indonesia|-8.65|115.22
Mataram|Indonesia|-8.58|116.12
Banda Aceh|Indonesia|5.55|95.32
Medan|Indonesia|3.60|98.67
Padang|Indonesia|-0.95|100.35
Bengkulu|Indonesia|-3.80|102.27
Makassar|Indonesia|-5.15|119.43
Palu|Indonesia|-0.90|119.87
Manado|Indonesia|1.47|124.84
Ambon|Indonesia|-3.70|128.18
Jayapura|Indonesia|-2.53|140.72
Dili|Timor-Leste|-8.56|125.57
Dhaka|Bangladesh|23.81|90.41
Chittagong|Bangladesh|22.36|91.78
Delhi|India|28.61|77.21
Mumbai|India|19.08|72.88
Kolkata|India|22.57|88.36
Chennai|India|13.08|80.27
Bengaluru|India|12.97|77.59
Hyderabad|India|17.39|78.49
Guwahati|India|26.14|91.74
Imphal|India|24.82|93.94
Srinagar|India|34.08|74.80
Bhuj|India|23.24|69.67
Port Blair|India|11.62|92.73
Colombo|Sri Lanka|6.93|79.85
Male|Maldives|4.18|73.51
Kathmandu|Nepal|27.72|85.32
Pokhara|Nepal|28.21|83.99
Thimphu|Bhutan|27.47|89.64
Karachi|Pakistan|24.86|67.00
Lahore|Pakistan|31.55|74.34
Islamabad|Pakistan|33.68|73.05
Quetta|Pakistan|30.18|66.98
Peshawar|Pakistan|34.01|71.58
Kabul|Afghanistan|34.56|69.21
Herat|Afghanistan|34.35|62.20
Jalalabad|Afghanistan|34.43|70.45
Tehran|Iran|35.69|51.39
Tabriz|Iran|38.08|46.29
Bam|Iran|29.11|58.36
Shiraz|Iran|29.59|52.58
Mashhad|Iran|36.26|59.62
Baghdad|Iraq|33.31|44.37
Sulaymaniyah|Iraq|35.56|45.44
Kuwait City|Kuwait|29.38|47.98
Riyadh|Saudi Arabia|24.71|46.68
Jeddah|Saudi Arabia|21.49|39.19
Dubai|United Arab Emirates|25.20|55.27
Doha|Qatar|25.29|51.53
Muscat|Oman|23.59|58.41
Sanaa|Yemen|15.37|44.19
Damascus|Syria|33.51|36.28
Aleppo|Syria|36.20|37.13
Beirut|Lebanon|33.89|35.50
Amman|Jordan|31.95|35.93
Jerusalem||31.77|35.21
Tel Aviv|Israel|32.09|34.78
Istanbul|Türkiye|41.01|28.98
Ankara|Türkiye|39.93|32.86
Izmir|Türkiye|38.42|27.14
Antakya|Türkiye|36.20|36.16
Gaziantep|Türkiye|37.07|37.38
Kahramanmaraş|Türkiye|37.58|36.93
Van|Türkiye|38.50|43.38
Nicosia|Cyprus|35.19|33.38
Tbilisi|Georgia|41.72|44.83
Yerevan|Armenia|40.18|44.51
Gyumri|Armenia|40.79|43.85
Baku|Azerbaijan|40.41|49.87
Tashkent|Uzbekistan|41.30|69.24
Samarkand|Uzbekistan|39.65|66.96
Almaty|Kazakhstan|43.24|76.89
Bishkek|Kyrgyzstan|42.87|74.59
Dushanbe|Tajikistan|38.56|68.79
Ashgabat|Turkmenistan|37.96|58.33
Moscow|Russia|55.76|37.62
Petropavlovsk-Kamchatsky|Russia|53.02|158.65
Yuzhno-Sakhalinsk|Russia|46.96|142.73
Irkutsk|Russia|52.29|104.28
Athens|Greece|37.98|23.73
Thessaloniki|Greece|40.64|22.94
Patras|Greece|38.25|21.73
Heraklion|Greece|35.34|25.13
Rome|Italy|41.90|12.50
Naples|Italy|40.85|14.27
L'Aquila|Italy|42.35|13.40
Messina|Italy|38.19|15.55
Catania|Italy|37.50|15.09
Milan|Italy|45.46|9.19
Bologna|Italy|44.49|11.34
Tirana|Albania|41.33|19.82
Skopje|North Macedonia|42.00|21.43
Pristina|Kosovo|42.66|21.17
Podgorica|Montenegro|42.44|19.26
Sarajevo|Bosnia and Herzegovina|43.86|18.41
Zagreb|Croatia|45.81|15.98
Ljubljana|Slovenia|46.06|14.51
Belgrade|Serbia|44.79|20.45
Bucharest|Romania|44.43|26.10
Sofia|Bulgaria|42.70|23.32
Budapest|Hungary|47.50|19.04
Vienna|Austria|48.21|16.37
Zurich|Switzerland|47.38|8.54
Paris|France|48.86|2.35
Nice|France|43.70|7.27
Berlin|Germany|52.52|13.41
Cologne|Germany|50.94|6.96
Warsaw|Poland|52.23|21.01
Kyiv|Ukraine|50.45|30.52
Amsterdam|Netherlands|52.37|4.90
London|United Kingdom|51.51|-0.13
Madrid|Spain|40.42|-3.70
Barcelona|Spain|41.39|2.17
Granada|Spain|37.18|-3.60
Lisbon|Portugal|38.72|-9.14
Ponta Delgada|Portugal|37.74|-25.67
Stockholm|Sweden|59.33|18.07
Oslo|Norway|59.91|10.75
Reykjavik|Iceland|64.15|-21.94
Algiers|Algeria|36.75|3.06
Tunis|Tunisia|36.81|10.18
Rabat|Morocco|34.02|-6.84
Marrakesh|Morocco|31.63|-7.99
Agadir|Morocco|30.43|-9.60
Tripoli|Libya|32.89|13.19
Cairo|Egypt|30.04|31.24
Khartoum|Sudan|15.50|32.56
Addis Ababa|Ethiopia|9.03|38.74
Asmara|Eritrea|15.32|38.93
Djibouti|Djibouti|11.59|43.15
Mogadishu|Somalia|2.05|45.32
Nairobi|Kenya|-1.29|36.82
Kampala|Uganda|0.35|32.58
Kigali|Rwanda|-1.94|30.06
Bujumbura|Burundi|-3.38|29.36
Goma|Democratic Republic of the Congo|-1.68|29.22
Kinshasa|Democratic Republic of the Congo|-4.44|15.27
Dar es Salaam|Tanzania|-6.79|39.21
Dodoma|Tanzania|-6.16|35.75
Lilongwe|Malawi|-13.96|33.77
Lusaka|Zambia|-15.39|28.32
Harare|Zimbabwe|-17.83|31.05
Maputo|Mozambique|-25.97|32.57
Antananarivo|Madagascar|-18.88|47.51
Johannesburg|South Africa|-26.20|28.05
Cape Town|South Africa|-33.92|18.42
Lagos|Nigeria|6.52|3.38
Accra|Ghana|5.60|-0.19
Los Angeles|United States|34.05|-118.24
San Francisco|United States|37.77|-122.42
San Diego|United States|32.72|-117.16
Sacramento|United States|38.58|-121.49
Seattle|United States|47.61|-122.33
Portland|United States|45.52|-122.68
Salt Lake City|United States|40.76|-111.89
Las Vegas|United States|36.17|-115.14
Reno|United States|39.53|-119.81
Phoenix|United States|33.45|-112.07
Denver|United States|39.74|-104.99
Oklahoma City|United States|35.47|-97.52
Dallas|United States|32.78|-96.80
Houston|United States|29.76|-95.37
Memphis|United States|35.15|-90.05
St. Louis|United States|38.63|-90.20
Chicago|United States|41.88|-87.63
New York|United States|40.71|-74.01
Washington|United States|38.91|-77.04
Charleston|United States|32.78|-79.93
Miami|United States|25.76|-80.19
Anchorage|United States|61.22|-149.90
Fairbanks|United States|64.84|-147.72
Honolulu|United States|21.31|-157.86
Hilo|United States|19.72|-155.08
San Juan|Puerto Rico|18.47|-66.11
Vancouver|Canada|49.28|-123.12
Victoria|Canada|48.43|-123.37
Toronto|Canada|43.65|-79.38
Montreal|Canada|45.50|-73.57
Mexico City|Mexico|19.43|-99.13
Acapulco|Mexico|16.86|-99.88
Oaxaca|Mexico|17.07|-96.73
Guadalajara|Mexico|20.67|-103.35
Tijuana|Mexico|32.51|-117.04
Puebla|Mexico|19.04|-98.21
Tuxtla Gutiérrez|Mexico|16.75|-93.12
Guatemala City|Guatemala|14.63|-90.51
San Salvador|El Salvador|13.69|-89.22
Tegucigalpa|Honduras|14.07|-87.19
Managua|Nicaragua|12.11|-86.24
San José|Costa Rica|9.93|-84.08
Panama City|Panama|8.98|-79.52
Havana|Cuba|23.11|-82.37
Santiago de Cuba|Cuba|20.02|-75.82
Kingston|Jamaica|17.97|-76.79
Port-au-Prince|Haiti|18.54|-72.34
Santo Domingo|Dominican Republic|18.49|-69.93
Port of Spain|Trinidad and Tobago|10.65|-61.51
Caracas|Venezuela|10.48|-66.90
Bogotá|Colombia|4.71|-74.07
Medellín|Colombia|6.24|-75.58
Cali|Colombia|3.45|-76.53
Quito|Ecuador|-0.18|-78.47
Guayaquil|Ecuador|-2.17|-79.92
Lima|Peru|-12.05|-77.04
Arequipa|Peru|-16.41|-71.54
Cusco|Peru|-13.53|-71.97
La Paz|Bolivia|-16.49|-68.12
Santiago|Chile|-33.45|-70.67
Valparaíso|Chile|-33.05|-71.61
Concepción|Chile|-36.83|-73.05
Valdivia|Chile|-39.81|-73.24
Antofagasta|Chile|-23.65|-70.40
Iquique|Chile|-20.21|-70.15
Buenos Aires|Argentina|-34.60|-58.38
Mendoza|Argentina|-32.89|-68.84
San Juan|Argentina|-31.54|-68.53
São Paulo|Brazil|-23.55|-46.63
Rio de Janeiro|Brazil|-22.91|-43.17
Montevideo|Uruguay|-34.90|-56.16
Asunción|Paraguay|-25.26|-57.58
Sydney|Australia|-33.87|151.21
Melbourne|Australia|-37.81|144.96
Perth|Australia|-31.95|115.86
Darwin|Australia|-12.46|130.84
Wellington|New Zealand|-41.29|174.78
Auckland|New Zealand|-36.85|174.76
Christchurch|New Zealand|-43.53|172.64
Napier|New Zealand|-39.49|176.91
Port Moresby|Papua New Guinea|-9.44|147.18
Lae|Papua New Guinea|-6.72|147.00
Rabaul|Papua New Guinea|-4.20|152.17
Honiara|Solomon Islands|-9.43|159.95
Port Vila|Vanuatu|-17.73|168.32
Nouméa|New Caledonia|-22.27|166.44
Suva|Fiji|-18.14|178.44
Nuku'alofa|Tonga|-21.14|-175.20
Apia|Samoa|-13.83|-171.77
Hagåtña|Guam|13.48|144.75
`.trim().split("\n").map((line) => {
  const [name, country, lat, lon] = line.split("|");
  return { name: country ? `${name}, ${country}` : name, lat: Number(lat), lon: Number(lon) };
});
