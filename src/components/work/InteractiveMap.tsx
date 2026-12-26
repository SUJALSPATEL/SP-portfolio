import { useLayoutEffect, type ReactNode, type RefObject } from 'react'
import type { MapCamera } from '@/map/camera'
import type { Journey } from '@/map/journey'
import { MapLayers } from './MapLayers'
import { useMapGestures } from './useMapGestures'

interface InteractiveMapProps {
  active: boolean
  /** On the full screen it takes the wheel, touch and keys as well. */
  full: boolean
  camera: MapCamera
  journey: Journey
  stageRef: RefObject<HTMLDivElement | null>
  onUserMove: () => void
  onReset: () => void
  /** Overlay content positioned by its own camera subscriptions. */
  children: ReactNode
}

/**
 * Viewport of the map: measures itself, takes input, and stacks the artwork
 * below overlays that keep a constant size on screen.
 */
export function InteractiveMap({
  active,
  full,
  camera,
  journey,
  stageRef,
  onUserMove,
  onReset,
  children,
}: InteractiveMapProps) {
  useLayoutEffect(() => {
    const stage = stageRef.current!
    const measureStage = () =>
      camera.resize({ width: stage.clientWidth, height: stage.clientHeight })
    measureStage()
    const observer = new ResizeObserver(measureStage)
    observer.observe(stage)
    return () => observer.disconnect()
  }, [camera, stageRef])

  useMapGestures(stageRef, camera, { full, onUserMove, onReset })

  return (
    <div
      ref={stageRef}
      className="map-stage"
      tabIndex={full ? 0 : undefined}
      role="group"
      aria-label={`City map of projects.${full ? ' Arrow keys pan, plus and minus zoom, zero resets the view.' : ''}`}
    >
      <MapLayers camera={camera} journey={journey} active={active} />
      {children}
    </div>
  )
}
