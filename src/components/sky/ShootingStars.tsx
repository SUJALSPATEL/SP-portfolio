import { useEffect, useRef } from 'react'

const FIRST_DELAY = 3200
const MIN_GAP = 6000
const MAX_GAP = 15000

/** Launches one falling star at a time, at irregular intervals. */
export function ShootingStars({ active }: { active: boolean }) {
  const container = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!active) return
    let timer = 0
    let flight: Animation | undefined

    const launch = () => {
      const star = container.current?.firstElementChild as HTMLElement | null
      if (star && !document.hidden) {
        const angle = 18 + Math.random() * 22
        const distance = 34 + Math.random() * 26
        star.style.left = `${5 + Math.random() * 60}%`
        star.style.top = `${4 + Math.random() * 30}%`
        flight = star.animate(
          [
            { transform: `rotate(${angle}deg) translateX(0) scaleX(0.2)`, opacity: 0 },
            { opacity: 1, offset: 0.25 },
            { transform: `rotate(${angle}deg) translateX(${distance}vw) scaleX(1)`, opacity: 0 },
          ],
          { duration: 900 + Math.random() * 700, easing: 'cubic-bezier(0.3, 0, 0.6, 1)' },
        )
      }
      timer = window.setTimeout(launch, MIN_GAP + Math.random() * (MAX_GAP - MIN_GAP))
    }

    timer = window.setTimeout(launch, FIRST_DELAY)
    return () => {
      window.clearTimeout(timer)
      flight?.cancel()
    }
  }, [active])

  return (
    <div ref={container} className="shooting-stars">
      <i />
    </div>
  )
}
