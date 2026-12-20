# Monsoon Survivors

Low-poly 3D survivors-style web game. A kid in a yellow raincoat fights mosquitoes, frogs, rats and crabs
while monsoon water rises; lay sandbag walls to keep the home dry for 5 minutes.

- 3 maps: Village (mud hut), Town (roads and buildings, rats), River Ghat (temple steps, crabs)
- A boss in every map at 3:25: King Frog, Queen Mosquito, Crab King
- 14 upgrades: Gulel, Mosquito Bat, Coil, Flying Chappal, Lightning, Marbles, Firecracker, Umbrella,
  Gumboots, Hot Chai, Magnet, Sandbag Pile, Haldi Milk, Sweet Lassi (or turn on Auto upgrade)
- 3 stars per map, best score per map, a daily challenge with a twist

- Engine: Three.js + TypeScript + Vite
- Controls: one-finger drag (phone) or WASD / arrows (desktop); hold the sandbag button (or E / Shift) and walk to lay a wall; Space dashes; P pauses
- Languages: English and Hindi (auto, switch in pause menu)

- Heroes (Raju, Munni, Chotu), a coin piggy bank (gullak) with a shop of lasting upgrades, 3 evolutions,
  revive and double-coins offers (portal ads or coins)
- Progress is saved in localStorage, or through the CrazyGames Data module on CrazyGames

## Run
```
npm install
npm run dev      # local play
npm run build    # plain web build in dist/
```
## Demo Link
https://monsoon-survivors.netlify.app/
## Portal builds
```
VITE_PLATFORM=poki npx vite build     # dist-poki/  (adds the Poki SDK)
VITE_PLATFORM=crazy npx vite build    # dist-crazy/ (adds the CrazyGames SDK v3)
```
On Windows PowerShell: `$env:VITE_PLATFORM="poki"; npx vite build`.
Upload the folder's files to the portal (CrazyGames takes loose files, Poki takes a zip of the folder).

## Assets
All models are built in code (src/models.ts) and all sounds are synthesized (src/audio.ts).
No third-party art, fonts, sounds or CDN files are used.
