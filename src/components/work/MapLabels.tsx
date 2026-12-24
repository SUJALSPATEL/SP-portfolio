import { memo, useEffect, useRef } from 'react'
import { projects } from '@/content/projects'
import type { MapCamera } from '@/map/camera'
import shields from '@/map/data/shields.json'
import { nodes, type NodeId } from '@/map/roads'
import { labels } from '@/map/world'
import { hasSidePanel } from './layout'

const SHIELDS_FROM = 0.55

/** Screen space a project pin covers, relative to its place. */
const pins = projects.map((project) => nodes[project.nodeId as NodeId])
const PIN = { left: -24, right: 24, top: -50, bottom: 4 }

/** The corner that holds the list of projects. */
const LIST: Box = { left: 0, right: 275, top: 0, bottom: 425 }

interface Box {
  left: number
  right: number
  top: number
  bottom: number
}
const overlap = (a: Box, b: Box) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom

/**
 * Place names and route numbers, moved with the camera but never scaled. Names
 * are listed by importance; one that would touch a pin, an earlier name or the
 * edge of the view is left out until there is room.
 */
export const MapLabels = memo(function MapLabels({ camera }: { camera: MapCamera }) {
  const container = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const elements = [...container.current!.children] as HTMLElement[]
    const items = [
      ...labels.map(({ at, from }) => ({ x: at[0], y: at[1], from })),
      ...shields.map(([, x, y]) => ({ x: x as number, y: y as number, from: SHIELDS_FROM })),
    ].map((item, index) => {
      const text = elements[index]!.firstElementChild as HTMLElement
      return { ...item, w: text.offsetWidth / 2 + 3, h: text.offsetHeight / 2 }
    })
    return camera.subscribe(({ k }, { width, height }) => {
      const taken: Box[] = pins.map(([x, y]) => {
        const at = camera.toScreen(x, y)
        return { left: at.x + PIN.left, right: at.x + PIN.right, top: at.y + PIN.top, bottom: at.y + PIN.bottom }
      })
      if (hasSidePanel()) taken.push(LIST)
      items.forEach((item, index) => {
        const at = camera.toScreen(item.x, item.y)
        const box = { left: at.x - item.w, right: at.x + item.w, top: at.y - item.h, bottom: at.y + item.h }
        const shown =
          k >= item.from &&
          box.left > 0 &&
          box.right < width &&
          box.top > 0 &&
          box.bottom < height &&
          !taken.some((other) => overlap(box, other))
        if (shown) taken.push(box)
        const element = elements[index]!
        element.toggleAttribute('data-shown', shown)
        if (shown) element.style.transform = `translate3d(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px, 0)`
      })
    })
  }, [camera])

  return (
    <div ref={container} className="map-labels" aria-hidden>
      {labels.map(({ text, kind }) => (
        <span key={text} data-kind={kind}>
          <b>{text}</b>
        </span>
      ))}
      {shields.map(([number, x, y]) => (
        <span key={`${number}-${x}-${y}`} data-kind="shield">
          <b>{number}</b>
        </span>
      ))}
    </div>
  )
})
