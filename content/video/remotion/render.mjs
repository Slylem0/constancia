import { execFileSync } from 'node:child_process'
import { writeFileSync, mkdirSync, copyFileSync, readFileSync } from 'node:fs'
const out = '../out/constancia-demo-draft.mp4'
mkdirSync('../out/stills', { recursive: true })
for (const font of ['zilla-slab-600-latin', 'atkinson-hyperlegible-next-latin'])
  copyFileSync(
    '../../../public/' + font + '.woff2',
    '../raw/' + font + '.woff2',
  )
const vo = Object.fromEntries(
  [...readFileSync('../script-v1.md', 'utf8').matchAll(/^(S\d+D?): (.+)$/gm)].map(
    (m) => m.slice(1),
  ),
)
const clips = []
for (const [id, line] of Object.entries(vo)) {
  const file = id + '.mp4'
  clips.push("file '" + file + "'")
  if (process.env.RESUME && process.env.RESUME !== id) continue
  delete process.env.RESUME
  execFileSync(
    'node_modules/.bin/remotion',
    [
      'render',
      'index.jsx',
      id,
      '../out/' + file,
      '--public-dir=../raw',
      '--browser-executable=' + (process.env.CHROME || '/usr/bin/chromium'),
      '--concurrency=4',
      '--offthreadvideo-cache-size-in-bytes=128000000',
      '--props=' + JSON.stringify({ vo: { [id]: line } }),
      '--overwrite',
      '--jpeg-quality=95',
    ],
    { stdio: 'inherit' },
  )
}
writeFileSync('../out/clips.txt', clips.join('\n'))
execFileSync('ffmpeg', [
  '-v',
  'error',
  '-y',
  '-f',
  'concat',
  '-i',
  '../out/clips.txt',
  '-c',
  'copy',
  out,
])
for (const [i, s] of [5, 45, 76, 100, 119, 141].entries())
  execFileSync('ffmpeg', [
    '-loglevel',
    'error',
    '-y',
    '-ss',
    String(s),
    '-i',
    out,
    '-frames:v',
    '1',
    '../out/stills/act-' + (i + 1) + '.png',
  ])
const probe = JSON.parse(
  execFileSync('ffprobe', [
    '-v',
    'error',
    '-show_entries',
    'stream=width,height,r_frame_rate,codec_name,nb_frames:format=duration',
    '-of',
    'json',
    out,
  ]),
)
console.log(probe)
const [v] = probe.streams
if (
  v.width !== 1920 ||
  v.height !== 1080 ||
  v.r_frame_rate !== '30/1' ||
  v.nb_frames !== '4800' ||
  +probe.format.duration !== 160 ||
  v.codec_name !== 'h264'
)
  throw Error('Export failed')
