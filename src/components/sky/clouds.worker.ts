import { createRandom } from '@/map/random'

const WIDTH = 1024
const HEIGHT = 320

const smooth = (t: number) => t * t * (3 - 2 * t)

/** Value noise on a lattice that wraps horizontally, so the texture tiles. */
function createNoise(seed: number, columns: number, rows: number) {
  const random = createRandom(seed)
  const lattice = Float32Array.from({ length: columns * (rows + 2) }, () => random.next())
  return (u: number, v: number) => {
    const x = u * columns
    const y = v * rows
    const x0 = Math.floor(x)
    const y0 = Math.floor(y)
    const fx = smooth(x - x0)
    const fy = smooth(y - y0)
    const at = (cx: number, cy: number) => lattice[cy * columns + (cx % columns)]!
    const top = at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx
    const bottom = at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx
    return top * (1 - fy) + bottom * fy
  }
}

/**
 * Renders one soft, horizontally tiling cloud bank. Drawn once and then only
 * translated by the compositor, which is far cheaper than live turbulence.
 */
function createCloudTexture(seed: number, cover: number): Promise<Blob> {
  const canvas = new OffscreenCanvas(WIDTH, HEIGHT)
  const context = canvas.getContext('2d')!

  const octaves = [
    { noise: createNoise(seed, 5, 4), weight: 0.5 },
    { noise: createNoise(seed + 1, 11, 9), weight: 0.26 },
    { noise: createNoise(seed + 2, 24, 20), weight: 0.14 },
    { noise: createNoise(seed + 3, 52, 44), weight: 0.1 },
  ]
  const image = context.createImageData(WIDTH, HEIGHT)
  for (let y = 0; y < HEIGHT; y++) {
    const v = y / HEIGHT
    const envelope = Math.sin(Math.PI * v) ** 1.4
    for (let x = 0; x < WIDTH; x++) {
      const u = x / WIDTH
      let density = 0
      // Bending the coordinates with noise pulls the banks into wisps.
      const bend = (octaves[1]!.noise(u, v) - 0.5) * 0.16
      for (const { noise, weight } of octaves) {
        density += noise(u + 1 + bend * 0.4, Math.min(0.999, Math.max(0, v + bend))) * weight
      }
      const t = Math.min(1, Math.max(0, (density - (1 - cover)) / 0.6))
      const index = (y * WIDTH + x) * 4
      image.data[index] = 255
      image.data[index + 1] = 255
      image.data[index + 2] = 255
      image.data[index + 3] = smooth(t) * t * envelope * 255
    }
  }
  context.putImageData(image, 0, 0)
  return canvas.convertToBlob()
}

export interface CloudRequest {
  index: number
  seed: number
  cover: number
}
export interface CloudMessage {
  index: number
  blob: Blob
}

addEventListener('message', async ({ data }: MessageEvent<CloudRequest>) => {
  const message: CloudMessage = { index: data.index, blob: await createCloudTexture(data.seed, data.cover) }
  postMessage(message)
})
