import { useEffect, useRef } from 'react'
import type { CloudMessage, CloudRequest } from './clouds.worker'

const BANKS = [
  { className: 'cloud-bank cloud-bank--high', seed: 11, cover: 0.58 },
  { className: 'cloud-bank cloud-bank--low', seed: 47, cover: 0.62 },
]

export function Clouds() {
  const container = useRef<HTMLDivElement>(null)

  // Computing the textures takes a few hundred milliseconds, so a worker does it.
  useEffect(() => {
    const urls: string[] = []
    const worker = new Worker(new URL('./clouds.worker.ts', import.meta.url), { type: 'module' })
    worker.addEventListener('message', ({ data }: MessageEvent<CloudMessage>) => {
      const bank = container.current?.children[data.index] as HTMLElement | undefined
      if (!bank) return
      const url = URL.createObjectURL(data.blob)
      urls.push(url)
      bank.style.backgroundImage = `url(${url})`
      bank.dataset.ready = ''
      if (urls.length === BANKS.length) worker.terminate()
    })
    BANKS.forEach(({ seed, cover }, index) => {
      const request: CloudRequest = { index, seed, cover }
      worker.postMessage(request)
    })
    return () => {
      worker.terminate()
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
