import { useEffect, useState } from 'react'
import { MODES, REASONS, TOKENS, makeSim } from './sim'
import { goTo, useStore } from './store'

export function Hero() {
  return (
    <section id="fight" className="sec hero">
      <div className="scrim" />
      <div>
        <h1>
          <span>
            <i>Reads</i>
          </span>
          <span>
            <i>the whole</i>
          </span>
          <span>
            <i>fight.</i>
          </span>
        </h1>
        <p className="lede">
          Sentinel is an anti-cheat for Minecraft PvP. It turns combat packets into text and lets a small
          language model judge the entire duel, not a single tick of it.
        </p>
        <div className="row">
          <button className="btn" onClick={() => goTo(3)}>
            See it catch a cheater
          </button>
          <button className="btn ghost" onClick={() => goTo(5)}>
            How it works
          </button>
        </div>
      </div>
      <ul className="legend" aria-label="Packet types in the scene">
        <li style={{ '--c': '#6ef2ff' }}>swing</li>
        <li style={{ '--c': '#b9a6ff' }}>look</li>
        <li style={{ '--c': '#ffc26b' }}>hit</li>
        <li style={{ '--c': '#9fe8c0' }}>context</li>
        <p>Each chip is a packet flying to the Sentinel core, which reads them in order.</p>
      </ul>
    </section>
  )
}

export function Problem() {
  return (
    <section id="problem" className="sec">
      <div className="px card">
        <h2>Most anti-cheat only sees a moment.</h2>
        <p>
          Grim, Vulcan and Polar check exact physics and fixed thresholds. Ghost clients live just underneath
          them: clicks between 11 and 14 CPS when the limit is 16, a reach of 3.04 when the limit is 3.05.
        </p>
        <pre className="rules" aria-label="What a threshold check sees">
          {`cps    13.2   limit 16     pass
reach  3.04   limit 3.05   pass
aim    in range            pass
verdict: clean`}
        </pre>
        <p>
          ML plugins that look at a 15-tick window of yaw and pitch miss the shape of a fight, and flag
          high-DPI players, lag spikes and jitter clickers who are legit.
        </p>
      </div>
    </section>
  )
}

export function About() {
  return (
    <section id="about" className="sec">
      <div className="px card">
        <h2>
          Hi, I'm <span className="ign">Ludderz</span>
        </h2>
        <p>
          I design websites for a living, and I love tech and cars. Now I'm moving into Minecraft plugin
          development, and Sentinel is my first big project there.
        </p>
        <p>
          I made it because I'm tired of trying to play a game and getting hacked on. Ghost clients sit just
          under every limit, so I wanted an anti-cheat that reads the whole fight instead of one number.
        </p>
        <p>
          My dream is to work for Hypixel, in any role. This project is me building the kind of thing I'd want
          to work on.
        </p>
      </div>
    </section>
  )
}

