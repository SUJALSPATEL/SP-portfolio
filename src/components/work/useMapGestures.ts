import { useEffect, type RefObject } from 'react'
import type { MapCamera } from '@/map/camera'

const DRAG_THRESHOLD = 5
const WHEEL_SPEED = 0.0016
const PAN_STEP = 90
export const ZOOM_STEP = 1.6

/**
 * Pointer, wheel and keyboard control of the camera. On the page the map is one
 * thing among others: the wheel and a finger scroll past it, and only a mouse
 * can drag it. On the full screen everything belongs to the map. Listeners are
 * attached natively because wheel events must be cancellable.
 */
export function useMapGestures(
  stage: RefObject<HTMLElement | null>,
  camera: MapCamera,
  { full, onUserMove, onReset }: { full: boolean; onUserMove: () => void; onReset: () => void },
) {
  useEffect(() => {
    const element = stage.current
    if (!element) return
    const pointers = new Map<number, { x: number; y: number }>()
    let dragging = false
    let start = { x: 0, y: 0 }
    let velocity = { x: 0, y: 0 }
    let lastMove = 0
    let pinch: { distance: number; k: number } | null = null

    const local = (event: { clientX: number; clientY: number }) => {
      const box = element.getBoundingClientRect()
      return { x: event.clientX - box.left, y: event.clientY - box.top }
    }
    const pair = () => {
      const [a, b] = [...pointers.values()]
      return {
        distance: Math.hypot(b!.x - a!.x, b!.y - a!.y),
        x: (a!.x + b!.x) / 2,
        y: (a!.y + b!.y) / 2,
      }
    }

    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return
      if (!full && event.pointerType === 'touch') return
      pointers.set(event.pointerId, local(event))
      velocity = { x: 0, y: 0 }
      if (pointers.size === 1) {
        start = local(event)
        dragging = false
      } else if (pointers.size === 2) {
        pinch = { distance: pair().distance, k: camera.view.k }
        dragging = true
      }
    }

    const onPointerMove = (event: PointerEvent) => {
      const previous = pointers.get(event.pointerId)
      if (!previous) return
      const point = local(event)

      if (pointers.size === 2 && pinch) {
        const before = pair()
        pointers.set(event.pointerId, point)
        const after = pair()
        camera.panBy(after.x - before.x, after.y - before.y)
        camera.zoomTo((pinch.k * after.distance) / pinch.distance, after.x, after.y)
        onUserMove()
        return
      }

      if (!dragging) {
        if (Math.hypot(point.x - start.x, point.y - start.y) < DRAG_THRESHOLD) return
        dragging = true
        // Capturing only once it is a drag leaves clicks on markers intact.
        element.setPointerCapture(event.pointerId)
        element.dataset.dragging = ''
        onUserMove()
      }
      const dx = point.x - previous.x
      const dy = point.y - previous.y
      const elapsed = Math.max(1, event.timeStamp - lastMove)
      velocity = {
        x: velocity.x * 0.6 + (dx / elapsed) * 0.4,
        y: velocity.y * 0.6 + (dy / elapsed) * 0.4,
      }
      lastMove = event.timeStamp
      pointers.set(event.pointerId, point)
      camera.panBy(dx, dy)
    }

    const onPointerEnd = (event: PointerEvent) => {
      if (!pointers.delete(event.pointerId)) return
      if (pointers.size < 2) pinch = null
      if (pointers.size) return
      delete element.dataset.dragging
      if (dragging && event.type === 'pointerup' && event.timeStamp - lastMove < 60) {
        camera.glide(velocity.x, velocity.y)
      }
      dragging = false
    }

    const onWheel = (event: WheelEvent) => {
      if (event.metaKey) return
      event.preventDefault()
      const unit = event.deltaMode === 1 ? 30 : event.deltaMode === 2 ? 400 : 1
      // Trackpad pinches arrive as small ctrl+wheel deltas and need a boost.
      const speed = event.ctrlKey ? WHEEL_SPEED * 5 : WHEEL_SPEED
      const delta = Math.max(-240, Math.min(240, event.deltaY * unit))
      const { x, y } = local(event)
      camera.zoomBy(Math.exp(-delta * speed), x, y)
      onUserMove()
    }

    const onDoubleClick = (event: MouseEvent) => {
      if ((event.target as Element).closest('button, a')) return
      const { x, y } = local(event)
      camera.zoomBy(ZOOM_STEP, x, y)
      onUserMove()
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return
      const pan: Record<string, [number, number]> = {
        ArrowLeft: [PAN_STEP, 0],
        ArrowRight: [-PAN_STEP, 0],
        ArrowUp: [0, PAN_STEP],
        ArrowDown: [0, -PAN_STEP],
      }
      const step = pan[event.key]
      if (step) {
        const { x, y, k } = camera.view
        void camera.flyTo({ k, x: x - step[0] / k, y: y - step[1] / k }, 180)
      } else if (event.key === '+' || event.key === '=') camera.zoomBy(ZOOM_STEP)
      else if (event.key === '-' || event.key === '_') camera.zoomBy(1 / ZOOM_STEP)
      else if (event.key === '0') onReset()
      else return
      event.preventDefault()
      if (event.key !== '0') onUserMove()
    }

    // The map moves itself. Left to it, the browser would begin a fling after a
    // quick flick, and take the next tap, anywhere, for the one that stops it.
    const claim = (event: TouchEvent) => event.preventDefault()

    element.addEventListener('pointerdown', onPointerDown)
    element.addEventListener('pointermove', onPointerMove)
    element.addEventListener('pointerup', onPointerEnd)
    element.addEventListener('pointercancel', onPointerEnd)
    element.addEventListener('dblclick', onDoubleClick)
    if (full) {
      element.addEventListener('wheel', onWheel, { passive: false })
      element.addEventListener('touchmove', claim, { passive: false })
      element.addEventListener('keydown', onKeyDown)
    }
    return () => {
      element.removeEventListener('pointerdown', onPointerDown)
      element.removeEventListener('pointermove', onPointerMove)
      element.removeEventListener('pointerup', onPointerEnd)
      element.removeEventListener('pointercancel', onPointerEnd)
      element.removeEventListener('wheel', onWheel)
      element.removeEventListener('touchmove', claim)
      element.removeEventListener('dblclick', onDoubleClick)
      element.removeEventListener('keydown', onKeyDown)
    }
  }, [stage, camera, full, onUserMove, onReset])
}
