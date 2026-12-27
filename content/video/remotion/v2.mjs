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
const end = 173
// Source, in point, chapter heading, context, optional crop
const local = 'Demo accounts · demo data'
const sample = 'Live sample · demo data'
const scenes = [
  ['story', 3.2, '', ''],
  ['demo', 2.3, 'Play both sides', 'Public demo', '1100:750:0:0'],
  ['record', 0.6, 'Record the payment', local],
  ['confirm', 0.7, 'Check and confirm', local],
  ['result', 0.5, 'See the result', local],
  [null, 0, 'Trace a correction', 'Public demo'],
  ['cert', 2.6, 'Six months', sample, '680:840:210:0'],
  ['cert', 17.6, 'Check the paper', sample, '680:620:210:310'],
  ['letter', 0.7, 'Write a letter', local],
  [null, 0, 'Amplify Gen 3 Basic', 'Architecture'],
  [null, 0, 'What the record means', 'Constancia'],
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
aside{position:absolute;top:255px;left:60px;width:405px}
strong{font-size:30px;color:#3634a8}
h1{font:68px/1.06 Z;margin:30px 0}
article{position:absolute;left:590px;top:168px;width:1180px}
section{margin:20px 0;padding:28px 44px;background:white;border-left:9px solid #3634a8}
b{display:block;font:48px Z}
footer{position:absolute;bottom:0;width:100%;height:136px;background:#1b2140;color:white;font:40px A;display:grid;place-items:center}
span{max-width:1650px;text-align:center}`
const notes = [
  '',
  'Fictional data · Local simulation',
  'Emily Carter → Susan Mitchell',
  'Susan Mitchell’s phone',
  'Emily Carter’s account',
  'June 15, 2026<br>USD 110 → USD 100',
  '20 payments<br>COP 2,000,000',
  '16 characters',
  'Standard text<br>Simulated outage',
  '',
  '',
]
const cards = [
  [
    'Next.js|Hosting and email sign-in',
    'Data API → Postgres|Row-level security and database functions',
    'Public verification|Static page and one anonymous read function',
  ],
  [
    'Confirmed|Two accounts agreed on the amount and date.',
    'Unverified|Legal identity and the source of the money remain unknown.',
    'Supporting evidence|This record is not an official document.',
  ],
]
fs.mkdirSync('out/stills-v2', { recursive: true })
const run = (...args) =>
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...args], {
    stdio: 'inherit',
  })
const files = []
for (const [i, [src, offset, title, label, crop]] of scenes.entries()) {
  const group = rows.filter((r) => r.name === names[i]),
    start = group[0].s
  const duration = (rows[rows.indexOf(group.at(-1)) + 1]?.s ?? end) - start
  const file = 'part' + i + '.mp4'
  files.push('file ' + file)
  if (process.argv.length > 2 && !process.argv.slice(2).includes(String(i)))
    continue
  const args = [],
    filters = []
  const [w, h] =
    i === 0
      ? [1684, 944]
      : i === 1
        ? [1360, 928]
        : i === 3
          ? [420, 910]
          : i === 5
            ? [580, 920]
            : i === 6
              ? [744, 920]
              : i === 7
                ? [1008, 920]
                : [1392, 784]
  const x = i === 0 ? 118 : Math.round(1212 - w / 2)
  for (const [j, r] of group.entries()) {
    let detail = ''
    if (i === 5) {
      // Hold each original demo panel for the entire corresponding subtitle.
      const panel = 'out/june-' + j + '.png'
      run(
        '-ss',
        String(6 + 5 * j),
        '-i',
        'raw/june.webm',
        '-vf',
        'crop=696:' + [486, 338, 478][j] + ':402:' + [156, 156, 330][j],
        '-frames:v',
        '1',
        panel,
      )
      detail =
        '<img style="position:absolute;width:1280px;left:560px;top:472px;transform:translateY(-50%)" src="data:image/png;base64,' +
        fs.readFileSync(panel).toString('base64') +
        '">'
    }
    await page.setContent(`${detail}<style>${css}</style><aside><strong>${label}</strong><h1>${title}</h1>${notes[i]}${label === local ? '<p>Simulated sessions</p>' : ''}</aside>
 <article>${(cards[i - 9] || []).map((c) => '<section><b>' + c.replace('|', '</b>') + '</section>').join('')}</article><footer><span>${r.line}</span></footer>`)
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
  filters.unshift('[0:v]loop=loop=-1:size=1:start=0,setpts=N/30/TB,fps=30[bg0]')
  if (src)
    filters.push(
      `[${n}:v]${i === 6 ? 'tpad=start_mode=clone:start_duration=2,' : i === 7 ? 'tpad=stop_mode=clone:stop_duration=4,' : ''}${crop ? 'crop=' + crop + ',' : ''}scale=${w}:${h}:flags=lanczos,setsar=1[clip];[bg${n - 1}][clip]overlay=${x}:${Math.floor((944 - h) / 2)}[film]`,
    )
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
    String(i === 6 ? 2 : i === 0 ? 32 : duration - 2),
    '-i',
    'out/' + file,
    '-frames:v',
    '1',
    'out/stills-v2/' + String(i + 1).padStart(2, '0') + '-' + names[i] + '.png',
  )
}
await b.close()
fs.writeFileSync('out/list', files.join('\n'))
run(
  '-f',
  'concat',
  '-safe',
  '0',
  '-i',
  'out/list',
  '-c',
  'copy',
  '-movflags',
  '+faststart',
  'out/constancia-demo-v2.mp4',
)

const probe = JSON.parse(
  execFileSync('ffprobe', [
    '-v',
    'error',
    '-show_entries',
    'stream=codec_name,width,height,r_frame_rate,duration,nb_frames',
    '-of',
    'json',
    'out/constancia-demo-v2.mp4',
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
  end >= 175
)
  throw new Error('Unexpected video format or duration')
