(function(){
// Equipos 2026 (Argentina). Formato: id|nombre|color1|color2|nivel(1-100). Los colores y niveles son aproximados.
// Planteles: se generan con nombres argentinos verosímiles; para datos reales usá import-squads.js (ver planteles/README.md).
const mk=s=>s.split('\n').map(l=>{const[id,name,c1,c2,r]=l.split('|');return{id,name,c1,c2,r:+r}});
const R1=`boca|Boca Juniors|#103f91|#f7c600|80
river|River Plate|#f4f4f4|#e30613|82
racing|Racing Club|#7fb3e0|#ffffff|77
independiente|Independiente|#d1001f|#ffffff|74
sanlorenzo|San Lorenzo|#0a2a5e|#c8102e|72
estudiantes|Estudiantes (LP)|#d81e2b|#ffffff|77
velez|Vélez|#ffffff|#00529b|75
talleres|Talleres (C)|#0b2a5a|#ffffff|76
lanus|Lanús|#8a1538|#ffffff|74
rosario|Rosario Central|#1e4fa3|#f7c600|75
huracan|Huracán|#ffffff|#d1001f|73
belgrano|Belgrano|#6fb7e9|#ffffff|73
argentinos|Argentinos Jrs.|#d1001f|#ffffff|72
defensa|Defensa y J.|#f4d000|#0a7d3b|71
newells|Newell's|#d1001f|#111111|70
union|Unión (SF)|#d1001f|#ffffff|71
tigre|Tigre|#0b2a5a|#d1001f|70
platense|Platense|#6b3b1f|#ffffff|70
banfield|Banfield|#0a7d3b|#ffffff|69
gimnasia|Gimnasia (LP)|#0b2a5a|#ffffff|70
centralcba|Central Cba. (SdE)|#111111|#f4d000|69
rivadavia|Indep. Rivadavia|#1e4fa3|#ffffff|71
instituto|Instituto|#d1001f|#ffffff|68
atletico|Atl. Tucumán|#7fb3e0|#ffffff|68
barracas|Barracas Central|#d1001f|#ffffff|67
riestra|Dep. Riestra|#111111|#ffffff|66
sarmiento|Sarmiento (J)|#0a7d3b|#ffffff|66
gimnasiamza|Gimnasia (M)|#0b3d91|#ffffff|66
godoycruz|Godoy Cruz|#0b3d91|#ffffff|67
madryn|Dep. Madryn|#0b3d91|#ffffff|67`,R2=`agropecuario|Agropecuario|#1a8a3c|#ffffff|56
allboys|All Boys|#f4f4f4|#111111|58
almirantebrown|Alte. Brown|#f4d000|#111111|55
almagro|Almagro|#1e4fa3|#ffffff|58
atlanta|Atlanta|#f4d000|#1e4fa3|60
centralnorte|Central Norte|#111111|#ffffff|55
chaco|Chaco For Ever|#0a7d3b|#ffffff|56
chacarita|Chacarita Jrs.|#d1001f|#111111|59
colegiales|Colegiales|#0a7d3b|#ffffff|56
colon|Colón|#d1001f|#111111|63
defensoresbelgrano|Def. de Belgrano|#111111|#ffffff|55
maipu|Dep. Maipú|#d1001f|#ffffff|59
moron|Dep. Morón|#ffffff|#d1001f|56
estudiantesba|Estudiantes (BA)|#d1001f|#ffffff|55
ferro|Ferro|#0a7d3b|#ffffff|62
gimnasiajujuy|Gimnasia (J)|#ffffff|#0b2a5a|60
gimnasiatiro|Gimnasia y Tiro|#ffffff|#0b2a5a|56
losandes|Los Andes|#d1001f|#ffffff|57
mitre|Mitre (SdE)|#f4d000|#111111|58
patronato|Patronato|#d1001f|#111111|59
quilmes|Quilmes|#ffffff|#0b2a5a|59
racingcba|Racing (Cba.)|#7fb3e0|#ffffff|60
sanmartintuc|San Martín (T)|#d1001f|#ffffff|59
santelmo|San Telmo|#0b3d91|#ffffff|54
temperley|Temperley|#7fb3e0|#ffffff|57
tristansuarez|Tristán Suárez|#0b2a5a|#ffffff|57
midland|Midland|#0a7d3b|#111111|58
rafaela|Atl. Rafaela|#7fb3e0|#ffffff|58
sanmartinsj|San Martín (SJ)|#111111|#0a7d3b|61
ciudadbolivar|C. de Bolívar|#ffffff|#d1001f|54
aldosivi|Aldosivi|#f4d000|#0a7d3b|60
estudiantesrc|Estudiantes (RC)|#7fb3e0|#ffffff|60
arsenal|Arsenal|#7fb3e0|#d1001f|55
excursionistas|Excursionistas|#0b2a5a|#ffffff|55
sanmartinformosa|San Martín (F)|#d1001f|#ffffff|55
cipolletti|Cipolletti|#0b3d91|#ffffff|55`,R3=`argentinomerlo|Argentino (M)|#d1001f|#111111|50
argentinoquilmes|Argentino (Q)|#d1001f|#ffffff|47
brownadrogue|Brown (A)|#ffffff|#111111|52
liniers|Liniers|#0b3d91|#ffffff|47
comunicaciones|Comunicaciones|#0b2a5a|#d1001f|50
defensoresunidos|Def. Unidos|#0a7d3b|#111111|50
armenio|Dep. Armenio|#d1001f|#0b2a5a|47
camioneros|Camioneros|#0b3d91|#ffffff|46
laferrere|Laferrere|#0a7d3b|#ffffff|48
deportivomerlo|Dep. Merlo|#d1001f|#ffffff|48
docksud|Dock Sud|#0b2a5a|#f4d000|47
flandria|Flandria|#f4d000|#0b2a5a|50
realpilar|Real Pilar|#0b3d91|#ffffff|48
sanmartinburzaco|San Martín (B)|#0b2a5a|#ffffff|50
sportivoitaliano|Sp. Italiano|#0b3d91|#d1001f|50
talleresre|Talleres (RE)|#0b2a5a|#ffffff|50
villadalmine|Villa Dálmine|#6a2c91|#ffffff|51
villasancarlos|Villa S. Carlos|#0b3d91|#ffffff|48
acassuso|Acassuso|#ffffff|#0b3d91|50
nuevachicago|Nueva Chicago|#0a7d3b|#111111|50
sanmiguel|San Miguel|#0b3d91|#ffffff|50
lujan|Luján|#0b3d91|#ffffff|47
berazategui|Berazategui|#0a7d3b|#ffffff|47`,R4=`alem|L. N. Alem|#d1001f|#ffffff|42
mercedes|Mercedes|#f4d000|#111111|42
juventudunida|Juventud Unida|#0b3d91|#ffffff|41
estrelladelsur|Estrella d. Sur|#d1001f|#ffffff|40
argentinorosario|Argentino (R)|#0b2a5a|#ffffff|43
victorianoarenas|V. Arenas|#d1001f|#ffffff|40
sacachispas|Sacachispas|#d1001f|#ffffff|44
paraguayo|Dep. Paraguayo|#d1001f|#0b3d91|39
jjurquiza|J. J. Urquiza|#d1001f|#111111|40
cambaceres|Def. de Cambaceres|#0a7d3b|#ffffff|42
puertonuevo|Puerto Nuevo|#0b3d91|#ffffff|41
lugano|Lugano|#d1001f|#ffffff|42
centroespanol|Centro Español|#d1001f|#f4d000|41
atlas|Atlas|#d1001f|#ffffff|40
canuelas|Cañuelas|#f4d000|#111111|41
centralballester|Central Ballester|#0b3d91|#ffffff|40
centralcordobarosario|Central Cba. (R)|#111111|#ffffff|43
claypole|Claypole|#0b2a5a|#ffffff|41
espanol|Dep. Español|#d1001f|#f4d000|41
porvenir|El Porvenir|#111111|#ffffff|41
fenix|Fénix|#d1001f|#111111|42
lamadrid|Gral. Lamadrid|#0b2a5a|#ffffff|41
leones|Leones|#111111|#d1001f|43
sportivobarracas|Sp. Barracas|#0b2a5a|#ffffff|41
yupanqui|Yupanqui|#0b3d91|#ffffff|40
ituzaingo|Ituzaingó|#d1001f|#ffffff|43
uai|UAI Urquiza|#0b2a5a|#f4d000|43
barrancas|Barrancas|#0a7d3b|#ffffff|40`;
const R5=`nuevejulio|9 de Julio (R)|#1e4fa3|#ffffff|50
alvarado|Alvarado|#d1001f|#ffffff|52
atenas|Atenas (RC)|#7fb3e0|#ffffff|51
atsanmartinmza|Atl. San Martín (M)|#0b3d91|#ffffff|50
bmitre|Bartolomé Mitre|#f4d000|#0b2a5a|49
bocaunidos|Boca Unidos|#0b3d91|#f4d000|52
defbelgranovr|Def. Belgrano (VR)|#111111|#ffffff|49
rincon|Dep. Rincón|#d1001f|#ffffff|47
soldeamerica|Sol de América (F)|#d1001f|#ffffff|48
costabrava|Costa Brava|#d1001f|#111111|47
circulo|Círculo Deportivo|#d1001f|#ffffff|48
fadep|FADEP|#0b3d91|#ffffff|47
germinal|Germinal|#0b2a5a|#ffffff|49
gbrown|Guillermo Brown|#0b3d91|#ffffff|53
juventudsl|Juventud Unida (SL)|#d1001f|#ffffff|50
douglashaig|Douglas Haig|#d1001f|#111111|52
gimchivilcoy|Gimnasia (Chiv.)|#0b3d91|#ffffff|49
sarmientolb|Sarmiento (LB)|#0a7d3b|#ffffff|52
sportivobelgrano|Sp. Belgrano|#0a7d3b|#ffffff|50
huracanlh|Huracán (LH)|#ffffff|#d1001f|48
olimpo|Olimpo|#f4d000|#111111|53
antoniana|Juv. Antoniana|#d1001f|#ffffff|48
linqueno|El Linqueño|#0b3d91|#ffffff|47
indchivilcoy|Independiente (Ch.)|#d1001f|#ffffff|48
escobar|Escobar FC|#0b2a5a|#ffffff|47
gimcdu|Gimnasia (CdU)|#0b3d91|#ffffff|50
lasparejas|Sp. Las Parejas|#d1001f|#111111|50
vilelas|Def. P. Vilelas|#0a7d3b|#ffffff|47
argmontemaiz|Argentino (MM)|#0b3d91|#ffffff|48
kimberley|Kimberley|#ffffff|#0a7d3b|48
villamitre|Villa Mitre|#0a7d3b|#ffffff|52
guemes|Güemes|#111111|#ffffff|52
huracaniw|Huracán (IW)|#ffffff|#d1001f|47
juventudunidag|Juventud Unida (G)|#ffffff|#0082c6|47
pacificoga|Pacífico (GA)|#111111|#ffffff|47
zapla|Altos Hornos Zapla|#ffffff|#111111|48`;
const R6=`alumni|Alumni (LH)|#d1001f|#ffffff|38
atpilar|Atl. Pilar|#0b3d91|#ffffff|39
belgranozarate|Belgrano (Z)|#6fb7e9|#ffffff|38
bacity|Buenos Aires City|#0b2a5a|#f4d000|40
controlorientado|Control Orientado|#d1001f|#111111|37
defglew|Def. de Glew|#0a7d3b|#111111|39
metalurgico|Dep. Metalúrgico|#0b3d91|#f4d000|42
estrellaberisso|Estrella (Berisso)|#d1001f|#ffffff|39
everton|Everton (LP)|#1e4fa3|#ffffff|38
fcezeiza|FC Ezeiza|#0b3d91|#ffffff|41
juventudbernal|Juventud (Bernal)|#0b2a5a|#ffffff|38
mandarinas|Las Mandarinas|#f58220|#ffffff|37
hacoaj|Náutico Hacoaj|#0b3d91|#ffffff|39
sat|SAT|#d1001f|#ffffff|37
udprovincial|U. D. Provincial|#0a7d3b|#ffffff|36
uribelarrea|Uribelarrea FC|#0b3d91|#f4d000|37`;
const R7=`uy_nacional|Nacional (UY)|#ffffff|#1e4fa3|68
uy_penarol|Peñarol|#f4d000|#111111|68
uy_torque|Montevideo City Torque|#7fb3e0|#ffffff|58
uy_liverpool|Liverpool (UY)|#1e4fa3|#111111|58
uy_defensor|Defensor Sporting|#6b2a8a|#ffffff|57
uy_racing|Racing (UY)|#0a7d3b|#ffffff|55
uy_wanderers|Montevideo Wanderers|#111111|#ffffff|55
uy_maldonado|Deportivo Maldonado|#0b3d91|#ffffff|54
uy_albion|Albion|#0b3d91|#d1001f|52
uy_central|Central Español|#d1001f|#0a7d3b|51
uy_cerro|Cerro|#7fb3e0|#ffffff|51
uy_boston|Boston River|#0a7d3b|#f4d000|51
uy_juventud|Juventud (UY)|#d1001f|#ffffff|51
uy_plaza|Plaza Colonia|#ffffff|#0b3d91|51
uy_rentistas|Rentistas|#0b3d91|#d1001f|51
uy_colon|Colón (UY)|#036a25|#ed0b0d|51`,R8=`uy_danubio|Danubio|#ffffff|#111111|47
uy_cerrolargo|Cerro Largo|#0b3d91|#ffffff|47
uy_progreso|Progreso|#0b3d91|#f4d000|46
uy_riverplate|River Plate (UY)|#d1001f|#ffffff|47
uy_atenas|Atenas (UY)|#7fb3e0|#ffffff|46
uy_fenix|Fénix|#6b2a8a|#ffffff|45
uy_miramar|Miramar Misiones|#d1001f|#ffffff|45
uy_laluz|La Luz|#0d6139|#ffffff|44
uy_oriental|Oriental|#d1001f|#ffffff|44
uy_huracan|Huracán (UY)|#0b3d91|#ffffff|43
uy_tacuarembo|Tacuarembó|#0b3d91|#ffffff|43
uy_bellavista|Bella Vista|#faed01|#ffffff|43
uy_paysandu|Paysandú FC|#ffffff|#0b3d91|42
uy_bellaitalia|Bella Italia|#0057b6|#ffffff|42`,RX=`uy_cerrito|Cerrito|#f4d000|#0a7d3b|43
uy_uruguaymvd|Uruguay Montevideo|#ffffff|#0b3d91|44
uy_rampla|Rampla Juniors|#d1001f|#0a7d3b|46
uy_sudamerica|Sud América|#d1001f|#ffffff|43
uy_villaesp|Villa Española|#d1001f|#f4d000|43
uy_canadian|Canadian|#d1001f|#111111|42
uy_artigas|Artigas|#0b3d91|#ffffff|41
santamarina|Santamarina|#0b2a5a|#ffffff|53
sarmientores|Sarmiento (R)|#0a7d3b|#ffffff|49
soldemayo|Sol de Mayo|#0b2a5a|#ffffff|50
tucumancentral|Tucumán Central|#0a7d3b|#ffffff|48
muniz|Muñiz|#0a7d3b|#ffffff|39
alianzacc|Alianza (CC)|#6fb7e9|#111111|47
laishi|Mun. Laishí|#ffffff|#111111|47
mascherano|Acad. Mascherano|#111111|#ffffff|47
villacubas|Villa Cubas|#d1001f|#ffffff|47
pazjuniors|Gral. Paz Juniors|#0b3d91|#ffffff|46
racingolavarria|Racing (O)|#0b3d91|#ffffff|46
colonsj|Colón (SJ)|#d1001f|#ffffff|46
concepcionfc|Concepción FC|#111111|#ffffff|46
huracangoya|Huracán (Goya)|#6fb7e9|#ffffff|46
desamparados|Desamparados|#0a7d3b|#ffffff|46`;
const DIVS=[{id:'ar1',country:'Argentina',name:'Primera División',ok:true,teams:mk(R1)},{id:'ar2',country:'Argentina',name:'Primera Nacional',ok:true,teams:mk(R2)},
{id:'ar3',country:'Argentina',name:'Primera B Metropolitana',ok:true,teams:mk(R3)},
{id:'ar5',country:'Argentina',name:'Federal A',ok:true,teams:mk(R5)},
{id:'ar4',country:'Argentina',name:'Primera C',ok:true,teams:mk(R4)},
{id:'ar6',country:'Argentina',name:'Promocional Amateur',ok:true,teams:mk(R6)},
{id:'uy1',country:'Uruguay',name:'Primera División (Uruguay)',ok:true,teams:mk(R7)},{id:'uy2',country:'Uruguay',name:'Segunda División (Uruguay)',ok:true,teams:mk(R8)}];
DIVS.forEach(d=>d.teams.sort((x,y)=>x.name.localeCompare(y.name,'es')));   // todos los clubes de cada división, en orden alfabético
// Registro de ligas (selector "Liga:" de Nueva carrera). Para sumar una liga nueva: agregar sus divisiones en DIVS (con country) y una entrada acá.
// order = categorías de arriba a abajo · cup = copa nacional de ese país · real = ¿ya tiene el formato realista cargado? · kl = texto del selector de categorías
const LEAGUES=[
 {id:'ar',name:'Argentina',order:['ar1','ar2','ar3','ar5','ar4','ar6'],cup:'Copa Argentina',real:true,kl:{2:'(Primera y Nacional)',4:'(hasta B Metro y Federal A)',5:'(+ Primera C)',6:'(+ Promocional Amateur)'}},
 {id:'uy',name:'Uruguay',order:['uy1','uy2'],cup:'Copa AUF Uruguay',real:true,kl:{2:'(Primera y Segunda)'}}];
const teams=DIVS.flatMap(x=>x.teams);
// Técnicos reales 2026 (tools/dts-a-data.js); sin entrada = club sin DT confirmado.
/*DTS*/const DTS={"acassuso":"Victor Ramondino","agropecuario":"Manuel Fernández","aldosivi":"Javier Sanguinetti","alianzacc":"Jorge Lencina","allboys":"Fabián Nardozza","almagro":"Carlos Mayor","almirantebrown":"Andrés Montenegro","alvarado":"Pablo Martel","antoniana":"Sergio Maza","argentinomerlo":"Cristian Tula","argentinoquilmes":"Marcos Flores","argentinorosario":"José Previti","argentinos":"Nicolás Diez","argmontemaiz":"Carlos Mazzola","armenio":"Ezequiel Ariel Giaccaglia Belzuz","arsenal":"Fabián Lisa","atenas":"Martin Gastón Leva","atlanta":"Cristian Pellerano","atlas":"Néstor Retamar","atletico":"Pedro Troglio","atsanmartinmza":"Alejandro Abaurre","bacity":"Jonathan Rodriguez","banfield":"Carlos Matheu","barracas":"Damián Ayude","belgrano":"Ricardo Zielinski","berazategui":"Nicolás Martínez","bmitre":"Miguel Ángel Salinas","bo_alwaysready":"Pablo Godoy","bo_blooming":"Cristian Paulucci","bo_bolivar":"Alejandro Restrepo","bo_guabira":"Leonardo Egüez","bo_nacpotosi":"Dailer Gutiérrez","bo_petrolero":"Juan Pablo Grass","bo_sanantonio":"Edivaldo Rojas","bo_strongest":"Antônio Carlos Zago","boca":"Rodolfo Arruabarrena","bocaunidos":"Cristian Núñez","br_atleticomg":"Eduardo Domínguez","br_bahia":"Rogério Ceni","br_bragantino":"Vágner Mancini","br_corinthians":"Clarence Seedorf","br_cruzeiro":"Artur Jorge","br_flamengo":"Joaquín Papa","br_fluminense":"Marcão","br_gremio":"Renato Gaúcho","br_mirassol":"Mozart","br_palmeiras":"Abel Ferreira","br_santos":"Cuca","br_vasco":"Pedro Emanuel","brownadrogue":"Adrián Czornomaz","cambaceres":"Agustín Costantini","camioneros":"Axel Omar Clazón","canuelas":"Bautista Pelorosso","centralcba":"Juan Contreras","centralcordobarosario":"Diego Acoglanis","centralnorte":"Alexis Matteo","centroespanol":"Sergio Geldstein","chacarita":"Sergio Rondina","chaco":"Daniel Cravero","cipolletti":"Fabián Alberto Enriquez","circulo":"Mariano Charlier","ciudadbolivar":"Diego Funes","cl_audax":"Patricio Graff","cl_cobresal":"Ronald Fuentes","cl_coquimbo":"Hernán Caputto","cl_huachipato":"Jaime García","cl_ohiggins":"Lucas Bovaglio","cl_palestino":"Francisco Meneghini","cl_udechile":"Fernando Gago","claypole":"Roque Drago","co_america":"David González","co_atlnacional":"Lucas González","co_bucaramanga":"Pablo Peirano","co_junior":"Jorge Bava","co_medellin":"Luis Perea","co_millonarios":"Alberto Gamero","co_santafe":"Pablo Repetto","co_tolima":"Luis Fernando Suarez","colegiales":"Leonardo Fernández","colon":"Iván Delfino","colonsj":"Mauricio Chiementin","comunicaciones":"Agustín Castiglione","concepcionfc":"Mario Suárez","costabrava":"Rodrigo Romeo Villalonga","defbelgranovr":"Gabriel Pieralisi","defensa":"Julio Vaccari","defensoresbelgrano":"Ricardo Pancaldo","defensoresunidos":"Diego Sebastian Farias","deportivomerlo":"Ariel Silvio Zarate","desamparados":"Mauricio Del Cero","docksud":"Miguel Ángel Elía","douglashaig":"Christian Sebastián Cejas","ec_cuenca":"Andrés Yllana","ec_idv":"Diego Martínez","ec_ldu":"Gustavo Álvarez","ec_libertad":"Fabián Coito","ec_macara":"Guillermo Sanguinetti","ec_orense":"Juan Pablo Buch","ec_ucatolica":"Sergio Pellicer","escobar":"Luciano Ábalos","espanol":"Néstor Fernández","estrelladelsur":"Agustín Wallasch","estudiantes":"Alexander Medina","estudiantesba":"Alfredo Grelak","estudiantesrc":"Gerardo Acuña","everton":"Gustavo Bianco","excursionistas":"Rodrigo Bilbao","fadep":"Diego Pozo","fenix":"Juan Ignacio Arias Navarro","ferro":"Juan Sara","flandria":"Jesús Díaz","gbrown":"Christián Corrales","germinal":"Andrés Iglesias","gimcdu":"Juan Luis Monge","gimchivilcoy":"Alberto Salvaggio","gimnasia":"Ariel Pereyra","gimnasiajujuy":"Leandro Romagnoli","gimnasiamza":"Luca Marcogiuseppe","gimnasiatiro":"Juan Azconzábal","godoycruz":"Pablo de Muner","guemes":"Mario Gómez","huracan":"Matías Biscay","huracangoya":"Maximiliano Ruiz Díaz","huracaniw":"Mauro Brunelli","huracanlh":"Sergio Mauricio Arias","indchivilcoy":"Héctor Olmedo","independiente":"Jádson Viera","instituto":"Diego Flores","ituzaingo":"Guillermo Szeszurak","juventudsl":"Hernán José Vázquez","juventudunida":"Guillermo Visiconde","juventudunidag":"Adriel Bulay","kimberley":"Mariano Mignini","laferrere":"Cesar Carranza","laishi":"Augusto Rojas","lanus":"Mauricio Pellegrino","lasparejas":"Daniel Fagiani","liniers":"Diego H. Herrero","linqueno":"Claudio Sponton","losandes":"Leonardo Lemos","lugano":"Gabriel Cuenca","lujan":"Martín Pérez Bianchi","madryn":"Luis Garcia","maipu":"Mariano Echeverría","mascherano":"Marcos Stella","mercedes":"Fernando Presedo","midland":"Joaquín Iturrería","mitre":"Christian Salandin","moron":"Walter Otta","muniz":"Alberto Insaurralde","nuevachicago":"Fernando Quiroz","nuevejulio":"Marcelo Orlando Varela","olimpo":"Carlos María Mungo","pacificoga":"Pablo Castro","paraguayo":"Fabián Mansilla","patronato":"Marcelo Fuentes","pazjuniors":"Emmanuel Giménez","pe_alianza":"Federico Urciuoli","pe_alianzalima":"Pablo Guede","pe_cienciano":"Horacio Melgarejo","pe_cristal":"Roberto Mosquera","pe_cusco":"Javier Rabanal","pe_garcilaso":"Sebastián Domínguez","pe_melgar":"Miguel Rondelli","pe_universitario":"Fabián Bustos","porvenir":"Horacio Fabregat","puertonuevo":"Cacho Robina","py_2demayo":"Eduardo Ledesma","py_cerro":"Gustavo Costas","py_guarani":"Francisco Arce","py_libertad":"Daniel Garnero","py_nacional":"Víctor Bernay","py_olimpia":"Pablo Sánchez","py_recoleta":"Jorge Osmar González","py_trinidense":"José Arrúa","quilmes":"Fabian Cecconato","ra_escorpion":"Carlos Padín","ra_paranasn":"Fernando Stagnari","racing":"Sebastian Romero","racingcba":"Gustavo Coleoni","racingolavarria":"Carlos Tavare","rafaela":"Franco Mendoza","realpilar":"Ariel Otermin","riestra":"Gustavo Benítez","rincon":"Marco González","rivadavia":"Alfredo Berti","river":"Leonardo Ponzio","rosario":"Jorge Almirón","sacachispas":"Damian Troncoso","sanlorenzo":"Rubén Darío Insúa","sanmartinburzaco":"Federico Scurnik","sanmartinformosa":"Marcelo Rubino","sanmartinsj":"Alejandro Schiapparelli","sanmartintuc":"Alejandro Orfila","sanmiguel":"Alberto Bulleri","santamarina":"Duilio Botella","santelmo":"Aníbal Biggeri","sarmiento":"Facundo Sava","sarmientolb":"Víctor Riggio","sarmientores":"Roberto Gustavo Marioni","soldeamerica":"Pablo Ríos","soldemayo":"Diego Alberto Galván","sportivobarracas":"Claudio Vidal","sportivobelgrano":"Marcelo Vázquez","sportivoitaliano":"Matías Emanuel Giménez","talleres":"Omar De Felippe","talleresre":"Lucas Licht","temperley":"Nicolas Domingo","tigre":"Nelson Vivas","tristansuarez":"Jose Maria Martinez","tucumancentral":"Walter Arrieta","uai":"Federico Barrionuevo","uy_albion":"Diego Franco Peraza","uy_atenas":"José Antonio Castro","uy_bellaitalia":"Mario Szlafmyc","uy_bellavista":"Pablo Gaglianone","uy_boston":"Jorge Cazulo","uy_canadian":"Osvaldo Streccia","uy_central":"Antonio Pacheco","uy_cerrito":"Sebastián Denegri","uy_cerro":"Pablo De Ambrosio","uy_cerrolargo":"José Esmorís","uy_colon":"Pedro Depablos","uy_danubio":"Leonel Rocco","uy_defensor":"Andrés Rodríguez","uy_fenix":"Gonzalo Viña","uy_huracan":"Pablo Marini","uy_juventud":"Sergio Blanco","uy_laluz":"Rubén Silva","uy_liverpool":"Jorge Fossati","uy_maldonado":"Gabriel Di Noia","uy_miramar":"Martín Siri","uy_nacional":"José Daniel Carreño","uy_oriental":"Darío Flores","uy_paysandu":"Julio Fuentes","uy_penarol":"Marcelo Méndez","uy_progreso":"Tabaré Silva","uy_racing":"Cristian Chambian","uy_rampla":"Leonardo Medina","uy_rentistas":"Omar Asad","uy_riverplate":"Damián Santín","uy_tacuarembo":"Nelson Olveira","uy_uruguaymvd":"Richard Pellejero","uy_wanderers":"Mathias Corujo","ve_carabobo":"Daniel Farías","ve_caracas":"Noel Sanvicente","ve_laguaira":"Leo González","ve_metropolitanos":"Francesco Stifano","ve_monagas":"Giovanny Romero","ve_puertocabello":"Bladimir Morales","ve_tachira":"Álvaro Recoba","ve_ucv":"Eduardo Saragó","victorianoarenas":"Joaquin Fasson","vilelas":"Joaquín Espíndola","villacubas":"Juan José Pauletto","villadalmine":"Ariel Fuscaldo","villamitre":"Diego Cochas","villasancarlos":"Miguel Ángel Restelli","zapla":"Martín Martos"};/*FIN DTS*/
const TM={};teams.forEach(t=>TM[t.id]=t);
// Clubes que ya no juegan en ninguna división cargada (p. ej. descendidos fuera de Segunda uruguaya): siguen en TM, ocultos, para que las carreras guardadas que los nombran no se rompan.
// 2027: Cerrito y Uruguay Montevideo bajan de la Segunda uruguaya a la Divisional C; santamarina, sarmientores, soldemayo y tucumancentral bajan al Torneo Argentino del Interior; muniz, desafiliado por una temporada (planteles/archivo-2027.md).
// Los 10 últimos llegaron a las finales del Regional Amateur 2026 y juegan el Argentino del Interior 2027 (planteles/borradores/interior-2027): están en los torneos regionales, sin categoría en la carrera.
mk(RX).forEach(t=>{if(!TM[t.id]){t.hid=1;TM[t.id]=t}});
// Torneo Regional Federal Amateur 2026: sus 245 clubes por región (planteles/regional-2026, tools/regional-a-data.js). Los que no tenían ficha entran ocultos,
// con prefijo ra_; si además no hay plantel publicado, juegan con uno genérico (genRA).
/*RA*/const RA=[
['Norte','centralnortet|Central Norte (T)|c4b263|111111;=concepcionfc;atltrancas|Atl. Trancas|1f3a6b|f2c230|-;sanantonior|San Antonio (R)|e4181e|ffffff;atalderetes|At. Alderetes|f2e205|2e8b3d;estexperimental|Est. Experimental|ffe600|0b4a82;sanpablot|San Pablo (T)|ebd20a|ffffff;villasanantonio|Villa San Antonio|214ca7|f00107;libertadcs|Libertad (CS)|17a041|ffffff;generalpizarro|General Pizarro|1f1ffc|ffffff;sppocitos|Sp. Pocitos|1f4da9|ffffff;loscachorros|Los Cachorros|ed2024|ffffff;libertadmetan|Libertad (Metán)|1f3a6b|f2c230|-;depelgalpon|Dep. El Galpón|fe2322|ffffff;atlvialidad|Atl. Vialidad|c62828|111111|-;mitresalta|Mitre (Salta)|f80400|f7cc00;ceferinofc|Ceferino FC|1b7a3d|ffffff|-;laflorida|La Florida|e06c1f|111111|-;redesdelapatria|Redes de la Patria|e20606|ffffff;gimnasiaytiroy|Gimnasia y Tiro (Y)|111111|ffffff|-;losperales|Los Perales|2e2662|ffffff;lujanjujuy|Luján (Jujuy)|a51f1f|ffffff;juventushumahuac|Juventus (Humahuaca)|1f3a6b|f2c230|-;lamona44|La Mona 44|5a65a1|ffffff;talleresperico|Talleres (Perico)|0c399c|ffffff;=zapla;deffrailepintado|Def. Fraile Pintado|f91616|111111;spalberdi|Sp. Alberdi|252261|ffffff;centralnortelgsm|Central Norte (LGSM)|4a90d9|ffffff|-;tiroygimnasia|Tiro y Gimnasia|2c5b9b|ffffff;atlsanpedro|Atl. San Pedro|df342c|111111'],
['Litoral Norte','libertadclorinda|Libertad (Clorinda)|1b7a3d|111111|-;=laishi;estrellasdelaish|Estrellas de Laishí|c62828|ffffff|-;estudiantespiran|Estudiantes (Pirané)|c62828|111111|-;depmunicipalll|Dep. Municipal (LL)|e45901|111111;resistenciacentr|Resistencia Central|f0585c|ffffff;centralnortearg|Central Norte Arg.|e06c1f|111111|-;lujanresistencia|Luján (Resistencia)|4a90d9|ffffff|-;avenidafc|Avenida FC|1ca951|ffffff;depcomercio|Dep. Comercio|344b96|ffffff;spcultural|Sp. Cultural|26d6fa|ffffff;unionyfuerzacor|Unión y Fuerza (Cor)|05339c|ff0800;depmandiyu|Dep. Mandiyú|d05e60|ffffff;huracancorriente|Huracán Corrientes|d73030|402976;spunionbv|Sp. Unión (BV)|7a1f2b|ffffff|-;=huracangoya;surubi|Surubí|e06c1f|111111|-;spsantalucia|Sp. Santa Lucía|313699|ffffff;liptonfc|Lipton FC|45128d|ffffff;sanlorenzomc|San Lorenzo (MC)|e7b800|111111;nacionalpp|Nacional (PP)|245a95|ffffff;lapicada|La Picada|eeed00|006929;jorgegibsonbrown|Jorge Gibson Brown|119c4a|e1282d;lacanterafc|La Cantera FC|2525e3|ffffff;guaraniafranco|Guaraní A. Franco|ee1313|ffffff;crucerodelnorte|Crucero del Norte|d4a72c|111111;barrioobrero|Barrio Obrero|e06c1f|111111|-'],
['Litoral Sur','sanjustino|Sanjustino|498f4f|ffffff;=colonsj;sanlorenzoesp|San Lorenzo (Esp.)|7ecde4|ffffff;depjuventudesp|Dep. Juventud (Esp.)|1b7a3d|111111|-;cosmosfc|Cosmos FC|1f3a6b|f2c230|-;ciclonracing|Ciclón Racing|0a7cc4|ffffff;atlsanjorge|Atl. San Jorge|138960|ffffff;puertosanmartin|Puerto San Martín|7a1f2b|ffffff|-;benhur|Ben Hur|38618e|ffffff;losandesalcorta|Los Andes (Alcorta)|0083b6|ffffff;rivadaviavt|Rivadavia (VT)|4a90d9|ffffff|-;studebaker|Studebaker|10a213|ffffff;neuquenparana|Neuquén (Paraná)|ff1009|ffcf07;atlparana|Atl. Paraná|ee2c35|ffffff;belgranoparana|Belgrano (Paraná)|4f93cc|ffffff;donboscoparana|Don Bosco (Paraná)|c62828|ffffff|-;libertadconcordi|Libertad (Concordia)|ff4747|ffffff;comunicacionesco|Comunicaciones (Con)|7a1f2b|ffffff|-;defpronunciamien|Def. Pronunciamiento|eb3331|3d5ba5;sanjorgeve|San Jorge (VE)|efc607|0125a3;achirense|Achirense|49ac55|ffffff;sauce|Sauce|111111|ffffff|-;parquesur|Parque Sur|2d4493|ffffff;=juventudunidag'],
['Centro','villanuevamq|Villa Nueva (MQ)|1f3a6b|f2c230|-;juvunidatriangul|Juv. Unida Triángulo|c62828|ffffff|-;campogallo|Campo Gallo|c62828|111111|-;laensenada|La Ensenada|275024|ffffff;socialpinto|Social Pinto|1b7a3d|ffffff|-;unionlugones|Unión Lugones|e06c1f|111111|-;25demayotrh|25 de Mayo (TRH)|1f2fd6|ffffff;centralargentino|Central Argentino|04a5da|ffffff;sanjorgesde|San Jorge (SdE)|1f4fa3|ffffff|-;talleresne|Talleres (NE)|1b7a3d|111111|-;losverdes|Los Verdes|1f3a6b|f2c230|-;sanmartinojito|San Martín (Ojito)|c62828|ffffff|-;fida|FIDA|fb1514|09870d;atlfrias|Atl. Frías|7a1f2b|ffffff|-;loreto|Loreto|1b7a3d|ffffff|-;unionsantiago|Unión Santiago|fe1514|4e5faf;americotesorieri|Américo Tesorieri|b95237|1e4d9f;=villacubas;defdeesquiu|Def. de Esquiú|fd1313|111111;sanmartinbanado|San Martín (Bañado)|0f9d3a|ffffff;progresotinogast|Progreso (Tinogasta)|1f3a6b|f2c230|-;sanlorenzopoman|San Lorenzo (Pomán)|c62828|ffffff|-;sanluislp|San Luis (LP)|c62828|111111|-;defdelaboca|Def. de la Boca|f2c604|0f0cef;obrassanitarias|Obras Sanitarias|e1dd02|111111;juventudunidamc|Juventud Unida (MC)|e06c1f|111111|-;sarmientovd|Sarmiento (VD)|4a90d9|ffffff|-;canalense|Canalense|0f8f4f|ffffff;alumnivm|Alumni (VM)|ff6565|ffffff;silviopellico|Silvio Pellico|1b7a3d|111111|-;camioneroscba|Camioneros (Cba)|0aa21a|ffffff;argentinomj|Argentino (MJ)|e2001a|ffffff;spsuardi|Sp. Suardi|e0152b|ffffff;=pazjuniors;presidenteroca|Presidente Roca|1b7a3d|ffffff|-;quilmesva|Quilmes (VA)|1381b1|ffffff;uniononcativo|Unión (Oncativo)|6f0a20|ffffff'],
['Cuyo','spquiroga|Sp. Quiroga|2e2deb|ffffff;huracansr|Huracán (SR)|e3be10|133b96;goudge|Goudge|1b7a3d|111111|-;=pacificoga;laconsulta|La Consulta|c62828|ffffff|-;scsancarlos|SC San Carlos|f54348|ffffff;vialidadnacional|Vialidad Nacional|43afc4|ffffff;depmalargue|Dep. Malargüe|434494|ddd745;atlargentinomza|Atl. Argentino (Mza)|2190cd|ffffff;palmira|Palmira|f2c500|111111;montecaseros|Montecaseros|111111|ffffff;lalibertad|La Libertad|1f4fa3|ffffff|-;sanmartinmerlo|San Martín (Merlo)|e93a3b|ffffff;naschelunidos|Naschel Unidos|12abce|111111;defbelgranojd|Def. Belgrano (JD)|d3201f|111111;alianzafutbolist|Alianza Futbolística|c8102e|1f3a93;estrellaroja|Estrella Roja|d81e27|111111;latotora|La Totora|1b7a3d|ffffff|-;colocasi|Colocasi|e06c1f|111111|-;unionvk|Unión (VK)|5565b2|ffffff;=desamparados;gralbelgranoma|Gral. Belgrano (MA)|1f4fa3|ffffff|-'],
['Bonaerense Pampeana Norte','napoliargentino|Nápoli Argentino|1b7a3d|111111|-;atlchascomus|Atl. Chascomús|db4036|ffffff;fomentoloshornos|Fomento Los Hornos|c62828|ffffff|-;polidgonnet|Polid. Gonnet|c62828|111111|-;sanlorenzovc|San Lorenzo (VC)|ca1c2c|00206d;setia|SETIA|1b7a3d|ffffff|-;=estrelladelsur;unionyfuerzamag|Unión y Fuerza (Mag)|4a90d9|ffffff|-;11defebrero|11 de Febrero|111111|ffffff|-;montegrandefc|Monte Grande FC|dd7277|ffffff;martinezmoreno|Martínez Moreno|1b7a3d|111111|-;spbaradero|Sp. Baradero|0f3aa0|ffffff;atlbaradero|Atl. Baradero|111111|ffffff;mitresanpedro|Mitre (San Pedro)|fe2f2f|ffffff;paranafcsp|Paraná FC (SP)|fc3d21|ffffff;recreativocda|Recreativo (CdA)|1b7a3d|ffffff|-;sportsmancda|Sportsman (CdA)|f5cb00|111111;elfronton|El Frontón|354389|bd4736;ascristianaji|As. Cristiana (JI)|16315c|4aa8e0;companiageneral|Compañía General|075e07|ffffff;defensoresdesalt|Defensores de Salto|079350|eeea24;9dejuliochac|9 de Julio (Chac.)|0d0d5e|ffffff;sanmartinchac|San Martín (Chac.)|c62828|ffffff|-;somisa|Somisa|c62828|111111|-;paranasn|Paraná (SN)|1f98dc|ffffff;juventudpergamin|Juventud (Pergamino)|00c7f6|ffffff;racingpergamino|Racing (Pergamino)|fc4e37|ffffff;independenciasp|Independencia (SP)|4a90d9|ffffff|-;regatassn|Regatas SN|dc7e1c|23ab62;deptricolor|Dep. Tricolor|1f4fa3|ffffff|-;rivadavialincoln|Rivadavia (Lincoln)|d63f41|ffffff;=mascherano;socialascension|Social Ascensión|c62828|ffffff|-;viamontefc|Viamonte FC|222d5d|ffffff;villabelgrano|Villa Belgrano|04349a|ffffff;atlcarloscasares|Atl. Carlos Casares|ffffff|111111;somra|SOMRA|0f5a32|ffffff;lafraternidad|La Fraternidad|111111|ffffff;bajosanisidro|Bajo San Isidro|3ca15b|ffffff;depmalvinas|Dep. Malvinas|1b68d9|111111'],
['Bonaerense Pampeana Sur','allboyssr|All Boys (SR)|dbbb15|113894;atlsantarosa|Atl. Santa Rosa|111111|ffffff;ferrogp|Ferro (GP)|006417|ffffff;allboystrenel|All Boys (Trenel)|f3aa05|022c59;atlvillegas|Atl. Villegas|385b94|ffffff;santarita|Santa Rita|1844a7|ffffff;fctrenquelauquen|FC Trenque Lauquen|e06c1f|111111|-;=huracaniw;sarmientopigue|Sarmiento (Pigüé)|111111|ffffff|-;ferrocarrilsud|Ferro Carril Sud|1dd1ff|ffffff;quilmesmdp|Quilmes (MdP)|c8102e|ffffff;depnorte|Dep. Norte|eac000|111111;defvaleriadelmar|Def. Valeria del Mar|2fd0e6|1f3fbf;independientesc|Independiente (SC)|12309a|ffffff;ministerio|Ministerio|7a1f2b|ffffff|-;villadiazvelez|Villa Díaz Vélez|e95709|ffffff;embajadores|Embajadores|263168|a8bd4b;=racingolavarria;balonpiefc|Balonpié FC|9a2f54|ffffff;lomanegra|Loma Negra|79cdf8|ffffff;estudianteso|Estudiantes (O)|111111|ffffff;elfortin|El Fortín|1f3f9b|ffffff;argentinos25m|Argentinos (25 M)|efc400|111111'],
['Patagónica','sanmartinrg|San Martín (RG)|c62828|111111|-;camionerosrg|Camioneros (RG)|2da753|ffffff;estrellaaustral|Estrella Austral|1b7a3d|ffffff|-;augustolasserre|Augusto Lasserre|e06c1f|111111|-;camionerosu|Camioneros (U)|3ebe76|ffffff;aatedyc|AATEDyC|111111|ffffff|-;santacruzfc|Santa Cruz FC|1f4fa3|ffffff|-;escorpion|Escorpión|d52c2e|111111;depesperanza|Dep. Esperanza|d95d5c|11b9dc;bancruz|Bancruz|2761a8|ffffff;boxingclub|Boxing Club|0b6330|ffffff;atlsanjulian|Atl. San Julián|092758|ffffff;riomayo|Río Mayo|1b7a3d|ffffff|-;radatilly|Rada Tilly|e06c1f|111111|-;huracancr|Huracán (CR)|fe5151|ffffff;cai|CAI|2a7db0|ffffff;newberycr|Newbery (CR)|2f2fff|ffffff;jjmoreno|J. J. Moreno|443faf|ffffff;empldecomercio|Empl. de Comercio|2282b3|ffffff;deprocarawson|Dep. Roca (Rawson)|c62828|ffffff|-;coronelfontana|Coronel Fontana|c62828|111111|-;cruzdelsur|Cruz del Sur|f2e724|ffffff;estudiantesunido|Estudiantes Unidos|e42b30|ffffff;puertomoreno|Puerto Moreno|ef6100|ffffff;talleressao|Talleres (SAO)|e8de0c|111111;villalonga|Villalonga|3d4da0|ffffff;newberypat|Newbery (Pat.)|1381dd|ffffff;sportsmanchch|Sportsman (ChCh)|fa3739|ffffff;chimpay|Chimpay|1f3a6b|f2c230|-;luisbeltran|Luis Beltrán|c62828|ffffff|-;darwin|Darwin|c62828|111111|-;independienterc|Independiente (RC)|fa0002|0c3b9e;atlregina|Atl. Regina|414392|ffffff;laamistad|La Amistad|1773b3|ffffff;alemprogresista|Alem Progresista|4f1bab|f71f25;deproca|Dep. Roca|fc6f1b|ffffff;sanpatricio|San Patricio|fb4a1f|111111;maronese|Maronese|438ae4|ffffff;independienten|Independiente (N)|e13d44|ffffff;riogranden|Río Grande (N)|c62828|ffffff|-;=alianzacc']];
const RCOP={noa:'centralnortet atltrancas sanantonior atalderetes estexperimental sanpablot villasanantonio libertadcs generalpizarro sppocitos loscachorros libertadmetan depelgalpon atlvialidad mitresalta ceferinofc laflorida redesdelapatria gimnasiaytiroy losperales lujanjujuy juventushumahuac lamona44 talleresperico deffrailepintado spalberdi centralnortelgsm tiroygimnasia atlsanpedro villanuevamq juvunidatriangul campogallo laensenada socialpinto unionlugones 25demayotrh centralargentino sanjorgesde talleresne losverdes sanmartinojito fida atlfrias loreto unionsantiago americotesorieri defdeesquiu sanmartinbanado progresotinogast sanlorenzopoman sanluislp defdelaboca',
litoral:'libertadclorinda estrellasdelaish estudiantespiran depmunicipalll resistenciacentr centralnortearg lujanresistencia avenidafc depcomercio spcultural unionyfuerzacor depmandiyu huracancorriente spunionbv surubi spsantalucia liptonfc sanlorenzomc nacionalpp lapicada jorgegibsonbrown lacanterafc guaraniafranco crucerodelnorte barrioobrero sanjustino sanlorenzoesp depjuventudesp cosmosfc ciclonracing atlsanjorge puertosanmartin benhur losandesalcorta rivadaviavt studebaker neuquenparana atlparana belgranoparana donboscoparana libertadconcordi comunicacionesco defpronunciamien sanjorgeve achirense sauce parquesur spsuardi',
cordoba:'obrassanitarias juventudunidamc sarmientovd canalense alumnivm silviopellico camioneroscba argentinomj presidenteroca quilmesva uniononcativo',
cuyo:'spquiroga huracansr goudge laconsulta scsancarlos vialidadnacional depmalargue atlargentinomza palmira montecaseros lalibertad sanmartinmerlo naschelunidos defbelgranojd alianzafutbolist estrellaroja latotora colocasi unionvk gralbelgranoma',
bonaerense:'napoliargentino atlchascomus fomentoloshornos polidgonnet sanlorenzovc unionyfuerzamag spbaradero atlbaradero mitresanpedro paranafcsp recreativocda sportsmancda elfronton companiageneral defensoresdesalt 9dejuliochac sanmartinchac somisa paranasn juventudpergamin racingpergamino independenciasp regatassn rivadavialincoln socialascension viamontefc villabelgrano atlcarloscasares atlvillegas santarita fctrenquelauquen sarmientopigue ferrocarrilsud quilmesmdp depnorte defvaleriadelmar independientesc ministerio villadiazvelez embajadores balonpiefc lomanegra estudianteso elfortin argentinos25m',
sur:'setia montegrandefc martinezmoreno deptricolor',
norte:'11defebrero somra lafraternidad bajosanisidro depmalvinas',
oeste:'ascristianaji',
patagonia:'allboyssr atlsantarosa ferrogp allboystrenel sanmartinrg camionerosrg estrellaaustral augustolasserre camionerosu aatedyc santacruzfc escorpion depesperanza bancruz boxingclub atlsanjulian riomayo radatilly huracancr cai newberycr jjmoreno empldecomercio deprocarawson coronelfontana cruzdelsur estudiantesunido puertomoreno talleressao villalonga newberypat sportsmanchch chimpay luisbeltran darwin independienterc atlregina laamistad alemprogresista deproca sanpatricio maronese independienten riogranden'};/*FIN RA*/
const RREG=RA.map(([t,l],i)=>[t,l.split(';').map(x=>{if(x[0]=='=')return x.slice(1);const[b,name,c1,c2,sin]=x.split('|'),id='ra_'+b;TM[id]={id,name,c1:'#'+c1,c2:'#'+c2,r:42,hid:1,ra:i+1};if(sin)TM[id].sinEsc=1;return id})]);
// Pedidos por el dueño (26/12/2026): jugaron el Regional 2025-26 y no el 2026. Van a su copa regional, con la misma regla de plantel.
[['ra_estudiantessl','Estudiantes (SL)','#089c27','#ffffff'],['ra_9dejuliom','9 de Julio (Mort.)','#00c4f1','#ffffff']].forEach(([id,name,c1,c2])=>{TM[id]={id,name,c1,c2,r:42,hid:1,ra:9}});
// ---- Carrera: Argentino del Interior y Regional Amateur (27/12/2026). REG8: las ocho regiones del Consejo Federal, en el orden de RREG.
// INT27: los 64 del primer Argentino del Interior, 8 por región. Los 16 con lugar asegurado (12 ascendidos del Regional 2026 y 4 descendidos
// del Federal A), los que pidieron su plaza según la prensa del ascenso y, donde faltaban, los que más lejos llegaron en el Regional 2026.
// La lista oficial de invitados todavía no salió: los 48 restantes son una adaptación del juego. Fuentes en planteles/regional-2026/README.md.
const REG8=['Norte','Litoral Norte','Litoral Sur','Centro','Cuyo','Pampeana Norte','Pampeana Sur','Patagónica'],
 INT27=['concepcionfc tucumancentral ra_atlsanpedro ra_villasanantonio ra_mitresalta ra_talleresperico ra_spalberdi ra_atalderetes',
  'sarmientores laishi huracangoya ra_guaraniafranco ra_depmandiyu ra_lapicada ra_spcultural ra_liptonfc',
  'colonsj ra_benhur ra_puertosanmartin ra_atlparana ra_defpronunciamien ra_sanjustino ra_achirense ra_depjuventudesp',
  'villacubas pazjuniors ra_alumnivm ra_uniononcativo ra_centralargentino ra_defdelaboca ra_camioneroscba ra_americotesorieri',
  'desamparados ra_estudiantessl ra_atlargentinomza ra_huracansr ra_unionvk ra_defbelgranojd ra_depmalargue ra_sanmartinmerlo',
  'mascherano ra_paranasn ra_rivadavialincoln ra_somisa ra_spbaradero ra_atlbaradero ra_montegrandefc ra_defensoresdesalt',
  'racingolavarria santamarina ra_ferrogp ra_allboyssr ra_ferrocarrilsud ra_depnorte ra_quilmesmdp ra_estudianteso',
  'soldemayo alianzacc ra_escorpion ra_cai ra_newberycr ra_estudiantesunido ra_boxingclub ra_deproca'].map(l=>l.split(' ')),
 // región (0 a 7) de cada club que puede jugarlos: la del Regional o, si nunca lo jugó, la de su ciudad
 REGDE={};
RREG.forEach((g,i)=>g[1].forEach(id=>REGDE[id]=i));INT27.forEach((l,i)=>l.forEach(id=>REGDE[id]=i));REGDE.ra_9dejuliom=3;
['antoniana atletico centralnorte gimnasiajujuy gimnasiatiro sanmartintuc','bmitre bocaunidos vilelas soldeamerica sanmartinformosa chaco',
 'nuevejulio gimcdu lasparejas rafaela colon patronato union newells rosario','guemes sarmientolb centralcba mitre sportivobelgrano argmontemaiz atenas estudiantesrc belgrano talleres instituto racingcba',
 'atsanmartinmza fadep huracanlh juventudsl gimnasiamza rivadavia maipu godoycruz sanmartinsj','defbelgranovr douglashaig linqueno escobar gimchivilcoy indchivilcoy agropecuario ciudadbolivar estudiantes gimnasia sarmiento',
 'alvarado circulo kimberley olimpo villamitre aldosivi costabrava','rincon germinal gbrown cipolletti madryn'].forEach((l,i)=>l.split(' ').forEach(id=>REGDE[id]=i));
// Copas internacionales (PR 9a, 15/12/2026): los 24 clubes extranjeros de la fase de grupos de la Copa Libertadores 2026.
// No juegan ninguna liga del juego (no están en DIVS): van en TM ocultos (hid, fuera de carreras y del club favorito), marcados
// intl y con su país. Colores: uniforme titular de la ficha del club en Wikipedia; r: mediana de los 5 clubes argentinos con la
// media del XI más parecida. Participantes y grupos con dos fuentes: planteles/fuentes/libertadores-2026.md.
const RI=`br_flamengo|Flamengo|#d1001f|#111111|77|Brasil
co_medellin|Indep. Medellín|#de0c11|#02376a|70|Colombia
pe_cusco|Cusco|#edbe52|#000000|69|Perú
cl_coquimbo|Coquimbo Unido|#ffdf00|#000000|68|Chile
co_tolima|Tolima|#92000a|#cda434|69|Colombia
pe_universitario|Universitario|#fefcf3|#8c1619|70|Perú
br_fluminense|Fluminense|#990000|#006600|75|Brasil
bo_bolivar|Bolívar|#79c3ff|#80afff|69|Bolivia
ve_laguaira|La Guaira|#ff7400|#ffffff|66|Venezuela
cl_ucatolica|U. Católica|#ffffff|#0b3d91|71|Chile
br_cruzeiro|Cruzeiro|#2f529e|#ffffff|75|Brasil
ec_barcelona|Barcelona SC|#fff200|#000000|67|Ecuador
br_corinthians|Corinthians|#ffffff|#111111|75|Brasil
co_santafe|Santa Fe|#ed161f|#ffffff|70|Colombia
py_cerro|Cerro Porteño|#9b1b30|#0b3d91|70|Paraguay
br_palmeiras|Palmeiras|#155428|#ffffff|75|Brasil
pe_cristal|Sporting Cristal|#6ab5ff|#ffffff|68|Perú
co_junior|Junior|#ed161f|#002fa7|68|Colombia
ec_ldu|LDU Quito|#ffffff|#0b3d91|71|Ecuador
br_mirassol|Mirassol|#ffee00|#0a7d3b|72|Brasil
bo_alwaysready|Always Ready|#e2211c|#ffffff|69|Bolivia
ec_idv|Indep. del Valle|#111111|#0b3d91|70|Ecuador
ve_ucv|UCV|#0000ff|#d1001f|69|Venezuela
py_libertad|Libertad|#ffffff|#111111|68|Paraguay`;
RI.split('\n').forEach(l=>{const[id,name,c1,c2,r,country]=l.split('|');TM[id]={id,name,c1,c2,r:+r,country,intl:1,hid:1}});
// Copa Sudamericana 2026 (PR 9c, 16/12/2026): los 23 clubes extranjeros de su fase de grupos, con el mismo criterio que los
// de la Libertadores (colores de la ficha del club en Wikipedia; r por los 5 clubes argentinos de media del XI más parecida).
// Participantes y grupos con dos fuentes: planteles/fuentes/sudamericana-2026.md.
const RS=`ec_macara|Macará|#87cefa|#0000ff|69|Ecuador
co_america|América de Cali|#d22630|#ffffff|68|Colombia
pe_alianza|Alianza Atlético|#00539f|#ffffff|66|Perú
br_atleticomg|Atlético Mineiro|#111111|#ffffff|75|Brasil
pe_cienciano|Cienciano|#ed0011|#ffffff|69|Perú
ve_puertocabello|Acad. Puerto Cabello|#ff6013|#0306a8|69|Venezuela
br_saopaulo|São Paulo|#ffffff|#ff0000|75|Brasil
cl_ohiggins|O'Higgins|#83ccf9|#ffffff|69|Chile
co_millonarios|Millonarios|#0743bf|#ffffff|72|Colombia
py_recoleta|Recoleta|#ffff00|#000000|66|Paraguay
br_santos|Santos|#ffffff|#111111|75|Brasil
ec_cuenca|Dep. Cuenca|#ff001a|#ffff00|69|Ecuador
br_botafogo|Botafogo|#111111|#ffffff|75|Brasil
ve_caracas|Caracas|#f00012|#000000|66|Venezuela
bo_petrolero|Indep. Petrolero|#b60000|#ffffff|66|Bolivia
br_gremio|Grêmio|#87ceeb|#000000|75|Brasil
cl_palestino|Palestino|#007a3d|#ce1126|68|Chile
py_olimpia|Olimpia|#ffffff|#111111|68|Paraguay
br_vasco|Vasco da Gama|#000000|#ffffff|75|Brasil
cl_audax|Audax Italiano|#009966|#ffffff|69|Chile
br_bragantino|Bragantino|#ffffff|#ff0000|72|Brasil
ve_carabobo|Carabobo|#571a24|#ffffff|69|Venezuela
bo_blooming|Blooming|#069fff|#ffffff|69|Bolivia`;
RS.split('\n').forEach(l=>{const[id,name,c1,c2,r,country]=l.split('|');TM[id]={id,name,c1,c2,r:+r,country,intl:1,hid:1}});
// Fases previas 2026 (26/12/2026): los 23 clubes extranjeros que solo jugaron las previas de las dos copas, con el mismo criterio.
// Participantes, cruces y formato con dos fuentes: planteles/fuentes/previas-2026.md.
const RP=`bo_strongest|The Strongest|#ffd200|#111111|69|Bolivia
ve_tachira|Dep. Táchira|#ffe600|#111111|69|Venezuela
ec_ucatolica|U. Católica (EC)|#88cfff|#003399|69|Ecuador
py_2demayo|2 de Mayo|#ffffff|#ff5f00|66|Paraguay
pe_alianzalima|Alianza Lima|#142645|#ffffff|68|Perú
py_guarani|Guaraní|#ffd200|#111111|69|Paraguay
bo_nacpotosi|Nacional Potosí|#ffffff|#d30b16|66|Bolivia
cl_huachipato|Huachipato|#2060af|#111111|69|Chile
br_bahia|Bahia|#ffffff|#0000bf|75|Brasil
bo_guabira|Guabirá|#ef0000|#ffffff|66|Bolivia
bo_sanantonio|S. A. Bulo Bulo|#4dbbfd|#ffffff|66|Bolivia
cl_udechile|U. de Chile|#0000bf|#ffffff|70|Chile
cl_cobresal|Cobresal|#ff6600|#ffffff|69|Chile
co_atlnacional|Atl. Nacional|#03a652|#ffffff|71|Colombia
co_bucaramanga|Bucaramanga|#ffdf00|#009846|69|Colombia
ec_libertad|Libertad (EC)|#fb791a|#ffffff|69|Ecuador
ec_orense|Orense|#053d1c|#ffffff|66|Ecuador
py_nacional|Nacional (PY)|#ffffff|#d52b1e|69|Paraguay
py_trinidense|Trinidense|#002048|#ffe600|66|Paraguay
pe_garcilaso|Dep. Garcilaso|#5bc6ff|#ffffff|69|Perú
pe_melgar|Melgar|#ff0000|#111111|69|Perú
ve_monagas|Monagas|#020a2e|#ffffff|66|Venezuela
ve_metropolitanos|Metropolitanos|#3c119d|#ffffff|69|Venezuela`;
RP.split('\n').forEach(l=>{const[id,name,c1,c2,r,country]=l.split('|');TM[id]={id,name,c1,c2,r:+r,country,intl:1,hid:1}});
// Copa internacional: mismo prefijo 'cup:' que las copas regionales; grupos reales (A–H, en orden) y formato fijo en el motor.
const INTL=[{id:'libertadores',intl:1,title:'Copa Libertadores 2026',name:'Libertadores 2026',desc:'Los 32 de la fase de grupos 2026, con sus grupos reales. Grupos a ida y vuelta, playoffs a ida y vuelta y final única.',grupos:[["br_flamengo", "estudiantes", "co_medellin", "pe_cusco"], ["cl_coquimbo", "co_tolima", "uy_nacional", "pe_universitario"], ["rivadavia", "br_fluminense", "bo_bolivar", "ve_laguaira"], ["cl_ucatolica", "br_cruzeiro", "boca", "ec_barcelona"], ["br_corinthians", "platense", "co_santafe", "uy_penarol"], ["py_cerro", "br_palmeiras", "pe_cristal", "co_junior"], ["ec_ldu", "br_mirassol", "lanus", "bo_alwaysready"], ["ec_idv", "rosario", "ve_ucv", "py_libertad"]]},
 {id:'sudamericana',intl:1,l3:1,title:'Copa Sudamericana 2026',name:'Sudamericana 2026',desc:'Los 32 de la fase de grupos 2026, con sus grupos reales. Los primeros van a octavos; los segundos juegan un playoff contra los terceros de la Libertadores. Todo a ida y vuelta, final única.',grupos:[["ec_macara", "tigre", "co_america", "pe_alianza"], ["br_atleticomg", "pe_cienciano", "uy_juventud", "ve_puertocabello"], ["br_saopaulo", "cl_ohiggins", "co_millonarios", "uy_boston"], ["py_recoleta", "br_santos", "sanlorenzo", "ec_cuenca"], ["br_botafogo", "ve_caracas", "racing", "bo_petrolero"], ["uy_torque", "br_gremio", "riestra", "cl_palestino"], ["py_olimpia", "br_vasco", "cl_audax", "barracas"], ["river", "br_bragantino", "ve_carabobo", "bo_blooming"]]}];
INTL.forEach(c=>c.clubs=c.grupos.flat());
// Fases previas 2026 (26/12/2026): cruces reales en el orden de la llave (planteles/fuentes/previas-2026.md). Un solo club = entra en la Fase 2.
// Libertadores: tres fases a ida y vuelta (el segundo de cada cruce define de local); el ganador ocupa en los grupos el lugar del que clasificó de verdad
// y los que pierden la última fase van a los grupos de la Sudamericana. Sudamericana: una fase a partido único entre clubes del mismo país.
// rk: ranking de la CONMEBOL al 15/12/2025, que decide quién cierra de local en la Fase 3.
const PREVIAS={libertadores:{legs:2,nom:['Fase 1','Fase 2','Fase 3'],baja:'sudamericana',llave:[['uy_juventud','ec_ucatolica'],['py_guarani'],['uy_liverpool'],['co_medellin'],['bo_strongest','ve_tachira'],['co_tolima'],['cl_ohiggins'],['br_bahia'],['py_2demayo','pe_alianzalima'],['pe_cristal'],['ve_carabobo'],['cl_huachipato'],['ec_barcelona'],['argentinos'],['bo_nacpotosi'],['br_botafogo']],
  rk:{br_botafogo:19,ec_barcelona:28,pe_cristal:38,pe_alianzalima:40,bo_strongest:41,py_guarani:44,co_medellin:45,argentinos:47,ve_tachira:50,co_tolima:57,ec_ucatolica:60,br_bahia:63,cl_huachipato:71,uy_liverpool:85,bo_nacpotosi:92,ve_carabobo:128,cl_ohiggins:166,py_2demayo:247,uy_juventud:287}},
 sudamericana:{legs:1,nom:['Primera fase'],llave:[['bo_petrolero','bo_guabira'],['bo_blooming','bo_sanantonio'],['cl_udechile','cl_palestino'],['cl_cobresal','cl_audax'],['co_atlnacional','co_millonarios'],['co_america','co_bucaramanga'],['ec_cuenca','ec_libertad'],['ec_orense','ec_macara'],['py_nacional','py_recoleta'],['py_trinidense','py_olimpia'],['pe_alianza','pe_garcilaso'],['pe_cienciano','pe_melgar'],['uy_torque','uy_defensor'],['uy_boston','uy_racing'],['ve_puertocabello','ve_monagas'],['ve_caracas','ve_metropolitanos']]}};
const FM=[[4,4,2],[4,3,3],[3,5,2],[4,5,1],[5,3,2],[4,5,1],[4,4,2],[3,4,3],[5,4,1],[4,4,2],[4,5,1],[4,5,1],[3,6,1],[5,2,3]];
const FN=['4-4-2','4-3-3','3-5-2','4-5-1','5-3-2','4-2-3-1','4-2-2-2','3-4-3','5-4-1','4-3-1-2','4-1-4-1','4-4-1-1','3-4-2-1','5-2-3'];
const slots=f=>{const[d,m,a]=FM[f];return['POR',...Array(d).fill('DEF'),...Array(m).fill('MED'),...Array(a).fill('DEL')]};
// Puesto exacto de cada casillero: se comparte la misma geometría que usa el campo 2D.
function exactSlots(f,st){
 try{
  const sim=typeof window!=='undefined'&&window.SIM2D?window.SIM2D:require('./sim2d');
  return sim.roleLayout(f,Number.isInteger(st)?st:1).map(q=>{
   if(q.rl=='ARQ')return'POR';if(q.rl=='DEF')return'DFC';
   if(q.rl=='L')return q.rs<0?'LI':'LD';if(q.rl=='M')return q.rs<0?'MI':'MD';
   if(q.rl=='EX')return q.rs<0?'EI':'ED';
   return q.rl;
  });
 }catch(e){return slots(f).map(p=>p=='POR'?'POR':p=='DEF'?'DFC':p=='MED'?'MC':'DC')}
}
// D-4 (E5): MP = MO y LIB = DFC, también para carreras guardadas con los puestos viejos.
const normalizeRole=r=>{r=String(r||'').trim().toUpperCase();return r=='EXD'?'ED':r=='EXI'?'EI':r=='MP'?'MO':r=='LIB'?'DFC':r};
const roleGroup=r=>{r=normalizeRole(r);return r=='POR'?'POR':['DFC','LI','LD','LIB'].includes(r)?'DEF':['MCD','MC','MO','MP','MI','MD'].includes(r)?'MED':['DC','SD','EI','ED'].includes(r)?'DEL':null};
const roleFit=(x,want)=>{
 const main=normalizeRole(x.specificRole||x.pos||'');
 const alt=Array.isArray(x.alt)?x.alt.map(normalizeRole):[];
 if(!want||!main)return 0;
 if(main==want)return 2.5;
 if(alt.includes(want))return 1.5;
 // DC y SD son intercambiables en un doble nueve: la media decide.
 if((main=='DC'||main=='SD')&&(want=='DC'||want=='SD'))return -.25;
 if(roleGroup(main)==roleGroup(want))return -5;
 return -18;
};
// Asignación óptima de jugadores a casilleros (algoritmo húngaro, no elección voraz).
function maxAssignment(score){
 const n=score.length,m=score[0]?.length||0;if(!n||m<n)return null;
 const u=Array(n+1).fill(0),v=Array(m+1).fill(0),p=Array(m+1).fill(0),way=Array(m+1).fill(0);
 for(let i=1;i<=n;i++){
  p[0]=i;let j0=0,minv=Array(m+1).fill(Infinity),used=Array(m+1).fill(false);
  do{used[j0]=true;const i0=p[j0];let delta=Infinity,j1=0;
   for(let j=1;j<=m;j++)if(!used[j]){const cur=-score[i0-1][j-1]-u[i0]-v[j];if(cur<minv[j]){minv[j]=cur;way[j]=j0}if(minv[j]<delta){delta=minv[j];j1=j}}
   for(let j=0;j<=m;j++){if(used[j]){u[p[j]]+=delta;v[j]-=delta}else minv[j]-=delta}j0=j1;
  }while(p[j0]!==0);
  do{const j1=way[j0];p[j0]=p[j1];j0=j1}while(j0);
 }
 const out=Array(n).fill(-1);for(let j=1;j<=m;j++)if(p[j])out[p[j]-1]=j-1;return out;
}
function autoXI(sq,f,ban,st,adj){
 const sl=slots(f),want=exactSlots(f,st),pool=sq.map((_,i)=>i).filter(i=>!(ban&&ban.has(i)));
 if(pool.length<sl.length)return sl.map(()=>-1);
 const weights=sl.map((pos,k)=>pool.map(i=>{
  const x=sq[i],specific=roleOvr(x,pos,want[k])*(x.p==pos?1:(pos=='POR'||x.p=='POR')?.3:.8),overall=Number.isFinite(Number(x.r))?Number(x.r):specific;
  return overall*.7+specific*.3+roleFit(x,want[k])+(adj?adj[i]||0:0);
 }));
 const assigned=maxAssignment(weights);return assigned?assigned.map(j=>pool[j]):sl.map(()=>-1);
}
const rng=s=>{s>>>=0;return()=>{s=s+0x6D2B79F5>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}};
const hs=x=>{let h=2166136261;for(const c of x)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0};
const AP=['Acosta','Aguirre','Álvarez','Barrios','Benítez','Blanco','Bustos','Cabrera','Castro','Chávez','Correa','Cuello','Díaz','Domínguez','Escobar','Fernández','Figueroa','Flores','Giménez','Godoy','Gómez','González','Herrera','Ibarra','Juárez','Ledesma','López','Luna','Maldonado','Martínez','Medina','Molina','Montenegro','Moreno','Navarro','Núñez','Ojeda','Ortiz','Páez','Peralta','Pereyra','Pérez','Quiroga','Ramírez','Rey','Ríos','Rivero','Rodríguez','Rojas','Romero','Ruiz','Salas','Sánchez','Silva','Sosa','Suárez','Torres','Vega','Villalba','Vera'];
const POS=['POR','POR','DEF','DEF','DEF','DEF','DEF','DEF','MED','MED','MED','MED','MED','MED','DEL','DEL','DEL','DEL'];
// ===== Modelo de atributos y escalas de valoración =====
// Los datos reales se cargarán por etapas. La escala deja margen para futuras ligas de élite.
// Offline: 40-90 para Argentina; 91-99 reservado a futbolistas excepcionales de ligas top.
const PLAYER_SCALE={offline:{min:40,argentinaMax:90,futureEliteMin:91,max:99},online:{min:70,max:85,target:78},tiers:['alto','medio','bajo']};
// Tres escalones proporcionales dentro de CADA división, ordenados por nivel actual del club.
const TEAM_TIERS=Object.fromEntries(DIVS.map(d=>{const sorted=d.teams.slice().sort((a,b)=>b.r-a.r||a.name.localeCompare(b.name));const n=sorted.length;return[d.id,Object.fromEntries(sorted.map((t,i)=>[t.id,Math.min(2,Math.floor(i*3/n))]))]}));
const teamTier=(team,division)=>{const d=typeof division=='string'?DIVS.find(x=>x.id==division):division||DIVS.find(x=>x.teams.some(t=>t.id==team));return d?TEAM_TIERS[d.id]?.[team]??2:2};
// Atributos técnicos, tácticos, físicos y específicos de arquero (15-99).
// pas pase · ctl control · reg regate · rem definición · des desmarque · mar marca · ant anticipación · ref reflejos
// vel velocidad · ace aceleración · res resistencia · fue fuerza · cab cabeceo · cen centros · pot potencia de tiro · agr agresividad
// par atajadas · man blocaje · sal salidas/aéreo · pie juego con los pies.
const ATTRS=['pas','ctl','reg','rem','des','mar','ant','ref','vel','ace','res','fue','cab','cen','pot','agr','par','man','sal','pie','lea'];
const PROFILES={
 POR:{off:{ref:9,par:10,man:7,sal:4,pie:-2,ant:2,pas:-8,ctl:-8,vel:-8,ace:-8,res:-5,fue:1,cab:2,cen:-8,pot:-25,agr:-3,reg:-20,rem:-35,des:-25,mar:-12},w:{ref:.24,par:.28,man:.16,sal:.1,pie:.07,ant:.06,pas:.04,ctl:.03,vel:.01,ace:.01}},
 DEF:{off:{mar:8,ant:7,cab:5,fue:4,vel:1,ace:-1,res:3,agr:3,pas:-3,ctl:-5,reg:-12,rem:-18,des:-7,ref:-45,par:-45,man:-45,sal:-45,pie:-5,cen:-4,pot:-8},w:{mar:.22,ant:.17,cab:.1,fue:.1,vel:.09,res:.08,pas:.07,ctl:.05,agr:.04,ace:.03,reg:.02,des:.01,cen:.01,pot:.01}},
 MED:{off:{pas:7,ctl:6,reg:3,ant:3,res:4,vel:1,ace:1,cen:2,mar:-1,rem:-5,fue:-2,cab:-5,agr:-2,ref:-45,par:-45,man:-45,sal:-45,pie:2,pot:-4,des:1},w:{pas:.18,ctl:.14,reg:.09,ant:.1,res:.12,vel:.08,ace:.06,mar:.08,des:.06,cen:.03,fue:.02,pot:.02,agr:.02}},
 DEL:{off:{rem:9,des:8,reg:4,ctl:2,vel:5,ace:5,pot:5,cab:2,pas:-5,mar:-20,ant:-10,fue:1,res:1,agr:1,ref:-45,par:-45,man:-45,sal:-45,pie:-5,cen:1},w:{rem:.17,des:.14,vel:.12,ace:.1,reg:.12,ctl:.08,cab:.06,pot:.06,pas:.05,res:.03,fue:.02,agr:.02,mar:.01,ant:.01,cen:.01}}
};
const ROLE_OFFSETS={
 DFC:{mar:5,ant:5,cab:4,fue:3,vel:-2,ace:-2,reg:-4,rem:-3,des:-1},
 LI:{vel:5,ace:5,res:4,cen:5,reg:3,mar:1,ant:1,cab:-2,fue:-1},
 LD:{vel:5,ace:5,res:4,cen:4,reg:3,mar:1,ant:1,cab:-2,fue:-1},
 MCD:{mar:5,ant:4,pas:3,res:3,ctl:1,reg:-1,rem:-2,des:1},
 MC:{pas:3,ctl:3,reg:1,ant:1,res:2,vis:3,mar:0},
 MO:{ctl:5,reg:5,pas:4,vis:5,rem:3,des:2,mar:-4,ant:-2},
 MP:{ctl:5,reg:4,pas:5,rem:2,des:2,vel:1,mar:-4,ant:-2},
 EI:{vel:5,ace:5,reg:5,ctl:3,rem:3,cen:3,mar:-5,ant:-3},
 ED:{vel:5,ace:5,reg:5,ctl:3,rem:3,cen:3,mar:-5,ant:-3},
 MI:{vel:3,ace:3,res:4,cen:3,reg:2,mar:2,ant:1,pas:1},
 MD:{vel:3,ace:3,res:4,cen:3,reg:2,mar:2,ant:1,pas:1},
 DC:{rem:5,des:4,pot:4,cab:3,fue:2,vel:1,pas:-2,mar:-6},
 SD:{rem:4,des:4,ctl:4,reg:3,vis:3,pas:2,mar:-5},
 LIB:{mar:4,ant:5,cab:3,pas:2,ctl:1,fue:2,vel:-1,reg:-2}
};
const clampA=v=>Math.max(15,Math.min(99,Math.round(v)));
// media de un jugador en un puesto: promedio ponderado de sus atributos relevantes para ese puesto
// D-5 (E5): el segundo delantero tiene valoración propia: 60 % perfil de delantero y 40 % de mediapunta (perfil MED).
const SD_W=(()=>{const w={};for(const[k,v]of Object.entries(PROFILES.DEL.w))w[k]=(w[k]||0)+.6*v;for(const[k,v]of Object.entries(PROFILES.MED.w))w[k]=(w[k]||0)+.4*v;return w})();
// pos: grupo del casillero (POR/DEF/MED/DEL). role (opcional): puesto específico del casillero; si es SD, usa SD_W.
const roleOvr=(x,pos,role)=>{const w=pos=='DEL'&&normalizeRole(role)=='SD'?SD_W:(PROFILES[pos]||PROFILES.MED).w;let s=0;for(const a in w)s+=w[a]*(x.at?x.at[a]:x.r);return s};
function mkAt(p,r,rr,role){const P=PROFILES[p]||PROFILES.MED,R=ROLE_OFFSETS[role]||{},at={};ATTRS.forEach(a=>at[a]=r+(P.off[a]||0)+(R[a]||0)+(rr()-.5)*12);
 for(let k=0;k<3;k++){let s=0;for(const a in P.w)s+=P.w[a]*at[a];const dl=r-s;ATTRS.forEach(a=>at[a]=Math.max(15,Math.min(99,at[a]+dl)))}   // se recentra para que la media del puesto coincida con r
 ATTRS.forEach(a=>at[a]=clampA(at[a]));return at}
// completa un jugador: si trae los 8 atributos se respetan (y si falta la media se calcula); si trae algunos, el resto se deriva; si no trae ninguno, se deriva todo de p y r
const goalkeeperOnly=['ref','par','man','sal'];
const withAt=(x,key)=>{if(x.at&&ATTRS.filter(a=>a!=='lea').every(a=>typeof x.at[a]=='number')){const age=Number(x.age),lead=Number.isFinite(age)&&age>0?Math.max(35,Math.min(92,Math.round(42+(age-18)*2.1))):50,at={...x.at,lea:x.at.lea??lead};if(x.p!=='POR')goalkeeperOnly.forEach(a=>at[a]=15);return{...x,r:x.r!=null?x.r:Math.round(roleOvr(x,x.p)),at};}
 const r0=x.r!=null?x.r:60,gen=mkAt(x.p,r0,rng(hs('at|'+key+'|'+x.n+'|'+x.p)),x.specificRole),age=Number(x.age),lead=Number.isFinite(age)&&age>0?Math.max(35,Math.min(92,Math.round(42+(age-18)*2.1))):50,at={...gen,...(x.at||{}),lea:x.at?.lea??lead};if(x.p!=='POR')goalkeeperOnly.forEach(a=>at[a]=15);return{...x,r:r0,at};};
const SQ={};let REAL={};try{REAL=require('./squads.json')}catch(e){REAL=(typeof window!=='undefined'&&window.SQUADS)||{}}
// clubes del Regional sin plantel publicado: 18 jugadores genéricos, siempre los mismos para cada club (también en el servidor). Si el publicado
// quedó corto, se completa con genéricos hasta tener 16 jugadores, dos arqueros, cinco defensores, cinco volantes y tres delanteros.
const genericos=id=>!!(TM[id]&&TM[id].ra&&!REAL[id]);
const genRA=id=>{const r=rng(hs('ra'+id)),us=new Set(),nm=()=>{let n;do n='ABCDEFGHIJLMNOPRSTV'[Math.floor(r()*19)]+'. '+AP[Math.floor(r()*AP.length)];while(us.has(n));us.add(n);return n};
 return'POR LD DFC DFC LI MCD MC MD MI DC DC POR DFC LI MC MD ED DC'.split(' ').map((q,i)=>({p:roleGroup(q),n:nm(),r:TM[id].r+(i<11?Math.floor(r()*5):-Math.floor(r()*4)-1),specificRole:q,number:[1,4,2,6,3,5,8,7,11,9,10,12,13,14,15,16,17,18][i]}))};
const completaRA=(id,sq)=>{const o=[...sq],us=new Set(o.map(x=>x.number)),G=genRA(id).reverse(),mete=x=>{if(!x)return;G.splice(G.indexOf(x),1);let k=x.number;while(us.has(k))k++;us.add(k);o.push({...x,number:k})};
 for(const[p,n]of[['POR',2],['DEF',5],['MED',5],['DEL',3]])while(o.filter(x=>x.p==p).length<n)mete(G.find(x=>x.p==p));while(o.length<16)mete(G.find(x=>x.p!='POR'));return o};
const rawSquad=id=>SQ[id]||(SQ[id]=((TM[id]&&TM[id].ra?REAL[id]?completaRA(id,REAL[id]):genRA(id):REAL[id])||(()=>{const t=TM[id],r=rng(hs('sq'+id));return POS.map(p=>({p,n:String.fromCharCode(65+Math.floor(r()*26))+'. '+AP[Math.floor(r()*AP.length)],r:Math.round(t.r-10+r()*16)}))})()).map((x,i)=>withAt(x,id+'|'+i)));
// SRV-08 (E6): MIX es global al proceso. Los puntos de entrada del motor lo fijan por sala y lo restauran al salir
// (engine.js, keepMix), así una sala no le deja su mezcla a la llamada siguiente (otra sala, una carrera, el servidor).
let MIX=false;const setMix=b=>{MIX=!!b},getMix=()=>MIX;
// Modo "Todas las categorías (equilibrado)": copia derivada (los datos originales no se tocan). Se desplazan por igual la media y los atributos de todo el plantel
// hasta que la calidad de su once titular (4-4-2, con la media de cada puesto) llegue a BAL_T; se conservan las diferencias entre jugadores, líneas y perfiles.
const BAL_T=PLAYER_SCALE.online.target,SN={};
const xiQuality=sq=>{const xi=autoXI(sq,0),sl=slots(0),want=exactSlots(0);return xi.reduce((a,i,k)=>a+roleOvr(sq[i],sl[k],want[k]),0)/11};
const squadN=id=>SN[id]||(SN[id]=(()=>{const s=rawSquad(id),dl=BAL_T-xiQuality(s),lo=PLAYER_SCALE.online.min,hi=PLAYER_SCALE.online.max;return s.map(x=>({...x,r:Math.max(lo,Math.min(hi,Math.round(x.r+dl))),at:Object.fromEntries(ATTRS.map(a=>[a,x.p!=='POR'&&goalkeeperOnly.includes(a)?15:Math.max(lo,Math.min(hi,clampA(x.at[a]+dl)))]))}))})());
const squadMode=(id,mix)=>mix?squadN(id):rawSquad(id);
const squad=id=>MIX?squadN(id):rawSquad(id);
// Torneos barriales/regionales (fantasía, no oficiales). IDs resueltos contra los clubes existentes; los del Promocional Amateur usan sus IDs actuales (fcezeiza, defglew, metalurgico, atpilar, hacoaj, controlorientado, belgranozarate, barrancas, bacity, everton, alumni, estrellaberisso, mandarinas, udprovincial, etc.).
const CUPS=[{"id": "sur", "name": "Capo del Sur", "clubs": ["racing", "independiente", "lanus", "banfield", "defensa", "losandes", "quilmes", "santelmo", "temperley", "tristansuarez", "arsenal", "argentinoquilmes", "brownadrogue", "docksud", "sanmartinburzaco", "talleresre", "camioneros", "estrelladelsur", "victorianoarenas", "berazategui", "canuelas", "claypole", "porvenir", "fcezeiza", "defglew", "juventudbernal"], "title": "Copa «Capo del Sur»"}, {"id": "oeste", "name": "Capo del Oeste", "clubs": ["almirantebrown", "almagro", "moron", "estudiantesba", "sanmiguel", "midland", "argentinomerlo", "liniers", "laferrere", "deportivomerlo", "ituzaingo", "sportivoitaliano", "uai", "alem", "mercedes", "juventudunida", "lugano", "centroespanol", "atlas", "jjurquiza", "flandria", "lujan", "muniz", "yupanqui", "paraguayo", "sat", "metalurgico"], "title": "Copa «Capo del Oeste»"}, {"id": "norte", "name": "Capo del Norte", "clubs": ["tigre", "platense", "chacarita", "colegiales", "acassuso", "defensoresunidos", "armenio", "realpilar", "villadalmine", "centralballester", "puertonuevo", "escobar", "atpilar", "hacoaj", "controlorientado", "belgranozarate"], "title": "Copa «Capo del Norte»"}, {"id": "caba", "name": "Capo de CABA", "clubs": ["boca", "river", "sanlorenzo", "velez", "argentinos", "huracan", "barracas", "riestra", "allboys", "atlanta", "defensoresbelgrano", "nuevachicago", "ferro", "comunicaciones", "excursionistas", "espanol", "lamadrid", "sacachispas", "sportivobarracas", "fenix", "barrancas", "bacity"], "title": "Copa «Capo de CABA»"}, {"id": "cuyo", "name": "Copa de Cuyo", "clubs": ["rivadavia", "gimnasiamza", "godoycruz", "maipu", "sanmartinsj", "atsanmartinmza", "fadep", "huracanlh", "juventudsl", "pacificoga", "desamparados", "ra_estudiantessl"], "title": "Copa de Cuyo"}, {"id": "litoral", "name": "Copa del Litoral", "clubs": ["newells", "rosario", "union", "colon", "rafaela", "patronato", "chaco", "argentinorosario", "centralcordobarosario", "leones", "nuevejulio", "bmitre", "bocaunidos", "soldeamerica", "sanmartinformosa", "sarmientores", "gimcdu", "lasparejas", "vilelas", "juventudunidag", "colonsj", "huracangoya", "laishi"], "title": "Copa del Litoral"}, {"id": "noa", "name": "Copa del Noroeste Argentino (NOA)", "clubs": ["atletico", "centralcba", "centralnorte", "gimnasiajujuy", "gimnasiatiro", "guemes", "mitre", "sanmartintuc", "tucumancentral", "antoniana", "sarmientolb", "zapla", "concepcionfc", "villacubas"], "title": "Copa del Noroeste Argentino (NOA)"}, {"id": "patagonia", "name": "Copa de la Patagonia", "clubs": ["madryn", "cipolletti", "rincon", "soldemayo", "costabrava", "germinal", "gbrown", "alianzacc", "ra_escorpion"], "title": "Copa de la Patagonia"}, {"id": "cordoba", "name": "Copa Córdoba", "clubs": ["talleres", "belgrano", "instituto", "racingcba", "estudiantesrc", "atenas", "sportivobelgrano", "argmontemaiz", "pazjuniors", "ra_9dejuliom"], "title": "Copa Córdoba"}, {"id": "bonaerense", "name": "Copa Bonaerense", "clubs": ["estudiantes", "gimnasia", "aldosivi", "sarmiento", "agropecuario", "ciudadbolivar", "villasancarlos", "cambaceres", "alvarado", "kimberley", "circulo", "santamarina", "douglashaig", "gimchivilcoy", "indchivilcoy", "linqueno", "defbelgranovr", "olimpo", "villamitre", "everton", "alumni", "estrellaberisso", "mandarinas", "uribelarrea", "udprovincial", "huracaniw", "racingolavarria", "mascherano", "ra_paranasn"], "title": "Copa Bonaerense"}, {"id": "regional", "name": "Regional Amateur 2026", "clubs": RREG.flatMap(g=>g[1]), "zonas": RREG, "title": "Torneo Regional Amateur 2026", "nac": 1}, {"id": "interior", "name": "Argentino del Interior 2027", "clubs": ["santamarina", "sarmientores", "soldemayo", "tucumancentral", "alianzacc", "laishi", "mascherano", "villacubas", "pazjuniors", "racingolavarria", "colonsj", "concepcionfc", "huracangoya", "desamparados", "ra_escorpion", "ra_paranasn"], "title": "Torneo Argentino del Interior 2027", "nac": 1}];
// los clubes nuevos del Regional también juegan la copa de su zona (los que ya estaban van primero)
Object.entries(RCOP).forEach(([k,l])=>{const c=CUPS.find(x=>x.id==k).clubs;l.split(' ').forEach(x=>{const id='ra_'+x;if(!c.includes(id))c.push(id)})});
// Rivales al azar de una copa regional: al menos la mitad sale de los clubes con plantel publicado, para que los conocidos de la zona no
// se pierdan entre los muchos del Regional. En los torneos nacionales (nac) y en el resto, puro azar.
function rivalesAlAzar(pool,n,cup){const mez=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a},a=mez(pool);if(!cup||cup.nac||cup.intl)return a.slice(0,n);
 const g=a.filter(genericos),p=a.filter(x=>!genericos(x)),k=Math.min(p.length,Math.max(Math.ceil(n/2),n-g.length));return mez([...p.slice(0,k),...g.slice(0,n-k)])}
// Excepciones de color (opcional). Los colores salen solos del PNG del escudo; si alguno sale mal, forzalo acá con { idDelClub: ['#principal','#secundario'] }.
const COLOR_OVERRIDES={};   // colores base de la camiseta de los clubes con diseño propio (ver KIT_STYLES en index.html)
['river','boca','racing','sanlorenzo','velez','newells','estudiantes','atletico','gimnasia','talleres','instituto','union','banfield','aldosivi','uy_penarol','uy_liverpool','uy_wanderers','uy_rampla'].forEach(id=>{const t=TM[id];if(t)COLOR_OVERRIDES[id]=[t.c1,t.c2]});
// Cargar planteles por datos (jugadores reales, nuevas ligas): loadSquads({ idClub: [ {p:'DEL',n:'L. Nombre',r:78,at:{rem:85}}, ... ] }). at es opcional y puede ser parcial.
// squadsRev sube con cada loadSquads: los cachés que dependen de los planteles (p. ej. preStrengthCache del motor) lo usan para invalidarse.
let SQREV=0;const squadsRev=()=>SQREV;
const loadSquads=o=>{for(const id in o){REAL[id]=o[id];delete SQ[id];delete SN[id]}SQREV++},mkPlayer=(p,r,n,key)=>withAt({p,n:n||'J. Prueba',r},key||n||'x');
// ===== Filosofías tácticas (solo partidas online; las elige cada usuario, no son etiquetas de los clubes) =====
// off: ajuste de atributos SOLO de esa línea mientras dura la partida (no se guarda en los jugadores); hay ventajas y costos.
// ev: ajustes de la jugada: atk = frecuencia de ataque propio, oppAtk = ataques que concede, lostDef/lostAtk = pérdida de pelota del rival cuando defiende / propia cuando ataca, foul = frecuencia de faltas, direct = juego directo, guard = conversión de los remates rivales (protección del área / espacios atrás).
const PHIL_OPTS=['rustica','lirica','ofensiva'];
const PHIL={
 rustica:{nombre:'Rústica',desc:'Muralla y juego directo: más marca, fuerza y arquero, y pelota larga; a cambio, menos pase en el medio, menos gol arriba, más faltas y menos llegadas.',off:{POR:{ref:2,par:3,sal:2},DEF:{mar:4,ant:3,fue:3,cab:3},MED:{mar:3,ant:2,pas:-4,ctl:-3},DEL:{rem:-3,des:-3}},ev:{atk:-.008,oppAtk:0,lostDef:.021,lostAtk:0,foul:1.18,direct:.3,guard:.98}},
 lirica:{nombre:'Lírica',desc:'Toque y circulación: mejor pase, salida y control, menos pérdidas y faltas; a cambio, menos marca y fuerza atrás, tarda más en llegar y sufre más la contra.',off:{POR:{pie:4,pas:3},DEF:{pas:3,ctl:3,mar:-4,ant:-3,fue:-3},MED:{pas:5,ctl:5,fue:-3},DEL:{pas:2,ctl:2}},ev:{atk:-.008,oppAtk:.003,lostDef:0,lostAtk:-.018,foul:.9,direct:0,guard:1}},
 ofensiva:{nombre:'Ofensiva',desc:'Vértigo y área rival: delanteros más veloces, desmarque, gambeta y más llegadas; a cambio, menos marca atrás y en el medio, arquero con menos reflejos y el rival también llega más.',off:{POR:{ref:-2,par:-2},DEF:{mar:-4,ant:-4},MED:{mar:-3},DEL:{rem:4,des:5,reg:3,vel:2,ace:2}},ev:{atk:.022,oppAtk:.016,lostDef:0,lostAtk:0,foul:1,direct:0,guard:1.02}}};
const validPhil=x=>PHIL_OPTS.includes(x)?x:'equilibrada';
const phOff=(ph,line,a)=>{const o=PHIL[ph];return o&&o.off[line]?o.off[line][a]||0:0};
const phDelta=(ph,line)=>{const o=PHIL[ph],w=(PROFILES[line]||PROFILES.MED).w;let s=0;if(o&&o.off[line])for(const a in w)s+=w[a]*(o.off[line][a]||0);return s};
const phApply=(at,line,ph)=>{const o=PHIL[ph]&&PHIL[ph].off[line];if(!o)return at;const n={...at};for(const a in o)n[a]=clampA(n[a]+o[a]);return n};
// Fuerza efectiva en el modo normal: las diferencias reales entre jugadores se atenúan (K) alrededor de C al calcular el partido; los datos no se modifican.
const NORMAL={K:.5,C:62};
// Torneos barriales: región y formatos que ofrece cada competición (liga1/liga2 = todos contra todos, copa = eliminación directa).
const CUP_META={sur:{desc:'El sur del conurbano: Avellaneda, Lanús, Quilmes, Lomas, Almirante Brown y alrededores.',region:'Conurbano Sur',fmts:['liga1','liga2','copa']},oeste:{desc:'El oeste del conurbano y su ascenso: Morón, Merlo, La Matanza, Ituzaingó y más.',region:'Conurbano Oeste',fmts:['liga1','liga2','copa']},norte:{desc:'La zona norte: Tigre, Vicente López, San Isidro, Pilar, Escobar y Zárate.',region:'Conurbano Norte',fmts:['liga1','liga2','copa']},caba:{desc:'Los clubes de la Ciudad de Buenos Aires, de Primera al ascenso.',region:'CABA',fmts:['liga1','liga2','copa']},cuyo:{desc:'Mendoza, San Juan y San Luis, frente a frente.',region:'Cuyo',fmts:['liga1','liga2','copa']},litoral:{desc:'Santa Fe, Entre Ríos, Corrientes, Misiones, Chaco y Formosa: Rosario, Santa Fe, Paraná y más.',region:'Litoral',fmts:['liga1','liga2','copa']},noa:{desc:'Tucumán, Salta, Jujuy, Catamarca, La Rioja y Santiago del Estero.',region:'NOA',fmts:['liga1','liga2','copa']},patagonia:{desc:'Los clubes del sur del país, de La Pampa y Neuquén a Tierra del Fuego.',region:'Patagonia',fmts:['liga1','liga2','copa']},cordoba:{desc:'Córdoba capital y el interior provincial.',region:'Córdoba',fmts:['liga1','liga2']},regional:{desc:'Los 245 clubes de la edición, de las ocho regiones del país.',region:'Interior',fmts:['copa','liga1','liga2'],ida:1},interior:{desc:'El torneo nuevo: los cuatro que bajaron del Federal A y doce finalistas del Regional.',region:'Interior',fmts:['liga1','liga2','copa']},
bonaerense:{desc:'El interior de la provincia: La Plata, Mar del Plata, Bahía Blanca, Tandil y más.',region:'Provincia de Buenos Aires',fmts:['liga1','liga2','copa']}};
// ---- Catálogo único de competiciones (Bloque 1). Lo usan salas privadas, partida aleatoria y salas públicas: una sola fuente de verdad.
// Mata-mata: solo llaves completas (4, 8, 16 o 32), sin byes. Partida aleatoria: RANDOM_N (= MIN_HUMANOS) personas, solo competiciones con al menos esa cantidad de clubes y solo liga.
const KO_SIZES=[2,4,8,16,32],LIGA_SIZES=[2,4,6,8,10,12,16,20],CUSTOM_KO_SIZES=[4,8,16,32,64],CUSTOM_LIGA_SIZES=[4,6,8,10,12,14,16,18,20,22,24,26,28,30],MIN_HUMANOS=8,MIN_EQUIPOS=8,RANDOM_N=MIN_HUMANOS;   // mínimos compartidos (cliente, servidor, Worker, motor, ranking): MIN_HUMANOS = personas reales (salas públicas, partida aleatoria, ranking online); MIN_EQUIPOS = equipos del torneo para sumar al ranking
// Salas oficiales del sistema (se encienden con SALAS_OFICIALES="1" en el Worker): una por tamaño. Cada vez que se abre una, se sortean torneo y formato entre
// todo el catálogo. Nunca a dos ruedas: con 8 jugadores duraba unos 40 minutos (prueba del dueño, 23/12/2026).
const SALAS_OFICIALES=[{id:'of8',n:8},{id:'of10',n:10},{id:'of12',n:12}];
const oficialFmts=(e,n)=>e.fmts.filter(f=>f!='liga2'&&(e.sizes[f]||[]).includes(n));
// evitar: torneos que ya se ven en otra sala oficial o que acaban de salir en esta
function sorteoOficial(t,evitar,rnd){const R=rnd||Math.random,av=new Set(evitar||[]),el=a=>a[Math.floor(R()*a.length)%a.length],T=catalog().filter(e=>oficialFmts(e,t.n).length),L=T.filter(e=>!av.has(e.key)),e=el(L.length?L:T);return e?{div:e.key,fmt:el(oficialFmts(e,t.n))}:null}
const sorteoVale=(t,x)=>{const e=x&&typeof x=='object'&&catalog().find(q=>q.key==x.div);return!!e&&oficialFmts(e,t.n).includes(x.fmt)};
function catalog(){const out=[];
 DIVS.filter(d=>d.ok).forEach(d=>out.push({key:d.id,id:d.id,cat:'clasico',name:d.name,region:d.country,clubs:d.teams.length,fmts:['liga1','liga2','copa','mixto','grupos']}));
 CUPS.forEach(c=>{const m=CUP_META[c.id]||{};out.push({key:'cup:'+c.id,id:c.id,cat:'barrial',name:c.name,title:c.title,region:m.region||'',clubs:c.clubs.length,fmts:(m.fmts||['liga1','liga2']).slice()})});
 return out.map(e=>({...e,sizes:Object.fromEntries(e.fmts.map(f=>[f,f=='copa'?KO_SIZES.filter(n=>n<=e.clubs):f=='grupos'?[8,12,16,32].filter(n=>n<=e.clubs):[...new Set([...LIGA_SIZES.filter(n=>n<=e.clubs),...(e.cat=='barrial'&&e.clubs<=40?[e.clubs]:[])])]])),random:e.clubs>=RANDOM_N,randomFmts:e.clubs>=RANDOM_N?e.fmts.filter(f=>f=='liga1'||f=='liga2'):[]}))}
// Estadio de cada club (césped): calidad 1-5 estrellas según su división y un diseño propio y fijo (hash del id: igual en servidor, clientes y carreras).
const STQ={ar1:5,ar2:4,ar3:3,ar5:3,ar4:2,ar6:1,uy1:4,uy2:2},STP=['v','h','d','c','m','u','i'];
const stHash=s=>{let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;return h>>>0};
function stadiumOf(teamId,div){const h=stHash(teamId),r=k=>((stHash(teamId+'|'+k)%1000)/1000);const d=div||((DIVS.find(x=>x.teams&&x.teams.some(t=>t.id===teamId))||{}).id);const q=STQ[d]||3;
 const pat=q>=5?['v','h','d','c','m','u'][h%6]:q<=1?['u','i','i','v','h'][h%5]:STP[h%STP.length];   // 5★: diseños prolijos (sin irregular); 1★: más irregulares
 return{q,pat,hue:118+r('hue')*22,sat:38+r('sat')*16,lit:30+r('lit')*7,n:[8,10,12,14][stHash(teamId+'n')%4],ct:.035+r('ct')*.045*(q/5+.3),wear:Math.min(1,Math.max(0,(5-q)/4*.85+(r('wear')-.5)*.25)),seed:h}}
// Sedes neutrales (escudo del centro de la cancha = club DUEÑO del estadio; o:null = estadio sin club, sin escudo). Actualizable por temporada:
// para 2027 alcanza con agregar las entradas nuevas. Si una temporada no está cargada se usa la última disponible.
const VENUES={
 copa:{2026:[ // Copa Argentina 2026, sedes publicadas por la organización
  {n:'Estadio Ciudad de Caseros',o:'estudiantesba'},{n:'Estadio Ciudad de Lanús',o:'lanus'},{n:'Estadio Florencio Sola',o:'banfield'},{n:'Estadio Julio Humberto Grondona',o:'arsenal'},
  {n:'Estadio Norberto Tomaghello',o:'defensa'},{n:'Estadio Nuevo Francisco Urbano',o:'moron'},{n:'Estadio José Dellagiovanna',o:'tigre'},{n:'Estadio Centenario Ciudad de Quilmes',o:'quilmes'},
  {n:'Estadio Alfredo Beranger',o:'temperley'},{n:'Estadio Eduardo Gallardón',o:'losandes'},
  {n:'Estadio Único La Pedrera',o:null},{n:'Estadio Coloso Marcelo Bielsa',o:'newells'},{n:'Estadio 15 de Abril',o:'union'},{n:'Estadio Nuevo Monumental',o:'rafaela'},
  {n:'Estadio Gigante de Arroyito',o:'rosario'},{n:'Estadio Padre Ernesto Martearena',o:null},{n:'Estadio Julio César Villagra',o:'belgrano'},{n:'Estadio Mario Alberto Kempes',o:null},
  {n:'Estadio Único Madre de Ciudades',o:null},{n:'Estadio Malvinas Argentinas',o:null}]},
 finales:{ // estadio realmente elegido para cada final
  'ar1:apertura':{2026:{n:'Estadio Mario Alberto Kempes',o:null}},   // final Apertura 2026 (Córdoba, estadio provincial)
  'ar1:clausura':{2026:{n:'Estadio Único Diego Armando Maradona',o:null}},   // final Clausura 2026 (La Plata, estadio provincial)
  'ar2:final':{2026:{n:'Estadio Julio César Villagra',o:'belgrano'}}},
 // Copa AUF Uruguay: semifinales y final en cancha neutral (reglamento 2026; sedes 2026 según Wikipedia «Copa AUF Uruguay 2026»). Octavos y cuartos con localía.
 uycopa:{2026:{sf:[{n:'Estadio Silvestre Octavio Landoni (Durazno)',o:null},{n:'Estadio Parque Alfredo Víctor Viera',o:'uy_wanderers'}],f:{n:'Estadio Centenario',o:null}}}};   // final Primera Nacional 2026 (Godoy Cruz - Tristán Suárez)
const vYear=(o,y)=>{if(!o)return null;if(o[y])return o[y];const ks=Object.keys(o).map(Number).sort((a,b)=>a-b),k=ks.filter(x=>x<=y).pop()||ks[ks.length-1];return k!=null?o[k]:null};
// Sede de un partido neutral: 'copa' elige una de las sedes de la temporada según el cruce (determinista); una final usa su estadio cargado.
function venueFor(kind,year,key){if(kind==='uy:copa'){const o=vYear(VENUES.uycopa,year);if(!o)return null;return key==='final'?o.f:o.sf[(+key||0)%o.sf.length]}if(kind==='copa'){const L=vYear(VENUES.copa,year);if(!L||!L.length)return null;return L[stHash(String(key))%L.length]}return vYear(VENUES.finales[kind],year)}
// Estadio de cada club para el sorteo de sede del mano a mano al azar. Fuentes: planteles/fuentes/estadios-2026.md. Un club sin nombre confirmado no figura y se muestra «Cancha de (club)».
// Dos clubes con el mismo nombre comparten cancha. ESTADIOS_USO: otras canchas donde un club hace de local (tampoco le pueden tocar como sede neutral).
/*ESTADIOS*/const ESTADIOS={argentinos:'Estadio Diego Armando Maradona',atletico:'Estadio Monumental Presidente José Fierro',banfield:'Estadio Florencio Sola',barracas:'Estadio Claudio Fabián Tapia',belgrano:'Estadio Julio César Villagra',boca:'Estadio Alberto José Armando',centralcba:'Estadio Alfredo Terrera',defensa:'Estadio Norberto Tomaghello',madryn:'Estadio Abel Sastre',riestra:'Estadio Guillermo Laza',estudiantes:'Estadio Jorge Luis Hirschi',gimnasia:'Estadio Juan Carmelo Zerillo',gimnasiamza:'Estadio Víctor Antonio Legrotaglie',godoycruz:'Estadio Feliciano Gambarte',huracan:'Estadio Tomás Adolfo Ducó',rivadavia:'Estadio Bautista Gargantini',independiente:'Estadio Libertadores de América',instituto:'Estadio Juan Domingo Perón',lanus:'Estadio Ciudad de Lanús',newells:'Estadio Coloso Marcelo Bielsa',platense:'Estadio Ciudad de Vicente López',racing:'Estadio Presidente Juan Domingo Perón',river:'Estadio Más Monumental',rosario:'Estadio Gigante de Arroyito',sanlorenzo:'Estadio Pedro Bidegain',sarmiento:'Estadio Eva Perón',talleres:'Estadio Francisco Cabasés',tigre:'Estadio José Dellagiovanna',union:'Estadio 15 de Abril',velez:'Estadio José Amalfitani',agropecuario:'Estadio Ofelia Rosenzuaig',aldosivi:'Estadio José María Minella',allboys:'Estadio Islas Malvinas',almagro:'Estadio Tres de Febrero',almirantebrown:'Estadio Fragata Presidente Sarmiento',arsenal:'Estadio Julio Humberto Grondona',rafaela:'Estadio Nuevo Monumental',atlanta:'Estadio Don León Kolbowski',ciudadbolivar:'Estadio Municipal Eva Perón',centralnorte:'Estadio Dr. Luis Güemes',chacarita:'Estadio de Chacarita Juniors',chaco:'Estadio Juan Alberto García',cipolletti:'Estadio La Visera de Cemento',colegiales:'Estadio de Colegiales',colon:'Estadio Brigadier General Estanislao López',defensoresbelgrano:'Estadio Juan Pasquale',maipu:'Estadio Omar Higinio Sperdutti',moron:'Estadio Nuevo Francisco Urbano',estudiantesba:'Estadio Ciudad de Caseros',estudiantesrc:'Estadio Ciudad de Río Cuarto',excursionistas:'Estadio de Excursionistas',ferro:'Estadio Arquitecto Ricardo Etcheverry',gimnasiajujuy:'Estadio 23 de Agosto',gimnasiatiro:'Estadio El Gigante del Norte',losandes:'Estadio Eduardo Gallardón',midland:'Estadio Ferrocarril Midland',mitre:'Estadio Aurinegro',patronato:'Estadio Presbítero Bartolomé Grella',quilmes:'Estadio Centenario Ciudad de Quilmes',racingcba:'Estadio Miguel Sancho',sanmartinformosa:'Estadio 17 de Octubre',sanmartinsj:'Estadio Ingeniero Hilario Sánchez',sanmartintuc:'Estadio La Ciudadela',santelmo:'Estadio Dr. Osvaldo Francisco Baletto',temperley:'Estadio Alfredo Beranger',tristansuarez:'Estadio 20 de Octubre',nuevejulio:'Estadio Germán Solterman',zapla:'Estadio Emilio Fabrizzi',alvarado:'Estadio José María Minella',argmontemaiz:'Estadio Modesto Marrone',atenas:'Estadio 9 de Julio',atsanmartinmza:'Estadio General José de San Martín',bmitre:'Estadio Ernesto Tito Cucchiaroni',bocaunidos:'Estadio Leoncio Benítez',circulo:'Estadio Guillermo Trama',costabrava:'Estadio Nuevo Pacaembú',defbelgranovr:'Estadio Salomón Boeseldín',vilelas:'Estadio Vilelas',rincon:'Estadio Elías Moisés Gómez',douglashaig:'Estadio Miguel Morales',linqueno:'Estadio Leonardo Costa',escobar:'Estadio Armenia',fadep:'Predio FADEP',germinal:'Estadio El Fortín (Rawson)',gimcdu:'Estadio Manuel y Ramón Núñez',gimchivilcoy:'Estadio José María Paz',guemes:'Estadio Arturo Jiya Miranda',gbrown:'Estadio Raúl Conti',huracaniw:'Estadio Bruno Lentini',huracanlh:'Estadio General San Martín',indchivilcoy:'Estadio Raúl Orlando Lungarzo',antoniana:'Estadio Fray Honorato Pistoia',juventudunidag:'Estadio De los Eucaliptos',juventudsl:'Estadio Mario Sebastián Diez',kimberley:'Estadio José Alberto Valle',olimpo:'Estadio Roberto Natalio Carminatti',sarmientolb:'Estadio Ciudad de la Banda',soldeamerica:'Estadio Sol de América',sportivobelgrano:'Estadio Juan Pablo Francia',lasparejas:'Estadio La Perrera',villamitre:'Estadio El Fortín (Bahía Blanca)',acassuso:'Estadio La Quema',argentinomerlo:'Estadio Juan Carlos Brieva',argentinoquilmes:'Estadio Doctor Isidoro Iriarte',berazategui:'Estadio Norman Lee',brownadrogue:'Estadio Lorenzo Arandilla',camioneros:'Estadio Hugo Moyano',comunicaciones:'Estadio Alfredo Ramos',defensoresunidos:'Estadio Gigante de Villa Fox',armenio:'Estadio Armenia',deportivomerlo:'Estadio José Manuel Moreno',docksud:'Estadio de los Inmigrantes',flandria:'Estadio Carlos V',laferrere:'Estadio Deportivo Laferrere',liniers:'Estadio Juan Antonio Arias',lujan:'Estadio Primero de Abril',nuevachicago:'Estadio República de Mataderos',realpilar:'Estadio Municipal de Pilar',sanmartinburzaco:'Estadio Francisco Boga',sanmiguel:'Complejo Olímpico de San Miguel',sportivoitaliano:'Estadio República de Italia',talleresre:'Estadio Pablo Comelli',villadalmine:'Estadio El Coliseo de Mitre y Puccini',villasancarlos:'Estadio Genancio Sálice',argentinorosario:'Estadio José María Olaeta',atlas:'Estadio Ricardo Puga',canuelas:'Estadio Jorge Alfredo Arín',centralballester:'Estadio de Central Ballester',centralcordobarosario:'Estadio Gabino Sosa',centroespanol:'Estadio de Ituzaingó',claypole:'Estadio Rodolfo Vicente Capocasa',cambaceres:'Estadio 12 de Octubre',espanol:'Estadio Nueva España',paraguayo:'Estadio de Deportivo Paraguayo',porvenir:'Estadio Gildo Francisco Ghersinich',estrelladelsur:'Estadio Claudio Tapia (Alejandro Korn)',fenix:'Estadio José Manuel Moreno',lamadrid:'Estadio Enrique VI',ituzaingo:'Estadio de Ituzaingó',jjurquiza:'Estadio Ramón Roque Martín',juventudunida:'Estadio Ciudad de San Miguel',alem:'Estadio Leandro Nicéforo Alem',leones:'Estadio Antonio Di Giácomo',lugano:'Estadio José María Moraños',mercedes:'Estadio Liga Mercedes',puertonuevo:'Estadio Rubén Carlos Vallejos',sacachispas:'Estadio Beto Larrosa',sportivobarracas:'Estadio Nuevo Francisco Urbano',uai:'Estadio Monumental de Villa Lynch',victorianoarenas:'Estadio Saturnino Moure',yupanqui:'Estadio Ciudad Evita',atpilar:'Estadio Atlético Pilar',belgranozarate:'Estadio Luis Vallejos',defglew:'Estadio Glorioso de Parque Roma',metalurgico:'Estadio Deportivo Metalúrgico',estrellaberisso:'Estadio José Manuel Vicente',everton:'Estadio Oscar Funes',fcezeiza:'Estadio Santiago Maratea',mandarinas:'Estadio Genaro Omar Redruello',hacoaj:'Estadio Shimon Peres',sat:'Estadio 12 de Agosto',udprovincial:'Estadio Enrique Chiosso',uribelarrea:'Estadio Alberto Pinto Caetano',uy_albion:'Estadio Luis Franzini',uy_boston:'Estadio Campeones Olímpicos',uy_central:'Estadio Parque Palermo',uy_cerro:'Estadio Monumental Luis Tróccoli',uy_cerrolargo:'Estadio Antonio Ubilla',uy_danubio:'Estadio Jardines del Hipódromo',uy_defensor:'Estadio Luis Franzini',uy_maldonado:'Estadio Domingo Burgueño Miguel',uy_juventud:'Estadio Parque Artigas (Las Piedras)',uy_liverpool:'Estadio Belvedere',uy_torque:'Estadio Charrúa',uy_wanderers:'Estadio Parque Alfredo Víctor Viera',uy_nacional:'Estadio Gran Parque Central',uy_penarol:'Estadio Campeón del Siglo',uy_progreso:'Estadio Abraham Paladino',uy_racing:'Estadio Parque Osvaldo Roberto',uy_atenas:'Estadio Ateniense',uy_cerrito:'Estadio Parque Maracaná',uy_bellavista:'Estadio José Nasazzi',uy_colon:'Estadio Parque Palermo',uy_fenix:'Estadio Parque Capurro',uy_huracan:'Estadio Parque Palermo',uy_laluz:'Estadio Parque Palermo',uy_miramar:'Estadio Charrúa',uy_oriental:'Estadio Parque Palermo',uy_paysandu:'Estadio Parque Artigas (Paysandú)',uy_plaza:'Estadio Juan Gaspar Prandi',uy_rentistas:'Estadio Complejo Rentistas',uy_riverplate:'Estadio Parque Federico Omar Saroldi',uy_tacuarembo:'Estadio Raúl Goyenola',uy_uruguaymvd:'Estadio Parque ANCAP'};
const ESTADIOS_USO={talleres:['Estadio Mario Alberto Kempes'],centralcba:['Estadio Único Madre de Ciudades'],godoycruz:['Estadio Malvinas Argentinas'],bocaunidos:['Estadio José Antonio Romero Feris'],uy_liverpool:['Estadio Parque Alfredo Víctor Viera'],uy_boston:['Estadio Parque Artigas (Las Piedras)']};/*FIN*/
const canchaDe=id=>ESTADIOS[id]||('Cancha de '+((TM[id]||{}).name||id));
const paisDe=id=>String(id).startsWith('uy_')?'uy':'ar',sedeKey=n=>String(n).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/^estadio /,'').trim();
// Todas las sedes: la cancha de cada club del juego más los estadios sin club ya cargados en VENUES. o = club dueño (césped y escudo), p = país, u = clubes que la usan.
const SEDE_DUENO={uy_defensor:'Estadio Luis Franzini',armenio:'Estadio Armenia',ituzaingo:'Estadio de Ituzaingó'};   // canchas compartidas: de quién es (si no, la del primero de la lista)
let SEDES=null;
function sedes(){if(SEDES)return SEDES;const M=new Map(),add=(n,o,p)=>{const k=p+sedeKey(n);let v=M.get(k);if(!v)M.set(k,v={n,o:o||null,p,u:[]});if(o){if(!v.o)v.o=o;if(!v.u.includes(o))v.u.push(o)}return v};
 const sin=(L,p)=>L.filter(v=>!v.o).forEach(v=>{add(v.n,null,p).l=1}),uc=vYear(VENUES.uycopa,9999);sin(vYear(VENUES.copa,9999),'ar');sin(Object.values(VENUES.finales).map(o=>vYear(o,9999)),'ar');sin([...uc.sf,uc.f],'uy');
 DIVS.filter(d=>d.ok).forEach(d=>d.teams.forEach(t=>{const p=paisDe(t.id),v=add(canchaDe(t.id),t.id,p);if(v.l)v.o=null;(ESTADIOS_USO[t.id]||[]).forEach(n=>{const x=M.get(p+sedeKey(n))||add(n,null,p);if(!x.u.includes(t.id))x.u.push(t.id)})}));
 for(const id in SEDE_DUENO){const v=M.get(paisDe(id)+sedeKey(SEDE_DUENO[id]));if(v)v.o=id}
 return SEDES=[...M.values()]}
