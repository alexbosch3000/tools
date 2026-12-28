// Traditional astrological symbolism in French: keywords of planets, signs, houses, aspects, phases and figures.
import type { AspectId, BodyId } from '../astro/zodiac'
import type { PatternId, Strength } from '../astro/aspects'
import type { Dignity } from '../astro/analysis'

export interface BodyMeaning {
  keywords: string
  text: string
}

export const BODY_MEANINGS: Readonly<Record<BodyId, BodyMeaning>> = {
  sun: { keywords: 'identité, volonté, vitalité', text: "Le centre de la personnalité : ce que l'on cherche à devenir, la façon de rayonner et de s'affirmer." },
  moon: { keywords: 'émotions, besoins, mémoire', text: 'La sensibilité, les réactions instinctives, le besoin de sécurité et le rapport à l’enfance.' },
  mercury: { keywords: 'pensée, langage, échanges', text: 'La manière de comprendre, d’apprendre, de communiquer et de relier les idées.' },
  venus: { keywords: 'amour, goûts, harmonie', text: 'Ce qui attire et plaît : relations affectives, sens esthétique, valeurs et plaisir.' },
  mars: { keywords: 'action, désir, courage', text: "L'énergie d'action, la combativité, la façon de poursuivre ses désirs et de défendre ses limites." },
  jupiter: { keywords: 'expansion, confiance, sens', text: 'La croissance, l’optimisme, la générosité, la recherche de sens et les opportunités.' },
  saturn: { keywords: 'structure, limites, maturité', text: 'Les responsabilités, la discipline, le temps long ; ce qui se construit par l’effort.' },
  uranus: { keywords: 'liberté, rupture, originalité', text: 'Le besoin d’indépendance, l’innovation et les changements soudains.' },
  neptune: { keywords: 'idéal, imaginaire, dissolution', text: 'L’inspiration, la spiritualité, la compassion, mais aussi le flou et l’illusion.' },
  pluto: { keywords: 'transformation, intensité, pouvoir', text: 'Les crises qui transforment en profondeur, les forces cachées, la régénération.' },
  chiron: { keywords: 'blessure, soin, transmission', text: 'Petit corps entre Saturne et Uranus (un centaure). Associé à la blessure qui ne se referme pas tout à fait, et à ce qu’elle permet de comprendre, de soigner ou d’enseigner.' },
  node: { keywords: 'direction, croissance, destinée', text: 'Point où l’orbite de la Lune croise l’écliptique en montant. Associé à la direction d’évolution ; le Nœud Sud, opposé, aux acquis.' },
  lilith: { keywords: 'part sauvage, refus, intensité', text: 'Apogée moyen de l’orbite lunaire (Lune noire). Associée à ce qui échappe aux conventions et au désir brut.' },
  fortune: { keywords: 'aisance, réussite naturelle', text: 'Point arabe calculé à partir de l’Ascendant, du Soleil et de la Lune : là où les choses viennent plus facilement.' },
}

/** Reading of Lilith when the setting asks for the true (osculating) apogee instead of the mean one. */
export const TRUE_LILITH_TEXT = 'Apogée de l’orbite instantanée (osculatrice) de la Lune : la Lune noire « vraie », qui oscille de plusieurs degrés autour de la moyenne. Associée à ce qui échappe aux conventions et au désir brut.'

export const SIGN_KEYWORDS: readonly string[] = [
  'élan, initiative, franchise',
  'stabilité, sensualité, persévérance',
  'curiosité, mobilité, dialogue',
  'sensibilité, protection, attachement',
  'rayonnement, créativité, fierté',
  'analyse, service, précision',
  'équilibre, relation, diplomatie',
  'intensité, profondeur, transformation',
  'idéal, aventure, enthousiasme',
  'ambition, structure, endurance',
  'indépendance, collectif, innovation',
  'empathie, imagination, perméabilité',
]

export const HOUSE_MEANINGS: readonly { title: string; domain: string }[] = [
  { title: 'Maison I', domain: 'la personnalité, le corps, la manière d’aborder le monde' },
  { title: 'Maison II', domain: 'les ressources, l’argent, les valeurs personnelles' },
  { title: 'Maison III', domain: 'la communication, l’entourage proche, les petits trajets, les études' },
  { title: 'Maison IV', domain: 'le foyer, la famille, les racines' },
  { title: 'Maison V', domain: 'la création, les plaisirs, les amours, les enfants' },
  { title: 'Maison VI', domain: 'le travail quotidien, la santé, les habitudes' },
  { title: 'Maison VII', domain: 'le couple, les associations, les autres' },
  { title: 'Maison VIII', domain: 'les crises, la transformation, les ressources partagées' },
  { title: 'Maison IX', domain: 'les voyages lointains, les études supérieures, la quête de sens' },
  { title: 'Maison X', domain: 'la carrière, la réputation, les ambitions sociales' },
  { title: 'Maison XI', domain: 'les amitiés, les projets, les réseaux' },
  { title: 'Maison XII', domain: 'l’intériorité, l’isolement, ce qui est caché' },
]

