# Sentinel site

Scroll-driven marketing site for Sentinel, built with React, React Three Fiber and Vite.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # outputs dist/
```

## Structure

- `src/Scene.jsx` – the 3D world: voxel islands (one InstancedMesh), duelling fighters, the Sentinel core, packet tokens, sky shader, camera rig, bloom.
- `src/Sections.jsx` – page content and the interactive demo.
- `src/sim.js` – the simulated combat stream behind the demo (swap for real data later).
- `src/store.js` – zustand store plus the scroll → camera stage mapping.

## Waitlist

Set `VITE_WAITLIST_URL` in `.env` to an endpoint that accepts `POST {"email": "..."}`.
Until then the form says signup is not connected, rather than pretending it worked.

All numbers in the demo and the "cheater's dilemma" chart are illustrative, not measured.
