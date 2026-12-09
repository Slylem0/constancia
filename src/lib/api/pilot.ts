'use client'

import { createClient } from '@aws-amplifygen3/backend-client-js'
import { createContext } from 'react'
import type { BackendConfig } from './index'

export const PilotBackend = createContext<BackendConfig | null>(null)

export async function recordConfirmationOpened({ url, key }: BackendConfig, version_id: string): Promise<void> {
  try {
    const client = createClient(url, key, { auth: { crossTabSync: false } })
    await client.rpc('confirmacion_abierta', { version_id })
  } catch {
    // Measurement is best effort. The SDK also returns RPC errors as values.
  }
}
