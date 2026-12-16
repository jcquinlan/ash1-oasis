import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import posthog from 'posthog-js'
import { useSession } from '../lib/auth-client'
import styles from './HomePage.module.css'

// ─── Site config: edit these ────────────────────────────────────────────────
const TAGLINE = 'One line about who I am and what I make.'

// Apps and other sites. Each one is served outside this React app, so they are
// plain links (a full page load), not router links.
const EXTERNAL_LINKS = [
  { label: 'Meridian', href: 'https://meridian.jamescq.com' },
  { label: 'hungerquests.com', href: 'https://hungerquests.com' },
]
// ────────────────────────────────────────────────────────────────────────────

export default function HomePage() {
  const { data: session } = useSession()
  const [email, setEmail] = useState('')
  // Honeypot: hidden from people, so only bots fill it in. The API drops those.
  const [website, setWebsite] = useState('')
  const [status, setStatus] = useState<'idle' | 'sending' | 'done'>('idle')
  const [error, setError] = useState('')

  const handleSubscribe = async (e: FormEvent) => {
    e.preventDefault()
    setStatus('sending')
    setError('')
    // Analytics events never include the email address.
    posthog.capture('signup_submitted')
    // HTTP status of a rejected signup, or 'network' if the request itself failed.
    let failure: number | 'network' = 'network'
    try {
      const res = await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, website }),
      })
      if (!res.ok) {
        failure = res.status
        const body = await res.json().catch(() => null)
        throw new Error(body?.error || 'Something went wrong. Please try again.')
      }
      setStatus('done')
      posthog.capture('signup_succeeded')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
      setStatus('idle')
      posthog.capture('signup_failed', { status: failure })
    }
  }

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

      {status === 'done' ? (
        <p className={styles.signupDone} role="status">
          Almost there. Check your inbox to confirm your email.
        </p>
      ) : (
        <form className={styles.signup} onSubmit={handleSubscribe}>
          <label htmlFor="signup-email" className={styles.signupLabel}>
            New posts and launches, by email. Rarely.
          </label>
          <input
            id="signup-email"
            className={styles.signupInput}
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
          />
          <input
            className={styles.honeypot}
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            value={website}
            onChange={e => setWebsite(e.target.value)}
          />
          <button className={styles.signupButton} type="submit" disabled={status === 'sending'}>
            {status === 'sending' ? 'Joining…' : 'Join the list'}
          </button>
          {error && <p className={styles.signupError} role="alert">{error}</p>}
        </form>
      )}

      <footer className={styles.footer}>
        © jamescq.com ·{' '}
        {session ? <Link to="/dashboard">Dashboard</Link> : <Link to="/login">Sign in</Link>}
      </footer>
    </div>
  )
}
