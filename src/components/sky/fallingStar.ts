import type { Effect } from './SkyTouch'

const LIFE = 1.35
const TAIL = 0.3
const SEGMENTS = 22

/** A star that flares where the visitor clicked, then falls and burns out. */
export function createFallingStar(x: number, y: number, width: number, height: number): Effect {
  const sideways = (Math.random() < 0.5 ? -1 : 1) * width * (0.07 + Math.random() * 0.1)
  const down = height * (0.4 + Math.random() * 0.14)
  // It hangs for a moment, then gathers speed.
  const at = (time: number) => {
    const t = Math.max(0, time - 0.12) / (LIFE - 0.12)
    return { x: x + sideways * t ** 1.35, y: y + down * t ** 1.9 }
  }

  return (context, time) => {
    if (time >= LIFE) return false
    const fade = Math.min(1, (LIFE - time) / 0.5) ** 1.4
    context.lineCap = 'round'
    context.globalCompositeOperation = 'lighter'

    for (let i = 0; i < SEGMENTS; i++) {
      const from = at(Math.max(0, time - (TAIL * (i + 1)) / SEGMENTS))
      const to = at(Math.max(0, time - (TAIL * i) / SEGMENTS))
      const strength = (1 - i / SEGMENTS) ** 2
      context.strokeStyle = `rgb(205 220 240 / ${(0.85 * strength * fade).toFixed(3)})`
      context.lineWidth = 0.4 + 1.9 * strength
      context.beginPath()
      context.moveTo(from.x, from.y)
      context.lineTo(to.x, to.y)
      context.stroke()
    }

    const head = at(time)
    const flare = Math.max(0, 1 - time / 0.34)
    const radius = 9 + 20 * flare
    const glow = context.createRadialGradient(head.x, head.y, 0, head.x, head.y, radius)
    glow.addColorStop(0, `rgb(255 255 255 / ${fade.toFixed(3)})`)
    glow.addColorStop(0.16, `rgb(226 236 250 / ${(0.6 * fade).toFixed(3)})`)
    glow.addColorStop(1, 'rgb(180 200 230 / 0)')
    context.fillStyle = glow
    context.beginPath()
    context.arc(head.x, head.y, radius, 0, Math.PI * 2)
    context.fill()

    if (flare) {
      // Thin rays, as a bright point has through a lens.
      context.strokeStyle = `rgb(235 242 252 / ${(0.7 * flare).toFixed(3)})`
      context.lineWidth = 0.8
      const reach = 24 * Math.sin(Math.PI * Math.min(1, time / 0.34) ** 0.6)
      context.beginPath()
      context.moveTo(head.x - reach, head.y)
      context.lineTo(head.x + reach, head.y)
      context.moveTo(head.x, head.y - reach)
      context.lineTo(head.x, head.y + reach)
      context.stroke()
    }
    return true
  }
}
