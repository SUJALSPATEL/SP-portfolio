import type { Point } from './geometry'

/**
 * The map sheet: real Los Angeles, 4000 x 3000 units at about 23 m per unit.
 * Must match `scripts/world/geo.py`, which projects the source data.
 */
export const WORLD = { width: 4000, height: 3000 }
export const METRES_PER_UNIT = 23.4
const WEST = -118.85
const NORTH = 34.235
const KX = WORLD.width / 1.0125
const KY = KX / Math.cos((33.93 * Math.PI) / 180)

export const project = (longitude: number, latitude: number): Point => [
  (longitude - WEST) * KX,
  (NORTH - latitude) * KY,
]

export type LabelKind = 'city' | 'area' | 'terrain' | 'water'

export interface MapLabel {
  text: string
  at: Point
  kind: LabelKind
  /** Zoom (screen pixels per unit) from which the name is shown. */
  from: number
}

const label = (text: string, longitude: number, latitude: number, kind: LabelKind, from = 0): MapLabel => ({
  text,
  at: project(longitude, latitude),
  kind,
  from,
})

export const labels: readonly MapLabel[] = [
  label('Pacific Ocean', -118.6, 33.835, 'water'),
  label('Santa Monica Bay', -118.545, 33.955, 'water'),
  label('San Pedro Bay', -118.165, 33.725, 'water'),
  label('Santa Monica Mountains', -118.468, 34.11, 'terrain'),
  label('Verdugo Mountains', -118.29, 34.215, 'terrain', 0.6),
  label('Baldwin Hills', -118.36, 34.004, 'terrain', 0.9),
  label('Griffith Park', -118.3, 34.138, 'terrain', 0.6),
  label('Topanga', -118.6, 34.078, 'terrain', 0.9),

  label('Malibu', -118.69, 34.043, 'city'),
  label('Santa Monica', -118.452, 34.033, 'city'),
  label('Beverly Hills', -118.4, 34.078, 'city'),
  label('Hollywood', -118.334, 34.099, 'city'),
  label('Downtown', -118.238, 34.037, 'city'),
  label('Pasadena', -118.105, 34.139, 'city'),
  label('Burbank', -118.32, 34.181, 'city'),
  label('Inglewood', -118.345, 33.957, 'city'),
  label('Torrance', -118.34, 33.829, 'city'),
  label('Compton', -118.222, 33.895, 'city'),
  label('Long Beach', -118.143, 33.786, 'city'),
  label('Palos Verdes', -118.365, 33.765, 'city'),
  label('Sherman Oaks', -118.45, 34.157, 'city'),
  label('East LA', -118.165, 34.028, 'city'),

  label('Venice', -118.462, 33.992, 'area', 0.75),
  label('Culver City', -118.407, 34.007, 'area', 0.75),
  label('Westwood', -118.434, 34.054, 'area', 0.75),
  label('Brentwood', -118.49, 34.061, 'area', 0.75),
  label('Pacific Palisades', -118.53, 34.05, 'area', 0.75),
  label('Marina del Rey', -118.446, 33.977, 'area', 0.9),
  label('LAX', -118.408, 33.943, 'area', 0.6),
  label('El Segundo', -118.405, 33.917, 'area', 0.75),
  label('Manhattan Beach', -118.395, 33.888, 'area', 0.75),
  label('Redondo Beach', -118.377, 33.856, 'area', 0.75),
  label('Carson', -118.262, 33.838, 'area', 0.75),
  label('San Pedro', -118.298, 33.737, 'area', 0.6),
  label('Gardena', -118.307, 33.888, 'area', 0.75),
  label('Watts', -118.243, 33.94, 'area', 0.75),
  label('South LA', -118.285, 33.99, 'area', 0.6),
  label('Koreatown', -118.3, 34.061, 'area', 0.75),
  label('West Hollywood', -118.369, 34.088, 'area', 0.9),
  label('Silver Lake', -118.27, 34.087, 'area', 0.75),
  label('Echo Park', -118.258, 34.074, 'area', 1.2),
  label('Los Feliz', -118.29, 34.106, 'area', 0.9),
  label('Studio City', -118.392, 34.144, 'area', 0.75),
  label('Encino', -118.505, 34.158, 'area', 0.75),
  label('Van Nuys', -118.45, 34.187, 'area', 0.6),
  label('Glendale', -118.252, 34.145, 'area', 0.6),
  label('Eagle Rock', -118.207, 34.137, 'area', 0.9),
  label('Alhambra', -118.13, 34.092, 'area', 0.75),
  label('Boyle Heights', -118.206, 34.04, 'area', 0.9),
  label('Vernon', -118.215, 34.001, 'area', 0.9),
  label('Huntington Park', -118.215, 33.98, 'area', 0.75),
  label('Downey', -118.132, 33.94, 'area', 0.6),
  label('Montebello', -118.11, 34.012, 'area', 0.75),
  label('Lakewood', -118.12, 33.848, 'area', 0.75),
  label('Signal Hill', -118.168, 33.806, 'area', 1.4),
  label('Playa Vista', -118.42, 33.975, 'area', 1.2),
  label('Arcadia', -118.03, 34.13, 'area', 0.6),
  label('El Monte', -118.03, 34.07, 'area', 0.6),
  label('West Covina', -117.93, 34.068, 'area', 0.6),
  label('Whittier', -118.03, 33.98, 'city'),
  label('Norwalk', -118.08, 33.905, 'area', 0.75),
  label('Fullerton', -117.925, 33.875, 'area', 0.6),
  label('Anaheim', -117.92, 33.835, 'city'),
  label('Puente Hills', -117.94, 33.985, 'terrain', 0.6),
  label('San Gabriel Mountains', -118.0, 34.195, 'terrain'),
  label('Mid-City', -118.35, 34.045, 'area', 0.9),
  label('Lomita', -118.315, 33.792, 'area', 1),
]
