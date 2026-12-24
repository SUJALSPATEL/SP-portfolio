import { pine } from '@/components/landing/landscapeArt'
import { createRandom } from '@/map/random'

/**
 * Treeline either side of the road in a 1600 x 200 drawing whose ground line
 * is y = 180. Trees shrink towards the vanishing point in the middle.
 */
const random = createRandom(31)

export const treeline = Array.from({ length: 96 }, (_, index) => {
  const side = index % 2 ? 1 : -1
  const away = random.next() ** 0.8
  const x = 800 + side * (34 + away * 800)
  return pine(x, 184, 7 + away * random.range(34, 92))
}).join('')

let hills = 'M0 190'
for (let x = 0; x <= 1600; x += 20) {
  const away = Math.abs(x - 800) / 800
  const y = 178 - away ** 0.8 * 62 - Math.sin(x / 90) * 7 * away - Math.sin(x / 37) * 3 * away
  hills += `L${x} ${y.toFixed(1)}`
}
export const hillsPath = `${hills}L1600 190Z`
