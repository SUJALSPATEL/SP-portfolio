import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { holdPage } from '@/hooks/smoothScroll'
import type { MapCamera } from '@/map/camera'
import { coveredByList, wantsCalm } from './layout'

const GROW = 460
const SHRINK = 380
const EASE = 'cubic-bezier(0.3, 0, 0.1, 1)'

interface FullScreenOptions {
  /** The map's frame, and the space on the page it comes from. */
  frame: RefObject<HTMLElement | null>
  slot: RefObject<HTMLElement | null>
  camera: MapCamera
  full: boolean
}

/**
 * Takes the map from its place on the page to the full screen and back. The
 * frame changes size once, at the start, while the picture stays put; what is
 * seen of it then opens up around that spot. Nothing is laid out on the way.
 * Returns whether the frame is on the full screen, which lasts until it is back.
 */
export function useFullScreen({ frame, slot, camera, full }: FullScreenOptions) {
  const [expanded, setExpanded] = useState(full)
  // In the same render, so the frame is never seen half way.
  if (full && !expanded) setExpanded(true)
  const release = useRef<(() => void) | null>(null)
  const shown = useRef(full)

  useLayoutEffect(() => {
    const element = frame.current!
    const size = () => ({ width: element.clientWidth, height: element.clientHeight })
    /** The slot as a clip on the full-screen frame. */
    const opening = () => {
      const box = slot.current!.getBoundingClientRect()
      const { width, height } = size()
      return {
        box,
        clip: `inset(${box.top}px ${width - box.right}px ${height - box.bottom}px ${box.left}px round 14px)`,
      }
    }
    const first = shown.current === full
    shown.current = full

    if (full) {
      const { box } = opening()
      release.current ??= holdPage()
      camera.covered = coveredByList()
      if (first) return camera.resize(size())
      const { width, height } = size()
      // Turned back before it had shrunk: it still has this size.
      if (camera.viewport.width === width && camera.viewport.height === height) return
      camera.reframe({ width, height }, width / 2 - (box.left + box.width / 2), height / 2 - (box.top + box.height / 2))
      if (wantsCalm()) return
      const from = camera.view.k
      if (from > camera.minZoom * 0.98) {
        const growing = element.animate([{ clipPath: opening().clip }, { clipPath: 'inset(0px round 0px)' }], {
          duration: GROW,
          easing: EASE,
        })
        return () => growing.cancel()
      }
      // The map does not cover the screen yet. It opens up exactly as fast as the
      // camera, already on its way, comes near enough, so its edge never shows.
      const edges = [box.top, width - box.right, height - box.bottom, box.left]
      const stop = camera.subscribe(
        ({ k }) => {
          const left = Math.max(0, (camera.minZoom - k) / (camera.minZoom - from))
          element.style.clipPath =
            left > 0.001 ? `inset(${edges.map((edge) => `${(edge * left).toFixed(1)}px`).join(' ')} round ${14 * left}px)` : ''
        },
        { always: true },
      )
      return () => {
        stop()
        element.style.clipPath = ''
      }
    }

    camera.covered = null
    if (first) return
    release.current?.()
    release.current = null
    const work = element.closest('section')!
    const { top, bottom } = work.getBoundingClientRect()
    if (bottom < 80 || top > window.innerHeight - 80) work.scrollIntoView({ behavior: 'instant' })
    if (wantsCalm()) return setExpanded(false)

    camera.resize(size())
    const { box, clip } = opening()
    const target = camera.overview({ width: box.width, height: box.height })
    const { width, height } = camera.viewport
    void camera.flyTo(
      {
        k: target.k,
        x: target.x - (box.left + box.width / 2 - width / 2) / target.k,
        y: target.y - (box.top + box.height / 2 - height / 2) / target.k,
      },
      SHRINK,
      undefined,
      true,
    )
    const shrinking = element.animate([{ clipPath: 'inset(0px round 0px)' }, { clipPath: clip }], {
      duration: SHRINK,
      easing: EASE,
      fill: 'forwards',
    })
    shrinking.onfinish = () => setExpanded(false)
    return () => shrinking.cancel()
  }, [full, frame, slot, camera])

  // Back on the page: the same picture, in the frame's own place.
  useLayoutEffect(() => {
    if (expanded) return
    const element = frame.current!
    for (const animation of element.getAnimations()) animation.cancel()
    camera.stop()
    camera.resize({ width: element.clientWidth, height: element.clientHeight })
    camera.set(camera.overview())
  }, [expanded, frame, camera])

  useLayoutEffect(
    () => () => {
      release.current?.()
      release.current = null
    },
    [],
  )

  return expanded
}
