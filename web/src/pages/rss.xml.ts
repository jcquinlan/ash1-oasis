import rss from '@astrojs/rss'
import type { APIRoute } from 'astro'
import { getAllPosts } from '../lib/api'
import { SITE } from '../lib/site'

export const GET: APIRoute = async context => {
  const posts = await getAllPosts()
  return rss({
    title: SITE.name,
    description: SITE.description,
    site: context.site!,
    trailingSlash: false,
    items: posts.map(post => ({
      title: post.title,
      link: `/blog/${post.slug}`,
      pubDate: new Date(post.published_at),
      description: post.excerpt,
    })),
  })
}
