/**
 * Hand-drawn plan views of one landmark per neighbourhood. They make each
 * destination recognisable before its label is read.
 */
const CONTAINERS = ['#ff8f6b', '#6fb7ff', '#ffc873', '#7fd6a8']

/** Points of a star fort, alternating bastions and curtain walls. */
const star = (radius: number, inner: number, points = 5) =>
  Array.from({ length: points * 2 }, (_, i) => {
    const r = i % 2 ? inner : radius
    const angle = (Math.PI * i) / points - Math.PI / 2
    return `${(r * Math.cos(angle)).toFixed(1)},${(r * Math.sin(angle)).toFixed(1)}`
  }).join(' ')

export function Landmarks() {
  return (
    <g className="landmarks">
      {/* Midtown: the roundabout where every visit starts */}
      <g transform="translate(1600 1080)">
        <circle r="34" className="lm-road" />
        <circle r="17" className="lm-green" />
        <circle r="6" className="lm-water" />
      </g>

      {/* Midtown: stadium */}
      <g transform="translate(1395 1335) rotate(-14)">
        <rect x="-58" y="-42" width="116" height="84" rx="38" className="lm-shadow" transform="translate(6 6)" />
        <rect x="-58" y="-42" width="116" height="84" rx="38" className="lm-wall" />
        <rect x="-48" y="-32" width="96" height="64" rx="29" className="lm-roof" />
        <rect x="-32" y="-20" width="64" height="40" className="lm-green" />
        <path d="M0-20V20M-32-9h9V9h-9M32-9h-9V9h9" className="lm-mark" />
        <circle r="7" className="lm-mark" />
      </g>

      {/* Observatory Hill: dome and terrace */}
      <g transform="translate(1482 316)">
        <path d="M-30 26 8-30 34-12-2 38Z" className="lm-road" />
        <circle cx="5" cy="6" r="20" className="lm-shadow" />
        <circle r="20" className="lm-wall" />
        <circle r="15" className="lm-roof" />
        <path d="M0 0 11-17" className="lm-slit" />
        <circle cx="26" cy="24" r="8" className="lm-wall" />
      </g>

      {/* The Narrows: container terminal */}
      <g transform="translate(2508 540) rotate(14)">
        <rect x="-52" y="-30" width="104" height="60" rx="3" className="lm-yard" />
        {Array.from({ length: 24 }, (_, i) => (
          <rect
            key={i}
            x={-47 + (i % 8) * 12}
            y={-25 + Math.floor(i / 8) * 18}
            width="10"
            height="14"
            fill={CONTAINERS[(i * 7 + (i >> 2)) % 4]}
            className="lm-container"
          />
        ))}
        <path d="M-52-36H52M-52 36H52" className="lm-mark" />
      </g>

      {/* Papermill: mill hall, silos and chimney */}
      <g transform="translate(2350 1030) rotate(-6)">
        <rect x="-44" y="-28" width="70" height="46" className="lm-shadow" transform="translate(7 6)" />
        <rect x="-44" y="-28" width="70" height="46" className="lm-wall" />
        {[0, 1, 2, 3, 4].map((i) => (
          <path key={i} d={`M${-44 + i * 14}-28h7v46h-7Z`} className="lm-roof" />
        ))}
        {[-18, 0, 18].map((y) => (
          <circle key={y} cx="40" cy={y - 4} r="8" className="lm-wall lm-outline" />
        ))}
        <circle cx="-34" cy="32" r="5" className="lm-roof lm-outline" />
      </g>

      {/* Folio Quarter: a library shaped like an open book */}
      <g transform="translate(1560 1735) rotate(9)">
        <circle r="54" className="lm-green" />
        <path d="M0-26C-14-36-34-34-44-26V26C-34 18-14 18 0 28 14 18 34 18 44 26V-26C34-34 14-36 0-26Z" className="lm-shadow" transform="translate(6 6)" />
        <path d="M0-26C-14-36-34-34-44-26V26C-34 18-14 18 0 28 14 18 34 18 44 26V-26C34-34 14-36 0-26Z" className="lm-wall" />
        <path d="M0-26V28M-36-17c10-4 20-4 28 1M-36-6c10-4 20-4 28 1M-36 5c10-4 20-4 28 1M36-17c-10-4-20-4-28 1M36-6c-10-4-20-4-28 1M36 5c-10-4-20-4-28 1" className="lm-mark" />
      </g>

      {/* Cipher Point: star fort */}
      <g transform="translate(2660 1772) rotate(12)">
        <polygon points={star(76, 47)} className="lm-water" />
        <polygon points={star(64, 38)} className="lm-green lm-outline" />
        <polygon points={star(44, 28)} className="lm-wall" />
        <rect x="-12" y="-12" width="24" height="24" className="lm-roof" />
        <circle r="5" className="lm-wall" />
      </g>

      {/* Pipeworks: roundhouse and turntable */}
      <g transform="translate(740 850)">
        <path d="M-42-18A46 46 0 1 1 26 38L13 19A23 23 0 1 0-21-9Z" className="lm-shadow" transform="translate(6 5)" />
        <path d="M-42-18A46 46 0 1 1 26 38L13 19A23 23 0 1 0-21-9Z" className="lm-wall" />
        <path d="M-28-36-14-18M-6-46-3-23M18-42 9-21M37-27 18-13M45-4 22-2M42 18 20 9" className="lm-mark" />
        <circle r="15" className="lm-road lm-outline" />
        <path d="M-12 9 12-9" className="lm-slit" />
      </g>

      {/* Twin Piers: fairground wheel seen from above, and two matching halls */}
      <g transform="translate(655 1640) rotate(-12)">
        <circle r="50" className="lm-yard" />
        <circle r="24" className="lm-wheel" />
        {[0, 45, 90, 135].map((angle) => (
          <path key={angle} d="M-24 0H24" className="lm-mark" transform={`rotate(${angle})`} />
        ))}
        <circle r="5" className="lm-wall" />
      </g>
      {[
        [402, 1601],
        [422, 1705],
      ].map(([x, y]) => (
        <g key={x} transform={`translate(${x} ${y}) rotate(-12)`}>
          <rect x="-34" y="-17" width="60" height="34" rx="5" className="lm-wall lm-outline" />
          <rect x="-26" y="-10" width="44" height="20" rx="3" className="lm-roof" />
        </g>
      ))}
    </g>
  )
}
