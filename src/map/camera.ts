import type { Bounds } from './geometry'

/** World point at the middle of the viewport, plus zoom (screen px per unit). */
export interface View {
  x: number
  y: number
  k: number
}

export interface Viewport {
  width: number
  height: number
}

type Motion =
  | { type: 'zoom'; k: number; screenX: number; screenY: number }
  | { type: 'glide'; vx: number; vy: number }
  | {
      type: 'flight'
      from: View
      to: View
      start: number
      duration: number
      ease: (t: number) => number
      done: (completed: boolean) => void
    }

export const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)
export const easeOut = (t: number) => 1 - (1 - t) ** 4

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

const MAX_ZOOM = 3.4
const ZOOM_SMOOTHING = 0.012
const GLIDE_FRICTION = 0.0042

/**
 * The map's camera. It lives outside React on purpose: panning and zooming
 * publish to subscribers that write transforms directly, so no component
 * renders while the map is moving. The frame loop only runs during motion.
 */
export class MapCamera {
  view: View = { x: 1600, y: 1500, k: 0.45 }
  viewport: Viewport = { width: 1, height: 1 }
  minZoom = 0.2
  readonly maxZoom = MAX_ZOOM

  #motion: Motion | null = null
  #frame = 0
  #last = 0
  #listeners = new Map<(view: View, viewport: Viewport) => void, { always: boolean }>()
  #hushed = false
  #expecting = new Set<(view: View) => void>()

  constructor(
    private readonly world: { width: number; height: number },
    private readonly content: Bounds,
  ) {}

  /** With `always`, the listener keeps up even while the camera is hushed. */
  subscribe(listener: (view: View, viewport: Viewport) => void, { always = false } = {}) {
    this.#listeners.set(listener, { always })
    listener(this.view, this.viewport)
    return () => void this.#listeners.delete(listener)
  }

