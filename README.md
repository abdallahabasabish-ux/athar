# أثر · Athar

تطبيق ذكر عربي هادئ: مسبحة رقمية بكرة ذهبية ثلاثية الأبعاد تهتز مع كل تسبيحة، خمس أذكار مشكولة بالكامل، عدّاد دقيق، إحصائيات محفوظة على الجهاز، ويعمل بالكامل بدون إنترنت بعد أول زيارة.

**Athar** (أثر) is a calm Arabic dhikr app: a premium digital tasbeeh built as an installable offline PWA. A realistic 3D gold sphere reacts to every dhikr, counting is exact and undoable, and progress is kept locally on the device.

## المزايا · Features

- كرة ذهبية ثلاثية الأبعاد بفيزياء ارتداد مكتوبة يدويًا (بدون محرك فيزياء)
- خمسة أذكار بالتشكيل الكامل، مع عدّاد وهدف وتراجع وإعادة
- إحصائيات محلية (يومي/أسبوعي/شهري) بدون أي حساب أو سيرفر
- صوت اختياري: تلاوات + خلفية هادئة، كلها ملفات محلية
- يعمل أوفلاين ويُثبَّت على الشاشة الرئيسية (PWA + Service Worker)
- واجهة عربية RTL، خطوط Amiri و Tajawal مستضافة ذاتيًا، وضع ليلي

## Stack

- React 19 + TypeScript + Vite
- three.js عبر @react-three/fiber + @react-three/drei (ذهب PBR، بيئة مولّدة، ظل تلامس)
- فيزياء ارتداد مخصصة في `src/physics/bounce.ts`
- Web Audio API للصوت (`src/audio/engine.ts`)
- IndexedDB للإحصائيات، localStorage للإعدادات
- Service Worker يُولَّد وقت البناء من `src/pwa/sw-template.js`
- بدون سيرفر، بدون قاعدة بيانات، بدون مفاتيح API

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm run typecheck  # tsc --noEmit
npm run build      # build into dist/ (also emits dist/sw.js)
npm run preview    # serve the production build on :4173
```

## Deploy

النسخة المنشورة: GitHub Pages عبر GitHub Actions (`.github/workflows/deploy.yml`). التطبيق يُبنى بـ `base: '/athar/'` ويخرج مع `404.html` احتياطيًا، فيعمل على مسار المستودع مباشرة.

The published build runs from the repository subpath; `vite.config.ts` sets `base: '/athar/'`, `public/manifest.webmanifest` uses the same scope, and the build emits a `404.html` copy of `index.html`.

## Structure

```
src/
  3d/            sphere scene, textures, WebGL fallback
  physics/       bounce + squash-and-stretch model
  audio/         manifest (sources + licences), Web Audio engine, tempo mapping
  counter/       per-dhikr counts, undo, reset, targets, speed ramp
  stats/         date helpers, aggregation, SVG charts
  storage/       IndexedDB layer, settings
  ui/            layout, icons, controls, modal, splash, install banner
  pages/         Home, DhikrSelect, Stats, History, Settings
  pwa/           service-worker template + registration
public/
  audio/         five recitations + ambient bed (local files)
  fonts/         self-hosted woff2
  icons/         PWA icons
```

## Audio and licences

`src/audio/manifest.ts` is the single source of truth: every playable file has its path, duration, source and licence next to it. Ambient bed generated locally by `tools/generate-ambient.py`.

## Licence

Source published for personal use and reference. Fonts (Amiri, Tajawal) under the SIL Open Font License.
