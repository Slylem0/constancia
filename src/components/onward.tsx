import Link from 'next/link'
import type { ReactNode } from 'react'
import type { Messages } from './core-controls'
import styles from './onward.module.css'

/** Spec 023 AC-5: the way on and the way home, at the foot of every trial page. */
export function Onward({ t, href, label, children }: { t: Messages; href?: string; label?: string; children?: ReactNode }) {
  return <nav className={styles.onward} aria-label={t['one.nav']}>
    {children && <p>{children}</p>}
    <div>
      {href && <a className="action secondary" href={href}>{label}</a>}
      <Link className="page-link" href="/" prefetch={false}>{t.homeLink}</Link>
    </div>
  </nav>
}
