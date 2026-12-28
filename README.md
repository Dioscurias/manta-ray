# Manta Ray

Independent source repository and Vercel deployment.

Run `npm ci`, then `npm run dev`. Use `npm test`, `npm run build`, and `npm run preview` for validation.

Manta Ray owns the lab pages, project data, branding, opening film and gameplay promotional footage. Speedster runs at https://speedster-game.vercel.app and is embedded on `/projects/speedster/play`. Configure `VITE_SPEEDSTER_ORIGIN` to use another game host.

Production: https://manta.bet

The home and project index group entries into Video Games, Intelligence Tools, and Blockchain (collection id `crypto`). Set each entry's `collection` in `src/data/projects.ts`; labels and order live in `src/lab/project-model.js`. Existing detail and play routes remain independent of collections, so games and tools can move to their own sites later.

The upcoming token entry is a placeholder, with no ticker, chain, launch date, or purchase link announced. Replace its verified details when available.

Repository: https://github.com/Dioscurias/manta-ray

Bizarre Frontier is listed at `/projects/bizarre-frontier` and runs directly at `/games/bizarre-frontier/index.html?mission=ledger`. Its deployable snapshot lives in `public/games/bizarre-frontier/`. Update that snapshot from the Bizarre Frontier project's `dist/` when releasing game changes.

VECTOR is a standalone WebGL 2 flight simulator at /games/vector/index.html. Its listing is /projects/vector. The HTML, simulation source, Three.js runtime and assets live in public/games/vector. Use the Vite server or an HTTP server to play. Press Esc to open the flight deck and H for controls.

Redline Coast plays at `/redline-coast`. `vercel.json` proxies that path to the separate `redline-coast` Vercel project, so the game deploys from its own repository. Its listing footage is `public/brand/redline-coast-gameplay.mp4`.

Frostline runs at /frostline from public/games/frostline: `index.html` (markup, styles, loading screen), `game.js` (the game), `rider.js` (rider meshes, from CC0 MakeHuman data), `three.js` (minified r180) and `assets/` (WebP textures, Inter Tight, Barlow Condensed). Write on-screen prompts with `put(id, "[F] Open door")` so they get key caps. Terrain ahead of the rider is built in small slices by `pump()`; keep heavy work inside `later()` jobs so it does not stall a frame. `fitDetail()` lowers the render resolution when the frame rate drops.
