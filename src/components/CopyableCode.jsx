import { useState } from 'react'

/** Shows an identifier with a copy button — kept visually quiet so it never
 *  competes with the name it sits under. */
export default function CopyableCode({ value }) {
  const [copied, setCopied] = useState(false)

  const copy = async (e) => {
    e.stopPropagation()
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1400)
    } catch {
      /* clipboard unavailable — the value is still visible to select manually */
    }
  }

  if (!value) return null

  return (
    <span className="code-chip">
      <span className="code-chip-value">{value}</span>
      <button
        type="button"
        className="code-chip-copy"
        onClick={copy}
        title={copied ? 'Copied' : 'Copy agent ID'}
        aria-label={copied ? 'Copied' : `Copy agent ID ${value}`}
      >
        {copied ? (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"
               strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m5 12.5 4.5 4.5L19 7.5" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
               strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="9" y="9" width="11" height="11" rx="2.2" />
            <path d="M5.5 15H5a1.5 1.5 0 0 1-1.5-1.5V5A1.5 1.5 0 0 1 5 3.5h8.5A1.5 1.5 0 0 1 15 5v.5" />
          </svg>
        )}
      </button>
    </span>
  )
}


