// A readout in the corner of how fast and how sharp the fridge is being drawn,
// for checking a real phone. Asked for with ?perf. At rest the fridge draws
// about 30 times a second on purpose, so move something to see what it can do.
export function perfReadout(canvas) {
  const el = document.createElement('output')
  el.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99;padding:4px 8px;background:#000c;color:#fff;font:12px ui-monospace,monospace;pointer-events:none'
  document.body.append(el)
  let frames = 0, since = performance.now()
  // Called once for each frame drawn.
  return () => {
    frames++
    const now = performance.now()
    if (now - since < 500) return
    el.textContent = `${Math.round(frames * 1000 / (now - since))} fps, ${canvas.width}×${canvas.height}, screen ${devicePixelRatio}x`
    frames = 0
    since = now
  }
}
