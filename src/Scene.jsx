import * as THREE from 'three'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import { PerformanceMonitor, Sparkles } from '@react-three/drei'
import { useStore, scroll, tick, TEAMS, say } from './store'

const V = THREE.Vector3
const HAZE = '#a4647a'
const CORE_Y = 17
const COL = {
  clean: new THREE.Color('#6ef2ff'),
  watch: new THREE.Color('#ffcb6b'),
  flagged: new THREE.Color('#ff4064'),
}
const TOKEN_COL = { swing: '#6ef2ff', look: '#b9a6ff', hit: '#ffc26b', ctx: '#9fe8c0' }
const verdictCol = COL.clean.clone()

const rng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** Packets travel from fighters to the core through this queue. */
const bus = { q: [], arrived: 0 }
const emit = (type, p, sus) => bus.q.push({ type, x: p.x, y: p.y + 2.4, z: p.z, sus })

/* ---------- camera ---------- */
// [position, look-at] per page section, in SECTIONS order.
const WAYPOINTS = [
  [
    [13, 8.5, 19],
    [-2.6, 8, 2.5],
  ],
  [
    [4.5, 7.5, 7.5],
    [-1.7, 1.5, 1.4],
  ],
  [
    [-12, 13, 12],
    [-2, 13, 0],
  ],
  [
    [7.5, 3.8, 10.5],
    [3.4, 2.5, -2],
  ],
  [
    [-13, 6.5, 15],
    [-1, 3.5, 1],
  ],
  [
    [11, 11, 21],
    [-1, 11.5, 1],
  ],
  [
    [-4, 30, 40],
    [-10, 6, 0],
  ],
  [
    [8, 5, 16],
    [-4.5, 3, 2.2],
  ],
  [
    [0, 6, 22],
    [-7, 15, 0],
  ],
]

function CameraRig() {
  const curves = useMemo(
    () =>
      [0, 1].map(
        (k) =>
          new THREE.CatmullRomCurve3(
            WAYPOINTS.map((w) => new V(...w[k])),
            false,
            'centripetal',
          ),
      ),
    [],
  )
  const look = useMemo(() => new V(), [])
  const mouse = useRef({ x: 0, y: 0 })
  const reduce = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  useFrame(({ camera, size, pointer }, dt) => {
    dt = Math.min(dt, 0.05)
    tick(dt)
    const last = WAYPOINTS.length - 1
    const i = Math.min(Math.floor(scroll.stage), last - 1)
    const f = scroll.stage - i
    const t = (i + f * f * (3 - 2 * f)) / last
    curves[0].getPoint(t, camera.position)
    curves[1].getPoint(t, look)
    camera.lookAt(look)
    if (!reduce) {
      mouse.current.x += (pointer.x - mouse.current.x) * (1 - Math.exp(-3 * dt))
      mouse.current.y += (pointer.y - mouse.current.y) * (1 - Math.exp(-3 * dt))
      camera.translateX(mouse.current.x * 1.2)
      camera.translateY(mouse.current.y * 0.7)
    }
    const fov = size.width < 800 ? 66 : 50
    if (camera.fov !== fov) ((camera.fov = fov), camera.updateProjectionMatrix())
  })
  return null
}

/* ---------- voxels ---------- */
function noiseTexture() {
  const r = rng(11)
  const c = document.createElement('canvas')
  c.width = c.height = 16
  const x = c.getContext('2d')
  for (let i = 0; i < 16; i++)
    for (let j = 0; j < 16; j++) {
      const edge = i === 0 || j === 0 ? 0.8 : 1 // 1px seam so single blocks read
      const v = (215 + r() * 40) * edge
      x.fillStyle = `rgb(${v},${v},${v})`
      x.fillRect(i, j, 1, 1)
    }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.magFilter = THREE.NearestFilter
  return t
}

