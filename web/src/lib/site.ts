// Site-wide facts, used by the pages and the SEO tags. Edit these here.
export const SITE = {
  name: 'James Quinlan',
  url: 'https://jamescq.com',
  // Default meta description, shown in search results and link previews.
  // The visible tagline, with its link, is in pages/index.astro.
  description: 'Software and tinkering and art, by James Quinlan. Founding engineer at Trove.',
  // Apps and other sites, linked from the home page.
  links: [
    { label: 'Meridian', href: 'https://meridian.jamescq.com' },
    { label: 'hungerquests.com', href: 'https://hungerquests.com' },
  ],
  // Profile URLs (GitHub, LinkedIn...) that tell search engines these
  // accounts are the same person.
  sameAs: ['https://github.com/jcquinlan'],
}

// schema.org description of James, reused as the author of every post.
export const PERSON = {
  '@type': 'Person',
  name: SITE.name,
  alternateName: 'jamescq',
  url: SITE.url,
  jobTitle: 'Founding Engineer',
  worksFor: { '@type': 'Organization', name: 'Trove', url: 'https://thetrove.io' },
  sameAs: SITE.sameAs,
}
