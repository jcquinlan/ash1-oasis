// Site-wide facts, used by the pages and the SEO tags. Edit these here.
export const SITE = {
  name: 'James Quinlan',
  url: 'https://jamescq.com',
  // Shown under the name on the home page.
  tagline: 'One line about who I am and what I make.',
  // Default meta description, shown in search results and link previews.
  description: 'The personal site of James Quinlan: writing, projects and experiments.',
  // Apps and other sites, linked from the home page.
  links: [
    { label: 'Meridian', href: 'https://meridian.jamescq.com' },
    { label: 'hungerquests.com', href: 'https://hungerquests.com' },
  ],
  // Profile URLs (GitHub, LinkedIn...) that tell search engines these
  // accounts are the same person.
  sameAs: [] as string[],
}

// schema.org description of James, reused as the author of every post.
export const PERSON = {
  '@type': 'Person',
  name: SITE.name,
  url: SITE.url,
  ...(SITE.sameAs.length > 0 && { sameAs: SITE.sameAs }),
}
