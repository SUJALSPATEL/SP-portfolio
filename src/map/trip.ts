import type { View } from './camera'

/** Eases in and out with no jolt: speed and acceleration both start and end at zero. */
export const smooth = (t: number) => {
  const x = Math.min(1, Math.max(0, t))
  return x * x * x * (x * (x * 6 - 15) + 10)
}

/** Progress through the stretch of time from `start` to `end`. */
const during = (time: number, start: number, end: number) => smooth((time - start) / (end - start))

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/**
 * A view part of the way from one to another. Zoom changes at an even rate, and
 * the visible area always lies between the two it blends, so if both keep to
 * the sheet the result does too, without a clamp that would jerk the camera.
 */
export function blend(from: View, to: View, t: number): View {
  const k = from.k * (to.k / from.k) ** t
  const spread = 1 / to.k - 1 / from.k
  const w = Math.abs(spread) < 1e-9 ? t : (1 / k - 1 / from.k) / spread
  return { k, x: from.x + (to.x - from.x) * w, y: from.y + (to.y - from.y) * w }
}

export interface TripViews {
  /** Where the camera is now, then close on the visitor, then high above them. */
  start: View
  close: View
  above: View
  /** High above the destination, then at rest beside its card. */
  over: View
  rest: View
}

export interface Trip {
  duration: number
  /** When the city starts to slide past, and when it has. */
  crossing: readonly [start: number, end: number]
  /** When the camera is near enough to rest for the card to open. */
  arrival: number
  view(time: number): View
  /** Out-of-focus amount: 0 sharp, 1 soft, 2 fully out of focus. */
  blur(time: number): number
  /** How much of the route has been drawn, and how much travelled. */
  drawn(time: number): number
  travelled(time: number): number
}

/** Zoom levels for a trip that spans `distance` units on the map. */
export function tripZooms(distance: number, minZoom: number, viewportWidth: number) {
  const close = clamp(minZoom * 3, 1.35, 1.9)
  // High enough to see the whole move, but with room left to travel across.
  const floor = minZoom * 1.15
  const high = clamp((viewportWidth * 0.5) / Math.max(1, distance), floor, Math.max(floor, close / 2))
  return { close, high, rest: Math.max(1.5, high * 1.6) }
}

/**
 * One unbroken camera move: in on the visitor, up out of focus, across the
 * city and down into focus. Each part starts before the last one has ended, so
 * the camera never stops on the way.
 */
export function planTrip(views: TripViews, distance: number): Trip {
  // Already close? Then there is nothing to move in on.
  const approach = views.start.k < views.close.k * 0.75 ? 950 : 0
  const lift = [approach * 0.72, approach * 0.72 + 1350] as const
  const cross = clamp(1250 + distance * 0.32, 1350, 1950)
  const crossing = [lift[1] - 620, lift[1] - 620 + cross] as const
  const drop = [crossing[1] - 720, crossing[1] + 1080] as const
  const duration = drop[1]

  return {
    duration,
    crossing,
    arrival: duration - 330,
    view(time) {
      const near = approach ? blend(views.start, views.close, during(time, 0, approach)) : views.start
      const leaving = blend(near, views.above, during(time, ...lift))
      const landing = blend(views.over, views.rest, during(time, ...drop))
      return blend(leaving, landing, during(time, ...crossing))
    },
    blur: (time) =>
      2 * during(time, lift[0] + 60, lift[1] - 100) * (1 - during(time, drop[0] + 240, drop[1] - 260)),
    drawn: (time) => during(time, lift[0], crossing[0] + 250),
    travelled: (time) => during(time, crossing[0], crossing[1] + 120),
  }
}
