import { PilotBackend } from '../../lib/api'
import { CoreEntry } from '../core-entry'

export default function Confirm() {
  return <PilotBackend value={{
    url: process.env.NEXT_PUBLIC_AMPLIFY_BACKEND_URL ?? process.env.AMPLIFY_BACKEND_URL ?? '',
    key: process.env.NEXT_PUBLIC_AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? '',
  }}>
    <CoreEntry entry="payment" />
  </PilotBackend>
}
