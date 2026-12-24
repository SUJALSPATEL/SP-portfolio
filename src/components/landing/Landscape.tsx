import day from '@/assets/scenery/about-day.webp'
import night from '@/assets/scenery/about-night.webp'

/**
 * Downtown Los Angeles from Baldwin Hills: the same streets the map shows from
 * above. Both images are rendered from one viewpoint, so they cross-fade.
 */
export function Landscape() {
  return (
    <div className="landscape daylight" aria-hidden>
      <img className="landscape__night" src={night} width="2560" height="820" alt="" decoding="async" />
      <img className="landscape__day" src={day} width="2560" height="820" alt="" decoding="async" />
    </div>
  )
}
