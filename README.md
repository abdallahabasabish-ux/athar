# أثر — Athar

«أثر» (Athar) — a premium Arabic Islamic digital tasbeeh: a realistic 3D gold sphere that jumps with every dhikr, five adhkar with full diacritics, exact counting, local statistics, and a fully offline installable PWA.

## Stack

- React 19 + TypeScript + Vite
- three.js via @react-three/fiber + @react-three/drei (PBR gold, generated environment, contact shadow)
- Custom bounce physics (`src/physics/bounce.ts`), no physics engine
- Web Audio API graph for voice + ambient layer (`src/audio/engine.ts`)
- IndexedDB for statistics (`src/storage/`), localStorage for settings and session counts
- Hand-written service worker generated at build time (`src/pwa/sw-template.js`)
- Fonts self-hosted (Amiri for the dhikr text, Tajawal for UI), no runtime CDN

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm run typecheck  # tsc --noEmit
npm run build      # production build into dist/ (also emits dist/sw.js)
npm run preview    # serve the production build on :4173
```

## Deploy

The app is a static site. Upload the contents of `dist/` to any static host (Netlify, Vercel, Cloudflare Pages, GitHub Pages, nginx) served from the domain root. Requirements:

- HTTPS (service workers and installability need it; `localhost` is exempt).
- Serve `index.html` for `/` — no SPA rewrite is needed because routing is hash based (`#/stats`).
- Do not cache `sw.js` aggressively; every build emits a new one with a new version string.

No server, no database, no API keys.

## Structure

```
src/
  3d/            (three/) sphere scene, textures, WebGL fallback
  physics/       bounce + squash-and-stretch model
  audio/         manifest (sources + licences), Web Audio engine, tempo mapping
  counter/       session state: per-dhikr counts, undo, reset, targets, speed ramp
  stats/         date helpers, aggregation, SVG charts, useSummary
  storage/       IndexedDB layer, batched stats repo, settings
  ui/            layout, icons, controls, modal, splash, install banner, providers
  pages/         Home, DhikrSelect, Stats, History, Settings
  pwa/           service-worker template + registration
public/
  audio/voices/default/*.m4a   five recitations
  audio/adhkar/*.m4a           morning and evening adhkar (full sets)
  audio/ambient/*.m4a          three looped background sounds
  fonts/                       self-hosted woff2
  icons/                       PWA icons
tools/
  shots.mjs                    headless Chrome driver used for the screenshots
```

## Audio manifest and licences

`src/audio/manifest.ts` is the single source of truth. Every playable file has its path, duration, source and licence next to it.

Every track ships as **AAC/M4A first with Ogg/Opus as a fallback**. iOS Safari cannot play Ogg at all, so AAC is the primary format; the manifest lists both and the engine asks the browser which formats it supports before ordering the attempts.

