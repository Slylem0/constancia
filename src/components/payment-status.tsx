import type { Messages } from './core-controls'

export type StampStatus = 'confirmed' | 'declared' | 'disputed'

/** The status stamp of a payment: icon and word, in the state's color. It holds no data of its own. */
export function StatusStamp({ status, t, short = false }: { status: StampStatus; t: Messages; short?: boolean }) {
  return <span className={`receipt-status ${status}`}>
    <span className="status-icon" aria-hidden="true" /><span>{short && status === 'confirmed' ? t['stamp.confirmed'] : t[status]}</span>
  </span>
}
