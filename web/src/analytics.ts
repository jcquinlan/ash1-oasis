// Site analytics with PostHog (https://posthog.com), in cookieless mode:
// nothing is stored in the visitor's browser, so there is no consent banner.
//
// Other files send events with `posthog.capture('event_name')`. Until
// initAnalytics() has started PostHog, those calls do nothing.

import posthog from 'posthog-js'

// Public project token: safe to commit. It can only send events, not read data.
const POSTHOG_TOKEN = 'phc_REPLACE_ME'

// Requests go through our own Caddy proxy (e.jamescq.com) so ad blockers
// that block posthog.com do not drop them.
const API_HOST = 'https://e.jamescq.com'

// Signed-in pages are never tracked: clicks there could carry private titles.
const PRIVATE_PATHS = /^\/(journal|projects|dashboard|login)/

// Set in local storage after a login, so the site owner's own visits don't count.
export const NO_ANALYTICS_FLAG = 'jamescq-no-analytics'

export function initAnalytics() {
  if (!import.meta.env.PROD || localStorage.getItem(NO_ANALYTICS_FLAG)) return

  posthog.init(POSTHOG_TOKEN, {
    api_host: API_HOST,
    ui_host: 'https://us.posthog.com',
    defaults: '2026-08-30', // includes a pageview on every route change
    cookieless_mode: 'always',
    person_profiles: 'never',
    disable_session_recording: true,
    before_send: event => (PRIVATE_PATHS.test(location.pathname) ? null : event),
  })

  // One listener covers every link to another site, including links inside
  // blog posts, which are rendered from Markdown.
  document.addEventListener('click', e => {
    const link = (e.target as Element).closest<HTMLAnchorElement>('a[href]')
    if (link && link.hostname !== location.hostname) {
      posthog.capture('outbound_link_clicked', { href: link.href, link_host: link.hostname })
    }
  })
}
