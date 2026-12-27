import { chromium } from 'playwright'
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
const rows = fs
  .readFileSync('script.md', 'utf8')
  .split('\n')
  .filter((l) => /^\| \d/.test(l))
  .map((l) => {
    const [, time, name, line] = l.split('|').map((x) => x.trim())
    return { s: +time.slice(0, 2) * 60 + +time.slice(3), name, line }
  })
const end = 165
const demo = 'Public demo'
const sample = 'Public sample · Fictional data'
const scenes = [
  ['story', 3, '', ''],
  ['hero', 3.6, '', ''],
  ['tour', 2.3, 'Record a payment', demo],
  ['tour', 17.3, 'Correct the amount', demo],
  ['tour', 33.3, 'Waiting for Emily Carter', demo],
  ['tour', 41.3, 'Counted once', demo],
  ['tour', 50.3, 'Payment history', demo],
  ['paper', 2.1, 'June to November', sample],
  ['paper', 18.1, 'Check the paper', sample],
  ['letter3', 2.8, 'Reference letter', demo],
  [null, 0, 'Amplify Gen 3', 'Architecture'],
  [null, 0, 'What agreement means', 'Constancia'],
  [null, 0, 'Constancia', ''],
]
const names = [...new Set(rows.map((r) => r.name))]
const b = await chromium.launch()
const page = await b.newPage({ viewport: { width: 1920, height: 1080 } })
const font = (f) =>
  'data:font/woff2;base64,' +
  fs.readFileSync('../../public/' + f + '-latin.woff2').toString('base64')
const css = `@font-face{font-family:A;src:url(${font('atkinson-hyperlegible-next')})}
@font-face{font-family:Z;src:url(${font('zilla-slab-600')})}
body{margin:0;color:#1b2140;font:32px A;background:#eeeff9}
aside{position:absolute;top:255px;left:110px;width:448px}
strong{font-size:30px;color:#3634a8}
h1{font:68px/1.06 Z;margin:30px 0}
article{position:absolute;left:630px;top:168px;width:1180px}
section{margin:20px 0;padding:28px 44px;background:white;border-left:9px solid #3634a8}
b{display:block;font:48px Z}
footer{position:absolute;bottom:0;width:100%;height:136px;background:#1b2140;color:white;font:40px A;display:grid;place-items:center}
span{max-width:1650px;text-align:center}`
const notes = [
  '',
  '',
  'Emily Carter · December 5',
  'Margaret Collins · Version 2',
  'December · USD 0',
  'December · USD 90',
  'December 5 → June 15',
  '20 confirmed payments',
  '16 characters',
  'Standard text',
  '',
  '',
  '',
]
const cards = [
  [
    'Deploy|Amplify Gen 3 → Next.js + Postgres migrations',
    'Read|Account → Data API → Row-level security',
    'Write|Account → Database function → Postgres',
  ],
  [
    'Confirmed|Two people agreed on the same payment details.',
    'Unverified|Identity, transfer of money and truth of the claim.',
    'Next step|A pilot with caregivers and landlords.',
  ],
]
fs.mkdirSync('out/stills-v3', { recursive: true })
const run = (...args) =>
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...args], {
    stdio: 'inherit',
  })
