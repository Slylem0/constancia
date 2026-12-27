import { Share } from '../../components/ask/share'

export default function Page() {
  return <Share config={{
    url: process.env.NEXT_PUBLIC_AMPLIFY_BACKEND_URL ?? process.env.AMPLIFY_BACKEND_URL ?? '',
    key: process.env.NEXT_PUBLIC_AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? '',
  }}/>
}