| File | What it is | Source / licence |
| --- | --- | --- |
| `voices/default/*.m4a` + `*.ogg` (5) | Recitations of the five adhkar, 2.25–3.35 s | Original recordings made for this project. No third-party rights. |
| `adhkar/morning.m4a` | Morning adhkar, 19:10 | archive.org item [`adkar_sabah_masae_safar`](https://archive.org/details/adkar_sabah_masae_safar), file `adkar_affassi_assaba7.mp3`, recitation by Mishary Rashid Alafasy. Re-encoded to mono AAC 64 kbps. |
| `adhkar/evening.m4a` | Evening adhkar, 21:39 | Same item, file `adkar_affassi_lmasae.mp3`. Re-encoded to mono AAC 64 kbps. |
| `ambient/rain.m4a` | 90 s loop of light rain in a forest | [aporee_43527_49569](https://archive.org/details/aporee_43527_49569), Public Domain Mark 1.0. Cut to a loop, mono AAC 64 kbps. |
| `ambient/rain-thunder.m4a` | 90 s loop of summer rain with thunder | [aporee_41035_46829](https://archive.org/details/aporee_41035_46829), Public Domain Mark 1.0. Cut to a loop, mono AAC 64 kbps. |
| `ambient/crickets.m4a` | 41 s loop of night crickets | [aporee_19048_22092](https://archive.org/details/aporee_19048_22092), Public Domain Mark 1.0. Mono AAC 64 kbps. |

There is a second voice set (`reciter`) and a second ambient slot (`nasheed`) declared in the manifest with no files. Both are disabled in the UI and documented, so a human reciter or a licensed nasheed can be dropped in by adding the file and filling in `licence`/`source`. Nothing plays that is not declared there.

If a file is missing, the app does not fake it: the counter, haptics and visuals keep working, and the home screen says there is no recording for that dhikr while settings lists the missing files.

### Checking audio on a real device

Settings → «اختبار الصوت على هذا الجهاز» decodes the five recitations and the background sound inside the current browser and reports how many work, which format was used, and whether the browser claims AAC and Ogg support. Use it on an iPhone to confirm sound before publishing.

## Behaviour details

- **One count per tap.** The tap target is a single `<button>`; clicks (pointer, touch, Space/Enter) each add exactly one. Verified 12 rapid clicks → 12.
- **Speed follows the rhythm.** `src/audio/tempo.ts` smooths the interval between taps and maps it to 1.0×–1.5×. Slow tapping stays at 1.0×, fast tapping reaches 1.5×, a pause eases back. Reset on new session, dhikr change, undo and reset. Switchable in settings.
- **No overlap.** A new tap stops the previous source (short fade) and restarts the phrase at the current rate.
- **Background sound.** Rain, rain with thunder or night crickets, looped. Own toggle and level, fades in over 2.4 s, keeps playing under an adhkar recitation held at ~14% so the words stay clear, ducks to ~34% under the counter voice, stops when the tab is hidden, and never starts before a user gesture. It plays through a media element so the iOS silent switch silences it.
- **Per-dhikr sessions.** Each dhikr keeps its own count and target; switching does not clear the others.
- **Undo** decrements the session and the day's total. **Reset** clears the counter only; recorded statistics stay.
- **Statistics** live in IndexedDB (`tasbeeh-noor`, the internal store name is kept so existing local data survives the rename): daily totals, per-dhikr totals, completed sessions, weekly blocks, streak, best day. Empty states are honest; no sample data anywhere.
- **Reduced motion** (`prefers-reduced-motion`) gives a smaller jump, no spin, no particles, no idle bob.
- **Weak/no WebGL** falls back to a CSS sphere so the app still counts.

## Known limits

- `playbackRate` raises pitch slightly as the phrase speeds up; true pitch-preserving time-stretch would need an AudioWorklet.
- Vibration is unavailable on iOS Safari; the setting degrades silently.
- The JS bundle is ~1.26 MB raw (~350 KB gzip) because of three.js; it is precached for offline use, but a lighter entry chunk is possible with route-level code splitting.
- Audio ships as AAC/M4A (primary) and Ogg/Opus (fallback). The AAC files are transcoded from the approved Opus masters, not re-recorded.

## Screenshots and motion capture

`tools/shots.mjs` drives headless Chrome over the DevTools protocol and writes the stills plus `screenshots/report.json` (the functional checks). `tools/record.mjs` records five taps and encodes `screenshots/tasbeeh-taps.mp4`.

```bash
npm run build
npx vite preview --port 4173 &
node tools/shots.mjs      # stills + checks
node tools/record.mjs     # five taps -> mp4
```

Headless Chrome in this container renders WebGL in software, so the screencast tops out at roughly 4-7 fps; the clip is retimed to the real duration and interpolated to 25 fps for viewing. On a real GPU the animation runs at 60 fps.

## Sphere look

The gold is a `MeshPhysicalMaterial` with `metalness 1`, a brushed + engraved star roughness map (0.2-0.45 range), slight anisotropy, and a generated equirectangular studio environment (`src/three/environment.ts`): a broad soft key from the top left, a warm rim from behind right, a dim bounce from below, and a cool counter-fill on the shadow side. No rectangular lightformers, so the reflection never shows a hard box, and no external HDRI, so it works offline.
