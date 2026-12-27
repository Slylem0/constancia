const counts: Record<string, number> = {}
function numbers(start: number, step: number, words: string) {
  words.split(' ').forEach((word, i) => {
    counts[word] = start + step * i
  })
}
numbers(
  1,
  1,
  'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen',
)
numbers(
  1,
  1,
  'un dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciseis diecisiete dieciocho diecinueve',
)
numbers(20, 10, 'twenty thirty forty fifty sixty seventy eighty ninety')
numbers(20, 10, 'veinte treinta cuarenta cincuenta sesenta setenta ochenta noventa')
numbers(
  100,
  100,
  'cien doscientos trescientos cuatrocientos quinientos seiscientos setecientos ochocientos novecientos',
)
numbers(
  21,
  1,
  'veintiuno veintidos veintitres veinticuatro veinticinco veintiseis veintisiete veintiocho veintinueve',
)
Object.assign(counts, { uno: 1, una: 1, veintiun: 21, ciento: 100 })
const units = new Set([
  'mil',
  'thousand',
  'million',
  'millon',
  'millones',
  'palo',
  'palos',
  'lucas',
  'luca',
  'k',
  'hundred',
])
const isNumber = (s: string) => Object.hasOwn(counts, s) || units.has(s) || /^\d/.test(s)
const conjunction = (s: string) => s === 'y' || s === 'and'

function small(words: string[]): number | undefined {
  if (!words.length) return
  if (words.length === 1 && /^\d/.test(words[0])) {
    if (!/^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,3}(?:\.\d{3})+)$/.test(words[0])) return
    return Number(words[0].replace(/[.,]/g, ''))
  }
  let base = 0
  if (words[1] === 'hundred' && counts[words[0]] <= 9) {
    base = counts[words[0]] * 100
    words = words.slice(words[2] === 'and' ? 3 : 2)
  } else if (counts[words[0]] >= 100) {
    if ((words[0] === 'cien' && words.length > 1) || (words[0] === 'ciento' && words.length === 1)) return
    base = counts[words[0]]
    words = words.slice(1)
  }
  if (!words.length) return base
  const n = counts[words[0]]
  if (!n || n >= 100) return
  if (words.length === 1) return base + n
  const rest = words.slice(words[1] === 'y' ? 2 : 1)
  if (n >= 30 && n % 10 === 0 && rest.length === 1 && counts[rest[0]] <= 9) return base + n + counts[rest[0]]
  if (n === 20 && words.length === 2 && counts[words[1]] <= 9) return base + n + counts[words[1]]
}

// Each scale can appear once, in descending order. The remainder must
// fit below the previous scale, so repeated amounts cannot be summed.
function cardinal(tokens: string[]) {
  let total = 0
  let previous = Infinity
  let start = 0
  for (let i = 0; i < tokens.length; i++) {
    const word = tokens[i]
    if (!units.has(word) || word === 'hundred') continue
    const scale = /^(million|millon|millones|palos?)$/.test(word) ? 1_000_000 : 1000
    if (scale >= previous) return
    const factor = word === 'mil' && i === start ? 1 : small(tokens.slice(start, i))
    if (!factor || factor >= 1000 || factor * scale >= previous) return
    total += factor * scale
    previous = scale
    start = i + 1
    if (start < tokens.length && /^(k|lucas?|palos?)$/.test(word)) return
  }
  if (start === tokens.length) return total
  if (total && tokens[start] === 'and') start++
  if (total && /^\d/.test(tokens[start])) return
  const tail = small(tokens.slice(start))
  if (tail && tail < previous) return total + tail
}

