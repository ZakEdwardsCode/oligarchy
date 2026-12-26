<h1 align="center">Oligarchy</h1>

<p align="center"><a href="https://oligarchy-rb0y3l-preview.freebuff.site/"><img src="docs/images/banner.webp" alt="The Oligarchy campus" width="100%"></a></p>

<p align="center"><b>An AI data-centre tycoon game where the engineering is real.</b></p>

<p align="center"><a href="https://oligarchy-rb0y3l-preview.freebuff.site/">▶ Play the demo</a> &nbsp;·&nbsp; <a href="docs/data-center-research.md">Research notes</a> &nbsp;·&nbsp; <a href="docs/component-visual-reference.md">Component guide</a></p>

Start with one pilot rack of H100 GPUs and grow a 30 MW campus of liquid-cooled Vera Rubin NVL72 racks. Every GPU you add needs power, makes heat, uses water and fills network ports, so the fun is in finding the next bottleneck before it finds you.

The whole map is drawn in code on a canvas. There are no image files in the game.

## What makes it different

- **Real equipment, not generic boxes.** Every component is drawn as the thing it represents: lattice pylons, oil-filled transformers with radiators and bushings, metal-clad switchgear, acoustic generator containers, bunded fuel tanks, UPS cabinets, 800 VDC busway, centrifugal chillers, cooling towers, CDUs, water tanks, a glass NOC, a security gate, a loading dock and more.
- **GPU racks look like GPU racks.** Dark graphite cabinets with model-specific hardware and accents: H100 gold, H200 orange, MI300X ruby, B200 green, GB200 teal, GB300 blue and Vera Rubin violet. Rack-scale systems show 18 compute trays, power shelves, NVLink spines and liquid-cooling manifolds.
- **Systems that actually connect.** GPUs raise power, heat, water and fabric demand. Transformers, UPS, cooling towers, CDUs, water supply, network ports and staff all become real bottlenecks. PUE and WUE move as you add equipment.
- **Learn while playing.** 45 Field Guide entries, real component specs, sourced research and trade-offs explained in plain language.
- **Long tycoon progression.** Seven stages from Pilot Hall to Oligarchy, five cutaway halls, 160 rack slots, 36 catalog objects, 91 object upgrade tiers, 5 global infrastructure cards, 6 certifications, 12 contract templates and 7 AI model tiers.
- **Plays on your phone.** Touch pan and pinch zoom, responsive bottom sheets and a compact HUD. Saves live in your browser's local storage.

## Screenshots

| | |
|---|---|
| ![Fresh campus](docs/screenshots/01-start.jpg) | ![Power yard](docs/screenshots/02-power.jpg) |
| **Start:** one pilot rack and a small power yard | **Power:** grid interconnect, substation, switchgear, transformers, generators and fuel farm |
| ![Cooling yard](docs/screenshots/03-cooling.jpg) | ![Halls](docs/screenshots/04-halls.jpg) |
| **Cooling:** chillers, towers, fluid coolers, CDUs and water treatment | **Halls:** cutaway data halls with mixed GPU generations |
| ![Hall close-up](docs/screenshots/05-halls-closeup.jpg) | ![Front of campus](docs/screenshots/06-front.jpg) |
| **Close-up:** dark GPU racks, trays, manifolds and hall infrastructure | **Front:** NOC, loading dock, security gate, meet-me room, parking and plaza |
| ![Flow overlay](docs/screenshots/08-flows.jpg) | ![Mobile](docs/screenshots/09-mobile.jpg) |
| **Flows:** grid, cooling, warm return, water, fiber and 800 VDC paths | **Mobile:** touch controls and a responsive layout |

