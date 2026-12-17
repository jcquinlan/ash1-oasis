// A phone has a small screen and a small battery, so it gets smaller textures
// and shadows. What it draws with them is the same.
export const PHONE = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600
