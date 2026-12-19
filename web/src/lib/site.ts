// Site-wide facts, used by the pages and the SEO tags. Edit these here.
export const SITE = {
  name: 'James Quinlan',
  url: 'https://jamescq.com',
  // Default meta description, shown in search results and link previews.
  // The visible tagline, with its link, is in pages/index.astro.
  description: 'Software and tinkering and art, by James Quinlan. Founding engineer at Trove.',
  // Everything James has made that a visitor can open. /links and /about
  // show this list, in this order. To add a project, add an entry here.
  projects: [
    {
      name: 'Meridian',
      href: 'https://meridian.jamescq.com',
      kind: 'Game',
      // James's own words. Keep them as he wrote them.
      blurb: `Meridian is the latest form of a game idea I've been chewing on for the last couple years. I pick it back up every couple months and make enormous progress on it before putting it back down to simmer in my backbrain for awhile. Loosely, my hope is to capture some of what WoW Mythic+ feels like, in terms of pacing and flow, and I'm starting to get some of that fun coming through. So, it'll be nice to see what progress I'll make on it soon! Who knows what the hell the state of the "demo" is at the moment you're reading this, but I hope it's not trash!`,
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
  sameAs: [
    'https://github.com/jcquinlan',
    'https://www.linkedin.com/in/james-quinlan-326412114/',
    'https://thetrove.io/u/james-quinlan',
  ],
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
