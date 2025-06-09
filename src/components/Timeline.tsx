import type { ReactNode } from 'react'
import { formatDateTime } from '../utils/format'

export interface TimelineEntry {
  key: string
  title: ReactNode
  detail?: ReactNode
  at: string
}

export function Timeline({ entries }: { entries: TimelineEntry[] }) {
  return (
    <ol className="timeline">
      {entries.map((entry) => (
        <li key={entry.key} className="timeline-item">
          <div className="timeline-title">{entry.title}</div>
          {entry.detail && <div className="timeline-detail">{entry.detail}</div>}
          <time className="timeline-time" dateTime={entry.at}>
            {formatDateTime(entry.at)}
          </time>
        </li>
      ))}
    </ol>
  )
}
