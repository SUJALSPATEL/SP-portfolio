import { memo } from 'react'
import { airfield, districts, parks, waterLabels } from '@/map/world'

const LOOP_SHIELDS = [
  [1370, 628],
  [2656, 1070],
  [2090, 1370],
  [980, 1472],
  [580, 960],
] as const

/** Place names. Separate from the artwork so lettering stays sharp in motion. */
export const MapLabels = memo(function MapLabels() {
  return (
    <>
      {LOOP_SHIELDS.map(([x, y]) => (
        <g key={x} className="shield" transform={`translate(${x} ${y})`}>
          <rect x="-17" y="-13" width="34" height="26" rx="6" />
          <text y="6.500">M1</text>
        </g>
      ))}

      <g className="labels">
        {waterLabels.map(({ text, at, size, rotate = 0 }) => (
          <text
            key={text}
            className="label-water"
            transform={`translate(${at[0]} ${at[1]}) rotate(${rotate})`}
            fontSize={size}
          >
            {text}
          </text>
        ))}
        {districts.map(
          ({ name, label }) =>
            label && (
              <text key={name} className="label-district" x={label.at[0]} y={label.at[1]} fontSize={label.size}>
                {name}
              </text>
            ),
        )}
        {parks.map(
          ({ name, label }) =>
            name &&
            label && (
              <text key={name} className="label-park" x={label[0]} y={label[1]} fontSize="26">
                {name}
              </text>
            ),
        )}
        <text className="label-park" fontSize="22" transform={`translate(${airfield.label.join(' ')}) rotate(-41)`}>
          Bay Airfield
        </text>
      </g>
    </>
  )
})
