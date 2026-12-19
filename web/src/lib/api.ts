// Reads blog data from the Hono API over the compose network.
//
// Every failure throws, so a broken API shows as a 500 page and never as an
// empty blog. Only a 404 is a normal answer ("no such post").

// Read at runtime. import.meta.env would be fixed at build time.
const API_URL = process.env.API_URL
if (!API_URL) throw new Error('API_URL is not set')

export interface PostSummary {
  slug: string
  title: string
  excerpt: string
  published_at: string
  updated_at: string
  reading_time: number
}

export interface Post extends PostSummary {
  content: string
}

interface PostPage {
  posts: PostSummary[]
  total: number
}

// A deploy restarts the API, which is then unreachable for a second or two.
// Wait that out instead of showing a 500. Only a failed connection is tried
// again: a timeout or an error answer still throws at once.
async function fetchApi(path: string) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fetch(`${API_URL}${path}`, { signal: AbortSignal.timeout(5000) })
    } catch (err) {
      if (attempt === 4 || (err as Error).name === 'TimeoutError') throw err
      await new Promise(resolve => setTimeout(resolve, attempt * 500))
    }
  }
}

async function get(path: string) {
  const res = await fetchApi(path)
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`API ${path} answered ${res.status}`)
  return res.json()
}

export async function getPosts(page: number, limit = 10): Promise<PostPage> {
  const data = await get(`/api/journal/public?page=${page}&limit=${limit}`)
  if (!data) throw new Error('API has no /api/journal/public')
  return data
}

export async function getPost(slug: string): Promise<Post | null> {
  const data = await get(`/api/journal/slug/${encodeURIComponent(slug)}`)
  return data ? data.post : null
}

// Every published post, newest first. For the feed and the sitemap.
export async function getAllPosts(): Promise<PostSummary[]> {
  const all: PostSummary[] = []
  for (let page = 1; ; page++) {
    const { posts, total } = await getPosts(page, 50) // 50 is the API's maximum
    all.push(...posts)
    if (posts.length === 0 || all.length >= total) return all
  }
}

export function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}
