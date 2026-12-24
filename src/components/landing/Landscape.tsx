import { memo } from 'react'
import {
  backTowers,
  backWindows,
  bluff,
  bridge,
  farRidge,
  frontTowers,
  frontWindows,
  nearRidge,
  pines,
  reflections,
  WATERLINE,
} from './landscapeArt'

const VIEW = { viewBox: '0 0 1600 560', preserveAspectRatio: 'xMidYMax slice' } as const

/** The city across the water: the same place the map shows from above. */
export const Landscape = memo(function Landscape() {
  return (
    <div className="landscape daylight" aria-hidden>
      <svg {...VIEW}>
        <defs>
          <linearGradient id="haze" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" className="haze-stop" stopOpacity="0" />
            <stop offset="1" className="haze-stop" stopOpacity="0.85" />
          </linearGradient>
          <linearGradient id="water" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" className="water-far" />
            <stop offset="1" className="water-near" />
          </linearGradient>
          <linearGradient id="streak" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.8" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <filter id="soften" x="-50%" y="-10%" width="200%" height="120%">
            <feGaussianBlur stdDeviation="2.4 1" />
          </filter>
          <mask id="streak-fade">
            <rect y={WATERLINE} width="1600" height="150" fill="url(#streak)" />
          </mask>
        </defs>
        <path className="ridge-far" d={farRidge} />
        <path className="ridge-near" d={nearRidge} />
        <rect y="190" width="1600" height={WATERLINE - 190} fill="url(#haze)" />
        <path className="towers-back" d={backTowers} />
        <path className="windows windows--back" d={backWindows} />
        <path className="towers-front" d={frontTowers} />
        <path className="windows" d={frontWindows} />
        <rect y={WATERLINE} width="1600" height="200" fill="url(#water)" />
        <g className="city-reflection" mask="url(#streak-fade)" filter="url(#soften)">
          {reflections.map(({ x, length, width, warm }) => (
            <path
              key={x}
              d={`M${x} ${WATERLINE + 3}v${length}`}
              stroke={warm ? '#ffc873' : '#9fc0ff'}
              strokeWidth={width}
            />
          ))}
        </g>
      </svg>
      <div className="glitter">
        {Array.from({ length: 9 }, (_, index) => (
          <i key={index} />
        ))}
      </div>
      <svg {...VIEW}>
        <path className="bridge-line" d={bridge.hangers} strokeWidth="0.8" />
        <path className="bridge-line" d={bridge.cables} strokeWidth="2.2" />
        <path className="bridge-line" d={bridge.deck} strokeWidth="6" />
        <path className="bridge-tower" d={bridge.towers} />
        {bridge.beacons.map(({ x, y }) => (
          <circle key={x} className="beacon" cx={x} cy={y} r="2.6" />
        ))}
        <path className="bluff" d={pines} />
        <path className="bluff" d={bluff} />
      </svg>
      <svg {...VIEW} className="traffic">
        {[0, 1, 2, 3].map((index) => (
          <circle key={index} r="1.9" />
        ))}
      </svg>
    </div>
  )
})
