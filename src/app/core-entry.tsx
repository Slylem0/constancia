import { CoreApp } from '../components/core-app'

export function CoreEntry({ entry }: { entry: 'home' | 'invite' | 'payment' | 'privacy' | 'rights' }) {
  return <CoreApp entry={entry} config={{
    url: process.env.NEXT_PUBLIC_AMPLIFY_BACKEND_URL ?? process.env.AMPLIFY_BACKEND_URL ?? '',
    key: process.env.NEXT_PUBLIC_AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? '',
    operator: process.env.CONSTANCIA_OPERATOR_NAME,
  }} />
}
