import { expect, test } from 'vitest'
import { readPayment } from '../../src/lib/say/read'

const now = new Date('2026-12-26T04:59Z')
const payer = { id: '1', name: 'Doña Luz' }
const read = (s: string) => readPayment(s, [payer], now)

test('AC-1 exact evidence and structured values', () => {
  expect(read('Doña Luz me pagó cien mil en efectivo hoy')).toEqual({
    payer: { value: '1', source: 'Doña Luz' },
    amount: { value: 100000, source: 'cien mil' },
    method: { value: 'cash', source: 'efectivo' },
    date: { value: '2026-12-25', source: 'hoy' },
  })
  expect(read('I received a hundred thousand by Nequi').amount?.value).toBe(100000)
})
test('AC-2 abstain on conflicts, unsafe numbers and unknown names', () => {
  for (const s of [
    '100 mil o $100.000',
    '20k no 50k',
    'one hundred and fifty thousand',
    'call 1234567',
    '5/12/2026',
    '100k USD',
    'dos millones y medio',
    '100k and 20',
    '-50k',
    '100k to 200k',
    '100k mañana 5',
  ])
    expect(read(s).amount, s).toBeUndefined()
  expect(readPayment('Doña Luz', [payer, payer], now).payer).toBeUndefined()
  expect(read('Luz cash or transfer today yesterday')).toEqual({
    payer: { value: '1', source: 'Luz' },
  })
})
test('AC-3 Bogotá midnight, weekday and calendar bounds', () => {
  expect(read('el martes').date?.value).toBe('2026-12-22')
  expect(read('December 5, 2025').date?.value).toBe('2025-12-05')
  expect(read('5 de diciembre').amount).toBeUndefined()
  for (const s of ['mañana', 'next Tuesday', '26 de diciembre', 'February 29, 2026'])
    expect(read(s).date).toBeUndefined()
})
test('AC-2 do not misread scales, dates or identifiers as pesos', () => {
  for (const s of [
    '2 million',
    '2 palos',
    'ciento veinte mil',
    'cincuent mil',
    '100 mil y cuarenta mil',
    '100 pesos y cien mil',
    'el 15',
    'on the 12',
    '5 de dic',
    '100 pesos 30k',
    '500k o mil',
    '100k or a million',
    'ref 789',
    '100 mil dólares',
    '100k for 2 days',
    '5000.50',
    'no me pagó 50000',
    '- 5000',
  ])
    expect(read(s).amount, s).toBeUndefined()
})
test('AC-2 unsupported units and decimals never become smaller amounts', () => {
  for (const s of [
    '.5k',
    '1.5 mil',
    '100k minus 10',
    '20k más cincuenta',
    '100k dollars',
    'no me pagó cien mil',
    '100k and five',
    '100k y mil',
    '200k and $10',
    '100k o veinte',
    '100k menos la mitad',
    '100k?',
    '2 mil millones',
  ])
    expect(read(s).amount, s).toBeUndefined()
})

test('AC-3 separate calendar phrases from amounts and reject weekday qualifiers', () => {
  expect(read('Ana me pagó 70000 el 5 de diciembre').amount?.value).toBe(70000)
  expect(read('Ana paid me 100000 on December 5').amount?.value).toBe(100000)
  expect(read('el martes que viene').date).toBeUndefined()
  expect(read('the day before yesterday').date).toBeUndefined()
  expect(read('antes de ayer').date).toBeUndefined()
})

test('AC-7 receipt evidence and direction', () => {
  for (const s of [
    'a hundred thousand by Nequi',
    '90.000 por el aseo',
    'Ana paid 100k',
    '100k cash',
    'I might get 50k',
    'Ana me dijo que me pagaría 100 mil',
  ])
    expect(read(s).amount, s).toBeUndefined()
  for (const s of [
    'Ana me debe cien mil',
    'Ana me quedó debiendo 50 mil',
    'Ana me va a pagar 100 mil el viernes',
    'Ana me ofreció 200 mil',
    'Ana me prestó 100 mil',
    'le pagué 50 mil a Ana',
    'Ana owes me 100 thousand',
    'Ana will pay me 100k',
    'I paid Ana 50k',
    'Ana never paid me 85k',
    'Luz me dio un préstamo de 80 mil',
  ]) {
    const r = read(s)
    expect(r.reason, s).toBeTruthy()
    expect([r.amount, r.payer, r.date, r.method]).toEqual(Array(4).fill(undefined))
  }
})
test('AC-8 compound scales, dates and short names', () => {
  for (const [words, n] of Object.entries({
    'ochenta y cinco mil': 85000,
    'ciento veinte mil': 120000,
    'un millón doscientos mil': 1200000,
    'eighty five thousand': 85000,
    'one hundred and fifty thousand': 150000,
    'diecinueve millones novecientos noventa y nueve mil novecientos noventa y nueve': 19999999,
    'twenty million': 20000000,
    '90.000 por el aseo': 90000,
    'dos días, 160 mil': 160000,
  })) {
    expect(read('Me pagaron ' + words).amount?.value, words).toBe(n)
  }
  for (const s of [
    '100 mil y 20 mil',
    'one hundred thousand and fifty thousand',
    '100k, sorry 90k',
    '20 millones uno',
    '40 mil, perdón',
    '80k o cien mil',
    '-5000',
    '1.50',
    '80 mil y veinte',
    '100 dólares',
    'cien mli',
  ])
    expect(read('Me pagaron ' + s).amount, s).toBeUndefined()
  for (const s of ['antier', 'hace dos días']) expect(read(s).date?.value).toBe('2026-12-23')
  expect(read('anoche').date?.value).toBe('2026-12-24')
  expect(
    readPayment('Luz me pagó 50 mil', [payer, { id: '2', name: 'Luz María' }], now).payer,
  ).toBeUndefined()
})