function Voxels({ list }) {
  const ref = useRef()
  const map = useMemo(noiseTexture, [])
  useLayoutEffect(() => {
    const m = ref.current
    const o = new THREE.Object3D()
    const c = new THREE.Color()
    const r = rng(3)
    list.forEach(([x, y, z, col], i) => {
      o.position.set(x, y, z)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
      m.setColorAt(i, c.set(col).multiplyScalar(0.9 + r() * 0.2))
    })
    m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true
  }, [list])
  return (
    <instancedMesh ref={ref} args={[null, null, list.length]} receiveShadow frustumCulled={false}>
      <boxGeometry />
      <meshStandardMaterial map={map} roughness={1} />
    </instancedMesh>
  )
}

function buildWorld() {
  const out = []
  const r = rng(5)
  const island = (cx, cy, cz, h, top) => {
    for (let k = 0; k <= h; k++) {
      const q = h - k
      for (let x = -q; x <= q; x++)
        for (let z = -q; z <= q; z++) {
          if (k > 0 && Math.abs(x) === q && Math.abs(z) === q && r() < 0.5) continue
          out.push([cx + x, cy - k, cz + z, k === 0 ? top(x, z) : k === 1 ? '#7a5a3c' : '#5d5870'])
        }
    }
  }
  island(0, 0, 0, 7, (x, z) => ((x + z) & 1 ? '#9b98a8' : '#8a8799'))
  TEAMS.forEach(([team, sx, sz]) => {
    const cx = sx * 24,
      cz = sz * 24
    island(cx, 0, cz, 4, () => '#6ea64a')
    out.push([cx - 2, 1, cz + 3, '#4a4a58'], [cx, 1, cz + 3, '#4a4a58'])
    for (let x = -1; x <= 2; x++)
      for (let z = -1; z <= 1; z++) {
        const bed = (x === 0 || x === 1) && z === 0
        if (!bed) out.push([cx + x, 1, cz + z, '#1b1030'])
        if (!(x === 2 || x === -1)) continue
        out.push([cx + x, 2, cz + z, '#1b1030'])
      }
  })
  ;[
    [5, 5],
    [-5, -5],
    [5, -5],
    [-5, 5],
  ].forEach(([x, z]) => out.push([x, 1, z, '#4a4a58']))
  for (let i = 0; i < 22; i++) {
    const a = r() * 6.28,
      d = 50 + r() * 75
    island(Math.cos(a) * d, -22 + r() * 48, Math.sin(a) * d, 1 + ((r() * 3) | 0), () => '#6ea64a')
  }
  return out
}

function Clouds() {
  const ref = useRef(),
    group = useRef()
  const data = useMemo(() => {
    const r = rng(9)
    return Array.from({ length: 70 }, (_, i) => ({
      p: [r() * 440 - 220, i < 52 ? -24 + r() * 11 : 28 + r() * 20, r() * 440 - 220],
      s: [7 + r() * 9, 1.4, 4 + r() * 6],
    }))
  }, [])
  useLayoutEffect(() => {
    const o = new THREE.Object3D()
    data.forEach((c, i) => {
      o.position.set(...c.p)
      o.scale.set(...c.s)
      o.updateMatrix()
      ref.current.setMatrixAt(i, o.matrix)
    })
    ref.current.instanceMatrix.needsUpdate = true
  }, [data])
  // Drift the whole bank instead of rewriting 70 matrices every frame.
  useFrame(({ clock }) => (group.current.position.x = Math.sin(clock.elapsedTime * 0.03) * 30))
  return (
    <group ref={group}>
      <instancedMesh ref={ref} args={[null, null, data.length]} frustumCulled={false}>
        <boxGeometry />
        <meshStandardMaterial color="#ffd9c7" emissive="#7a4a6a" emissiveIntensity={0.5} roughness={1} />
      </instancedMesh>
    </group>
  )
}

