import { useEffect, useState } from 'react'
import { CheckIcon, CopyIcon } from '@/components/ui/icons'
import type { Evidence } from '@/content/evidence'

const NUMBER = new Intl.NumberFormat('en-GB')

/** What it looks like, or what it really printed. Shown right below the links. */
export function Showcase({ evidence }: { evidence: Evidence }) {
  const { image, record, session, sessionNote, missing } = evidence
  return (
    <>
      {image && (
        <figure className="shot">
          <a href={image.src} target="_blank" rel="noreferrer" title="Open at full size">
            <img
              src={image.src}
              width={image.width}
              height={image.height}
              alt={image.alt}
              loading="lazy"
              decoding="async"
            />
          </a>
          <figcaption>{image.caption}</figcaption>
        </figure>
      )}
      {record && (
        <figure className="record">
          <div>
            <h4>Before</h4>
            <pre tabIndex={0}>{record.before.join('\n')}</pre>
          </div>
          <div>
            <h4>After</h4>
            <pre tabIndex={0}>
              {record.after.map((line, index) => (
                <span key={line}>
                  {index > 0 && '\n'}
                  {line.split(/(\[REDACTED\])/).map((part, i) => (part === '[REDACTED]' ? <mark key={i}>{part}</mark> : part))}
                </span>
              ))}
            </pre>
          </div>
          <figcaption>{record.note}</figcaption>
        </figure>
      )}
      {session && (
        <figure className="record">
          <pre tabIndex={0}>
            {session.map(({ typed, answer }) => (
              <span key={typed}>
                <b>$ {typed}</b>
                {'\n'}
                {answer && `${answer}\n`}
              </span>
            ))}
          </pre>
          <figcaption>{sessionNote}</figcaption>
        </figure>
      )}
      {missing && <p className="place-card__note">{missing}</p>}
    </>
  )
}

/** How to run it, what it works with, and what it measured. */
export function Practice({ evidence: { commands, sizes, integrations } }: { evidence: Evidence }) {
  return (
    <>
      {commands && (
        <section>
          <h4>Try it</h4>
          <ul className="commands">
            {commands.map(({ text, does }) => (
              <li key={text}>
                <span>{does}</span>
                <Command text={text} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {integrations && (
        <section>
          <h4>Works with</h4>
          <ul>
            {integrations.map(({ name, terms }) => (
              <li key={name}>
                <b>{name}</b> {terms}
              </li>
            ))}
          </ul>
        </section>
      )}
      {sizes && (
        <section>
          <h4>Measured</h4>
          <table className="sizes">
            <thead className="sr-only">
              <tr>
                <th>Sample</th>
                <th>Bytes before and after</th>
              </tr>
            </thead>
            <tbody>
              {sizes.rows.map(({ what, before, after }) => (
                <tr key={what}>
                  <th scope="row">{what}</th>
                  <td>
                    <span>
                      {before === after
                        ? `${NUMBER.format(before)} bytes, left as it is`
                        : `${NUMBER.format(before)} to ${NUMBER.format(after)} bytes`}
                    </span>
                    <i aria-hidden style={{ '--rest': after / before } as React.CSSProperties} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="place-card__note">{sizes.note}</p>
        </section>
      )}
    </>
  )
}

function Command({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 1800)
    return () => window.clearTimeout(timer)
  }, [copied])

  return (
    <div className="command">
      <code tabIndex={0}>{text}</code>
      <button
        type="button"
        aria-label={copied ? 'Copied' : `Copy: ${text}`}
        onClick={() => {
          // Without permission the text can still be selected by hand.
          navigator.clipboard?.writeText(text).then(
            () => setCopied(true),
            () => {},
          )
        }}
      >
        {copied ? <CheckIcon /> : <CopyIcon />}
        <span aria-hidden>{copied ? 'Copied' : 'Copy'}</span>
      </button>
      <span className="sr-only" role="status">
        {copied && 'Copied to the clipboard'}
      </span>
    </div>
  )
}
