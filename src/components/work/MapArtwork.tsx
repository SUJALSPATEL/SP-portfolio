import { memo } from 'react'
import { smoothCurve, toPath } from '@/map/geometry'
import { getScenery } from '@/map/scenery'
import {
  airfield,
  beaches,
  ferryRoutes,
  piers,
} from '@/map/world'
import { Landmarks } from './Landmarks'

const curve = (points: Parameters<typeof smoothCurve>[0]) => toPath(smoothCurve(points))

/** The whole city as one static drawing, in world units. Rendered once. */
export const MapArtwork = memo(function MapArtwork() {
  const { land, lakes, rivers, parks, terrain, districts: city, trees, roads, lights, railway } =
    getScenery()

  return (
    <>
      {/* Oversized, so the live layer also covers water beyond the sheet. */}
      <rect className="sea" x="-4000" y="-6000" width="11200" height="14200" />
      <g className="shallows">
        <path d={land} strokeWidth="210" />
        <path d={land} strokeWidth="130" />
        <path d={land} strokeWidth="62" />
      </g>
      {ferryRoutes.map((route) => (
        <path key={route.length} className="ferry" d={curve(route)} />
      ))}
      <path className="land" d={land} />
      {beaches.map((beach) => (
        <path key={beach[0]![0]} className="beach" d={curve(beach)} />
      ))}
      <path className="park" d={parks} />
      {terrain.tints.map((tint, index) => (
        <path key={index} className="hill" d={tint} />
      ))}
      <path className="contour" d={terrain.contours} />

      <g className="airfield">
        <path className="airfield-ground" d={toPath(smoothCurve(airfield.area, true), true)} />
        <path className="apron" d={toPath(airfield.apron, true)} />
        {airfield.runways.map(([from, to]) => (
          <g key={from[0]}>
            <path className="runway" d={toPath([from, to])} />
            <path className="runway-line" d={toPath([from, to])} />
          </g>
        ))}
      </g>

      <path className="crops" d={city.crops} />
      <path className="meadow" d={city.meadow} />
      <path className="furrows" d={city.furrows} />

      <clipPath id="land-clip">
        <path d={land} />
      </clipPath>
      <g clipPath="url(#land-clip)">
        {rivers.map(({ d, width }) => (
          <path key={width} className="river-bank" d={d} strokeWidth={width + 5} />
        ))}
        <path className="lake" d={lakes} />
        {rivers.map(({ d, width }) => (
          <path key={width} className="river" d={d} strokeWidth={width} />
        ))}
      </g>

      <path className="block" d={city.blocks} />
      <path className="street" d={city.streets} />
      <path className="railway" d={railway.yard} strokeWidth="2.4" />
      <path className="railway" d={railway.line} strokeWidth="4" />
      <path className="sleepers" d={railway.line} />

      <g className="trees">
        <path className="tree-shadow" d={trees.join('')} transform="translate(2.500 3)" strokeWidth="13" />
        <path d={trees[0]} strokeWidth="11" />
        <path d={trees[1]} strokeWidth="14" className="tree-light" />
        <path d={trees[2]} strokeWidth="9" />
        <path d={city.trees} strokeWidth="9" />
      </g>

      {/* Main roads: water shadow, casing, then surface */}
      <g className="bridge-shadow" transform="translate(5 8)">
        <path d={roads.bridges.freeway} strokeWidth="30" />
        <path d={roads.bridges.avenue + roads.bridges.scenic} strokeWidth="20" />
      </g>
      <g className="casing">
        <path d={roads.paths.scenic} strokeWidth="12" />
        <path d={roads.paths.avenue} strokeWidth="18.500" />
      </g>
      <path className="scenic" d={roads.paths.scenic} />
      <path className="avenue" d={roads.paths.avenue} />
      <path className="freeway-casing" d={roads.paths.freeway} />
      <path className="freeway" d={roads.paths.freeway} />
      <path className="freeway-line" d={roads.paths.freeway} />

      {piers.map(({ from, to, width }) => (
        <path key={`${from[0]}-${from[1]}`} className="pier" d={toPath([from, to])} strokeWidth={width} />
      ))}

      <path className="building-shadow" d={city.shadows} />
      <path className="building building--low" d={city.low} />
      <path className="building building--mid" d={city.mid} />
      <path className="building building--high" d={city.high} />
      <path className="roof" d={city.roofs} />
      <Landmarks />

      <g className="street-lights">
        <path d={lights} strokeWidth="17" opacity="0.16" />
        <path d={lights} strokeWidth="4" />
      </g>
    </>
  )
})
