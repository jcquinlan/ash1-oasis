// Health check for Docker and the deploy pipeline. The site is only healthy
// if it can reach the API, because the blog is rendered from it.
import type { APIRoute } from 'astro'

export const GET: APIRoute = async () => {
  try {
    const res = await fetch(`${process.env.API_URL}/api/health`, { signal: AbortSignal.timeout(3000) })
    if (!res.ok) throw new Error(`API health answered ${res.status}`)
    return new Response('ok')
  } catch (err) {
    console.error('healthz:', err)
    return new Response('API unreachable', { status: 503 })
  }
}
