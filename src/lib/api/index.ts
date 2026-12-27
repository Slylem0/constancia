import { finishSignOut, markSignOut } from '../signing-out'
import { connectLetterClient } from './letter'
import type { createClient } from '@aws-amplifygen3/backend-client-js'
import type { Locale } from '../../i18n/catalogs'
import type { Certificate } from '../verifier/certificate'
import { canonicalize, fingerprint } from '../verifier/integrity'

export type BackendConfig = { url: string; key: string; operator?: string }
export type Profile = {
  user_id: string; name: string; locale: Locale; time_zone: string
  worker_deleted_notice?: boolean; witness_deleted_notice?: boolean
}
export type WitnessLink = {
  id: string
  worker_id: string
  witness_id: string | null
  display_name: string
  status: 'invited' | 'active' | 'inactive' | 'closed'
  created_at: string
  accepted_at: string | null
  worker?: { name: string } | null
}
export type Currency = 'COP' | 'PEN' | 'MXN' | 'CLP' | 'ARS' | 'USD'
export type Method = 'cash' | 'wallet' | 'transfer' | 'other'
export type PaymentValues = {
  amount_minor: number; currency: Currency; date: string; method: Method
  /** Spec 013: the last 4 characters of a `wallet` or `transfer` reference. Missing or null means none. */
  reference?: string | null
  origin?: 'manual' | 'ai_suggested'
}
export type Decision = 'confirm' | 'unrecognized'
export type Confirmation = { signer_id: string; role: 'worker' | 'witness'; decision: Decision; created_at: string }
export type Version = Omit<PaymentValues, 'date' | 'origin'> & {
  id: string
  version_number: number
  payment_date: string
  author_id: string
  created_at: string
  hash: string
  confirmation: Confirmation[]
}
export type Payment = {
  id: string
  link: WitnessLink
  payment_version: Version[]
}
export type Invitation = { worker_name: string; display_name: string; expires_at: string }
export type Validity = 7 | 30 | 90
/** `references`: spec 013's opt-in list of confirmed payments that have a reference ending. Off unless true. */
export type CertificateSelection = { from: string; to: string; links: string[]; validity: Validity; references?: boolean }
export type CertificateStatus = 'active' | 'expired' | 'revoked' | 'withdrawn'
export type CertificateRow = {
  id: string
  status: CertificateStatus
  short_code: string
  from_date: string
  to_date: string
  witnesses: Certificate['witnesses'] | null
  expires_at: string
  witness_withdrawal: boolean
}
export type IssuedCertificate = { id: string; token: string; expires_at: string; digest: string }

const linkColumns = 'id,worker_id,witness_id,display_name,status,created_at,accepted_at,worker:profile!link_worker_id_fkey(name)'
const paymentColumns = `id,link(${linkColumns}),payment_version(id,version_number:number,amount_minor,currency,payment_date:paid_on,method,reference,author_id,created_at,hash,confirmation(signer_id,role,decision,created_at))`
export const noticeVersion = '2026-12-07'

const errorMessages = {
  INVALID_OTP: 'invalidCode', OTP_EXPIRED: 'invalidCode', TOO_MANY_ATTEMPTS: 'invalidCode',
  self_witness: 'selfWitness', invalid_invitation: 'invalidInvite',
  demo_link_mismatch: 'demo.linkMismatch',
  invitation_daily_limit: 'inviteLimit', invitation_link_limit: 'inviteLinkLimit',
  invalid_witness_name: 'witnessHint', payment_daily_limit: 'paymentLimit',
  active_worker_link_required: 'inactiveLink', active_party_link_required: 'inactiveLink',
  active_witness_link_required: 'inactiveLink', payment_changed: 'stalePayment',
  decision_already_recorded: 'stalePayment',
  invalid_payment_date: 'invalidDate', invalid_amount: 'invalidAmount',
  invalid_currency: 'invalidPayment', invalid_method: 'invalidPayment',
  invalid_reference: 'invalidReference', reference_not_allowed: 'referenceNotAllowed',
  no_confirmed_payments: 'verifier.noConfirmed', certificate_daily_limit: 'verifier.dailyLimit',
  certificate_content_mismatch: 'certificate.changed', invalid_certificate_selection: 'certificate.invalidPeriod',
  certificate_not_active: 'certificate.notActive',
  invalid_timezone: 'invalidZone', adult_required: 'ageRequired', consent_required: 'consentRequired',
  link_not_found: 'inactiveLink', request_mismatch: 'out.mismatch',
  account_deleted: 'dataRights.locked',
  '42501': 'accessDenied',
} as const

