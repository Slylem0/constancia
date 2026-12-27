import type { Payment } from '../../lib/api'
import { letterClient } from '../../lib/api/letter'

// Spec 017, "Data": the payer's list is a plain read. Row level security already lets both parties of a link
// select its payments, so there is no migration. On approval this moves next to `payments()` in `lib/api`.
const columns = 'id,'
  + 'link(id,worker_id,witness_id,display_name,status,created_at,accepted_at,worker:profile!link_worker_id_fkey(name)),'
  + 'payment_version(id,version_number:number,amount_minor,currency,payment_date:paid_on,method,reference,author_id,created_at,hash,'
  + 'confirmation(signer_id,role,decision,created_at))'

export async function payerPayments(user: string): Promise<Payment[]> {
  const { data, error } = await letterClient().from('payment').select(columns)
    .eq('link.witness_id', user).not('link', 'is', null)
    .order('number', { referencedTable: 'payment_version', ascending: false })
    .limit(1, { referencedTable: 'payment_version' })
    .overrideTypes<Payment[], { merge: false }>()
  if (error) throw new Error('requestFailed')
  return ((data ?? []) as Payment[]).filter(payment => payment.link?.witness_id === user)
}
