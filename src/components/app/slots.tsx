import type { WitnessLink, PaymentValues } from '../../lib/api'
import { Button, type Messages } from '../core-controls'

// Spec 017, "Slots": the two places other features plug into. Each keeps its props; only the body changes.

/** Above the record form: writing or saying a payment in one sentence. It can fill the form, never save it. */
export type EntryDraft = Partial<PaymentValues> & { link?: string }
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- The props are the contract for the feature that fills this slot.
export function EntrySlot(_: { t: Messages; clients: WitnessLink[]; fill: (draft: EntryDraft) => void }) {
  return null
}

/** Under the month: offers the certificate once there is something confirmed to put in it. */
export function CertificateSlot({ t, issue }: { t: Messages; issue: () => void }) {
  return <section className="certificate-slot">
    <p>{t['app.certificateReady']}</p>
    <Button secondary onClick={issue}>{t['certificate.issueNew']}</Button>
  </section>
}
