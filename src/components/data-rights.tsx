import { Button, ScreenTitle, type Messages } from './core-controls'

const privacyEmail = 'pnicolasmarin2007@gmail.com'

export function YourData({ t, download, busy }: {
  t: Messages
  download?: () => void
  busy: boolean
}) {
  return <>
    <ScreenTitle>{t['dataRights.title']}</ScreenTitle>
    <dl>
      <dt>{t['dataRights.controller']}</dt>
      <dd>Pablo Nicolás Marín</dd>
    </dl>
    <p><a href={`mailto:${privacyEmail}`}>{privacyEmail}</a></p>
    <p>{t['dataRights.rights']}</p>
    <p>{t['dataRights.deadlines']}</p>
    <p>{t['dataRights.rollover']}</p>
    {download && <Button disabled={busy} onClick={download}>
      {busy ? t.working : t['dataRights.download']}
    </Button>}
    <p><a href={`mailto:${privacyEmail}`}>{t['dataRights.emailDeletion']}</a></p>
  </>
}