  /**
   * During a trip most of the map's furniture is out of sight. Hushing leaves
   * it alone until the camera has arrived, which keeps every frame short.
   */
  hush(on: boolean) {
    if (this.#hushed === on) return
    this.#hushed = on
    if (!on) this.#notify()
  }

  #notify() {
    for (const [listener, { always }] of this.#listeners) {
      if (always || !this.#hushed) listener(this.view, this.viewport)
    }
  }

  /** Announces where a scripted move will end, so that view can be painted early. */
  expect(view: View) {
    for (const listener of this.#expecting) listener(this.#constrain(view))
  }

  onExpect(listener: (view: View) => void) {
    this.#expecting.add(listener)
    return () => void this.#expecting.delete(listener)
  }

  resize(viewport: Viewport) {
    const first = this.viewport.width === 1
    const wasOverview = first || Math.abs(this.view.k - this.minZoom) < 0.001
    this.viewport = viewport
    this.minZoom = this.overview().k
    this.set(wasOverview ? this.overview() : this.view)
  }

  /** The view that frames `bounds` with `padding` screen pixels around it. */
  fit(bounds: Bounds, padding: number, maxZoom = MAX_ZOOM): View {
    const width = Math.max(1, bounds.maxX - bounds.minX)
    const height = Math.max(1, bounds.maxY - bounds.minY)
    const k = Math.min(
      Math.max(80, this.viewport.width - padding * 2) / width,
      Math.max(80, this.viewport.height - padding * 2) / height,
      maxZoom,
    )
    return { x: (bounds.minX + bounds.maxX) / 2, y: (bounds.minY + bounds.maxY) / 2, k }
  }

  /** Everything of interest, but never so far out that the sheet's edge shows. */
  overview(): View {
    const view = this.fit(this.content, 0)
    const cover = Math.max(this.viewport.width / this.world.width, this.viewport.height / this.world.height)
    return { ...view, k: Math.max(view.k, cover) }
  }

  set(view: View) {
    this.view = this.#constrain(view)
    this.#notify()
  }

  /** What `view` becomes once zoom limits and sheet edges are applied. */
  fitWithin(view: View): View {
    return this.#constrain(view)
  }

  toScreen(x: number, y: number) {
    return {
      x: (x - this.view.x) * this.view.k + this.viewport.width / 2,
      y: (y - this.view.y) * this.view.k + this.viewport.height / 2,
    }
  }

  /** Moves by screen pixels, following the pointer exactly. */
  panBy(dx: number, dy: number) {
    this.stop()
    this.set({ ...this.view, x: this.view.x - dx / this.view.k, y: this.view.y - dy / this.view.k })
  }

  /** Lets a released drag coast to rest. Velocity is in pixels per millisecond. */
  glide(vx: number, vy: number) {
    if (Math.hypot(vx, vy) > 0.12) this.#run({ type: 'glide', vx, vy })
  }

  /** Smoothly zooms while keeping the given screen point fixed. */
  zoomBy(factor: number, screenX = this.viewport.width / 2, screenY = this.viewport.height / 2) {
    const base = this.#motion?.type === 'zoom' ? this.#motion.k : this.view.k
    const k = clamp(base * factor, this.minZoom, this.maxZoom)
    this.#run({ type: 'zoom', k, screenX, screenY })
  }

  /** Immediate zoom for pinch gestures, where the fingers provide the easing. */
  zoomTo(k: number, screenX: number, screenY: number) {
    this.stop()
    this.#applyZoom(clamp(k, this.minZoom, this.maxZoom), screenX, screenY)
  }

  /** Resolves true on arrival, false if something else took over the camera. */
  flyTo(to: View, duration: number, ease = easeInOut): Promise<boolean> {
    return new Promise((resolve) => {
      if (duration <= 0) {
        this.stop()
        this.set(to)
        resolve(true)
        return
      }
      const target = this.#constrain(to)
      this.#run({ type: 'flight', from: this.view, to: target, start: performance.now(), duration, ease, done: resolve })
    })
  }

  stop() {
    const motion = this.#motion
    this.#motion = null
    if (this.#frame) cancelAnimationFrame(this.#frame)
    this.#frame = 0
    if (motion?.type === 'flight') motion.done(false)
  }

  #run(motion: Motion) {
    this.stop()
    this.#motion = motion
    this.#last = performance.now()
    this.#frame = requestAnimationFrame(this.#tick)
  }

  #tick = (now: number) => {
    const motion = this.#motion
    if (!motion) return
    const elapsed = Math.min(50, Math.max(0, now - this.#last))
    this.#last = now
    let finished = false

    if (motion.type === 'zoom') {
      const blend = 1 - Math.exp(-ZOOM_SMOOTHING * elapsed)
      const k = this.view.k * (motion.k / this.view.k) ** blend
      finished = Math.abs(Math.log(motion.k / k)) < 0.0015
      this.#applyZoom(finished ? motion.k : k, motion.screenX, motion.screenY)
    } else if (motion.type === 'glide') {
      const { x, y, k } = this.view
      this.set({ k, x: x - (motion.vx * elapsed) / k, y: y - (motion.vy * elapsed) / k })
      const decay = Math.exp(-GLIDE_FRICTION * elapsed)
      motion.vx *= decay
      motion.vy *= decay
      finished = Math.hypot(motion.vx, motion.vy) < 0.02
    } else {
      const progress = clamp((now - motion.start) / motion.duration, 0, 1)
      const t = motion.ease(progress)
      const { from, to } = motion
      this.set({
        x: from.x + (to.x - from.x) * t,
        y: from.y + (to.y - from.y) * t,
        // Interpolating in log space keeps the zoom rate feeling constant.
        k: from.k * (to.k / from.k) ** t,
      })
      finished = progress >= 1
    }

    // A listener may have started another motion; leave that one alone.
    if (this.#motion !== motion) return
    if (finished) {
      this.#motion = null
      this.#frame = 0
      if (motion.type === 'flight') motion.done(true)
    } else {
      this.#frame = requestAnimationFrame(this.#tick)
    }
  }

  #applyZoom(k: number, screenX: number, screenY: number) {
    const offsetX = screenX - this.viewport.width / 2
    const offsetY = screenY - this.viewport.height / 2
    const worldX = this.view.x + offsetX / this.view.k
    const worldY = this.view.y + offsetY / this.view.k
    this.set({ k, x: worldX - offsetX / k, y: worldY - offsetY / k })
  }

  /** Keeps the sheet on screen. When the sheet is smaller than the view, centre it. */
  #constrain({ x, y, k }: View): View {
    const zoom = clamp(k, this.minZoom, this.maxZoom)
    const axis = (value: number, size: number, screen: number) => {
      const half = screen / zoom / 2
      return half * 2 >= size ? size / 2 : clamp(value, half, size - half)
    }
    return {
      k: zoom,
      x: axis(x, this.world.width, this.viewport.width),
      y: axis(y, this.world.height, this.viewport.height),
    }
  }
}
