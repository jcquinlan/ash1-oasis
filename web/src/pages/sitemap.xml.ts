// The sitemap is written by hand because @astrojs/sitemap cannot list pages
// that are rendered on demand, and the posts live in the database.
import type { APIRoute } from 'astro'
import { getAllPosts } from '../lib/api'

const escapeXml = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')

export const GET: APIRoute = async ({ site }) => {
  const posts = await getAllPosts()
  const pages: { path: string; lastmod?: string }[] = [
    { path: '/' },
    { path: '/about' },
    { path: '/things' },
    { path: '/blog' },
    ...posts.map(post => ({ path: `/blog/${post.slug}`, lastmod: post.updated_at })),
  ]

  const urls = pages.map(({ path, lastmod }) => {
    const loc = `<loc>${escapeXml(new URL(path, site).href)}</loc>`
    return `  <url>${loc}${lastmod ? `<lastmod>${escapeXml(lastmod)}</lastmod>` : ''}</url>`
  })

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`
  return new Response(xml, { headers: { 'Content-Type': 'application/xml' } })
}