export const ASPECT_MEANINGS: Readonly<Record<AspectId, string>> = {
  conjunction: 'Fusion : les deux énergies agissent ensemble, pour le meilleur ou dans la confusion.',
  opposition: 'Polarité : tension entre deux pôles à équilibrer, souvent vécue à travers les autres.',
  trine: 'Fluidité : les énergies coopèrent naturellement, un talent parfois tenu pour acquis.',
  square: 'Friction : un conflit intérieur qui pousse à agir et à se construire.',
  sextile: 'Opportunité : une collaboration facile à condition de la saisir.',
  quincunx: 'Ajustement : deux registres qui ne se comprennent pas et demandent des adaptations.',
  semisextile: 'Voisinage : un lien discret entre signes contigus.',
  semisquare: 'Irritation : une petite friction, un aiguillon.',
  sesquiquadrate: 'Agitation : une tension secondaire qui demande de l’attention.',
  quintile: 'Talent : un aspect créatif, lié au savoir-faire personnel.',
  biquintile: 'Talent : variante du quintile, créativité plus intériorisée.',
}

/** Each phase covers the 45° that follow its first degree: four of them begin at an exact aspect. */
export const MOON_PHASES: readonly { name: string; text: string }[] = [
  { name: 'Nouvelle Lune', text: 'À partir de la conjonction au Soleil : élan instinctif, commencement.' },
  { name: 'Premier croissant', text: 'Lune croissante qui s’éloigne du Soleil : effort pour se dégager du passé.' },
  { name: 'Premier quartier', text: 'À partir du carré croissant : crise d’action, décisions.' },
  { name: 'Lune gibbeuse', text: 'Avant la pleine Lune : perfectionnement, analyse.' },
  { name: 'Pleine Lune', text: 'À partir de l’opposition : prise de conscience, relation, accomplissement.' },
  { name: 'Lune disséminatrice', text: 'Après la pleine Lune : partage, transmission.' },
  { name: 'Dernier quartier', text: 'À partir du carré décroissant : remise en question, réorientation.' },
  { name: 'Lune balsamique', text: 'Avant la nouvelle Lune : achèvement, lâcher-prise.' },
]

export const PATTERN_MEANINGS: Readonly<Record<PatternId, { name: string; text: string }>> = {
  grandTrine: { name: 'Grand trigone', text: 'Trois planètes en trigone mutuel : un circuit fluide, souvent dans un même élément.' },
  tSquare: { name: 'Carré en T', text: 'Une opposition dont les deux pôles sont au carré d’une planète apex : une tension motrice qui se décharge par l’apex.' },
  grandCross: { name: 'Grand carré', text: 'Deux oppositions en carré : quatre forces en tension permanente, beaucoup d’énergie à canaliser.' },
  yod: { name: 'Yod (doigt de Dieu)', text: 'Deux planètes en sextile, toutes deux en quinconce d’une troisième : une mission ou un ajustement concentré sur l’apex.' },
  kite: { name: 'Cerf-volant', text: 'Un grand trigone, et une quatrième planète opposée à l’un de ses sommets et en sextile aux deux autres : l’aisance du trigone, avec une tension qui pousse à agir.' },
  mysticRectangle: { name: 'Rectangle mystique', text: 'Deux oppositions reliées par deux trigones et deux sextiles : des tensions qui trouvent des appuis.' },
}

/** Words of the reading contract for the strength of an aspect. */
export const STRENGTH_LABELS: Readonly<Record<Strength, string>> = {
  veryStrong: 'très fort', strong: 'fort', notable: 'notable', secondary: 'secondaire', loose: 'à relativiser',
}

export const DIGNITY_LABELS: Readonly<Record<Dignity, { name: string; text: string }>> = {
  domicile: { name: 'Domicile', text: 'la planète est dans un signe qu’elle gouverne : elle s’exprime avec aisance' },
  exaltation: { name: 'Exaltation', text: 'la planète est particulièrement valorisée dans ce signe' },
  exile: { name: 'Exil', text: 'signe opposé au domicile : la planète s’exprime à contre-courant' },
  fall: { name: 'Chute', text: 'signe opposé à l’exaltation : la planète manque d’appui' },
}

export interface GlossaryEntry {
  term: string
  text: string
}

