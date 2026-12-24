import artStyles from '@/styles/map-art.css?raw'
import { WORLD } from '@/map/world'
import type { Theme } from '@/theme/ThemeController'

/** Bitmap pixels per world unit. Bounded, so memory never grows with zoom. */
export const rasterScale = () => (window.matchMedia('(min-width: 900px)').matches ? 1.5 : 1)

/** Painted a strip per frame, because all at once would freeze the sky. */
const STRIPS = 12
const nextFrame = () => new Promise(requestAnimationFrame)

/**
 * Bakes the live SVG artwork into a canvas for one theme. The browser draws
 * the same markup and the same stylesheet, so both layers match exactly.
 */
export async function rasterizeMap(
  artwork: SVGGElement,
  canvas: HTMLCanvasElement,
  theme: Theme,
  isCurrent: () => boolean,
): Promise<boolean> {
  const scale = rasterScale()
  const width = WORLD.width * scale
  const height = WORLD.height * scale
  const markup =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" ` +
    `viewBox="0 0 ${WORLD.width} ${WORLD.height}" data-theme="${theme}">` +
    `<style>${artStyles.replaceAll('<', '&lt;')}</style><g class="work">${artwork.innerHTML}</g></svg>`

  const url = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml' }))
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    if (!isCurrent()) return false
    const context = canvas.getContext('2d')
    if (!context) return false
    canvas.width = width
    canvas.height = height
    for (let strip = 0; strip < STRIPS; strip++) {
      const top = Math.round((height * strip) / STRIPS)
      const bottom = Math.round((height * (strip + 1)) / STRIPS)
      context.save()
      context.beginPath()
      context.rect(0, top, width, bottom - top)
      context.clip()
      context.drawImage(image, 0, 0, width, height)
      context.restore()
      await nextFrame()
      if (!isCurrent()) return false
    }
    return true
  } catch {
    // The live SVG stays visible on its own if a bitmap cannot be made.
    return false
  } finally {
    URL.revokeObjectURL(url)
  }
}
