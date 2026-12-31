// "Learn" course: reading a chart from A to Z, each lesson linked to the view that illustrates it.
import type { Layers } from '../state/storage'
import type { DataLevel } from './levels'

export type ViewId = 'explorer' | 'chart' | 'aspects' | 'solar' | 'analysis' | 'dominance' | 'evolution' | 'learn'

export interface Lesson {
  title: string
  paragraphs: string[]
  /** View that illustrates the lesson, with the construction step to show in the explorer. */
  view: ViewId
  step?: number
}

export const LESSONS: readonly Lesson[] = [
  {
    title: '1. Le ciel vu depuis la Terre',
    paragraphs: [
      'Un thème astral est une photographie du ciel à un instant et en un lieu précis. Les astres sont à des distances très différentes, mais on ne retient que leur direction : on les projette sur une sphère imaginaire centrée sur la Terre, la sphère céleste.',
      'La Terre tourne sur elle-même en un jour sidéral (23 h 56 min) : vu du sol, tout le ciel semble tourner d’Est en Ouest. En parallèle, chaque planète avance lentement sur sa propre orbite.',
    ],
    view: 'explorer', step: 1,
  },
  {
    title: '2. Écliptique et zodiaque',
    paragraphs: [
      'L’écliptique est le chemin annuel apparent du Soleil. Les planètes tournant à peu près dans le même plan, elles restent près de ce cercle. On repère un astre par sa longitude écliptique, de 0° à 360°, comptée depuis le point vernal (équinoxe de mars).',
      'Le zodiaque tropical découpe l’écliptique en 12 signes de 30°. Il est attaché aux saisons, pas aux étoiles : à cause de la précession des équinoxes, le signe du Bélier est aujourd’hui en grande partie devant la constellation des Poissons.',
      'Le thème ne garde que la longitude : la latitude des astres est mise de côté. Dans la vue 3D, le réglage « Latitudes écliptiques amplifiées » rend cet écart visible, et le trait pointillé indique la projection de l’astre sur l’écliptique.',
    ],
    view: 'explorer', step: 2,
  },
  {
    title: '3. Planètes et points calculés',
    paragraphs: [
      'Les luminaires (Soleil, Lune) et les planètes personnelles (Mercure, Vénus, Mars) changent vite de signe : ils décrivent l’individu. Jupiter et Saturne (planètes sociales) restent 1 à 2,5 ans par signe ; Uranus, Neptune et Pluton (transpersonnelles) plusieurs années, et marquent des générations.',
      'Les nœuds lunaires, Lilith et la Part de Fortune ne sont pas des corps célestes mais des points géométriques : intersections et apogée de l’orbite lunaire, ou combinaison de l’Ascendant, du Soleil et de la Lune.',
    ],
    view: 'explorer', step: 1,
  },
  {
    title: '4. Horizon, Ascendant et Milieu du Ciel',
    paragraphs: [
      'L’horizon du lieu coupe l’écliptique en deux points : l’Ascendant, qui se lève à l’Est, et le Descendant, qui se couche à l’Ouest. Le méridien la coupe au Milieu du Ciel (MC) et au Fond du Ciel (FC).',
      'Ces quatre angles dépendent de l’heure et du lieu exacts. L’Ascendant parcourt tout le zodiaque en un jour : il change de signe toutes les deux heures environ, plus ou moins vite selon le signe et la latitude. Quelques minutes d’erreur sur l’heure suffisent parfois à changer de signe Ascendant : l’onglet Évolution le montre.',
    ],
    view: 'explorer', step: 3,
  },
  {
    title: '5. Les maisons',
    paragraphs: [
      'Les maisons découpent le ciel local en 12 secteurs, à partir des angles. La maison I commence à l’Ascendant et les maisons se suivent sous l’horizon (I à VI) puis au-dessus (VII à XII). Une planète en maison X était haute dans le ciel, une planète en maison IV sous les pieds.',
      'Il existe plusieurs méthodes de domification. Placidus (la plus répandue) partage en trois le temps que met un point de l’écliptique à aller de l’horizon au méridien ; Porphyre partage simplement chaque quadrant en trois ; les maisons égales comptent 30° depuis l’Ascendant. Au-delà des cercles polaires, Placidus et Koch ne sont pas définis.',
    ],
    view: 'explorer', step: 4,
  },
  {
    title: '6. Les aspects',
    paragraphs: [
      'Un aspect est un angle remarquable entre deux astres le long de l’écliptique : conjonction (0°), sextile (60°), carré (90°), trigone (120°), opposition (180°), et des aspects mineurs. On tolère un écart, l’orbe, plus large pour le Soleil et la Lune.',
      'Un aspect est appliquant quand l’astre le plus rapide se rapproche de l’angle exact, séparant quand il s’en éloigne. Certaines figures combinent plusieurs aspects : grand trigone, carré en T, grand carré, Yod, cerf-volant, rectangle mystique.',
      'L’onglet Aspects les présente en cartes, pour un astre ou entre plusieurs, avec les signes et les maisons qu’ils relient. Le signe explique souvent l’aspect : un trigone relie en général deux signes du même élément, un carré deux signes du même mode. La maison dit quels domaines de vie se rencontrent.',
    ],
    view: 'explorer', step: 5,
  },
  {
    title: '7. Dignités et maîtrises',
    paragraphs: [
      'Chaque signe a un maître : Mars pour le Bélier, Vénus pour le Taureau… Une planète dans un signe qu’elle gouverne est en domicile ; dans le signe opposé, en exil. La tradition ajoute l’exaltation et la chute.',
      'Le maître du signe de l’Ascendant, ou maître d’Ascendant, et sa position (signe, maison) sont souvent lus comme un fil conducteur du thème. Les maîtres de chaque maison relient les domaines de vie entre eux.',
    ],
    view: 'analysis',
  },
  {
    title: '8. Planètes dominantes',
    paragraphs: [
      'Une planète dominante « ressort » du thème. Les astrologues retiennent les mêmes indices : proche d’un angle (surtout de l’Ascendant et du MC), très aspectée, maîtresse de l’Ascendant, du MC ou des luminaires, dispositrice de nombreuses planètes, en dignité. Ils ne s’accordent pas sur le poids de chacun.',
      'L’onglet Dominantes rend chaque convention réglable : pondérations, orbes, maîtrises traditionnelles ou modernes, points des dignités. Chaque point attribué est justifié ; changer de profil montre quelles planètes dépendent de la méthode et lesquelles ressortent de toute façon.',
      'Le dispositeur d’une planète est le maître du signe où elle se trouve. En suivant ces liens de planète en planète, on aboutit à une boucle : une planète dans son propre signe, deux planètes en réception mutuelle, ou plus. Si toutes les chaînes aboutissent à une seule planète en domicile, c’est le dispositeur final.',
    ],
    view: 'dominance',
  },
  {
    title: '9. Le temps qui passe',
    paragraphs: [
      'En faisant avancer le temps, le thème recalculé montre la rotation de la Terre (les maisons défilent en un jour) et le mouvement propre des planètes (la Lune change de signe tous les 2,5 jours, le Soleil tous les mois).',
      'Le mode transits garde les maisons et planètes de naissance fixes et fait circuler les planètes du jour autour : c’est la lecture prévisionnelle classique.',
      'Les rétrogradations sont un effet de perspective : vue d’une Terre qui la dépasse, une planète extérieure semble reculer : deux à trois mois pour Mars, environ quatre mois pour Jupiter et plus de cinq pour Neptune et Pluton. La vue Système solaire permet de le voir.',
    ],
    view: 'evolution',
  },
  {
    title: '10. Lire un thème, de A à Z',
    paragraphs: [
      'Vérifier d’abord les données : sans heure de naissance sûre, ni les angles, ni les maisons, ni le maître d’Ascendant ne se lisent. Avec une heure sûre, commencer par les angles (signes de l’Ascendant et du Milieu du Ciel), puis le maître d’Ascendant : son signe, sa maison, ses dignités.',
      'Vient le trio de base : Soleil, Lune, Ascendant, avec la phase de la Lune. Puis les répartitions : éléments, modes, hémisphères. Un élément ou un mode ne domine nettement qu’avec deux planètes d’avance sur le suivant. L’onglet Dominantes aide ensuite à hiérarchiser les planètes.',
      'Lire alors les planètes une à une (signe, maison, dignité), leurs aspects en commençant par les plus serrés, puis les figures. Les maîtres des maisons relient les domaines de vie entre eux. Finir par une synthèse : ce qui revient par plusieurs facteurs, puis ce qui se contredit. L’onglet Analyse suit cet ordre, étape par étape, après les traits de personnalité et avant douze thématiques.',
    ],
    view: 'analysis',
  },
]

