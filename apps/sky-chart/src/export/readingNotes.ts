// Texts shipped with every export: the reading conventions of the numbers and an optional analysis prompt.
import promptTemplate from './aiPrompt.fr.md?raw'
import readingContract from './readingContract.fr.md?raw'

/** Conventions needed to read the numbers correctly; shipped inside every export. */
export const READING_NOTES: readonly string[] = [
  'Chaque champ a un niveau, de 0 (déclaré) à 4 (interprétation) : `levels.scale` les définit, `levels.fields` donne celui de chaque champ, `levels.max` le plus élevé de cet export. Un champ absent de `levels.fields` a le niveau du champ qui le contient. Deux exceptions : les valeurs de la Part de Fortune, une formule, sont de niveau 2 ; une station (`events`) est de niveau 1.',
  'Zodiaque tropical ; positions géocentriques apparentes sur l’écliptique vraie de la date. Les longitudes vont de 0° (début du Bélier) à 360°.',
  'Les astres sont calculés avec Astronomy Engine (VSOP87, théorie lunaire de Brown, Pluton par intégration numérique), vérifiés contre la Swiss Ephemeris à quelques centièmes de degré près.',
  'Les positions sont tronquées, à la minute dans `text` et à la seconde dans `textSeconds` : un logiciel qui arrondit à la minute peut afficher une minute de plus.',
  'Nœud lunaire vrai ou moyen selon `settings.nodeType` ; Lilith moyenne (apogée moyen) ou vraie (apogée osculateur) selon `settings.lilithType`. La Lilith vraie diffère souvent d’une ou deux minutes d’arc d’un logiciel à l’autre.',
  '`nearCusp` signale un astre à moins de 1° d’une cuspide (distance négative avant la cuspide) : certains logiciels, comme Astrothème par défaut, le rattachent alors à la maison voisine. Astrothème le fait dès 2° avant l’Ascendant ou le Milieu du Ciel.',
  'Date d’un événement (`precision`) : à la minute, à l’heure ou au jour. Elle dépend de la vitesse de l’astre à cet instant : plus il est lent, moins l’heure est sûre. Une station est donnée à l’heure.',
  'Dignités : termes égyptiens et triplicités de Dorothée de Sidon. Le profil « Traditionnel » reprend une partie des points de Lilly, qui emploie d’autres tables : termes de Ptolémée, eau gouvernée par Mars de jour comme de nuit. Il ne compte ni la marche directe, ni la distance qui libère des rayons du Soleil, ni la position orientale ou occidentale.',
  'Chiron vient d’une table de positions JPL Horizons (NASA) interpolée ; ses aspects prennent les orbes réduits des points calculés, sauf avec le jeu « Astro.com ».',
  'Un astre est rétrograde quand sa vitesse en longitude est négative. Les points calculés (nœud, Lilith, Part de Fortune) ne sont jamais déclarés rétrogrades.',
  'Les maisons sont celles du système indiqué ; Placidus et Koch sont remplacés par Porphyre au-delà des cercles polaires (champ housesUsed).',
  'Les hémisphères se lisent sur l’écliptique, comme les maisons : un astre de forte latitude proche de l’horizon peut avoir une hauteur (`altitude`) de signe contraire. La secte suit le Soleil : diurne quand il est au-dessus de l’horizon géométrique, sans réfraction.',
  'L’orbe d’un aspect est l’écart à l’angle exact, en degrés ; « appliquant » signifie que l’astre le plus rapide se rapproche de l’angle exact, « séparant » qu’il s’en éloigne.',
  'Orbes du jeu « SkyChart », celui par défaut : conjonction et opposition 8°, trigone et carré 7°, sextile 5° ; +2° avec le Soleil ou la Lune pour les aspects majeurs (+1° pour le sextile) ; ×0,6 avec les points calculés et les angles ; multipliés par le facteur d’orbes du réglage.',
  'Orbes du jeu « Astrothème » (`settings.orbSet` = `astrotheme`) : la table publiée par ce site, élargie de 0,4° pour le semi-sextile, le quintile et le biquintile d’après ses listes, sans réduction pour les angles, 3° au plus avec Chiron et les points calculés. L’orbe permis à chaque aspect est dans `maxOrb`.',
  'Orbes du jeu « Astro.com » (`settings.orbSet` = `astrodienst`), déduits des feuilles de données de ce site : conjonction, opposition, trigone et carré 10°, sextile 6°, quintile et biquintile 2°, autres aspects 3° ; moitié moins avec le nœud, Lilith et la Part de Fortune. Ce jeu garde aussi les aspects entre ces points, Chiron et les angles.',
  'La Part de Fortune vaut Ascendant + Lune - Soleil de jour, Ascendant + Soleil - Lune de nuit.',
  'Les maîtrises « modernes » attribuent Pluton au Scorpion, Uranus au Verseau, Neptune aux Poissons ; les maîtrises traditionnelles gardent Mars, Saturne et Jupiter.',
  'Les équilibres (éléments, modes) comptent les dix planètes plus l’Ascendant et le Milieu du Ciel, une fois chacun. La dominante ne compte que les dix planètes : elle est déclarée avec 2 planètes d’écart ou plus sur la catégorie suivante, sinon il n’y en a pas.',
  'Si l’heure de naissance est inconnue, midi est utilisé : l’Ascendant, les maisons et la Lune ne sont pas fiables.',
  'Les dominantes (`dominance`), quand elles sont présentes, classent les dix planètes selon un profil explicite (angularité, aspects, maîtrises, dignités, avec leurs poids) : chaque score se décompose en contributions datées de leur règle et des données utilisées ; `presetRanks` donne le rang sous chacun des profils fournis, `profiles` leurs scores, leurs parts, leurs paramètres et leurs dispositeurs, sans le détail des contributions. Le profil actif est un choix fait dans l’application, pas le plus juste. Les pondérations sont des hypothèses de travail, pas une mesure.',
  '`reading` contient ce que l’application déduit du thème avec les règles du contrat de lecture : les quinconces (niveau 2), les tensions et leurs contrepoids (niveau 3) et, si le niveau 4 est exporté, les traits de personnalité, leurs liens et les mots des tensions. Les aspects lus sont la conjonction, l’opposition, le trigone, le carré, le sextile et le quinconce, avec les orbes du réglage, quels que soient les aspects cochés. Le score d’une tension additionne la force de l’aspect (4 à 0) et les rôles de ses deux pôles (luminaire, angle, maître du thème, dominante : planète classée première ou deuxième dans plus de la moitié des profils livrés), moins 1 pour un quinconce et moins 1 hors signe.',
  'L’astrologie est une tradition symbolique sans validation scientifique. Les significations ne figurent dans ce fichier que si le niveau 4 est exporté : ce sont alors des mots-clés traditionnels.',
]

