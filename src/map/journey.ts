import type { MapCamera, View } from './camera'
import { boundsOf, headingAt, measure, pointAt, type MeasuredLine } from './geometry'
import { findRoute, nodes, START_NODE, type NodeId } from './roads'
import { blend, planTrip, smooth, tripZooms } from './trip'

export type JourneyPhase = 'idle' | 'lifting' | 'crossing' | 'dropping' | 'open'

export interface JourneyFrame {
  /** Where the visitor is right now, in world units, facing `heading` degrees. */
  player: { x: number; y: number; heading: number }
  /** The visible stretch of route, as distances along the line. */
  route: { line: MeasuredLine; start: number; end: number } | null
  /** How far out of focus the map is: 0 sharp, 1 soft, 2 fully. */
  blur: number
}

export interface JourneyOptions {
  camera: MapCamera
  onPhase: (phase: JourneyPhase) => void
  prefersReducedMotion: () => boolean
  /** Runs everything this many times faster. */
  pace?: number
  /** Screen offset from the viewport centre where a destination should rest. */
  restingOffset: () => { x: number; y: number }
}

const LONGEST_FRAME = 34
/** By now the old close-up has faded, so the one for the destination may replace it. */
const EXPECT_AFTER = 700

/**
 * Runs one trip from the visitor's position to a project, as a character
 * switch: rise above the city, cross it, come down on the other side. The
 * camera's path is planned in `trip.ts`; the visitor follows real streets
 * underneath. Like the camera, it publishes frames to subscribers and only
 * tells React when the phase changes.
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

  /** Is there already, with no trip: for links that open a project directly. */
  arriveAt(destination: string) {
    const { camera, onPhase } = this.options
    this.#finish?.()
    this.#run++
    this.#node = destination
    const [x, y] = nodes[destination as NodeId]
    this.#publish({ player: { x, y, heading: -90 }, route: null, blur: 0 })
    const { rest } = tripZooms(1, camera.minZoom, camera.viewport.width)
    this.#look(this.#above(rest, 1))
    onPhase('open')
  }

  async travelTo(destination: string) {
    // One trip at a time: finish the last one, so the visitor is somewhere real.
    this.#finish?.()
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

    const { width } = camera.viewport
    const zooms = tripZooms(line?.total ?? 1, camera.minZoom, width)
    const rest = camera.fitWithin(this.#above(zooms.rest, 1, nodes[destination as NodeId]))
    if (!line) {
      // Already there: just move back in.
      onPhase('dropping')
      const from = camera.view
      await this.#animate(1200, (time) => current() && this.#look(blend(from, rest, smooth(time / 1200))))
      if (current()) onPhase('open')
      return
    }

    const trip = planTrip(
      {
        start: camera.view,
        close: camera.fitWithin(this.#above(zooms.close)),
        above: camera.fitWithin(this.#above(zooms.high)),
        over: camera.fitWithin(this.#above(zooms.high, 0, nodes[destination as NodeId])),
        rest,
      },
      line.total,
    )
    let phase: JourneyPhase = 'idle'
    const enter = (next: JourneyPhase) => {
      if (next !== phase) onPhase((phase = next))
    }
    let heading = this.frame.player.heading
    let last = 0
    let landingFrom: View | null = null

    let expected = false
    camera.hush(true)
    await this.#animate(trip.duration, (time) => {
      if (!current()) return
      const travelled = trip.travelled(time) * line.total
      const [x, y] = pointAt(line, travelled)
      if (travelled > 0) {
        // Turns gradually, at the same pace on any display.
        const turn = ((((headingAt(line, travelled) - heading) % 360) + 540) % 360) - 180
        heading += turn * (1 - Math.exp((last - time) / 75))
      }
      last = time
      if (!expected && time > EXPECT_AFTER) {
        expected = true
        camera.expect(rest)
      }
      const moving = travelled < line.total
      this.#publish({
        player: { x, y, heading },
        route: moving ? { line, start: travelled, end: trip.drawn(time) * line.total } : null,
        blur: trip.blur(time),
      })
      if (this.#following) this.#look(trip.view(time))
      else if (time >= trip.crossing[1]) {
        // The visitor moved the map themselves: bring them in from wherever they are.
        landingFrom ??= camera.view
        this.#look(blend(landingFrom, rest, smooth((time - trip.crossing[1]) / (trip.duration - trip.crossing[1]))))
      }

      if (time < trip.crossing[0]) enter('lifting')
      else if (time < trip.crossing[1]) {
        enter('crossing')
      } else if (time < trip.arrival) {
        this.#node = destination
        enter('dropping')
      } else {
        this.#node = destination
        enter('open')
      }
    })
    camera.hush(false)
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
    this.#finish?.()
    this.#run++
    this.options.camera.hush(false)
    this.#publish({ blur: 0, route: null })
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

  #look(view: View) {
    this.options.camera.stop()
    this.options.camera.set(view)
  }

  #publish(change: Partial<JourneyFrame>) {
    this.frame = { ...this.frame, ...change }
    for (const listener of this.#listeners) listener(this.frame)
  }

  /**
   * Calls `step` each frame with the milliseconds so far. Resolves at the end,
   * or when skipped. A slow frame only counts as `LONGEST_FRAME`, so a hiccup
   * holds the picture for a moment instead of making it jump.
   */
  #animate(duration: number, step: (time: number) => void) {
    return new Promise<void>((resolve) => {
      const { pace = 1 } = this.options
      let last = performance.now()
      let time = 0
      const finish = () => {
        cancelAnimationFrame(this.#raf)
        this.#finish = null
        step(duration)
        resolve()
      }
      if (this.#skipped) return finish()
      this.#finish = finish
      const tick = (now: number) => {
        time += Math.min(LONGEST_FRAME, Math.max(0, now - last)) * pace
        last = now
        if (time >= duration) return finish()
        step(time)
        this.#raf = requestAnimationFrame(tick)
      }
      cancelAnimationFrame(this.#raf)
      this.#raf = requestAnimationFrame(tick)
    })
  }
}
