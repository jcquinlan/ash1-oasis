// Site-wide facts, used by the pages and the SEO tags. Edit these here.
export const SITE = {
  name: 'James Quinlan',
  url: 'https://jamescq.com',
  // Default meta description, shown in search results and link previews.
  // The visible tagline, with its link, is in pages/index.astro.
  description: 'Software and tinkering and art, by James Quinlan. Founding engineer at Trove.',
  // Everything James has made that a visitor can open. /things and /about
  // show this list, in this order. To add a project, add an entry here.
  projects: [
    {
      name: 'Meridian',
      href: 'https://meridian.jamescq.com',
      kind: 'Game',
      blurb:
        "The latest form of a game idea I've been chewing on for a couple of years. I pick it up every few months, make a lot of progress, then put it down to simmer. The aim is to capture some of the pacing and flow of a WoW Mythic+ run. The demo is in whatever state I last left it.",
    },
    {
      name: 'hungerquests.com',
      href: 'https://hungerquests.com',
      kind: 'Site',
      blurb: 'A quest guide for a small, recently released game, with how to finish each quest. It is also where I practise SEO and UX.',
    },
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