/* ---------- sky ---------- */
const SUN_DIR = new V(-170, 40, -230).normalize()
function Sky() {
  const ref = useRef()
  const uniforms = useMemo(
    () => ({
      z: { value: new THREE.Color('#141a45') },
      m: { value: new THREE.Color('#4a3f86') },
      h: { value: new THREE.Color('#f0905f') },
      f: { value: new THREE.Color(HAZE) },
      s: { value: SUN_DIR },
    }),
    [],
  )
  useFrame(({ camera }) => ref.current.position.copy(camera.position))
  return (
    <>
      <mesh ref={ref} renderOrder={-10} frustumCulled={false}>
        <sphereGeometry args={[450, 32, 16]} />
        <shaderMaterial
          side={THREE.BackSide}
          depthWrite={false}
          uniforms={uniforms}
          vertexShader="varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }"
          fragmentShader={`uniform vec3 z,m,h,f,s; varying vec3 d;
            void main(){ vec3 n = normalize(d); float y = n.y;
              vec3 c = mix(h, m, smoothstep(0., .3, y)); c = mix(c, z, smoothstep(.25, .85, y));
              float g = max(dot(n, normalize(s)), 0.); c += vec3(1., .62, .35) * (pow(g, 6.) * .5 + pow(g, 48.) * .9);
              c = mix(c, f, smoothstep(.04, -.06, y)); gl_FragColor = vec4(c, 1.); }`}
        />
      </mesh>
      <mesh position={SUN_DIR.clone().multiplyScalar(380)} ref={(m) => m && m.lookAt(0, 0, 0)}>
        <boxGeometry args={[40, 40, 3]} />
        <meshBasicMaterial color={[5, 3.2, 1.4]} toneMapped={false} fog={false} />
      </mesh>
    </>
  )
}

/* ---------- fighters ---------- */
function Fighter({ x, face, shirt, suspect }) {
  const root = useRef(),
    arm = useRef(),
    marker = useRef()
  const st = useRef({ next: 1, sw: 1, n: 0 })
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime,
      s = st.current,
      { mode, verdict } = useStore.getState()
    if (t > s.next) {
      // Slow motion (about 1:4). Autoclicker is metronomic, everyone else is irregular.
      s.next = t + (suspect && mode === 1 ? 0.28 : 0.22 + Math.random() * 0.4)
      s.sw = 0
      emit('swing', root.current.position, suspect)
      emit('hit', root.current.position, suspect)
      if (++s.n % 3 === 0) emit(s.n % 2 ? 'look' : 'ctx', root.current.position, suspect)
    }
    s.sw = Math.min(1, s.sw + dt / 0.2)
    arm.current.rotation.x = -Math.sin(s.sw * Math.PI) * 1.7
    root.current.position.z = Math.sin(t * 1.7 + x) * 0.5
    root.current.position.y = 0.5 + Math.abs(Math.sin(t * 6 + x)) * 0.05
    if (suspect) {
      marker.current.visible = verdict !== 'clean'
      marker.current.position.y = 2.9 + Math.sin(t * 4) * 0.12
      marker.current.rotation.y = t * 2
      marker.current.material.color.copy(verdictCol).multiplyScalar(3)
    }
  })
  const box = (w, h, d, c, p = [0, 0, 0]) => (
    <mesh position={p} castShadow>
      <boxGeometry args={[w, h, d]} />
      <meshStandardMaterial color={c} roughness={0.9} />
    </mesh>
  )
  return (
    <group ref={root} position={[x, 0.5, 0]} rotation-y={face}>
      {box(0.5, 0.5, 0.5, '#e8b890', [0, 1.75, 0])}
      {box(0.1, 0.08, 0.02, '#2a1a14', [-0.12, 1.78, 0.25])}
      {box(0.1, 0.08, 0.02, '#2a1a14', [0.12, 1.78, 0.25])}
      {box(0.5, 0.75, 0.25, shirt, [0, 1.125, 0])}
      {box(0.25, 0.75, 0.25, '#2f3170', [-0.125, 0.375, 0])}
      {box(0.25, 0.75, 0.25, '#2f3170', [0.125, 0.375, 0])}
      {box(0.25, 0.75, 0.25, shirt, [-0.375, 1.125, 0])}
      <group ref={arm} position={[0.375, 1.5, 0]}>
        {box(0.25, 0.75, 0.25, shirt, [0, -0.375, 0])}
        {box(0.08, 0.08, 0.8, '#d7dbe6', [0, -0.75, 0.5])}
      </group>
      {suspect && (
        <mesh ref={marker} rotation-x={Math.PI} visible={false}>
          <coneGeometry args={[0.28, 0.5, 4]} />
          <meshBasicMaterial toneMapped={false} />
        </mesh>
      )}
    </group>
  )
}

