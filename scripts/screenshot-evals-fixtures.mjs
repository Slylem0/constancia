import { writeFile } from 'node:fs/promises'
import sharp from 'sharp'

const scenarios = [
  ['nequi-01.png', 'Nequi', '5 de diciembre de 2025', '2025-12-05', 110000, '#461f4d', 'wallet'],
  ['nequi-02.jpg', 'Nequi', '09/06/2026', '2026-06-09', 25500, '#461f4d', 'wallet'],
  ['nequi-03.png', 'Nequi', '31/01/2025', '2025-01-31', 1275000, '#461f4d', 'wallet'],
  ['nequi-04.jpg', 'Nequi', '12 de febrero de 2026', '2026-02-12', 9000, '#461f4d', 'wallet'],
  ['daviplata-01.png', 'DaviPlata', '20/03/2025', '2025-03-20', 108500, '#a32439', 'wallet'],
  ['daviplata-02.jpg', 'DaviPlata', '15 de julio de 2025', '2025-07-15', 59000, '#a32439', 'wallet'],
  ['daviplata-03.png', 'DaviPlata', '28/11/2025', '2025-11-28', 64000, '#a32439', 'wallet'],
  ['bancolombia-01.jpg', 'Bancolombia', '03/08/2026', '2026-08-03', 339000, '#594910', 'transfer'],
  ['bancolombia-02.png', 'Bancolombia', '18 de septiembre de 2025', '2025-09-18', 518000, '#594910', 'transfer'],
  ['bancolombia-03.jpg', 'Bancolombia', '25/10/2025', '2025-10-25', 71000, '#594910', 'transfer'],
]
const dir = new URL('../tests/evals/screenshots/', import.meta.url)
const formatAmount = new Intl.NumberFormat('es-CO')
const expected = []

for (const [index, [file, provider, shownDate, date, pesos, color, method]] of scenarios.entries()) {
  const phone = `000 000 00${String(index).padStart(2, '0')}`
  const account = `000${index}`
  const title = method === 'wallet' ? 'Pago recibido' : 'Transferencia recibida'
  const amount = formatAmount.format(pesos)
  const bank = method === 'transfer'
  const textColor = bank ? color : 'white'
  const titleY = bank ? 285 : 238
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="560" height="930">
    <rect width="560" height="930" fill="#f9f8f5"/>
    <rect width="560" height="${bank ? 155 : 345}" fill="${bank ? '#f5dd71' : color}"/>
    <g font-family="DejaVu Sans, sans-serif">
      <text x="40" y="49" font-size="20" fill="${textColor}">9:41</text>
      <text x="40" y="112" font-size="38" font-weight="bold" fill="${textColor}">${provider}</text>
      <text x="40" y="${titleY}" font-size="32" fill="${textColor}">${title}</text>
      <rect x="32" y="325" width="496" height="425" rx="18" fill="white"/>
      <g fill="${color}">
        <text x="60" y="389" font-size="24">Valor del pago</text>
        <text x="60" y="460" font-size="54" font-weight="bold">$ ${amount}</text>
        <text x="60" y="508" font-size="22">COP</text>
      </g>
      <path d="M60 542 H500" stroke="#dedbd5"/>
      <g fill="#28232a" font-size="24">
        <text x="60" y="590">Fecha: ${shownDate}</text>
        <text x="60" y="632">De: Persona Ficticia ${index + 1}</text>
        <text x="60" y="674">Celular: ${phone}</text>
        <text x="60" y="716">Cuenta: •••• ${account}</text>
      </g>
      <text x="40" y="850" font-size="20" fill="#665e63">Datos ficticios para pruebas</text>
    </g>
  </svg>`
  const image = sharp(Buffer.from(svg))
  const bytes = await (file.endsWith('.png') ? image.png() : image.jpeg({ quality: 91 })).toBuffer()
  await writeFile(new URL(file, dir), bytes)
  expected.push({ file, provider, displayed_amount: `$ ${amount}`, amount_minor: pesos * 100, currency: 'COP', date, method })
}
await writeFile(new URL('expected.json', dir), JSON.stringify(expected, null, 2) + '\n')
