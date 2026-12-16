import { Link } from 'react-router-dom'
import { useSession } from '../lib/auth-client'
import styles from './HomePage.module.css'

// ─── Site config: edit these ────────────────────────────────────────────────
// Your Buttondown username (the part after buttondown.com/ in your newsletter
// URL). While this is empty the signup form is disabled.
const BUTTONDOWN_USERNAME = ''

const TAGLINE = 'One line about who I am and what I make.'

// Apps and other sites. Each one lives outside this app, so they are plain links.
const EXTERNAL_LINKS = [
  { label: 'Meridian', href: 'https://meridian.jamescq.com' },
  { label: 'hungerquests.com', href: 'https://hungerquests.com' },
]
// ────────────────────────────────────────────────────────────────────────────

export default function HomePage() {
  const { data: session } = useSession()

  return (
    <div className={styles.page}>
      <header className={styles.intro}>
        <h1 className={styles.name}>James Quinlan</h1>
        <p className={styles.tagline}>{TAGLINE}</p>
        <nav className={styles.nav}>
          <Link to="/blog">Blog</Link>
          {EXTERNAL_LINKS.map(link => (
            <a key={link.href} href={link.href}>{link.label} ↗</a>
          ))}
        </nav>
      </header>

      {/* Placeholder: swap this div for the real art piece. */}
      <div className={styles.art}>Art piece placeholder</div>

      {/* Plain form POST, as Buttondown requires: its response page handles
          CAPTCHA and validation, so this must not become a fetch() call. */}
      <form
        className={styles.signup}
        action={`https://buttondown.com/api/emails/embed-subscribe/${BUTTONDOWN_USERNAME}`}
        method="post"
      >
        <label htmlFor="signup-email" className={styles.signupLabel}>
          New posts and launches, by email. Rarely.
        </label>
        <input
          id="signup-email"
          className={styles.signupInput}
          type="email"
          name="email"
          placeholder="you@example.com"
          required
        />
        <input type="hidden" name="embed" value="1" />
        <button className={styles.signupButton} type="submit" disabled={!BUTTONDOWN_USERNAME}>
          Join the list
        </button>
      </form>

      <footer className={styles.footer}>
        © jamescq.com ·{' '}
        {session ? <Link to="/dashboard">Dashboard</Link> : <Link to="/login">Sign in</Link>}
      </footer>
    </div>
  )
}
