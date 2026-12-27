import { catalogs } from '../../i18n/catalogs'
import { DateLabel, language, PublicPage, type Props } from '../help/public-page'

const entries = [
  ['2026-12-27', 'dark'],
  ['2026-12-27', 'live'],
  ['2026-12-27', 'say'],
  ['2026-12-27', 'ask'],
  ['2026-12-27', 'aloud'],
  ['2026-12-27', 'unsent'],
  ['2026-12-27', 'signed'],
  ['2026-12-25', 'story'], // 9a23320
  ['2026-12-23', 'demo'], // 6edfb7c
  ['2026-12-22', 'reference'], // e91e39d, ab6643e, e649e9a
  ['2026-12-22', 'retry'], // bd1c773
  ['2026-12-21', 'tour'], // c01b2ee
  ['2026-12-21', 'rotate'], // e29dad1
  ['2026-12-20', 'check'], // afc6592
  ['2026-12-10', 'thousands'], // 9c26281
  ['2026-12-09', 'rights'], // 4a754b0, 6b580ed
  ['2026-12-09', 'online'], // 3c3d5af
] as const

export async function generateMetadata(props: Props) {
  return { title: catalogs[await language(props)]['front.changes'] }
}

export default async function Changes(props: Props) {
  const locale = await language(props)
  const t = catalogs[locale]
  return <PublicPage path="changes" locale={locale}>
    <p>{t['front.start']}</p>
    {entries.map(([date, id]) => <article className="core-footer" key={id}>
      <p><DateLabel date={date} locale={locale} /></p>
      <h2>{t[`front.${id}`]}</h2>
      <p>{t[`front.${id}Body`]}</p>
    </article>)}
  </PublicPage>
}
