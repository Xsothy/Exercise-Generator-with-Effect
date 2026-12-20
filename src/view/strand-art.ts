import strandAlgebraImg from '../assets/images/strand_algebra_1796377929897.jpg'
import strandCalculusImg from '../assets/images/strand_calculus_1796377931634.jpg'
import strandGeometryImg from '../assets/images/strand_geometry_1796377928847.jpg'
import strandMechanicsImg from '../assets/images/strand_mechanics_1796377932880.jpg'
import strandNumberImg from '../assets/images/strand_number_1796377929585.jpg'
import strandStatisticsImg from '../assets/images/strand_statistics_1796377930371.jpg'
import type { Strand } from '../core'

export type StrandVisual = Readonly<{
  image: string
  displayTitle: string
  shortLabel: string
  tagline: string
  alt: string
}>

export const STRAND_VISUALS: Readonly<Record<Strand, StrandVisual>> = {
  Number: {
    image: strandNumberImg,
    displayTitle: 'Number',
    shortLabel: 'Number',
    tagline: 'Place value, arithmetic, fractions, decimals, FDP & money',
    alt: 'Brass abacus, wooden number tiles, and fraction circle wedges on archival graph paper',
  },
  'Algebra and functions': {
    image: strandAlgebraImg,
    displayTitle: 'Algebra and functions',
    shortLabel: 'Algebra',
    tagline: 'Equations, inequalities, quadratics, logs & sequences',
    alt: 'Balanced brass scale beside a cobalt parabola plotted on archival graph paper',
  },
  'Geometry and measures': {
    image: strandGeometryImg,
    displayTitle: 'Geometry and measures',
    shortLabel: 'Geometry',
    tagline: 'Clocks, metric units, 2-D shapes, area, angles & trig',
    alt: 'Brass drafting compass, set square, and geometric polyhedra sketches on drafting paper',
  },
  'Statistics and probability': {
    image: strandStatisticsImg,
    displayTitle: 'Statistics & Probability',
    shortLabel: 'Stats & Prob',
    tagline: 'Bar charts, pictograms, averages, SD & probability',
    alt: 'Cobalt and ivory histogram blocks beneath a bell curve beside polyhedral dice',
  },
  Calculus: {
    image: strandCalculusImg,
    displayTitle: 'Calculus',
    shortLabel: 'Calculus',
    tagline: 'Differentiation, chain & product rule, tangents & areas',
    alt: 'Smooth cobalt mathematical curve with golden tangent line and shaded Riemann rectangles',
  },
  Mechanics: {
    image: strandMechanicsImg,
    displayTitle: 'Mechanics',
    shortLabel: 'Mechanics',
    tagline: 'Motion, vectors, projectiles & forces',
    alt: 'Brass pendulum and parabolic projectile motion trajectory with velocity vectors',
  },
}
