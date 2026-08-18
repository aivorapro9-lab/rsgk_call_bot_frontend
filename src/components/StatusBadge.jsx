const STATUS_STYLES = {
  completed: { label: 'Completed', cls: 'status-chip-completed' },
  voicemail: { label: 'Voicemail', cls: 'status-chip-voicemail' },
  in_progress: { label: 'In progress', cls: 'status-chip-progress' },
  failed: { label: 'Failed', cls: 'status-chip-failed' },
}

// Any status the backend doesn't explicitly style (e.g. "interrupted") still
// renders as plain capitalized text, so nothing is ever hidden.
export default function StatusBadge({ status }) {
  const style = STATUS_STYLES[status]
  if (!style) {
    return <span className="cell-capitalize">{status.replace(/_/g, ' ')}</span>
  }
  return (
    <span className={`status-chip ${style.cls}`}>
      <span className="status-chip-dot" />
      {style.label}
    </span>
  )
}
