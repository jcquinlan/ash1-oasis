// Mailing list signup: POST /api/subscribe
//
// Forwards an email address to Buttondown's subscribers API, so visitors sign
// up without leaving the site and the API key never reaches the browser.
// Buttondown then sends its own confirmation email (double opt-in).

import { Hono } from 'hono'
import { z } from 'zod'

const BUTTONDOWN_URL = 'https://api.buttondown.com/v1/subscribers'

const SubscribeSchema = z.object({
  email: z.string().trim().email().max(254),
  // Honeypot: a field hidden from people. Only bots fill it in.
  website: z.string().optional(),
})

// ─── Rate limit: 5 signups per hour per IP, kept in memory ──────────────────
// Enough for one small server. It resets when the API restarts.
const LIMIT = 5
const WINDOW_MS = 60 * 60 * 1000
const attempts = new Map<string, number[]>()

export function isRateLimited(ip: string, now = Date.now()): boolean {
  const recent = (attempts.get(ip) || []).filter((t) => now - t < WINDOW_MS)
  if (recent.length >= LIMIT) {
    attempts.set(ip, recent)
    return true
  }
  attempts.set(ip, [...recent, now])
  return false
}

// Buttondown answers 400 with one of these codes when the address is already
// on the list. We report success either way, so the form cannot be used to
// find out who is subscribed.
const ALREADY_SUBSCRIBED = ['email_already_exists', 'subscriber_already_exists']

export const subscribeRoute = new Hono()

subscribeRoute.post('/', async (c) => {
  const apiKey = process.env.BUTTONDOWN_API_KEY
  if (!apiKey) {
    console.error('subscribe: BUTTONDOWN_API_KEY is not set')
    return c.json({ error: 'Signup is unavailable right now.' }, 503)
  }

  const parsed = SubscribeSchema.safeParse(await c.req.json().catch(() => null))
  if (!parsed.success) {
    return c.json({ error: 'Please enter a valid email address.' }, 400)
  }
  if (parsed.data.website) {
    return c.json({ ok: true }) // bot: pretend it worked, send nothing
  }

  // Caddy sets X-Forwarded-For to the visitor's address; the first entry is theirs.
  const ip = c.req.header('x-forwarded-for')?.split(',')[0].trim()
  if (isRateLimited(ip || 'unknown')) {
    return c.json({ error: 'Too many attempts. Please try again later.' }, 429)
  }

  const res = await fetch(BUTTONDOWN_URL, {
    method: 'POST',
    headers: { Authorization: `Token ${apiKey}`, 'Content-Type': 'application/json' },
    // Buttondown uses the visitor's IP for its own spam checks.
    body: JSON.stringify({ email_address: parsed.data.email, ip_address: ip }),
    signal: AbortSignal.timeout(10_000),
  })
  if (res.ok) return c.json({ ok: true })

  const body = await res.text()
  if (res.status === 400) {
    if (ALREADY_SUBSCRIBED.some((code) => body.includes(code))) return c.json({ ok: true })
    // Any other 400 is about this address (invalid, blocked, flagged as spam).
    console.warn(`subscribe: Buttondown rejected an address: ${body}`)
    return c.json({ error: "That address couldn't be subscribed." }, 400)
  }

  // Bad key, Buttondown rate limit or outage: our problem, not the visitor's.
  console.error(`subscribe: Buttondown returned ${res.status}: ${body}`)
  return c.json({ error: 'Signup is unavailable right now.' }, 502)
})
