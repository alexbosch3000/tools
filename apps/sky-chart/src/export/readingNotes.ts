// Texts shipped with every export: the reading conventions of the numbers and an optional analysis prompt.

/** Conventions needed to read the numbers correctly; shipped inside every export. */
export const READING_NOTES: readonly string[] = [
  'Zodiaque tropical ; positions géocentriques apparentes sur l’écliptique vraie de la date. Les longitudes vont de 0° (début du Bélier) à 360°.',
  'Les astres sont calculés avec Astronomy Engine (VSOP87, théorie lunaire de Brown, Pluton par intégration numérique), vérifiés contre la Swiss Ephemeris à quelques centièmes de degré près.',
  'Les positions sont tronquées, à la minute dans `text` et à la seconde dans `textSeconds` : un logiciel qui arrondit à la minute peut afficher une minute de plus.',
  'Nœud lunaire vrai ou moyen selon `settings.nodeType` ; Lilith moyenne (apogée moyen) ou vraie (apogée osculateur) selon `settings.lilithType`. La Lilith vraie diffère souvent de quelques minutes d’un logiciel à l’autre.',
  '`nearCusp` signale un astre à moins de 1° d’une cuspide (distance négative avant la cuspide) : certains logiciels, comme Astrothème par défaut, le rattachent alors à la maison voisine.',
  'Chiron vient d’une table de positions JPL Horizons (NASA) interpolée ; ses aspects prennent les orbes réduits des points calculés (×0,6).',
  'Un astre est rétrograde quand sa vitesse en longitude est négative. Les points calculés (nœud, Lilith, Part de Fortune) ne sont jamais déclarés rétrogrades.',
  'Les maisons sont celles du système indiqué ; Placidus et Koch sont remplacés par Porphyre au-delà des cercles polaires (champ housesUsed).',
  'L’orbe d’un aspect est l’écart à l’angle exact, en degrés ; « appliquant » signifie que l’astre le plus rapide se rapproche de l’angle exact, « séparant » qu’il s’en éloigne.',
  'Orbes par défaut : conjonction et opposition 8°, trigone et carré 7°, sextile 5° ; +2° avec le Soleil ou la Lune pour les aspects majeurs (+1° pour le sextile) ; ×0,6 avec les points calculés et les angles ; multipliés par le facteur d’orbes du réglage.',
  'La Part de Fortune vaut Ascendant + Lune - Soleil de jour, Ascendant + Soleil - Lune de nuit.',
  'Les maîtrises « modernes » attribuent Pluton au Scorpion, Uranus au Verseau, Neptune aux Poissons ; les maîtrises traditionnelles gardent Mars, Saturne et Jupiter.',
  'Les équilibres (éléments, modes) comptent les dix planètes plus l’Ascendant et le Milieu du Ciel, une fois chacun.',
  'Si l’heure de naissance est inconnue, midi est utilisé : l’Ascendant, les maisons et la Lune ne sont pas fiables.',
  'Les dominantes (`dominance`), quand elles sont présentes, classent les dix planètes selon un profil explicite (angularité, aspects, maîtrises, dignités, avec leurs poids) : chaque score se décompose en contributions datées de leur règle et des données utilisées ; `presetRanks` donne le rang sous chacun des profils fournis. Les pondérations sont des hypothèses de travail, pas une mesure.',
  'L’astrologie est une tradition symbolique sans validation scientifique ; les significations ne figurent pas dans ce fichier.',
]

export const AI_PROMPT = [
  'Tu es un astrologue pédagogue. À partir uniquement des données ci-dessous (ne recalcule ni n’invente aucune position), propose une lecture structurée de ce thème :',
  '1) en ouverture, avant toute analyse détaillée, un portrait de la personne (désignée par son nom s’il est indiqué) : deux ou trois paragraphes rédigés, sans jargon, qui synthétisent son tempérament, sa manière de penser, de ressentir, d’agir et d’entrer en relation, ses forces et ses tensions. Tire-le des facteurs les plus marquants du thème, sans t’appuyer sur ceux que l’heure de naissance rend peu fiables ; formule-le comme une hypothèse et n’invente ni fait biographique, ni apparence physique, ni diagnostic ;',
  '2) le trio Soleil, Lune, Ascendant et le maître d’Ascendant ;',
  '3) les équilibres (éléments, modes, hémisphères) et la phase lunaire ;',
  '4) chaque planète par signe, maison, dignité et aspects serrés ;',
  '5) les figures (grand trigone, carré en T, etc.) et les concentrations ;',
  '6) les points d’attention, dont la fiabilité de l’heure de naissance ;',
  '7) si la section des dominantes est présente : explique le classement à partir des contributions listées, sans recalculer ni modifier aucun score, et signale ce qui dépend des pondérations (rangs selon les autres profils).',
  'Distingue ce que dit la tradition de ce qui relève de l’hypothèse, et rappelle que l’astrologie est une tradition symbolique.',
].join('\n')
