// Site analytics with Umami (https://umami.is), self-hosted at a.jamescq.com.
// The tracker is the <script> tag in layouts/BaseLayout.astro. It counts page
// views on its own, including route changes, and sets no cookies.
//
// This file adds the custom events. If the tracker did not load (an ad
// blocker, local development), track() does nothing.

declare global {
  interface Window {
    umami?: { track: (name: string, data?: Record<string, string | number>) => void }
  }
}

export function track(name: string, data?: Record<string, string | number>) {
  window.umami?.track(name, data)
}

// For things a visitor may do many times on one page, such as moving a fridge
// magnet: sends the event the first time only, so one keen visitor is one
// event. The same name with different data counts as a different event.
const sent = new Set<string>()
export function trackOnce(name: string, data?: Record<string, string | number>) {
  const key = name + JSON.stringify(data ?? {})
  if (sent.has(key)) return
  sent.add(key)
  track(name, data)
}

// The tracker sends nothing from a browser that has this in local storage.
// Set after a login, so the site owner's own visits don't count.
export const UMAMI_DISABLED_FLAG = 'umami.disabled'

// One listener covers every link to another site, including links inside
// blog posts. BaseLayout.astro calls this once on every page.
export function trackOutboundLinks() {
  document.addEventListener('click', e => {
    const link = (e.target as Element).closest<HTMLAnchorElement>('a[href]')
    if (link && link.hostname !== location.hostname) {
      track('outbound_link_clicked', { href: link.href, link_host: link.hostname })
    }
  })
}