/** `level` is that of what the step adds to the chart; the last step adds nothing. */
export const CONSTRUCTION_STEPS: readonly { title: string; short: string; level: DataLevel | null }[] = [
  { title: 'Les astres sur la sphère céleste', short: 'Astres', level: 1 },
  { title: 'L’écliptique et le zodiaque', short: 'Zodiaque', level: 2 },
  { title: 'L’horizon et les angles', short: 'Angles', level: 1 },
  { title: 'Les maisons', short: 'Maisons', level: 2 },
  { title: 'Les aspects', short: 'Aspects', level: 2 },
  { title: 'Vue libre', short: 'Libre', level: null },
]

/** Layers of the first step: Earth, stars and celestial equator only. */
const BASE_LAYERS: Layers = {
  stars: true, earth: true, equator: true, ecliptic: false, projections: false,
  horizon: false, meridian: false, houses: false, aspects: false,
}

/** Layers shown at each construction step; the last step uses the user's own layers. */
export function layersForStep(step: number, own: Layers): Layers {
  if (step >= CONSTRUCTION_STEPS.length) return own
  return {
    ...BASE_LAYERS,
    ecliptic: step >= 2,
    projections: step >= 2,
    equator: step <= 2,
    horizon: step >= 3,
    meridian: step >= 3,
    houses: step >= 4,
    aspects: step >= 5,
  }
}
