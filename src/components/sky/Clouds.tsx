import { useEffect, useRef } from 'react'
import { createCloudTexture } from './cloudTexture'

const BANKS = [
  { className: 'cloud-bank cloud-bank--high', seed: 11, cover: 0.46 },
  { className: 'cloud-bank cloud-bank--low', seed: 47, cover: 0.52 },
]

export function Clouds() {
  const container = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let cancelled = false
    const urls: string[] = []
    BANKS.forEach(async ({ seed, cover }, index) => {
      const url = await createCloudTexture(seed, cover)
      if (!url) return
      if (cancelled) return URL.revokeObjectURL(url)
      urls.push(url)
      const bank = container.current?.children[index] as HTMLElement | undefined
      if (bank) {
        bank.style.backgroundImage = `url(${url})`
        bank.dataset.ready = ''
      }
    })
    return () => {
      cancelled = true
      urls.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [])

  return (
    <div ref={container} className="clouds">
      {BANKS.map((bank) => (
        <div key={bank.seed} className={bank.className} />
      ))}
    </div>
  )
}
