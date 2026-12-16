import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { isRateLimited, subscribeRoute } from './subscribe'

const realFetch = globalThis.fetch
let nextIp = 0

// Each request comes from a fresh IP unless a test says otherwise, so the
// rate limiter does not leak between tests.
function post(body: unknown, ip = `10.0.0.${nextIp++}`) {
  return subscribeRoute.request('/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': `${ip}, 172.18.0.1` },
    body: JSON.stringify(body),
  })
}

function stubButtondown(status: number, body: unknown = {}) {
  const fetchMock = mock(async () => new Response(JSON.stringify(body), { status }))
  globalThis.fetch = fetchMock as unknown as typeof fetch
  return fetchMock
}

beforeEach(() => {
  process.env.BUTTONDOWN_API_KEY = 'test-key'
})

afterEach(() => {
  globalThis.fetch = realFetch
})

describe('POST /api/subscribe', () => {
  test('sends the email, key and visitor IP to Buttondown', async () => {
    const fetchMock = stubButtondown(201, { id: 'sub_1' })
    const res = await post({ email: ' me@example.com ' }, '203.0.113.9')

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://api.buttondown.com/v1/subscribers')
    expect((init.headers as Record<string, string>).Authorization).toBe('Token test-key')
    expect(JSON.parse(init.body as string)).toEqual({
      email_address: 'me@example.com',
      ip_address: '203.0.113.9',
    })
  })

  test('rejects an invalid email without calling Buttondown', async () => {
    const fetchMock = stubButtondown(201)
    const res = await post({ email: 'not-an-email' })
    expect(res.status).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  test('a filled honeypot gets a fake success and sends nothing', async () => {
    const fetchMock = stubButtondown(201)
    const res = await post({ email: 'bot@example.com', website: 'http://spam.example' })
    expect(res.status).toBe(200)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  test('an address already on the list looks like a success', async () => {
    stubButtondown(400, { code: 'email_already_exists', detail: 'Already subscribed' })
    const res = await post({ email: 'me@example.com' })
    expect(res.status).toBe(200)
  })

  test('an address Buttondown refuses is a 400', async () => {
    stubButtondown(400, { code: 'email_blocked' })
    const res = await post({ email: 'me@example.com' })
    expect(res.status).toBe(400)
  })

  test('a bad API key is a 502, not a success', async () => {
    stubButtondown(401, { detail: 'Invalid token' })
    const res = await post({ email: 'me@example.com' })
    expect(res.status).toBe(502)
  })

  test('a missing API key is a 503 and calls nothing', async () => {
    delete process.env.BUTTONDOWN_API_KEY
    const fetchMock = stubButtondown(201)
    const res = await post({ email: 'me@example.com' })
    expect(res.status).toBe(503)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  test('the sixth signup in an hour from one IP is a 429', async () => {
    const fetchMock = stubButtondown(201)
    for (let i = 0; i < 5; i++) {
      expect((await post({ email: 'me@example.com' }, '198.51.100.7')).status).toBe(200)
    }
    expect((await post({ email: 'me@example.com' }, '198.51.100.7')).status).toBe(429)
    expect(fetchMock).toHaveBeenCalledTimes(5)
  })
})

describe('isRateLimited', () => {
  test('allows again once the hour has passed', () => {
    const start = 1_000_000
    for (let i = 0; i < 5; i++) expect(isRateLimited('window-test', start)).toBe(false)
    expect(isRateLimited('window-test', start + 1)).toBe(true)
    expect(isRateLimited('window-test', start + 60 * 60 * 1000 + 1)).toBe(false)
  })
})
