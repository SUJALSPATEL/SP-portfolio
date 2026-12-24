import { useTheme } from '@/theme/ThemeController'

/**
 * The moon is the theme toggle. Its position, craters, colour and glow are all
 * functions of `--day`, so it becomes the sun while it crosses the sky.
 */
export function CelestialBody() {
  const { theme, toggleTheme } = useTheme()
  const action = theme === 'dark' ? 'Bring the day' : 'Bring back the night'

  return (
    <button type="button" className="orb" onClick={toggleTheme} aria-label={action}>
      <span className="orb__glow" aria-hidden />
      <svg className="orb__disc" viewBox="0 0 200 200" aria-hidden>
        <defs>
          <radialGradient id="moon-body" cx="0.36" cy="0.34" r="0.78">
            <stop offset="0" stopColor="#fbfaf2" />
            <stop offset="0.55" stopColor="#dfe3ee" />
            <stop offset="1" stopColor="#8e9ac4" />
          </radialGradient>
          <radialGradient id="sun-body" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#fffdf0" />
            <stop offset="0.6" stopColor="#fff1b8" />
            <stop offset="1" stopColor="#ffd467" />
          </radialGradient>
          <clipPath id="orb-clip">
            <circle cx="100" cy="100" r="99" />
          </clipPath>
          <filter id="mare" x="-20%" y="-20%" width="140%" height="140%">
            <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed="4" />
            <feDisplacementMap in="SourceGraphic" scale="13" />
            <feGaussianBlur stdDeviation="2.2" />
          </filter>
        </defs>
        <g clipPath="url(#orb-clip)">
          <g className="orb__moon">
            <circle cx="100" cy="100" r="99" fill="url(#moon-body)" />
            <g fill="#8f9cc4" filter="url(#mare)">
              <ellipse cx="68" cy="56" rx="29" ry="20" opacity="0.6" />
              <ellipse cx="122" cy="52" rx="16" ry="13" opacity="0.5" />
              <ellipse cx="140" cy="84" rx="19" ry="12" opacity="0.42" />
              <ellipse cx="40" cy="104" rx="20" ry="30" opacity="0.5" />
              <ellipse cx="78" cy="138" rx="17" ry="10" opacity="0.4" />
              <ellipse cx="168" cy="72" rx="7" ry="10" opacity="0.45" />
              <ellipse cx="92" cy="92" rx="13" ry="8" opacity="0.3" />
            </g>
            <g fill="none" strokeWidth="1.6">
              {[
                [116, 158, 8],
                [146, 124, 6],
                [98, 98, 4.5],
                [158, 98, 4],
                [62, 164, 5],
                [128, 108, 3],
                [92, 28, 4],
              ].map(([cx, cy, r]) => (
                <g key={`${cx}-${cy}`}>
                  <circle cx={cx} cy={cy} r={r} fill="#c3cadd" stroke="#8d99bf" opacity="0.75" />
                  <path
                    d={`M${cx! - r! * 0.8} ${cy! + r! * 0.7}A${r} ${r} 0 0 0 ${cx! + r!} ${cy}`}
                    stroke="#ffffff"
                    opacity="0.8"
                  />
                </g>
              ))}
            </g>
          </g>
          <circle className="orb__sun" cx="100" cy="100" r="99" fill="url(#sun-body)" />
        </g>
      </svg>
      <span className="orb__hint" aria-hidden>
        {action}
      </span>
    </button>
  )
}
