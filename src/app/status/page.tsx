import 'server-only'
import { catalogs } from '../../i18n/catalogs'
import { monitor } from '../../lib/status/monitor'
import { DateLabel, language, PublicPage, type Props } from '../help/public-page'

const read = monitor(fetch,
  process.env.AMPLIFY_BACKEND_URL ?? process.env.NEXT_PUBLIC_AMPLIFY_BACKEND_URL,
  process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_AMPLIFY_BACKEND_PUBLISHABLE_KEY)

export async function generateMetadata(props: Props) {
  return { title: catalogs[await language(props)]['front.status'] }
}

export default async function Status(props: Props) {
  const locale = await language(props)
  const t = catalogs[locale]
  const { checked, answered, runs } = await read()
  return <PublicPage path="status" locale={locale}>
    <p>{t['front.checked']} · <DateLabel date={checked} locale={locale} /></p>
    <section className="core-footer">
      <h2>{t['front.db']}</h2>
      <p>{answered ? t['front.answered'] : t['front.unknown']}</p>
    </section>
    <section className="core-footer">
      <h2>{t['front.daily']}</h2>
      <p>{t['front.dailyBody']}</p>
      {!runs ? <p>{t['front.unknown']}</p> : !runs.length ? <p>{t['front.empty']}</p> :
        <ul>{runs.map(({ date, result }, index) => <li key={index}>
          <DateLabel date={date} locale={locale} /> · <strong>{t[`front.${result}`]}</strong>
        </li>)}</ul>}
    </section>
    <section className="core-footer">
      <h2>{t['front.incident']}</h2>
      <p>{t['front.incidentBody']}</p>
    </section>
  </PublicPage>
}
