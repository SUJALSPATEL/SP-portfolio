import { useEffect, useRef } from 'react'
import { LocateIcon, MinusIcon, MoonIcon, OverviewIcon, PlusIcon, SunIcon } from '@/components/ui/icons'
import type { MapCamera } from '@/map/camera'
import { useTheme } from '@/theme/ThemeController'
import { ZOOM_STEP } from './useMapGestures'

interface MapControlsProps {
  camera: MapCamera
  onReset: () => void
  onLocate: () => void
}

export function MapControls({ camera, onReset, onLocate }: MapControlsProps) {
  const { theme, toggleTheme } = useTheme()
  const track = useRef<HTMLDivElement>(null)
  const readout = useRef<HTMLSpanElement>(null)

  useEffect(
    () =>
      camera.subscribe(({ k }) => {
        const level = Math.log(k / camera.minZoom) / Math.log(camera.maxZoom / camera.minZoom)
        track.current?.style.setProperty('--level', level.toFixed(3))
        if (readout.current) readout.current.textContent = `${(k / camera.minZoom).toFixed(1)}×`
      }),
    [camera],
  )

  return (
    <div className="map-controls" role="group" aria-label="Map controls">
      <div className="map-controls__zoom">
        <button type="button" onClick={() => camera.zoomBy(ZOOM_STEP)} aria-label="Zoom in" title="Zoom in">
          <PlusIcon />
        </button>
        <div ref={track} className="zoom-level">
          <i aria-hidden />
          <span ref={readout} className="zoom-level__value" />
        </div>
        <button type="button" onClick={() => camera.zoomBy(1 / ZOOM_STEP)} aria-label="Zoom out" title="Zoom out">
          <MinusIcon />
        </button>
      </div>
      <button type="button" onClick={onReset} aria-label="Show the whole map" title="Show the whole map">
        <OverviewIcon />
      </button>
      <button type="button" onClick={onLocate} aria-label="Go to my position" title="Go to my position">
        <LocateIcon />
      </button>
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={theme === 'dark' ? 'Switch to day' : 'Switch to night'}
        title={theme === 'dark' ? 'Switch to day' : 'Switch to night'}
      >
        {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
      </button>
    </div>
  )
}