/**
 * Plan, rules and thresholds of a reading, shared with the `natal-chart-reading` skill, which keeps a copy of
 * the file. Nothing in it may depend on how the assistant receives the chart.
 */
export const READING_CONTRACT = readingContract.trimEnd()

/** What an export can hold or not, and that changes what the assistant has to do. */
export type PromptPart = 'doctrine' | 'words' | 'dominance' | 'moment' | 'events'

/** Lines of the template kept only with, or only without, one of the parts. Blocks are not nested. */
const BLOCK = /<!-- (with|without) (\w+) -->\n([\s\S]*?)<!-- end -->\n/g

/**
 * Instructions for an AI assistant without the skill: how to read this export in a chat, then the contract.
 * `aiPrompt.fr.md` holds the blocks of every kind of export; only those that match the content are sent, so that
 * the assistant never has to find out what it received. Its `<...>` placeholders are for the assistant, and it
 * names sections of the Markdown export, so a renamed section must be renamed there too.
 */
export function aiPrompt(content: Readonly<Record<PromptPart, boolean>>): string {
  const instructions = promptTemplate.replace(BLOCK, (_, mode: string, part: PromptPart, text: string) => (content[part] === (mode === 'with') ? text : ''))
  return `${instructions.trimEnd()}\n\n${READING_CONTRACT}`
}
