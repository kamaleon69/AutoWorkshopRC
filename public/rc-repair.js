/*
 * RC Repair — términos de reparación en varios idiomas para buscar dentro de los manuales.
 * Clave: "Subsistema|Componente" (cuando el nombre es ambiguo) o "Componente" o "Subsistema".
 * Valores: [inglés, alemán, francés]; varios sinónimos separados por « / ».
 * Sin DOM ni red: navegador (window.RCRepair) y Node (module.exports).
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RCRepair = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const T = {
    // ---- Motor · Distribución
    'Distribución|Correa': ['timing belt / cam belt', 'Zahnriemen', 'courroie de distribution'],
    'Distribución|Cadena': ['timing chain', 'Steuerkette', 'chaîne de distribution'],
    'Distribución|Tensor': ['timing belt tensioner / tensioner', 'Spannrolle / Spanner', 'galet tendeur'],
    'Distribución|Bomba de agua': ['water pump / coolant pump', 'Wasserpumpe / Kühlmittelpumpe', 'pompe à eau'],
    'Guías de cadena': ['chain guide', 'Gleitschiene / Führungsschiene', 'guide de chaîne'],
    'Piñones': ['sprocket / camshaft sprocket', 'Zahnrad / Nockenwellenrad', 'pignon'],
    'Polea de cigüeñal': ['crankshaft pulley', 'Kurbelwellenriemenscheibe', 'poulie de vilebrequin'],
    'Variador de fase': ['camshaft adjuster / variable valve timing', 'Nockenwellenversteller', 'déphaseur'],
    'Calado': ['timing marks / valve timing', 'Steuerzeiten / OT-Markierung', 'calage de la distribution'],
    'Taqués': ['tappet / hydraulic lifter', 'Hydrostößel / Tassenstößel', 'poussoir'],
    // ---- Motor · Lubricación
    'Bomba de aceite': ['oil pump', 'Ölpumpe', 'pompe à huile'],
    'Lubricación|Filtro': ['oil filter', 'Ölfilter', "filtre à huile"],
    'Cárter': ['oil sump / oil pan', 'Ölwanne', "carter d'huile"],
    'Enfriador de aceite': ['oil cooler', 'Ölkühler', "refroidisseur d'huile"],
    'Lubricación|Sensor de presión': ['oil pressure switch / oil pressure sender', 'Öldruckschalter', 'manocontact de pression d\'huile'],
    'Válvula reguladora': ['pressure relief valve', 'Überdruckventil', 'clapet de décharge'],
    'Chupador de aceite': ['oil pickup / oil strainer', 'Ölansaugrohr / Ölsieb', 'crépine'],
    // ---- Motor · Culata
    'Junta de culata': ['cylinder head gasket / head gasket', 'Zylinderkopfdichtung', 'joint de culasse'],
    'Culata|Válvulas': ['valves / valve', 'Ventile', 'soupapes'],
    'Árbol de levas': ['camshaft', 'Nockenwelle', 'arbre à cames'],
    'Culata completa': ['cylinder head', 'Zylinderkopf', 'culasse'],
    'Guías de válvula': ['valve guide', 'Ventilführung', 'guide de soupape'],
    'Retenes de válvula': ['valve stem seal / valve stem oil seal', 'Ventilschaftabdichtung', 'joint de queue de soupape'],
    'Balancines': ['rocker arm / rocker', 'Kipphebel / Schlepphebel', 'culbuteur'],
    'Muelles de válvula': ['valve spring', 'Ventilfeder', 'ressort de soupape'],
    'Tapa de balancines': ['valve cover / rocker cover / cylinder head cover', 'Zylinderkopfhaube / Ventildeckel', 'couvre-culasse'],
    // ---- Motor · Refrigeración
    'Refrigeración|Radiador': ['radiator', 'Kühler', 'radiateur'],
    'Termostato': ['thermostat', 'Thermostat', 'thermostat'],
    'Refrigeración|Bomba de agua': ['water pump / coolant pump', 'Wasserpumpe / Kühlmittelpumpe', 'pompe à eau'],
    'Electroventilador': ['cooling fan / radiator fan', 'Kühlerlüfter', 'motoventilateur'],
    'Vaso de expansión': ['expansion tank / coolant reservoir', 'Ausgleichsbehälter', "vase d'expansion"],
    'Manguitos': ['coolant hose / hoses', 'Kühlmittelschlauch', 'durite'],
    'Refrigeración|Sensor de temperatura': ['coolant temperature sensor / temperature sender', 'Kühlmitteltemperaturgeber', 'sonde de température'],
    'Tapón de expansión': ['expansion tank cap / pressure cap', 'Verschlussdeckel', 'bouchon de vase'],
    // ---- Motor · Alimentación
    'Inyectores': ['injector / injectors', 'Einspritzdüse / Einspritzventil', 'injecteur'],
    'Bomba de combustible': ['fuel pump', 'Kraftstoffpumpe', 'pompe à carburant'],
    'Bomba de alta presión': ['high pressure pump / injection pump', 'Hochdruckpumpe / Einspritzpumpe', 'pompe haute pression'],
    'Rampa common rail': ['fuel rail / common rail', 'Kraftstoffverteiler / Rail', 'rampe commune'],
    'Regulador de presión': ['fuel pressure regulator', 'Kraftstoffdruckregler', 'régulateur de pression'],
    'Filtro de combustible': ['fuel filter', 'Kraftstofffilter', 'filtre à carburant'],
    'Depósito': ['fuel tank', 'Kraftstoffbehälter / Tank', 'réservoir de carburant'],
    'Aforador': ['fuel gauge sender / fuel level sensor', 'Kraftstoffvorratsgeber / Tankgeber', 'jauge à carburant'],
    'Carburador': ['carburettor / carburetor', 'Vergaser', 'carburateur'],
    // ---- Motor · Admisión
    'Turbo': ['turbocharger / turbo', 'Turbolader', 'turbocompresseur'],
    'EGR': ['EGR valve / exhaust gas recirculation', 'AGR-Ventil / Abgasrückführung', 'vanne EGR'],
    'Colector': ['intake manifold', 'Saugrohr / Ansaugkrümmer', "collecteur d'admission"],
    'Admisión|Filtro de aire': ['air filter / air cleaner', 'Luftfilter', 'filtre à air'],
    'Caudalímetro': ['air mass meter / mass air flow sensor / MAF', 'Luftmassenmesser', 'débitmètre'],
    'Mariposa': ['throttle body / throttle valve', 'Drosselklappe', 'boîtier papillon'],
    'Intercooler': ['intercooler / charge air cooler', 'Ladeluftkühler', 'échangeur'],
    'Sensor MAP': ['MAP sensor / manifold pressure sensor', 'Saugrohrdruckgeber / Ladedruckgeber', 'capteur de pression'],
    'Actuador del turbo': ['wastegate / turbo actuator', 'Ladedrucksteller', 'actionneur du turbo'],
    'Colector de admisión': ['intake manifold / inlet manifold', 'Saugrohr / Ansaugkrümmer', "collecteur d'admission"],
    // ---- Motor · Bloque y conjunto móvil
    'Pistones': ['piston / pistons', 'Kolben', 'piston'],
    'Segmentos': ['piston rings', 'Kolbenringe', 'segments'],
    'Bielas': ['connecting rod', 'Pleuel / Pleuelstange', 'bielle'],
    'Cigüeñal': ['crankshaft', 'Kurbelwelle', 'vilebrequin'],
    'Cojinetes de bancada': ['main bearings', 'Hauptlager / Kurbelwellenlager', 'paliers de vilebrequin'],
    'Cojinetes de biela': ['big-end bearings / connecting rod bearings', 'Pleuellager', 'coussinets de bielle'],
    'Bloque y conjunto móvil|Retenes': ['crankshaft oil seal', 'Dichtring Kurbelwelle / Simmerring', "joint spi"],
    'Bloque motor': ['cylinder block / engine block', 'Zylinderblock / Motorblock', 'bloc-moteur'],
    // ---- Motor · Encendido y precalentamiento
    'Bujías': ['spark plugs', 'Zündkerzen', "bougies d'allumage"],
    'Bobinas': ['ignition coil', 'Zündspule', "bobine d'allumage"],
    'Distribuidor': ['distributor', 'Zündverteiler', 'allumeur'],
    'Cables de encendido': ['HT leads / spark plug leads / ignition leads', 'Zündkabel', "câbles d'allumage"],
    'Calentadores': ['glow plugs', 'Glühkerzen', 'bougies de préchauffage'],
    'Relé de precalentamiento': ['glow plug relay', 'Glühzeitrelais', 'relais de préchauffage'],
    // ---- Motor · Escape y emisiones
    'Colector de escape': ['exhaust manifold', 'Abgaskrümmer', "collecteur d'échappement"],
    'Catalizador': ['catalytic converter', 'Katalysator', 'catalyseur'],
    'Filtro de partículas': ['diesel particulate filter / DPF', 'Partikelfilter / DPF', 'filtre à particules / FAP'],
    'Sonda lambda': ['lambda sensor / oxygen sensor', 'Lambdasonde', 'sonde lambda'],
    'Sensor NOx': ['NOx sensor', 'NOx-Sensor', 'capteur NOx'],
    'AdBlue / SCR': ['AdBlue / SCR', 'AdBlue / SCR', 'AdBlue / SCR'],
    'Silencioso': ['silencer / muffler / exhaust system', 'Schalldämpfer / Abgasanlage', 'silencieux'],
    'Válvula PCV': ['crankcase ventilation / PCV valve', 'Kurbelgehäuseentlüftung', 'reniflard'],
    'EVAP': ['evaporative emission / charcoal canister', 'Aktivkohlebehälter', 'canister'],
    // ---- Motor · Soportes y accesorios
    'Soportes de motor': ['engine mounting / engine mount', 'Motorlager', 'support moteur'],
    'Correa auxiliar': ['auxiliary drivebelt / V-ribbed belt / drive belt', 'Keilrippenriemen / Keilriemen', "courroie d'accessoires"],
    'Tensor auxiliar': ['drivebelt tensioner', 'Spannvorrichtung Keilrippenriemen', 'tendeur de courroie'],
    'Polea libre': ['idler pulley', 'Umlenkrolle', 'galet enrouleur'],
    'Polea amortiguadora': ['vibration damper / crankshaft pulley', 'Schwingungsdämpfer', 'poulie damper'],
    // ---- Frenos
    'Pastillas': ['brake pads', 'Bremsbeläge', 'plaquettes de frein'],
    'Discos': ['brake disc / brake discs', 'Bremsscheibe', 'disques de frein'],
    'Pinza': ['brake caliper / caliper', 'Bremssattel', 'étrier de frein'],
    'Latiguillos': ['brake hose / flexible hose', 'Bremsschlauch', 'flexible de frein'],
    'Freno de servicio|Tuberías': ['brake pipes / brake lines', 'Bremsleitungen', 'canalisations de frein'],
    'Tambor': ['brake drum', 'Bremstrommel', 'tambour de frein'],
    'Zapatas': ['brake shoes', 'Bremsbacken', 'mâchoires de frein'],
    'Freno de servicio|Bombín': ['wheel cylinder', 'Radbremszylinder', 'cylindre de roue'],
    'Líquido de frenos': ['brake fluid / bleeding the brakes', 'Bremsflüssigkeit / Bremsanlage entlüften', 'liquide de frein / purge'],
    'ABS|Sensor': ['ABS wheel sensor / wheel speed sensor', 'Drehzahlfühler / ABS-Sensor', 'capteur ABS'],
    'ABS|Módulo': ['ABS control unit / ABS modulator', 'ABS-Steuergerät / Hydroaggregat', 'calculateur ABS'],
    'Corona reluctora': ['ABS reluctor ring / sensor ring', 'Impulsrad / Geberrad', 'cible ABS'],
    'Grupo hidráulico': ['ABS hydraulic unit / modulator', 'Hydraulikeinheit / Hydroaggregat', 'groupe hydraulique'],
    'Bomba de freno': ['brake master cylinder / master cylinder', 'Hauptbremszylinder', 'maître-cylindre'],
    'Servofreno': ['brake servo / brake booster / vacuum servo', 'Bremskraftverstärker', 'servofrein'],
    'Bomba de vacío': ['vacuum pump', 'Vakuumpumpe / Unterdruckpumpe', 'pompe à vide'],
    'Accionamiento|Pedal': ['brake pedal', 'Bremspedal', 'pédale de frein'],
    'Sensor de pedal': ['brake light switch / stop-light switch', 'Bremslichtschalter', 'contacteur de stop'],
    'Freno de estacionamiento|Cable': ['handbrake cable / parking brake cable', 'Handbremsseil', 'câble de frein à main'],
    'Freno de estacionamiento|Palanca': ['handbrake lever / parking brake', 'Handbremshebel', 'levier de frein à main'],
    'Pinza eléctrica': ['electric parking brake caliper', 'elektromechanische Parkbremse', 'étrier frein de parking électrique'],
    'ESP': ['ESP / stability control', 'ESP', 'ESP'],
    // ---- Transmisión
    'Embrague|Disco': ['clutch disc / clutch friction plate', 'Kupplungsscheibe', "disque d'embrayage"],
    'Volante bimasa': ['dual-mass flywheel / flywheel', 'Zweimassenschwungrad', 'volant bimasse'],
    'Prensa': ['clutch pressure plate / clutch cover', 'Kupplungsdruckplatte', "mécanisme d'embrayage"],
    'Collarín': ['clutch release bearing / thrust bearing', 'Ausrücklager', 'butée d\'embrayage'],
    'Embrague|Bombín': ['clutch slave cylinder', 'Kupplungsnehmerzylinder', 'récepteur d\'embrayage'],
    'Bomba de embrague': ['clutch master cylinder', 'Kupplungsgeberzylinder', "émetteur d'embrayage"],
    'Horquilla': ['clutch release lever / clutch fork', 'Ausrückhebel', 'fourchette d\'embrayage'],
    'Volante rígido': ['flywheel', 'Schwungrad', 'volant moteur'],
    'Caja de cambios': ['gearbox / transmission / manual transmission', 'Schaltgetriebe / Getriebe', 'boîte de vitesses'],
    'Cambio|Aceite': ['gearbox oil / transmission oil', 'Getriebeöl', 'huile de boîte'],
    'Junta homocinética': ['CV joint / constant velocity joint', 'Gleichlaufgelenk', 'joint homocinétique'],
    'Palieres|Fuelle': ['CV joint gaiter / boot', 'Gelenkschutzhülle / Manschette', 'soufflet de cardan'],
    'Semieje': ['driveshaft / drive shaft', 'Antriebswelle / Gelenkwelle', 'cardan / arbre de transmission'],
    'Rodamiento intermedio': ['intermediate shaft bearing', 'Zwischenwellenlager', 'palier relais'],
    'Selector': ['gearchange linkage / gear selector', 'Schaltgestänge', 'commande de vitesses'],
    'Sincronizadores': ['synchroniser / synchromesh', 'Synchronisierung', 'synchroniseur'],
    'Convertidor de par': ['torque converter', 'Drehmomentwandler', 'convertisseur de couple'],
    'Cuerpo de válvulas': ['valve body', 'Schieberkasten', 'bloc hydraulique'],
    'Filtro ATF': ['ATF / automatic transmission fluid', 'ATF', 'huile de boîte automatique'],
    'Mecatrónica': ['mechatronic unit', 'Mechatronik', 'mécatronique'],
    'Diferencial': ['differential / final drive', 'Differential / Achsantrieb', 'différentiel'],
    'Grupo final': ['final drive', 'Achsantrieb', 'pont'],
    'Caja transfer': ['transfer box / transfer case', 'Verteilergetriebe', 'boîte de transfert'],
    'Árbol de transmisión': ['propeller shaft / propshaft', 'Gelenkwelle / Kardanwelle', 'arbre de transmission'],
    'Crucetas': ['universal joint', 'Kreuzgelenk', 'croisillon'],
    // ---- Suspensión
    'Amortiguador': ['shock absorber / strut / damper', 'Stoßdämpfer / Federbein', 'amortisseur'],
    'Brazo': ['control arm / wishbone / track control arm', 'Querlenker', 'triangle / bras de suspension'],
    'Rótula': ['balljoint / ball joint', 'Führungsgelenk / Traggelenk', 'rotule'],
    'Muelle': ['coil spring / road spring', 'Schraubenfeder / Feder', 'ressort'],
    'Copela': ['strut top mounting / top mount', 'Federbeinlager / Domlager', 'coupelle'],
    'Silentblock': ['bush / bushing', 'Lager / Gummilager', 'silentbloc'],
    'Barra estabilizadora': ['anti-roll bar / stabiliser bar', 'Stabilisator', 'barre stabilisatrice'],
    'Bieleta': ['anti-roll bar link / drop link', 'Koppelstange', 'biellette'],
    'Subchasis': ['subframe', 'Fahrschemel / Hilfsrahmen', 'berceau'],
    'Eje trasero': ['rear axle', 'Hinterachse', 'essieu arrière'],
    'Balona': ['air spring / air suspension', 'Luftfeder', 'coussin d\'air'],
    'Convergencia': ['toe / wheel alignment', 'Vorspur / Achsvermessung', 'parallélisme'],
    'Caída': ['camber', 'Sturz', 'carrossage'],
    'Avance': ['castor', 'Nachlauf', 'chasse'],
    'Alineación': ['wheel alignment / steering geometry', 'Achsvermessung', 'géométrie / parallélisme'],
    // ---- Electricidad
    'Motor de arranque': ['starter motor', 'Anlasser / Starter', 'démarreur'],
    'Batería': ['battery', 'Batterie', 'batterie'],
    'Alternador': ['alternator', 'Generator / Lichtmaschine', 'alternateur'],
    'Regulador': ['voltage regulator', 'Spannungsregler', 'régulateur de tension'],
    'Centralita': ['control unit / ECU', 'Steuergerät', 'calculateur'],
    'OBD': ['diagnostic socket / OBD / fault codes', 'Diagnoseanschluss / Fehlerspeicher', 'prise diagnostic'],
    'Fusibles': ['fuses', 'Sicherungen', 'fusibles'],
    'Relés': ['relays', 'Relais', 'relais'],
    'Cableado': ['wiring diagram / wiring', 'Stromlaufplan / Kabelbaum', 'schéma électrique'],
    'Faros': ['headlight / headlamp', 'Scheinwerfer', 'projecteur / phare'],
    'Pilotos': ['rear light / tail light', 'Heckleuchte / Rückleuchte', 'feu arrière'],
    'Elevalunas': ['window regulator / window winder', 'Fensterheber', 'lève-vitre'],
    'Cierre centralizado': ['central locking', 'Zentralverriegelung', 'verrouillage centralisé'],
    'Limpiaparabrisas': ['wiper motor / windscreen wiper', 'Wischermotor / Scheibenwischer', "moteur d'essuie-glace"],
    'Retrovisores': ['door mirror', 'Außenspiegel', 'rétroviseur'],
    'Cuadro de instrumentos': ['instrument panel / instrument cluster', 'Schalttafeleinsatz / Kombiinstrument', 'combiné d\'instruments'],
    'Inmovilizador': ['immobiliser / immobilizer', 'Wegfahrsicherung', 'antidémarrage'],
    // ---- Dirección
    'Asistencia|Bomba': ['power steering pump', 'Servopumpe / Flügelzellenpumpe', 'pompe de direction assistée'],
    'Cremallera': ['steering rack / steering gear', 'Lenkgetriebe', 'crémaillère'],
    'Columna': ['steering column', 'Lenksäule', 'colonne de direction'],
    'Rótulas de dirección': ['track rod end / tie rod end', 'Spurstangenkopf', 'rotule de direction'],
    'Barras axiales': ['track rod / tie rod', 'Spurstange', 'biellette de direction'],
    'Fuelle de cremallera': ['steering rack gaiter / boot', 'Lenkmanschette', 'soufflet de crémaillère'],
    // ---- Climatización
    'Compresor': ['air conditioning compressor / A/C compressor', 'Klimakompressor', 'compresseur de climatisation'],
    'Condensador': ['condenser', 'Kondensator', 'condenseur'],
    'Evaporador': ['evaporator', 'Verdampfer', 'évaporateur'],
    'Radiador de calefacción': ['heater matrix / heater core', 'Wärmetauscher / Heizungskühler', 'radiateur de chauffage'],
    'Ventilador interior': ['heater blower motor / blower', 'Frischluftgebläse', 'pulseur d\'air'],
    'Resistencia': ['blower resistor / series resistor', 'Vorwiderstand', 'résistance de pulseur'],
    'Filtro habitáculo': ['pollen filter / cabin filter', 'Staub- und Pollenfilter / Innenraumfilter', 'filtre d\'habitacle'],
    // ---- Ruedas, carrocería, seguridad
    'Rodamiento de rueda': ['wheel bearing / hub bearing', 'Radlager', 'roulement de roue'],
    'Buje': ['wheel hub', 'Radnabe', 'moyeu'],
    'Parachoques': ['bumper', 'Stoßfänger', 'pare-chocs'],
    'Capó': ['bonnet / hood', 'Motorhaube', 'capot'],
    'Puertas': ['door', 'Tür', 'porte'],
    'Parabrisas': ['windscreen / windshield', 'Frontscheibe / Windschutzscheibe', 'pare-brise'],
    'Techo solar': ['sunroof / sliding roof', 'Schiebedach', 'toit ouvrant'],
    'Salpicadero': ['facia / dashboard', 'Schalttafel / Armaturenbrett', 'planche de bord'],
    'Airbag': ['airbag', 'Airbag', 'airbag'],
    'Cinturón': ['seat belt', 'Sicherheitsgurt', 'ceinture de sécurité'],
    // ---- Mantenimiento
    'Aceite motor': ['engine oil / oil change', 'Motoröl / Ölwechsel', 'huile moteur / vidange'],
    'Filtro de aceite': ['oil filter', 'Ölfilter', "filtre à huile"],
    'Refrigerante': ['coolant / antifreeze', 'Kühlmittel', 'liquide de refroidissement'],
    'Plan de mantenimiento': ['service schedule / maintenance schedule', 'Wartungsplan / Inspektion', "plan d'entretien"],
    'Reglaje de válvulas': ['valve clearances', 'Ventilspiel', 'jeu aux soupapes'],
    'Correas': ['drivebelt / timing belt', 'Keilrippenriemen / Zahnriemen', 'courroie'],
    'Servicio periódico|Filtro de aire': ['air filter / air cleaner element', 'Luftfilter', 'filtre à air'],
    'Inspección general': ['routine maintenance / service schedule', 'Inspektion / Wartungsarbeiten', 'révision'],
    'Aceite de transmisión': ['gearbox oil / transmission fluid', 'Getriebeöl', 'huile de boîte'],
    'Aceite de diferencial': ['differential oil / final drive oil', 'Achsantriebsöl', 'huile de pont'],
    'Líquido de dirección': ['power steering fluid', 'Hydrauliköl Servolenkung', 'huile de direction assistée'],
    'Reset de servicio': ['service interval display reset / service indicator', 'Serviceintervallanzeige zurücksetzen', "remise à zéro de l'indicateur d'entretien"],
    // ---- Frenos (resto)
    'ABS|Sensor de presión': ['brake pressure sensor', 'Bremsdruckgeber', 'capteur de pression de freinage'],
    'Freno de estacionamiento|Motor eléctrico': ['parking brake motor', 'Stellmotor Feststellbremse', 'moteur de frein de stationnement'],
    'Sensor de guiñada': ['yaw rate sensor', 'Drehratensensor', 'capteur de lacet'],
    'Sensor de aceleración': ['acceleration sensor', 'Beschleunigungsgeber', "capteur d'accélération"],
    // ---- Transmisión (resto)
    'Cambio manual|Rodamientos': ['gearbox bearings', 'Getriebelager', 'roulements de boîte'],
    'Cambio manual|Retenes': ['gearbox oil seal / input shaft seal', 'Wellendichtring Getriebe', "joint spi de boîte"],
    'Varillaje': ['gearchange linkage / selector rod', 'Schaltgestänge', 'tringlerie de commande'],
    'Correa o cadena CVT': ['CVT belt / CVT chain', 'CVT-Schubgliederband / Kette', 'courroie CVT'],
    'Poleas CVT': ['CVT pulleys / variator', 'Variator / Kegelscheiben', 'poulies CVT'],
    'Embrague doble': ['dual clutch / DSG clutch', 'Doppelkupplung', 'double embrayage'],
    'Cambio CVT y doble embrague|Actuadores': ['clutch actuator / gear actuator', 'Kupplungssteller / Gangsteller', 'actionneur'],
    'Acoplamiento AWD': ['Haldex coupling / four-wheel drive coupling', 'Haldex-Kupplung / Allradkupplung', 'coupleur 4x4'],
    'Solenoides': ['solenoid valve', 'Magnetventil', 'électrovanne'],
    'Embragues internos': ['clutch packs / multi-plate clutch', 'Lamellenkupplung', 'embrayages multidisques'],
    'TCU': ['transmission control unit', 'Getriebesteuergerät', 'calculateur de boîte'],
    // ---- Suspensión neumática
    'Bloque de válvulas': ['air suspension valve block / solenoid valve block', 'Magnetventilblock', 'bloc de valves'],
    'Sensor de altura': ['ride height sensor / level sensor', 'Niveaugeber / Höhengeber', 'capteur de hauteur'],
    'Amortiguador electrónico': ['electronic damper / adaptive damper', 'elektronischer Dämpfer / Dämpferregelung', 'amortisseur piloté'],
    'Neumática y adaptativa|Compresor': ['air suspension compressor', 'Kompressor Luftfederung', 'compresseur de suspension'],
    // ---- Electricidad (resto)
    'Relé de arranque': ['starter relay', 'Anlasserrelais', 'relais de démarreur'],
    'Solenoide': ['starter solenoid', 'Magnetschalter', 'solénoïde de démarreur'],
    'Cable de masa': ['earth strap / ground cable', 'Massekabel / Masseband', 'tresse de masse'],
    'Sensor de batería': ['battery sensor / battery monitoring', 'Batteriesensor', 'capteur de batterie'],
    'Convertidor DC/DC': ['DC/DC converter', 'Gleichspannungswandler', 'convertisseur DC/DC'],
    'Diagnóstico|Sensores': ['sensors / sensor testing', 'Geber / Sensoren prüfen', 'capteurs'],
    'Red CAN': ['CAN bus / data bus', 'CAN-Datenbus', 'bus CAN'],
    'Red LIN': ['LIN bus', 'LIN-Bus', 'bus LIN'],
    'Conectores': ['connectors / wiring connectors', 'Steckverbindungen', 'connecteurs'],
    'Intermitentes': ['direction indicator / turn signal', 'Blinkleuchte', 'clignotant'],
    'Luz antiniebla': ['fog light / foglamp', 'Nebelscheinwerfer', 'antibrouillard'],
    'Módulo LED': ['LED module / LED control unit', 'LED-Modul / Leistungsmodul', 'module LED'],
    'Regulación de altura': ['headlight beam adjustment / headlamp levelling', 'Leuchtweitenregulierung', 'correcteur de portée'],
    'Lavaparabrisas': ['washer system / washer pump', 'Scheibenwaschanlage / Waschpumpe', 'lave-glace'],
    'Asientos eléctricos': ['electric seat / seat adjustment motor', 'elektrische Sitzverstellung', 'siège électrique'],
    'ECU motor': ['engine management / engine control unit / ECU', 'Motorsteuergerät', 'calculateur moteur'],
    'BCM': ['body control module / comfort control unit', 'Bordnetzsteuergerät / Komfortsteuergerät', 'boîtier de servitude'],
    'Llave': ['key / remote control / transponder', 'Schlüssel / Funkfernbedienung', 'clé / télécommande'],
    'Gateway': ['gateway / diagnostic interface', 'Gateway / Diagnose-Interface', 'passerelle'],
    // ---- Dirección (resto)
    'Motor EPS': ['electric power steering motor / EPS', 'elektromechanische Servolenkung', 'direction assistée électrique'],
    'Depósito hidráulico': ['power steering reservoir', 'Vorratsbehälter Servolenkung', 'réservoir de direction'],
    'Asistencia|Latiguillos': ['power steering hoses', 'Hydraulikschläuche Servolenkung', 'flexibles de direction'],
    'Sensor de par': ['steering torque sensor', 'Lenkmomentsensor', 'capteur de couple'],
    'Junta cardán': ['steering universal joint / intermediate shaft', 'Kreuzgelenk Lenkung', 'cardan de direction'],
    'Sensor de ángulo': ['steering angle sensor', 'Lenkwinkelsensor', "capteur d'angle de braquage"],
    'Centrado de volante': ['steering wheel centring / steering wheel alignment', 'Lenkrad ausrichten', 'centrage du volant'],
    // ---- Climatización (resto)
    'Válvula de expansión': ['expansion valve', 'Expansionsventil', 'détendeur'],
    'Filtro deshidratador': ['receiver drier / dehydrator', 'Trockner / Flüssigkeitsbehälter', 'bouteille déshydratante'],
    'Circuito|Sensor de presión': ['air conditioning pressure switch / pressure sensor', 'Drucksensor Klimaanlage', 'capteur de pression de clim'],
    'Circuito|Tuberías': ['air conditioning pipes / refrigerant lines', 'Kältemittelleitungen', 'tuyaux de climatisation'],
    'Circuito|Refrigerante': ['refrigerant / R134a / recharging', 'Kältemittel', 'fluide frigorigène'],
    'Trampillas': ['air distribution flaps', 'Luftklappen', 'volets de distribution'],
    'Calefacción y ventilación|Actuadores': ['flap control motor / servo motor', 'Stellmotor Luftklappe', 'moteur de volet'],
    'Panel de climatización': ['heater controls / climate control unit', 'Bedienteil Klimaanlage / Climatronic', 'commande de climatisation'],
    'Control|Sensor de temperatura': ['interior temperature sensor', 'Innenraumtemperaturfühler', 'sonde de température intérieure'],
    'Sensor solar': ['sunlight sensor', 'Sonneneinstrahlungssensor', "capteur d'ensoleillement"],
    // ---- Ruedas (resto)
    'Llanta': ['wheel / road wheel', 'Felge / Rad', 'jante'],
    'Neumático': ['tyre / tire', 'Reifen', 'pneumatique'],
    'Ruedas|Válvula': ['tyre valve', 'Reifenventil', 'valve de pneu'],
    'Tornillos y tuercas': ['wheel bolts / wheel nuts / torque', 'Radschrauben / Anzugsdrehmoment', 'boulons de roue'],
    'TPMS': ['tyre pressure monitoring system / TPMS', 'Reifendruckkontrolle', 'surveillance de pression des pneus'],
    'Equilibrado': ['wheel balancing', 'Auswuchten', 'équilibrage'],
    'Control|Presión': ['tyre pressures', 'Reifendruck', 'pression des pneus'],
    // ---- Carrocería y seguridad (resto)
    'Aletas': ['front wing / fender', 'Kotflügel', 'aile avant'],
    'Portón': ['tailgate / boot lid', 'Heckklappe', 'hayon'],
    'Molduras': ['trim strips / mouldings', 'Zierleisten', 'baguettes'],
    'Luneta': ['rear window / tailgate glass', 'Heckscheibe', 'lunette arrière'],
    'Ventanillas': ['door window glass', 'Türscheibe', 'vitre de porte'],
    'Consola': ['centre console', 'Mittelkonsole', 'console centrale'],
    'Tapicería': ['upholstery / trim panel', 'Polsterung / Verkleidung', 'garnissage'],
    'Interior|Asientos': ['seats', 'Sitze', 'sièges'],
    'Guarnecidos': ['interior trim / door trim panel', 'Innenverkleidung / Türverkleidung', 'garnitures'],
    'Largueros': ['chassis legs / longitudinal member', 'Längsträger', 'longerons'],
    'Traviesas': ['crossmember', 'Querträger', 'traverse'],
    'Puntos de elevación': ['jacking points / lifting points', 'Aufnahmepunkte / Wagenheberaufnahme', 'points de levage'],
    'Pretensor': ['seat belt pretensioner', 'Gurtstraffer', 'prétensionneur'],
    'Sensor de impacto': ['crash sensor / impact sensor', 'Crashsensor', 'capteur de choc'],
    'Centralita SRS': ['airbag control unit / SRS', 'Airbag-Steuergerät', 'calculateur airbag'],
    'Radar': ['radar sensor / adaptive cruise control', 'Radarsensor / ACC', 'radar'],
    'Cámara frontal': ['front camera / windscreen camera', 'Frontkamera', 'caméra frontale'],
    'Sensor de aparcamiento': ['parking sensor / park distance control', 'Einparkhilfe / Parksensor', "capteur d'aide au stationnement"],
    'Cámara trasera': ['reversing camera / rear view camera', 'Rückfahrkamera', 'caméra de recul'],
    'Sensor de ángulo muerto': ['blind spot sensor / lane change assist', 'Spurwechselassistent', "capteur d'angle mort"],
    'Calibración ADAS': ['ADAS calibration / driver assistance calibration', 'Kalibrierung Fahrerassistenzsysteme', 'calibrage ADAS'],
    // ---- Híbridos y eléctricos
    'Batería de tracción': ['high-voltage battery / traction battery', 'Hochvoltbatterie', 'batterie haute tension'],
    'BMS': ['battery management system / BMS', 'Batteriemanagement', 'gestion de batterie'],
    'Contactores': ['high-voltage contactors', 'Hochvoltschütze', 'contacteurs haute tension'],
    'Conector de servicio': ['service disconnect / maintenance connector', 'Wartungsstecker', 'connecteur de service'],
    'Cableado HV': ['high-voltage cables / HV wiring', 'Hochvoltleitungen', 'câbles haute tension'],
    'Propulsión|Motor eléctrico': ['electric drive motor / traction motor', 'Elektromotor / E-Maschine', 'moteur électrique'],
    'Inversor': ['inverter / power electronics', 'Leistungselektronik / Wechselrichter', 'onduleur'],
    'Reductor': ['reduction gearbox / single-speed transmission', 'Untersetzungsgetriebe', 'réducteur'],
    'Resolver': ['resolver / rotor position sensor', 'Rotorlagegeber', 'résolveur'],
    'Puerto de carga': ['charging socket / charging port', 'Ladedose', 'prise de charge'],
    'Cargador a bordo': ['on-board charger', 'Ladegerät', 'chargeur embarqué'],
    'Bomba eléctrica': ['electric coolant pump', 'elektrische Kühlmittelpumpe', 'pompe électrique'],
    'Intercambiador': ['heat exchanger', 'Wärmetauscher', 'échangeur thermique'],
    'Chiller': ['chiller / battery cooler', 'Chiller / Batteriekühler', 'refroidisseur de batterie'],
    'Bomba de calor': ['heat pump', 'Wärmepumpe', 'pompe à chaleur'],
    // ---- Motocicletas
    'Transmisión secundaria|Cadena': ['drive chain / final drive chain', 'Antriebskette', 'chaîne de transmission'],
    'Transmisión secundaria|Piñón': ['front sprocket / gearbox sprocket', 'Ritzel', 'pignon de sortie de boîte'],
    'Corona': ['rear sprocket', 'Kettenrad', 'couronne'],
    'Transmisión secundaria|Correa': ['drive belt / final drive belt', 'Zahnriemen Sekundärantrieb', 'courroie de transmission'],
    'Cardán': ['shaft drive / final drive shaft', 'Kardanantrieb', 'transmission par cardan'],
    'Parte ciclo|Horquilla': ['front forks / fork', 'Telegabel / Gabel', 'fourche'],
    'Basculante': ['swingarm', 'Schwinge', 'bras oscillant'],
    'Rodamiento de dirección': ['steering head bearings', 'Lenkkopflager', 'roulements de direction'],
    'Maneta': ['brake lever / clutch lever', 'Handhebel / Bremshebel', 'levier'],
    'Pedal de cambio': ['gearchange pedal / gear lever', 'Schalthebel / Schaltpedal', 'sélecteur de vitesses'],
    'Cable de acelerador': ['throttle cable', 'Gaszug', "câble d'accélérateur"],
    'Cable de embrague': ['clutch cable', 'Kupplungszug', "câble d'embrayage"],
    // ---- Vehículos industriales
    'Compresor de aire': ['air compressor', 'Luftpresser / Kompressor', "compresseur d'air"],
    'Secador': ['air dryer', 'Lufttrockner', "dessiccateur d'air"],
    'Válvula de protección': ['multi-circuit protection valve', 'Mehrkreisschutzventil', 'valve de protection'],
    'Calderín': ['air reservoir / air tank', 'Luftbehälter', "réservoir d'air"],
    'Cámara de freno': ['brake chamber / spring brake actuator', 'Bremszylinder / Federspeicher', 'cylindre de frein'],
    'Quinta rueda': ['fifth wheel coupling', 'Sattelkupplung', "sellette d'attelage"],
    'Chasis y remolque|Acoplamiento': ['trailer coupling / tow hitch', 'Anhängerkupplung', "attelage"],
    'Suspensión de cabina': ['cab suspension', 'Fahrerhauslagerung', 'suspension de cabine'],
    'Ejes': ['axles', 'Achsen', 'essieux'],
    'Dosificador AdBlue': ['AdBlue dosing module / urea injector', 'AdBlue-Dosiermodul', 'doseur AdBlue'],
    'Postratamiento|DPF': ['diesel particulate filter / DPF', 'Dieselpartikelfilter', 'filtre à particules'],
    'Postratamiento|SCR': ['SCR catalyst / selective catalytic reduction', 'SCR-Katalysator', 'catalyseur SCR'],
  };

  // Subsistemas (cuando el componente no tiene traducción propia).
  const SUB = {
    'Distribución': ['timing belt / timing / camshaft drive', 'Zahnriemen / Steuertrieb', 'distribution'],
    'Lubricación': ['lubrication / oil', 'Schmierung / Öl', 'lubrification'],
    'Culata': ['cylinder head', 'Zylinderkopf', 'culasse'],
    'Refrigeración': ['cooling system', 'Kühlung / Kühlsystem', 'refroidissement'],
    'Alimentación': ['fuel system / fuel injection', 'Kraftstoffanlage / Einspritzanlage', 'alimentation'],
    'Admisión': ['intake / air intake', 'Ansaugsystem', 'admission'],
    'Bloque y conjunto móvil': ['engine overhaul / crankshaft / pistons', 'Kurbeltrieb', 'embiellage'],
    'Encendido y precalentamiento': ['ignition system', 'Zündanlage / Vorglühanlage', 'allumage'],
    'Escape y emisiones': ['exhaust system / emission control', 'Abgasanlage', 'échappement'],
    'Freno de servicio': ['braking system / brakes', 'Bremsanlage', 'freinage'],
    'Embrague': ['clutch', 'Kupplung', 'embrayage'],
    'Cambio': ['gearbox / transmission', 'Getriebe', 'boîte de vitesses'],
    'Cambio automático': ['automatic transmission', 'Automatikgetriebe', 'boîte automatique'],
    'Palieres': ['driveshafts', 'Antriebswellen', 'cardans'],
    'Delantera': ['front suspension', 'Vorderachse', 'train avant'],
    'Trasera': ['rear suspension', 'Hinterachse', 'train arrière'],
    'Arranque': ['starting system / starter', 'Anlasser', 'démarrage'],
    'Carga': ['charging system / alternator', 'Generator / Ladesystem', 'charge'],
    'Iluminación': ['lighting', 'Beleuchtung', 'éclairage'],
    'Asistencia': ['power steering', 'Servolenkung', 'direction assistée'],
    'Mecánica': ['steering', 'Lenkung', 'direction'],
    'Circuito': ['air conditioning', 'Klimaanlage', 'climatisation'],
    'Calefacción y ventilación': ['heating and ventilation', 'Heizung und Belüftung', 'chauffage'],
  };

  const OPS = {
    'Desmontaje y montaje': ['removal and refitting / removal and installation', 'aus- und einbauen', 'dépose et repose'],
    'Sustitución': ['renewal / replacement', 'erneuern / ersetzen', 'remplacement'],
    'Diagnóstico': ['fault finding / diagnosis', 'Fehlersuche / Diagnose', 'diagnostic'],
    'Comprobación': ['checking / check', 'prüfen', 'contrôle'],
    'Ajuste': ['adjustment', 'einstellen', 'réglage'],
    'Mantenimiento': ['maintenance / servicing', 'Wartung', 'entretien'],
    'Pares de apriete': ['torque wrench settings / tightening torques', 'Anzugsdrehmomente', 'couples de serrage'],
  };

  const split = s => String(s || '').split(/\s*\/\s*/).map(x => x.trim()).filter(Boolean);
  const LANGS = ['en', 'de', 'fr'];

  /**
   * Términos para buscar una reparación en manuales de cualquier idioma, del más concreto al
   * más general: [{lang, term, level:'componente'|'subsistema'|'operación'}].
   */
  function repairTerms({subsistema = '', componente = '', operacion = ''} = {}) {
    const out = [];
    const push = (lang, term, level) => { if (term && !out.some(x => x.term.toLowerCase() === term.toLowerCase())) out.push({lang, term, level}); };
    const comp = T[`${subsistema}|${componente}`] || T[componente];
    if (componente) {
      push('es', componente.toLowerCase(), 'componente');
      if (comp) comp.forEach((v, i) => split(v).forEach(t => push(LANGS[i], t, 'componente')));
    }
    const sub = SUB[subsistema];
    if (subsistema) {
      push('es', subsistema.toLowerCase(), 'subsistema');
      if (sub && (!comp || !componente)) sub.forEach((v, i) => split(v).forEach(t => push(LANGS[i], t, 'subsistema')));
    }
    const op = OPS[operacion];
    if (op) op.forEach((v, i) => split(v).forEach(t => push(LANGS[i], t, 'operación')));
    return out;
  }

  /** Título legible de la reparación: «Distribución · Correa (desmontaje y montaje)». */
  function repairTitle({sistema = '', subsistema = '', componente = '', operacion = ''} = {}) {
    return [subsistema || sistema, componente].filter(Boolean).join(' · ') + (operacion ? ` (${operacion.toLowerCase()})` : '');
  }

  /** Cobertura del diccionario sobre la taxonomía de reparaciones de la app. */
  function coverage(repairs) {
    let total = 0, covered = 0;
    const missing = [];
    for (const subs of Object.values(repairs)) for (const [sub, comps] of Object.entries(subs)) for (const c of comps) {
      total++;
      if (T[`${sub}|${c}`] || T[c] || SUB[sub]) covered++; else missing.push(`${sub}|${c}`);
    }
    return {total, covered, missing};
  }

  return {repairTerms, repairTitle, coverage};
});
