import type { Metadata } from 'next'
import { catalogs } from '../../i18n/catalogs'
import { SignInPage } from '../../components/sign-in/sign-in-page'
import './sign-in.css'

export const metadata: Metadata = { title: `${catalogs.en.signIn} · Constancia` }

export default function SignIn() {
  return <SignInPage config={{
    url: process.env.NEXT_PUBLIC_AMPLIFY_BACKEND_URL ?? process.env.AMPLIFY_BACKEND_URL ?? '',
    key: process.env.NEXT_PUBLIC_AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? '',
  }} />
}
