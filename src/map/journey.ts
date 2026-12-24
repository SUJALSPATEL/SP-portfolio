import { easeInOut, type MapCamera, type View } from './camera'
import { boundsOf, headingAt, measure, pointAt, type MeasuredLine } from './geometry'
import { findRoute, nodes, START_NODE, type NodeId } from './roads'

export type JourneyPhase = 'idle' | 'lifting' | 'crossing' | 'dropping' | 'open'

export interface JourneyFrame {
  /** Where the visitor is right now, in world units, facing `heading` degrees. */
  player: { x: number; y: number; heading: number }
  /** The visible stretch of route, as distances along the line. */
  route: { line: MeasuredLine; start: number; end: number } | null
  /** How far out of focus the map is, in screen pixels. */
  blur: number
}

export interface JourneyOptions {
  camera: MapCamera
  onPhase: (phase: JourneyPhase) => void
  prefersReducedMotion: () => boolean
  /** Screen offset from the viewport centre where a destination should rest. */
  restingOffset: () => { x: number; y: number }
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/** A camera snap: most of the way at once, then a slow drift until the next one. */
export const snap = (t: number) => (t >= 1 ? 1 : 0.93 * ((1 - 2 ** (-11 * t)) / (1 - 2 ** -11)) + 0.07 * t)

export interface Shot {
  /** Zoom at the end of the shot. */
  k: number
  duration: number
  /** Blur the shot settles at, and the extra smear while it is moving fast. */
  blur: number
  kick: number
}

export interface SwitchPlan {
  /** Down onto the visitor, then up and away in three snaps. */
  dive: Shot
  lift: Shot[]
  /** Across the city, high up and out of focus. */
  cross: Shot
  /** Down onto the destination in three snaps, the last one into focus. */
  drop: Shot[]
}

const STEPS = 3
const HAZE = 6

/** Works out the shots for a trip that spans `distance` units on the map. */
export function planSwitch(distance: number, minZoom: number, viewportWidth: number): SwitchPlan {
  const close = clamp(minZoom * 4, 1.8, 2.6)
  // High enough to see the whole move, but with room left to travel across.
  const floor = minZoom * 1.2
  const top = clamp((viewportWidth * 0.5) / Math.max(1, distance), floor, Math.max(floor, close / 2.2))
  const rest = Math.max(1.5, top * 1.6)
  const between = (from: number, to: number, step: number) => from * (to / from) ** (step / STEPS)
  const steps = [1, 2, 3]
  return {
    dive: { k: close, duration: 460, blur: 0, kick: 3 },
    lift: steps.map((i) => ({ k: between(close, top, i), duration: 400, blur: (HAZE * i) / STEPS, kick: 4 })),
    cross: { k: top, duration: clamp(850 + distance * 0.4, 1000, 1600), blur: HAZE, kick: 0 },
    drop: steps.map((i) => ({
      k: between(top, rest, i),
      duration: i === STEPS ? 760 : 400,
      blur: HAZE * (1 - i / STEPS),
      kick: i === STEPS ? 2.5 : 4,
    })),
  }
}

/**
 * Runs one trip from the visitor's position to a project, as a character
 * switch: rise above the city, cross it, come down on the other side. The
 * visitor follows real streets underneath. Like the camera, it publishes
 * frames to subscribers and only tells React when the phase changes.
 */
export class Journey {
  frame: JourneyFrame
  #node: string = START_NODE
  #run = 0
  #raf = 0
  #finish: (() => void) | null = null
  #skipped = false
  #following = true
  #listeners = new Set<(frame: JourneyFrame) => void>()

  constructor(private readonly options: JourneyOptions) {
    const [x, y] = nodes[START_NODE]
    this.frame = { player: { x, y, heading: -90 }, route: null, blur: 0 }
  }

  get node() {
    return this.#node
  }

  subscribe(listener: (frame: JourneyFrame) => void) {
    this.#listeners.add(listener)
    listener(this.frame)
    return () => void this.#listeners.delete(listener)
  }