/* ---------- the core and its packets ---------- */
function Core() {
  const g = useRef(),
    inner = useRef(),
    pulse = useRef(0),
    seen = useRef(0),
    ring = useRef()
  useFrame(({ clock }, dt) => {
    const { verdict, flags } = useStore.getState()
    verdictCol.lerp(COL[verdict], 1 - Math.exp(-6 * dt))
    g.current.rotation.y += dt * 0.4
    g.current.rotation.x = Math.sin(clock.elapsedTime * 0.4) * 0.15
    pulse.current = Math.max(0, pulse.current - dt * 3) + bus.arrived * 0.12
    bus.arrived = 0
    inner.current.scale.setScalar(1 + Math.min(pulse.current, 1) * 0.3)
    inner.current.material.color.copy(verdictCol).multiplyScalar(3)
    if (flags !== seen.current) ((seen.current = flags), (ring.current.userData.t = 0))
    const r = ring.current,
      t = (r.userData.t = (r.userData.t ?? 9) + dt)
    r.visible = t < 1.2
    r.scale.setScalar(1 + t * 26)
    r.material.opacity = Math.max(0, 1 - t / 1.2)
  })
  return (
    <group position={[0, CORE_Y, 0]}>
      <group ref={g}>
        <mesh castShadow>
          <boxGeometry args={[3, 3, 3]} />
          <meshStandardMaterial color="#1b1747" metalness={0.6} roughness={0.3} />
        </mesh>
        <mesh ref={inner}>
          <boxGeometry args={[1.5, 1.5, 1.5]} />
          <meshBasicMaterial toneMapped={false} />
        </mesh>
        <lineSegments>
          <edgesGeometry args={[new THREE.BoxGeometry(4.2, 4.2, 4.2)]} />
          <lineBasicMaterial color="#6ef2ff" transparent opacity={0.45} />
        </lineSegments>
      </group>
      <mesh ref={ring} rotation-x={-Math.PI / 2} visible={false}>
        <ringGeometry args={[0.95, 1, 64]} />
        <meshBasicMaterial transparent toneMapped={false} color={[3, 0.3, 0.6]} depthWrite={false} />
      </mesh>
    </group>
  )
}

