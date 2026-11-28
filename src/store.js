import { create } from 'zustand'

export const SECTIONS = ['fight', 'problem', 'why', 'demo', 'arms', 'method', 'compare', 'about', 'waitlist']
export const LABELS = [
  'The fight',
  'Problem',
  'Why it works',
  'Demo',
  'Arms race',
  'Method',
  'Comparison',
  'About',
  'Waitlist',
]

export const useStore = create((set) => ({
  mode: 0,
  score: 0.03,
  verdict: 'clean',
  flags: 0,
  active: 0,
  lowGfx: false,
  feed: [],
  beds: [true, true, true, true],
  setMode: (mode) => set({ mode, score: 0.03, verdict: 'clean' }),
  setRead: (score, verdict) =>
    set((s) => ({
      score,
      verdict,
      flags: verdict === 'flagged' && s.verdict !== 'flagged' ? s.flags + 1 : s.flags,
    })),
}))

/** Scroll drives a damped `stage` (0..7). The camera reads it and so do the sections, which never scroll. */
export const scroll = { stage: 0, target: 0 }
let els = null

export const goTo = (i) =>
  window.scrollTo({
    top: (i / (SECTIONS.length - 1)) * (document.documentElement.scrollHeight - innerHeight),
    behavior: 'smooth',
  })

/** Called once per rendered frame from the camera rig. */
export function tick(dt) {
  const n = SECTIONS.length
  const max = document.documentElement.scrollHeight - innerHeight
  const s = (max > 0 ? scrollY / max : 0) * (n - 1)
  const i = Math.min(Math.floor(s), n - 2)
  const u = Math.min(1, Math.max(0, (s - i - 0.2) / 0.6)) // each section holds for a while, then blends
  scroll.target = i + u * u * (3 - 2 * u)
  scroll.stage += (scroll.target - scroll.stage) * (1 - Math.exp(-5 * dt))
  els ??= SECTIONS.map((id) => document.getElementById(id))
  if (els.some((e) => !e)) return void (els = null)
  els.forEach((el, k) => {
    const d = scroll.stage - k
    const o = Math.max(0, Math.min(1, 1 - Math.abs(d) * 2.2))
    el.style.opacity = o
    el.style.visibility = o > 0 ? 'visible' : 'hidden'
    el.style.setProperty('--d', d.toFixed(3))
  })
  const a = Math.round(scroll.stage)
  if (a !== useStore.getState().active) useStore.setState({ active: a })
}

export const TEAMS = [
  ['#e0453a', -1, -1, 'Red'],
  ['#3f7bff', 1, -1, 'Blue'],
  ['#3fb25a', 1, 1, 'Green'],
  ['#f2c230', -1, 1, 'Yellow'],
]
export const say = (text, color = '#f6ede3') =>
  useStore.setState((s) => ({ feed: [...s.feed.slice(-3), { id: Math.random(), text, color }] }))