const files = []
for (const [i, [src, offset, title, label]] of scenes.entries()) {
  const group = rows.filter((r) => r.name === names[i]),
    start = group[0].s
  const duration = (rows[rows.indexOf(group.at(-1)) + 1]?.s ?? end) - start
  const file = 'v3-part' + i + '.mp4'
  files.push('file ' + file)
  if (process.argv.length > 2 && !process.argv.slice(2).includes(String(i)))
    continue
  const args = [],
    filters = []
  const [w, h] = i < 2 ? [1684, 944] : [610, 928]
  const x = i < 2 ? 118 : 960
  for (const [j, r] of group.entries()) {
    const close = i === 12
    const caption = r.line.startsWith('*') ? '' : r.line
    const side = close
      ? '<center style="padding-top:287px"><h1 style="font-size:122px">Constancia</h1><strong style="font-size:62px">constancia.amplify.app</strong></center>'
      : `<aside><strong>${label}</strong><h1>${title}</h1>${notes[i]}${label === demo ? '<p>Fictional data · Local simulation</p>' : ''}</aside>`
    await page.setContent(`<style>${css}</style>${side}
    <article>${(cards[i - 10] || []).map((c, k) => '<section style="border-color:' + (k === j ? '#3634a8' : '#cccde0') + '"><b>' + c.replace('|', '</b>') + '</section>').join('')}</article>
    <footer><span>${caption}</span></footer>`)
    await page.evaluate(() => document.fonts.ready)
    const png = 'out/frame' + i + '-' + j + '.png'
    await page.screenshot({ path: png })
    args.push('-i', png)
    if (j)
      filters.push(
        `[bg${j - 1}][${j}:v]overlay=enable='gte(t,${r.s - start})'[bg${j}]`,
      )
  }
  const n = group.length
  if (src) args.push('-ss', String(offset), '-i', 'raw/' + src + '.webm')
  filters.unshift(
    '[0:v]loop=loop=-1:size=1:start=0,settb=1/30,setpts=N,fps=30[bg0]',
  )
  if (src) {
    // Keep the zero visible before scrolling to Confirm. Hold the counted
    // state until the history cut. Return to the totals for the second cue.
    let timing = ''
    if (i === 4) timing = "setpts='PTS+2*gte(T,3.6)/TB',"
    if (i === 5) timing = 'trim=duration=8.3,'
    if (i === 7) {
      args.push('-ss', '2.1', '-i', 'raw/paper.webm')
      filters.push(
        `[${n}:v]trim=duration=10,setpts=PTS-STARTPTS[table];[${n + 1}:v]trim=duration=4[summary];[table][summary]concat=n=2:v=1:a=0[certificate]`,
      )
    }
    if (i === 6) {
      args.push('-ss', '3', '-i', 'raw/june3.webm')
      filters.push(
        `[${n}:v]trim=duration=3.5,setpts=PTS-STARTPTS[dec];[dec][${n + 1}:v]concat=n=2:v=1:a=0[history]`,
      )
    }
    filters.push(
      `[${i === 6 ? 'history' : i === 7 ? 'certificate' : n + ':v'}]${timing}scale=${w}:${h}:flags=lanczos,setsar=1[clip];[bg${n - 1}][clip]overlay=${x}:${Math.floor((944 - h) / 2)}[film]`,
    )
  }
  console.log(i, start, duration)
  run(
    ...args,
    '-filter_complex',
    filters.join(';'),
    '-map',
    src ? '[film]' : `[bg${n - 1}]`,
    '-frames:v',
    String(duration * 30),
    '-pix_fmt',
    'yuv420p',
    '-c:v',
    'libx264',
    '-preset',
    'ultrafast',
    '-crf',
    '15',
    'out/' + file,
  )
  run(
    '-ss',
    String([13, 4, 9, 8, 5, 5, 5, 12, 6, 8, 15, 9, 4][i]),
    '-i',
    'out/' + file,
    '-frames:v',
    '1',
    'out/stills-v3/' + String(i + 1).padStart(2, '0') + '-' + names[i] + '.png',
  )
}
await b.close()
fs.writeFileSync('out/v3-list', files.join('\n'))
run(
  '-f',
  'concat',
  '-safe',
  '0',
  '-i',
  'out/v3-list',
  '-c',
  'copy',
  '-movflags',
  '+faststart',
  'out/constancia-demo-v3.mp4',
)

const probe = JSON.parse(
  execFileSync('ffprobe', [
    '-v',
    'error',
    '-show_entries',
    'stream=codec_name,width,height,r_frame_rate,duration,nb_frames',
    '-of',
    'json',
    'out/constancia-demo-v3.mp4',
  ]),
)
console.log(probe)
const [video] = probe.streams
if (
  probe.streams.length !== 1 ||
  video.codec_name !== 'h264' ||
  video.width !== 1920 ||
  video.height !== 1080 ||
  video.r_frame_rate !== '30/1' ||
  Number(video.duration) !== end ||
  Number(video.nb_frames) !== end * 30 ||
  end > 165
)
  throw new Error('Unexpected video format or duration')