function Tokens() {
  const ref = useRef()
  const o = useMemo(() => new THREE.Object3D(), [])
  const c = useMemo(() => new THREE.Color(), [])
  const pool = useMemo(
    () => Array.from({ length: 64 }, () => ({ t: 2, a: new V(), c: new V(), sp: 0, col: new THREE.Color() })),
    [],
  )
  useFrame((_, dt) => {
    const m = ref.current,
      flagged = useStore.getState().verdict === 'flagged'
    while (bus.q.length) {
      const e = bus.q.shift(),
        p = pool.find((q) => q.t >= 1)
      if (!p) break
      Object.assign(p, { t: 0, sp: 0.3 + Math.random() * 0.15, sus: e.sus })
      p.a.set(e.x, e.y, e.z)
      p.c.set(e.x * 0.5, 10 + Math.random() * 3, e.z * 0.5 + (Math.random() - 0.5) * 4)
      p.col.set(TOKEN_COL[e.type])
    }
    pool.forEach((p, i) => {
      if (p.t >= 1) o.scale.setScalar(0)
      else {
        p.t += p.sp * dt
        if (p.t >= 1) bus.arrived++
        const t = Math.min(p.t, 1),
          u = 1 - t
        o.position.set(
          u * u * p.a.x + 2 * u * t * p.c.x,
          u * u * p.a.y + 2 * u * t * p.c.y + t * t * CORE_Y,
          u * u * p.a.z + 2 * u * t * p.c.z,
        )
        o.rotation.y = t * 8
        o.scale.setScalar(Math.min(1, t * 8) * (1 - 0.7 * t * t))
      }
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
      m.setColorAt(
        i,
        p.sus && flagged ? c.copy(COL.flagged).multiplyScalar(2.5) : c.copy(p.col).multiplyScalar(2),
      )
    })
    m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[null, null, pool.length]} frustumCulled={false}>
      <boxGeometry args={[0.55, 0.3, 0.12]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  )
}

/* ---------- the Bedwars game around the duel ---------- */
const PATH = Array.from({ length: 11 }, (_, k) => 19 - k)
// Each team runs a 16 s loop (staggered): bridge out, hold, bed gets broken, bridge shrinks, reset.
const phase = (k, t) => {
  const l = (t + k * 4) % 16
  return { l, c: l < 8 ? (l / 8) * 22 : l < 12 ? 22 : l < 14 ? 22 * (1 - (l - 12) / 2) : 0 }
}
const bursts = []

function Bridges() {
  const ref = useRef()
  const o = useMemo(() => new THREE.Object3D(), [])
  const blocks = useMemo(
    () =>
      TEAMS.flatMap(([col, sx, sz], k) =>
        PATH.flatMap((i) => [
          [sx * i, sz * i],
          [sx * i, sz * (i - 1)],
        ]).map(([x, z], j) => ({ x, z, k, j, col })),
      ),
    [],
  )
  useLayoutEffect(() => {
    const c = new THREE.Color()
    blocks.forEach((b, i) => ref.current.setColorAt(i, c.set(b.col)))
    ref.current.instanceColor.needsUpdate = true
  }, [blocks])
  useFrame(({ clock }) => {
    const cs = TEAMS.map((_, k) => phase(k, clock.elapsedTime).c)
    blocks.forEach((b, i) => {
      const s = Math.min(1, Math.max(0, cs[b.k] - b.j))
      o.position.set(b.x, 0, b.z)
      o.scale.setScalar(Math.max(s * s * (3 - 2 * s), 0.0001))
      o.updateMatrix()
      ref.current.setMatrixAt(i, o.matrix)
    })
    ref.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh
      ref={ref}
      args={[null, null, blocks.length]}
      castShadow
      receiveShadow
      frustumCulled={false}
    >
      <boxGeometry />
      <meshStandardMaterial roughness={0.9} />
    </instancedMesh>
  )
}

function Runner({ k }) {
  const g = useRef()
  const [shirt, sx, sz] = TEAMS[k]
  useFrame(({ clock }) => {
    const t = clock.elapsedTime,
      { l, c } = phase(k, t)
    g.current.visible = l < 9.5 && c > 0.5
    const j = Math.min(21, Math.floor(c)),
      i = PATH[j >> 1]
    g.current.position.set(sx * i, 0.5 + Math.abs(Math.sin(t * 9)) * 0.08, sz * (i - (j & 1)))
    g.current.rotation.y = Math.atan2(-sx, -sz)
  })
  const part = (w, h, d, col, p) => (
    <mesh position={p} castShadow>
      <boxGeometry args={[w, h, d]} />
      <meshStandardMaterial color={col} roughness={0.9} />
    </mesh>
  )
  return (
    <group ref={g} visible={false}>
      {part(0.5, 0.5, 0.5, '#e8b890', [0, 1.75, 0])}
      {part(0.5, 0.75, 0.25, shirt, [0, 1.125, 0])}
      {part(0.5, 0.75, 0.25, '#2f3170', [0, 0.375, 0])}
      {part(0.9, 0.3, 0.9, '#e8e4d8', [0, 0.1, 0.9])}
    </group>
  )
}

function Bed({ k }) {
  const g = useRef(),
    broken = useRef(false)
  const [col, sx, sz, name] = TEAMS[k]
  const by = TEAMS[(k + 1) % 4]
  useFrame(({ clock }, dt) => {
    const { l } = phase(k, clock.elapsedTime),
      down = l >= 11 && l < 15
    if (down !== broken.current) {
      broken.current = down
      useStore.setState((s) => ({ beds: s.beds.map((v, i) => (i === k ? !down : v)) }))
      if (down) {
        say(`${name} bed was destroyed by ${by[3]}!`, by[0])
        for (let n = 0; n < 12; n++)
          bursts.push({ x: sx * 24 + 0.5, y: 1.2, z: sz * 24, col: n % 2 ? col : '#ffffff' })
      }
    }
    const s = g.current.scale.x + ((down ? 0.0001 : 1) - g.current.scale.x) * (1 - Math.exp(-12 * dt))
    g.current.scale.setScalar(s)
  })
  return (
    <group ref={g} position={[sx * 24 + 0.5, 0.5, sz * 24]}>
      <mesh position={[-0.5, 0.3, 0]} castShadow>
        <boxGeometry args={[1, 0.6, 1]} />
        <meshStandardMaterial color={col} />
      </mesh>
      <mesh position={[0.5, 0.3, 0]} castShadow>
        <boxGeometry args={[1, 0.6, 1]} />
        <meshStandardMaterial color="#f2efe6" />
      </mesh>
    </group>
  )
}

function Bursts() {
  const ref = useRef()
  const o = useMemo(() => new THREE.Object3D(), [])
  const c = useMemo(() => new THREE.Color(), [])
  const pool = useMemo(
    () => Array.from({ length: 48 }, () => ({ life: 0, p: new V(), v: new V(), col: '#fff' })),
    [],
  )
  useFrame((_, dt) => {
    while (bursts.length) {
      const b = bursts.shift(),
        q = pool.find((x) => x.life <= 0)
      if (!q) break
      q.life = 1
      q.col = b.col
      q.p.set(b.x, b.y, b.z)
      q.v.set((Math.random() - 0.5) * 7, 4 + Math.random() * 5, (Math.random() - 0.5) * 7)
    }
    pool.forEach((q, i) => {
      if (q.life > 0) {
        q.life -= dt
        q.v.y -= 16 * dt
        q.p.addScaledVector(q.v, dt)
      }
      o.position.copy(q.p)
      o.scale.setScalar(q.life > 0 ? 0.28 * q.life : 0)
      o.updateMatrix()
      ref.current.setMatrixAt(i, o.matrix)
      ref.current.setColorAt(i, c.set(q.col))
    })
    ref.current.instanceMatrix.needsUpdate = ref.current.instanceColor.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[null, null, pool.length]} frustumCulled={false}>
      <boxGeometry />
      <meshBasicMaterial />
    </instancedMesh>
  )
}

// Resource generators: iron and gold on every island, diamonds and emeralds in the middle.
function Generators() {
  const ref = useRef()
  const o = useMemo(() => new THREE.Object3D(), [])
  const items = useMemo(() => {
    const out = TEAMS.flatMap(([, sx, sz]) => [
      [sx * 24 - 2, sz * 24 + 3, '#e6e6ee'],
      [sx * 24, sz * 24 + 3, '#ffcc33'],
    ])
    return out.concat([
      [5, 5, '#3de8e0'],
      [-5, -5, '#3de8e0'],
      [5, -5, '#35d070'],
      [-5, 5, '#35d070'],
    ])
  }, [])
  useLayoutEffect(() => {
    const c = new THREE.Color()
    items.forEach((it, i) => ref.current.setColorAt(i, c.set(it[2]).multiplyScalar(2.2)))
    ref.current.instanceColor.needsUpdate = true
  }, [items])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    items.forEach((it, i) => {
      o.position.set(it[0], 2 + Math.sin(t * 2 + i) * 0.2, it[1])
      o.rotation.set(0.4, t * 2 + i, 0)
      o.updateMatrix()
      ref.current.setMatrixAt(i, o.matrix)
    })
    ref.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[null, null, items.length]} frustumCulled={false}>
      <boxGeometry args={[0.55, 0.55, 0.55]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  )
}

/** The 3.05 block reach limit, drawn on the floor around the victim. */
function ReachRing() {
  return (
    <mesh position={[1.5, 0.52, 0]} rotation-x={-Math.PI / 2}>
      <ringGeometry args={[3.0, 3.08, 96]} />
      <meshBasicMaterial color={[3, 1.6, 0.6]} toneMapped={false} />
    </mesh>
  )
}

export default function Scene() {
  const world = useMemo(buildWorld, [])
  const small = matchMedia('(max-width: 800px)').matches
  const low = useStore((s) => s.lowGfx)
  const [auto, setAuto] = useState(() => (navigator.hardwareConcurrency <= 4 ? 1 : 0))
  const tier = low ? 2 : auto // 0 full, 1 lower resolution, 2 no shadows or bloom
  const dpr = tier >= 1 || small ? 1 : 1.25
  return (
    <Canvas
      flat
      shadows={!small && tier < 2}
      dpr={dpr}
      camera={{ fov: 50, near: 0.1, far: 600, position: [13, 8.5, 19] }}
      gl={{ antialias: false, powerPreference: 'high-performance' }}
      eventSource={document.getElementById('root')}
      eventPrefix="client"
      style={{ position: 'fixed', inset: 0 }}
    >
      <fog attach="fog" args={[HAZE, 55, 260]} />
      <hemisphereLight args={['#8f86d6', '#4a2c45', 0.9]} />
      <directionalLight
        color="#ffbf86"
        intensity={2.6}
        position={[-60, 55, -70]}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
        shadow-camera-left={-36}
        shadow-camera-right={36}
        shadow-camera-top={36}
        shadow-camera-bottom={-36}
        shadow-camera-near={1}
        shadow-camera-far={300}
      />
      <CameraRig />
      <Sky />
      <Voxels list={world} />
      <Clouds />
      <Fighter x={-1.54} face={Math.PI / 2} shirt="#e0453a" suspect />
      <Fighter x={1.5} face={-Math.PI / 2} shirt="#3f7bff" />
      <ReachRing />
      <Bridges />
      <Bursts />
      <Generators />
      {[0, 1, 2, 3].map((k) => (
        <group key={k}>
          <Runner k={k} />
          <Bed k={k} />
        </group>
      ))}
      <Core />
      <Tokens />
      <PerformanceMonitor
        bounds={() => [45, 200]}
        iterations={3}
        onDecline={() => setAuto((t) => Math.min(2, t + 1))}
      />
      {tier < 1 && (
        <Sparkles count={60} scale={[40, 25, 40]} size={3} speed={0.3} color="#ffd9a0" position={[0, 8, 0]} />
      )}
      {tier < 2 && (
        <EffectComposer multisampling={0} disableNormalPass>
          <Bloom intensity={0.9} luminanceThreshold={1} luminanceSmoothing={0.15} mipmapBlur radius={0.7} />
          <Vignette offset={0.25} darkness={0.55} />
        </EffectComposer>
      )}
    </Canvas>
  )
}
