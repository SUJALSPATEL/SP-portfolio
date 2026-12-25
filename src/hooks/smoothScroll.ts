import type Lenis from 'lenis'
import { SECTIONS } from './useActiveSection'

/** Touch screens already glide by themselves, and reduced motion means no gliding. */
const WANTED = '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)'
/** Milliseconds without a wheel event before the page settles on a section. */
const REST = 200
/** Milliseconds a turn of the wheel stays with the page once it began there. */
const HOLD = 250

let lenis: Lenis | undefined
let lastWheel = -Infinity

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2)

/** Glides to a section. Returns false when the browser should do it instead. */
export function glideTo(section: HTMLElement) {
  if (!lenis) return false
  const screens = Math.abs(section.getBoundingClientRect().top) / window.innerHeight
  lenis.scrollTo(section, { duration: Math.min(1.9, 0.9 + 0.3 * screens), easing: ease })
  return true
}

/** True while a wheel movement that began on the page is passing over the map. */
export const pageHasWheel = (event: WheelEvent) => !!lenis && !event.ctrlKey && event.timeStamp - lastWheel < HOLD

/**
 * Comes to rest on a section when the scroll, begun at `from`, is heading for one
 * or has just run past it. It goes by where the scroll will end, so the page never
 * stops and then moves again, and it never pulls anyone back to where they left.
 * Returns where the next movement will begin.
 */
function settle(scroller: Lenis, from: number, down: boolean): number {
  const height = window.innerHeight
  const target = scroller.targetScroll
  for (const id of SECTIONS) {
    const section = document.getElementById(id)
    if (!section) continue
    const top = Math.round(section.getBoundingClientRect().top + window.scrollY)
    const ahead = down ? top - target : target - top
    const passed = ahead < 0 && (down ? from < top : from > top)
    if ((ahead > 0 && ahead < height * 0.35) || (passed && -ahead < height * 0.25)) {
      scroller.scrollTo(top, { lerp: 0.085 })
      return top
    }
  }
  return from
}

/** Smooths wheel and keyboard scrolling while the device suits it. */
export function startSmoothScroll() {
  const wanted = window.matchMedia(WANTED)
  let timer = 0
  let from = 0
  let stopped = false

  const stop = () => {
    window.clearTimeout(timer)
    lenis?.destroy()
    lenis = undefined
  }

  const start = async () => {
    const { default: Lenis } = await import('lenis')
    if (stopped || lenis || !wanted.matches) return
    const scroller = new Lenis({
      lerp: 0.1,
      smoothKeyboard: true,
      // Runs only while something moves, so a still page costs nothing.
      autoRaf: true,
      virtualScroll: ({ event }) => {
        // The map has already used this one to zoom.
        if (event.defaultPrevented) return false
        if (event.type === 'wheel') lastWheel = event.timeStamp
        return true
      },
    })
    scroller.on('virtual-scroll', ({ event, deltaY }) => {
      if (event.ctrlKey || !deltaY) return
      if (scroller.isScrolling !== 'smooth') from = scroller.scroll
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        // Once it is settling, the next turn of the wheel starts from that section.
        if (scroller.isScrolling === 'smooth') from = settle(scroller, from, deltaY > 0)
      }, REST)
    })
    lenis = scroller
  }

  const update = () => (wanted.matches ? void start() : stop())
  update()
  wanted.addEventListener('change', update)
  return () => {
    stopped = true
    wanted.removeEventListener('change', update)
    stop()
  }
}
