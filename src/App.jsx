import { Suspense, useEffect } from 'react'
import { Analytics } from '@vercel/analytics/react'
import Scene from './Scene'
import { About, Arms, Compare, Demo, Hero, Method, Problem, Waitlist, Why } from './Sections'
import { LABELS, SECTIONS, TEAMS, goTo, say, useStore } from './store'

const NAMES = ['PvPGod', 'BedBreaker9', 'xX_Sweat_Xx', 'VoidWalker', 'MacroMike', 'Notch_Fan']
const LINES = [
  '{a} was knocked into the void by {b}.',
  '{a} was shot by {b}.',
  '{a} FINAL KILL by {b}!',
  '{a} bought Diamond Armor.',
]
const pick = (l) => l[(Math.random() * l.length) | 0]

/** Bedwars-style chat and bed status, fed by the scene and some background chatter. */
function Feed() {
  const feed = useStore((s) => s.feed)
  const beds = useStore((s) => s.beds)
  useEffect(() => {
    const id = setInterval(() => {
      const [a, b] = [...NAMES].sort(() => Math.random() - 0.5)
      say(pick(LINES).replace('{a}', a).replace('{b}', b))
    }, 4200)
    return () => clearInterval(id)
  }, [])
  return (
    <aside className="feed" aria-hidden>
      <div className="beds">
        {TEAMS.map(([c, , , n], i) => (
          <i key={n} title={n} style={{ background: c, opacity: beds[i] ? 1 : 0.25 }} />
        ))}
      </div>
      {feed.map((f) => (
        <p key={f.id} style={{ color: f.color }}>
          {f.text}
        </p>
      ))}
    </aside>
  )
}

export default function App() {
  const low = useStore((s) => s.lowGfx)
  return (
    <>
      <Analytics />
      <Suspense fallback={null}>
        <Scene />
      </Suspense>
      <Feed />
      <header className="nav">
        <a href="#fight" className="mark" onClick={(e) => (e.preventDefault(), goTo(0))}>
          <i />
          <i />
          <i />
          <i />
          Sentinel
        </a>
        <div className="row">
          <button className="btn ghost" onClick={() => useStore.setState((s) => ({ lowGfx: !s.lowGfx }))}>
            Graphics: {low ? 'low' : 'auto'}
          </button>
          <button className="btn" onClick={() => goTo(8)}>
            Join the waitlist
          </button>
        </div>
      </header>
      <nav className="rail" aria-label="Sections">
        {SECTIONS.map((id, i) => (
          <button key={id} title={LABELS[i]} aria-label={LABELS[i]} onClick={() => goTo(i)} />
        ))}
      </nav>
      <main>
        <Hero />
        <About />
        <Problem />
        <Why />
        <Demo />
        <Arms />
        <Method />
        <Compare />
        <Waitlist />
      </main>
      <div style={{ height: `${SECTIONS.length * 100}svh` }} aria-hidden />
    </>
  )
}