  async travelTo(destination: string) {
    const { camera, onPhase } = this.options
    const run = ++this.#run
    const current = () => run === this.#run
    this.#following = true
    this.#skipped = false

    const points = destination === this.#node ? null : findRoute(this.#node, destination)
    if (!points && destination !== this.#node) return
    const line = points && measure(points)

    if (this.options.prefersReducedMotion()) {
      if (line) {
        onPhase('crossing')
        this.#publish({ route: { line, start: 0, end: line.total } })
        camera.set(camera.fit(boundsOf(line.points), Math.min(150, camera.viewport.width * 0.16), 1.1))
        await this.#animate(600, () => {})
        if (!current()) return
        this.#arrive(destination, line)
      }
      camera.set(this.#above(1.5, 1))
      onPhase('open')
      return
    }

    const plan = planSwitch(line?.total ?? 1, camera.minZoom, camera.viewport.width)
    if (line) {
      onPhase('lifting')
      // The route is drawn while the camera rises.
      const plotting = plan.lift.length
      if (camera.view.k < plan.dive.k * 0.75) await this.#shoot(plan.dive, () => this.#above(plan.dive.k), current)
      for (const [index, shot] of plan.lift.entries()) {
        await this.#shoot(shot, () => this.#above(shot.k), current, (t) => {
          this.#publish({ route: { line, start: 0, end: ((index + easeInOut(t)) / plotting) * line.total } })
        })
      }
      if (!current()) return

      onPhase('crossing')
      camera.expect(this.#above(plan.drop.at(-1)!.k, 1, nodes[destination as NodeId]))
      let heading = this.frame.player.heading
      await this.#shoot(
        plan.cross,
        () => this.#above(plan.cross.k, 0, nodes[destination as NodeId]),
        current,
        (t) => {
          const travelled = easeInOut(t) * line.total
          const [x, y] = pointAt(line, travelled)
          const wanted = headingAt(line, travelled)
          heading += ((((wanted - heading) % 360) + 540) % 360 - 180) * 0.22
          this.#publish({ player: { x, y, heading }, route: { line, start: travelled, end: line.total } })
        },
        easeInOut,
      )
      if (!current()) return
      this.#arrive(destination, line)
    } else camera.expect(this.#above(plan.drop.at(-1)!.k, 1))

    onPhase('dropping')
    this.#following = true
    let opened = false
    for (const [index, shot] of plan.drop.entries()) {
      const last = index === plan.drop.length - 1
      const share = (index + 1) / plan.drop.length
      await this.#shoot(shot, () => this.#above(shot.k, share), current, (t) => {
        // The card meets the camera as it comes to rest.
        if (!last || opened || t < 0.42) return
        opened = true
        onPhase('open')
      })
    }
  }

  /** Jumps to the end of the current trip. */
  skip() {
    this.#skipped = true
    this.#finish?.()
  }

  /** The visitor took over the camera; leave it alone until the descent. */
  releaseCamera() {
    this.#following = false
  }

  close() {
    this.#run++
    this.#publish({ blur: 0 })
    this.options.onPhase('idle')
  }

  dispose() {
    this.#run++
    cancelAnimationFrame(this.#raf)
    this.#listeners.clear()
  }

  /**
   * The view over a point, by default the visitor. `offset` is how far the
   * point has moved from the centre to its resting place beside the card.
   */
  #above(k: number, offset = 0, [x, y]: readonly [number, number] = [this.frame.player.x, this.frame.player.y]): View {
    const rest = this.options.restingOffset()
    return { x: x - (rest.x * offset) / k, y: y - (rest.y * offset) / k, k }
  }

  #arrive(destination: string, line: MeasuredLine) {
    this.#node = destination
    const [x, y] = nodes[destination as NodeId]
    this.#publish({ player: { x, y, heading: headingAt(line, line.total) }, route: null })
  }

  /** One camera move, from wherever the camera is now. */
  #shoot(
    shot: Shot,
    target: () => View,
    current: () => boolean,
    during?: (t: number) => void,
    ease: (t: number) => number = snap,
  ) {
    if (!current()) return Promise.resolve()
    const { camera } = this.options
    const from = camera.view
    const to = camera.fitWithin(target())
    const sharpness = this.frame.blur
    return this.#animate(shot.duration, (t) => {
      if (!current()) return
      if (this.#following) {
        const w = ease(t)
        camera.stop()
        camera.set({ x: lerp(from.x, to.x, w), y: lerp(from.y, to.y, w), k: from.k * (to.k / from.k) ** w })
      }
      const smear = t < 0.1 ? t / 0.1 : ((1 - t) / 0.9) ** 3
      this.#publish({ blur: lerp(sharpness, shot.blur, t) + shot.kick * smear })
      during?.(t)
    })
  }

  #publish(change: Partial<JourneyFrame>) {
    this.frame = { ...this.frame, ...change }
    for (const listener of this.#listeners) listener(this.frame)
  }

  /** Calls `step` with 0..1 each frame. Resolves at the end, or when skipped. */
  #animate(duration: number, step: (t: number) => void) {
    return new Promise<void>((resolve) => {
      const start = performance.now()
      const finish = () => {
        cancelAnimationFrame(this.#raf)
        this.#finish = null
        step(1)
        resolve()
      }
      if (this.#skipped) return finish()
      this.#finish = finish
      const tick = (now: number) => {
        const t = Math.max(0, now - start) / duration
        if (t >= 1) return finish()
        step(t)
        this.#raf = requestAnimationFrame(tick)
      }
      cancelAnimationFrame(this.#raf)
      this.#raf = requestAnimationFrame(tick)
    })
  }
}
