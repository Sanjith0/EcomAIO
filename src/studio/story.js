// Shared interpolation helpers for the inline carton and cursor animations.
export const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n))
export const progress = (n, a, b) => clamp((n - a) / (b - a))
export const smooth = (x) => x * x * (3 - 2 * x)
export const ramp = (n, a, b) => smooth(progress(n, a, b))
export const out = (n, a, b) => 1 - (1 - progress(n, a, b)) ** 3
export const transition = (n, a, b) => {
  const t = progress(n, a, b)
  return t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2
}
export const mix = (from, to, k) => from + k * (to - from)
export const fly = (t, start, d = 0.62, y = 28) => {
  const k = out(t, start, start + d)
  return { opacity: k, transform: 'translateY(' + (1 - k) * y + 'px)' }
}
export const fade = (t, a, b, c, d) => ramp(t, a, b) * (1 - ramp(t, c, d))
