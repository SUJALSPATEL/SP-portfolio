import { easeInOut, type MapCamera, type View } from './camera'
import { boundsOf, headingAt, measure, pointAt, type MeasuredLine } from './geometry'
import { findRoute, nodes, START_NODE, type NodeId } from './roads'

export type JourneyPhase = 'idle' | 'plotting' | 'driving' | 'arriving' | 'open'

export interface JourneyFrame {
  /** Where the visitor is right now, in world units, facing `heading` degrees. */
  player: { x: number; y: number; heading: number }
  /** The visible stretch of route, as distances along the line. */
  route: { line: MeasuredLine; start: number; end: number } | null
}

export interface JourneyOptions {
  camera: MapCamera
  onPhase: (phase: JourneyPhase) => void
  prefersReducedMotion: () => boolean
  /** Screen offset from the viewport centre where a destination should rest. */
  restingOffset: () => { x: number; y: number }
}

const PLOT_TIME = 1000
/** Share of the drive after which the arrival (blur and push-in) begins. */
export const ARRIVAL_AT = 0.74

const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** Eases away from the kerb, cruises, then stretches the last metres into slow motion. */
export function driveProgress(t: number) {
  if (t <= 0) return 0
  if (t >= 1) return 1
  const cruise = 0.62
  if (t < 0.18) return ((t / 0.18) ** 2 * 0.18 * SPEED) / 2
  const start = (0.18 * SPEED) / 2
  if (t < cruise) return start + (t - 0.18) * SPEED
  const reached = start + (cruise - 0.18) * SPEED
  const u = (t - cruise) / (1 - cruise)
  // Cubic brake that begins at cruising speed and ends at a standstill.
  return reached + (1 - reached) * (1 - (1 - u) ** 3)
}
/** Chosen so speed is continuous where braking begins. */
const SPEED = 1 / (0.09 + 0.44 + 0.38 / 3)

export const driveDuration = (length: number) => Math.min(5200, Math.max(2800, 2000 + length * 1.5))

/**
 * Runs one trip from the visitor's position to a project: plot the route,
 * drive it with the camera following, arrive. Like the camera, it publishes
 * frames to subscribers and only tells React when the phase changes.
 */
export class Journey {
  frame: JourneyFrame
  #node: string = START_NODE
  #run = 0
  #raf = 0
  #skip: (() => void) | null = null
  #following = true
  #listeners = new Set<(frame: JourneyFrame) => void>()

  constructor(private readonly options: JourneyOptions) {
    const [x, y] = nodes[START_NODE]
    this.frame = { player: { x, y, heading: -90 }, route: null }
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
    const calm = this.options.prefersReducedMotion()
    this.#following = true

    if (destination !== this.#node) {
      const points = findRoute(this.#node, destination)
      if (!points) return
      const line = measure(points)

      onPhase('plotting')
      this.#publish({ route: { line, start: 0, end: calm ? line.total : 0 } })
      const framed = camera.fit(boundsOf(points), Math.min(150, camera.viewport.width * 0.16), 1.1)
      if (calm) {
        camera.set(framed)
        await this.#animate(600, () => {})
      } else {
        void camera.flyTo(framed, PLOT_TIME * 0.9)
        await this.#animate(PLOT_TIME, (t) =>
          this.#publish({ route: { line, start: 0, end: easeInOut(t) * line.total } }),
        )
        if (!current()) return
        await this.#drive(line, onPhase, current)
      }
      if (!current()) return

      this.#node = destination
      const [x, y] = nodes[destination as NodeId]
      this.#publish({ player: { x, y, heading: headingAt(line, line.total) }, route: null })
    }

    if (calm) camera.set(this.#restingView())
    else if (!this.#arrivedInView()) {
      onPhase('arriving')
      await camera.flyTo(this.#restingView(), 700)
      if (!current()) return
    }
    onPhase('open')
  }

  /** Jumps to the end of the current trip. */
  skip() {
    this.#skip?.()
  }

  /** The visitor took over the camera; stop following until arrival. */
  releaseCamera() {
    this.#following = false
  }

  close() {
    this.#run++
    this.options.onPhase('idle')
  }

  dispose() {
    this.#run++
    cancelAnimationFrame(this.#raf)
    this.#listeners.clear()
  }

  async #drive(line: MeasuredLine, onPhase: (phase: JourneyPhase) => void, current: () => boolean) {
    const { camera } = this.options
    onPhase('driving')
    const cruiseZoom = Math.min(1.15, Math.max(camera.view.k * 1.15, camera.viewport.width < 700 ? 0.7 : 0.95))
    let blend: { from: View; at: number; span: number } = { from: camera.view, at: 0, span: 0.3 }
    let heading = this.frame.player.heading
    let arriving = false

    await this.#animate(driveDuration(line.total), (t) => {
      if (!current()) return
      const travelled = driveProgress(t) * line.total
      const [x, y] = pointAt(line, travelled)
      const wanted = headingAt(line, travelled)
      heading += ((((wanted - heading) % 360) + 540) % 360 - 180) * 0.16
      this.#publish({ player: { x, y, heading }, route: { line, start: travelled, end: line.total } })

      if (!arriving && t >= ARRIVAL_AT) {
        arriving = true
        onPhase('arriving')
        if (!this.#following) {
          this.#following = true
          blend = { from: camera.view, at: t, span: 1 - t }
        }
      }
      if (!this.#following) return

      const push = arriving ? easeInOut((t - ARRIVAL_AT) / (1 - ARRIVAL_AT)) : 0
      const rest = this.options.restingOffset()
      const zoom = cruiseZoom * (1 + 0.32 * push)
      const w = easeInOut(Math.min(1, (t - blend.at) / blend.span))
      camera.stop()
      camera.set({
        x: lerp(blend.from.x, x - (rest.x * push) / zoom, w),
        y: lerp(blend.from.y, y - (rest.y * push) / zoom, w),
        k: blend.from.k * (zoom / blend.from.k) ** w,
      })
    })
  }

  #restingView(): View {
    const { camera, restingOffset } = this.options
    const { x, y } = this.frame.player
    const k = Math.min(1.5, Math.max(1.15, camera.view.k))
    const offset = restingOffset()
    return { x: x - offset.x / k, y: y - offset.y / k, k }
  }

  #arrivedInView() {
    const { camera } = this.options
    const rest = camera.fitWithin(this.#restingView())
    return Math.hypot(rest.x - camera.view.x, rest.y - camera.view.y) * camera.view.k < 12 && camera.view.k > 0.9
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
        this.#skip = null
        step(1)
        resolve()
      }
      this.#skip = finish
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