function unwrap<T>(result: { data: T | null; error: { code?: string; message: string; status?: number } | null }): T {
  if (result.error) {
    const reason = [result.error.message, result.error.code].find(value =>
      value && Object.hasOwn(errorMessages, value),
    ) as keyof typeof errorMessages | undefined
    throw new Error(reason ? errorMessages[reason] : result.error.status === 0 ? 'offline' : 'requestFailed')
  }
  return result.data as T
}

function selectionArgs({ from, to, links, validity, references }: CertificateSelection) {
  return { from_date: from, to_date: to, link_ids: links, validity_days: validity, include_references: references === true }
}

export function createApi(client: ReturnType<typeof createClient>) {
  const settle = () => finishSignOut(async () => unwrap({ data: null, ...await client.auth.signOut() }))
  return {
    async session() {
      await settle()
      return unwrap(await client.auth.getSession())?.session?.user ?? null
    },
    async sendCode(email: string) {
      await settle()
      unwrap(await client.auth.emailOtp.sendVerificationOtp({ email }))
    },
    async signIn(email: string, code: string) {
      await settle()
      const result = unwrap(await client.auth.signIn.emailOtp({ email, otp: code }))
      if (!result.session) throw new Error('invalidCode')
    },
    async signInMethods() {
      const { data } = await client.auth.getMethods()
      return {
        magicLink: data?.magicLink === true,
        google: data?.social?.some(provider => provider.id === 'google') === true,
      }
    },
    async signInWithGoogle(callbackURL: string) {
      await settle()
      const result = unwrap(await client.auth.signIn.social({ provider: 'google', callbackURL }))
      if (!result?.url) throw new Error('requestFailed')
      return result.url
    },
    async sendMagicLink(email: string, callbackURL: string) {
      await settle()
      unwrap(await client.auth.signIn.magicLink({ email, callbackURL }))
    },
    async signOut() {
      markSignOut()
      await settle()
    },
    /** Ends a sign-out that began without signal. Does nothing when there is none. */
    async finishSignOut() {
      await settle()
    },
    async sendDeletionCode() {
      const session = unwrap(await client.auth.getSession())?.session
      if (!session?.user.email) throw new Error('dataRights.failed')
      unwrap(await client.auth.emailOtp.sendVerificationOtp({ email: session.user.email }))
    },
    async deleteAccount(code: string) {
      const session = unwrap(await client.auth.getSession())?.session
      if (!session) throw new Error('dataRights.failed')
      const response = await fetch('/api/account/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ code }),
      })
      const result = await response.json()
      if (!response.ok) {
        switch (result.error) {
          case 'invalid_code': throw new Error('invalidCode')
          case 'account_deleted': throw new Error('dataRights.locked')
          case 'otp_attempt_limit': throw new Error('dataRights.otpAttemptLimit')
          default: throw new Error('dataRights.failed')
        }
      }
      await client.auth.signOut().catch(() => undefined)
      return result as { deletion_id: string; deleted_at: string }
    },
    async accountNotices(kind: 'worker_deleted' | 'witness_deleted') {
      return unwrap(await client.rpc('consume_account_notices', { notice_kind: kind })) as {
        worker_deleted: boolean; witness_deleted: boolean
      }
    },
    async exportData() {
      const data = unwrap(await client.rpc('export_my_data'))
      if (data == null) throw new Error('requestFailed')
      return data
    },
    async profile(): Promise<Profile | null> {
      const rows = unwrap(await client.rpc('my_profile')) as Profile[]
      return rows[0] ?? null
    },
    async createProfile(name: string, locale: Locale, time_zone: string) {
      unwrap(await client.rpc('create_profile', {
        name, locale, time_zone, notice_version: noticeVersion, data_consent: true, is_adult: true,
      }))
    },
    async preferences(profile: Profile) {
      unwrap(await client.rpc('update_profile', {
        name: profile.name, locale: profile.locale, time_zone: profile.time_zone,
      }))
    },
    async links(): Promise<WitnessLink[]> {
      return unwrap(await client.from('link').select(linkColumns)
        .order('created_at', { ascending: false }).overrideTypes<WitnessLink[], { merge: false }>())
    },
    async invite(display_name: string): Promise<string> {
      return unwrap(await client.rpc('invite_witness', { display_name }))
    },
    async invitation(token: string): Promise<Invitation> {
      const rows = unwrap(await client.rpc('preview_invitation', { token })) as Invitation[]
      if (!rows[0]) throw new Error('invalidInvite')
      return rows[0]
    },
    async accept(token: string) {
      unwrap(await client.rpc('accept_invitation', { token, notice_version: noticeVersion }))
    },
    async leave(link_id: string) {
      unwrap(await client.rpc('leave_link', { link_id }))
    },
    async payments(worker: string): Promise<Payment[]> {
      return unwrap(await client.from('payment').select(paymentColumns)
        .eq('link.worker_id', worker).not('link', 'is', null)
        .order('number', { referencedTable: 'payment_version', ascending: false })
        .limit(1, { referencedTable: 'payment_version' })
        .overrideTypes<Payment[], { merge: false }>())
    },
    async payment(id: string): Promise<Payment | null> {
      return unwrap(await client.from('payment').select(paymentColumns).eq('id', id)
        .order('number', { referencedTable: 'payment_version', ascending: false })
        .maybeSingle().overrideTypes<Payment | null, { merge: false }>())
    },
    // Both write RPCs always get a `reference` key: a correction stores exactly what it receives (spec 013).
    async record(link_id: string, { date, origin = 'manual', amount_minor, currency, method, reference }: PaymentValues, request_id: string = crypto.randomUUID()): Promise<string> {
      const result = await client.rpc('record_payment', {
        request_id, link_id, amount_minor, currency, method, paid_on: date, origin, reference: reference ?? null,
      })
      if (result.status === 401) throw new Error('out.session')
      return unwrap(result)
    },
    async correct(payment_id: string, current_hash: string, { date, amount_minor, currency, method, reference }: PaymentValues) {
      unwrap(await client.rpc('correct_payment', {
        payment_id, current_hash, amount_minor, currency, method, paid_on: date, reference: reference ?? null,
      }))
    },
    async respond(version_id: string, seen_hash: string, decision: Decision) {
      unwrap(await client.rpc('respond_to_version', { version_id, seen_hash, decision }))
    },
    async prepareCertificate(selection: CertificateSelection): Promise<Certificate> {
      return unwrap(await client.rpc('prepare_certificate', selectionArgs(selection))) as Certificate
    },
    async issueCertificate(selection: CertificateSelection, snapshot: Certificate): Promise<IssuedCertificate> {
      const content = canonicalize(snapshot)
      const digest = await fingerprint(content)
      const issued = unwrap(await client.rpc('issue_certificate', { ...selectionArgs(selection), content, digest })) as
        Omit<IssuedCertificate, 'digest'>
      return { ...issued, digest }
    },
    async certificates(): Promise<CertificateRow[]> {
      return unwrap(await client.rpc('list_certificates')) as CertificateRow[]
    },
    async revokeCertificate(id: string): Promise<string> {
      return unwrap(await client.rpc('revoke_certificate', { id })) as string
    },
  }
}

export type Api = ReturnType<typeof createApi>

export function connect(config: BackendConfig, locale: Locale): Api {
  if (!config.url || !config.key) throw new Error('backendUnavailable')
  return createApi(connectLetterClient(config, locale))
}

export { PilotBackend, recordConfirmationOpened } from './pilot'
export { requestScreenshot, screenshotEnabled } from './screenshot'