## Run locally

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # type-check and production build
npm run preview  # serve the production build on port 3000
```

No backend, accounts or external assets. Saves live in this browser's `localStorage`.

## How to play

- **Goal:** complete the stage goals from Pilot (Stage 1) to Oligarchy (Stage 7). Each stage unlocks new halls, GPU models, cooling and contracts.
- **Map:** drag to pan, scroll or pinch to zoom. Use the camera chips (Pilot, Power, Cooling, Halls, Front, Overview) or the zoom buttons. Click any building or rack to inspect it.
- **Racks:** click a rack slot to add H100/H200/MI300X/B200 nodes, install a GB200/GB300/Vera Rubin rack-scale system, retrofit or decommission. Halls can be bulk-filled in one action.
- **Build:** click dashed pads to build halls, substations, transformers, UPS, switchgear, cooling towers, CDUs, CRAHs, water storage, fiber, NOC, security and more. Each object has upgrade tiers with real trade-offs.
- **Contracts:** sign offers in the Contracts panel. They reserve GPUs, pay monthly and raise reputation, but add power, cooling and staff load.
- **Flows:** toggle the flow overlay to see grid, cooling, warm return, water, fiber and 800 VDC paths.
- **Field Guide:** 45 entries explain every component, GPU and concept, with sources. Entries unlock as you build and operate equipment.
- **Operations:** manage staff, incidents, fuel, water and maintenance. Staffing can be automatic or manual.
- **Stage panel:** shows every requirement for the next stage and what is still missing.
- **Settings:** profiles (up to 3 local saves), export/import JSON, reset progress, reduce motion, fast test mode and sound.

## Component art system

The map is a procedural Canvas 2D diorama. There are no external images or fonts.

- `src/map/art/detail.ts` is the shared realism toolkit: material palette, gradient faces, metal boxes, vents, radiator fins, hazard bands, pipes, cable trays, glass curtain walls, doors, containers, concrete pads, gauges, insulators, nameplates and contact shadows.
- `src/map/art/power.ts` draws grid, substation, switchgear, transformers, EPMS, generators, fuel farm, BESS, UPS, 800 VDC and fabric core.
- `src/map/art/cooling.ts` draws chillers, cooling towers, water supply/storage/treatment, fluid coolers, heat reuse, CDU plant and thermal storage.
- `src/map/art/support.ts` draws the fab lab, solar field, training center, NOC, loading dock, security gate, meet-me room, parking, plaza, retention pond and immersion lab.
- `src/map/art/halls.ts` draws the cutaway halls, raised floors, aisles, CRAH units, CDUs and overhead infrastructure.
- `src/map/racks.ts` draws the GPU rack sprites, including node racks, rack-scale systems, empty slots and work-in-progress overlays.
- `docs/component-visual-reference.md` collects real-world visual references and design cues for every component group.

Non-hall objects and racks are cached as high-resolution offscreen sprites. Halls, particles, flows and ambient actors draw live.

## Simulation highlights

- 36 catalog objects, 91 object upgrade tiers, 5 global infrastructure cards and 6 certifications.
- 7 GPU models with real memory, power, cooling and interconnect figures, from H100 SXM to Vera Rubin NVL72 (227 kW, 216 TB/s NVLink 6).
- 36×30 isometric campus with 5 cutaway halls and 160 rack slots; the late-game campus holds 10,880 GPUs and about 31 MW IT load.
- Interdependent PUE, WUE, power, heat rejection, water, fabric ports, staff and model-training systems.
- 12 contract templates, random incidents gated to Stage 2+, 7 AI model tiers and 7 progression stages.
- Autosave every 5 seconds, local profiles, export/import and a full reset that keeps identity and settings.

## Project structure

```text
src/
  game/        simulation, catalog, upgrades, contracts, persistence, store
  map/         renderer, camera, layout, ground, primitives and component art
    art/       power, cooling, support, halls, racks and the detail toolkit
  ui/          HUD, drawers, onboarding, panels, modals and styles
docs/
  data-center-research.md          sourced research dossier (1,700+ lines, 172 sources)
  component-visual-reference.md    real-world visual cues for each component
  architecture-contract.md         module ownership and data flow
  screenshots/                     browser captures from the build
site/          static-asset Worker manifest for Cloudflare/Freebuff Sites
```

## Research and design docs

- [`docs/data-center-research.md`](docs/data-center-research.md) — sourced research covering GPUs, power distribution, cooling, water, networking, economics, regulation and game design.
- [`docs/component-visual-reference.md`](docs/component-visual-reference.md) — real photos, datasheets and visual cues for GPU racks, electrical gear, cooling plant and site buildings.
- [`docs/architecture-contract.md`](docs/architecture-contract.md) — module ownership, shared types and data flow.

## Stack

React 19, TypeScript, Vite, Canvas 2D for the diorama, DOM/CSS for the interface, and `lucide-react` icons.

## License

[MIT](LICENSE). Oligarchy is an educational, fan-made game. It is not affiliated with or endorsed by NVIDIA, AMD, or any equipment vendor. Product names are used only to describe real-world hardware and operating concepts.