export function Why() {
  const rows = [
    [
      'Fake randomness still repeats.',
      'A humaniser draws clicks from a random number generator or a recorded loop. A real hand speeds up, slows down and tires depending on what is happening on screen. Over a few hundred clicks, a sequence model sees synthetic entropy and the loops repeating.',
    ],
    [
      'Smooth aim is too consistent.',
      'Real mouse movement stutters, overshoots and corrects suddenly while tracking a strafing opponent. Aim-assist curves, even Bezier-smoothed ones, leave an acceleration trail that is too even right before a hit packet.',
    ],
    [
      'The modules do not feel like one person.',
      'AutoClicker, AimAssist, Reach and Velocity run as separate modules. Read as one stream, the pattern gives them away: aim snaps smoothly while click timing stays flat and knockback is taken at exactly 88%.',
    ],
  ]
  return (
    <section id="why" className="sec r">
      <div className="px card wide">
        <h2>Why ghost clients struggle against a sequence model.</h2>
        {rows.map(([h, p]) => (
          <div className="why" key={h}>
            <h3>{h}</h3>
            <p>{p}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

function useSim(mode, running) {
  const [snap, setSnap] = useState(null)
  const [lines, setLines] = useState([])
  const [chat, setChat] = useState([])
  const setRead = useStore((s) => s.setRead)
  useEffect(() => {
    setSnap(null)
    setLines([])
    setChat([])
    if (!running) return setRead(0.03, 'clean')
    const step = makeSim(mode)
    let was = false
    const id = setInterval(() => {
      const r = step()
      setSnap(r)
      setRead(r.score, r.verdict)
      setLines((l) => [...l.slice(-13), r])
      const bad = r.verdict === 'flagged'
      if (bad && !was)
        setChat((c) => [
          ...c.slice(-1),
          `[SENTINEL] ${['PvPGod', 'BedBreaker9', 'xX_Sweat_Xx', 'VoidWalker', 'MacroMike'][mode]} was flagged (${r.score.toFixed(2)})`,
        ])
      was = bad ? true : r.score < 0.4 ? false : was
    }, 300)
    return () => clearInterval(id)
  }, [mode, running, setRead])
  return { snap, lines, chat }
}

export function Demo() {
  const mode = useStore((s) => s.mode)
  const setMode = useStore((s) => s.setMode)
  const running = useStore((s) => s.active === 3)
  const { snap, lines, chat } = useSim(mode, running)
  const bad = snap?.verdict === 'flagged'
  const label = bad ? `Flagged: ${REASONS[snap.why]}` : snap?.verdict === 'watch' ? 'Watching' : 'Clean'
  const keyNav = (e) => {
    if (e.key === 'ArrowRight') setMode((mode + 1) % MODES.length)
    if (e.key === 'ArrowLeft') setMode((mode + MODES.length - 1) % MODES.length)
  }
  return (
    <section id="demo" className="sec r">
      <div className="px card wide">
        <div className="head">
          <h2>Pick a player. Read the fight.</h2>
          <span className="tag">Simulated data</span>
        </div>
        <div className="tabs" role="tablist" onKeyDown={keyNav}>
          {MODES.map((m, i) => (
            <button
              key={m.name}
              role="tab"
              aria-selected={mode === i}
              tabIndex={mode === i ? 0 : -1}
              className={mode === i ? 'on' : ''}
              onClick={() => setMode(i)}
            >
              {m.name}
              <small>{m.sub}</small>
            </button>
          ))}
        </div>
        <div className="console">
          <div className="term">
            <div className="bar">
              <span>
                <i className="live" />
                live
              </span>
              <span>ping {snap?.ping ?? '–'} ms</span>
            </div>
            <div className="lines" aria-live="off">
              {lines.map((l) => (
                <div key={l.id}>
                  <u>{String(l.id).padStart(4, '0')}</u>
                  {TOKENS.map((t, i) => (
                    <span key={t} className={`t${i} ${bad && l.why === i ? 'hl' : ''}`}>
                      {t} {l.tokens[i]}{' '}
                    </span>
                  ))}
                </div>
              ))}
            </div>
            <div className="chat">
              {chat.map((c) => (
                <div key={c}>{c}</div>
              ))}
            </div>
          </div>
          <div className="read">
            <div className="score-row">
              <div>
                <small>Suspicion</small>
                <div className={`score ${snap?.verdict ?? ''}`}>{(snap?.score ?? 0.03).toFixed(2)}</div>
              </div>
              <div className={`verdict ${snap?.verdict ?? 'clean'}`}>{label}</div>
            </div>
            <div className="hist" aria-hidden>
              {(snap?.bins ?? new Array(12).fill(0)).map((b, i) => (
                <i key={i} style={{ height: 3 + b * 7 }} />
              ))}
            </div>
            <small>Click intervals, 30 to 150 ms</small>
            <dl>
              <dt>Click σ</dt>
              <dd>{snap ? `${snap.s1.toFixed(1)} ms` : '–'}</dd>
              <dt>Aim σ</dt>
              <dd>{snap ? `${snap.s2.toFixed(2)}°` : '–'}</dd>
              <dt>Reach</dt>
              <dd>{snap ? `${snap.av.toFixed(2)} b` : '–'}</dd>
            </dl>
          </div>
        </div>
      </div>
    </section>
  )
}

/** Illustrative only: more cheat strength means more edge and more chance of being read. */
const edge = (s) => 1 - (1 - s) ** 1.6
const risk = (s) => 1 / (1 + Math.exp(-(s - 0.45) * 12))
const path = (f) =>
  Array.from(
    { length: 41 },
    (_, i) => `${i ? 'L' : 'M'}${(i / 40) * 300 + 10},${160 - f(i / 40) * 140}`,
  ).join('')

export function Arms() {
  const [s, setS] = useState(0.6)
  const note =
    risk(s) > 0.6
      ? 'Strong, but Sentinel is likely to flag it.'
      : edge(s) < 0.35
        ? 'Hard to flag, but barely better than a good legit player.'
        : 'The narrow middle.'
  return (
    <section id="arms" className="sec">
      <div className="px card wide two">
        <div>
          <h2>Cheat makers can fight back. It gets expensive.</h2>
          <p>
            Sentinel will not wipe ghost clients out. Anti-cheat against cheat development is always cat and
            mouse. It does break the way current clients hide: passing every check on its own.
          </p>
          <div className="why">
            <h3>Replaying real clicks</h3>
            <p>
              Some clients record 3,000 to 5,000 clicks from a human and play them back. A recording does not
              match the live fight: if it slows down while the player is panicking in a 1v2, a context-aware
              model sees the mismatch.
            </p>
          </div>
          <div className="why">
            <h3>Turning settings down</h3>
            <p>
              To stay under a trained model, a cheater has to lower aim assist and reach until the cheat
              barely helps.
            </p>
          </div>
        </div>
        <figure className="chart">
          <svg viewBox="0 0 320 180" role="img" aria-label="Advantage and flag chance against cheat strength">
            <path d={path(edge)} className="adv" />
            <path d={path(risk)} className="rsk" />
            <line x1={10 + s * 300} x2={10 + s * 300} y1="10" y2="160" className="cur" />
          </svg>
          <input
            type="range"
            min="0"
            max="100"
            value={s * 100}
            onChange={(e) => setS(e.target.value / 100)}
            aria-label="Cheat strength"
          />
          <figcaption>
            <span className="k adv">Edge {Math.round(edge(s) * 100)}%</span>{' '}
            <span className="k rsk">Flag chance {Math.round(risk(s) * 100)}%</span>
            <b>{note}</b>
            <small>Illustrative model, not measured results.</small>
          </figcaption>
        </figure>
      </div>
    </section>
  )
}

export function Method() {
  const steps = [
    [
      'Capture',
      'A Velocity plugin using PacketEvents logs UseEntity, Animation, PositionLook, Flying and KeepAlive timing as one line of tokens per combat window.',
    ],
    [
      'Dataset',
      'Labelled legit sweat play against ghost clients with aim smoothing, randomised CPS and slight reach, at different ping levels.',
    ],
    [
      'Model',
      'A quantised 1.5B to 3B model, fine-tuned with LoRA, returns a suspicion score and the exact tokens behind it.',
    ],
  ]
  return (
    <section id="method" className="sec end">
      <div className="steps">
        {steps.map(([h, p], i) => (
          <div className="px card" key={h}>
            <b>{i + 1}</b>
            <h3>{h}</h3>
            <p>{p}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

export function Compare() {
  const rows = [
    ['Looks at', 'One check', '15-tick window', 'Whole fight'],
    ['Randomised CPS', 'Slips through', 'Sometimes', 'Targeted'],
    ['Replayed human clicks', 'Slips through', 'Slips through', 'Checked against the fight'],
    ['Server cost', 'Every tick', 'Every tick', 'None, async'],
    ['Flag reason', 'Rule name', 'Feature weights', 'Exact tokens'],
  ]
  return (
    <section id="compare" className="sec r">
      <div className="px card wide">
        <h2>Why a sequence model.</h2>
        <table>
          <thead>
            <tr>
              <th />
              <th>Rule-based</th>
              <th>Random forest</th>
              <th>Sentinel</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r[0]}>
                {r.map((c, i) =>
                  i ? (
                    <td key={i}>{c}</td>
                  ) : (
                    <th key={i} scope="row">
                      {c}
                    </th>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export function Waitlist() {
  const [msg, setMsg] = useState('')
  const submit = (e) => {
    e.preventDefault()
    const url = import.meta.env.VITE_WAITLIST_URL
    if (!url) return setMsg('We are working to bring you a real time Demo Til then our waitlist is closed.')
    fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: e.target.email.value }),
    })
      .then((r) => {
        if (!r.ok) throw 0
        setMsg('You are on the list.')
      })
      .catch(() => setMsg('Could not sign you up. Try again.'))
  }
  return (
    <section id="waitlist" className="sec">
      <div className="px card">
        <h2>Protect the bed. Catch the cheater.</h2>
        <table className="goals">
          <tbody>
            {[
              ['False positives at 20 vs 150 ms ping', 'to be measured'],
              ['Inference latency per player', 'to be measured'],
              ['Catch rate vs randomised clickers', 'to be measured'],
              ['Server ticks blocked', '0, by design'],
            ].map(([a, b]) => (
              <tr key={a}>
                <td>{a}</td>
                <td>{b}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <form onSubmit={submit}>
          <input
            name="email"
            type="email"
            required
            placeholder="you@server.net"
            aria-label="Email address"
            disabled
          />
          <h3> We are working to bring you a real time Demo Til then our waitlist is closed</h3>
          <button className="btn">Join the waitlist</button>
        </form>
        <p role="status" className="msg">
          {msg}
        </p>
        <small>Sentinel is an independent project, not affiliated with Hypixel, Mojang or Microsoft.</small>
      </div>
    </section>
  )
}
