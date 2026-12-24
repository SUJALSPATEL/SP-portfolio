import { memo, type CSSProperties } from 'react'
import { createRandom } from '@/map/random'

const random = createRandom(2024)

/** Dots are zero-length strokes with round caps: hundreds of stars, one node. */
function field(count: number) {
  let d = ''
  for (let i = 0; i < count; i++) {
    // Squaring thins the stars out towards the horizon haze.
    const y = random.next() ** 1.35 * 760
    d += `M${random.range(0, 1600).toFixed(1)} ${y.toFixed(1)}h0`
  }
  return d
}

const FIELDS = [
  // Many faint, few bright: roughly how magnitudes fall off in a real sky.
  { d: field(420), size: 0.7, opacity: 0.34 },
  { d: field(130), size: 1, opacity: 0.55 },
  { d: field(32), size: 1.5, opacity: 0.8 },
]

const BRIGHT = Array.from({ length: 7 }, () => ({
  left: `${random.range(2, 98).toFixed(2)}%`,
  top: `${random.range(3, 58).toFixed(2)}%`,
  '--size': `${random.range(1.8, 2.6).toFixed(1)}px`,
  '--twinkle': `${random.range(3.2, 7.5).toFixed(2)}s`,
  '--delay': `${random.range(-7, 0).toFixed(2)}s`,
})) as CSSProperties[]

export const Stars = memo(function Stars() {
  return (
    <div className="stars">
      <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMin slice">
        {FIELDS.map(({ d, size, opacity }) => (
          <path key={size} d={d} strokeWidth={size} opacity={opacity} />
        ))}
      </svg>
      {BRIGHT.map((style, index) => (
        <i key={index} className="star" style={style} />
      ))}
    </div>
  )
})