test('AC-7 third-party receipts and uncertain language are unsafe', () => {
  for (const s of [
    'Ana got 80k',
    'Luz received 30 thousand',
    'If Ana paid me 50k',
    'Ana might have paid me 150k',
    'Si me dio 40 mil',
    'Ana no me ha pagado 40 mil',
    'Ana me debe 100k y me dio 20k',
    'They paid me a loan of 50k',
    'I received a quote for $300',
    'Me llegó una factura de 80 mil',
  ])
    expect(read(s).amount, s).toBeUndefined()
})
test('AC-8 skip incomplete scales and unsupported units', () => {
  for (const s of [
    '100 mll',
    '100k 20',
    'dos mil, cien mil',
    '100.000 y 50.000',
    '100 mil 50 mil',
    '100abc',
    '80%',
    'ciento',
    'dos millones, cincuenta',
    '90 mil, no, 80',
    'one million, two million',
    'cincuent mil',
    '100 mil y 20 de transporte',
  ])
    expect(read('Me pagaron ' + s).amount, s).toBeUndefined()
})

test('AC-7 deny receipt for missing or conditional payments', () => {
  for (const s of [
    'Ana has not paid me 50k',
    'Ana hasn’t paid me 100k',
    'Ana me pagó con un préstamo de 100 mil',
    'Ana todavía no me ha pagado 20k',
    'Ana would have paid me 100k',
    'Ana should have paid me 80k',
    'I wish Ana paid me 100k',
    'Aún no recibí 100 mil',
    'Ana me dijo que me iba a pagar 40 mil',
  ])
    expect(read(s).amount, s).toBeUndefined()
})
test('AC-8 never merge two clauses across a masked date', () => {
  expect(read('me pagó cien hoy mil').amount).toBeUndefined()
  expect(read('me pagó 100 mil 200').amount).toBeUndefined()
  expect(read('me pagó 120 mil,300').amount).toBeUndefined()
})

test('AC-8 ask instead of reading a bare colloquial hundred as 100 pesos', () => {
  for (const s of ['Doña Luz me pagó cien', 'Doña Luz me pagó 100', 'Luz paid me eighty'])
    expect(read(s).amount, s).toBeUndefined()
})
test('AC-7 gifts, repayments and errand money are not proposed as pay', () => {
  for (const s of [
    'Luz gave me 50k as a gift',
    'Luz paid me back 50k',
    'Luz me dio 50 mil de regalo',
    'Luz me dio 30 mil para comprar jabón',
  ])
    expect(read(s).amount, s).toBeUndefined()
})
test('AC-7 the Colombian verb cancelar with a recipient means paid', () => {
  expect(read('Luz me canceló noventa mil en efectivo').amount?.value).toBe(90000)
})
test('AC-3 a work day is not proposed as the payment day', () => {
  for (const s of [
    'Luz me pagó 80 mil del aseo de ayer',
    'Luz paid me 95,000 for Monday',
    'Luz me pagó 90 mil por el aseo del martes',
  ])
    expect(read(s).date, s).toBeUndefined()
  expect(read('Luz me pagó 90 mil el martes').date?.value).toBe('2026-12-22')
})

test.each(['Margaret Collins', 'Anna Reed', 'Karen Hughes', 'Laura Restrepo', 'Ana Gómez', 'Patricia Núñez', 'Mrs. Patricia'])(
  'recognises %s by first name and full name', name => {
    const first = name.replace(/^Mrs\. /, '').split(' ')[0]
    for (const source of [first, name]) {
      expect(readPayment(source + ' paid me 100k', [{ id: '1', name }], now).payer).toEqual({ value: '1', source })
    }
  },
)
