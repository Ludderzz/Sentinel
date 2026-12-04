// Simulated combat stream. Intervals depend on the fight context for real players;
// a replayed recording does not, which is the mismatch Sentinel reads.
const n = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2 // ~N(0,1)
const sd = (a) => {
  const m = a.reduce((x, y) => x + y, 0) / a.length
  return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length)
}
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0)

export const MODES = [
  { name: 'Legit sweat', sub: 'butterfly clicker' },
  { name: 'Autoclicker', sub: '71 ms ± 3' },
  { name: 'Aim assist', sub: 'smoothed look' },
  { name: 'Reach 3.05', sub: 'just over the limit' },
  { name: 'Replayed clicks', sub: 'recorded human CPS' },
]
export const REASONS = ['low click entropy', 'smoothed aim curve', 'maximum reach', 'clicks ignore the fight']
export const TOKENS = ['SWING', 'LOOK', 'HIT', 'CTX']

export function makeSim(mode) {
  const win = []
  let score = 0.03
  let ctx = 'neutral'
  let count = 0
  return function step() {
    if (Math.random() < 0.2) ctx = ctx === 'neutral' ? (Math.random() < 0.5 ? 'combo' : 'trade') : 'neutral'
    const p = ctx !== 'neutral'
    const dt = Math.max(
      30,
      Math.round(mode === 1 ? 71 + n() * 3 : mode === 4 ? 90 + n() * 26 : (p ? 66 : 104) + n() * 20),
    )
    const dx = mode === 2 ? 2.4 + n() * 0.3 : n() * 3.5
    const dy = mode === 2 ? -0.8 + n() * 0.1 : n() * 2
    const rc = mode === 3 ? 3.04 + Math.random() * 0.02 : 2.4 + Math.random() * 0.55
    win.push({ dt, dx, rc, p })
    if (win.length > 30) win.shift()

    const s1 = sd(win.map((w) => w.dt))
    const s2 = sd(win.map((w) => w.dx))
    const av = mean(win.map((w) => w.rc))
    const calm = win.filter((w) => !w.p).map((w) => w.dt)
    const busy = win.filter((w) => w.p).map((w) => w.dt)
    const gap = mean(calm) - mean(busy)
    const parts = [
      Math.max(0, 1 - s1 / 18),
      Math.max(0, 1 - s2 / 1.2),
      av > 3 ? 0.9 : 0,
      s1 >= 18 && calm.length > 4 && busy.length > 4 && gap < 12 ? 0.85 : 0,
    ]
    const raw = win.length < 8 ? 0.04 : Math.max(...parts, 0.04) * 0.95
    score += (raw - score) * 0.25
    const why = parts.indexOf(Math.max(...parts))
    const verdict = score > 0.6 ? 'flagged' : score > 0.35 ? 'watch' : 'clean'
    const bins = new Array(12).fill(0)
    win.forEach((w) => bins[Math.min(11, Math.max(0, Math.floor((w.dt - 30) / 10)))]++)
    return {
      id: ++count,
      ping: mode === 1 ? 36 : 20 + ((Math.random() * 60) | 0),
      tokens: [`+${dt}ms`, `${dx.toFixed(1)},${dy.toFixed(1)}`, `${rc.toFixed(2)}b`, ctx],
      why,
      score,
      verdict,
      bins,
      s1,
      s2,
      av,
    }
  }
}
