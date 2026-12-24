import { useEffect, useRef } from 'react'
import { useTheme } from '@/theme/ThemeController'
import { createBird } from './bird'
import { createFallingStar } from './fallingStar'

/** Draws itself at `time` seconds after the click. Returns false once it is gone. */
export type Effect = (context: CanvasRenderingContext2D, time: number) => boolean

const MOST_AT_ONCE = 24
/** Seconds. A slower frame holds the picture instead of skipping part of a flight. */
const LONGEST_FRAME = 0.034
const CONTROLS = 'a, button, input, [role="dialog"]'

/** Clicking anywhere under the open sky sets off a star at night and a bird by day. */
export function SkyTouch({ active }: { active: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const { theme } = useTheme()

  useEffect(() => {
    if (!active) return
    const surface = canvas.current!
    const context = surface.getContext('2d')!
    // Phones only report taps on plain content to listeners inside the body.
    const root = document.getElementById('root')!
    let effects: { draw: Effect; age: number }[] = []
    let frame = 0
    let last = 0

    // In the canvas's own pixels: zoomed out, those are larger than the page's, and
    // clearing in page units would leave a strip on the right that is never wiped.
    const clear = () => {
      context.save()
      context.resetTransform()
      context.clearRect(0, 0, surface.width, surface.height)
      context.restore()
    }

    const tick = (now: number) => {
      const step = Math.min(LONGEST_FRAME, Math.max(0, now - last) / 1000)
      last = now
      clear()
      effects = effects.filter((effect) => {
        context.save()
        const alive = effect.draw(context, (effect.age += step))
        context.restore()
        return alive
      })
      frame = effects.length ? requestAnimationFrame(tick) : 0
    }

    const onClick = (event: MouseEvent) => {
      if ((event.target as Element).closest(CONTROLS)) return
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
      // Finishing a text selection is not a click on the sky.
      if (!getSelection()?.isCollapsed) return
      if (effects.length >= MOST_AT_ONCE) return
      const { innerWidth: width, innerHeight: height } = window
      if (!frame) {
        last = performance.now()
        // Resizing also clears, so it only happens while nothing is in the air.
        const scale = Math.min(2, window.devicePixelRatio || 1)
        surface.width = Math.round(width * scale)
        surface.height = Math.round(height * scale)
        context.setTransform(scale, 0, 0, scale, 0, 0)
      }
      const create = theme === 'dark' ? createFallingStar : createBird
      effects.push({ draw: create(event.clientX, event.clientY, width, height), age: 0 })
      frame ||= requestAnimationFrame(tick)
    }

    root.addEventListener('click', onClick)
    return () => {
      root.removeEventListener('click', onClick)
      cancelAnimationFrame(frame)
      clear()
    }
  }, [active, theme])

  return <canvas ref={canvas} className="sky-touch" width={0} height={0} aria-hidden />
}
