# Chota Jungle — Interactive 3D Indian Animals & Birds World

A vibrant, kid-friendly 3D web game for children aged **3 to 10** built with **Vite + React + TypeScript + Tailwind CSS + Three.js + Web Audio API**, with zero external binary asset dependencies (all 3D wildlife models, living Indian habitats, weather layers, food items, and bioacoustic animal calls are generated procedurally).

## Playable Indian Wildlife Friends
1. **Shera (Indian Pariah Dog / *INDog*)** — Sunlit Indian Village Courtyard (*Neem tree, charpai, matka, marigolds*)
2. **Gaju (Indian Elephant / *Haathi*)** — Kerala / Kaziranga Riverbank (*bamboo groves, coconut palms, animated lotus river*)
3. **Raja (Bengal Tiger / *Baagh*)** — Jim Corbett / Sundarbans Sal Forest (*sunbeams, tall elephant grass, forest stream*)
4. **Mayur (Indian Peacock / *Mor*)** — Royal Monsoon Banyan Garden (*banyan aerial roots, carved sandstone chhatri, lotus pond*)
5. **Mitthu (Rose-Ringed Parakeet / *Tota*)** — Indian Mango & Guava Orchard (*mossy perch branch, mangoes & guavas*)
6. **Chintu (Indian Rhesus Macaque / *Bandar*)** — Heritage Hampi Temple Banyan Steps (*carved granite pillars, hanging bells, bougainvillea*)

## Key Features
- **Direct Talking (Talking Cactus / Talking Tom Mode):** Zero-latency Web Audio PCM capture with live voice equalizer; animals listen attentively and repeat your words clearly in their own species voice, with an optional **+Reply** mode in English & Hindi.
- **Bioacoustic Sound Lab:** 18 procedurally synthesized animal & bird vocalizations (barks, trumpet, infrasonic rumble, tiger roar & *prusten* chuff, peacock call & feather rattle, parakeet squawk & whistle, monkey chatter & whoop).
- **English & Hindi Voices (`EN / हिंदी`):** One-tap language switch for names, speech bubbles, Sound Lab explanations, food reactions, Discover facts, and speech synthesis.
- **Interactive Feeding, Petting, Weather & Dance:** Right-side feeding drawer (or compact mobile strip), 3D raycast petting/tickling, 4 weather modes (Sunny, Sunset, Monsoon, Night with fireflies), Indian folk dance rhythm, and PNG postcard snapshots.
- **Mobile, Tablet & Laptop Ready:** Safe-area responsive layout, 2-finger pinch-to-zoom, 1-finger orbit, and graphics quality presets (`High / Balanced / Eco`).

## Local Development
```bash
npm install
npm run dev
```

## Production Build
```bash
npm run build
```
Output is written to `dist/`.

## Free Public Hosting (HTTPS unlocks microphone access on phones & laptops)
- **Vercel:** Import this repository at [vercel.com](https://vercel.com) → Build Command `npm run build`, Output Directory `dist` → Deploy.
- **Netlify:** Import this repository at [app.netlify.com](https://app.netlify.com) → Build Command `npm run build`, Publish Directory `dist` → Deploy.
- **Cloudflare Pages:** Connect this repository at [pages.cloudflare.com](https://pages.cloudflare.com) → Preset `Vite` (`npm run build`, `dist`).