export function readAmount(masked: string, original: string, folded: string, currency: 'COP' | 'USD') {
  if (
    !/\b(?:me (?:pago|pagaron|dio|dieron|paso|pasaron|consigno|consignaron|entrego|entregaron|giro|giraron|envio|enviaron|transfirio|abono|llego|cancelo|cancelaron)|recibi|paid me|gave me|sent me|handed me|i was paid|i received|i got)\b|^\s*(?:got|received)\b/.test(
      masked,
    )
  )
    return
  if (
    /\b(?:if|si|should|wish|might|maybe|perhaps|would|could|probably|quizas|tal vez|factura|invoice|quote|presupuesto|estimate|cobro|descuento|discount|percent|por ciento|aun no|falta|gift|regalo|regalaron|paid me back|para comprar|to buy)\b/.test(
      masked,
    )
  )
    return
  if (
    /[$]\s*[-.,]|[%?¿€£/−+]|-(?![a-z])|\b(?:no|not|or|o|menos|mas|minus|plus|sorry|perdon|correction|corrijo|mejor dicho|mitad|half|medio|media|eur|euros?|ref|referencia|reference|phone|telefono|horas?|hours?|zero|cero)\b/.test(
      masked,
    )
  )
    return
  const text = masked.replace(
    /\b(?:one|two|three|four|five|six|seven|un|dos|tres|cuatro|cinco|seis|siete|\d+) (?:dias?|days?|jornadas?)\b/g,
    (s) => ' '.repeat(s.length),
  )
  const hits = [...text.matchAll(/\d+(?:[.,]\d+)*|[a-z]+/g)]
  const tokens = hits.map((h) => h[0])
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i] === 'a' && ['million', 'hundred'].includes(tokens[i + 1])) tokens[i] = 'one'
  }
  const start = tokens.findIndex(isNumber)
  if (start < 0) return
  let end = start
  while (
    end + 1 < tokens.length &&
    (isNumber(tokens[end + 1]) || (conjunction(tokens[end + 1]) && isNumber(tokens[end + 2])))
  )
    end++

  const first = hits[start].index
  const last = hits[end].index + hits[end][0].length
  const prefix = text.slice(0, first)
  if (/[.,]$|\b(?:el|on|the)\s*$/.test(prefix)) return
  const offset = prefix.match(/\$\s*$/)?.index ?? first
  if ((text.match(/\$/g)?.length ?? 0) > Number(offset !== first)) return
  if (currency === 'USD') {
    const words = tokens.slice(start, end + 1)
    const unit = tokens[end + 1]
    const cents = /^(cents?|centavos?)$/
    const dollar = /^(usd|dollars?|dolar(?:es)?)$/
    const decimal = words.length === 1 && /^(?:\d+|\d{1,3}(?:,\d{3})+)\.\d{1,2}$/.test(words[0])
    const decimalComma = words.length === 1 && /^\d+,\d{1,2}$/.test(words[0])
    if (!decimal && words.some(word => word.includes('.'))) return
    const value = decimal ? Number(words[0].replaceAll(',', ''))
      : decimalComma ? Number(words[0].replace(',', '.')) : cardinal(words)
    if (!value || value > 100_000) return
    let minor = Math.round(value * 100)
    if (cents.test(unit)) {
      if (decimal || decimalComma || value > 99 || offset !== first) return
      minor = value
      end++
    } else if (dollar.test(unit)) {
      end++
      const next = tokens[end + 1]
      const begin = end + (/^(and|y|con)$/.test(next) ? 2 : 1)
      if (isNumber(tokens[begin] ?? '')) {
        let stop = begin
        while (isNumber(tokens[stop] ?? '')) stop++
        const fraction = small(tokens.slice(begin, stop))
        if (decimal || decimalComma || !fraction || fraction > 99 || !cents.test(tokens[stop])) return
        minor += fraction
        end = stop
      }
    } else if (unit && !/^(in|en|por|by|from|de|via|for|on|cash|efectivo|bank|transfer|transferencia|con)$/.test(unit)) return
    const finish = hits[end].index + hits[end][0].length
    const phrase = text.slice(offset, finish)
    if (minor > 10_000_000 || phrase !== folded.slice(offset, finish) || /[,;.]\s|[;!]/.test(phrase)
      || tokens.slice(end + 1).some(word => isNumber(word) || cents.test(word) || dollar.test(word))) return
    return { value: minor / 100, source: original.slice(offset, finish) }
  }
  if (tokens.slice(end + 1).some(isNumber)) return
  const phrase = text.slice(offset, last)
  if (phrase !== folded.slice(offset, last) || /[,;.]\s|[;!]/.test(phrase)) return
  // A small bare count followed by an unknown unit may be a broken
  // scale word. Do not turn it into a much smaller peso amount.
  const after = tokens[end + 1]
  if (
    start === end &&
    tokens[start] === 'mil' &&
    !/\b(?:pagaron|pago|recibi|dio|dieron|cancelo|cancelaron)\s*$/.test(prefix)
  )
    return
  if (
    after &&
    (hits[end + 1].index === last ||
      (start === end &&
        !/^(pesos?|cop|in|en|por|by|from|de|a|via|for|on|cash|efectivo|nequi|daviplata|el|bank|transfer|transferencia|del|para|con|y|and)$/.test(
          after,
        )))
  )
    return
  const value = cardinal(tokens.slice(start, end + 1))
  // Nobody is paid 100 pesos: a bare "cien" usually means 100 thousand, so ask.
  if (value && value >= 1000 && value <= 20_000_000) return { value, source: original.slice(offset, last) }
}
