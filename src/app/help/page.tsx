import { catalogs, publicContact } from '../../i18n/catalogs'
import { language, PublicPage, type Props } from './public-page'

const topics = ['email', 'silence', 'amount', 'signal', 'drafts', 'listen', 'request', 'offline', 'shared', 'revoked', 'limits', 'delete'] as const
const normalize = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export async function generateMetadata(props: Props) {
  return { title: catalogs[await language(props)]['front.help'] }
}

export default async function Help(props: Props) {
  const locale = await language(props)
  const t = catalogs[locale]
  const { q } = await props.searchParams
  const query = typeof q === 'string' ? q.trim().slice(0, 100) : ''
  const words = normalize(query).split(/\s+/)
  const base = '/help?lang=' + locale
  const matches = topics.filter(id => {
    const text = normalize(t[`front.${id}`] + ' ' + t[`front.${id}Body`])
    return words.every(word => text.includes(word))
  })
  return <PublicPage path="help" locale={locale}>
    <form role="search" action="/help" className="core-footer">
      <input type="hidden" name="lang" value={locale} />
      <label className="field">{t['front.search']}
        <input type="search" name="q" maxLength={100} defaultValue={query} />
      </label>
      <button className="action">{t['front.go']}</button>
    </form>
    {!matches.length && <p>{t['front.none']}</p>}
    {query && <a className="page-link" href={base}>{t['front.reset']}</a>}
    {matches.map(id => <article className="core-footer" key={id} id={id}>
      <h2><a className="page-link" href={base + '#' + id}>{t[`front.${id}`]}</a></h2>
      <p>{t[`front.${id}Body`]}</p>
      {id === 'delete' && <a className="page-link" href={'/your-data?lang=' + locale}>{t['dataRights.title']}</a>}
      {id === 'offline' && <a className="page-link" href="/check">{t['check.title']}</a>}
    </article>)}
    {publicContact.email && <section className="core-footer">
      <h2>{t['front.contact']}</h2>
      <a className="page-link" href={'mailto:' + publicContact.email}>{publicContact.email}</a>
    </section>}
  </PublicPage>
}