export const GLOSSARY: readonly GlossaryEntry[] = [
  { term: 'Sphère céleste', text: 'Sphère imaginaire centrée sur la Terre sur laquelle on projette la direction des astres, quelle que soit leur distance.' },
  { term: 'Écliptique', text: 'Trajet apparent du Soleil sur la sphère céleste au cours de l’année ; les planètes restent proches de ce cercle. C’est la référence des longitudes zodiacales.' },
  { term: 'Zodiaque tropical', text: 'Division de l’écliptique en 12 signes de 30° comptés depuis le point vernal (équinoxe de mars). Il est lié aux saisons et non aux constellations : à cause de la précession, signes et constellations sont décalés d’environ 24° aujourd’hui (22° en 1900).' },
  { term: 'Longitude écliptique', text: 'Position d’un astre le long de l’écliptique, de 0° à 360°. 135° = 15° du Lion.' },
  { term: 'Latitude écliptique', text: 'Écart d’un astre au-dessus ou au-dessous de l’écliptique. Le thème l’ignore : il projette tout sur l’écliptique.' },
  { term: 'Équateur céleste', text: 'Projection de l’équateur terrestre sur le ciel ; incliné d’environ 23,4° sur l’écliptique (l’obliquité, qui varie très lentement).' },
  { term: 'Temps sidéral', text: 'Angle de rotation de la Terre par rapport aux étoiles. Le temps sidéral local fixe quel degré du zodiaque culmine (MC) et lequel se lève (Ascendant).' },
  { term: 'Horizon', text: 'Plan tangent au sol du lieu de naissance. Les astres au-dessus sont visibles (maisons VII à XII), ceux en dessous ne le sont pas (maisons I à VI). Au-delà des cercles polaires, c’est l’inverse aux heures où le MC passe sous l’horizon.' },
  { term: 'Ascendant (AS)', text: 'Degré de l’écliptique qui se lève à l’Est à l’instant et au lieu de naissance. Il change de signe toutes les deux heures environ.' },
  { term: 'Descendant (DS)', text: 'Degré opposé à l’Ascendant, qui se couche à l’Ouest.' },
  { term: 'Milieu du Ciel (MC)', text: 'Degré de l’écliptique qui passe au méridien, au plus haut côté Sud (hémisphère Nord).' },
  { term: 'Fond du Ciel (FC)', text: 'Degré opposé au MC, sous l’horizon sauf à certaines heures au-delà des cercles polaires.' },
  { term: 'Maisons', text: 'Douze secteurs qui découpent le ciel local à partir de l’horizon et du méridien. Ils traduisent la rotation quotidienne de la Terre.' },
  { term: 'Domification', text: 'Méthode de calcul des maisons (Placidus, Koch, Porphyre…). Les angles sont communs ; les cuspides intermédiaires diffèrent selon la méthode, surtout aux latitudes élevées.' },
  { term: 'Cuspide', text: 'Début d’une maison, exprimé en longitude écliptique.' },
  { term: 'Aspect', text: 'Angle remarquable entre deux astres mesuré le long de l’écliptique (0°, 60°, 90°, 120°, 180°…).' },
  { term: 'Orbe', text: 'Tolérance autour de l’angle exact d’un aspect. Un aspect est appliquant s’il se resserre, séparant s’il se défait.' },
  { term: 'Rétrogradation', text: 'Mouvement apparent d’une planète vers les longitudes décroissantes, quand la Terre la dépasse (ou est dépassée) sur son orbite. Pur effet de perspective.' },
  { term: 'Station', text: 'Moment où une planète semble immobile avant de changer de sens.' },
  { term: 'Nœuds lunaires', text: 'Intersections de l’orbite de la Lune avec l’écliptique. Le nœud moyen avance régulièrement à rebours ; le nœud vrai oscille autour.' },
  { term: 'Maîtrise', text: 'Chaque signe est gouverné par une planète. Le maître de l’Ascendant est souvent considéré comme un fil conducteur du thème.' },
  { term: 'Transit', text: 'Position d’une planète à une date donnée, lue par rapport au thème natal (maisons et planètes de naissance).' },
  { term: 'Chiron', text: 'Petit corps découvert en 1977, entre Saturne et Uranus. Sa position vient ici d’une table de la NASA (JPL Horizons), aucune théorie analytique ne le couvrant.' },
  { term: 'Stellium', text: 'Groupe d’au moins trois planètes dans un même signe ou une même maison.' },
  { term: 'Dispositeur', text: 'Maître du signe où se trouve une planète. Mercure en Balance a pour dispositeur Vénus, maîtresse de la Balance.' },
  { term: 'Termes et décans', text: 'Subdivisions traditionnelles des signes, chacune attribuée à une planète : cinq termes (ou bornes) de longueurs inégales, trois décans (ou faces) de 10°. Une planète dans son terme ou son décan reçoit une petite dignité.' },
  { term: 'Secte', text: 'Thème diurne (Soleil au-dessus de l’horizon) ou nocturne. Elle désigne le maître de triplicité retenu : maître de jour ou maître de nuit de l’élément.' },
  { term: 'Planète dominante', text: 'Planète qui ressort du thème selon des critères pondérés : angularité, aspects, maîtrises, dignités. Le classement dépend des pondérations choisies.' },
]
