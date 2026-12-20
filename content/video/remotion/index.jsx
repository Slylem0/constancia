import React from 'react'
import {
  AbsoluteFill,
  Composition,
  OffthreadVideo,
  Sequence,
  getInputProps,
  registerRoot,
  staticFile,
  useCurrentFrame,
} from 'remotion'
const blue = '#3634a8',
  ink = '#1b2140',
  paper = '#fbfbf8'
const scenes = [
  ['S01', 11],
  ['S02', 9],
  ['S03', 8, 'landing', 'Constancia: payments confirmed by both parties.'],
  [
    'S04',
    11,
    'record',
    'She records a payment.',
    6,
    'Declared: not yet confirmed.',
  ],
  [
    'S05',
    14,
    'confirm',
    'The person who paid confirms, from their own account.',
    8,
    'Confirmed by both parties.',
  ],
  [
    'S06',
    10,
    'history',
    'A correction is a new version. Both people confirm it again.',
  ],
  [
    'S06D',
    15,
    'dispute',
    'A different payment: COP 80,000.',
    6,
    'Disputed. Excluded from confirmed totals.',
  ],
  [
    'S07',
    14,
    'issue',
    'She chooses what to share, and for how long.',
    9,
    'Monthly totals. Expires in 30 days. Revocable.',
  ],
  [
    'S08',
    18,
    'verify',
    'No account. No app.',
    4,
    'The browser recomputes the fingerprint.',
    9,
    'Supporting evidence. It says what it cannot prove.',
  ],
  [
    'S09',
    15,
    'letter',
    'The model writes the words. Code inserts every number.',
    10,
    'She approves it before sharing.',
  ],
  ['S10', 20],
  ['S11', 15, 'sample', 'Landlord acceptance: not tested yet.'],
]
const slab = { fontFamily: 'Zilla', lineHeight: 1.04 }
const pos = (left, top) => ({ position: 'absolute', left, top })
const hero = {
  ...pos(135, 210),
  width: 1650,
  borderTop: '6px solid ' + blue,
  paddingTop: 55,
  fontSize: 50,
}
const heading = { ...slab, fontSize: 128, marginBottom: 45 }
function Graphic({ id, t }) {
  if (id === 'S10') {
    const evals = t >= 13,
      bed = t >= 9
    const rows = evals
      ? [
          'Prompt v2   ·   2 of 96 passed on the first try. AI kept off.',
          'Prompt v3   ·   96 of 96 passed on the first try. 0 unsafe letters accepted.',
        ]
      : bed
        ? [
            'Next.js server route   →   Amazon Bedrock   →   Nova Lite',
            'One model ARN   ·   Scoped invocation policy   ·   Daily quota',
            'Standard text if anything fails',
          ]
        : [
            'Browser   →   Next.js on Amplify Gen 3 Basic   →   Data API (narrow grants)',
            'Managed Postgres   ·   Row-level security   ·   Writes only through database functions',
            'Hash-chained payment versions',
            'Static /v page on the CDN   →   One anonymous certificate function',
          ]
    return (
      <div style={{ ...hero, top: 115, fontSize: 38 }}>
        <div style={{ ...heading, fontSize: 66 }}>
          {evals
            ? 'Live eval: 2/96 → 96/96, 0 unsafe accepted.'
            : bed
              ? 'Bedrock: one pinned model, budget alerts at USD 1 and USD 5.'
              : t >= 6
                ? 'Verifier: static page, no sign-in.'
                : 'Amplify Gen 3 Basic: hosting, managed Postgres, auth, Data API.'}
        </div>
        {rows.map((r, i) => (
          <div
            key={r}
            style={{
              padding: '25px 32px',
              marginBottom: 18,
              background: i === 1 && evals ? '#e4f3ea' : '#eeeefb',
              borderLeft: '8px solid ' + blue,
              opacity: bed || t >= i * 1.7 ? 1 : 0,
            }}
          >
            {r}
          </div>
        ))}
        {evals && (
          <>
            Amazon Nova Lite · Live eval, Dec 9, 2026
            <br />
            Estimated cost: under USD 1 a month (estimate, not a measured bill).
          </>
        )}
      </div>
    )
  }
  return (
    <div
      style={{
        ...hero,
        transform:
          id === 'S01' ? 'scale(' + (1 + (t * 0.03) / 11) + ')' : 'none',
      }}
    >
      {id === 'S01' ? (
        <>
          <div style={heading}>
            Six years of work.
            <br />
            <span style={{ color: blue }}>No pay slips.</span>
          </div>
          Bogotá · three households · paid in cash and by Nequi
        </>
      ) : id === 'S02' ? (
        t < 5 ? (
          <>
            <div style={{ ...heading, fontSize: 94 }}>
              A landlord asks for pay slips,
              <br />
              bank statements or a co-debtor.
            </div>
            {t > 2 && <s style={{ color: '#b3261e' }}>She has none of them.</s>}
          </>
        ) : (
          <>
            <div style={{ ...heading, fontSize: 180, color: blue }}>54.5%</div>
            of employed people in Colombia work informally.
            <p style={{ fontSize: 36 }}>
              DANE, GEIH, Jul–Sep 2026. National figure.
            </p>
          </>
        )
      ) : (
        <>
          <div style={{ ...slab, color: blue, fontSize: 80 }}>constancia</div>
          <div style={{ ...heading, marginTop: 48 }}>
            constancia.amplify.app
          </div>
          Sample certificate · demo data · no account needed
        </>
      )}
    </div>
  )
}
function Scene({ row }) {
  const [id, d, source, first, a, second, b, third] = row
  const t = useCurrentFrame() / 30
  const cut = source === 'confirm' ? 10 : source === 'dispute' ? 8 : Infinity
  const clip =
    t >= cut ? (source === 'confirm' ? 'result' : 'excluded') : source
  const mobile = ['confirm', 'verify', 'dispute'].includes(clip)
  const title = t >= b ? third : t >= a ? second : first
  const words = getInputProps().vo[id].split(' ')
  const count = Math.ceil(words.length / 10)
  const index = Math.floor((t * count) / d)
  const subtitle = words
    .slice(
      Math.round((index * words.length) / count),
      Math.round(((index + 1) * words.length) / count),
    )
    .join(' ')
  const end = id === 'S11' && t >= 8
  const signed = [
    'record',
    'confirm',
    'result',
    'history',
    'issue',
    'letter',
    'dispute',
  ].includes(clip)
  return (
    <AbsoluteFill
      style={{
        background: paper,
        color: ink,
        fontFamily: 'Atkinson',
        fontSize: 34,
      }}
    >
      <style>
        {'@font-face{font-family:Zilla;src:url(' +
          staticFile('zilla-slab-600-latin.woff2') +
          ')}@font-face{font-family:Atkinson;src:url(' +
          staticFile('atkinson-hyperlegible-next-latin.woff2') +
          ')} '}
      </style>
      {source && !end && (
        <>
          <div
            style={{
              ...pos(mobile ? 135 : 85, mobile ? 240 : 23),
              ...slab,
              width: mobile ? 920 : 1750,
              fontSize: mobile ? 91 : 58,
              color: blue,
            }}
          >
            {title}
            {mobile && (
              <div
                style={{
                  marginTop: 50,
                  fontFamily: 'Atkinson',
                  fontSize: 40,
                  color: ink,
                }}
              >
                {clip === 'verify'
                  ? 'constancia.amplify.app/v'
                  : clip === 'confirm'
                    ? 'Demo Witness Alba  ·  COP 100,000'
                    : 'Demo Witness Alba  ·  ' +
                      (t < 5 ? 'Review payment' : 'Disputed')}
              </div>
            )}
          </div>
          <Sequence from={t >= cut ? cut * 30 : 0} layout="none">
            <div
              style={{
                ...pos(mobile ? 1220 : 270, mobile ? 26 : 110),
                width: mobile ? 410 : 1380,
                height: mobile ? 864 : 776,
                border: mobile ? '10px solid ' + ink : '2px solid #d9dbe5',
                borderRadius: mobile ? 38 : 12,
                overflow: 'hidden',
                boxShadow: '10px 10px #eeeefb',
              }}
            >
              <OffthreadVideo
                key={clip}
                muted
                trimBefore={16}
                src={staticFile(clip + '.webm')}
                style={{ width: '100%', height: '100%' }}
              />
            </div>
          </Sequence>
          {clip === 'letter' && (
            <div style={{ ...pos(35, 400), width: 210, color: blue }}>
              Local demo
              <br />
              Standard text
            </div>
          )}
        </>
      )}
      {(!source || (id === 'S11' && t >= 7.6)) && (
        <AbsoluteFill
          style={{
            background: paper,
            opacity: id === 'S11' ? Math.min(1, (t - 7.6) / 0.4) : 1,
          }}
        >
          <Graphic id={id} t={t} />
        </AbsoluteFill>
      )}
      <div style={pos(65, 903)}>
        {signed
          ? 'Demo accounts · demo data'
          : id === 'S01' || id === 'S02'
            ? 'Illustrative example, not a real user.'
            : ''}
      </div>
      {!['S01', 'S02'].includes(id) && (
        <div style={{ ...pos(1615, 899), ...slab, color: blue, fontSize: 45 }}>
          constancia
        </div>
      )}
      <div
        style={{
          ...pos(0, 955),
          width: '100%',
          height: 125,
          padding: '0 85px',
          background: ink,
          color: 'white',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          fontSize: 46,
          lineHeight: 1.12,
        }}
      >
        {subtitle}
      </div>
    </AbsoluteFill>
  )
}
function Film() {
  return scenes.map((row, i) => (
    <Sequence
      key={row[0]}
      from={scenes.slice(0, i).reduce((s, r) => s + r[1] * 30, 0)}
      durationInFrames={row[1] * 30}
    >
      <Scene row={row} />
    </Sequence>
  ))
}
const size = { width: 1920, height: 1080, fps: 30 }
registerRoot(() => (
  <>
    <Composition {...size} id="Demo" component={Film} durationInFrames={4800} />
    {scenes.map((row) => (
      <Composition
        {...size}
        key={row[0]}
        id={row[0]}
        component={Scene}
        defaultProps={{ row }}
        durationInFrames={row[1] * 30}
      />
    ))}
  </>
))
