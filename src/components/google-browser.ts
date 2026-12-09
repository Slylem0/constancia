export function isEmbeddedBrowser(userAgent: string): boolean {
  if (/WhatsApp|FBAN|FBAV|Instagram|Messenger|TikTok|Snapchat|\bLine\/|; wv\b/i.test(userAgent)) return true

  const iosWebKit = /(?:iPhone|iPad|iPod|Macintosh).*AppleWebKit.*Mobile\//i.test(userAgent)
  return iosWebKit && !/Safari\/|CriOS\/|FxiOS\/|EdgiOS\//i.test(userAgent)
}