// Sedes neutrales posibles entre dos clubes: del país de los dos (o de cualquiera de los dos si son de distinto país) y nunca una cancha que use alguno.
const sedesPara=(a,b)=>{const P=[paisDe(a),paisDe(b)];return sedes().filter(v=>P.includes(v.p)&&!v.u.includes(a)&&!v.u.includes(b))};
// Tabla Anual de la Primera uruguaya 2026 (orden final; Wikipedia «Campeonato Uruguayo de Primera División 2026», fuente AUF, consultada el 22/12/2026).
// Define los 2 pases libres de la Copa AUF Uruguay 2027 (los 2 mejores de la temporada anterior). Desde la 2.ª temporada de una carrera se usa la tabla de la carrera.
// Uruguay, datos reales para la primera temporada (2027). UY_ASC_PREV: ascendidos 2026 en orden (campeón, vice, 3.er ascenso); ocupan en la Tabla Anual los lugares de los que bajaron y así se arman los grupos del Torneo Inicial.
// UY_PROM_PREV: puntos de la Tabla Anual 2026 (37 partidos) de los que siguen en Primera, para la tabla del descenso. Los ascendidos promedian solo la temporada en juego.
const UY_ASC_PREV=['uy_plaza','uy_rentistas','uy_colon'],UY_PROM_PREV={uy_penarol:69,uy_torque:65,uy_racing:64,uy_maldonado:63,uy_liverpool:62,uy_nacional:62,uy_wanderers:57,uy_albion:49,uy_central:44,uy_defensor:43,uy_cerro:42,uy_juventud:41,uy_boston:40};
const UY_ANUAL_PREV=['uy_penarol','uy_torque','uy_racing','uy_maldonado','uy_liverpool','uy_nacional','uy_wanderers','uy_albion','uy_central','uy_defensor','uy_cerro','uy_juventud','uy_boston','uy_cerrolargo','uy_progreso','uy_danubio'];
// Clubes cuyas medias tenían sumado un +10 hasta el 22/12/2026 (planteles/escala-medias.json). Solo se usa para pasar a la escala real las carreras guardadas antes.
const MAS10=new Set('acassuso agropecuario aldosivi allboys almagro almirantebrown argentinos atlanta atletico banfield barracas belgrano bo_alwaysready bo_blooming bo_bolivar bo_petrolero boca br_atleticomg br_botafogo br_bragantino br_corinthians br_cruzeiro br_flamengo br_fluminense br_gremio br_mirassol br_palmeiras br_santos br_saopaulo br_vasco centralcba centralnorte chacarita chaco ciudadbolivar cl_audax cl_coquimbo cl_ohiggins cl_palestino cl_ucatolica co_america co_junior co_medellin co_millonarios co_santafe co_tolima colegiales colon defensa defensoresbelgrano ec_barcelona ec_cuenca ec_idv ec_ldu ec_macara estudiantes estudiantesba estudiantesrc ferro gimnasia gimnasiajujuy gimnasiamza gimnasiatiro godoycruz guemes huracan independiente instituto lanus losandes madryn maipu midland mitre moron newells nuevachicago patronato pe_alianza pe_cienciano pe_cristal pe_cusco pe_universitario platense py_cerro py_libertad py_olimpia py_recoleta quilmes racing racingcba rafaela riestra rivadavia river rosario sanlorenzo sanmartinsj sanmartintuc sanmiguel santelmo sarmiento talleres temperley tigre tristansuarez union uy_albion uy_atenas uy_boston uy_central uy_cerrito uy_cerro uy_cerrolargo uy_colon uy_danubio uy_defensor uy_fenix uy_huracan uy_juventud uy_laluz uy_liverpool uy_maldonado uy_miramar uy_nacional uy_oriental uy_paysandu uy_penarol uy_plaza uy_progreso uy_racing uy_rentistas uy_riverplate uy_tacuarembo uy_torque uy_uruguaymvd uy_wanderers ve_carabobo ve_caracas ve_laguaira ve_puertocabello ve_ucv velez'.split(' '));
// Puntos (en la escala real) de los clubes que en 2027 cruzaron entre la Nacional, que tenía el +10, y las categorías que no: una carrera creada con ese ajuste
// ya aplicado guarda a los que subieron con el +10 y a los que bajaron sin él, al revés que MAS10.
const CRUZA10={arsenal:4,excursionistas:5,sanmartinformosa:7,cipolletti:6,acassuso:-5,nuevachicago:-5,sanmiguel:-6,guemes:-7};
// Formatos AFA 2027 (sorteo del 22/12/2026; Wikipedia, páginas 2027 de Primera, Primera Nacional y Primera C, consultadas el 24/12/2026; zonas del Nacional cotejadas con Solo Ascenso).
// prim: los 15 cruces que se repiten en el Apertura y el Clausura. zonas: Zona A y Zona B. iz: fechas interzonales de la primera rueda (local-visitante; en la segunda se invierte).
const AR27={prim:'boca-river,independiente-racing,huracan-sanlorenzo,estudiantes-gimnasia,newells-rosario,banfield-lanus,belgrano-talleres,gimnasiamza-rivadavia,argentinos-platense,tigre-velez,barracas-riestra,defensa-sarmiento,atletico-centralcba,instituto-union,madryn-godoycruz',
 zonas:{ar2:['agropecuario,aldosivi,allboys,almagro,almirantebrown,arsenal,centralnorte,chaco,moron,excursionistas,ferro,gimnasiajujuy,mitre,patronato,quilmes,racingcba,sanmartinsj,temperley','atlanta,rafaela,chacarita,cipolletti,ciudadbolivar,colegiales,colon,defensoresbelgrano,maipu,estudiantesba,estudiantesrc,midland,gimnasiatiro,losandes,sanmartinformosa,sanmartintuc,santelmo,tristansuarez'],
  ar4:['argentinorosario,canuelas,espanol,paraguayo,estrelladelsur,fenix,lamadrid,ituzaingo,alem,lugano,mercedes,sportivobarracas,uai,victorianoarenas','atlas,barrancas,centralballester,centralcordobarosario,centroespanol,claypole,cambaceres,porvenir,jjurquiza,juventudunida,leones,puertonuevo,sacachispas,yupanqui']},
 iz:{ar2:['arsenal-midland,colon-patronato,maipu-sanmartinsj,colegiales-excursionistas,allboys-defensoresbelgrano,aldosivi-rafaela,gimnasiajujuy-sanmartintuc,losandes-temperley,agropecuario-ciudadbolivar,almirantebrown-tristansuarez,cipolletti-mitre,estudiantesrc-racingcba,estudiantesba-moron,almagro-chacarita,centralnorte-gimnasiatiro,quilmes-santelmo,chaco-sanmartinformosa,atlanta-ferro'],
  ar4:['mercedes-porvenir,estrelladelsur-atlas,paraguayo-barrancas,canuelas-juventudunida,argentinorosario-jjurquiza,lugano-centralballester,espanol-centroespanol,victorianoarenas-leones,alem-puertonuevo,lamadrid-claypole,fenix-cambaceres,uai-centralcordobarosario,sportivobarracas-yupanqui,ituzaingo-sacachispas',
   'sacachispas-espanol,argentinorosario-centralcordobarosario,porvenir-victorianoarenas,jjurquiza-uai,alem-atlas,lugano-yupanqui,canuelas-cambaceres,lamadrid-barrancas,leones-mercedes,estrelladelsur-puertonuevo,centralballester-sportivobarracas,fenix-juventudunida,paraguayo-claypole,ituzaingo-centroespanol',
   'leones-espanol,ituzaingo-yupanqui,sportivobarracas-centralcordobarosario,uai-cambaceres,fenix-claypole,lamadrid-puertonuevo,alem-porvenir,mercedes-sacachispas,lugano-centroespanol,argentinorosario-centralballester,canuelas-jjurquiza,paraguayo-juventudunida,estrelladelsur-barrancas,victorianoarenas-atlas']}};
