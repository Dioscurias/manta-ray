# Bizarre Frontier integration

Added MR-010 to Browser Games, with an automatically generated detail page and same-origin playable snapshot at `/games/bizarre-frontier/index.html?mission=ledger`. No iframe, external login, payment or wagering integration. Existing site routes and featured Speedster remain intact. The game retains its own Western art direction; the catalog artwork follows Manta's monochrome style. Game licenses/credits are included.

Deployment target: existing Vercel project `manta-ray`, project ID `prj_OkajAptLUJ4BFoeAR0bS672htOop`. Production deployment must use the user-requested Vercel integration once connected.

Validation: 19 Node site tests passed and Vite production build completed. Browser opened the Manta detail page and followed its Play link into the same-origin game with no captured console errors. Deployed to Vercel production and promoted to manta.bet. Deployment: `dpl_CGjMQhmJzhApCBVVReNMcbQQWvgH`; URL: https://manta-250thtw9v-dioscurias-projects-5bfdb9e6.vercel.app . Live detail and game routes both returned HTTP 200 and their expected content was verified. The official authenticated Vercel CLI was used because the installed plugin exposed skills but no callable deployment API in this session.

## Art pass

Updated the playable snapshot with a detailed timber depot, corrected texture scale, pitched roof/porch, panelled doors, detailed cover and desks, HDR sky, eroded hills, warm interior fill and shaped guard models. Guards have layered garments, anatomical face surfaces, hats, equipment, boots and animated limbs. First-person weapons have modeled hands and beveled receivers. The original gameplay collision/navigation checks remain passing; added porch posts have collision and door/cover trim follows destructible parents. The game source passes 53 tests including art/batching/color-buffer regressions.

## Mission polish

Added heading-aware objective cues, geometry-aware sketch-map routes (H), closer/facing context selection, Scout difficulty, hit flinch and headshot markers, frame-independent death transitions, visible corpse loot pouches, bounded parented surface marks, and dispatch/records props. The game source passes 58 tests. Browser completed the eastern smoke/window route, ledger pickup, return through the window, extraction and success results on Scout with no captured console errors. Standard combat is unchanged.
