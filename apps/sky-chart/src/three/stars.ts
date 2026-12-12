// Bright stars (J2000 right ascension in hours, declination in degrees, visual magnitude) shown on the celestial sphere.

export interface Star {
  name: string
  ra: number
  dec: number
  mag: number
  /** Named on the sphere. */
  label?: boolean
}

export const BRIGHT_STARS: readonly Star[] = [
  { name: 'Sirius', ra: 6.7525, dec: -16.7161, mag: -1.46, label: true },
  { name: 'Canopus', ra: 6.3992, dec: -52.6957, mag: -0.74, label: true },
  { name: 'Rigil Kentaurus', ra: 14.66, dec: -60.834, mag: -0.27 },
  { name: 'Arcturus', ra: 14.2612, dec: 19.1825, mag: -0.05, label: true },
  { name: 'Véga', ra: 18.6156, dec: 38.7837, mag: 0.03, label: true },
  { name: 'Capella', ra: 5.2782, dec: 45.998, mag: 0.08 },
  { name: 'Rigel', ra: 5.2423, dec: -8.2016, mag: 0.13 },
  { name: 'Procyon', ra: 7.655, dec: 5.225, mag: 0.34 },
  { name: 'Achernar', ra: 1.6286, dec: -57.2368, mag: 0.46 },
  { name: 'Bételgeuse', ra: 5.9195, dec: 7.4071, mag: 0.42, label: true },
  { name: 'Hadar', ra: 14.0637, dec: -60.373, mag: 0.61 },
  { name: 'Altaïr', ra: 19.8464, dec: 8.8683, mag: 0.77 },
  { name: 'Acrux', ra: 12.4433, dec: -63.0991, mag: 0.76 },
  { name: 'Aldébaran', ra: 4.5987, dec: 16.5093, mag: 0.86, label: true },
  { name: 'Antarès', ra: 16.4901, dec: -26.432, mag: 0.96, label: true },
  { name: 'L’Épi', ra: 13.4199, dec: -11.1613, mag: 0.97, label: true },
  { name: 'Pollux', ra: 7.7553, dec: 28.0262, mag: 1.14 },
  { name: 'Fomalhaut', ra: 22.9608, dec: -29.6222, mag: 1.16, label: true },
  { name: 'Deneb', ra: 20.6905, dec: 45.2803, mag: 1.25 },
  { name: 'Mimosa', ra: 12.7953, dec: -59.6888, mag: 1.25 },
  { name: 'Régulus', ra: 10.1395, dec: 11.9672, mag: 1.35, label: true },
  { name: 'Castor', ra: 7.5767, dec: 31.8883, mag: 1.58 },
  { name: 'Shaula', ra: 17.5601, dec: -37.1038, mag: 1.62 },
  { name: 'Bellatrix', ra: 5.4189, dec: 6.3497, mag: 1.64 },
  { name: 'Elnath', ra: 5.4382, dec: 28.6075, mag: 1.65 },
  { name: 'Alnilam', ra: 5.6036, dec: -1.2019, mag: 1.69 },
  { name: 'Alnitak', ra: 5.6793, dec: -1.9426, mag: 1.74 },
  { name: 'Alioth', ra: 12.9005, dec: 55.9598, mag: 1.77 },
  { name: 'Dubhe', ra: 11.0621, dec: 61.751, mag: 1.79 },
  { name: 'Mirfak', ra: 3.4054, dec: 49.8612, mag: 1.79 },
  { name: 'Alkaid', ra: 13.7923, dec: 49.3133, mag: 1.86 },
  { name: 'Alhena', ra: 6.6285, dec: 16.3993, mag: 1.93 },
  { name: 'Polaris', ra: 2.5302, dec: 89.2641, mag: 1.98, label: true },
  { name: 'Algol', ra: 3.1361, dec: 40.9556, mag: 2.12, label: true },
  { name: 'Mintaka', ra: 5.5334, dec: -0.2991, mag: 2.23 },
  { name: 'Mizar', ra: 13.3988, dec: 54.9254, mag: 2.27 },
  { name: 'Merak', ra: 11.0307, dec: 56.3824, mag: 2.37 },
  { name: 'Phecda', ra: 11.8972, dec: 53.6948, mag: 2.44 },
  { name: 'Alcyone (Pléiades)', ra: 3.7914, dec: 24.1051, mag: 2.87, label: true },
  { name: 'Megrez', ra: 12.2571, dec: 57.0326, mag: 3.31 },
]