// Puntos de Primera en 2025 y 2026 (32 partidos cada una) para la tabla de promedios 2027. Los ascendidos no tienen: promedian solo sus temporadas en Primera.
const AR_PROM_PREV={rosario:[66,62],boca:[62,63],argentinos:[57,60],river:[53,55],rivadavia:[43,57],lanus:[50,50],barracas:[49,47],velez:[40,56],gimnasia:[38,57],independiente:[47,47],sanlorenzo:[51,41],huracan:[47,44],estudiantes:[42,47],instituto:[34,55],racing:[53,36],tigre:[49,39],belgrano:[37,49],defensa:[38,47],gimnasiamza:[null,41],union:[39,42],riestra:[52,23],sarmiento:[35,40],talleres:[34,39],newells:[33,38],platense:[35,36],centralcba:[42,27],banfield:[35,33],atletico:[34,32]};
const API={REG8,INT27,REGDE,genericos,rivalesAlAzar,RREG,AR27,AR_PROM_PREV,MAS10,CRUZA10,normalizeRole,roleGroup,DTS,INTL,PREVIAS,UY_ANUAL_PREV,UY_ASC_PREV,UY_PROM_PREV,VENUES,venueFor,ESTADIOS,ESTADIOS_USO,canchaDe,paisDe,sedes,sedesPara,stadiumOf,exactSlots,roleFit,LEAGUES,KO_SIZES,LIGA_SIZES,CUSTOM_KO_SIZES,CUSTOM_LIGA_SIZES,RANDOM_N,MIN_HUMANOS,MIN_EQUIPOS,catalog,CUP_META,SALAS_OFICIALES,sorteoOficial,sorteoVale,NORMAL,PLAYER_SCALE,TEAM_TIERS,teamTier,PHIL,PHIL_OPTS,squadsRev,validPhil,phOff,phDelta,phApply,squadMode,getMix,BAL_T,xiQuality,ATTRS,PROFILES,roleOvr,loadSquads,mkPlayer,COLOR_OVERRIDES,CUPS,DIVS,TM,FM,FN,slots,autoXI,squad,setMix};if(typeof module!=='undefined')module.exports=API;else window.DATA=API;

})();
