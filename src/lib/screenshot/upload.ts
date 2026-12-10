import sharp from 'sharp'
import { maxUploadBytes } from './limits'

const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const jpeg = Buffer.from([0xff, 0xd8, 0xff])
const maxBedrockBytes = 3_750_000

export function uploadLength(request: Request) {
  const value = request.headers.get('content-length')
  return value && /^\d+$/.test(value) ? Number(value) : 0
}

export async function readUpload(request: Request, signal = request.signal) {
  const size = uploadLength(request)
  if (!request.body || size < jpeg.length || size > maxUploadBytes) return null
  const mime = request.headers.get('content-type')
  const signature = mime === 'image/png' ? png : mime === 'image/jpeg' ? jpeg : null
  if (!signature || size < signature.length) return null

  const reader = request.body.getReader()
  const cancel = () => { void reader.cancel().catch(() => undefined) }
  signal.addEventListener('abort', cancel, { once: true })
  try {
    const image = Buffer.alloc(size)
    let offset = 0
    for (;;) {
      signal.throwIfAborted()
      const { done, value } = await reader.read()
      if (done) break
      if (offset + value.byteLength > size) return null
      image.set(value, offset)
      offset += value.byteLength
      if (offset >= signature.length && !image.subarray(0, signature.length).equals(signature)) return null
    }
    return offset === size ? image : null
  } finally {
    cancel()
    reader.releaseLock()
    signal.removeEventListener('abort', cancel)
  }
}

export type ModelImage = { format: 'jpeg' | 'png'; bytes: Buffer }

export async function prepareImage(image: Buffer): Promise<ModelImage | null> {
  try {
    // Bound the decoded pixel count and remove embedded metadata during re-encoding.
    const bytes = await sharp(image, { limitInputPixels: 64_000_000, failOn: 'warning' })
      .autoOrient().resize(2000, 2000, { fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' }).jpeg({ quality: 90 }).toBuffer()
    return bytes.length <= maxBedrockBytes ? { format: 'jpeg', bytes } : null
  } catch {
    return null
  }
}
