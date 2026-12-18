# Oligarchy — Data Center Research & Game Design Dossier

**Version:** 1.0 · **Research date:** 17 December 2026
**Audience:** map/rendering agent, components agent, upgrades/simulation agent, progression/UI agent, QA
**Status:** Implementation-ready design reference. This file is the single source of truth for the game's facts, numbers, map, and balance.

> **How to read the tags**
> - `[FACT]` — sourced from a public reference (URLs in §7 and inline).
> - `[DERIVED]` — arithmetic or design conclusion drawn from facts.
> - `[GAME]` — a deliberate game-balance value, not a real-world claim. Never present `[GAME]` numbers as real-world facts in educational copy.
>
> Rules for educational copy: use real equipment names and real specs where they exist; label market prices as "street estimate" or "on-demand list price"; keep game-only prices/timers clearly in the balance layer.

---

## Table of contents

0. Executive summary and design pillars
1. How to use this dossier
2. Real-world reference: anatomy of a modern AI data center
   - 2.1 Campus zones and site program
   - 2.2 The power chain
   - 2.3 The cooling and water chain
   - 2.4 AI compute, server nodes, network, storage
   - 2.5 White-space blueprint conventions
   - 2.6 Real-world benchmarks and named examples
   - 2.7 Operations, risk, staffing, and time
   - 2.8 Economics and market numbers
   - 2.9 Reality-check: avoid these mistakes
3. Visual direction: bright, minimal, 2.5D "Cities: Skylines" readability
4. Game design: Oligarchy
   - 4.1 Pillars, player fantasy, title use
   - 4.2 Time, tick, and economy model
   - 4.3 Core loop, onboarding, and learning system
   - 4.4 Progression: seven stages from Pilot to Oligarchy
   - 4.5 Contracts, demand, AI models, reputation
   - 4.6 Upgrade catalogs with exact costs, tiers, and effects
   - 4.7 Cross-effect matrix
   - 4.8 Incidents, weather, and grid events
   - 4.9 Save, local profiles, reset, and testing tools
   - 4.10 UI structure and interaction rules
   - 4.11 Balance tables and pacing checks
   - 4.12 Anti-softlock and quality rules
5. Canonical map and object catalog
   - 5.1 Grid, projection, and masterplan coordinates
   - 5.2 Object catalog (coordinates, footprints, phases, visuals, click panel)
   - 5.3 Cutaway halls and rack-slot generation
   - 5.4 Rack and GPU visual specification
   - 5.5 Connection/flow edges
6. Implementation handoff
   - 6.1 State model (TypeScript-shaped)
   - 6.2 Tick pipeline and formulas
   - 6.3 Construction, bulk actions, and notifications
   - 6.4 Persistence schema and migration
   - 6.5 Acceptance checklist against the user's request
7. Sources
8. Open questions and risks

---

## 0. Executive summary and design pillars

**Oligarchy** is a bright, minimal, single-map 2.5D data-center tycoon game played in a modern browser. The player starts with one pilot rack (16 NVIDIA H100 GPUs) in a tiny edge data center and builds a 30 MW, 10,000+ GPU AI campus. Every object on the fixed isometric map is a real component of a modern data center: grid interconnect, substation, switchgear, UPS and battery farm, diesel generators, fuel farm, chillers, cooling towers, CRAHs, CDUs, water treatment, white-space halls, GPU racks, network fabric, meet-me room, NOC, loading dock, security gate, and landscaping.

The game must feel like a modern city builder in a **fixed 2:1 dimetric (commonly called isometric) view**: bright daylight, saturated zone colors, clean matte materials, soft shadows, animated life, a miniature-diorama composition, and a quiet interface. Money is a small pill in the corner, not the main UI. The map and the objects on it are the interface.

**Six design pillars**

1. **Real machines, readable diorama.** Exact equipment names and specs drive every object and info card, but the map is an intentionally oversized, bright architectural model — not a CAD drawing. Racks are large enough to see and click; real ratios drive the numbers.
2. **Interdependence is the game.** A faster GPU is never just "more money". It adds kW, heat, water demand, and fabric ports. Every upgrade has a visible consequence somewhere else on the map.
3. **Teach by playing, not by lecturing.** Default UI stays minimal. Clicking anything gives a short, clear "what it is / real number / trade-off" card; deeper Field Guide entries unlock as concepts appear. Never punish curiosity; guide the next step.
4. **One canonical map, expanding over time.** A fixed 36 × 30 tile campus in a sunny "Lumen Valley" technology park. Pilot pad → Halls A–D → utility yards → campus. Empty pads show translucent "planned" plots with price chips, so the future is visible from the first minute.
5. **Long, compounding progression.** Seven stages, 30+ upgradeable objects, 7 GPU generations plus MI300X, 6 AI-model tiers, 12 contract archetypes, 6 certifications, and 160 rack slots. Financing grants and construction timers pace growth; late game gives 10,000+ GPUs and a 30 MW campus.
6. **Bright, calm, optimistic.** No dark theme, no neon cyberpunk, no doom. The Oligarchy wordmark stays small; the name is a wink about owning critical AI infrastructure, not a heavy narrative.

**Headline game numbers `[GAME]`**

| Item | Start | Final ("Oligarchy") |
|---|---|---|
| Map | Fixed 36 × 30 tile campus, bright diorama | Same map, fully built |
| Compute | 16 × H100 SXM in one pilot rack (20.4 kW) | 10,880+ GPUs, ~30 MW IT (Vera Rubin + GB300 NVL72) |
| Racks | 1 full/partial rack in Pilot Hall | 160 rack slots across 5 cutaway halls |
| GPU classes | H100 | H100, H200, MI300X, B200, GB200 NVL72, GB300 NVL72, Vera Rubin NVL72 |
| PUE / WUE | ~1.50 / ~0.05 L/kWh | ≤ 1.09–1.10 / ≤ 0.20 L/kWh |
| Time scale | 1 sim month = 10 real seconds at 1× (2×/4× available) | Same |
| Target session | — | 1.5–3 h at 1×; 25–50 min at 4×; endless optimization after finale |

---

## 1. How to use this dossier

- **Map/rendering agent:** §2.5, §3, §5 are mandatory. The fixed grid, object IDs, footprints, rack-slot counts, cutaway halls, palette, lighting, animation and hit-testing rules are all specified.
- **Components agent:** §2.2–2.5 and §4.6 define each object's role, tier data, badges, capacity, and visual state changes when upgraded. Clicking any object must open the Object Drawer described in §4.10.
- **Upgrades/simulation agent:** §4.2, §4.5–4.8, §4.11, §6 contain formulas, dependencies, costs, targets, and the tick pipeline. All balance numbers must live in one config file (suggested `src/game/balance.ts`).
- **Progression/UI/accounts agent:** §4.3–4.5, §4.9–4.10, §4.12, §6.4 define onboarding, stages, contracts, profiles, autosave, reset, Field Guide, and acceptance criteria.
- **Scope discipline:** the fixed 160 rack slots, 34 map objects, 7 stages, full upgrade catalog, and local profiles are the required core. Stretch items are clearly labeled "optional" (immersion basin, Kyber/Rubin Ultra, fuel cells, full weather rendering).

**Important editorial rule:** the information shown inside the game should be accurate. Real equipment names, real GPU specs and real public benchmarks may be shown as facts; `[GAME]` costs, multipliers, output rates and probabilities must remain in the simulation layer and be described as game rules, never as real vendor data.

---

## 2. Real-world reference: anatomy of a modern AI data center

### 2.1 Campus zones and site program

A modern AI data center campus is not one building full of servers. It is an industrial campus organized around three parallel systems — **power, cooling/water, and compute/network** — plus support and security. Real projects show the pattern clearly: Microsoft's Fairwater campus in Wisconsin occupies **315 acres with three buildings totaling 1.2 million sq ft**, contains **120 miles of medium-voltage underground cable and 72.6 miles of mechanical piping**, and is designed as one flat network for hundreds of thousands of GPUs ([Microsoft, Sep 2025](https://blogs.microsoft.com/blog/2025/09/18/inside-the-worlds-most-powerful-ai-datacenter)). QTS's Ashburn 1 campus fits **55 MW+** in one building on **28 acres** and offers liquid cooling ([QTS](https://q.com/data-centers/ashburn)). A 100 MW Siemens/NVIDIA/STULZ reference blueprint organizes GB300 NVL72 systems into **2,400 kW pods of 16 compute + 16 support racks**, with 42 pods, 672 compute racks, dual 110 kV feeds and 2 × 125 MVA transformers ([Siemens 100 MW blueprint](https://assets.new.siemens.com/siemens/assets/api/uuid:02d0a290-a076-4630-975a-a77d679f9b73/100-MW-AI-Hyperscale-Blueprint-for-IEC-Markets.pdf)).

**Site anatomy and relative placement `[FACT]`/`[DERIVED]`**

| Zone | What it contains | Typical relative position | Real-world sizing anchors |
|---|---|---|---|
| Utility interconnect / high-voltage yard | 69–345 kV lines, gantries, meters, main power transformers, GIS/AIS switchgear | Back/edge of site, closest to grid easement | 100 MW campus: 2 × 125 MVA 110/33 kV transformers; 34.5 kV, 2,500 A, 40 kA switchgear |
| Generator yard | Diesel gensets or gas engines, acoustic enclosures, exhaust stacks, fuel tanks, fuel polishing | Beside utility yard and electrical rooms; away from air intakes and neighbors | Cat 3516B: 2,000 ekW / 2,500 kVA standby, ~6.0–6.4 m long, ~2.3 m wide, ~2.4 m high, 14.5–18.3 t dry |
| Fuel farm | Bulk diesel tanks in concrete bund, day tanks, pumps, tanker access | Adjacent to generators; truck route from site entrance | 2 MW continuous for 24 h ≈ 12,000 L (3,170 gal); 48 h ≈ 24,000 L; add ~15% margin |
| Main electrical / UPS / battery rooms | MV switchgear, unit substations, UPS modules, Li-ion/VRLA batteries, PDUs, EPMS panels | Between utility yard and white space; often inside the main building's "gray space" | Galaxy VXL 500–1,250 kW UPS in ~1.2 m²; Eaton 9395XR 1,500 kW; 1.5–3.75 MVA unit transformers |
| Cooling plant / chiller yard | Water-cooled centrifugal chillers or air-cooled/free-cooling chillers, pumps, headers, thermal storage | Adjacent to halls, near cooling towers and water supply | Uniflair XCA 1.2–2.5 MW air-cooled/free-cooling; Trane CenTraVac 200–3,950 tons; 3 × 2,500 kW is a realistic large train |
| Heat-rejection yard | Evaporative cooling towers and/or adiabatic/dry fluid coolers with fans | Open air, downwind of intakes, away from neighbors (noise/plume) | Marley NC8412 cell: 1,200 nominal tons (5,275 kW), 4.2 × 6.8 × 5.7 m; NC8422: 2,189 tons (9,623 kW) |
| Water yard | Municipal/reclaimed water connection, storage tanks, filtration/softening/RO, blowdown treatment, fire water | Near cooling towers/fluid coolers, access for tankers | WUE 0 (dry) to ~1.8 L/kWh (evaporative tower) typical; towers can be 1.7–4 L/kWh |
| Liquid cooling plant / CDU yard | Coolant distribution units (CDUs), pumps, filters, heat exchangers, supply/return headers | Next to liquid-cooled halls; short pipe runs to halls | Vertiv XDU1350: 1,368 kW nominal at 4°C approach; CoolChip CDU 2300: 2,300 kW, 47.8 kW pump power |
| White space / data halls | Rack rows, cold/hot aisles, containment, CRAHs/fan walls, busways, cable trays, in-row CDUs | Center of campus, shortest runs to power and cooling | OCP ML spec: racks 100" H × 71" D (2,540 × 1,803 mm), cold aisle 82" (2,083 mm), hot aisle 54" (1,372 mm), 24 ft aisle pitch |
| Network core / meet-me room | Carrier cages, fiber entrance, core routers/switches, patch panels, cross-connects | Near loading dock/site entrance; diverse fiber entry paths | Dual-carrier or dark-fiber paths; the "meet-me" is where carriers hand off fiber |
| Loading dock / staging | Truck bays, docks, staging, security screening, GPU crates, spare-parts cage | Front of building; direct truck access without crossing critical yards | Rack deliveries with lift gates; heavy racks up to ~1.5 t each |
| NOC / admin / security | 24/7 operations center, EPMS/BMS/DCIM screens, offices, badge/visitor control, guard house, fence, bollards, CCTV | Front of campus near main gate, with view of entrance | 2–5 FTE for a small site; 20–50 for 50–100 MW; 4.9 FTE per 24/7 seat |
| Support / training / R&D | Training rooms, repair/burn-in lab, spares, cafeteria/plaza, parking with solar canopy | Front/side, near people entrance, separated from equipment yards | Loaded payroll example: 15 FTE ≈ $2.0M/year for a small critical facility |
| Landscape / stormwater | Retention pond, native plantings, biodiverse meadow, walking paths, tree buffer | Perimeter, especially between equipment yards and neighbors/public road | Setbacks commonly 250–500 ft, up to 1,000 ft from homes; maximum heights often 60 ft |

**Why the fixed map is laid out back-to-front.** In the isometric view, the far/top edge holds the loud, slow, exterior equipment (substation, generators, cooling towers, fuel), the bright center holds the cutaway data halls and racks, and the front/bottom edge holds people, loading, security, parking, and pond. This mirrors real campus planning: power and cooling enter from the rear/utility edge, heat is rejected at the perimeter, trucks and people enter from the front, and the high-value white space sits in the middle with the shortest utility runs.

**Real footprint ratios (for scale honesty):**
- `[FACT]` White space is much denser with liquid cooling. A modeled 12 MW hall needed ~1,070–1,290 m² of electrical support rooms against ~500 m² of white space, while direct liquid cooling compresses white space to roughly 39–45 m² per MW ([K&K Data Center Lab](https://www.kkdatasvc.com/lab/modules-and-space/electrical-support-is-2-1-2-6-x-the-white-space)).
- `[FACT]` Racks per MW: at 8 kW/rack ~125 racks/MW; 15 kW/rack ~67; 40 kW/rack ~25; 130 kW/rack ~7.7 racks/MW ([J. R. Sterling](https://julianrsterling.com/articles/how-many-racks-per-mw-data-centre)).
- `[FACT]` Land: single-storey 100 MW at 150 W/sq ft needs ~68 acres (0.68 acre/MW); two storeys ~40 acres; two-storey dense liquid AI ~26 acres ([J. R. Sterling](https://julianrsterling.com/articles/how-much-land-does-a-data-centre-need-per-mw)). AI campuses commonly use 0.7–2 acres per MW including buffers ([Invariant](https://invariant-ai.com/blog/data-center-land-acres-per-mw)).
- `[GAME]` Those ratios cannot be drawn literally while keeping individual racks clickable. **Lumen Valley is a diorama:** 1 tile ≈ 4 m at site-plan scale, but racks are drawn about 2.5–3× oversized and halls hold 4–72 clickable racks in a 5×5 to 12×5 tile cutaway. The campus represents 30 MW IT on ~36 × 30 tiles; do not claim literal dimensions for drawn objects.

---

### 2.2 The power chain

**Single-line diagram (site-level, simplified)**

```
 Utility 13.8 / 34.5 / 115 kV
        │
   [ Metering / Utility interconnect ]──(grid import, kVA limit)
        │
   [ Main substation transformers ]  (e.g. 2 × 50 MVA 115/34.5 kV, N+1)
        │
   [ MV switchgear / ring main ]  (34.5 kV, 2,500 A, 40 kA; dual bus for Tier III/IV)
        │
   ┌────┴──────────────┬──────────────────────┐
   │                   │                      │
 [Unit substations]  [Generators]          [BESS / fuel cells]
 2.5 MVA each,       Cat 3516B 2.0 MW      (optional 20–60 MWh)
 34.5→0.48 kV        + fuel farm
   │                   │ (backup / peak)
 [UPS farm]  ◄── ATS / paralleling switchgear ──► [MV bus / site backup]
 1.25–1.5 MW blocks, battery room
   │
 [PDUs / RPPs / overhead busway]  (415/480 V; 250–1250 A track busway)
   │
 [Rack PDUs]  63 A 3-phase 400/415 V ≈ 43.5 kW per strip; 100 A ≈ 69 kW
   │
 [IT PSUs]  (rack-scale: 50 V DC busbar in NVL72; future: 800 VDC facility distribution)
```

**What each element does `[FACT]`**

| Component | Real examples and specs | Role and typical ratings | Game-relevant consequence |
|---|---|---|---|
| Grid interconnect | Utility substation or dedicated feeder; 100 MW reference uses 2 × 125 MVA 110/33 kV transformers; NVIDIA DSX reference shows 34.5 kV, 2,500 A, 40 kA switchgear and ≥100 kV utility intake | Imports power; limited by utility contract, queue, transformer size and grid headroom | Hard cap on site kVA; upgrades need grid-study timers; dual feeds improve reliability |
| Main substation transformer | 20–150 MVA liquid-filled; 115/138 kV → 34.5/13.8 kV; 85–150+ week lead times in 2026; 2.5 MVA pad units ~72–100 in W × 79–99 in D × 72–87 in H, 13,340–14,500 lb with oil; 5 MVA unit ~24,600 lb | Steps transmission down to campus MV; largest lead-time item | Gate for kW capacity; long construction timer at high tiers |
| MV switchgear | Eaton VacClad-W 5–15 kV, 1,200–4,000 A, 25–63 kA; Vertiv PowerBoard up to 38 kV, 40 kA; Siemens 8DA10 30–33 kV, 2,500 A | Feeds unit substations, chillers, CDUs, generators, BESS; enables N+1/2N bus arrangements | Reliability and redundancy; required before large hall/plant upgrades |
| Unit substation transformer | 500–5,000 kVA pad/unit substation, 13.8 or 34.5 kV → 480Y/277 V (US) or 400Y/230 V (IEC); Eaton guide lists 34.5 kV, 300–3,750 kVA oil-filled units | Final MV→LV step for UPS, cooling and building loads; ~2–3 MVA blocks are typical for AI halls | Determines LV capacity; 2.5 MVA blocks scale with campus |
| UPS | Schneider Galaxy VXL 500–1,250 kW, ~1.2 m² footprint, ~97.2% double-conversion / up to 99.5–99.6% ECO; Eaton 9395P 200–1,200 kVA/kW, 97% double-conversion, 99% ESS; Eaton 9395XR 1,500 kW, >97% / >99% ESS; Vertiv Liebert EXL S1 1,000–1,200 kVA, up to 97% / 99% eco | Conditions power and carries IT load through short outages (battery typically minutes, enough to bridge to generators); Li-ion and VRLA battery options | Capacity in kW; higher tiers improve efficiency (PUE) and redundancy (N+1 → 2N); battery room visual |
| Rack PDU | APC NetShelter Rack PDU Advanced: 400–415 V, 63 A 3-phase = 43.5 kW (IEC), 100 A 3-phase = 69 kW; 32 A = 22.1 kW; horizontal/vertical 0U | Distributes power inside/near racks; metered/switched per outlet | Per-rack power budget; high-density racks need multiple 63/100 A feeds or DC busbar |
| Overhead busway | Starline T5 250–1,200 A (UL) / 1,250 A (IEC) open-channel; Starline HP 630–6,000 A; Vertiv PowerBar Track 160–1,250 A, 100% continuous, tap-offs hot-swappable | Flexible row-level power distribution for dense AI halls; reduces cable clutter and simplifies adds/moves | Hall-level upgrade; unlock for 132–250 kW racks; 800 VDC later cuts copper |
| Diesel generator | Caterpillar 3516B: 2,000 ekW / 2,500 kVA standby & mission-critical (50 Hz), 1,820 ekW prime; 485.6 L/h at 100% standby (50 Hz); 60 Hz 2,000 ekW, 497.5 L/h; 5.9–6.4 m × 2.3 m × 2.4 m, 14.5–18.3 t dry; 40 ft acoustic container options exist | Backup power; N+1 or 2N arrangements; carries full facility through grid outage | Generator capacity vs site load determines outage ride-through; fuel liters determine hours; noise/emissions |
| Fuel storage | Tier II baseline: 12 h on-site fuel for N capacity; 24–48 h common for AI campuses; 2 MW continuous at ~0.25 L/kWh = 500 L/h → 12,000 L/24 h, 24,000 L/48 h; add ~15% unusable/margin | Stores diesel for generators; tanks in concrete bund; day tanks at generators; tanker refills | `fuelHours = usableLiters / (loadKW × 0.25)`; refill events/trucks; low-fuel alerts |
| BESS | 20–60 MWh / 10–30 MW battery storage; NVIDIA documents BESS for load-swing buffering, voltage support, grid services and integrating on-site generation | Buffers GPU load swings, provides ride-through, earns grid-service revenue | +5% power capacity ride-through, ancillary revenue, lower outage risk, optional peak shaving |
| 800 VDC | NVIDIA 800 VDC architecture; OCP LVDC whitepaper; ~half the current of 480 VAC; 2 wires instead of 3–4; sidecar AC→DC racks today, native 800 VDC later | Fewer conversion stages, lower copper (up to ~34% weight savings cited), lower I²R losses | Final electrical upgrade: PUE −0.02, unlocks Vera Rubin Max-P, +25% busway headroom |
| Monitoring / EPMS / DCIM | Power meters, SCADA/EPMS, BMS, DCIM, AI optimization | Measures and optimizes power/cooling; detects anomalies and sulfur/lithium off-gassing | EPMS tiers lower PUE and outage risk; NOC upgrades reduce required staff |

**Redundancy levels `[FACT]`** — Uptime Institute Tier Standard semantics ([Uptime Institute](https://uptimeinstitute.com/tiers), [TS: Topology PDF](https://uptimeinstitute.com/uptime_assets/d60e4b92ffa912e586a68d76617c4f12c3700681477064382a03207927a1ee96-00001A.pdf)):

| Tier | Capacity components | Distribution paths | Planned maintenance | Failure tolerance | Typical annual availability |
|---|---|---|---|---|---|
| I — Basic Capacity | N | 1 | Site-wide shutdown | None; any failure can stop IT | ~99.671% (≈28.8 h/yr downtime) |
| II — Redundant Components | N+1 | 1 | Components maintainable; path not | Path failure can stop IT | ~99.741% (≈22 h/yr) |
| III — Concurrently Maintainable | N+1 | 1 active + 1 alternate | Any element/path maintainable without IT shutdown | Still exposed to an unplanned failure or operator error | ~99.982% (≈1.6 h/yr) |
| IV — Fault Tolerant | N after any failure (often 2N) | 2 simultaneously active, physically isolated | Same as III | Single failure/path interruption does not affect IT | ~99.995% (≈0.4 h/yr) |

Redundancy costs money and energy. Uptime's 2026 survey analysis found 70% of N-cooling respondents and 68% of N-power respondents had an outage in the prior three years, versus 39% (cooling) and 42% (power) for 2N ([Uptime Institute, Oct 2026](https://journal.uptimeinstitute.com/survey-findings-link-higher-redundancy-to-lower-outage-risk)). This is a core game trade-off: cheap N architecture early, N+1 for Tier III/enterprise, 2N for Tier IV/sovereign contracts.

**AI rack power reality `[FACT]`**
- A standard 42U rack is 600 mm wide × 1,200 mm deep × ~2,000 mm tall; 48U is ~2,277 mm tall ([Lenovo](https://lenovopress.lenovo.com/lp1498.pdf)). AI rack-scale systems are deeper and taller: HPE lists the GB200 NVL72 rack at **1,068 mm × 600 mm × 2,495 mm, ~3,245 lb (1,472 kg) loaded** ([HPE QuickSpecs](https://www.hpe.com/us/en/collaterals/collateral.a50009224enw.html)); Vertiv's MGX rack is 2,236 mm tall × 600 × 1,068 mm, 1,600 kg static load ([Vertiv](https://www.vertiv.com/49912c/globalassets/shared/vertiv-mgxrack_data-sheet_emea_english_sl-80496_rev0426.pdf)).
- GB200 NVL72: **132 kW nominal TDP**, ~192 kW peak electrical design power (EDPp); provision busway for 192 kW ([HPE](https://www.hpe.com/us/en/collaterals/collateral.a50009224enw.html), [Supermicro](https://www.supermicro.com/datasheet/datasheet_SuperCluster_GB200_NVL72.pdf)).
- GB300 NVL72: **135 kW TDP, up to ~142 kW max (NVIDIA) / ~155 kW peak**, 90% liquid / 10% air ([NVIDIA docs](https://docs.nvidia.com/enterprise-reference-architectures/nvl72-ai-factory/latest/components.html), [Lenovo](https://lenovopress.lenovo.com/lp2357.pdf)).
- Vera Rubin NVL72: **Max-P 227 kW, Max-Q 187 kW, MaxLPS 156 kW**, 45°C coolant inlet; 100% liquid-cooled, fanless trays ([NVIDIA Vera Rubin datasheet](https://dam-cdn.nvd.orangelogic.com/AssetLink/v5rf2icnf86o26e464tf6djn23r8ibhe.pdf), [NVIDIA hardware docs](https://docs.nvidia.com/reference-architectures/vera-rubin-nvl72-ai-factory/system-hardware)).
- OCP's next-gen ML infrastructure spec targets **8,000 lb (3,629 kg) max rack weight** on a 28" × 48" footprint, and **15,000 lb (6,804 kg)** for a rack plus power sidecar on 56" × 48"; recommended 12 ft transport aisles and 18 ft minimum ceiling for 2-busway layouts ([OCP ML Infrastructure v1.0](https://www.opencompute.org/documents/open-data-center-spec-revision-0-7-0-4-pdf/), [OCP spec v0.3](https://www.opencompute.org/documents/open-data-center-spec-version-0-30-final-pdf)).

---

### 2.3 The cooling and water chain

**Cooling topology (simplified)**

```
  IT heat (chips, memory, power supplies)
     │
  ┌──┴───────────────────────────────┐
  │ Air-cooled racks                 │ Liquid-cooled racks (DLC / immersion)
  │ hot exhaust → hot aisle          │ cold plates on GPUs/CPUs → rack manifold
  │ → CRAH / fan wall / RDHx         │ → CDU heat exchanger (tech loop ↔ facility loop)
  └──┬───────────────────────────────┘
     │ chilled water / facility water loop
  [Chilled-water pumps & headers] ── [Thermal energy storage, optional]
     │
  ┌──┴─────────────────┬───────────────────────────────┐
  │ Water-cooled       │ Air-cooled / free-cooling      │ Dry / adiabatic fluid coolers
  │ chillers            │ chillers                       │ (water only in hot hours)
  │ → condenser water   │ (fan array)                    │
  │ → cooling towers    │                                │
  └─────────────────────┴────────────────────────────────┘
     │
  Heat rejected to atmosphere (plume, fans) or recovered by heat pumps → district heat
```

**Cooling technology families `[FACT]`**

| Technology | Heat capture | Typical rack density | Typical PUE / WUE trade-off | Notes and real examples |
|---|---|---|---|---|
| Perimeter CRAC/CRAH, no containment | Room air mixing; hot/cold air short-circuits | < 10–15 kW/rack | PUE ~1.5–2.0; WUE low if air-cooled | Simple, cheap, inefficient; typical legacy enterprise |
| Hot/cold-aisle containment + CRAH/fan walls | Isolates hot exhaust from cold intake; 100% room air through cooling coils | ~15–40 kW/rack | PUE ~1.2–1.5 depending on chillers/economizer; water depends on heat rejection | ASHRAE recommends contained aisles; cold aisle ≥4 ft, hot ≥3 ft (VA CFM standard); OCP ML uses 82" cold / 54" hot with 24 ft pitch |
| Rear-door heat exchanger (RDHx) | Water-cooled coil in rack rear door captures most rack heat to facility water; 25–40+ kW/rack per door; 1.25–1.33 PUE in a 30 MW reference | Up to 40–60+ kW/rack | Shifts heat to water; lower fan energy; moderate water use | Retrofit-friendly; no cold plates; good bridge before DLC |
| Direct-to-chip liquid cooling (DLC) | Cold plates on GPU/CPU; 70–90%+ of rack heat to facility water via CDU; rest to air | 50–250+ kW/rack | PUE ~1.07–1.16; WUE varies hugely with heat rejection; warm water (45°C) + dry/adiabatic coolers can hit WUE ≤0.2 | Dominant AI approach; single-phase DTC ~43% of liquid-cooling market revenue in IEA 4E 2026 report; GB200/GB300 90% liquid; Vera Rubin 100% liquid |
| Immersion cooling | Server boards submerged in dielectric fluid; 1-phase or 2-phase; >99% heat capture claimed | High density per tank | PUE ~1.08; very low WUE if dry-cooled; high capex/fluid maintenance | Fastest-growing segment (IEA 4E); good optional late-game R&D exhibit; not required for core 160 rack slots |
| Warm-water DLC + dry/adiabatic coolers | 45°C facility water lets dry coolers work most of the year; water only during hottest hours | 130–250+ kW/rack | Schneider 100 MW modeling: 45°C vs 32°C cut WUE ~66–82%; Dallas DLC at 32°C cut on-site water ~8% and PUE ~7% vs air | Final cooling architecture in Oligarchy |

**Cooling equipment specs for game objects `[FACT]`**

| Equipment | Real model / spec | Capacity, size, power | Game role |
|---|---|---|---|
| CDU (Coolant Distribution Unit) | Vertiv Liebert XDU1350: 1,368 kW nominal at 4°C approach (2,912 kW max at 8°C), dual pumps N+1 / triple pumps N, up to 13.7 kW pump power, ~900 mm cabinet width; Vertiv CoolChip CDU 2300: 2,300 kW at 4°C, 47.8 kW pump power, 2,400 × 1,200 × 1,200 mm, 1,793 kg; Supermicro in-row CDU: 1.8 / 2.5 / 5 MW; Huawei RD01 uses TMU 360 kW (2+1) × 2 | Isolates IT tech loop from facility water. Needed for DLC; must be sized to liquid heat load with N+1 | `cdu-plant` tiers: 2×, 6×, 18×, 32× XDU1350-class units; capacity = firm 1.368 MW per active unit |
| Water-cooled chiller | Trane CenTraVac CVHE/CVHF/CDHF 200–3,950 tons; 650–910 ton CVHF representative unit ~8.3–10.8 m long × 4.1–4.7 m wide × ~4.4 m high, 10–12 t; newer CDHH up to 3,000 tons (11 MW) with up to 68°C leaving condenser for heat recovery | Large, efficient, needs condenser water + cooling towers; lower electrical use than air-cooled at large scale | `thermal-plant` tiers 2–4; base cooling overhead 0.10–0.14 for L2+ |
| Air-cooled / free-cooling chiller | Uniflair XCA oil-free centrifugal air-cooled/free-cooling 1,200–2,500 kW, EER 4.66, low-GWP refrigerant | No water; larger footprint and lower efficiency at peak versus water-cooled; free cooling in cool weather | `thermal-plant` L1 (2 × 1.3 MW N+1); avoids cooling towers early |
| Cooling tower | SPX Marley NC series: NC8407 198 tons / 870 kW; NC8412 1,200 tons (5,275 kW), 4.2 × 6.8 × 5.7 m; NC8422 2,189 tons (9,623 kW), 6.8 × 9.0 × 8.3 m; low-sound fans optional; drift as low as 0.0005% | Evaporates water to reject heat; consumes water (WUE ~1.7–4 L/kWh in evaporative mode); visible plume; noise/legionella treatment concerns | `cooling-towers` tiers: 2, 4, 8 cells; 5.275 MW per cell; needed for water-cooled chillers; WUE 1.8 → 0.65 with warm-water DLC |
| Adiabatic / dry fluid cooler | ACEEE modeling: WCC+DFC dry free cooling delivers pPUE 1.05–1.08 with WUE ≈ 0; adiabatic assist only in hottest hours gives WUE 0.094–0.142 L/kWh (~22–33M gal/yr for 100 MW); dry cooler makes water ~10–15°F above dry-bulb | Near-zero water most of the year; fans use more power in hot weather; capacity derates with ambient | `fluid-coolers` tiers: 2 × 1.3 MW, 4 × 2.5 MW, 10 × 2.5 MW; adds heat rejection + dry free cooling; key to low WUE |
| CRAH / fan-wall | Daikin Pro-W CRAH 175–500 kW per unit, width 890–3,440 mm, ~1,975 + 675 mm high; Huawei RD01 fan walls 210 kW each (4+1) | Cools room air for air-cooled racks and residual air heat from liquid halls (≈12%) | Folded into `thermal-plant` tier stats (`crahKW`) and drawn as fan walls inside halls |
| Thermal energy storage | Chilled-water storage tanks; not tied to one vendor | Buffers short cooling interruptions and reduces chiller cycling | `thermal-store` optional object; adds cooling ride-through and reduces heatwave throttling |
| Heat reuse | A2A/Qarnot Brescia liquid-cooled DC recovers heat at 65°C → district heating, 16 GWh/yr for ~1,350 apartments; Fortum/Microsoft Finland heat pumps expected to cover ~40% of 2 TWh district heat demand; Digital Realty heat pumps up to 2.5 MWth | Low-grade heat (45–65°C) needs heat pumps to reach district heat temperatures; needs a customer/network nearby | `heat-reuse` tiers 1.5 / 10 MWth; revenue, reputation, PUE credit; requires warm-water 45°C |
| Water treatment | Side-stream filtration, softening/RO, scale/corrosion inhibitors, biocide, cycles of concentration management | Raises cycles (less blowdown), protects chillers/towers, enables reclaimed water | `water-treatment` tiers cut WUE and potable-water share; required for sustainability certifications |

**Water numbers to use**

- `[FACT]` WUE is liters of water consumed on site per kWh of IT energy. Ranges: evaporative cooling towers with water-cooled chillers ~1.7–4 L/kWh; dry coolers with adiabatic assist ~0.2–1.5 L/kWh; dry/closed-loop can be ~0; liquid cooling can reduce on-site water if paired with dry heat rejection ([Schneider WP220](https://www.se.com/us/en/download/document/SPD_WP220_EN), [IEA 4E](https://www.iea-4e.org/wp-content/uploads/2026/06/EDNA-2026-LIQUID-COOLING-IN-DATA-CENTRES.pdf)). The 2023 US average modeled WUE was ~0.36 L/kWh ([LBNL 2024](https://eta-publications.lbl.gov/sites/default/files/2024-12/us_data_center_energy_usage_report_lbnl-2001637_0.pdf)). Hyperscalers report 0.14–1.15 L/kWh depending on design (Meta 0.14 in 2025; Google's fleet WUE ~1.15 L/kWh from its 2026 report data; Microsoft global 0.27 L/kWh FY25).
- `[FACT]` A 100 MW data center at 75% utilization (657 GWh IT/year) at WUE 1.8 consumes ~1,183 million liters/year (~3.24 million L/day, 856,000 gal/day); at WUE 0.05 it consumes ~33 million L/year ([J. R. Sterling](https://julianrsterling.com/articles/how-much-water-does-a-data-centre-use)). Google's Council Bluffs, Iowa site consumed ~1,346 million gallons in 2025 (~3.7M gal/day) ([Google 2026 Environmental Report](https://sustainability.google/files/google-2026-environmental-report.pdf)).
- `[FACT]` Water stress matters: US data centers directly consumed ~66 billion liters of water in 2023, mostly potable ([ELI fact sheet](https://www.eli.org/sites/default/files/files-pdf/Data%20Centers%20and%20Water%20Fact%20Sheet%20ELI%20January%202026%20(1).pdf)); water ranks second only to energy among community concerns nationally ([LBNL seminar, Oct 2026](https://energy.hawaii.gov/wp-content/uploads/2026/10/Data-Center-Energy-and-Water-Uses-and-Metrics_HI-Large-DC-WG_Hoffman_LBNL_100526.pdf)). Local moratoria and setbacks are spreading (e.g., Indianapolis moratorium through 2027; San Francisco 45-day moratorium report Nov 2026).
- `[GAME]` Model water demand as `m³/day = WUE × avgITkW × 24 / 1000`. Make water cheap in dollars (about $1.50/m³) but make **permits, drought restrictions, and community trust** the real constraints. A player who picks evaporative cooling at scale gets low PUE but faces drought events; a player who picks warm-water DLC + adiabatic/dry fluid coolers pays more capex and gets low WUE and resilience.

**PUE benchmarks to respect `[FACT]`**

| Operator / site | Reported PUE | Period | Source |
|---|---|---|---|
| Google fleet | 1.09 (best sites 1.06; e.g., The Dalles 1.06; Omaha 1.05 TTM) | 2025 | [Google 2026 Environmental Report](https://sustainability.google/files/google-2026-environmental-report.pdf) |
| Meta fleet | 1.08 | 2024 | [Meta 2025 Environmental Data Index](https://sustainability.atmeta.com/asset/2025-environmental-data-index) |
| Microsoft fleet | 1.17 | FY25 | [Microsoft 2026 Sustainability Report](https://cdn-dynmedia-1.microsoft.com/is/content/microsoftcorp/microsoft/msc/documents/presentations/CSR/2026-Microsoft-Environmental-Sustainability-Report-PDF.pdf) |
| AWS | 1.14 | 2025 | [Megawatt Index benchmark table](https://megawattindex.com/pue-benchmarks) |
| Equinix | 1.37 (2025); 1.39 (2024) | 2024–25 | [Megawatt Index](https://megawattindex.com/pue-benchmarks), [Equinix 10-K](https://www.sec.gov/Archives/edgar/data/1101239/000110123926000032/eqix-20251231.htm) |
| Digital Realty (196 MW delivered) | 1.2 | 2025 | [Megawatt Index](https://megawattindex.com/pue-benchmarks) |
| Switch | 1.18 | undated claim | [Megawatt Index](https://megawattindex.com/pue-benchmarks) |
| US industry average (modeled) | 1.4 (down from 1.6 in 2014) | 2023 | [LBNL 2024 report](https://eta-publications.lbl.gov/sites/default/files/2024-12/us_data_center_energy_usage_report_lbnl-2001637_0.pdf) |
| Schneider RD108 GB200 reference (7.392 MW IT, 400 V) | 1.10 Paris / 1.15 Singapore @ 100% load | 2026 | [Schneider RD108](https://download.se.com/files?p_Doc_Ref=RD108DSR0&p_enDocType=Application+Notes&p_File_Name=RD108DSR7-GB200.pdf) |
| Schneider RD115 Vera Rubin reference (10.414–11.408 MW IT, 480 V) | 1.12 San Francisco / 1.13 Dallas @ Max-Q | 2026 | [Schneider RD115](https://download.se.com/files?p_Doc_Ref=RD115DSR0) |

`[GAME]` Final campus target PUE ≤1.09–1.10 is therefore credible for a best-in-class warm-water liquid-cooled campus, not fantasy. The absolute floor is 1.06.

---

### 2.4 AI compute, server nodes, network, storage

**GPU specifications (real vendor data unless marked)**

| GPU | Architecture | Memory | Memory bandwidth | Max power | Interconnect | Dense low-precision compute | Street price (reported, not MSRP) | Game on-demand rate `[GAME]` |
|---|---|---|---|---|---|---|---|---|
| NVIDIA H100 SXM5 | Hopper | 80 GB HBM3 | 3.35 TB/s | up to 700 W | NVLink 4: 900 GB/s; PCIe Gen5 128 GB/s | FP8 1,979 TFLOPS dense (3,958 sparse); FP16/BF16 989 dense | ~$25.2k/GPU on HGX board; DGX H100 node ~$280k street | $4.59/GPU-hr (Lambda list; index ~$4.27) |
| NVIDIA H200 SXM | Hopper | 141 GB HBM3e | 4.8 TB/s | up to 700 W | NVLink 4: 900 GB/s | FP8 1,979 dense (3,958 sparse) | ~$31.6k/GPU on HGX; 8×HGX H200 server listings ~$319k–$468k | $5.89/GPU-hr (market index) |
| AMD Instinct MI300X | CDNA 3 | 192 GB HBM3 | 5.3 TB/s | 750 W | Infinity Fabric 4: 896 GB/s across 8; PCIe Gen5 | FP8 2,615 TFLOPS dense (5,230 sparse); FP16/BF16 1,307 dense | ~$20k/GPU estimated; 8-GPU cloud median $2.59–$3.45/GPU-hr | $3.45/GPU-hr (market median) |
| NVIDIA B200 SXM (HGX) | Blackwell | 180 GB HBM3e (192 GB max) | 7.7–8 TB/s | up to 1,000 W (HGX B200; some lists 1,200 W) | NVLink 5: 1.8 TB/s | FP8 4.5 PFLOPS dense (9 sparse); FP16 2.25 PFLOPS dense; FP4 9 PFLOPS dense | ~$35.2k/GPU on HGX; 8×B200 server listings ~$384k–$394k | $8.82/GPU-hr (market index) |
| NVIDIA GB200 NVL72 | Blackwell + Grace | 186 GB HBM3e/GPU (13.4 TB/rack) | 576 TB/s per rack (8 TB/s/GPU) | 132 kW nominal TDP per rack; ~192 kW EDPp | NVLink 5: 130 TB/s/rack; 1.8 TB/s/GPU | FP8 720 PFLOPS sparse (360 dense) per rack; FP4 1,440 sparse / 720 dense; 360 PFLOPS FP16/BF16 sparse | ~$3M+ per rack (analyst estimate) | $9.60/GPU-hr (estimate; sits between B200 and GB300) |
| NVIDIA GB300 NVL72 | Blackwell Ultra + Grace | 288 GB HBM3e/GPU (20 TB/rack) | 576 TB/s per rack (7.7 TB/s/GPU) | 135 kW TDP; 142 kW max; 155 kW EDPp | NVLink 5: 130 TB/s/rack | FP4 1,080 PFLOPS dense (1,440 sparse); FP8 720 PFLOPS sparse; FP16/BF16 360 PFLOPS sparse | ~$3.8M–$4M per rack estimated | $10.88/GPU-hr (index B300) |
| NVIDIA Vera Rubin NVL72 | Rubin + Vera | 288 GB HBM4/GPU (20.7 TB/rack) | 1,400 TB/s per rack (22 TB/s/GPU cited) | Max-P 227 kW; Max-Q 187 kW; MaxLPS 156 kW | NVLink 6: 216 TB/s/rack; scale-out 32.4 TB/s/rack | NVFP4 2,520 PFLOPS dense training (3,600 inference); FP8 1,260 PFLOPS dense; BF16 288 PFLOPS dense | Reports ~$5M–$7.8M per rack | $14.00/GPU-hr (estimate; no mature market yet) |

**Sources for GPU table:** NVIDIA H100/H200 pages ([H100](https://www.nvidia.com/en-us/data-center/h100/), [H200](https://www.nvidia.com/en-us/data-center/h200/)); [NVIDIA HGX AI Factory components](https://docs.nvidia.com/reference-architectures/hgx-ai-factory-h100-h200-b200/components); [NVIDIA GB200 NVL72](https://www.nvidia.com/en-us/data-center/gb200-nvl72); [NVIDIA GB300 NVL72](https://www.nvidia.com/en-us/data-center/gb300-nvl72); [NVIDIA GB300 components/142 kW](https://docs.nvidia.com/enterprise-reference-architectures/nvl72-ai-factory/latest/components.html) and [Lenovo GB300](https://lenovopress.lenovo.com/lp2357.pdf); [Vera Rubin NVL72 hardware docs](https://docs.nvidia.com/reference-architectures/vera-rubin-nvl72-ai-factory/system-hardware) and [datasheet](https://dam-cdn.nvd.orangelogic.com/AssetLink/v5rf2icnf86o26e464tf6djn23r8ibhe.pdf); [AMD MI300X datasheet](https://www.amd.com/content/dam/amd/en/documents/instinct-tech-docs/data-sheets/amd-instinct-mi300x-data-sheet.pdf) and [AMD MI300X page](https://www.amd.com/en/products/accelerators/instinct/mi300/mi300x.html); [Dell GPU matrix](https://www.delltechnologies.com/assetlink/doc/en-iq/poweredge-server-gpu-matrix-en-dl1h9a2-original.pdf). Price/rate sources: [GPUwerk](https://gpuwerk.com/blog/nvidia-gpu-lineup-2026), [GPUPerHour](https://gpuperhour.com/blog/nvidia-gpu-prices), [inthesingularity GPU index](https://inthesingularity.ai/trackers/gpu-compute-price-index/), [TokenWatt MI300X](https://www.tokenwatt.io/gpu-prices/mi300x.html), [Savrn MI300X](https://savrn.com/ai-index/pricing/gpus/mi300x), [Throughput H100 index](https://throughputindex.com/compute/h100/), [Lightyard Vera Rubin analysis](https://lightyard.ai/notes/vera-rubin-nvl144-2027). Note: vendor list prices are rarely public; GPU street prices move weekly. Present them as "reported estimates".

**Server nodes and racks (real configurations)**

| System | Real configuration | Power / rack role | Source |
|---|---|---|---|
| NVIDIA DGX H100 / DGX H200 | 8U; 8× H100 or H200 SXM; 2× Intel Xeon 8480C (112 cores); 2 TB system RAM; 4× NVSwitch; 8× ConnectX-7 400G (4 OSFP ports); 30.72 TB NVMe; 6× 3.3 kW PSUs; ~10.2 kW max | A 42U rack holds 4 nodes (32 GPUs) = ~40.8 kW max, plus 4U top-of-rack switches/storage. This is the standard 32-GPU H100/H200 air rack `[GAME]`. | [DGX datasheet](https://www.nvidia.com/content/dam/en-zz/Solutions/Data-Center/nvidia-dgx-h100-datasheet.pdf), [DGX user guide](https://docs.nvidia.com/dgx/dgxh100-user-guide/introduction-to-dgxh100.html) |
| HGX B200 node | 8× B200 SXM; NVLink 5; typical 8-GPU air/liquid system; ~14 kW class (game uses 14.3 kW/node = 4 nodes/rack, 57.2 kW) | 32 GPUs per 4-node rack; needs liquid assist (DLC or RDHx) at this density. | [NVIDIA HGX B200 specs](https://aicomputetracker.com/hardware/b200/), [Dell GPU matrix](https://www.delltechnologies.com/assetlink/doc/en-iq/poweredge-server-gpu-matrix-en-dl1h9a2-original.pdf) |
| AMD MI300X node | 8× MI300X OAM on UBB; 192 GB HBM3 each; 750 W each GPU (~6 kW GPUs); typical 8-GPU server ~7–8 kW total | Air-cooled 4 nodes/rack = 32 GPUs (~32 kW) `[GAME]`; strong memory capacity for inference. | [AMD MI300X platform](https://www.amd.com/content/dam/amd/en/documents/instinct-tech-docs/data-sheets/amd-instinct-mi300x-platform-data-sheet.pdf.) |
| GB200 NVL72 | 48U rack: 18× 1U compute trays (2 Grace CPUs + 4 B200 each = 72 GPUs + 36 CPUs); 9× NVLink switch trays; 6 or 8× 33 kW power shelves; 50 V DC busbar; in-rack or in-row CDU; liquid manifold | One rack = 72 GPUs, 132 kW nominal; 6–8 power shelves; 250 kW in-rack CDU or 1.3 MW in-row CDU. | [HPE QuickSpecs](https://www.hpe.com/us/en/collaterals/collateral.a50009224enw.html), [Supermicro](https://www.supermicro.com/datasheet/datasheet_SuperCluster_GB200_NVL72.pdf) |
| GB300 NVL72 | 48U: 72 Blackwell Ultra GPUs + 36 Grace CPUs, 20 TB HBM3e; 8× 33 kW shelves; 90% liquid / 10% air; 2,495 × 600 × 1,068 mm, ~3,300 lb | One rack = 72 GPUs, ~135 kW TDP, 142 kW max. | [NVIDIA docs](https://docs.nvidia.com/enterprise-reference-architectures/nvl72-ai-factory/latest/components.html), [HPE QuickSpecs](https://www.hpe.com/psnow/doc/a50009244enw.html) |
| Vera Rubin NVL72 | 72 Rubin GPUs + 36 Vera CPUs; 18 compute trays (2 Vera + 4 Rubin each); 9 NVLink switch trays; 20.7 TB HBM4; 54 TB LPDDR5X; 4× 110 kW power shelves; 45°C liquid inlet; 100% liquid | One rack = 72 GPUs, 227 kW Max-P / 187 kW Max-Q / 156 kW MaxLPS. | [NVIDIA hardware docs](https://docs.nvidia.com/reference-architectures/vera-rubin-nvl72-ai-factory/system-hardware), [datasheet](https://dam-cdn.nvd.orangelogic.com/AssetLink/v5rf2icnf86o26e464tf6djn23r8ibhe.pdf) |

**Real accelerators beyond NVIDIA (for the Field Guide, not required as playable racks):**
- AMD MI300X is included as a playable alternate node (memory-rich inference, lower capex, lower $/GPU-hr).
- Intel Gaudi 3: 128 GB HBM2e, 3.7 TB/s (PCIe) or 3.6 TB/s (OAM), 600 W PCIe / 850 W OAM, RoCE — see [Dell PowerEdge GPU matrix](https://www.delltechnologies.com/assetlink/doc/en-iq/poweredge-server-gpu-matrix-en-dl1h9a2-original.pdf). Mention in Field Guide as another open-Ethernet accelerator option.
- Google TPU Ironwood (v7) is mentioned in Google's 2026 report as ~30× more power-efficient than its first Cloud TPU; the Field Guide can note hyperscalers also design custom ASICs. Do not invent specs beyond that.

**Scale-up vs scale-out networking `[FACT]`**
- **Scale-up** is GPU-to-GPU inside one coherent domain: NVLink 4 = 900 GB/s per GPU (H100/H200); NVLink 5 = 1.8 TB/s per GPU, 130 TB/s per NVL72 rack; NVLink 6 = 3.6 TB/s per GPU / 216 TB/s per Vera Rubin NVL72 rack. This is why rack-scale systems exist: keeping 72 GPUs in one rack keeps the copper NVLink backplane short.
- **Scale-out** is server-to-server cluster networking: DGX H100 has 4× OSFP ports serving 8× ConnectX-7 at 400 Gb/s each (3.2 Tb/s per node; InfiniBand or Ethernet). NVIDIA Quantum-2 QM9700 is 1U with 64× 400 Gb/s ports / 51.2 Tb/s bidirectional throughput ([NVIDIA Quantum-2](https://www.nvidia.com/en-us/networking/quantum2), [QM97XX manual](https://networking-docs.nvidia.com/qm97x0hw/introduction)). Spectrum-4 SN5600 is 2U with 64× 800 GbE / 51.2 Tb/s ([NVIDIA Ethernet switching](https://www.nvidia.com/en-us/networking/ethernet-switching)). Quantum-X800 is 144× 800 Gb/s per switch (57.6 Tb/s for 2U Q3200, 115.2 Tb/s for 4U Q3400) and a two-tier fat tree can connect >10,000 800G NICs ([NVIDIA Quantum-X800](https://www.nvidia.com/en-us/networking/products/infiniband/quantum-x800), [manual PDF](https://docs.nvidia.com/networking/display/nvidia-q32xx-and-q34xx-xdr-800gb-s-infiniband-switch-systems-user-manual.pdf)). BlueField-3 DPU: 16 Arm cores, 32 GB DDR5, 2× QSFP112 at 400Gb/s InfiniBand or 400GbE ([NVIDIA BlueField-3 specs](https://docs.nvidia.com/networking/display/bf3dpu/specifications)).
- Real AI clusters use rail-optimized leaf-spine fabrics: each GPU gets its own 400G/800G NIC and path, and oversubscription is kept low (1:1 non-blocking for training). This is why "network" is a separate limiter in Oligarchy: adding GPUs without adding fabric ports throttles goodput.
- **Storage:** xAI states Colossus has **0.5 EB of storage** for training data/checkpoints ([xAI Colossus](https://x.ai/colossus)). Parallel NVMe file systems and object stores feed checkpoints and datasets. In Oligarchy, storage is folded into facility/network baseline; the `fabric-core` and `meet-me-room` objects represent scale-out fabric and WAN.

`[GAME]` Network abstraction: **fabric ports** = usable 400G-equivalent switch ports.
- Demand per GPU: H100/H200/MI300X = **1 port** (≈400Gb/s scale-out per GPU); B200/GB200/GB300 = **2 ports** (≈800Gb/s per GPU); Vera Rubin = **4 ports** (very high scale-out bandwidth on the 32.4 TB/s rack).
- Real switch port counts support this: QM9700 = 64×400G, SN5600 = 128×400G-equivalents (64×800G). Each `fabric-core` tier lists a usable port count after ~20% fabric overhead. This matches the real 400G → 800G progression without exposing players to 51.2 Tb/s arithmetic.

---

### 2.5 White-space blueprint conventions

**Floor plan and rack geometry `[FACT]`**

| Item | Real convention |
|---|---|
| Standard tile | Raised-floor tiles 600 × 600 mm (2 × 2 ft); floor plenum 600–760 mm (24–30 in) high if used for cooling air (ASHRAE Ch. 20) |
| Rack / cabinet | 19-inch EIA-310 rails inside a 600 or 800 mm wide × 1,200 mm deep cabinet; 42U ≈ 2,000 mm tall, 48U ≈ 2,277 mm tall; raised floor aligns 600 mm cabinets with tile grid |
| Rack payloads | Standard static rack loads 800–1,600 kg; dynamic 1,000–1,800 kg; OCP ML target up to 3,629 kg/rack and 6,804 kg with sidecar; raised floors in AI halls need much higher loading (some specify ≥21 kN/m² for 1.36 t racks) |
| Hot/cold aisle | Fronts of racks face cold aisles; fronts aligned, flush to tile edge; hot exhaust faces enclosed hot aisles. VA CFM standard: cold aisle ≥4 ft (1.22 m), hot ≥3 ft (0.91 m), 4 ft recommended. OCP ML: cold aisle face-to-face 82" (2,083 mm), hot aisle 54" (1,372 mm), transport aisle 12 ft (3,658 mm), aisle pitch 24 ft (7.3 m), clear ceiling ≥18 ft (5.5 m) |
| Common row pitch | Schneider WP144: 7-tile (14 ft) pitch is the classic compact row pair; wider pitches needed for high-density cooling. Modern AI rows need more space for manifolds, busways, CDUs and transport |
| Cable trays | Overhead trays for data/power; underfloor trays only when not blocking airflow; separate power and data; maintain bend radii; remove abandoned cable |
| Containment | Clear panels/doors at row ends and roof panels over cold or hot aisle; keeps 100% of rack air on separate paths; improves cooling efficiency and enables higher density |
| Power distribution | Overhead busway above rows with hot-swappable tap-off boxes to rack PDUs; dual A/B feeds to each rack (2N) with colored/identified whips; rack PDUs vertical 0U metered/switched |
| Cooling distribution | Overhead or underfloor chilled-water headers with isolation valves; DLC manifolds above/behind liquid racks; leak detection at tray/rack level; quick-disconnect hoses |
| Hot aisle vs cold aisle floor markings | Real floors: ESD dissipative finish, white/gray 600 mm tiles, perforated tiles in cold aisles, yellow/black hazard tape at row ends, red fire-equipment markings, green exit signs, labeled panels ("A1", "B2"), and colored pipe/valve tags. For the game: tint cold aisles aqua, hot aisles pale coral, keep floor bright white-gray, and use colored overhead lines for power/data/coolant |
| Room clearances | 6 ft (1,800 mm) clearance at one end of a row and 4 ft (1,200 mm) at the other for transit/access in OCP ML designs; 3 ft minimum working clearance around switchgear per codes; raised floor ramps or level thresholds at doors |
| Support / gray space | Electrical rooms + mechanical plant often exceed white-space area at high redundancy and high density; plan actual equipment envelopes (switchgear, transformers, UPS, batteries, chillers, CDUs, pumps, tanks) — never assume an "IT area × constant" is enough |
| Fire protection | Very early warning aspirating smoke detection (VESDA/ASD) in halls, hot/cold aisles, floor/ceiling voids; clean-agent gas (e.g., Novec 1230 / FM-200 / inert gas) or pre-action sprinklers / water mist; battery rooms need Li-ion off-gas detection and dedicated suppression. Draw red suppression cylinders, red pipes/nozzles, and hang a "VESDA" red panel inside each hall. |
| Physical security | Layered: perimeter fence/bollards → vehicle gate/guardhouse → lobby/mantrap → biometric/badge doors → data hall doors → rack locks; CCTV and 24/7 monitoring; loading dock screening; carrier meet-me room with separate cage |

**Conceptual blueprint for an AI hall (what the cutaway should evoke):**

```
┌──────────────────────────── north wall / fan-wall CRAHs ───────────────────────────┐
│  [CRAH] [CRAH] [CRAH] [CRAH]      cold aisle (perforated tiles)                      │
│  RACK A1  A2  A3  A4  A5  A6  ...  ← fronts face cold aisle                          │
│  ─────────────── hot aisle (contained, exhaust to return) ───────────────────────   │
│  RACK B1  B2  B3  B4  B5  B6  ...  ← fronts face next cold aisle                     │
│  [CDU]  (liquid loop headers run overhead to racks, return manifold above racks)     │
│  [Power busway A + B] above rows; tap-offs to each rack's dual PDUs                  │
│  [Data cable trays] above hot aisle; purple fiber trunks to hall spine              │
│  [Fire suppression cylinders + VESDA panel]  [door with mantrap/badge]               │
└──────────────────────────────────────────────────────────────────────────────────────┘
```

In Oligarchy's cutaway halls, show the floor tile grid, aqua cold aisles, coral hot aisles, rack sprites, colored overhead pipes/trays, and in-hall CDU/CRAH details — enough to read as a real data hall at a glance without simulating every tile.

---

### 2.6 Real-world benchmarks and named examples

Use these as inspiration for contract names, Field Guide entries, and late-game milestone messages. Never imply endorsement by these companies.

| Project / operator | What is real | Numbers worth using | Source |
|---|---|---|---|
| Microsoft Fairwater, Wisconsin | AI supercomputer campus; 3 buildings, one flat network for hundreds of thousands of GB200/GB300 GPUs; closed-loop liquid cooling | 315 acres, 1.2M sq ft, 46.6 miles piles, 26.5M lb steel, 120 miles MV cable, 72.6 miles piping; closed loop reuses liquid with no evaporation (initial fill ≈ 20 homes' annual use, designed 6+ years) | [Microsoft, Sep 2025](https://blogs.microsoft.com/blog/2025/09/18/inside-the-worlds-most-powerful-ai-datacenter), [Microsoft, Nov 2025](https://blogs.microsoft.com/blog/2025/11/12/infinite-scale-the-architecture-behind-the-azure-ai-superfactory) |
| xAI Colossus, Memphis | Built in a former factory; 200,000 H100 GPUs in one interconnected cluster | Groundbreaking to first training run in 122 days; doubled to 200K GPUs in 92 more days; ~150 MW grid power at Phase I full operational capability (May 2025); 0.5 EB storage; 170 PB/s memory bandwidth | [xAI](https://x.ai/colossus), [The Model Press](https://themodelpress.com/explainers/xai-colossus) |
| QTS Ashburn 1 | Two-building campus with liquid cooling | 28 acres; 55 MW+ critical in DC1; 22.5 MW+ in DC2 | [QTS Ashburn](https://q.com/data-centers/ashburn) |
| QTS Cedar Rapids | Up to 7 buildings on 612 acres; closed-loop cooling | Closed loop consumes no water for cooling; saves >48 million gallons/year per data center | [QTS Cedar Rapids](https://q.com/data-centers/cedar-rapids/) |
| Google data centers | Fleet of efficient hyperscale sites | Fleet PUE 1.09 (2025); site PUEs 1.06–1.19; WUE data published per site | [Google 2026 report](https://sustainability.google/files/google-2026-environmental-report.pdf) |
| Meta data centers | Fleet PUE 1.08 (2024); WUE 0.14 (2025); 100% clean/renewable match for 6th year | WUE down 26% YoY; 2020 WUE was 0.30 | [Meta 2026 report](https://sustainability.atmeta.com/wp-content/uploads/2026/08/Meta-2026-Sustainability-Report.pdf), [Meta data index](https://sustainability.atmeta.com/asset/2025-environmental-data-index) |
| Loudoun County ("Data Center Alley"), Virginia | Densest data-center cluster | ~233 buildings / 56.5M sq ft built or under construction (Mar 2026); existing average ~234k sq ft; new permits averaging ~339k sq ft | [Loudoun County](https://www.loudoun.gov/6408/Data-Centers-The-Loudoun-Story) |
| Siemens / NVIDIA / STULZ 100 MW blueprint | Podular 100 MW AI campus (IEC) | GB300 NVL72 at 136 kW; 2,400 kW per 16+16-rack pod; 42 pods, 672 compute + 672 support racks; 2× 125 MVA 110/33 kV; 3× 920 kW CDUs per pod (N+1); water 31/41°C; tech loop 35/45°C | [Siemens](https://assets.new.siemens.com/siemens/assets/api/uuid:02d0a290-a076-4630-975a-a77d679f9b73/100-MW-AI-Hyperscale-Blueprint-for-IEC-Markets.pdf) |
| Schneider RD108 GB200 reference | 7.392 MW IT, Tier III, 400 V, 96 racks (AI racks up to 132 kW, network up to 22 kW) | 3,424 m² total; PUE 1.10 Paris / 1.15 Singapore at 100% load | [Schneider RD108](https://download.se.com/files?p_Doc_Ref=RD108DSR0&p_enDocType=Application+Notes&p_File_Name=RD108DSR7-GB200.pdf) |
| Schneider RD115 Vera Rubin reference | 10.414–11.408 MW IT, Tier III, 480 V, 56 AI racks (up to 227 kW) + 32 network racks (up to 45 kW), 4,032 Vera Rubin GPUs | 37,391 ft²; PUE 1.12 San Francisco / 1.13 Dallas at Max-Q; 4-to-make-3 power train | [Schneider RD115](https://download.se.com/files?p_Doc_Ref=RD115DSR0) |
| A2A/Qarnot Brescia, Italy | First liquid-cooled data center connected to a city district-heating network | Recovers heat at 65°C; 16 GWh/yr clean heat ≈ 1,350 apartments; avoids 3,500 t CO₂/yr | [A2A](https://www.gruppoa2a.it/en/media/press-releases/a2a-new-green-heat-brescia-first-liquid-cooled-data-center) |
| Fortum + Microsoft, Finland | Heat pumps at two large data-center sites; excess heat to district heating | Once fully implemented, expected to cover ~40% of the 2 TWh annual district heat demand of 250,000 users in the capital region | [Fortum](https://www.fortum.com/en/media/2026/05/fortum-has-started-heat-production-two-large-data-centre-sites-finland) |
| US data-center electricity | LBNL national estimates | 176 TWh in 2023 (~4.4% of US electricity); 325–580 TWh by 2028 (74–132 GW at 50% utilization); 2025 update: 649 TWh reference case by 2030 (11.8% of US electricity, range 9.5–15.3%) | [LBNL 2024](https://eta-publications.lbl.gov/sites/default/files/2024-12/us_data_center_energy_usage_report_lbnl-2001637_0.pdf), [LBNL 2025 update](https://datacenters.lbl.gov/publications/united-states-data-center-energy-2025), [CRS](https://www.congress.gov/crs-product/R48646) |

---

### 2.7 Operations, risk, staffing, and time

**Outages and reliability `[FACT]`**
- Uptime Institute's 2026 survey: the share of operators reporting an impactful outage in the past 3 years fell to **47%** in 2026 (from 74% in 2020); power remains the leading cause (56% of those with an outage in 2026 survey said power was primary; Uptime's annual outage analysis puts power at 45% of most recent impactful outages, cooling 14%, network 11%, cyber 9%, fire/suppression ~11%) ([Uptime 2026 survey](https://datacenter.uptimeinstitute.com/rs/711-RIA-145/images/UptimeInstitute.GlobalDataCenterSurvey.2026.pdf), [Uptime annual outage analysis 2026](https://datacenter.uptimeinstitute.com/rs/711-RIA-145/images/2026.AnnualOutageAnalysis.pdf)).
- Cost: in Uptime's 2025 survey, **57% of respondents said their last major outage cost >$100,000 and 20% said >$1 million**; about 1 in 10 reported serious or severe impact ([Uptime press release](https://uptimeinstitute.com/about-ui/press-releases/uptime-announces-annual-outage-analysis-report-2026), [Coloprice summary](https://coloprice.com/guides/data-center-operations-guide)).
- **Topology matters:** 2N power respondents had 42% outage incidence vs 68% for N power; cooling 39% for 2N vs 70% for N. N+1/N+2 fall in between. This supports the game's resilience mechanic.
- **GPU fleet reliability:** Meta's Llama 3 405B pre-training on up to 16,384 H100s over 54 days had **419 unexpected job interruptions** (≈ one every 3 hours), >half from GPU/HBM faults; 47 planned interruptions; Meta reports >90% effective training time ([Llama 3 paper](https://arxiv.org/abs/2407.21783), [Third Nine summary](https://thirdnine.ai/guides/gpu-failure-rates/)). Meta FAIR clusters (16k/8k A100s, 11 months) measured 6.50 and 2.34 job interruptions per 1,000 node-days for large jobs; large-job goodput is 85–97% ([Lightyard](https://lightyard.ai/notes/gpu-cluster-sla-goodput)). This is why maintenance/spares, burn-in labs, NOC automation and checkpointing matter in real life.
- **SLAs:** 99.982% (Tier III) allows ~1.58 h downtime/year (~7.9 min/30-day month); 99.99% allows ~52.6 min/year; 99.999% allows ~5.3 min/year. Many contracts exclude scheduled maintenance and offer service credits as sole remedy ([Watt & Rack SLA guide](https://wattandrack.com/guides/colocation-sla), [Coloprice](https://coloprice.com/guides/data-center-operations-guide)).

**Staffing `[FACT]`**
- A worked example small critical facility team: 15 FTE (facility manager, 4 shift supervisors, 6 critical facilities engineers, 2 floor technicians, BMS specialist, logistics) → **~$2.0M/year loaded**, ≈$200,600 per MW of IT for a small site ([DC Build X 2026 salary map](https://dcbuildx.com/blogs/insights/us-data-center-salary-map-2026)).
- 2026 US base ranges from that report: data-center floor technician $54k–$88k; critical facilities engineer $81k–$118k; controls/BMS engineer $95k–$135k; commissioning agent $110k–$155k; loaded cost ≈1.28× base + ~10% shift/overtime.
- FTE per MW falls with scale and automation: hyperscale 0.15–0.34 direct FTE/MW; 20–100 MW AI inference 0.24–0.28 FTE/MW; 500–1,000 MW AI training 0.15–0.20 FTE/MW; a 5 GW megacampus plans ~1,000 staff (~0.20/MW) ([HAM Institute workforce analysis](https://hamminstitute.org/site-files/documents/data_center_workforce.pdf), [DC Geeks](https://dcgeeks.com/how-many-people-work-at-an-ai-data-center), [HAM Institute PDF](https://hamminstitute.org/site-files/documents/data_center_workforce.pdf)).
- 24/7 coverage: one seat covered around the clock needs ~4.9 FTE with vacation/sick/training; Uptime recommends at least 1–2 qualified operators on site at all times for Tier III/IV ([Alpha Apex](https://www.alphaapexgroup.com/blog/data-center-workforce-24-7-operations)). ~53% of operators report difficulty hiring qualified staff (Uptime 2026 survey).
- Educational takeaway: automation does not eliminate people; it changes their ratio and skill mix. Staffing shortfalls show up as human-error outages, slower incident recovery and missed SLAs.

**Construction and interconnection time `[FACT]`**
- A 50 MW hall typically takes ~18 months; JLL found 57% of projects ran ≥3 months late in 2025. A 1 GW data center typically takes 1–4 years even on sites with existing power, and longer when new generation/transmission is needed ([JLL via report](https://www.nathanrg.com/reports/ai-datacenter-power-nrg-insights.pdf), [Bain](https://www.bain.com/insights/ai-data-center-boom-can-we-build-it-if-they-come-technology-report-2026)).
- Grid interconnection is the critical path: median wait from interconnection request to commercial operation for plants coming online in 2025 was ~5 years in some queues; power-secured → energized takes ~3 years because of step-up and substation transformer lead times; JLL's 2026 average connection wait in primary data-center markets exceeds 4 years ([Houlihan Lokey data-center update, Oct 2026](https://cdn.hl.com/pdf/2026/real-estate-data-center-update-october-2026.pdf), [Nathan R.G. summary](https://www.nathanrg.com/reports/ai-datacenter-power-nrg-insights.pdf)). Transformer lead times 2026: main substation 85–150+ weeks; building service 500–5,000 kVA 40–65 weeks; indoor dry-type 20–32 weeks ([SecondWatt](https://secondwatt.com/resources/data-center-transformers)).
- `[GAME]` Compress these into **construction timers**: small retrofits 2–6 s, hall shells 18–30 s, chiller/genset trains 8–20 s, 34.5 kV yard 15–25 s, 115 kV grid upgrade 45–60 s with a "utility study" chance of +15–25 s. This keeps the real lesson (long-lead infrastructure gates growth) without making the browser game tedious.

---

### 2.8 Economics and market numbers

**Capex benchmarks `[FACT]`**
- JLL 2026 global average shell-and-core build cost: **$11.3M per MW** (2025: $10.7M; 2020: $7.7M). AI/liquid-cooled premium +7–10% (Turner & Townsend); tenant fit-out can add up to $25M/MW for AI ([Houlihan Lokey summary of JLL/T&T](https://cdn.hl.com/pdf/2026/real-estate-data-center-update-october-2026.pdf), [Nathan R.G.](https://www.nathanrg.com/reports/ai-datacenter-power-nrg-insights.pdf)).
- Cushman & Wakefield 2026 guide: **$17.6M per MW all-in** before GPUs (range $8.9M–$23.3M), +21% per MW since late 2024. Rough category shares: power infrastructure ~21% (~$3.7M/MW), core & shell + sitework ~17% (~$3.0M), contingency ~16%, cooling ~12% (~$2.1M), owner-furnished equipment ~8%, IT/network excl. GPUs ~7%, site acquisition ~7%, design/escalation ~6% ([GR1D](https://gr1d.us/insights/data-center-cost-per-mw), [Cenet summary](https://www.cenetcapital.com/blog/data-center-construction-cost)).
- Powered land in primary US markets averaged ~$584,000 per MW, up 51% YoY (Cushman & Wakefield, Sep 2026), still only ~7% of the stack ([GR1D](https://gr1d.us/insights/data-center-cost-per-mw)).
- GPUs/server fit-out dominates AI capex: at $25k–$35k per GPU and ~700–1,000 W per GPU, IT hardware can add roughly $30–45M+ per MW before networking and cooling ([GR1D](https://gr1d.us/insights/data-center-cost-per-mw); derived from GPU street prices and power).

**Revenue and rents `[FACT]`**
- Colocation: CBRE H1 2026 average asking rent in primary North American markets was **$204.69/kW-month** for 250–500 kW requirements; Northern Virginia $190–235/kW-month; CREFC's Nov 2026 primer gives **hyperscale >20 MW ~$152/kW-month + electricity**, wholesale 1–20 MW $166–178/kW-month + electricity, retail <250 kW ~$337/kW-month all-in ([Coloprice](https://coloprice.com/index/), [CREFC primer](https://www.crefc.org/common/uploaded%20files/Research/CREFC_Data_Center_Primer_Second_Edition_Nov2026.pdf), [Datacenterprices](https://datacenterprices.com/market-data.html)).
- US commercial electricity benchmarks: roughly 5.8–13¢/kWh by market; Virginia commercial ~11.7¢/kWh (EIA July 2026); Texas/ERCOT markets lower. `[GAME]` uses an all-in **$0.10/kWh** for simplicity.
- GPU cloud on-demand list prices vary widely (Dec 2026): H100 $4.59 (Lambda 8-GPU), $8.07 (CoreWeave on-demand), $5.97 (AWS Capacity Block), ~$11 (Google Cloud on-demand); index averages H100 ~$4.27, H200 ~$5.89, B200 ~$8.82, B300 ~$10.88; MI300X ~$2.59–$3.45; spot H100 ~$2.60 ([inthesingularity](https://inthesingularity.ai/trackers/gpu-compute-price-index/), [The Model Press](https://themodelpress.com/explainers/h100-rental-price), [TokenWatt](https://www.tokenwatt.io/gpu-prices/mi300x.html), [Savrn](https://savrn.com/ai-index/pricing/gpus/mi300x)).
- Throughput's Dec 16, 2026 analysis: 1 MW of H100s (~713 GPUs) at ~$2.98/GPU-hr median market rent earns ~$18.6M/year; a 3-year contract ~$11.6M/year, 5-year ~$9.5M/year, versus ~$30M/MW upfront → 3.8-year payback on a 5-year contract ([Throughput](https://throughputindex.com/compute/h100/)). Electricity is a small share of H100 revenue (~3.8% at index rate, ~5.8% at higher cost case) ([GPUSmith](https://gpusmith.com/articles/en/revenue-per-kilowatt-gpu-generation-h100-economics)). This is why GPU capex/depreciation, demand contracts and utilization dominate the business, while power/water constraints gate *growth*.

`[GAME]` **How Oligarchy converts this to play:** players buy racks and infrastructure with cash; revenue comes from GPU-hour contracts (at market-like rates) plus spot-market utilization. Electricity, staff, maintenance (0.6%/month of compute capex; 0.15%/month of infrastructure capex), bandwidth/insurance (2% of revenue) are the recurring sinks. Power/water/cooling limits clamp utilization, so growth requires synchronized infrastructure. This preserves the real lesson: **electricity is a minority of AI-cloud opex, but power availability is the #1 gate on how much compute you can operate.**

---

### 2.9 Reality-check: avoid these mistakes

1. **Don't make PUE the only metric.** A dry campus with PUE 1.15 and WUE ~0.04 can be more community-friendly than a PUE 1.10 campus drinking 3 million liters/day. Show both.
2. **Don't treat "liquid cooling" as water-free.** DLC moves heat to a CDU/facility water loop; water use depends on cooling towers vs dry/adiabatic coolers. Show the full chain.
3. **Don't call air cooling dead.** Contained air + RDHx handles 25–60 kW/rack and is a realistic bridge for H100/H200/B200 nodes; 130–250 kW rack-scale systems need liquid.
4. **Don't show 8-GPU H100 nodes as 700 W total.** Each GPU is up to 700 W; a DGX H100 *node* is ~10.2 kW for 8 GPUs + CPUs + NICs + drives. The node is the unit of power and rack planning.
5. **Don't conflate GPU generation with model quality alone.** Memory capacity (80 → 141 → 180/192 → 288 GB), memory bandwidth, NVLink domain size, network, software ecosystem and goodput all matter. Field Guide covers this.
6. **Don't make backup diesel the normal power source.** Generators are standby; they sit idle, tested monthly, burn fuel only during outages/grid events. Their visual should be mostly quiet, with fans spinning during tests.
7. **Don't ignore lead times and queues.** Transformers and grid interconnection can take years in reality; the game compresses this into build timers, not instant purchases.
8. **Don't make outage risk purely random punishment.** Risk is a function of redundancy, staffing, training, maintenance, security and fuel; show the causal chain and let the player act.
9. **Don't use dark neon "hacker" visuals.** Real data centers are clean, bright, orderly industrial facilities. Our art direction follows real facilities and modern city builders, not cyberpunk.
10. **Don't copy vendor marketing numbers uncritically.** "PUE 1.02" is usually a component/partial-load figure, not annualized whole-facility PUE; "zero water" usually means zero on-site cooling water, not zero water at the power plant. Label clearly.

---

## 3. Visual direction: bright, minimal, 2.5D "Cities: Skylines" readability

### 3.1 Camera, projection, and framing

- **Projection:** fixed orthographic **2:1 dimetric** projection (the game-industry "isometric" look), elevation ≈30°, azimuth 45°. One world tile projects to a diamond **128 × 64 px** at 100% zoom. Height rises along screen −Y. Use one projection for every object, rack, shadow, cloud and particle; never mix in perspective.
- **Coordinates:** `screenX = originX + (x − y) × 64`, `screenY = originY + (x + y) × 32 − z × HEIGHT_UNIT`. Use `HEIGHT_UNIT ≈ 58–64 px` for one tile of height at 100% zoom. Object height choices below are expressed in tiles (e.g., 1.4 tiles ≈ 80 px at 1×).
- **Camera is fixed in angle, free in position:** no rotation and no tilt (keeps all baked sprites, shadows, labels and click regions consistent). Allow drag/touch pan, wheel/pinch zoom (0.65×–2.2×), double-click to recenter, and optional smooth focus presets (Pilot, Yard, Campus overview) reached via objective chips. Clamp camera so the diorama never leaves the viewport. Default framing at start: Pilot Hall fills ~45% of the screen width, money pill and objective visible, top strip (utility/cooling yards) visible as translucent future plots.
- **Diorama presentation:** the 36 × 30 campus sits on a floating architectural-model slab with rounded clipped corners, 2.5-tile deep cutaway earth/soil edge, soft drop shadow onto a bright pastel backdrop (sky-aqua → warm-cream gradient). Add 2–3 soft low-poly cloud clusters drifting very slowly and 1–2 tiny bird silhouettes. No horizon ground plane; the diorama is the hero.
- **Depth order:** painter's algorithm by footprint depth (`x + y + footprintDepth + layerBias`), ground first, then ground decals/shadows, flat roads/pads, low objects, buildings/equipment, racks inside cutaway halls, overhead pipes/trays, foreground canopy/particles, then UI. For multi-tile objects sort by the footprint's front corner (`x + w + y + d`); keep racks and hall walls in the same sortable list so the front cutaway wall never covers racks incorrectly. Draw shadows in the ground pass before all objects so they never overlap buildings in the wrong order.
- **Lighting:** one soft warm key light from the **top-left**; ambient sky fill from the top-right; no dark shadows. Every object has exactly three visible plane tones: **top lightest, left face mid, right face darkest** (or mirrored consistently if your key is top-right; pick once and never mix). Add a subtle warm rim highlight on top-left edges and a cool sky-colored bounce on right faces. Shadow tint is cool blue-gray/teal (`#35546A` at 16–24% opacity), never pure black; contact shadow under every object at 20–26%.
- **Material feel:** matte painted architectural clay / paper-craft miniature, clean bevels, crisp vector edges, gentle 1px inner highlights. No grunge, no photo textures, no heavy noise, no black outlines. Glass is bright aqua-to-sky gradient with white diagonal reflection strips. Metal is light silver/warm gray, not gunmetal.

### 3.2 Bright color system

Use these as canonical tokens (adjust sparingly for harmony). The overall impression must be **sunny midday, saturated but not neon, lots of white/cream, minty greens, sky blues and candy-colored GPU accents**.

| Token | Hex | Use |
|---|---|---|
| Sky top / bottom | `#CBEEFF` → `#FFF6E4` | Page backdrop gradient behind diorama |
| Cloud white | `#FFFFFF` @ 70–85% | Soft drifting clouds |
| Slab edge / soil | `#F5E4C3`, `#E7C89B`, `#CDA97A` | Cutaway earth layers on diorama edge |
| Lawn light / mid / shade | `#BDEB9A`, `#A8E08A`, `#8DD07C` | Grass, tree canopies |
| Tree deep green | `#59B86B` | Tree undersides, hedges |
| Warm concrete / plaza | `#FAF6EE`, `#F3EFE7` | Sidewalks, pads, plazas |
| Road surface | `#DCD8CF` / `#D2D6D8` | Internal roads (light asphalt, never near-black) |
| Road markings | `#FFFFFF`, `#FFD15C` | Lane dashes, hazard edges |
| Water aqua / deep | `#74E2F5`, `#35C3E8`, `#1AA5D4` | Pond, tanks, tower basins |
| Wall white / shade | `#FFFFFF`, `#E9F1F5` | Building walls, equipment housings |
| Glass sky / highlight | `#93E3F7`, `#D7F7FF` | Windows, NOC video wall, server doors |
| Power yellow / amber | `#FFC83D`, `#FF9F2E` | Power accents, busway, cable trays, lightning icons |
| Cooling aqua / cyan | `#36C5E8`, `#7FE3F4` | Cold-water loop, cooling zone bands, CRAH |
| Warm-water coral | `#FF8066`, `#FFB199` | Hot aisles, 45°C return loop, heat-reuse pipes |
| Network indigo / fiber | `#5B6CFF`, `#E45BFF` | Fabric core, meet-me room, data trays, pulses |
| Water/deep blue | `#2F9BFF` | Potable water, hydrants, water UI |
| Reclaimed mint | `#4FD1A1` | Reclaimed-water pipes, sustainability |
| People/community | `#FF8E72`, `#FFB86B` | Plaza, training center, staff accents |
| UI ink / muted | `#1F2A37`, `#6B7A89` | Text, secondary labels |
| UI card / border | `#FCFAF5` @ 92–97%, `#E4E9EC` | Floating panels, pill controls |
| Success / warning / danger | `#24B47E`, `#FFB020`, `#F05D5E` | Status chips, alerts, red fire equipment |

**GPU generation accents** (used on rack top caps, front bay strips, tiny badges, map legend, UI icons — never recolor the whole hall):

| Model | Accent | Secondary cue |
|---|---|---|
| H100 SXM | Golden yellow `#FFC13B` | Warm white LEDs; classic first-generation gold cap |
| H200 SXM | Tangerine `#FF8B3D` | Deeper memory badge / double stripe |
| AMD Instinct MI300X | Ruby coral `#EE5D6C` | White chiplet-like dot motif |
| B200 SXM | Leaf green `#56C271` | Dense finned front, double-width look |
| GB200 NVL72 | Turquoise teal `#16C3B4` | Aqua+coral manifolds, 18 thin trays |
| GB300 NVL72 | Royal blue `#3F8CFF` | Gold DC busbar strip, 18 trays |
| Vera Rubin NVL72 | Violet `#8B6CFF` | Warm coral manifold, vertical blade look, 4 power shelves |
| Empty rack slot | Pale blue-gray `#DCE7EE` @ 60% | Dashed outline + soft `+` |

**Zone accent logic:** power yard = yellow pads/accents; cooling/water yard = aqua/cyan with coral return lines; data halls = white with a zone-colored fascia strip (Pilot gold, A tangerine, B leaf, C royal blue, D violet); network = indigo; people/community = coral; landscape = greens. A player should identify the zone from silhouette and color at a glance (Cities: Skylines zone readability lesson).

### 3.3 Object grammar and silhouettes

- Every object sits on a clean pad (rounded rectangle in iso, light concrete or tinted zone color) with a 20–26% ground shadow. Locked objects show a pale plot with dashed outline, low ghost silhouette, padlock icon, and a price/requirement chip; they are still clickable and open a "Plan & Build" drawer with the real-world explanation.
- Use a modular kit: shared wall/box/pad/roof/cabinet primitives + colored accent bands, roof props, pipes, fans, labels, hazard lines. Upgrade tiers visibly add modules (more genset containers, more tower cells, taller gantries, extra CDU cabinets, more battery cabinets) rather than just swapping numbers.
- Silhouette hierarchy: **tall landmarks** — grid pylons and substation gantry (3.2–4.0 tiles high), cooling towers (2.4–3.0 tiles), chiller plant (1.6–2.2 tiles), NOC/admin (2.2 tiles), halls (1.2 tiles back wall); **medium** — gensets (1.2 tiles), CDU cabinets (1.5 tiles), transformers (1.3 tiles), solar canopy (1.0 tile); **low** — tanks, water treatment, loading dock (0.8–1.4 tiles), cars, people. Hall D is the largest block and the visual climax; the north utility/cooling yards form a colorful industrial skyline behind the bright cutaway halls.
- **Halls are dollhouses:** back wall and side walls rise ~1.1–1.3 tiles with a thick zone-colored fascia stripe and big hall name/internals; the front wall is cut to a 0.15–0.25 tile curb so racks are visible; the roof is omitted except for a light portal frame/truss at the rear and hanging cable trays/pipe bridges. This cutaway is essential: the user must see dozens of racks with GPU accents from the default overview camera. At zoom 0.65×–1× show racks as crisp colored bays; at zoom >1.25× reveal more micro-detail (badges, GPU count, LEDs, tray lines, aisle labels).
- **Map details must have purpose** (SimCity/Cities lesson): every truck means a delivery, every crate means a rack being installed, every steam plume means heat rejection, every glowing pipe means flow, every walking technician ties to a staffed NOC. Avoid random clutter; keep the diorama clean.
- **Labels:** persistent text on the map is limited to small pad/hall IDs when zoomed in (e.g., "HALL B", "GRID"). Use hover chips and the right drawer for names. This keeps the map minimal and bright.

### 3.4 Animation and ambient life

Keep motion gentle, slow and readable (no flashing, no strobing):

- Cooling towers: large pale-teal fan circles rotate slowly; 2–4 soft white steam puffs rise and fade over 4–6 s (more when heat load is high).
- Air-cooled chillers/fluid coolers/genset radiators: fan blades rotate (speed proportional to load).
- Thermal plant: small aqua flow dashes travel along supply pipes; coral dashes return along return pipes; speed increases with IT load. Warm-water mode recolors the supply line from aqua to coral-gold.
- Racks: tiny LED dots blink in calm patterns (per-bay accent color); when busy, a soft sequential shimmer runs up the bays. Faulted/throttled racks show a slow amber pulse and a small warning bubble.
- Generators: idle most of the time with tiny green "STANDBY" LED; during tests/outages fans spin, exhaust shimmer rises, subtle warm glow at the stack; small fuel truck occasionally visits.
- Loading dock: a boxy pastel delivery truck arrives when a rack is being installed; crates with GPU accent tape move inside; truck leaves. Keep 1–3 vehicles max on site.
- People: 4–8 tiny stylized technicians/visitors (capsule body + round head, no faces) walk along paths between parking, NOC, halls, plaza; hard hats in yellow; purposeful routes.
- Network: magenta/indigo light pulses travel from map edge → meet-me room → halls along overhead fiber trays; power pulses (yellow) travel grid → substation → switchgear → UPS → halls. Pulses are subtle by default and stronger in "Flows" view.
- Environment: slow cloud shadows drift over the diorama; pond ripples and tiny fountain sparkle; trees have gentle 1–2 px sway; optional butterflies near the garden. Seasonal tinting is optional (spring blossom accents, deeper summer greens, golden autumn trees, pale winter light) but **never darken the scene**.
- Upgrade feedback: construction shows a small striped barrier, cone or crane, plus a circular progress ring above the object; on completion, a gentle scale-pop + sparkle + toast with the new capacity and one-line trade-off.

### 3.5 UI look and the "money is small" rule

- **Style:** warm-white rounded cards (radius 16–20 px, `#FCFAF5` at 94–97% opacity, 1 px `#E4E9EC` border, soft shadow `0 10px 28px rgba(35,60,80,0.12)`), dark slate text, generous whitespace, friendly geometric sans (prefer self-hosted/system-ui fallback: `"Manrope", "DM Sans", "Avenir Next", "Segoe UI", sans-serif`; avoid external font dependency if offline). Rounded pill buttons; category color only on icons, chips and key numbers. No dark glass, no neon glow, no skeuomorphic panels.
- **Top bar (floating, not full-width heavy):** left = subtle `OLIGARCHY` wordmark (wide tracking, 14–16 px, small hex/crown mark) + stage chip ("Stage 1 · Pilot Hall"); right = **small money pill** (coin icon + compact funds, e.g., `$1.24M`; hover/tap shows monthly net and a tiny sparkline), speed controls (`Ⅱ 1× 2× 4×`), menu button. Money is one small element among three groups, not a giant dashboard.
- **Bottom-left:** compact "Next objective" chip with a thin progress ring and one short line ("Fill Pilot Rack · 24/32 GPUs"); click opens the Stage drawer. Collapsible; disappears while the Object Drawer is open on small screens.
- **Bottom-right:** two or three small pill/circle buttons: `Contracts` (with badge count), `Field Guide`, `Flows` (toggles animated flow overlay/labels), plus a tiny alerts bell that opens the Operations log. No permanent resource dashboard.
- **Object Drawer:** right-side panel 400–440 px on desktop (slides in, glass-free warm white, map remains visible); bottom sheet at 72% height on mobile. Standard sections: header (icon, name, real model, status pill), mini cutaway/illustration, **At a glance** 3–4 stat tiles (current vs next), **How it works** (2–3 short paragraphs with real specs, numbers and source names), **Trade-offs / dependencies** chips (e.g., "+1.4 MW power", "+2,000 m³/day water", "needs Fabric L3"), upgrade cards with cost, timer, requirement chips and effect preview, and "Field note" for deeper learning. Close on Esc, X, or map click outside.
- **Operations drawer** (from alerts/menu): readable ledger of monthly revenue and costs, plus collapsible rows for Power, Cooling, Water, Network, Staff, Compliance, and Flows. No charts that dominate; simple bars and sparklines. A small "PUE / WUE / Uptime" strip lives here, not on the main HUD.
- **Typography scale:** 12/13/15/18/24/32 px. Buttons min 40 px tall (44 px touch). Numbers use tabular figures. Compact money formatting: `$12.4k`, `$3.2M`, `$1.24B`; rates as `$1.2M/mo`. Always show `+`/`−` sign for deltas.
- **Accessibility:** never encode meaning by color alone — pair GPU accents/zone colors with icons, labels and badges; contrast target ≥4.5:1 for body text; keyboard: Tab focuses map buttons/objects? At minimum, all panels/pills/buttons are keyboard accessible, Esc closes, and a "Map list" in Operations lets keyboard users pick objects. Respect `prefers-reduced-motion` (slow/stop drift, steam, camera easing).

### 3.6 Rendering architecture and performance budget

- **Recommended stack:** React + TypeScript + Vite (or equivalent). UI in DOM (fast, accessible, clean CSS); map in a single high-DPI Canvas 2D layer sized to the viewport (or SVG islands if preferred, but Canvas is better for 160 racks + particles). No external art downloads required; draw all objects procedurally as crisp vector shapes.
- **Sprite caching:** static object sprites are deterministic functions of `(objectId, tier, state flags)`; render each to an offscreen canvas at 2× device pixel ratio on first use/size change, then blit with camera transform. Dynamic overlays (fan blades, LEDs, steam, pulses, construction rings, selection/hover outlines, people, trucks) redraw per frame. Draw the diorama base, roads and static ground decals once to another cache. Hall cutaways can cache the hall shell and static trays, then draw rack sprites + dynamic glow on top.
- **Hit testing:** maintain for each clickable element a screen-space polygon or bounding quad (rack sprites are small; enlarge the hit padding to ~10 px at 1×, more at low zoom). On pointer move/click convert screen→world using the inverse isometric transform and check front-to-back for the top-most footprint; racks inside halls take priority over the hall body; empty rack slots count as "hall" or open bulk-fill. Hover shows an 800 ms tooltip chip; touch uses tap-to-preview then tap again/“Open” to select (or immediate open).
- **Performance budget:** target 60 fps on a mid-range laptop at 1440×900; ≤ 3,000 visible draw ops/frame at overview; cache all static shapes; animate only visible elements (viewport culling); cap steam puffs/particles (≤ 80 total sprites); throttle UI state updates to 4–10 Hz while canvas runs at rAF. Autosave and heavy economy updates run 2–4 times per second, not every frame (see §6.2).
- **Resize/mobile:** keep aspect framing; on narrow screens lower default zoom slightly and start centered on Pilot Hall; pinch zoom, one-finger pan; bottom sheet drawer; top bar collapses to wordmark + money + speed + menu.

### 3.7 Art do / don't checklist

| Do | Don't |
|---|---|
| Bright midday light, soft cool shadows, white/cream architecture | Dark navy UI, black outlines, neon/cyberpunk haze, night-only scenes |
| Clean vector shapes with 3-tone faces and gentle bevels | Photo textures, grunge, noise overlays, heavy gradients |
| Cutaway halls showing rows of colorful GPU racks | Opaque warehouse roofs hiding 90% of the racks |
| One fixed 2:1 projection for every object and shadow | Mixing perspective, rotated objects, inconsistent angles |
| Distinct silhouettes + accent colors per zone and GPU | Relying on tiny text labels to tell objects apart |
| Small, calm UI; richness on the map | Giant dashboards, spreadsheet-first screens, multiple floating windows |
| Purposeful motion tied to simulation state | Constant bouncing, flashing alarms, confetti storms |
| Visible empty future plots and expansion pads | Blank unusable land or objects popping in from nowhere |

---

## 4. Game design: Oligarchy

### 4.1 Pillars, player fantasy, title use

- **Fantasy:** "I started with one rack in a pilot hall; now I run a 30 MW AI campus that the region depends on." The player is a founder-operator, not a warlord. Tone is optimistic, curious, competent and clean.
- **Title usage:** `OLIGARCHY` appears as a small wordmark top-left (wide tracking, 14–16 px) and once on the subtle campus monument sign. It is not repeated on every card. No lore dumps, no villain monologue. A one-line welcome can say: *"Build the intelligence engine of a region — one rack at a time."* The final milestone is titled **"Oligarchy"** as a light wink: you now operate critical AI infrastructure at regional scale.
- **Core verbs:** click → learn → upgrade → connect the constraint → watch the map change → sign better customers → expand. Every clickable object should produce a visible change on the map when upgraded.

### 4.2 Time, tick, and economy model

**Timebase `[GAME]`**
- `MONTH_SECONDS = 10`: at 1× speed, **1 sim month = 10 real seconds**; 2× = 5 s; 4× = 2.5 s. Speeds: pause, 1×, 2×, 4×. Calendar starts **January 2027** and advances 1 month per 10 s at 1×. Seasons: Jun–Aug = summer, Dec–Feb = winter; Lumen Valley is a temperate sunny climate.
- Contracts, revenue, opex, PUE/WUE and milestones are evaluated in **months**. Construction/queue timers are in real seconds at 1× and scale with speed (timer decreases by `dtReal × speed`). This is a standard city-builder compression: fast calendar, slower visible construction.
- UI shows the month/year in the Stage drawer/menu, not prominently on the HUD.

**Compute unit model `[GAME]`**

Two rack families share all 160 rack slots:

1. **Node rack** — 42U cabinet with up to **4 nodes**, each node 8 GPUs (`units = 1..4`). One model per rack. Add a node to grow; retrofit all units to trade up.
2. **Rack-scale** — one 48U NVL72 system per slot (`units = 1`), **72 GPUs**. Replacing a node rack with a rack-scale system trades in the old units.

| Model | Architecture / memory | Form | GPUs per unit | Rack max | Max IT kW/rack (fully populated) | Capex `[GAME]` | On-demand base rate `[GAME]` | Fabric ports per GPU | Min GPU rank | Cooling requirement |
|---|---|---|---|---|---|---|---|---|---|---|
| H100 SXM5 | Hopper, 80 GB HBM3, 700 W GPU | Node, 8 GPUs | 8 | 4 units (32 GPUs) | 40.8 kW (10.2 kW/node) | Node $280k + $60k frame | $4.59/GPU-hr | 1 | 1 | Air OK (containment for full 32-GPU rack) |
| H200 SXM | Hopper, 141 GB HBM3e, 700 W GPU | Node, 8 GPUs | 8 | 4 units (32 GPUs) | 40.8 kW | Node $360k + $60k frame | $5.89/GPU-hr | 1 | 2 | Air OK (containment for full rack) |
| AMD Instinct MI300X | CDNA 3, 192 GB HBM3, 750 W GPU | Node, 8 GPUs | 8 | 4 units (32 GPUs) | 32.0 kW (8.0 kW/node) | Node $200k + $60k frame | $3.45/GPU-hr | 1 | 2 | Air OK with containment |
| B200 SXM (HGX) | Blackwell, 180 GB HBM3e, 1,000 W GPU | Node, 8 GPUs | 8 | 4 units (32 GPUs) | 57.2 kW (14.3 kW/node) | Node $430k + $60k frame | $8.82/GPU-hr | 2 | 3 | Requires DLC or RDHx |
| GB200 NVL72 | Blackwell + Grace, 186 GB HBM3e/GPU, 132 kW rack | Rack-scale, 72 GPUs | 72 | 1 | 132 kW | $3.0M per rack | $9.60/GPU-hr | 2 | 4 | Requires DLC + CDU |
| GB300 NVL72 | Blackwell Ultra + Grace, 288 GB HBM3e/GPU, 135 kW TDP | Rack-scale, 72 GPUs | 72 | 1 | 135 kW | $3.8M per rack | $10.88/GPU-hr | 2 | 5 | Requires DLC + CDU |
| Vera Rubin NVL72 | Rubin + Vera, 288 GB HBM4/GPU, 227 kW Max-P | Rack-scale, 72 GPUs | 72 | 1 | 227 kW | $6.5M per rack | $14.00/GPU-hr | 4 | 6 | Requires DLC + CDU + warm water + 800 VDC |

- Ranks are H100=1, H200/MI300X=2, B200=3, GB200=4, GB300=5, Vera Rubin=6. A higher-rank GPU can serve a lower-rank contract.
- **Adding a node:** cost = node price; timer = 2 s (loading dock L1 cuts to 1.2 s). First node in an empty slot also pays the $60k frame. **Retrofit all units** to another 8-GPU model: cost = `units × newUnitPrice − 0.25 × units × oldUnitPrice` (trade-in credit 25% of old node cost; frame retained); timer 4 s. **Install/replace with rack-scale:** cost = `newRackPrice − 0.25 × (oldRackCapex − frameCredit?)`; simpler: trade-in = 25% of current fully loaded rack capex (sum of nodes + frame); timer 8 s. Show the exact math in the confirmation tooltip.
- Retrofitting to a model that is not yet unlocked is disabled with a requirement chip. Removing compute is not allowed while it is reserved by a contract; once free, a "Decommission" action can sell at 25% residual and frees the slot/power (useful for testing; not required for progression).

**Revenue model `[GAME]`**

Let `baseRate(model)` be the on-demand base rate above ($/GPU-hr). One month = **730 hours**.

1. **Active contracts** reserve `gpuCount` GPUs for their term. Each month a contract pays:

   `contractMonthRevenue(contract) = Σ over allocated GPUs g [ baseRate(g.model) × 730 × contract.priceMult × (contract.modelEligible ? modelMult : 1) ]`

   Allocation: sort active contracts by `priceMult` descending (ties: model-eligible first, then longer term). For each contract, allocate from free GPUs with `rank ≥ contract.minGpuRank`, choosing the **lowest eligible rank first** (preserve top GPUs for demanding contracts). If insufficient eligible GPUs, the contract is fractionally served (`served/required`); SLA counts as missed and a penalty applies.
2. **Spot market** sells every GPU not reserved by a contract (including partially unserved shortfalls) with fill rate `spotFill = clamp(0.65 + 0.002 × reputation, 0.65, 0.85)` and price `baseRate(g.model) × 0.82 × modelMult × (0.92 + 0.001 × reputation)` (rep 50 → ~0.97 factor; rep 90 → ~1.01). Spot is always an AI-service sale, so it gets the model multiplier. Unused spot GPUs earn nothing (this is the penalty for overbuilding without sales/certifications).
3. **SLA:** each contract has `slaPct` (e.g., 99.95%). Outage downtime hours this month / 730 determines uptime. If below SLA, the contract pays only `servedFraction × (uptime / sla) `? Simpler and transparent: pay normal revenue minus `lostHours/730` for actual downtime, then add a service credit penalty of **20% of that contract's monthly revenue** and reputation −3. If capacity shortfall, also pay only for served GPUs and apply the same 20% credit. `lostHours` come from incidents/downtime (§4.8); with zero incidents uptime = 100%.
4. **Contract advance:** signing pays `advancePct × gpuCount × baseRate(minRank representative?)` — use the expected monthly value of the required GPUs at the contract's priceMult/model rate of the lowest eligible model class. To keep it simple and avoid circularity: advance = `advancePct × contract.gpuCount × rateForRank(contract.minGpuRank) × 730 × contract.termMonths × contract.priceMult`, where `rateForRank = [4.59, 5.89, 8.82, 9.60, 10.88, 14.00][rank]`. Cash is paid immediately; contract revenue then continues monthly. (If actual GPUs are higher models, monthly revenue uses actual models; the advance uses conservative rank rates.)
5. **Model multiplier `modelMult`:** M0=1.00, M1=1.06, M2=1.14, M3=1.25, M4=1.38, M5=1.55, M6=1.75. Applies to model-eligible contracts and spot, not to bare-metal contracts.
6. **Other revenue:** BESS ancillary services = `$12k × BESS power MW × availability(0.95^incidents)` per month; heat reuse = `recoveredMWth × 730 × $22/MWh_th` blended (small but real); solar field = reduces electricity cost by configured %; no other faucets except stage grants.

**Cost model `[GAME]`**

- **Electricity:** `avgITkW = provisionedITkW × (0.35 + 0.65 × avgUtil)`. Idle racks still burn ~35% power (servers idle at high power). `facilityKW = avgITkW × PUE`. `electricityCost = facilityKW × 730 × $0.10` (all-in energy + demand charge), reduced by solar field % and BESS peak-shaving 4% after BESS L1 / 7% after L2. Emergency diesel burn during outages is negligible in dollars but shown in the ledger and consumes fuel.
- **Staff:** `requiredFTE = max(2, ceil((1 + 5.2 × IT_MW^0.4) × (1 − automationReduction) × (1 − trainingFTEFactor)))` where `IT_MW = provisionedITkW / 1000`; automationReduction = 0 / 0.15 / 0.25 / 0.35 for NOC tiers 0–3; trainingFTEFactor = 0.10 at Training L3. `staffCost = staffCount × ($120,000/12)` loaded monthly. Auto-staff default ON: staffCount is set to requiredFTE immediately (if cash can pay; if not, allow negative cash with bridge loan rules). Manual toggle lets the player under-staff (staffFactor <1 clamps utilisation and raises incident risk).
- **Maintenance & spares:** `computeMaint = 0.006 × computeCapexBasis` per month (0.72%/month ≈ 8.6%/yr; Fabs L1 cuts 15%, L2 cuts a further 10% on liquid failures; use `fabLab≥1 ? ×0.85 : 1`). `infraMaint = 0.0015 × infrastructureCapexBasis` per month (≈1.8%/yr). Infrastructure capex basis starts at $4.0M (free pilot assets valuation for upkeep only) and adds every paid infrastructure/model/cert/landscape upgrade; compute basis starts at $620k (2 H100 nodes + frame) and adds compute purchases (net of trade-ins). These are cash opex, not accounting depreciation.
- **Bandwidth, insurance, software & sales:** `2.0% × grossRevenue`.
- **Water:** `waterCost = potableM3 × $1.50 + nonPotableM3 × $0.80`; tiny relative to revenue, but drought/trucked-water events can multiply cost ×5 or cap supply. Show water volume in m³/day in the drawer.
- **Bridge loan (anti-softlock):** if cash would go below 0, auto-borrow just enough to keep cash ≥0, up to a credit limit of `max($2M, 4 × monthlyOpex)`. Loan balance accrues 1.5%/month interest. Repay automatically from positive cash each tick (after opex); display as a small line in Operations ledger. If the limit is reached, auto-pause and open the ledger with suggestions (cancel build queue, sell a free rack, respec staff, turn off nonessential upgrades). No permanent game over.

**Power, cooling, network, and staff limits `[GAME]`**

All capacities are in kW unless noted. `provisionedITkW = Σ rack kW at nameplate`.

- **Power limit:**
  - `peakFacilitykW = provisionedITkW × PUE` (use current PUE for capacity check; this means efficiency upgrades also free up headroom).
  - `gridCapkW = grid.firmKVA × 0.95`; `subCapkW = substation.firmKVA × 0.95`; `xfmrCapkW = unitXfmr.firmKVA × 0.95`; `upsCapkW = ups.firmKW`.
  - `powerLimit = min(1, gridCapkW/peakFacilitykW, subCapkW/peakFacilitykW, xfmrCapkW/peakFacilitykW, upsCapkW/provisionedITkW)` (guard divide-by-zero).
- **Cooling limit:** compute heat shares by rack class:
  - `airRacks` = racks whose current model does not require DLC (H100/H200/MI300X node racks; B200 racks if using RDHx instead of DLC). If `rdhx` purchased, 85% of air-rack heat is water-side; otherwise 100% is room air.
  - `rdhxWaterHeat = rdhx ? 0.85 × airRacksHeat : 0`; `airRoomHeat = airRacksHeat × (rdhx ? 0.15 : 1) + 0.12 × dlcRacksHeat`.
  - `cduNeed = 0.88 × dlcRacksHeat`; `cduLimit = cduNeed > 0 ? min(1, cduPlant.firmKW / cduNeed) : 1`.
  - `crahLimit = thermalPlant.crahKW / max(airRoomHeat, 0.001)` clamped to 1 if no racks; **note:** if `airRoomHeat > thermalPlant.crahKW` then limit < 1.
  - `heatRejectionLimit = min(1, (thermalPlant.firmKW + fluidCoolers.firmKW) / max(provisionedITkW, 0.001))`.
  - `coolingLimit = min(1, cduLimit, crahLimit, heatRejectionLimit)`.
- **Network limit:** `fabricDemand = Σ gpus × fabricPortsPerGpu(model)`; `networkLimit = min(1, fabricCore.usablePorts / max(fabricDemand, 1))`. Fabric tiers list usable ports already accounting for ~20% leaf/spine/oversubscription overhead.
- **Water limit:** `waterNeedM3Day = WUE × avgITkW × 24 / 1000`. `waterLimit = min(1, (waterMain.capM3Day + waterStorage.reserveM3/7) / max(waterNeedM3Day, 0.0001))`. If `<1`, coolingLimit is additionally multiplied by waterLimit (towers/dry coolers cannot reject heat without water) and an alert shows "Water supply shortfall". During a drought event, `waterMain.capM3Day` is reduced (see §4.8).
- **Staff limit:** `staffLimit = min(1, staffCount / requiredFTE)`; if Auto-staff ON this is always 1.
- **Overall utilisation:** `avgUtil = min(1, skippableDemandUtil?, powerLimit, coolingLimit, networkLimit, staffLimit)` — precisely, contract-served + spot-filled GPUs are computed against nominal capacity first; then actual served GPUs are multiplied by `opsFactor = min(powerLimit, coolingLimit, networkLimit, staffLimit)` (rounded down per contract where fractional shortfall exists). Any factor <1 creates a visible alert on the bottleneck object(s), with the exact shortage and next upgrade suggestion. This "clamp and explain" rule is easier to reason about than per-hall allocation and preserves every trade-off.

**PUE formula `[GAME]`**

```
upsCredit   = (upsTier >= 2 ? 0.012 : 0) + (upsTier >= 3 ? 0.008 : 0)
epmsCredit  = (epmsTier >= 2 ? 0.010 : epmsTier >= 1 ? 0.005 : 0)
vdcCredit   = vdc800 ? 0.020 : 0
electricalOverhead = max(0.015, 0.065 - upsCredit - epmsCredit - vdcCredit)

airBase = containment ? (thermalTier >= 1 ? 0.20 : 0.28) : 0.42
rdhxAirOverhead = rdhx ? (0.85 * 0.12 + 0.15 * airBase) : airBase
if warmWater45 && fluidTier >= 1: liquidCool = 0.065
else if warmWater45:             liquidCool = 0.095
else if fluidTier >= 1:          liquidCool = 0.12
else:                            liquidCool = 0.15
dlcOverhead = 0.88 * liquidCool + 0.12 * airBase
coolingOverhead = weighted average of per-kW overhead over all rack heat:
   air racks (RDHx or not) -> rdhxAirOverhead
   DLC racks               -> dlcOverhead
if fabLabTier >= 2: coolingOverhead *= 0.97     // R&D lab tuning, small real credit

partLoad = 0.06 * clamp(1 - avgUtil / 0.80, 0, 1)
season   = (month Jun–Aug ? +0.02 : month Dec–Feb ? -0.015 : 0) * (share of air-cooled rack heat >= 0.5 ? 1 : 0.5)
heatReuseCredit = heatReuseTier >= 1 ? 0.015 : 0
PUE = clamp(1 + electricalOverhead + coolingOverhead + 0.015 + partLoad + season - heatReuseCredit, 1.06, 1.80)
```

Sanity checks: start (no upgrades, air): 1 + 0.065 + 0.42 + 0.015 ≈ **1.50** (+ small winter/part-load). Stage 3 (containment, UPS L3, EPMS L2, DLC 32°C, thermal L3, no warm-water yet): ≈ 1 + 0.035 + ~0.16 + 0.015 ≈ **1.21**. Final (UPS L5, EPMS L2, 800 VDC, warm-water + fluid L3, heat reuse): 1 + 0.015 + 0.081×0.97 + 0.015 − 0.015 ≈ **1.09**. All within real hyperscale/liquid-cooling ranges.

**WUE formula `[GAME]`**

```
towerFactor = warmWater45 ? 0.45 : 1.80            // L/kWh for heat rejected through evaporative towers
nonTowerFactor = fluidTier >= 1 ? (warmWater45 ? 0.08 : 0.15) : 0.05
if (towersTier >= 1 && thermalTier >= 2):           // water-cooled chillers + towers exist
   towerShare = clamp(1 - fluidCoolers.firmKW / max(provisionedITkW, 1), 0.20, 1.0)
   baseWue = towerShare * towerFactor + (1 - towerShare) * nonTowerFactor
else:
   baseWue = fluidTier >= 1 ? 0.04 : 0.05           // air-cooled/free-cooling or closed loop makeup

wue = baseWue
treatment multiplier (cumulative): L1 ×0.85, L2 ×0.90, L3 ×0.92
season: Jun–Aug ×1.25 for tower-served share, ×1.40 for adiabatic share (apply on baseWue before treatment); Dec–Feb ×0.85 / ×0.60
potableShare = L0 1.0, L1 0.90, L2 0.65, L3 0.45  // reclaimed/rainwater share of total water
```

Sanity checks: start → WUE 0.05 L/kWh, potable 100%. Stage 2 (towers L1, thermal L2, DLC 32°C, no fluid, treatment L1): `1.8 × 0.85 = 1.53` L/kWh. Stage 3 after warm-water + fluid L1 (1.3 MW firm) + treatment L1: towerShare = 1 − 1.3/8.68 = 0.85 → `0.85×0.45 + 0.15×0.08 = 0.395 ×0.85 = 0.335` L/kWh. Final (peak heat 30 MW, fluid L3 14 MW firm, warm-water, treatment L3): towerShare = 0.533 → `0.533×0.45 + 0.467×0.08 = 0.277 ×0.704 = 0.195` L/kWh, potable share 45%. Meets final target WUE ≤0.20 (just).

**Design PUE used for capacity:** use the computed monthly PUE; upgrades that cut PUE therefore improve both efficiency and usable IT headroom. Show a small explanation when a PUE improvement unlocks capacity.

### 4.3 Core loop, onboarding, and learning system

**Core loop**

1. **Look at the map.** A pulsing objective chip and a small alert bubble point to the next useful object (e.g., "Fill Pilot Rack", "Build Hall A", "Cooling shortfall on Hall B").
2. **Click an object or rack.** The Object Drawer opens with real-world context, status, and one or two clear next actions. Requirements are shown as colored chips, never hidden.
3. **Choose an upgrade or contract.** See the cost, timer, and an effect preview with both green (benefit) and amber/red (new demand) consequences: "+57.2 kW IT · +4,000 m³/day water · needs CDU 1.4 MW".
4. **Watch the constraint ripple.** The bottleneck overlay appears on the exact object (power meter on substation, heat wave on cooling towers, red link on a rack), with a one-tap suggestion.
5. **Sign better customers and train models.** More capability + certifications + reputation → bigger contracts → revenue → next hall / utility tier.
6. **Milestone → grant → new chapter.** A celebratory but calm modal summarizes what was built, one real-world fact learned, and what just unlocked. Claim the financing grant and continue.

**First-run flow (60–120 seconds to first meaningful action)**

- Local profile is created automatically: "Founder" + suggested company name "Lumen Compute" (editable in Settings). No signup, email, or backend.
- Welcome card (non-blocking, over the diorama): small wordmark, one-line premise, `Begin` button. If a save exists, show `Continue` primary and `New profile / Reset` secondary.
- 4-step embedded guide (coach marks, dismissible, no forced modal cascade):
  1. **This is your pilot rack** — click the gold-lit rack in Pilot Hall; see 2× DGX H100 nodes (16 H100 SXM, 20.4 kW).
  2. **Fill the rack** — add 2 more H100 nodes ($280k each; you start with $650k) to reach 32 GPUs. Point out the cooling/power margin still available.
  3. **Sign your first customer** — open Contracts, accept "Riverside Chatbot Co. — RAG Assistant" (8 GPUs, 1.04×, 10% advance).
  4. **Upgrade the NOC** — click the NOC/Admin building and buy "24/7 NOC + BMS/DCIM wall" ($650k) to complete Stage 0. Claim the $2.0M seed extension.
- After that, the Stage chip and objective chip carry guidance. Onboarding should feel like Cities: Skylines' embedded guide system: contextual, forgiving, never a mandatory tutorial map.

**Learning system ("learn while playing")**

- **Object Drawer cards:** every object and every GPU has a short, accurate Field Note with: *What it is* (1–2 sentences), *Real example* (model/spec), *Why it matters here* (one-line trade-off). Example for CDU: "The CDU separates your IT coolant loop from facility water through a heat exchanger. A Vertiv XDU1350 moves 1.368 MW at a 4°C approach; Supermicro offers in-row CDUs up to 5 MW. In Oligarchy, each CDU tier raises liquid heat capacity and adds pump power to PUE."
- **Upgrade trade-off strip:** every upgrade card shows a short "Watch out" line if it raises power, water, heat or network demand — even when the prerequisite is already met (e.g., "B200 doubles fabric ports per GPU").
- **Field Guide:** unlocked entries, grouped by Power, Cooling & Water, Compute, Network, Operations & Money, Sustainability. No more than 3–5 sentences each plus one real number and a source name. Suggested entries (must all exist): PUE; WUE; N+1 vs 2N vs Tier I–IV; UPS & battery ride-through; rack PDU & busway; diesel generator & fuel hours; substation transformer lead times; cooling tower plume & drift; air containment; rear-door heat exchanger; direct-to-chip liquid cooling; CDU; chilled water vs warm water (45°C); adiabatic/dry coolers; immersion cooling; heat reuse & district heating; HBM & memory bandwidth; FP8 vs FP4 & sparsity; NVLink scale-up vs InfiniBand/Ethernet scale-out; InfiniBand vs Ethernet/RoCE; 400G/800G per GPU; what a GPU node vs rack-scale system is; GPU goodput & job interruptions; SLA & downtime math; grid interconnection queues; water stress & reclaimed water; PUE vs WUE trade-off; embodied carbon & hardware refresh; physical security layers; fire detection & clean agents.
- **Contextual micro-lessons:** first time a constraint triggers, show a single dismissible card with a real number and one action (e.g., "PUE 1.24: 24% of your power is overhead. Free-cooling chillers and warm-water DLC cut that overhead — but watch water."). First heatwave triggers a "WUE vs PUE" card; first grid event explains generators and fuel hours; first fiber cut explains carrier diversity.
- **Completion badges (lightweight, not the main UI):** small checkmarks in Field Guide when the player has built/used the concept. Completing a card's "Try it" action is enough; no quizzes.
- **Source credit:** Field Guide cards say "Source: Uptime Institute" / "NVIDIA datasheet" etc., with clickable real URLs in a "Sources" link. No invented citations. Do not put raw URLs in the main card copy unless the user opens "Sources".

### 4.4 Progression: seven stages from Pilot to Oligarchy

Stages advance automatically when all conditions are met (award modal appears; simulation keeps running behind it unless the player pauses). Each stage has a financing grant that reflects real project finance/equity rounds and helps the player afford the next infrastructure tier. Stage 0→6 unlocks are cumulative. **"Unlocks" are available while that stage is in progress** — i.e., as soon as the previous stage is completed and `state.stage` increments to this row.

| Stage | Name & fantasy | Completion requirements | Grant | Unlocks at start of this stage |
|---|---|---|---|---|
| **0** | **Pilot** — one rack, one dream | Pilot rack has 4 units (32 H100 GPUs); NOC tier ≥1; ≥1 active contract signed | **$2.0M** seed extension | Available from start: NOC L1, training L0, fab-lab L0, Hall A build, utility-grid L1, substation L1, MV L1, unit-xfmr L1, UPS L1, generators L1, fuel L1, thermal L1, water-main L1, containment, security L1, meet-me L1, fabric L1, loading dock L1, solar field L1, plaza L1, retention-pond L1, model M1, starter + evergreen contracts |
| **1** | **Pilot Hall** — a real (tiny) hall | Peak IT ≥ 0.6 MW (config: 512 GPUs across Pilot + Hall A); containment; grid ≥L1; substation ≥L1; UPS ≥L1; generators ≥L1 | **$6.0M** Series A | H200; MI300X (requires fab-lab L1); Hall B; B200; B200 DLC/RDHx; CDU plant L1; thermal L2; cooling towers L1; substation L2; MV L2; unit-xfmr L2; UPS L2; fabric L2; meet-me L1; security L2; water treatment L1; water storage L1; training L1; fab-lab L1; loading dock L1; solar L1; plaza L1; pond L1; Tier III cert; SOC 2; model M2; contract C3 |
| **2** | **Liquid Leap** — certified, liquid-cooled AI colo | Peak IT ≥ 2.0 MW; ≥ 1,000 GPUs (config: 1,280); PUE ≤ 1.30; Tier III certified; SOC 2; ≥1 enterprise contract active | **$18M** project finance | GB200 NVL72; GB300 NVL72; Hall C; warm-water 45°C; fluid coolers L1/L2; CDU plant L2/L3; thermal L3; cooling towers L2; UPS L3; generators L2; fuel L2; utility grid L2; fabric L3; NOC L2; water treatment L2; water storage L2; training L2; fab-lab L2; models M3, M4; contracts C4–C6 |
| **3** | **AI Factory** — 8+ MW of liquid-cooled production | Peak IT ≥ 8.0 MW; ≥ 4,800 GPUs (config: 4,832); PUE ≤ 1.23; WUE ≤ 0.50; CDU ≥L3; GB200/GB300 deployed | **$45M** debt facility | Hall D; Vera Rubin NVL72; 800 VDC station; thermal L4; fluid coolers L3; cooling towers L3; CDU L4; UPS L4; generators L3; fuel L3; utility grid L3; substation L3; MV L3; unit-xfmr L3; BESS; thermal storage; heat reuse L1/L2; NOC L3; fab-lab L3; training L3; security L3; solar field L2; Tier IV; ISO 27001; ISO 50001; ISO 14001; model M5; contracts C7–C8 |
| **4** | **Hyperscale Campus** — 12+ MW, sovereign-grade | Peak IT ≥ 12.0 MW; ≥ 6,000 GPUs (config: 6,560); PUE ≤ 1.17; WUE ≤ 0.35; Tier IV; ≥1 sovereign contract active | **$100M** infrastructure fund | Fabric L4; model M6; meet-me L2/L3; water main L3; water storage L3; water treatment L3; utility grid L4; substation L4 (optional post-game ring); contracts C9–C11; all remaining optimization cards |
| **5** | **Sovereign AI** — 20+ MW and community positive | Peak IT ≥ 20.0 MW; ≥ 9,000 GPUs (config: 9,152); PUE ≤ 1.12; WUE ≤ 0.22; Reputation ≥ 80; heat reuse ≥L1; Tier IV | **$200M** strategic round | Contract C12; all upgrades available; Stage 6 is the final title push |
| **6** | **Oligarchy** — 30+ MW, the region's AI engine | Peak IT ≥ 30.0 MW; ≥ 10,000 GPUs (config: 10,880); PUE ≤ 1.10; WUE ≤ 0.20; Reputation ≥ 90; heat reuse ≥L1; Tier IV; all 6 certifications; hold 99.982%+ target availability for 12 consecutive sim months (no severe SLA misses) | Endgame badge + endless optimization | Endgame card: stats, Field Guide completion, "Ongoing Optimization" repeatable goals (PUE ≤1.08, WUE ≤0.16, Rep 100, fill all 160 racks, every GPU generation represented in a "museum row" optional) |

**Canonical stage configurations (used to verify balance in §4.11)**

| Stage | Pilot (4 slots) | Hall A (12) | Hall B (24) | Hall C (48) | Hall D (72) | Total GPUs | Peak IT MW |
|---|---|---|---|---|---|---|---|
| 0 start | 2× H100 nodes | — | — | — | — | 16 | 0.020 |
| 0 complete | 4× H100 nodes | empty | — | — | — | 32 | 0.041 |
| 1 complete | 4× H100 racks | 12× H200 racks | — | — | — | 512 | 0.653 |
| 2 complete | 4× H100 racks | 12× H200 racks | 24× B200 racks | — | — | 1,280 | 2.026 |
| 3 complete | 4× H100 racks | 12× H200 racks | 24× GB200 | 36× GB300 (12 empty) | — | 4,832 | 8.676 |
| 4 complete | 4× H100 | 12× H200 | 24× GB300 | 48× GB300 | 12× Vera Rubin | 6,560 | 13.100 |
| 5 complete | 4× H100 | 12× H200 | 24× GB300 | 48× GB300 | 48× Vera Rubin | 9,152 | 21.272 |
| 6 complete | 4× H100 | 12× H200 | 24× GB300 | 12× GB300 + 36× Vera | 72× Vera | 10,880 | 30.033 |

Note: In the canonical 6-complete config, Hall C has 12 GB300 racks and 36 Vera Rubin racks; Hall D has 72 Vera Rubin racks. It is acceptable for players to reach 30 MW by upgrading Hall A/Pilot differently (e.g., 160 Vera racks would be 36 MW and over 11,500 GPUs). Milestones check thresholds, not exact compositions. Displayed numbers use 32 GPUs per full node rack (4 nodes) and 72 GPUs per rack-scale system.

### 4.5 Contracts, demand, AI models, reputation

**Reputation (0–100, starts at 50)**
- +rep when a contract completes (template reward), +2–8 from certifications and community upgrades, +1 per 10 delivered SLA-months above 99.95%, +5 on stage completion.
- −3 on any SLA-miss month per affected contract, −5 for cancelling a contract early, −2 for each serious incident, −8 for a severe outage (downtime ≥ 4 h or cyber incident). Clamp 0–100.
- Effects: spot fill and spot price (see §4.2), offer generation quality (minRep gates), and milestone requirements. Reputation is shown only inside the Contracts/Operations drawers and as a tiny badge on the contract cards.

**AI model tiers (Research/Model Foundry)**

One-time purchase, paid from funds, with a short training timer; no separate research currency. This keeps the HUD to one currency (money). Models raise the value of AI-service revenue and unlock higher-value contracts. Training runs are abstracted; the info card explains that real pretraining would consume the cluster for weeks.

| Tier | Model | Cost / timer | Requirements | modelMult | Notes |
|---|---|---|---|---|---|
| M0 | No proprietary model (GPU rental only) | — | Start | 1.00 | Bare-metal and early spot only |
| M1 | **Lumen-8B Edge Assistant** | $150k / 6 s | Stage 0, ≥16 GPUs | 1.06 | First model-eligible contracts; small RAG/chat |
| M2 | **Lumen-70B Enterprise RAG** | $650k / 12 s | Stage 1, ≥64 GPUs, NOC ≥L1 | 1.14 | Longer context; memory bandwidth matters; unlocks Meridian/Civic/Helix contracts |
| M3 | **Lumen-405B Frontier** | $2.8M / 22 s | Stage 2, ≥256 GPUs, fabric ≥L2, fab-lab ≥L1 | 1.25 | Needs NVLink/InfiniBand class fabric; unlocks Global Payments/Atlas |
| M4 | **Lumen-MoE Multimodal 1T** | $9.5M / 35 s | Stage 2, ≥512 GPUs of rank ≥4, NOC ≥L2, training ≥L2 | 1.38 | Needs GB200/GB300 class racks and liquid cooling; unlocks Studio Nova |
| M5 | **Lumen-Reasoner Agentic** | $24M / 50 s | Stage 3, ≥1,024 GPUs of rank ≥5, warm-water, training ≥L2 | 1.55 | Long "thinking" inference; unlocks Republic sovereign cloud |
| M6 | **Sovereign Foundation** | $70M / 80 s | Stage 4, ≥4,096 GPUs of rank ≥6, fab-lab ≥L3, Tier IV, ISO 27001, meet-me ≥L2 | 1.75 | National-scale model; required for National Research Grid |

Model cards should teach the difference between parameters, memory capacity, memory bandwidth and interconnect: a 405B model does not fit in one 80 GB GPU; serving it needs many GPUs working together. Use real GPU memory sizes in the copy (80 / 141 / 180 / 192 / 288 GB).

**Contract templates**

`minRank`: H100=1, H200/MI300X=2, B200=3, GB200=4, GB300=5, Vera Rubin=6. Eligible GPU ranks are `rank ≥ minRank`. Sizes are suggested steps; offer generator scales within the listed range to ~60–75% of the player's currently free eligible GPUs (rounded down to a step of 8, minimum 8). At least one starter-sized template is always offered at Stage 0. Offers refresh monthly or when slots empty (3 slots visible; signed contracts move to Active).

| # | Template / customer | Min stage | Size range (GPUs) | minRank | Term (mo) | SLA | Price × | Model eligible? | Requirements | Rep on completion | Advance % |
|---|---|---|---|---|---|---|---|---|---|---|---|
| C1 | **Riverside Chatbot Co. — RAG Assistant** (startup) | 0 | 8–32 | 1 | 12 | 99.5% | 1.04 | Yes | none | +2 | 10% |
| C2 | **Northwind Design — Render Farm** (SMB, bare-metal) | 0 | 8–64 | 1 | 12 | 99.5% | 1.00 | No | none | +2 | 5% |
| C3 | **Lumen Cloud — Reserved GPU Capacity** (evergreen neocloud) | 1 | 16–1024 | 1 | 6–24 | 99.9% | 0.97 | No | meet-me ≥L1 | +1 | 5% |
| C4 | **Civic Health AI — Diagnostic Imaging** (public health) | 2 | 32–256 | 2 | 24 | 99.95% | 1.10 | Yes (needs M2) | SOC 2 | +5 | 15% |
| C5 | **Meridian Bank — Private Risk Models** (enterprise finance) | 2 | 32–128 | 2 | 24 | 99.95% | 1.12 | Yes (needs M2) | SOC 2 + Tier III | +5 | 15% |
| C6 | **Helix Bio — Protein Folding** (research) | 2 | 64–256 | 3 | 18 | 99.9% | 1.10 | Yes (needs M2) | Tier III + meet-me ≥L1 | +4 | 10% |
| C7 | **Global Payments Network — Real-time Fraud** (enterprise) | 3 | 128–512 | 4 | 24 | 99.99% | 1.20 | Yes (needs M3) | SOC 2 + Tier III + NOC ≥L1 | +6 | 15% |
| C8 | **Atlas Foundation Models — Frontier Pretraining** (frontier lab) | 3 | 256–1024 | 4 | 12 | 99.95% | 1.08 | Yes (needs M3) | meet-me ≥L1 + fabric ≥L2 + NOC ≥L2 | +8 | 20% |
| C9 | **Studio Nova — Real-time World Models** (media) | 4 | 256–1024 | 5 | 18 | 99.95% | 1.12 | Yes (needs M4) | Tier III + SOC 2 | +6 | 15% |
| C10 | **Aether Autonomy — Robotaxi Training** (enterprise, bare-metal) | 4 | 512–2048 | 5 | 24 | 99.95% | 1.06 | No | meet-me ≥L2 + fabric ≥L3 + ISO 27001 | +7 | 15% |
| C11 | **Republic of Aventine — Sovereign Language Cloud** (government) | 4 | 512–2048 | 5 | 36 | 99.99% | 1.18 | Yes (needs M5) | Tier IV + ISO 27001 + meet-me ≥L2 | +12 | 20% |
| C12 | **National Research Grid — Exascale AI** (consortium) | 5 | 1024–4096 | 6 | 36 | 99.99% | 1.15 | Yes (needs M6) | Tier IV + ISO 27001 + ISO 50001 + meet-me ≥L3 + fabric ≥L4 | +15 | 25% |

**Offer generation rules**
- A template can appear if `stage ≥ minStage`, all requirements are met, `rep ≥ minRep` (use: C11 ≥70, C12 ≥85, all others none), and the player has at least `minSize` free eligible GPUs (or for C1/C2, any H100/Pilot capacity).
- Generated size = largest step of `[8,16,32,64,128,256,512,1024,2048,4096]` that is ≤ template.max, ≤ floor(0.70 × freeEligibleGpus / 8)×8, and ≥ template.minSize; if the player has fewer free GPUs than minSize, show the card locked with "Free X more eligible GPUs".
- Term: fixed except C3, which randomly picks 6, 12, 18 or 24 months. Price × varies ±0.02 around the template value (not for C1). modelEligible contracts require `currentModelTier ≥ requiredModelTier` (M0 counts as below M1 for model-required contracts; C1/C2 have no model requirement, but C1 is model-eligible if M≥1). For C1/C2 displays "AI-service eligible".
- On signing: check free eligible GPUs and lock them immediately; pay advance; add to Active. Contract progress advances by sim months; at completion pay nothing extra, +rep, remove lock, and log a "Contract completed" entry. Player may cancel early with 5% of remaining contract value penalty and −5 rep (confirmation required).
- The starter C1 should be pinned as the first offer until one C1 contract has been signed; C2 is the second pinned offer. This guarantees the onboarding step works.

---

### 4.6 Upgrade catalogs with exact costs, tiers, and effects

Every upgrade card shows: cost, build timer (at 1×), prerequisite chips, current → next stats, and a short "trade-off" line. All costs are `[GAME]` unless a real spec is quoted. Costs are also the values added to capex bases for maintenance. Buildings upgrade in place; a single object can have one active construction project at a time (rack units queue inside their rack).

#### 4.6.1 Power & electrical upgrades

| Object ID | Tier | Name (real equipment basis) | Cost | Build | Capacity / effect | Prerequisite / stage |
|---|---|---|---|---|---|---|
| `utility-feed` | L0 | 13.8 kV feeder · 1.2 MVA | included | — | firm 1,200 kVA, single path | Start |
| | L1 | Dual 13.8 kV feeder · 5 MVA (2 × 2.5 MVA) | $650k | 8 s | firm 5,000 kVA; two paths; outage risk −30% | Stage ≥0 |
| | L2 | 34.5 kV feeder · 25 MVA | $3.8M | 20 s | firm 25,000 kVA; replaces 13.8 kV path | Stage ≥2; grid L1, MV L2 |
| | L3 | Dual 34.5 kV feeder · 45 MVA | $9.5M | 25 s | firm 45,000 kVA; N+1 path; outage risk −35% | Stage ≥3; grid L2, MV L3 |
| | L4 | 115 kV interconnect · 80 MVA (2 × 50 MVA-class service) | $62M | 60 s + 25% chance +20 s utility study | firm 80,000 kVA; grid-scale; unlocks the full 30 MW campus | Stage ≥4; grid L3, MV L4 |
| `main-substation` | L0 | 1 × 1,000 kVA pad transformer, 13.8/0.48 kV | included | — | firm 1,000 kVA (950 kW @ PF 0.95) | Start |
| | L1 | 2 × 2,500 kVA 13.8/0.48 kV, N+1 | $1.35M | 10 s | firm 2,500 kVA (2,375 kW) | Stage ≥0; MV L1 |
| | L2 | 2 × 20 MVA 34.5/13.8 kV, N+1 | $11.5M | 25 s | firm 20,000 kVA (19,000 kW) | Stage ≥1; grid L2? see note; MV L2, unit-xfmr L2 |
| | L3 | 2 × 50 MVA 115/34.5 kV, N+1 | $46M | 45 s | firm 50,000 kVA (47,500 kW) | Stage ≥3; grid L3, MV L3 |
| | L4 | 3 × 50 MVA 115/34.5 kV ring | $26M | 35 s | firm 100,000 kVA (95,000 kW); post-game expansion | Stage ≥4; MV L4 |
| `mv-switchgear` | L0 | 15 kV, 600 A lineup | included | — | basic distribution | Start |
| | L1 | 15 kV, 1,200 A, 31.5 kA lineup | $550k | 8 s | enables substation L1 and N+1 path | Stage ≥0 |
| | L2 | 34.5 kV, 2,500 A, 40 kA GIS/AIS lineup | $4.0M | 20 s | enables 34.5 kV feeds/chillers; N+1 bus | Stage ≥1; grid L1 |
| | L3 | 34.5 kV 2N duplicate bus | $6.0M | 25 s | independent A/B buses; Tier IV path | Stage ≥3; MV L2 |
| | L4 | 115 kV GIS, 3,000 A | $20M | 40 s | enables 115 kV substation ring | Stage ≥4; MV L3 |
| `unit-transformers` | L0 | 1 × 1,000 kVA pad, 13.8/0.48 kV | included | — | firm 1,000 kVA | Start |
| | L1 | 4 × 2,500 kVA, N+1 | $2.1M | 10 s | firm 7,500 kVA (7,125 kW) | Stage ≥0; substation L1 |
| | L2 | 12 × 2,500 kVA, N+1 | $6.2M | 22 s | firm 27,500 kVA (26,125 kW) | Stage ≥1; substation L2 |
| | L3 | 20 × 2,500 kVA, N+1 | $10.5M | 32 s | firm 47,500 kVA (45,125 kW) | Stage ≥3; substation L3 |
| `epms` | L0 | Basic meters + local breakers | included | — | — | Start |
| | L1 | EPMS / SCADA + power monitoring | $350k | 8 s | PUE credit 0.005; outage detection reduces downtime 15%; enables ISO 50001 | Stage ≥0 |
| | L2 | AI load management + digital twin | $1.4M | 18 s | PUE credit 0.010 total; 3% overload ride-through; grid-service ready | Stage ≥1; epms L1, NOC ≥L1 |
| `generators` | L0 | 1 × 500 kW standby genset + day tank | included | — | firm 500 kW; 12 h fuel at 500 kW (1,500 L day tank) | Start |
| | L1 | 4 × Cat 3516B 2,000 ekW, N+1 (40 ft acoustic containers) | $4.2M | 14 s | installed 8,000 kW; firm 6,000 kW; fuel 40,000 L | Stage ≥0; fuel L1, MV L1 |
| | L2 | 8 × Cat 3516B 2,000 ekW, N+1 | $4.2M | 16 s | installed 16,000 kW; firm 14,000 kW | Stage ≥2; fuel L2 |
| | L3 | 16 × Cat 3516B 2,000 ekW, N+1 | $8.6M | 22 s | installed 32,000 kW; firm 30,000 kW | Stage ≥3; fuel L3 |
| | L4 | 24 × Cat 3516B 2,000 ekW, N+1 | $9.2M | 26 s | installed 48,000 kW; firm 46,000 kW | Stage ≥3; fuel L3 |
| `fuel-farm` | L0 | 1,500 L day tank | included | — | 12 h @ 500 kW | Start |
| | L1 | 40,000 L bulk tank + concrete bund | $380k | 6 s | ≈40 h at 4 MW; 70+ h at Stage 1 load | Stage ≥0 |
| | L2 | 120,000 L bulk farm + polishing | $850k | 10 s | ≈48 h at 8 MW; 70+ h at Stage 2/3 load | Stage ≥2 |
| | L3 | 300,000 L bulk farm + day tanks | $1.8M | 14 s | ≈50 h at 24 MW; ≈25 h at full 48 MW site load | Stage ≥3 |
| `ups-farm` | L0 | 1 × 300 kW UPS + VRLA battery (≈5 min) | included | — | firm 300 kW | Start |
| | L1 | 2 × 750 kW N+1 (Vertiv/Eaton class) + Li-ion | $1.6M | 10 s | firm 750 kW | Stage ≥0 |
| | L2 | 4 × 1,250 kW Galaxy VXL-class, N+1 | $4.4M | 16 s | firm 3,750 kW; PUE credit starts (0.012) | Stage ≥1; substation L1 |
| | L3 | 8 × 1,500 kW Eaton 9395XR-class, N+1 | $9.5M | 22 s | firm 10,500 kW; PUE credit 0.020 total | Stage ≥2; UPS L2 |
| | L4 | 20 × 1,500 kW, N+1 | $21M | 30 s | firm 28,500 kW | Stage ≥3; UPS L3 |
| | L5 | 27 × 1,500 kW, N+1 | $30M | 40 s | firm 40,500 kW; final 30 MW campus | Stage ≥3; UPS L4 |
| `bess` | L0 | No battery storage | — | — | — | — |
| | L1 | 20 MWh / 10 MW BESS containers | $9.0M | 28 s | ancillary revenue $120k/mo; electricity −4%; 5% overload ride-through; outage/grid risk ↓ | Stage ≥3; epms L2, MV L3 |
| | L2 | 60 MWh / 30 MW BESS | $18M | 40 s | ancillary revenue $360k/mo; electricity −7% total; 8% overload ride-through | Stage ≥3; BESS L1 |
| `vdc-800` | L0 | AC distribution only (415/480 V) | — | — | — | — |
| | L1 | 800 VDC sidecar/rectifier station + DC busway (NVIDIA/OCP LVDC basis) | $16M | 30 s | PUE credit 0.020; unlocks Vera Rubin NVL72; busway headroom +25% | Stage ≥3; substation L3, MV L3 |

Note on substation L2 prerequisite: it requires stage ≥1 and MV L2; grid L2 is not required until Stage 2 (utility L1 5 MVA can serve Stage 2's ~2.6 MW peak). Allow substation L2 at Stage ≥1, MV L2 at Stage ≥1. Grid L2 tier is available Stage ≥2; see table. The Stage 1 canonical config uses L1 grid/sub/xfmr/UPS; Stage 2 adds substation/MV/unit L2.

---

#### 4.6.2 Cooling & water upgrades

| Object ID | Tier | Name (real equipment basis) | Cost | Build | Capacity / effect | Prerequisite / stage |
|---|---|---|---|---|---|---|
| `thermal-plant` | L0 | 350 kW air-cooled chiller + 150 kW CRAH fan-wall capacity | included | — | heat rejection firm 350 kW; CRAH 150 kW; air-cooled only | Start |
| | L1 | 2 × Uniflair XCA-class 1,300 kW free-cooling air-cooled chillers (N+1) + 800 kW CRAH/fan walls | $2.6M | 8 s | heat 1,300 kW; CRAH 800 kW; airBase 0.20 with containment (free cooling) | Stage ≥1 |
| | L2 | 3 × 2,500 kW oil-free centrifugal water-cooled chillers (N+1) + 2,500 kW CRAH/fan walls | $6.4M | 18 s | heat 5,000 kW; CRAH 2,500 kW; requires towers L1 + water main L1 | Stage ≥1; thermal L1, towers L1 |
| | L3 | 7 × 2,500 kW water-cooled (N+1) + 6,000 kW CRAH/fan walls | $12.5M | 25 s | heat 15,000 kW; CRAH 6,000 kW | Stage ≥2; thermal L2, towers L2, grid L2 |
| | L4 | 15 × 2,500 kW water-cooled (N+1) + 14,000 kW CRAH/fan walls | $23.0M | 35 s | heat 35,000 kW; CRAH 14,000 kW (final campus) | Stage ≥3; thermal L3, towers L3, substation L3 |
| `cooling-towers` | L0 | None (air-cooled only) | — | — | — | — |
| | L1 | 2 × SPX Marley NC8412-class cells (5,275 kW each, N+1) | $2.4M | 10 s | firm 5,275 kW; evaporative; required for thermal L2 | Stage ≥1; thermal L1 |
| | L2 | 4 × 5,275 kW cells (N+1) | $4.2M | 16 s | firm 15,825 kW | Stage ≥2; towers L1, thermal L2 |
| | L3 | 8 × 5,275 kW cells (N+1) | $8.2M | 24 s | firm 36,925 kW (covers 30 MW campus) | Stage ≥3; towers L2, thermal L3 |
| `fluid-coolers` | L0 | None | — | — | — | — |
| | L1 | 2 × 1,300 kW adiabatic/dry fluid coolers (N+1) | $2.2M | 10 s | firm 1,300 kW heat rejection; dry free cooling; enables non-tower WUE path | Stage ≥2; warmWater45, CDU L1 |
| | L2 | 4 × 1,300 kW fluid coolers (N+1) | $5.2M | 16 s | firm 3,900 kW | Stage ≥2; fluid L1 |
| | L3 | 8 × 2,000 kW fluid coolers (N+1) | $10.5M | 24 s | firm 14,000 kW (needed for final heat rejection + WUE) | Stage ≥3; fluid L2, thermal L3 |
| `cdu-plant` | L0 | None | — | — | — | — |
| | L1 | 2 × Vertiv XDU1350-class CDUs (1,368 kW each, N+1) | $1.6M | 10 s | firm 1,368 kW liquid heat; required for DLC | Stage ≥1; DLC |
| | L2 | 6 × 1,368 kW CDUs (N+1) | $4.2M | 18 s | firm 6,840 kW | Stage ≥2; CDU L1 |
| | L3 | 18 × 1,368 kW CDUs (N+1) | $9.5M | 26 s | firm 23,256 kW | Stage ≥2; CDU L2 |
| | L4 | 32 × 1,368 kW CDUs (N+1) | $14.0M | 34 s | firm 42,408 kW (final campus liquid load) | Stage ≥3; CDU L3 |
| `thermal-store` | L0 | None | — | — | — | — |
| | L1 | Chilled-water thermal storage (≈2,000 m³ / 10 MWh) | $3.2M | 18 s | 30 min cooling ride-through; heatwave cooling penalty halved; chiller cycling ↓ | Stage ≥3; thermal L3, towers L2 |
| | L2 | Expanded thermal storage (≈5,000 m³ / 25 MWh) | $5.8M | 26 s | 60 min cooling ride-through; heatwave cooling penalty eliminated for 1 month | Stage ≥3; thermal-store L1 |
| `heat-reuse` | L0 | None | — | — | — | — |
| | L1 | Heat-pump heat-reuse plant · 1.5 MWth (district/campus heating) | $2.5M | 18 s | +1.5 MWth recovered; heat revenue ≈$24k/mo; rep +4; heatReuseCredit 0.015; needs warmWater45 | Stage ≥3; warmWater45, thermal L3 |
| | L2 | Expanded heat-reuse plant · 10 MWth | $8.0M | 30 s | +10 MWth recovered; heat revenue ≈$160k/mo; rep +8; community permit risk ↓; required? (optional for ≤0.20 WUE goal) | Stage ≥3; heat reuse L1 |
| `water-main` | L0 | Municipal connection · 150 m³/day | included | — | cap 150 m³/day; potable only | Start |
| | L1 | 1,500 m³/day service + metering | $250k | 6 s | cap 1,500 m³/day | Stage ≥0 |
| | L2 | 6,000 m³/day dual municipal + reclaimed main | $1.2M | 14 s | cap 6,000 m³/day; reserves reclaimed supply (needed for potable share upgrade) | Stage ≥3; water treatment L2, storage L2 |
| | L3 | 20,000 m³/day raw-water/industrial main + treatment tie-in | $4.0M | 24 s | cap 20,000 m³/day; drought cap floor raised | Stage ≥4; water main L2, treatment L3 |
| `water-storage` | L0 | 50 m³ fire/raw-water tank | included | — | reserve 1 day | Start |
| | L1 | 500 m³ storage tanks | $180k | 6 s | reserve 7 days at Stage 2/3 use | Stage ≥1 |
| | L2 | 2,000 m³ storage tanks + level gauges | $550k | 10 s | reserve buffer; +7-day formula contribution in waterLimit | Stage ≥2; water-storage L1 |
| | L3 | 5,000 m³ storage + rainwater capture | $1.2M | 14 s | large drought buffer; potable share −0.05 (additional? see note) | Stage ≥4; water-storage L2 |
| `water-treatment` | L0 | Basic filtration | included | — | treatment ×1.0; potable share 1.0 | Start |
| | L1 | Side-stream filtration + scale/corrosion control | $350k | 8 s | WUE ×0.85; potable share 0.90 | Stage ≥0 |
| | L2 | Softening/RO + reclaimed-water tie-in | $1.8M | 16 s | WUE ×0.90 additional; potable share 0.65; enables water main L2 | Stage ≥2; water treatment L1, water main L1 |
| | L3 | Advanced water recycling / zero-liquid-discharge polishing | $4.5M | 24 s | WUE ×0.92 additional (cumulative ×0.704); potable share 0.45 | Stage ≥4; water treatment L2, water main L2 |

**Global cooling-architecture cards** (not separate map objects; surface them as prominent "Cooling Mode" cards under any hall's drawer and in Operations → Cooling. Buying one updates all halls):

| ID | Name | Cost | Build | Effect | Prerequisite |
|---|---|---|---|---|---|
| `containment` | Hot/Cold-Aisle Containment Retrofit (clear panels/doors, end-of-row doors, overhead panels) | $450k | 8 s | Air racks up to 40.8 kW/rack at full rating; airBase 0.42 → 0.28 (or 0.20 with thermal ≥L1); unlocks Stage 1 goal | Stage ≥0 |
| `rdhx` | Rear-Door Heat Exchangers for air racks | $1.2M | 12 s | 85% of air-rack heat moves to water loop; air racks stay eligible for B200 57.2 kW racks without DLC; cooling overhead for air racks drops (see PUE formula); adds silver rear doors + hoses | Stage ≥1; thermal L2, containment; uses facility water loop (CDU not required for RDHx) |
| `dlc` | Direct-to-Chip Cold Plates + rack manifolds | $2.8M | 16 s | Unlocks liquid racks (GB200, GB300, Vera Rubin; B200 optional with DLC); 88% of liquid-rack heat to CDU loop; adds aqua/coral manifolds and overhead coolant headers in halls | Stage ≥1; thermal L2, towers L1, CDU L1, containment |
| `warmWater45` | Warm-Water 45°C DLC setpoint (ASHRAE W45 / NVIDIA 45°C inlet) | $1.5M | 12 s | Liquid cooling overhead drops (0.15 → 0.095 or 0.065 with fluid coolers); tower WUE factor 1.8 → 0.45; unlocks heat reuse & fluid coolers; pipes turn coral-orange | Stage ≥2; DLC, CDU L2 |
| `immersion` (optional stretch) | Two-phase/1-phase Immersion R&D Basin in `immersion-lab` | $6.0M | 30 s | Adds +1 Field Guide module, +5 rep, and a cosmetic 6-rack immersion tank in the lab; grants a permanent 2% cooling overhead reduction for DLC via "immersion research" (no separate rack type required) | Stage ≥4; fab-lab L2, warmWater45 |

Note: In the water formula, `potableShare` is set by water-treatment tier (1.0 / 0.90 / 0.65 / 0.45). Water storage L3 does **not** change the potable-share number; its flavor text says it adds rainwater capture, which is already included in the WUE × treatment multiplier. Do not double-count.

---

#### 4.6.3 Compute halls, racks, fabric, and meet-me upgrades

| Object / system | Tier or action | Cost | Build timer | Capacity / effect | Prerequisite / stage |
|---|---|---|---|---|---|
| `pilot-hall` | Shell (4 rack slots) | included | — | 4 slots; air cooling; cutaway | Start |
| `hall-a` "Atlas Hall" | Build shell (12 rack slots, 2 rows × 6) | $2.2M | 22 s | Air-capable hall; 12 slots; colored tangerine fascia | Stage ≥0 |
| `hall-b` "Boreal Hall" | Build shell (24 rack slots, 4 rows × 6) | $3.6M | 28 s | Liquid-ready hall; 24 slots; leaf-green fascia; 250 kW/rack busway-ready | Stage ≥1; DLC, CDU L1 |
| `hall-c` "Cascade Hall" | Build shell (48 rack slots, 6 rows × 8) | $5.8M | 36 s | Liquid/high-density; 48 slots; royal-blue fascia; 250 kW/rack-ready | Stage ≥2; DLC, thermal L3, fabric L2 |
| `hall-d` "Sovereign Hall" | Build shell (72 rack slots, 6 rows × 12) | $8.5M | 45 s | Flagship liquid hall; 72 slots; violet fascia; 800 VDC-ready busway/DC busbar | Stage ≥3; vdc-800, DLC, thermal L4, fabric L3 |
| Any **node rack** | Add 1 node (8 GPUs) | node price ($280k H100, $360k H200, $200k MI300X, $430k B200) + $60k frame if empty | 2 s (1.2 s with dock L1) | +8 GPUs; +IT kW (10.2 / 10.2 / 8.0 / 14.3 kW); cumulative per rack | Model unlocked; cooling prerequisite (B200 needs DLC or RDHx); rack units <4 |
| Any **node rack** | Retrofit all units to another 8-GPU model | `units × newPrice − 0.25 × units × oldPrice` | 4 s | Model changes; kW, $/GPU-hr, fabric ports/GPU, rank change; GPU count unchanged | Target model unlocked; cooling prerequisite |
| Any slot | Install rack-scale NVL72 or replace existing rack | `newRackPrice − 0.25 × oldRackCapex` (if replacing) | 8 s | 72 GPUs, 132 / 135 / 227 kW, 144 / 144 / 288 fabric ports; replaces node rack contents | GB200: Stage ≥2 + DLC + CDU ≥L1; GB300: Stage ≥2 + DLC + CDU ≥L1; Vera Rubin: Stage ≥3 + vdc-800 + warmWater45 + CDU ≥L2 |
| Any rack-scale | Upgrade GB200 → GB300 → Vera Rubin | new rack price − 25% old rack price | 8 s | New GPU model, rate, rack power, rank, ports | Same as install target |
| `fabric-core` | L0 · Edge leaf-spine | included | — | **32 usable fabric ports** (400G-equiv) | Start |
| | L1 · 400G InfiniBand leaf-spine (QM9700-class 51.2 Tb/s switches) | $5.5M | 12 s | **1,024 usable ports** | Stage ≥0 |
| | L2 · 800G Spectrum-X Ethernet (SN5600-class 51.2 Tb/s) | $18M | 20 s | **4,096 usable ports** | Stage ≥1 |
| | L3 · 800G IB/Ethernet spine (Quantum-X800 / Spectrum-X class) | $52M | 35 s | **16,384 usable ports** | Stage ≥2 |
| | L4 · Hyperscale optical fabric | $145M | 55 s | **65,536 usable ports** | Stage ≥4 |
| `meet-me-room` | L0 · Single 10G transit, 1 carrier | included | — | Contract eligibility Tier 0; no redundancy | Start |
| | L1 · Dual-carrier 2×100G + meet-me cage | $380k | 8 s | Carrier diversity (fiber cut rides through); enables C3/C6/C8 | Stage ≥1 |
| | L2 · 4×400G diverse fiber paths | $1.4M | 14 s | Low-latency premium; enables C10/C11; fiber-cut loss eliminated | Stage ≥4 |
| | L3 · Dark-fiber ring + internet exchange | $3.5M | 24 s | Enables C12; rep +5 on purchase; latency badge "<5 ms regional" | Stage ≥4 |

**Progression & unlock matrix for compute:** H100 (start) → H200 + MI300X (Stage ≥1; MI300X also requires `fab-lab` L1) → B200 (Stage ≥1; DLC or RDHx) → GB200 NVL72 (Stage ≥2) → GB300 NVL72 (Stage ≥2) → Vera Rubin NVL72 (Stage ≥3; vdc-800 + warmWater45 + CDU ≥L2). Hall B unlocks Stage ≥1; Hall C Stage ≥2; Hall D Stage ≥3. If a player tries to install an available rack without enough cooling/fabric/power, allow the purchase only if the hard rack prerequisite is met, but show a red warning in the confirmation if the site will throttle (never silently brick the purchase; the alert system explains the fix).

---

#### 4.6.4 People, operations, community, and certifications

| Object / system | Tier | Cost | Build | Effect | Prerequisite / stage |
|---|---|---|---|---|---|
| `noc-admin` | L0 · Site office + 2-person NOC | included | — | automation 0%; incident duration ×1.0 | Start |
| | L1 · 24/7 NOC + BMS/DCIM video wall | $650k | 10 s | automation 15% fewer FTE; incident duration ×0.80; unlocks NOC-dependent contracts; completes Stage 0 requirement | Stage ≥0 |
| | L2 · AI-assisted DCIM + predictive maintenance | $2.2M | 18 s | automation 25% total; incident duration ×0.65; GPU failure events −30%; repair costs −15% | Stage ≥1; NOC L1, epms L1 |
| | L3 · Campus command center + cyber telemetry | $6.0M | 30 s | automation 35% total; incident duration ×0.50; cyber incident chance −35%; +5 rep on purchase | Stage ≥3; NOC L2 |
| `training-center` | L0 · On-the-job training room | included | — | no bonus | Start |
| | L1 · Critical Facilities Academy | $450k | 8 s | +10% staff effectiveness → human-error/failed-procedure incident chance ×0.90 | Stage ≥0 |
| | L2 · AI & Data Center Institute | $1.8M | 16 s | −10% staff cost; model training timers −20%; unlocks M4/M5 prerequisites; +5 rep on purchase | Stage ≥1; training L1, fab-lab L1 |
| | L3 · Global Talent Hub | $4.5M | 25 s | required FTE −10%; incident duration ×0.90; +8 rep; enables C12? (C12 needs fab-lab L3 + certs, not training L3) | Stage ≥3; training L2, NOC L2 |
| `security-gate` | L0 · Fence, badge gate, barrier arm, basic CCTV | included | — | baseline security | Start |
| | L1 · Mantrap, biometrics, 24/7 guards, loading-dock screening | $550k | 8 s | physical/cyber incident chance ×0.75; enables SOC 2 | Stage ≥0 |
| | L2 · Layered security + SOC 2 controls + CCTV analytics | $1.4M | 14 s | incident chance ×0.55; SOC 2 prerequisite; +3 rep | Stage ≥1; security L1 |
| | L3 · Zero-trust operations + thermal/drone perimeter | $3.0M | 24 s | incident chance ×0.40; sabotage/theft eliminated; +5 rep; required flavor for sovereign | Stage ≥3; security L2 |
| `fab-lab` | L0 · Empty workshop | included | — | — | Start |
| | L1 · GPU burn-in & repair lab | $900k | 10 s | unlocks MI300X; compute maintenance ×0.85; repair downtime −50%; GPU failure events show "spares swapped" message | Stage ≥1 |
| | L2 · Liquid-cooling & silicon R&D lab | $2.6M | 18 s | cooling overhead ×0.97 (global PUE factor); unlocks `immersion` stretch; leak-incident chance −50%; unlocks M6 prereq | Stage ≥2; fab-lab L1, DLC |
| | L3 · Model foundry | $12M | 35 s | model R&D costs −25%; required for M6; +8 rep on purchase; enables repeatable endgame optimization | Stage ≥3; fab-lab L2, training L2 |
| `loading-dock` | L0 · Small staging pad | included | — | baseline | Start |
| | L1 · Dock automation + GPU staging | $420k | 8 s | rack/node install timers ×0.6; bulk-fill queues up to 4 racks in parallel | Stage ≥0 |
| | L2 · Cross-dock + spare-parts cage | $1.1M | 14 s | hardware failure downtime −30%; maintenance costs ×0.95; needs NOC ≥L1 | Stage ≥1; dock L1 |
| `parking` (decorative/bonus) | L0 · Basic parking lot | included | — | — | Start |
| | L1 · Solar canopy + EV charging | $850k | 8 s | electricity cost −2%; +2 rep; visual: blue solar canopy + EVs | Stage ≥0 |
| `solar-field` | L0 · Empty green lot | — | — | — | — |
| | L1 · 2 MW solar + 4 MWh battery | $3.5M | 22 s | electricity cost −6%; +5 rep; grid-outage ride-through +15 min for essential loads | Stage ≥1; parking L1 |
| | L2 · 6 MW solar + 12 MWh battery | $8.0M | 30 s | electricity cost −12% total; +8 rep | Stage ≥3; solar L1 |
| `plaza` | L0 · Small courtyard | included | — | — | Start |
| | L1 · Community plaza & café | $650k | 8 s | +5 rep; permit/community-review delays −50% | Stage ≥0 |
| | L2 · Visitor center + heat-reuse pavilion | $1.6M | 16 s | +8 rep; drought/permit events softened; visual: bright pavilion + people | Stage ≥1; plaza L1, pond L1 |
| `retention-pond` | L0 · Stormwater retention pond | included | — | baseline; visual pond + reeds | Start |
| | L1 · Stormwater + biodiversity park (native meadow, pollinator garden, paths) | $480k | 10 s | +5 rep; water-permit/drought impact ×0.8; +community trust | Stage ≥1 |
| `immersion-lab` (optional stretch) | L0 · Empty | — | — | — | — |
| | L1 · Immersion R&D Basin | $6.0M | 30 s | see `immersion` global card; +5 rep | Stage ≥4; fab-lab L2 |

**Certifications** (surface as a "Certifications" section inside `noc-admin` drawer and in Operations → Compliance; each can be bought once):

| Certification | Cost | Timer | Requirements | Effect |
|---|---|---|---|---|
| **Uptime Tier III Design & Facility** | $1.2M | 25 s | Stage ≥1; containment; utility-feed ≥L1; UPS ≥L2; generators ≥L1; cooling-towers ≥L1; NOC ≥L1 | Unlocks enterprise contracts requiring Tier III; +8 rep |
| **SOC 2 Type II** | $450k | 12 s | Stage ≥1; security-gate ≥L2; NOC ≥L1 | Unlocks C4/C5/C6/C7/C9; +4 rep |
| **Uptime Tier IV** | $4.5M | 40 s | Stage ≥3; utility-feed ≥L3; UPS ≥L4; generators ≥L3; thermal-plant ≥L3; cooling-towers ≥L2; meet-me ≥L2; NOC ≥L2; MV ≥L3 | Unlocks C11/C12; +12 rep |
| **ISO 27001** | $650k | 16 s | Stage ≥3; security-gate ≥L2; meet-me ≥L1; training ≥L2 | Unlocks C10/C11/C12; +4 rep |
| **ISO 50001 (energy management)** | $300k | 10 s | Stage ≥3; epms ≥L1; training ≥L1 | PUE credit 0.005 (fold into PUE as `- (iso50001 ? 0.005 : 0)`); +4 rep |
| **ISO 14001 / Water Stewardship** | $400k | 12 s | Stage ≥3; water-treatment ≥L1; water-storage ≥L1; retention-pond ≥L1 | +4 rep; drought/permit risk ×0.85; required for Stage 5 "all 6 certifications" |

**Stage-5 requirement "all 6 certifications"** means all six rows above. `Tier III` and `SOC 2` are counts 1–2, `Tier IV`, `ISO 27001`, `ISO 50001`, `ISO 14001` are counts 3–6.

**Total upgrade content:** 10 power objects with 36 paid tiers + 5 cooling/water plant objects with 19 paid tiers + 3 water objects with 9 paid tiers + 5 global cooling cards + 5 halls + 4 rack families with 7 GPU models + 4 fabric tiers + 3 meet-me tiers + 7 operations objects with 19 paid tiers + 6 certifications + 6 model tiers = **100+ distinct purchases** before repeatable endgame goals.

---

### 4.7 Cross-effect matrix

Use this to write upgrade preview lines and to test interdependencies. `↑` increase, `↓` decrease, `⇄` shifts between systems, `✓` unlock/requirement.

| Upgrade | IT capacity / output | Power demand | Cooling load / water | PUE / WUE | Network / staff / risk |
|---|---|---|---|---|---|
| H100 → H200 retrofit | Same GPUs, $/GPU-hr ↑ 28%, memory 80→141 GB | Same kW/GPU | Same heat/kW | Neutral | Rank 1→2; larger model contracts open |
| Add B200 nodes/racks | 2× FP8 dense vs H100; rank 3, rate $8.82 | 1,000 W/GPU; 57.2 kW per 4-node rack | Needs DLC or RDHx; heat ↑ | DLC lowers cooling overhead; water depends on heat rejection | Fabric ports/GPU 1→2; requires cooling unlock |
| GB200 → GB300 NVL72 | +50% dense FP4, 20 TB HBM3e, rate ↑13% | 132→135 kW/rack | 90% liquid / 10% air | Same architecture | Fabric ports 144/rack; rank 4→5 |
| GB300 → Vera Rubin NVL72 | NVFP4 2,520 PFLOPS dense; 20.7 TB HBM4; rate ↑29% | 135→227 kW/rack (+68%) | 100% liquid; 45°C warm loop | Warm water + fluid coolers slash PUE/WUE | Fabric 288 ports/rack (4×/GPU); needs 800 VDC, CDU ≥L2, Stage 3 |
| Containment | Air racks full rating (40.8 kW) | Small fan/pump change | Air mixing ↓ | Air cooling overhead 0.42→0.28/0.20; PUE ↓ | Enables Stage 1; prerequisite for Tier III |
| RDHx | B200 air racks allowed (57.2 kW) without DLC | Small pump power | 85% of air-rack heat ⇄ to water loop | Air-rack overhead ↓ | Adds facility-water dependency; water use changes with heat rejection |
| DLC + CDU | Unlocks 132–227 kW racks | CDU pumps (≈1–3% of IT load) | 88% heat ⇄ to CDU/facility water; CRAH still handles 12% | Liquid cooling overhead ≤0.15; PUE ↓; WUE depends on towers/fluid coolers | Requires CDU capacity; leak/maintenance risk covered by Fab Lab/NOC |
| Warm-water 45°C | No change | Chiller energy ↓ | More dry free cooling hours | Tower WUE factor 1.8→0.45; PUE ↓ | Unlocks heat reuse/fluid coolers; Vera Rubin requirement |
| Fluid coolers L1–L3 | No change | Fan power rises slightly at peak; less chiller use | Dry heat rejection ↑, tower share ↓ | WUE drops sharply; heat rejection capacity rises | Needed for final 30 MW + WUE ≤0.20; takes WUE pressure off drought events |
| Cooling towers L1–L3 | No change | Pumps; water evaporation | WUE high (1.5–1.8) until warm-water + fluid coolers | Enables water-cooled chillers; PUE ↓ vs air-cooled at scale; water ↑ | Drought/plume/community exposure ↑ unless mitigated |
| Water treatment L1–L3 | No change | Minor pumps | WUE ×0.85/0.90/0.92; potable share 1.0→0.45 | WUE ↓, potable use ↓ | Needed for ISO 14001/Stage 5; enables reclaimed water |
| UPS tiers | No change | Efficiency ↑ (credit 0.012 + 0.008) | Neutral | PUE ↓ | Capacity bottleneck relief; higher tiers enable Tier III/IV |
| 800 VDC | Vera Rubin allowed | Electrical losses ↓ (credit 0.02) | Neutral | PUE ↓ ~0.02 | Copper/busway headroom ↑; major CapEx |
| BESS | 5–8% overload ride-through | Losses tiny | Neutral | Electricity bill −4/−7% | Ancillary revenue; outage/grid event severity ↓ |
| Fabric tiers | Prevents compute throttling | Switch power included in baseline | Neutral | Neutral | Fabric ports gate every GPU install; lower tiers block Blackwell/Vera |
| AI model tiers | No hardware change | Slight inference overhead already in utilisation? (no extra kW) | Neutral | Neutral | modelMult 1.00→1.75 on eligible revenue; unlocks contract templates |
| NOC L1–L3 | No change | Small office load | Neutral | Neutral | FTE required ↓ 15/25/35%; incident duration ↓; GPU/cyber incidents ↓ |
| Training L1–L3 | Model timers ↓ | Neutral | Neutral | Neutral | Human error ↓; staff cost ↓ 10%; reputation ↑ |
| Security L1–L3 | No change | Neutral | Neutral | Neutral | Incident chance ×0.75/0.55/0.40; required for SOC2/ISO |
| Fab Lab L1–L3 | Unlocks MI300X; model R&D −25% | Small lab load | Cooling overhead ×0.97 at L2 | Small PUE improvement | Maintenance ↓, repair downtime ↓, M6 prereq |
| Certifications | Unlock higher contract tiers | Neutral | Neutral | ISO 50001 PUE −0.005 | Reputation +; enterprise/sovereign trust |
| Community/landscape upgrades | No change | Neutral | Drought/permit pressure ↓ | Neutral | Reputation +; incident/permit delays ↓ |

---

### 4.8 Incidents, weather, and grid events

Events make the trade-offs real and teach operations. Roll random events once per completed **sim month** (accumulate fractional months in the tick); also script key first-time events so every player meets the core lessons. Each event pushes an alert to the Operations log, shows a short dismissible lesson card the first time, and animates the affected objects. No event may permanently destroy progress or trigger a game over.

| Event | Trigger / base chance | Immediate effect | Mitigations (checked in order) | Lesson |
|---|---|---|---|---|
| **Grid disturbance / storm** | 5%/month base; first scripted after Stage 1 starts | Generators attempt to carry site. `backupCoverage = min(1, generatorFirmKW / peakFacilityKW)`. Fuel hours = `usableFuelL / (peakFacilityKW × backupCoverage × 0.25 + 0.01)`. If coverage ≥1 and fuelHours ≥ 4: zero downtime, 4 h fuel burned, rep +1 ("seamless islanding"). Else downtime = `4 × (1 − backupCoverage)` h (minimum 1 h), lost revenue for those hours, SLA checks on all contracts, rep −2. | Dual utility feed L1/L3 cuts chance ×0.7/×0.65; microgrid (BESS L1/L2 or solar L1+) cuts ×0.75; generators/fuel capacity remove downtime; EPMS/NOC shorten recovery. | Power is the #1 cause of real outages; backup only works if generators, fuel and maintenance are sized together. |
| **Summer heatwave** | Jul–Aug only; 35% per summer month; first scripted at Stage 2 start | Cooling capacity ×0.92 for the month; PUE +0.02; water demand ×1.25. If heatwave causes coolingLimit <1, racks throttle (opsFactor clamped) and alert shows. | Thermal storage L1 halves cooling penalty and removes water spike; L2 removes cooling penalty entirely; warm-water DLC + fluid coolers keep coolingLimit high; water storage covers extra water. | Hot weather makes heat rejection harder — this is why dry/adiabatic coolers and thermal storage exist. |
| **Drought / water restriction** | Summer months, 25% chance if Stage ≥2 and WUE > 0.6 (or once at Stage 3 if towers active); scripted first time towers exceed 1,000 m³/day | Water-main cap ×0.70 for 1–2 months. If `waterLimit < 1`, show "Water shortfall" alert and auto-order emergency trucked water at **$8/m³** for the shortfall if cash > $100k (adds to ledger); otherwise cooling throttles. | Water storage reserve raises the cap; water-treatment L2/L3 + water-main L2/L3 rely on reclaimed/raw water; ISO 14001 + biodiversity park reduce chance ×0.7; warm-water DLC + fluid coolers cut demand dramatically. | Evaporative cooling is cheap in energy but exposes you to water stress; reclaimed water and dry cooling are resilience investments. |
| **Carrier fiber cut** | 1.2%/month | If meet-me ≥L1 (dual carrier): rides through with no downtime, log "rerouted". Otherwise 2 h downtime, rep −2, SLA checks. | Meet-me L1/L2/L3; NOC faster reroute reduces duration ×0.5 (min 0.5 h). | Two diverse fiber paths are as important as two power feeds. |
| **GPU batch fault** | `0.01 + min(0.20, GPUs / 80,000)` per month | One rack's GPUs run at 50% for 1 h; repair cost = `0.0004 × computeCapexBasis`; rep −1 if downtime breaches SLA. | Fab Lab L1 cuts repair cost 15% and removes 50% of downtime; Loading Dock L2 cuts downtime 30%; NOC L2 reduces chance 30%; spares are abstracted in maintenance cost. | At 16,000-GPU scale, real fleets see a job interruption every few hours; spares, burn-in and checkpointing matter. |
| **Cyber / DDoS attempt** | 2.5%/month ×(1 + rep/150); first scripted after first public contract | 2–4 h partial downtime (50% capacity), rep −2, lost revenue; no direct data-loss narrative. | Security L1/L2/L3 multipliers 0.75/0.55/0.40; NOC L3 ×0.65; meet-me L2/L3 reduces chance ×0.7; downtime duration ×NOC duration factor. | Security is layered: people, processes, physical access, network diversity, monitoring. |
| **Human error / failed procedure** | 2.5%/month while staffCount < requiredFTE or early stages; ×0.9 Training L1; ×0.65 NOC L3 | 1–2 h partial downtime (50% capacity), rep −1, SLA checks. | Training L1/L2, NOC automation, auto-staff ON, Fab Lab procedures; Training L3 cuts duration 10%. | Two-thirds of operators struggle to hire qualified staff; procedures and training reduce human error. |
| **Scheduled generator test** | Every 3rd month (cosmetic + ledger) | 30 min fuel burn, no downtime. Shows animated exhaust/fans; if fuel would drop below 12 h reserve, log a warning only. | Fuel farm levels; refill automatically when below 35% (tanker arrival animation, small refill cost included in electricity/ops overhead). | Generators sit idle; monthly load tests prove they will start when needed. |
| **Utility study delay** | On grid L3/L4 purchase: 25% chance | Adds +20 s to the grid upgrade timer; log "Utility study requested additional data". | EPMS L1 reduces to +10 s; EPMS L2 removes. | Interconnection queues and studies are the real critical path to growth. |

`usableFuelL = fuelFarmLiters × 0.9` (10% unusable/margin). Refill is automatic; refilling cost is folded into opex, so the strategic resource is **fuel hours**, not diesel price. Display fuel hours at full site load in the generator drawer: `usableFuelL / (peakFacilityKW × 0.25)` (if generators cover peak).

---

### 4.9 Save, local profiles, reset, and testing tools

No backend or real online accounts are required. "Accounts" are bright, friendly **local profiles** stored in `localStorage` (with JSON export/import for backup/testing). If online auth is ever added, treat it as a separate future integration; the game must be fully playable offline.

- **Profile slots:** up to 3 local profiles. Each stores `{ id, displayName, companyName, accentColor, createdAt, updatedAt, state }`. First launch creates "Founder" / "Lumen Compute"; show it in Settings/Profile menu, editable. Active profile ID stored under `oligarchy.activeProfile.v1`.
- **Autosave:** write the active state to `oligarchy.profiles.v1` every **5 seconds**, on `visibilitychange` (hidden), and before unload; also after major events (upgrade complete, contract signed, stage complete, reset). Use try/catch for quota errors and show a non-blocking "Saving paused — storage full" warning. Debounce so expensive saves do not run every frame.
- **State version:** include `schemaVersion: 1`. On load, if version mismatches, run a migration map; if migration fails, keep a backup key `oligarchy.backup.<timestamp>` and start fresh with an explanatory toast. Never silently wipe a save.
- **Manual controls (Menu → Settings / Profile):** `Save now`, `Export save (.json)`, `Import save` (validate shape and version; show summary before replacing), `Switch profile`, `New profile`, `Delete profile`.
- **Reset progress (explicit requirement for testing):** button in Menu "Reset progress…". Opens a confirm modal that states exactly what will be cleared: funds, racks, upgrades, contracts, model tiers, reputation, stage, timers; keeps profile name/company and Field Guide read-state? Recommend clearing everything except profile identity and settings. Require a second explicit click (`Reset everything`); optional type-to-confirm only for Delete profile, not for the frequent reset. After reset: state returns to initial factory state (Stage 0 start: $650k, 16 H100 GPUs, zeroed progress, fresh starter contracts, January 2027), autosave written, map camera refocused on Pilot Hall, 3–4 coach marks reset to "not dismissed"? Keep coach marks enabled by default via a checkbox "Show onboarding again" (default ON for reset to help testing). Also show a toast "Progress reset". A `Fast test` toggle in Settings can set speed multiplier ×8 and skip timers for QA without changing the map or balance (optional, clearly labeled).
- **Deterministic PRNG:** store a seed and roll counter so QA can reproduce events; reset seeds from `Date.now()` unless a `?seed=123` query param is supplied. Never use `Math.random()` directly in simulation; use a seeded helper.
- **Reset must work even during pause/construction/outage:** cancel all timers, queues, incident modals and open drawers, then reinitialize from `createInitialState(profile)`.

---

### 4.10 UI structure and interaction rules

**Screens/layers**

1. **Map canvas** (always visible, full viewport behind UI).
2. **Top bar:** wordmark + stage chip (left); money pill with monthly net on hover/tap, speed controls, menu (right).
3. **Objective chip** (bottom-left): current stage next action; click → Stage drawer with checklist, grant, unlocks, real-world "why this milestone" note.
4. **Action pills** (bottom-right): Contracts, Field Guide, Flows, Alerts.
5. **Object Drawer** (right side / mobile bottom sheet): the core interaction surface. Tabs when relevant: `Overview`, `Upgrades`, `Field Notes` (rack drawer: `Rack`, `Model`, `Field Notes`).
6. **Stage drawer:** current stage checklist with live progress bars, reward/grant button, unlock list, and "what this is in real life" paragraph.
7. **Contracts drawer:** three offers, active contracts (progress, revenue/mo, SLA, cancel), completed list, reputation summary, market rate strip (H100/H200/B200/B300/etc. base rates with "on-demand index" note).
8. **Operations drawer:** ledger summary (revenue lines, cost lines, net, loan balance), gauges for Power / Cooling / Water / Fabric / Staff, PUE/WUE/uptime chips, object list (searchable jump list for keyboard/accessibility), staffing toggle, flows legend.
9. **Field Guide:** unlocked concept cards, grouped, with read checkmarks and Sources section.
10. **Menu/Settings modal:** profile, save/export/import, reset, reduced motion, sound on/off (if any; default ambient off), onboarding toggle, "Fast test" optional.
11. **Modals:** stage completion, contract completion, first-time lesson cards, confirmations (upgrade with warnings, reset, cancel contract). Keep one modal at a time; Esc closes non-critical ones; stage/contract modals have one clear primary button.

**Click / hover behavior**

- Hover object or rack: subtle lift (2 px), category-colored outline, cursor pointer; 700–900 ms later show a small warm tooltip chip: name + one-line status + prompt "Click to inspect". No giant hover cards.
- Click object: select it (ring on ground + outline), open Object Drawer, gently ease camera only if object is hidden behind the drawer (pan a little left; never disorient). Clicking the canvas outside closes the drawer. Clicking another object switches the drawer content with a 120 ms fade/slide.
- Rack selection: clicking a rack opens the **Rack** drawer, not the hall drawer; clicking the hall floor/walls/header opens the **Hall** drawer with a slot list (numbered chips showing each rack's model and GPU count) and buttons "Fill empty slots…", "Retrofit all…", "Cooling mode". This satisfies both "click the GPU rack" and bulk management.
- Upgrade card interaction: hover/focus shows effect preview; click opens a compact confirmation inside the drawer only if the purchase triggers a warning (would exceed power/cooling/water/fabric) or is irreversible-ish (large > $10M or retrofit). Confirm button includes cost; on confirm, deduct cash, start timer, lock card in "Building…" state with countdown ring. On completion, toast + soundless sparkle + drawer refreshes to new tier. If cash is insufficient, button disabled with "Need $X more" or "Bridge loan $X" note; no dead-end.
- Construction can run in parallel across different objects, unlimited; each rack queues its own node/retrofit actions sequentially; Loading Dock L1 allows up to 4 racks to process bulk-fill installs in parallel.
- Bulk actions: Hall drawer "Fill empty slots" opens a small picker (GPU model, count) and queues that model into each empty slot at the same total cost; each slot shows its own timer; all output is automatic and independent.
- Keyboard: Esc closes drawer/modal; `Space` toggles pause when no input focused; `1/2/3` = 1×/2×/4×; `F` toggles Flows; `M` opens menu? Avoid overriding browser shortcuts. Tab cycles pills; Object Drawer focus-trapped; return focus to trigger on close.
- Touch: tap selects/previews; second tap on a selected object's "Open" chip or immediate tap (setting) opens drawer. Pinch zoom; one-finger pan only when not starting on an object (or drag threshold > 8 px starts pan). Bottom sheet draggable; no hover-only information.

**Money subtleness rule:** the main HUD shows only total funds in a single small pill; net/month and the ledger live in a hover tooltip and Operations drawer. The starter cash and grants are shown in the money pill/tooltip and notifications. Never stack multiple currency counters or large graphs on the main screen.

---

### 4.11 Balance tables and pacing checks

All figures below are `[GAME]` model outputs for the canonical stage configs in §4.4, at **85% utilisation**, **base GPU rates**, **no contract price premium and no model multiplier** (so real in-game revenue is typically higher once M1+ and premium contracts are active). Opex includes electricity ($0.10/kWh), staff, compute maintenance (with Fab Lab L1 15% discount from Stage 1+ and NOC automation), infrastructure maintenance, 2% bandwidth/insurance/sales, and water. Infrastructure capex basis values are approximate "typical built" totals for maintenance; real player builds vary.

| Stage (complete) | GPUs / Peak IT | Model mix | Compute capex | Typical infra capex basis | PUE / WUE | Revenue/mo (base 85%) | Opex/mo (approx) | Net/mo (approx) |
|---|---|---|---|---|---|---|---|---|
| **0 start** | 16 / 0.020 MW | 2× H100 nodes | $0.62M | $4.0M | 1.50 / 0.05 | $0.046M | $0.043M | **+$0.003M** |
| **0 complete** | 32 / 0.041 MW | 4× H100 nodes | $1.18M | $5.2M | 1.50 / 0.05 | $0.091M | $0.051M | **+$0.040M** |
| **1 complete** | 512 / 0.653 MW | 4× H100 racks, 12× H200 racks | $22.7M | $34M | 1.28 / 0.05 | $1.77M | $0.31M | **+$1.46M** |
| **2 complete** | 1,280 / 2.026 MW | + 24× B200 racks (4 nodes each) | $65.4M | $104M | 1.21 / 1.53 | $5.97M | $0.84M | **+$5.13M** |
| **3 complete** | 4,832 / 8.681 MW | + 24× GB200, 36× GB300 racks | $231.5M | $228M | 1.13 / 0.34 | $29.56M | $2.86M | **+$26.70M** |
| **4 complete** | 6,560 / 13.097 MW | 72× GB300 racks, 12× Vera Rubin racks | $374.3M | $470M | 1.10 / 0.12 | $44.27M | $4.54M | **+$39.73M** |
| **5 complete** | 9,152 / 21.269 MW | 72× GB300 racks, 48× Vera Rubin racks | $608.3M | $560M | 1.10 / 0.15 | $66.79M | $6.92M | **+$59.87M** |
| **6 complete** | 10,880 / 30.029 MW | 36× GB300 racks, 108× Vera Rubin racks | $861.5M | $650M | 1.09 / 0.20 | $86.82M | $9.41M | **+$77.42M** |

Notes:
- Stage 3 WUE = 1.53 → 0.34 after warm-water + fluid coolers L1 + treatment L1. Stage 4 needs fluid coolers L3 built to hit WUE ≤0.22. Stage 5 needs treatment L3 and heat reuse L1 to hit WUE ≤0.20 and PUE ≤1.12. Stage 6 PUE ≈ 1.09–1.10.
- Labour is intentionally heavy early (3 FTE = $30k/mo against a $46k start revenue) and economically tiny late (~0.2% of revenue). This matches the real industry: early sites are people-heavy; hyperscale revenue dwarfs payroll. It also makes early cash tight enough that filling the rack and signing C1 matter.
- Stage grants ($2M, $6M, $18M, $45M, $100M, $200M) are the main accelerant between chapters. Without them, payback on racks is roughly 10–16 months; with them, players can pre-build the next infrastructure tier while revenue compounds.
- Contract premium/model multipliers are not included above. With M2+ and enterprise contracts, revenue at the same GPU count can be 15–40% higher. Conversely, overbuilding without contracts leaves spot-only fill at ~72–83% of GPUs, lowering revenue sharply — a deliberate lesson in demand risk.

**Pacing targets (tune in playtest; these are `[GAME]` goals, not guarantees)**

| Stage transition | Target real time at 1× | Target at 4× | Gate that paces it |
|---|---|---|---|
| Start → Stage 0 complete | 3–6 min | 1–2 min | Buy 2 H100 nodes; sign C1; NOC L1; claim seed extension |
| Stage 0 → Stage 1 complete (0.6 MW) | 12–20 min | 4–7 min | Build Hall A; fill 12 H200 racks; containment; utility/sub/UPS/gens L1; fabric L1; $6M grant after |
| Stage 1 → Stage 2 complete (2.0 MW) | 20–35 min | 6–10 min | Build Hall B; DLC/RDHx; thermal L2 + towers + CDU L1; B200 racks; sub/MV/xfmr/UPS L2; fabric L2; Tier III + SOC 2; enterprise contract |
| Stage 2 → Stage 3 complete (8 MW) | 30–45 min | 8–12 min | Hall C; GB300/GB200; warm water + fluid coolers; thermal L3, towers L2, CDU L3, UPS L3, gens L2, grid L2, fabric L3; WUE ≤0.50 |
| Stage 3 → Stage 4 complete (12 MW) | 30–50 min | 8–14 min | Hall D; Vera Rubin racks; 800 VDC; thermal L4, towers L3, CDU L4, fluid L3, UPS L4, gens L3, grid/sub/MV/xfmr L3; fabric L3→L4 later; Tier IV + ISOs; M5; sovereign contract |
| Stage 4 → Stage 5 complete (20 MW) | 35–55 min | 9–15 min | Fill Hall D Vera racks; fluid L3; fabric L4; water L3; M6; heat reuse L1; Tier IV; WUE ≤0.22; Rep ≥80 |
| Stage 5 → Stage 6 finale (30 MW) | 20–35 min | 5–10 min | Fill remaining racks with Vera Rubin/GB300; all 6 certs; PUE ≤1.10; WUE ≤0.20; Rep ≥90; hold SLA target 12 months |
| **Full run** | **≈ 2.5–4 h** | **≈ 40–65 min** | Add post-game "Ongoing Optimization" goals for long-tail play |

**Repeatable/endgame goals (after Stage 6):** PUE ≤1.08; WUE ≤0.16 (requires best treatment + fluid coolers); Reputation 100; all 160 rack slots filled (max 160×72 Vera GPUs = 11,520 GPUs, 36.3 MW); "Museum Row" (at least one rack of each GPU model kept online); perfect SLA year. These are optional achievements, not new currencies.

### 4.12 Anti-softlock and quality rules

1. **Never trap the player with zero cash and zero income.** Bridge loan (auto, up to `max($2M, 4× monthlyOpex)`), automatic pause at limit, and clear suggestions. Starter contract C1/C2 always available. Spot market always absorbs some capacity.
2. **Never allow an irreversible purchase that makes the game unwinnable.** Power/cooling/network shortages throttle temporarily; they do not permanently break racks. Excess FTEs auto-adjust only when Auto-staff is ON (default). Retrofits are warnings, not dead ends. Decommission frees a rack at 25% residual if the player truly wants to remove compute.
3. **Milestones must be achievable with currently unlocked items.** Check every stage requirement against the unlock set in §4.4. If a requirement cannot be met (e.g., Stage 4 requires a sovereign contract and C11 is gated Stage 5), fix content rather than adding a hidden cheat.
4. **Every bottleneck has a named next fix.** Alert text must say what is short, by how much, and the cheapest available upgrade (e.g., "Power 2.34 MW needed vs 1.90 MW firm on Unit Transformers · Upgrade to 12 × 2,500 kVA ($6.2M)").
5. **No event can wipe more than a few hours of progress.** Outages cost hours of revenue, SLA penalties and reputation, never racks or save data. Cyber events are partial downtime, not permanent destruction.
6. **Onboarding cannot dead-end.** Coach marks can be dismissed at any time; the objective chip always points to the next step; Contracts pinned offers C1/C2 guarantee a valid first contract. If the player somehow has fewer than 8 H100 GPUs, C1/C2 offers scale down or stay hidden until GPUs exist; Stage 0 requires 32 GPUs so no state leaves the player with <8 GPUs unless they deliberately decommission, in which case C1/C2 cannot be signed and spot market still pays.
7. **Reset always works** (even while paused, mid-modal, mid-outage, mid-construction) and resets to the exact initial state. Test this explicitly.
8. **No impossible numbers:** PUE never below 1.06; WUE never negative; fuel hours never NaN; capacity divide-by-zero guarded; money formatting stable across k/M/B; FTE minimum 2.
9. **Accessibility & performance:** all critical info exists in text (not color alone); reduced motion respected; 60 fps target; autosave every 5 s; no unhandled localStorage exceptions.

---

## 5. Canonical map and object catalog

### 5.1 Grid, projection, and masterplan coordinates

- **Grid:** 36 columns (x = 0..35, east / down-right on screen) × 30 rows (y = 0..29, south / down-left on screen). Origin top-left footprint `(x, y)`, footprint `(w × d)` covers `x..x+w-1`, `y..y+d-1`. One tile = 128 × 64 px at 100% zoom. Height unit = 58–64 px per tile-height (use 60 px).
- **Base roads:** north service road `y=7..8` across all x; central service road `y=20..21` across all x; south access road `y=25..26` across all x; entry lane `x=17..18, y=27..29` connecting to the bottom edge; gatehouse at `(17,23)` 2×2 with barrier arm across the entry lane at `y=25`. Sidewalk bands (1 tile, cream) border roads where they touch object pads. These roads are always visible; unlocked objects use them, empty pads stay pale/landscaped.
- **Diorama slab:** covers x −2..37, y −2..31 visually (green border + soil strata + rounded corners); outside is the sky gradient.
- **Masterplan ASCII** (each character = one tile; legend below):

```text
    000000000011111111112222222222333333
    012345678901234567890123456789012345
 0  ..SSSS..............................
 1  ..SSSSMM.EEPPPPPPPPPPPPTTTT.CCCCCCWW
 2  UUSSSSMM.EEPPPPPPPPPPPPTTTT.CCCCCCWW
 3  UU....XXX..............TTTT.........
 4  ......XXX..FFFFF.BBBBB.OORRRDDDDHHHH
 5  ...........FFFFF.BBBBB.OORRRDDDDHHHH
 6  ....................................
 7  ::::::::::::::::::::::::::::::::::::
 8  ::::::::::::::::::::::::::::::::::::
 9  ............AAAAAAAAbbbbbbbb........
10  LLLL..ppppp.AAAAAAAAbbbbbbbbKKKKVVVV
11  LLLL..ppppp.AAAAAAAAbbbbbbbbKKKKVVVV
12  LLLL..ppppp.AAAAAAAAbbbbbbbb........
13  ......ppppp.AAAAAAAAbbbbbbbb8888NNNN
14  ZZZZ..ppppp.................8888NNNN
15  ZZZZ..ccccccccccdddddddddddd........
16  ZZZZ..ccccccccccddddddddddddQQQQIIII
17  ......ccccccccccddddddddddddQQQQIIII
18  ......ccccccccccdddddddddddd........
19  ......ccccccccccdddddddddddd........
20  ::::::::::::::::::::::::::::::::::::
21  ::::::::::::::::::::::::::::::::::::
22  tttt.nnnnn.kkkkk....ffffaaaaaaazzzz.
23  tttt.nnnnn.kkkkk.gg.ffffaaaaaaazzzz.
24  tttt.nnnnn.kkkkk.gg.................
25  ::::::::::::::::::::::::::::::::::::
26  ::::::::::::::::::::::::::::::::::::
27  .................::.......wwwwwww...
28  .................::.......wwwwwww...
29  .................::.................
```

**ASCII legend** (objective IDs map in §5.2): `U` utility-feed/grid gate · `S` main-substation · `M` MV switchgear · `X` unit-transformers · `E` EPMS/control house · `P` generators (four 3×2 containers) · `F` fuel-farm · `B` BESS · `T` thermal-plant · `C` cooling-towers · `W` water-main · `O` water-storage · `R` water-treatment · `D` fluid-coolers · `H` heat-reuse · `L` fab-lab · `Z` solar-field · `p` pilot-hall · `A` hall-a · `b` hall-b · `c` hall-c · `d` hall-d · `K` cdu-plant · `V` ups-farm · `8` vdc-800 · `N` fabric-core · `Q` thermal-store · `I` immersion-lab (optional stretch; until built, draw a small green R&D garden with trees and a glass pavilion; click shows plan) · `t` training-center · `n` noc-admin · `k` loading-dock · `g` security-gate · `f` meet-me-room · `a` parking · `z` plaza · `w` retention-pond · `:` roads · `.` lawn/landscape/walkways.

**Zone color coding for pads & ground decals**

- Utility/power yard (top-left + top-center): warm sand/gravel pads `#F2E5C8`, yellow accents, thin dashed fence line around x=0..22, y=0..6.
- Cooling/water yard (top-right): pale aqua pads `#E3F7FA` with aqua borders; grid of pipes drawn on ground; x=23..35, y=0..6.
- White space (middle): bright cream/white pads; hall fascia colors: Pilot gold, Hall A tangerine, Hall B leaf green, Hall C royal blue, Hall D violet. A 1-tile walkway (`y=14` between A/B and C/D, x=28..35 strip y=9..19) shows decorative pipes and cable trays connecting to yards.
- Support/community (front): warm cream/pastel coral pads; green parking/solar canopy; blue pond at bottom.
- Landscaped buffer: rounded trees (clusters of overlapping circles with highlight), flower dots, light paths. Keep object pads clean and readable; never place random trees on pads.

**Layer / draw order**

1. Sky gradient + clouds + diorama slab edge + grass.
2. Ground roads, pads, lawns, parking lines, pond (aqua with ripples), ground decals, zone patterns (aisle colors inside halls are drawn with the hall floor, not ground).
3. Ground shadows of all objects (one pass, soft cool shadow shapes).
4. Flat/short objects sorted by front depth: racks inside halls, low equipment, people, trucks, crates, fence, signage.
5. Tall objects sorted by front depth: halls back pieces (cutaway), substation, towers, thermal plant, admin building, etc. Within each hall: back wall → floor + aisles → racks + in-hall props → overhead trays/pipes → front curb. This can be handled by drawing the hall as its own mini-scene at the hall's depth, with racks sorted inside.
6. Overhead connection lines and animated pulses (power busways, coolant headers, fiber trays) — default subtle; brighter in Flows mode.
7. Particles/ambient: steam, heat shimmer, cloud shadows, construction rings, hover/selection outlines, tooltips.
8. DOM UI.

**Camera presets:** `Pilot` center (8, 12); `Power yard` (11, 3); `Cooling yard` (29, 4); `Halls` (19, 13); `Front` (18, 24); `Overview` (17.5, 14.5, zoom 0.8). Double-click empty ground resets to the last preset (default Pilot). Store preferred view in settings, not in save game.

---

### 5.2 Object catalog (coordinates, footprints, phases, visuals, click panel)

Every entry below is clickable even while locked/empty (opens a Plan & Build drawer with real-world facts). Status chip logic is shared: `LOCKED` (stage/prereq missing), `PLANNED` (available but not built), `BUILDING 43%`, `ONLINE` (green dot), `AT LIMIT` (amber), `THROTTLED` (amber/red pulse), `OFFLINE/NO FUEL` (red, rare).

#### 5.2.1 Utility, power, cooling, and water yard (top band, y=0..6)

| ID | Name | Origin (x,y), w×d | Available | Height & silhouette / visual spec | Drawer focus / status |
|---|---|---|---|---|---|
| `utility-feed` | Grid Interconnect | (0,2) 2×2 | Stage 0 (L1+ later) | Two white lattice pylons at the west edge with 3 colored phase lines (gold/coral/aqua) swooping in; small meter cabinet with yellow stripe. L1 adds second pylon/feeder; L4 turns into a compact 115 kV gantry yard with 3 tall lattice portals and insulators, 4.0 tiles high. | Firm kVA vs peak facility kW, path redundancy, next tier cost; Field Note: grid queues and transformer lead times |
| `main-substation` | Main Substation | (2,0) 4×3 | Stage 0 (L1+ later) | Sand-gravel pad with low concrete firewall; 1–3 oil-filled transformers with cooling fins, white/cream tanks, gold warning bands and ceramic bushings; L2 adds a gantry beam + 3 transformer bays; L3 adds 2× 50 MVA high gantries and a control cabinet. Height 1.5–3.2 tiles. | Firm kVA, N+1 vs 2N label, transformer example (2× 50 MVA 115/34.5 kV), "why lead times are long" |
| `mv-switchgear` | MV Switchgear | (6,1) 2×2 | Stage 0 | White/cream modular switchgear building/lineup with 4–8 tall gray doors, small colored breaker status lights (green/amber), yellow hazard stripe. L3 adds a mirrored second lineup (2N A/B buses, labels A and B). Height 1.3 tiles. | Voltage class, A/B bus diagram, outage risk effect, Tier III/IV prerequisite |
| `unit-transformers` | Unit Substations | (6,3) 3×2 | Stage 0 | Row of pad-mounted/unit transformers (1–5 visible, count scales with tier) with finned cream tanks, bushings and concrete pads; small yellow number tags; cable trenches drawn as ground stripes toward halls. Height 1.2 tiles. | Firm kVA, 2,500 kVA blocks, PF 0.95 math, bottleneck alert if limiting |
| `epms` | EPMS / Control House | (9,1) 2×2 | Stage 0 (L1+ later) | Small white control building with glass strip, tiny antenna, blinking cyan/green data LEDs, one roof vent; L2 adds a small satellite dish and a glowing mini screen visible through glass. Height 1.2 tiles. | PUE credit, outage recovery, overload ride-through, grid services; Field Note: DCIM/BMS/EPMS |
| `generators` | Generator Bank (4 pads) | (11,1) 12×2 | Stage 0 (L1+ later) | Four side-by-side 40 ft acoustic containers (3×2 tiles each) on sand pads: L0 only first pad has a small 500 kW white genset, other three are ghost pads; L1–L4 progressively fill 4, 8, 16, 24 units (visual 4 main containers grow taller and gain stacked radiator modules/exhaust stacks at higher tiers; small yellow number badges G1–G4). White/cream containers, yellow corner stripes, louvered doors, circular roof radiator fan that spins during tests/outages. Height 1.3 tiles. | Firm kW, backup coverage vs peakFacility kW, fuel hours, test status; Field Note: Cat 3516B 2,000 ekW, 485.6 L/h |
| `fuel-farm` | Fuel Farm | (11,4) 5×2 | Stage 0 (L1+ later) | L0: small white day tank (upright cylinder). L1+: two or three horizontal cream-white bulk tanks inside a low concrete bund with yellow level gauges, pipe manifold to generators, tanker fill point, hazard diamond; a pastel tanker truck periodically visits when refill. Height 1.4 tiles. | Liters usable, hours at full load, % full, refill behavior; Field Note: Uptime Tier II 12 h minimum; 24–48 h common |
| `bess` | Battery Energy Storage | (17,4) 5×2 | Stage 3 | L0: 4 ghost pads/landscaped strip. L1: row of 5 white/cream battery containers with mint-green accent bands, small screen and cool-blue LEDs, yellow hazard strip. L2: taller/full double row of containers + inverter skids. Height 1.2 tiles. | Power/energy MWh, ancillary revenue, electricity savings, overload ride-through |
| `thermal-plant` | Thermal Plant (chillers + CRAH fan walls) | (23,1) 4×3 | Stage 0 (L1+ later) | L0: one small air-cooled chiller (white box, 4 roof fans, aqua piping) + small pump skid. L1: 2 large Uniflair-style air-cooled/free-cooling chillers with big fan decks and sage-green accents. L2+: water-cooled centrifugal chiller hall (3–15 machines shown as 3–6 roof/fan modules plus horizontal turquoise chiller barrels inside a cutaway frame, bright headers; chiller plant expands visually with tier). Fans spin; aqua supply and coral return pipes; height 1.6–2.2 tiles. | Heat rejection firm kW, CRAH kW, cooling overhead, tier example models, "chillers vs towers" Field Note |
| `cooling-towers` | Cooling Towers | (28,1) 6×2 | Stage 1 (L0 empty) | L0: pale ghost pads / lawn. L1–L3: 2–8 white/cream crossflow tower cells with rounded edges, large circular fan decks (teal fan blades visible, slowly rotating), aqua basin glow, louvered sides, drift eliminator fins, small stairs; soft white steam puffs. To show 8 cells in 6×2 tiles, draw 3 large cells at L1/L2 and 4 narrower double-fan cells at L3 (or allow cells to visually overlap the pad edge slightly; keep hit region the footprint). Height 2.4–3.0 tiles. | Firm kW, water use/plume, legionella treatment note, WUE impact, drought alert badge |
| `water-main` | Water Connection | (34,1) 2×2 | Stage 0 | L0: small blue meter box + vertical pipe at map edge. L1+: larger blue valve manifold + two cylinders/meters; L2 adds green reclaimed-water pipe and mint valve; L3 adds thick blue raw-water header. Ground pipes run toward water treatment/towers. Height 0.8 tile. | Cap m³/day, potable/reclaimed mix, current demand vs cap, drought badge |
| `water-storage` | Water Storage | (23,4) 2×2 | Stage 1 | L0: small white tank. L1+: two or three upright cream-white cylindrical tanks with aqua wave stripe and level window; L2/L3 add more/larger tanks and a small pump shed. Height 1.6–2.1 tiles. | Reserve m³/days, buffer contribution to waterLimit, drought readiness |
| `water-treatment` | Water Treatment | (25,4) 3×2 | Stage 1 | White/light-teal treatment skid: 2–4 slim vertical filter vessels (sand/softener/RO membranes as colored tubes), small control cabinet, pump, pipes; L3 adds a recycling loop tank and green reclaimed line. Height 1.2 tiles. | Treatment multiplier, potable share, cycles of concentration explanation, ISO 14001 prereq |
| `fluid-coolers` | Adiabatic / Dry Fluid Coolers | (28,4) 4×2 | Stage 2 | L0: ghost pad/lawn. L1+: row of white/cream fluid cooler modules with large slow fans, aqua coil fins, small water-spray manifold; L3 has multiple taller banks. Very little steam (dry); faint mist in summer/heatwave. Height 1.6–2.0 tiles. | Firm kW, dry share, towerShare math, WUE/PUE benefit, heat rejection total |
| `heat-reuse` | Heat Reuse Plant | (32,4) 4×2 | Stage 3 | L0: small green utility pad with a "future heat network" plant icon/trees. L1: compact white heat-pump house with coral-orange warm-water pipes, two silver heat exchangers, a small district-heat heat exchanger and orange "HEAT" pipe leaving toward the campus/edge; puffs of warm-air shimmer; L2 larger array. Height 1.3 tiles. | MWth recovered, heat revenue, rep bonus, PUE/WUE credit, community benefit; Field Note: 65°C district heat examples |
| `cdu-plant` | CDU Plant | (28,10) 4×2 | Stage 1 (L0 empty) | L0: ghost service pad. L1+: row of tall white CDU cabinets (2–8 visible grouped; count scales), each with blue touchscreen, dual pumps, aqua supply and coral return hoses, overhead pipe rack heading west into halls B/C; small leak-detection sensor posts. Height 1.5 tiles. | Liquid heat needed vs CDU firm kW, pump power, N+1, Field Note: XDU1350 1,368 kW, CoolChip 2300 2.3 MW |
| `ups-farm` | UPS & Battery Farm | (32,10) 4×2 | Stage 0 (L0 in NOC annex? draw here from start as a small cabinet) | L0: 1 small white UPS cabinet + battery string on pad (300 kW). L1: 2 cabinets + 2 battery racks. L2+: 4–8 UPS cabinets (Galaxy VXL style, white with orange/yellow status strips, glass door with tiny display) plus rows of Li-ion battery racks with blue LEDs; height 1.5 tiles. | UPS firm kW, provisioned IT kW, N+1/2N, PUE credit tier, battery runtime/tech Field Note |
| `vdc-800` | 800 VDC Station | (28,13) 4×2 | Stage 3 | L0: plain pad with ghost outline + orange "800 VDC" marker. L1: 2–4 white sidecar power racks with orange DC busbars and thick orange DC busway crossing overhead to Hall C/D; blue AC in / orange DC out lines. Height 1.5 tiles. | 800 VDC explanation (half current, fewer conversions), PUE credit, Vera Rubin unlock, copper savings fact |
| `fabric-core` | Network Fabric Core | (32,13) 4×2 | Stage 0 (small edge switch in NOC from start) | L0: one small indigo switch cabinet with blinking lights. L1+: white network cabinets with indigo/blue stripes, port LEDs, overhead magenta fiber trays fanning out to all halls; L3/L4 add larger spine blocks + optical patch panels. Height 1.4 tiles. | Usable ports vs demand, ports/GPU by model, InfiniBand vs Ethernet Field Note, 400G/800G per GPU, bottleneck alert |
| `thermal-store` | Thermal Storage | (28,16) 4×2 | Stage 3 | L0: ghost pad / trees. L1/L2: 2–4 large white/cream insulated cylindrical tanks with aqua bands, ladder and gauge, pumps/pipes into chilled-water header. Height 1.8 tiles. | Ride-through minutes, heatwave effect, chilled-water storage explanation |
| `immersion-lab` (optional) | Immersion R&D Basin | (32,16) 4×2 | Stage 4 | L0: small glass greenhouse-style R&D pavilion with trees (click shows plan). L1: bright open-top white lab with a glowing aqua immersion tank, two submerged rack boards, coral/orange fluid pipes, tiny bubbles, scientist figure. Height 1.2 tiles. | Optional stretch; immersion vs DLC comparison, fluid maintenance trade-off |

---

#### 5.2.2 Data halls (middle band, y=9..19; cutaway dollhouses — see §5.3)

| ID | Name | Origin (x,y), w×d | Rack slots (rows × cols) | Available | Fascia / visual identity | Drawer focus |
|---|---|---|---|---|---|---|
| `pilot-hall` | Pilot Hall | (6,10) 5×5 | 4 (2×2) | Start (built, slot 0 has 2 H100 nodes) | Small white cutaway with **gold** fascia `#FFC13B`; one short row pair; in-row CRAH at rear; 4 rack pads (slot 0 occupied, 1–3 empty ghost racks with `+`). Bright skylight glow; cozy pilot-plant feel. | Hall: slot list, fill-all picker, cooling mode. Racks: specific GPU model, units, add/retrofit. First-run guide points here. |
| `hall-a` | Atlas Hall | (12,9) 8×5 | 12 (2×6) | Stage 0 (build $2.2M) | Medium cutaway, **tangerine** fascia `#FF8B3D`, 2 rows × 6 rack pads, rear CRAH fan-wall strip, overhead yellow power busway + indigo data tray, aqua/blue cooling pipe at rear. | Hall overview (slots, fill, retrofit), containment status, air cooling; identical rack drawers. |
| `hall-b` | Boreal Hall | (20,9) 8×5 | 24 (4×6) | Stage 1 (build $3.6M) | Large liquid-ready cutaway, **leaf-green** fascia `#56C271`; 4 rows × 6 pads; in-hall leak sensors, overhead CDU headers (aqua supply, coral return) appear when DLC is bought; 2 in-row CDU cabinets at row ends. | Liquid cooling status, CDU link, per-rack GPU choice; shows B200/GB200/GB300 72-GPU packs. |
| `hall-c` | Cascade Hall | (6,15) 10×5 | 48 (6×8) | Stage 2 (build $5.8M) | Large high-density cutaway, **royal-blue** fascia `#3F8CFF`; 6 rows × 8 pads (densely packed half-tile-pitch rack rows); larger pipe headers, two in-row CDU cabinets, overhead 250 kW busway; looks busy and powerful. | Hall overview, cooling/fabric limits, bulk upgrade shows huge heat delta; best place to showcase GB300/Vera. |
| `hall-d` | Sovereign Hall | (16,15) 12×5 | 72 (6×12) | Stage 3 (build $8.5M) | Flagship cutaway, **violet** fascia `#8B6CFF`; 6 rows × 12 pads (densest, 12 thin compact rack sprites per row); warm-water coral headers, 800 VDC orange busbars, two rows of glow, glass rear portal with "SOVEREIGN HALL" micro-label at high zoom. The map's climax. | Flagship status, PUE/WUE/fabric headroom, "how 227 kW racks are cooled" Field Note; bulk Vera retrofit. |

**Hall drawer requirements:** clicking the hall shell/floor/header opens a hall panel with: status pills (rack count, GPUs, IT MW, cooling mode, coolant temp, containment on/off), a grid of slot chips (color + GPU badge + units), buttons "Fill empty slots…", "Retrofit all racks…", "Buy global cooling upgrade" (deep-link to DLC/RDHx/warm-water/containment cards), and a short Field Note about the hall's row/aisle/containment design. Clicking a rack opens the Rack drawer instead; use a 12 px transparent inset around rack sprites so hitting a rack is reliable at zoom ≥1.

#### 5.2.3 Fab, people, loading, security, community, and landscape

| ID | Name | Origin (x,y), w×d | Available | Visual spec | Drawer focus |
|---|---|---|---|---|---|
| `fab-lab` | Fab Lab (burn-in / R&D) | (0,10) 4×3 | Stage 0 (L0 empty; L1+ Stage 1) | L0: small white workshop shell with a glass roll-up door. L1: bright repair lab with workbenches, open rack on a lift, tiny technician, green cross/burn-in rack LEDs. L2: adds a glass liquid-cooling test loop with aqua/coral tubes and a small robot arm. L3: larger model-foundry wing with white server towers and indigo accents. Height 1.1–1.4 tiles. | Tier effect on maintenance/repair/fluid/PUE/micromodel; "why burn-in and spares matter" |
| `solar-field` | Solar Field | (0,14) 4×3 | Stage 1 (L0 empty green lot) | L0: sunny meadow with 2 trees and a path. L1: 6–8 tilted blue solar panel rows on grass with white frames + a small white battery cabinet, tiny inverter; L2: fuller panel rows + larger battery cabinet. Height 0.8 tile. | Solar MW, electricity bill %, rep, ride-through, Field Note: capacity factor/land use |
| `training-center` | Training Center | (0,22) 4×3 | Stage 0 (L0 built) | Warm cream two-storey pavilion with coral roof/awning, big glass front, tiny people silhouettes inside and on the path, small sign with people icon; L2 adds a glass atrium with a neural-network mobile; L3 adds a taller wing + flag. Height 1.8–2.2 tiles. | Staff training effect, staff cost, model timer, Field Note: 24/7 staffing ratios, 4.9 FTE per seat |
| `noc-admin` | NOC & Admin | (5,22) 5×3 | Stage 0 (L0 built) | Bright white 2-storey glass pavilion with white vertical fins and a curved cyan-lit video wall visible through the glass (mini colored charts, rack map); roof solar panels + green roof strip; L1 adds a slim comms mast and 24/7 glow in window; L2 adds a second glass control room + roof sat dish; L3 adds a taller wing and holographic-ish map wall (still bright). Tiny people on plaza path. Height 2.1–2.4 tiles. | NOC tier effects, staff required/count, automation, incident stats, ledger shortcut, Certifications section, object jump-list |
| `loading-dock` | Loading Dock | (11,22) 5×3 | Stage 0 (L0 built) | White canopy over two loading bays, light-gray dock apron with yellow bollards; pastel truck (yellow/coral/teal) parked or arriving, rolling door; GPU crates on pallets with accent tape, tiny forklift; L1 adds a second bay and conveyor/staging canopy; L2 adds a spare-parts cage with tiny labeled boxes. Height 1.3–1.6 tiles. | Install timer discount, parallel installs, hardware downtime reduction, "how racks arrive" Field Note |
| `security-gate` | Security Gate | (17,23) 2×2 | Stage 0 (L0 built) | White guardhouse with coral/red roof band at the entry lane, red-white barrier arm across the lane, card reader/bollard, tiny guard; L1 adds mantrap-style glass vestibule, biometric screen, two CCTV cameras, small patrol EV; L2 adds bollards + analytics camera; L3 adds subtle thermal camera/drone pad. Height 1.2–1.5 tiles. | Incident multipliers, SOC 2 prerequisite, layered security Field Note |
| `meet-me-room` | Meet-Me Room | (20,22) 4×2 | Stage 0 (L0 built) | Small white carrier hotel with **indigo** fascia, roof antenna array, glass door showing patch panels with magenta/indigo LEDs; fiber conduits enter from map bottom edge and route to fabric-core/halls (animated magenta pulses). L1: two carrier cages/extra antennas; L2: four paths + low-latency badge; L3: dark-fiber ring/IEX sign. Height 1.3 tiles. | Carrier count, diversity status, latency badge, contract eligibility, "fiber cuts" Field Note |
| `parking` | Parking & Solar Canopy | (24,22) 7×2 | Stage 0 (L0 built) | Light-gray parking bays with white lines, 4–6 pastel EVs; L1 adds a blue solar canopy row over bays + two chargers with mint status lights; small trees at ends. Height 0.9–1.2 tiles. | Electricity −2%, rep, solar canopy fact |
| `plaza` | Community Plaza & Café | (31,22) 4×2 | Stage 0 (L0 built) | Cream plaza with pastel cafe pavilion (coral awning), tables with umbrellas, flower beds, 2–3 tiny people; L2 adds a glass visitor pavilion with green roof and a warm-water heat display. Height 1.0–1.5 tiles. | Rep bonuses, permit/community risk reductions, "social license to operate" Field Note |
| `retention-pond` | Retention Pond & Biodiversity Park | (26,27) 7×2 | Stage 0 (L0 built) | Organic bright aqua pond with lighter ripple highlights, lily pads, reeds, small fountain sparkle, curved walking path, pollinator flower dots, 2–3 rounded trees; L1 adds more native grasses, a tiny bee hotel/bench, whimsical pollinator sign. Height 0.4 tile. | Rep bonus, drought/permit mitigation, stormwater and water-stress Field Note |

Non-clickable / decorative props: trees, hedges, path pavers, EV cars, tiny people, trucks, crates, benches, birds, clouds, campus monument sign "OLIGARCHY" (subtle, near entry at (20,27) 4×2 on the lawn), fencing around utility yards. Keep hit testing disabled for purely decorative props.

---

### 5.3 Cutaway halls and rack-slot generation

Each hall is rendered as a separate mini-scene at its footprint depth. Use the footprint tile dimensions and rack slot counts below; rack sprites are **0.55–0.75 tile wide and 0.45 tile deep** depending on density, so dense halls read as packed rows of racks rather than 160 identical big boxes.

| Hall | Footprint | Rows × Cols | Rack pitch inside hall | Aisle / interior notes |
|---|---|---|---|---|
| Pilot | 5×5 | 2×2 | 1.0 tile x-pitch, 1.4 tile y-pitch | Rear CRAH strip along back wall; one cold aisle between rows; slots at local positions `(1.25,1.4), (2.25,1.4), (1.25,2.9), (2.25,2.9)` tiles from hall origin; leave room for floor title + free slots. |
| Hall A | 8×5 | 2×6 | 0.95 tile x-pitch, 1.5 tile y-pitch | Back CRAH fan-wall strip (6 small fans along rear wall); slots centered in two rows with a 1-tile cold aisle between; warm gray floor tile grid 0.5-tile; rear overhead busway. |
| Hall B | 8×5 | 4×6 | 0.92 tile x-pitch, 0.78 tile y-pitch | Four rack rows packed in two row-pairs; two cold aisles (aqua) and two hot aisles (pale coral) alternating; in-row CDU cabinets at left/right ends of middle aisle (drawn only when DLC built); overhead pipe rack at y=0.6 of hall. |
| Hall C | 10×5 | 6×8 | 0.78 tile x-pitch, 0.56 tile y-pitch | Six rows × 8 columns; rack sprites narrower (0.55 tile wide) with 0.6-tile tall fronts; alternating aqua/coral aisle strips between rows; two in-row CDU cabinets at row ends; larger overhead headers. |
| Hall D | 12×5 | 6×12 | 0.62 tile x-pitch, 0.55 tile y-pitch | Six rows × 12 columns; densest pack, 12 compact racks per row; warm coral headers + orange 800 VDC busbars overhead; subtle glowing "blade" lines on Vera racks; two small CDU end-caps. At low zoom racks read as colorful dense teeth; at high zoom individual GPU count badges appear. |

**Slot coordinate formula:** for hall origin `(ox, oy)` and interior margins `(mx, my)`, slot `(r, c)` center = `ox + marginLeft + colPitch × (c + 0.5)`, `oy + marginTop + rowPitch × (r + 0.5)`. Keep an index `row-major` (`slotIndex = r*cols+c`) to map saved racks. Racks draw at that center with their front facing the cold aisle (alternate row facing direction if needed, but the accent cap is always visible from the camera). Ensure front-most rack rows draw over back rows.

**Hall shell geometry:** floor slab 0.18 tile high (white/warm gray with 0.5-tile raised-floor grid lines in `#E8EEF1`), back wall 1.1–1.25 tiles high along the rear (north and west edges of the footprint in iso), side walls descending toward the front, front curb only 0.15 tile with the zone-colored fascia strip running around the top edge of back/side walls. Add a white portal truss with small hall name banner on the back wall. Draw overhead cable trays and pipe headers ~1.35–1.55 tiles above floor as thin colored bands crossing the rows, with tiny vertical drops to racks (only visible at zoom ≥1.1). The hall floor is *not* transparent: empty slots are pale rounded rack-ghost sprites with dashed outlines and a soft `+`.

**Rack-slot statuses:**
- Empty: ghost rack, dashed outline, `+`; click opens "Add rack" picker (or hall drawer if zoomed out / touch ambiguity).
- Building: translucent barrier + small progress ring above rack; partial sprite (frame + installed units).
- Online: full rack sprite + accent LEDs + status dot; tiny GPU count badge (e.g., "32× H200" or "72× GB300") appears at zoom ≥1.25 or on hover.
- Throttled (site bottleneck): amber pulsing bubble + rack LEDs slow amber; hover says which global limit is clamping.
- Contract-reserved or idle: no special map marker needed; keep map clean. Revenue/contract info lives in drawers.

### 5.4 Rack and GPU visual specification

Every rack sprite is drawn in local iso: a base footprint, a silver-white cabinet body (front and side faces, light top), a colored **top cap** in the GPU accent, and front-detail strips. Keep racks bright: cabinet sides `#EEF3F6`/`#D9E3E9`, inset front panels `#C9D5DD` with colored bays; never paint whole racks black. Liquid racks get two small side pipes (aqua supply, coral return) running from floor to top and a thin manifold bar over the top; air racks get a subtle dark-gray vent grille pattern.

| Model on rack | Rack type / height | Front visual (at zoom ≥1.1) | Top cap & glow |
|---|---|---|---|
| Empty rack slot | 0.5 tile tall ghost | Pale silver ghost frame, dashed front, soft plus sign | None |
| H100 SXM | Node rack (42U, 1.15 tiles tall) | Up to 4 chunky 8U node blocks; each installed node has 2 gold `#FFC13B` vertical bay strips; empty node bays are pale recessed slots; small switches at top. | Gold cap, warm LED dots |
| H200 SXM | Node rack | Up to 4 8U blocks; tangerine `#FF8B3D` strips with a thin white double-line stripe near the top (memory cue); denser memory-fin lines. | Tangerine cap, white corner notch |
| AMD MI300X | Node rack | Ruby `#EE5D6C` node blocks, white chiplet-dot motif (small 2×2 white dots on each node), slightly shorter blocks (less power/heat => thinner look). | Ruby cap, white dot |
| B200 SXM | Node rack (1.25 tiles tall, visibly thicker) | Up to 4 taller 8U blocks with dense leaf-green `#56C271` fins and a thicker yellow power whip at the side; cooling hoses if DLC. | Leaf-green cap, double green LED row |
| GB200 NVL72 | Rack-scale (1.4 tiles tall, 0.75 tile wide) | 18 thin compute-tray lines (grouped 3×6), turquoise `#16C3B4` front bays, 6 power shelf blocks at bottom, central copper/white NVLink spine, aqua+coral side manifolds, small black-glass status panel (use mid-gray, not black). | Turquoise cap; tiny "NVL72" white micro-badge at high zoom |
| GB300 NVL72 | Rack-scale (1.45 tiles tall) | 18 thin trays in royal blue `#3F8CFF`, gold DC busbar strip on one side, coral warm-water manifold, 8 shelf blocks; slightly denser fin lines. | Royal-blue cap; micro-badge "GB300" |
| Vera Rubin NVL72 | Rack-scale (1.55 tiles tall, 0.8 tile wide) | 18 vertical-blade-like trays in violet `#8B6CFF` separated by white fins; four large power-shelf blocks at base with orange-yellow 800 VDC bars; prominent warm coral/orange manifold on both sides (45°C), tiny orange "45°C" dot at high zoom; no fans (fanless cue). | Violet cap with coral stripe; slow violet shimmer |

**Micro-detail layer (zoom ≥1.35 or hover):** tiny GPU count badge, model tiny text (`H100`/`H200`/`MI300X`/`B200`/`GB200`/`GB300`/`VR`), LEDs, coolant manifold hoses, node seams, unit fill bars. Keep text ≤9–10 px screen and omit it at low zoom to avoid clutter.

**Rack tooltip (hover):** `H200 × 4 nodes · 32 GPUs · 40.8 kW` (or `Vera Rubin NVL72 · 72 GPUs · 227 kW`) + status chip. Clicking opens the Rack drawer, which must show the real GPU specs from §2.4 in its Field Notes: memory, bandwidth, max GPU power, interconnect, dense low-precision TFLOPS, rack type, fabric ports per GPU, base rate and "street/estimate" label where applicable.

### 5.5 Connection/flow edges

Draw ground-level utility corridors all the time (subtle colored lines along walkways) and overlay animated flows when **Flows** is toggled on. Each edge is a polyline through waypoints (in tile coordinates) with rounded joints, 2–3 px wide, soft 35–55% opacity, plus dashed animated pulses that travel at a speed proportional to load. Use category colors from §3.2.

| Flow | Color | Waypoints (approx., grid coords) | Notes |
|---|---|---|---|
| Grid import (power) | Yellow `#FFC83D` | map west edge → utility-feed (1,2.5) → substation (4,1.5) → MV switchgear (7,2) → unit transformers (7.5,4) → UPS farm (33,10.5) → overhead yellow buses to halls and cooling plant | In Flows view, animate pulses grid→transformers→UPS→halls; highlight bottleneck segment red/amber. |
| Generator backup | Amber `#FF9F2E`, dashed normally | generator bank (16,2.5) → MV switchgear (7,2); fuel-farm (13,5) → generators | Pulses only during tests/outages; fuel line thin. |
| BESS | Mint/green `#24B47E` | BESS (19.5,5) → MV switchgear/unit transformers | Pulses when charging/discharging; optional. |
| 800 VDC | Orange `#FF9F2E` | vdc-800 station (29.5,14) → overhead to Hall C/D (and fabric core if dense) | Thicker line, only visible when built; pulses subtle. |
| Chilled/facility water | Aqua `#36C5E8` supply, coral `#FF8066` return | thermal plant (25,2.5) ↔ cooling towers (30.5,2); fluid coolers (29.5,5) ↔ thermal plant; water treatment/storage ↔ towers; thermal plant → CDU plant (29.5,11) → Hall B/C/D overhead headers | Warm-water 45°C mode recolors supply header from aqua to coral-orange with white "45°C" tag in Flows. |
| Water supply | Blue `#2F9BFF` (potable), mint `#4FD1A1` (reclaimed) | water-main (34.5,2) → water-storage/treatment → cooling towers/fluid coolers/thermal plant | Optional underlay; pulses slow. |
| Heat reuse | Coral-orange `#FF9A5C` | thermal plant return → heat-reuse plant (33.5,5) → off-map/campus district loop | Pulses only when heat reuse built; shows MWth in Flows. |
| Data / network fabric | Indigo `#5B6CFF` | map bottom edge → meet-me room (21.5,22.5) → fabric-core (33.5,14) → overhead magenta/indigo trays to each hall (A–D, Pilot) | Fiber line enters via entry lane; pulses fast, tiny magnitude. |
| NOC/control | Soft teal dotted | NOC (7.5,23) → each major object (thin dotted leader in Flows view only) | Represents EPMS/BMS/DCIM telemetry; keep subtle so map stays clean. |
| Delivery route | Warm white/gray road; no colored overlay | Entry lane (17.5,29) → gate (17.5,25) → south road → loading dock (13.5,25) → Hall construction sites | Animated trucks/crates when builds active. |

**Flows mode UI:** when toggled, dim non-flow colors slightly (world overlay 10% white, not dark), strengthen flow lines/pulses, show tiny labels at midpoints (`1.2 MW`, `3.4 MW heat`, `18k ports`, `132 m³/day`), and turn on the relevant drawer's Alert chip. Toggle off returns to the clean bright diorama. Hit testing remains on objects.

---

## 6. Implementation handoff

### 6.1 State model (TypeScript-shaped)

Keep static definitions (object metadata, upgrade tiers, GPU specs, contract templates, Field Guide content) in separate config modules. Save only dynamic state. Suggested files:

```
src/game/
  balance.ts          // all [GAME] constants, tier tables, GPU specs, contract templates
  types.ts            // GameState, ObjectState, RackState, ContractState, etc.
  initial.ts          // createInitialState(profile)
  engine.ts           // pure-ish step(state, dtReal, speed) -> { state, events }
  formulas.ts         // PUE, WUE, capacity limits, requiredFTE, contract allocation
  events.ts           // incident rolls + scripted triggers
  persist.ts          // load/save/migrate/export/import/reset
  content/fieldGuide.ts
src/map/
  projection.ts       // iso transforms, inverse, hit polygons
  layout.ts           // masterplan coordinates, footprints, rack slot positions, flow edges
  renderer.ts         // Canvas 2D draw passes, caching, particles, hit-test registry
  sprites/            // procedural draw functions per object/rack
src/ui/               // React components: TopBar, Drawer, Contracts, Ops, FieldGuide, Stage, Modals
```

```ts
// Static metadata (not saved)
type GpuModelId = 'H100' | 'H200' | 'MI300X' | 'B200' | 'GB200' | 'GB300' | 'VR';
type RackKind = 'node' | 'rackscale';
interface GpuSpec {
  id: GpuModelId; displayName: string; vendor: 'NVIDIA' | 'AMD'; kind: RackKind;
  gpusPerUnit: number; unitsPerRack: number; kwPerGpu: number; gpusPerRack: number;
  kwPerFullRack: number; baseRatePerGpuHr: number; fabricPortsPerGpu: number;
  rank: 1|2|3|4|5|6; nodePrice?: number; rackPrice?: number; framePrice?: number;
  cooling: 'air' | 'dlcOrRdhx' | 'dlc'; accent: string;
  specs: { memoryGB:number; memoryType:string; bandwidthTBs:number; maxGpuW:number; interconnect:string; fp8DenseTFLOPS?:number; fp4DensePFLOPS?:number };
}

type ObjectId = 'utility-feed' | 'main-substation' | 'mv-switchgear' | 'unit-transformers' | 'epms' | 'generators' | 'fuel-farm' | 'bess' | 'thermal-plant' | 'cooling-towers' | 'fluid-coolers' | 'cdu-plant' | 'thermal-store' | 'heat-reuse' | 'water-main' | 'water-storage' | 'water-treatment' | 'pilot-hall' | 'hall-a' | 'hall-b' | 'hall-c' | 'hall-d' | 'fab-lab' | 'solar-field' | 'training-center' | 'noc-admin' | 'loading-dock' | 'security-gate' | 'meet-me-room' | 'fabric-core' | 'ups-farm' | 'vdc-800' | 'parking' | 'plaza' | 'retention-pond' | 'immersion-lab';

interface ObjectState {
  id: ObjectId; tier: number; built: boolean;
  build?: { targetTier: number; remainingSec: number; totalSec: number }; // one active project per object
}

interface RackState {
  id: string;          // e.g. 'pilot-0', 'hall-a-7'
  hallId: 'pilot-hall'|'hall-a'|'hall-b'|'hall-c'|'hall-d';
  slotIndex: number;   // row-major within hall
  model: GpuModelId | null; // null = empty slot
  units: number;       // node racks 1..4; rack-scale 1
  queue: Array<{ action: 'addUnit'|'retrofit'|'installRackScale'|'decommission'; targetModel?: GpuModelId; remainingSec: number; totalSec: number; costPaid: number }>;
  capexBasis: number;  // fully loaded replacement value used for maintenance/trade-in
}

interface ContractState {
  id: string; templateId: string; title: string; customer: string;
  gpuCount: number; minRank: number; termMonths: number; monthsElapsed: number;
  priceMult: number; modelEligible: boolean; requiredModelTier: number; slaPct: number; advancePct: number;
  status: 'offer' | 'active' | 'completed' | 'cancelled';
  repReward: number; signedAtMonth: number; breachMonths: number;
}

interface LedgerMonth { revenue: {contracts:number; spot:number; other:number}; opex: {electricity:number; staff:number; maintenance:number; other:number; water:number; interest:number}; net: number; }

interface GameState {
  schemaVersion: 1; seed: number; rngCounter: number;
  calendar: { year: number; month: number }; // month 0..11
  speed: 0 | 1 | 2 | 4; paused: boolean; // paused separate from speed
  funds: number; loanBalance: number; reputation: number; stage: number; // 0..6 completed stages? define stage as current stage index 0..6
  objects: Record<ObjectId, ObjectState>;
  racks: Record<string, RackState>;
  coolingUpgrades: { containment: boolean; rdhx: boolean; dlc: boolean; warmWater45: boolean; immersion: boolean };
  fabric: { tier: number }; // or store in objects['fabric-core']
  models: { tier: number; training?: { targetTier:number; remainingSec:number; totalSec:number; cost:number } };
  certifications: Record<string, boolean>; // tier3, soc2, tier4, iso27001, iso50001, iso14001
  contracts: ContractState[]; offers: ContractState[]; completedContracts: number;
  staff: { count: number; auto: boolean };
  fuelLiters: number; // derived capacity minus burn; refills
  computed: DerivedState; // NOT saved; recomputed after load and every step
  ledger: { month: LedgerMonth; lastMonths: LedgerMonth[] };
  fieldGuide: { unlocked: string[]; tried: string[]; read: string[] };
  onboarding: { coachStep: number; dismissed: boolean; seenLessons: string[] };
  settings: { reduceMotion: boolean; fastTest: boolean; showOnboardingAgain: boolean };
  stats: { totalGpusInstalled: number; contractsSigned: number; outages: number; hoursPlayed: number; monthsElapsed: number; monthsAtTargetSla: number };
  alerts: Alert[]; // capped, transient list of {id, severity, objectId?, message, createdAt}
  flags: { scripted: Record<string, boolean>; /* first grid event, first heatwave, etc. */ };
}

interface DerivedState {
  itKW: number; gpuCount: number; gpusByModel: Record<GpuModelId, number>; computeCapex: number; infraCapex: number;
  avgUtil: number; pue: number; wue: number; waterNeedM3Day: number; waterCapM3Day: number;
  power: { peakFacilityKW:number; gridKW:number; subKW:number; xfmrKW:number; upsKW:number; limit:number; limiting?:string };
  cooling: { airHeatKW:number; rdhxWaterHeatKW:number; dlcHeatKW:number; cduNeedKW:number; cduKW:number; crahKW:number; heatRejectionKW:number; limit:number; limiting?:string };
  fabric: { demandPorts:number; usablePorts:number; limit:number };
  staff: { requiredFTE:number; limit:number; automation:number };
  fuelHours: number; backupCoverage: number; requiredModelMult:number;
  monthly: { revenue:number; electricity:number; staff:number; maintenance:number; other:number; water:number; interest:number; opex:number; net:number };
  stageProgress: Record<string, { have:number; need:number; ok:boolean; label:string }>;
  alerts: Alert[];
}
```

Simplify where helpful: `ObjectId` should include every object in §5.2; `objects` may be generated from the static layout list so missing IDs default to locked/tier 0. `computed` is never stored; always recompute. Keep all numeric balance constants in `balance.ts`; do not scatter magic numbers.

### 6.2 Tick pipeline and formulas

Run the simulation in `requestAnimationFrame` to drive smooth timers, but accumulate economy updates and call `stepSim(dtReal)` at **≤ 10 Hz** (or on 100 ms interval) to keep CPU low; renderer runs at 60 fps using latest state. On each `stepSim`:

1. **If paused or modal-hard-paused:** return (stage/contract celebration modal does not pause by default; store `paused` explicitly).
2. **Advance time:** `dtSim = dtReal × speed` (speed = 1, 2, or 4). `dm = dtSim / 10` sim months. Accumulate `monthFraction += dm`; when it crosses 1, advance calendar month and run monthly events/rolls/offer refresh. Timers (construction queues, training) decrease by `dtSim` seconds; complete actions in order: deduct nothing (already paid), apply tier/action effect, log event, spawn toast, set `flags`/Field Guide unlock, trigger autosave. Update construction animation states.
3. **Recompute derived capacities** (`computeDerived(state)`): sum racks, IT kW, averages, PUE, WUE, power/cooling/fabric/staff limits, required FTE, fuel hours, model mult, monthly rates. Handle Auto-staff: if ON, set `staff.count = requiredFTE` (then recalc staffLimit=1). If Auto-staff OFF and count is below required, staffLimit <1.
4. **Allocate contracts & compute revenue:** get active contracts, sort by priceMult desc; allocate eligible free GPUs (lowest eligible rank first) up to `gpuCount`; compute `servedFraction` per contract. Calculate nominal revenue: contracts (served GPUs × actual model base rate × 730 × priceMult × model mult if eligible) + spot (remaining free GPUs × spotFill × actual rate × 730 × 0.82 × modelMult × rep factor). Apply `opsFactor = min(power.limit, cooling.limit, network.limit, staff.limit)` to actual served GPUs/revenue. Revenue this tick = `nominalMonthlyRevenue × dm × opsFactor` (contracts with zero downtime; incidents applied separately as lost hours). Spot revenue uses same opsFactor. Apply advance payments immediately on signing, not in tick.
5. **Opex:** compute monthly electricity (use `avgUtil` from last derived/actual opsFactor), staff, maintenance, other, water, loan interest, then subtract `opex × dm`. Apply BESS/heat/solar add-ons. For new loans: if `funds` would go negative during subtraction, borrow to keep ≥0 up to limit; if limit exceeded, set funds to 0? Better allow small negative and trigger emergency pause; spec: borrow `shortfall + max(0, -funds)` up to limit; if limit reached, funds may go negative, set paused=true, add critical alert. Repay loan automatically from positive cash: if loanBalance >0 and funds > 2×monthlyOpex, repay min(loanBalance, funds − 1×monthlyOpex) each tick.
6. **Incidents:** only on month rollover; compute uptime for the month from incident downtime hours (store `downtimeHoursThisMonth`, reset at rollover after applying SLA checks). At month rollover: apply SLA penalties (20% of revenue for breaching contracts, rep −3 each), lost revenue for downtime hours, contract progress `monthsElapsed++`, complete contracts (release GPUs, rep reward, completedContracts++), refresh offers, roll random events, advance `monthsAtTargetSla` if target SLA held, check endgame condition. Scripted events check flags (e.g., `flags.scripted['grid-1']`).
7. **Milestones:** evaluate current stage's completion conditions from derived state; if all true, mark stage complete, add grant, increment `stage`, show stage modal, update unlocks, autosave. Cap stage at 6 (finale). Do not skip stages; requirements are cumulative via dynamic checks.
8. **Alerts:** rebuild derived alerts each call (capacity shortfalls, negative net for >3 months, fuel low, water shortfall, building completion soon? no). Merge with transient incident alerts. Keep alert list deduplicated and stable-order so UI doesn't flicker.
9. **Field Guide unlocks:** when an object is built/upgraded or concept first encountered (DLC, warm water, heat reuse, etc.), add entry ID to `fieldGuide.unlocked`; toast subtly if new.
10. **Autosave:** every 5 s real time and after step-2 completions/month boundaries if needed; write state without `computed` and without transient alerts. Update `updatedAt`.

**Pseudo-code for capacity & allocation (critical section):**

```ts
function computeRates(s: GameState) {
  const racks = Object.values(s.racks).filter(r => r.model && r.units > 0);
  const itKW = racks.reduce((a,r)=> a + r.units * gp(r.model!).gpusPerUnit * gp(r.model!).kwPerGpu, 0);
  const pue = computePue(s, itKW);
  const wue = computeWue(s);
  const power = computePowerLimits(s, itKW, pue);
  const cooling = computeCoolingLimits(s, racks);
  const fabric = computeFabricLimits(s, racks);
  const staff = computeStaff(s, itKW);
  // allocation...
}

const opsFactor = Math.min(1, power.limit, cooling.limit, fabric.limit, staff.limit);
// If opsFactor < 1: add alerts for each limiting system. Contract servedFraction = freeAllocated / required
// can be reduced by opsFactor; round down with a minimum 0. Store effectiveUtil = totalServedGpus / totalGpus.
```

**Important consistency rules:**
- Use 730 h/month everywhere.
- `rank` and `baseRate` live on actual allocated GPUs; a higher-rank GPU serving a lower-rank contract earns its own baseRate × contract.priceMult. This avoids absurd arbitrage and keeps revenue simple.
- `totalGpus` = sum over racks of `units × gpusPerUnit` (node) or `72` (rack-scale).
- `itKW` uses nameplate kW per unit; actual energy uses `0.35 + 0.65 × avgUtil`.
- `stage` semantics: `stage` is the current stage index 0..6, where completing Stage N increments it. Unlock checks use `state.stage >= requiredStage`. Stage 6 has no further increment; finale state `stage === 6 && flags.finaleDone === true` after completion modal. If simpler, store `completedStages: number` 0..7; document choice in code. Pick one and stay consistent.
- Construction timers: pay full cost at start, check funds first (allow bridge loan if needed? No: require cash ≥ cost after potential bridge loan? Simpler: require funds ≥ cost; do not let construction create loan debt; loans only cover opex shortfalls). If a construction is started and then reset occurs, it is cleared.
- `flags.scripted`: keys `grid-1`, `heatwave-1`, `drought-1`, `cyber-1`, `generator-test-1`, etc. Ensure scripted events only fire if not yet triggered and conditions are met.

---

### 6.3 Construction, bulk actions, and notifications

- **Construction queue:** one `build` per object. Cost is charged at confirmation; `remainingSec` and `totalSec` stored for progress rings. On completion, set `tier = targetTier` and apply any one-time side effects (e.g., stage unlock, rep bonus, BESS revenue activation). Upgrades that change capacities do not retroactively break active contracts; they may immediately clear a bottleneck (recompute derived) and update racks' sprite visuals.
- **Rack queues:** each rack has its own FIFO `queue`. Node/retrofit/rack-scale actions are charged when enqueued; timers 2 s / 4 s / 8 s (multiply by 0.6 with Loading Dock L1; nodes 1.2 s). Rack sprite renders partial state: e.g., while adding a unit, show 2.3 installed + progress ring. Multiple racks can build in parallel by default for single-rack actions; bulk "Fill slots" queues across empty slots; with Loading Dock L1, up to 4 racks process single actions concurrently, otherwise bulk-fill processes sequentially (to keep early game calm, sequential is fine pre-dock).
- **Bulk fill picker:** choose a GPU model (cards with accent color, specs, price, kW, "requires DLC" warning) and number of empty slots; confirm shows total cost, total new IT MW, new heat/fabric load and any projected throttle warning. On confirm, charge total and enqueue. If funds are short, disabled with needed amount. For Halls B–D, default picker shows models valid for the hall and flags cooling prerequisites.
- **Retrofit all:** choose target model; cost formula uses 25% trade-in; confirm shows "32 H100 → 32 H200: +$25.6k..." Wait compute: units=4 H100→H200: 4×360k − 0.25×4×280k = 1.44M − 0.28M = $1.16M. Show exact math; explain trade-in in a tooltip.
- **Notifications/toasts:** three severities: info (soft cream pill with icon), success (mint accent, short sparkle on object), warning (amber accent, persistent in Alerts until resolved). Place toasts bottom-center above objective chip on desktop / top under bar on mobile; auto-dismiss info/success after 3.5 s; warnings persist only in Alerts list and as map bubbles. Never stack more than 3 toasts; coalesce repeats (e.g., "3 racks installed").
- **Alerts rule:** derived alerts are computed each step and keyed by `(type, objectId)` so they don't duplicate. Map alert bubbles: small rounded triangle/exclamation above the limiting object, amber for <10% shortfall, coral for >10%; hover shows exact number; click opens the Object Drawer focused on the relevant upgrade. Limit to 3 most important map bubbles at once (show others in Alerts list) to avoid clutter.
- **Stage/contract celebration:** a single modal with a soft bright illustration (procedural or emoji-free vector icon), title, stats built, grant amount (stage) or rep reward (contract), "one real thing you just learned" line, and primary button `Continue building` (stage) or `Nice` (contract). Do not auto-pause before showing; optionally auto-pause for severe incidents only. Sound is optional/off by default; if implemented, keep soft, never startling.

### 6.4 Persistence schema and migration

```ts
// localStorage keys
'oligarchy.profiles.v1' -> { activeId: string; profiles: Array<{ id; displayName; companyName; accentColor; createdAt; updatedAt; state: SavedGameState }> }
'oligarchy.settings.v1' -> { reduceMotion: boolean; fastTest: boolean; showOnboardingAgain: boolean }
'oligarchy.backup.<timestamp>' -> previous serialized payload before a failed migration
```

- `SavedGameState` = `GameState` **minus** `computed` and transient `alerts` (alerts may be omitted; keep persistent warnings derived). Serialize with `JSON.stringify`. Compress not required.
- On boot: read profiles; if none → show welcome card and create profile only on `Begin` (or immediately with default and show welcome over map — acceptable). Load active profile → validate `schemaVersion` → migrate if needed → hydrate missing static object keys from layout defaults → recompute derived → resume with speed paused at 1× default? Start at 1× unpaused after welcome; returning players resume paused with last speed (safer). 
- **Reset:** `resetProgress(profileId, { keepIdentity: true })` replaces state with `createInitialState()` fresh seed/date; clear transient UI stores; write autosave; reload scene. Reset button disabled while a reset is in progress only. Test reset mid-construction, mid-paused, and after finale.
- **Export:** download pretty JSON `{ exportedAt, activeProfileName, state }`. **Import:** accept both wrapped and raw state; validate required keys and schema version, cap file size (e.g., 5 MB), reject malformed with readable error, ask confirm before overwriting current profile. Never execute code from imported files; parse JSON only.
- **Storage failure:** catch `QuotaExceededError`; surface non-blocking warning; keep a volatile in-memory save so the session is not lost; offer Export. Clear `oligarchy.backup.*` old backups first as remediation.
- **QA hooks (optional):** query params `?seed=123` for deterministic RNG, `?test=1` reveals a small "QA" panel (set stage, add funds, complete timers, trigger event, reset) — must be hidden by default and never required for normal play. Do not ship cheat buttons in the main HUD; the user only asked for reset to test.

### 6.5 Acceptance checklist against the user's request

**Must-pass at review**

- [ ] Single fixed 36×30 map in bright 2:1 isometric diorama style; no camera rotation; pan/zoom/focus presets work; default view immediately reads as a modern, clean, sunny data-center campus.
- [ ] 5 cutaway halls (Pilot, A, B, C, D) containing **160 clickable rack slots**; rows of racks visible with colored GPU accents at overview; all 160 slots fillable; racks are clickable and show specific GPU models/specs.
- [ ] All 34 catalog objects appear at the right coordinates/footprints (or show locked ghost plots with price chips); titles/IDs/status chips work.
- [ ] Power chain visible and explained: grid → substation → MV switchgear → unit transformers → UPS/battery → halls; generators + fuel farm connected; 800 VDC station; optional BESS. Flows overlay animates.
- [ ] Cooling/water chain visible: thermal plant, cooling towers, fluid coolers, CDU plant, water main/storage/treatment, heat reuse, thermal storage; pipes and flow overlay.
- [ ] Network chain: meet-me room, fabric core, fiber trays; fabric ports change with GPU generation.
- [ ] Real GPU roster implemented: H100 SXM, H200 SXM, MI300X, B200, GB200 NVL72, GB300 NVL72, Vera Rubin NVL72 — with real memory, bandwidth, power, interconnect, TFLOPS and market-rate notes in Rack/Field Notes; street/estimate labels shown.
- [ ] Click any component/rack → Object Drawer with real-world Field Note and upgrade/trade-off preview; upgrading visibly updates map art and numbers.
- [ ] Interdependencies enforced: GPU additions raise IT kW/heat/fabric/water demand; power/cooling/water/fabric/staff limits clamp utilisation with named alerts; cooling upgrades change PUE/WUE; warm-water unlocks heat reuse/fluid-cooler benefits; 800 VDC unlocks Vera Rubin and lowers PUE; models raise revenue multipliers and unlock contracts; certs unlock higher contract tiers.
- [ ] Game starts tiny: 16× H100 GPUs, one Pilot rack, $650k, 3 FTE, starter contract available; onboarding coach marks teach within ~2 minutes.
- [ ] Full progression: 7 stages ending in 30 MW / 10,000+ GPUs, PUE ≤1.10, WUE ≤0.20, Rep ≥90; grants, modal, endgame. Balance table plausible; no impossible milestones.
- [ ] Money is a single small HUD pill; no permanent giant dashboard. Contracts/Operations/Field Guide open on demand. UI bright, clean, rounded, accessible.
- [ ] Save/load works (localStorage), multiple local profiles optional but at least one profile + rename/company, export/import optional/recommended.
- [ ] **Reset progress** is clearly placed, confirmed, wipes all progress/timers/modals, restores initial state, and works in every state. Test it twice.
- [ ] 60 fps target on desktop at overview; rack sprites cached; reduced-motion respected; no console errors; build/typecheck passes; dev server starts.

**Strongly expected polish**

- [ ] Stage 0→6 full playthrough at 4× can be completed in a reasonable test session; no stuck states. (Use QA tools for fast-forward if needed, but verify at least first 3 stages through normal clicking.)
- [ ] Field Guide has all listed entries; every real fact used in UI is accurate and source-linked; no `[GAME]` numbers presented as vendor facts.
- [ ] Map feels alive: steam, fans, pulses, trucks, crates, people, clouds; idle scene still has gentle motion; no flashing.
- [ ] Mobile/portrait layout usable: canvas pan/zoom, bottom sheet drawer, top bar compact.
- [ ] Art check: no near-black large areas, no dark theme, no cyberpunk neon; consistent 3-tone shading, soft cool shadows, top-left key light; GPU accents readable; Hall D is a clear visual climax.

---

## 7. Sources

All URLs were accessed on 17 December 2026. Vendor pages and market trackers change; where a number is a street estimate or market snapshot, the game labels it as such.

### 7.1 Architecture, blueprints, and reference designs

1. Siemens — *100 MW Hyperscale AI Blueprint for IEC Markets* (Oct 2026): GB300 NVL72 136 kW, 2,400 kW pods, 42 pods, 672+672 racks, 2× 125 MVA 110/33 kV, CDUs/water temps — https://assets.new.siemens.com/siemens/assets/api/uuid:02d0a290-a076-4630-975a-a77d679f9b73/100-MW-AI-Hyperscale-Blueprint-for-IEC-Markets.pdf
2. Siemens press release — Siemens/NVIDIA/STULZ 100 MW blueprint (Dec 2026) — https://press.siemens.com/global/en/pressrelease/siemens-nvidia-stulz-develop-holistic-100mw-blueprint-scale-ai-data-centers
3. Open Compute Project — *Datacenter: Next-Generation ML Infrastructure Design Principles v1.0* (Nov 2026) — https://www.opencompute.org/documents/open-data-center-next-generation-ml-infrastructure-design-principles-v1-0-0
4. OCP — *Next-Generation ML Infrastructure Design Principles* v0.7 (aisle dimensions, rack weight, 18 ft ceiling, 24 ft pitch) — https://www.opencompute.org/documents/open-data-center-spec-revision-0-7-0-4-pdf/
5. OCP — *Open Data Center Spec v0.3* (Google TPU/ML halls: 4 feeds, 2N from 4N3DR, row lengths, clearances) — https://www.opencompute.org/documents/open-data-center-spec-version-0-30-final-pdf
6. NVIDIA — *DSX Facilities Infrastructure Reference Design Overview* — https://docs.nvidia.com/dsx/facilities-infra/reference-design-overview
7. Schneider Electric — *RD115: 10–20 MW Tier III Modular AI Factory Reference Design (Vera Rubin)* — https://download.se.com/files?p_Doc_Ref=RD115DSR0
8. Schneider Electric — *RD108: 7,392 kW Tier III GB200 liquid-cooled AI cluster* — https://download.se.com/files?p_Doc_Ref=RD108DSR0&p_enDocType=Application+Notes&p_File_Name=RD108DSR7-GB200.pdf
9. Schneider Electric — *RD113: 10.4–11.4 MW Vera Rubin reference design* — https://download.se.com/files?p_Doc_Ref=RD113DS&p_File_Name=RD113DSR1-VR.pdf&p_enDocType=Application+Notes
10. Trane — *250 MW AI Factory Reference Design* (chillers up to 3,000 tons, heat recovery, restart) — https://www.trane.com/content/dam/trane-commercial/north-america/en/document/reference/trane-reference-design-dsxv2_507.pdf
11. Trane + Eaton — *AI factory power/cooling reference* (800 VDC vs 480 VAC currents, Kyber 600 kW) — https://www.trane.com/content/dam/trane-commercial/north-america/en/document/reference/trane-referencedesign-eaton.pdf
12. Schneider Electric — *Data Center Projects: Establishing a Floor Plan* (WP144; 7-tile pitch, tiles, raised floor) — https://advancedpower.co.uk/wp-content/uploads/2025/05/VAVR-6KYMZ7_R2_EN.pdf
13. US Dept. of Veterans Affairs — *Infrastructure Standard for Telecommunications Spaces* (aisles, raised floor, clearances) — https://www.cfm.va.gov/cfm/til/telecom/OIT-ISTS-v5.pdf
14. ASHRAE Handbook — *Chapter 20: Data Centers and Telecommunication Facilities* (raised floor 600–760 mm) — https://handbook.ashrae.org/Handbooks/A23/IP/A23_Ch20/A23_Ch20_ip.aspx
15. United BIM — *Data Center Layout and Floor Plan: White Space, Aisles, Racks* — https://www.united-bim.com/blog/data-center-layout-floor-plan
16. K&K Data Center Lab — *Electrical Support Is 2.1–2.6× the White Space* (support ratios; DLC 39–45 m²/MW) — https://www.kkdatasvc.com/lab/modules-and-space/electrical-support-is-2-1-2-6-x-the-white-space
17. J. R. Sterling — *How much land does a data centre need per MW?* — https://julianrsterling.com/articles/how-much-land-does-a-data-centre-need-per-mw
18. J. R. Sterling — *How many racks does 1 MW of data centre capacity support?* — https://julianrsterling.com/articles/how-many-racks-per-mw-data-centre
19. Invariant — *Data center acres per MW* — https://invariant-ai.com/blog/data-center-land-acres-per-mw
20. BlackForge — *Data Center Building Footprint and Coverage* — https://www.blackforgedatacenters.com/guides/data-center-building-footprint-and-coverage
21. Chester County Planning Commission — *Data Center Ordinance Guide* (setbacks, lot size, height, buffers) — https://www.chescoplanning.org/UandI/DataCenters/pdf/DataCenterOrdinanceGuide.pdf
22. Spokane County — *Large Load Data Center Facilities* (1,000 ft residential setback, 60 ft height) — https://www.spokanecounty.gov/DocumentCenter/View/73879/PC-Large-Load-Data-Center-Overview-20260827?bidId=
23. San Francisco Planning — *45-Day Data Center Moratorium Report* (noise, generators, 75 dBA at property line) — https://files.sfplanning.org/documents/publications/45-Day%20Data%20Center%20Moratorium%20Report%20Initial%20Assessment%20of%20Land%20Use%20and%20Environmental%20Issues.pdf
24. United BIM / Va. CFM / Schneider (floor plan conventions) — see sources 12–15 above.

### 7.2 Power equipment and electrical architecture

25. Caterpillar — *3516B Diesel Generator Sets (50 Hz) spec sheet* (2,000 ekW, 485.6 L/h, dimensions/weight) — https://emc.cat.com/n/api/pubdirect?media_string_id=LEHE1369-
26. Caterpillar — *3516B Diesel Generator Sets (60 Hz) spec sheet* — https://emc.cat.com/n/api/pubdirect?media_string_id=LEHE1374-
27. Caterpillar — *3516B 2000–2500 kVA product page* — https://www.cat.com/en_US/products/new/power-systems/electric-power/diesel-generator-sets/1000028972.html
28. WPP — *WPP2000 Power Module (Cat 3516B in 40 ft acoustic container)* — https://www.wpowerproducts.com/wp-content/uploads/2025/04/2025-WPP2000-3516B-Spec-Sheet-1.pdf
29. Schneider Electric — *Galaxy VXL UPS 500–1250 kW, 400/415 V technical specs* — https://productinfo.se.com/galaxyvxl_iec/990-990-55333-galaxy-vxl-380-400-415-v-technical-specifications/English/990-55333E_EN.pdf
30. Schneider Electric — *Galaxy VXL launch* (1.2 m², up to 99% efficiency, 1042 kW/m²) — https://www.se.com/ww/en/about-us/newsroom/news/press-releases/schneider-electric-announces-galaxy-vxl-ups-the-industry%27s-most-compact-high-density-power-protection-system-for-ai-data-center-and-large-scale-electrical-workloads-674d295fa5833dcbf5002c43
31. Eaton — *Power Xpert 9395P High Performance UPS* (200–1200 kVA/kW, 97% double conversion, 99% ESS) — https://www.eaton.com/us/en-us/catalog/backup-power-ups-surge-it-power-distribution/power-xpert-9395p-high-performance-ups.html
32. Eaton — *9395XR 1500 kW modular UPS brochure* — https://www.eaton.com/content/dam/eaton/products/backup-power-ups-surge-it-power-distribution/backup-power-ups/eaton-9395xr-ups/us/eaton-9395xr-1500kw-modular-ups-brochure-br153253en.pdf
33. Vertiv — *Liebert EXL S1 UPS Operation & Maintenance Manual* (up to 97% double conversion, 99% eco) — https://www.vertiv.com/49c3b2/globalassets/products/critical-power/uninterruptible-power-supplies-ups/vertiv-liebert-exl-s1-ups/liebert-exl-s1-ups-operation--maintenance-manual---single--multi-module-sl-26090.pdf
34. Eaton — *VacClad-W 5–15 kV metal-clad switchgear design guide* — https://www.eaton.com/content/dam/eaton/products/design-guides---consultant-audience/eaton-vacclad-w-5-15kv-metal-clad-medium-voltage-switchgear-design-guide-dg022001en.pdf
35. Vertiv — *PowerBoard Medium Voltage Switchgear brochure* (up to 38 kV, 40 kA; ratings) — https://www.vertiv.com/4a2e50/globalassets/products/critical-power/switchgear/vertiv-ei-powerboard-medium-voltage-power-distribution-brochure-sl-70974.pdf
36. Eaton — *Secondary Unit Substations Design Guide* (transformers 300–3,750 kVA, dimensions/weights) — https://www.eaton.com/content/dam/eaton/products/design-guides---consultant-audience/eaton-secondary-unit-substation-design-guide-dg022017en.pdf
37. Padmount Supply — *Pad Mounted Transformer Dimensions, Sizes and Weight by kVA* — https://padmountsupply.com/specs/pad-mounted-transformer-dimensions
38. SecondWatt — *Data Center Transformers: Complete Selection & Procurement Guide* (lead times, MVA by position) — https://secondwatt.com/resources/data-center-transformers
39. Schneider Electric — *APC NetShelter Rack PDU Advanced AI Expansion one-pager* (43.5 kW @ 63 A 3-phase 415 V; 69 kW @ 100 A) — https://download.se.com/files?p_enDocType=Catalog&p_File_Name=APC+NetShelter+rPDU+-+AI+Expansion+One-Pager.pdf&p_Doc_Ref=APCNetShelter_rPDU_AI_1pgr_EN
40. Starline — *Data Center Busway Selection Guide* (T5 250–1200 A UL / 1250 A IEC; HP 630–6000 A) — https://cdn.starlinepower.com/drupal-media-and-files/files/files/Starline_Data_Center_Busway_Selection_Guide.pdf
41. Vertiv — *PowerBar Track datasheet* (160–1250 A, hot-swappable tap-offs) — https://www.vertiv.com/48ff49/globalassets/vertiv-powerbar-track-ds-en-emea-mka4l0ukmbx-web.pdf
42. BlackForge — *Data Center Backup Generators and Fuel Storage Sizing* (48 MW example, 0.25 L/kWh, fuel tables) — https://www.blackforgedatacenters.com/guides/backup-generators-and-fuel-sizing
43. DC Build X — *Generator and Fuel Storage Sizing for AI Data Centers* (2–20 MW fuel scoping table) — https://dcbuildx.com/blogs/insights/generator-fuel-storage-sizing-ai-data-centers
44. NVIDIA — *800 VDC Architecture for AI Data Centers* — https://www.nvidia.com/en-us/data-center/technologies/800-vdc-architecture
45. McKinsey — *The shift to 800-volt DC at data centers* (half current, copper/electrical footprint benefits) — https://www.mckinsey.com/industries/industrials/our-insights/the-shift-to-800-volt-dc-at-data-centers-implications-for-providers
46. Open Compute Project — *Powering the Next Era of AI: Google, Microsoft, NVIDIA and LVDC* — http://www.opencompute.org/news/powering-the-next-era-of-ai-how-google-microsoft-and-nvidia-are-standardizing-and-accelerating-the-industry-transition-to-lvdc
47. OCP — *SST Design Specification v0.3* (medium-voltage solid-state transformer / MV-UPS, 800 VDC) — https://www.opencompute.org/documents/ocp-sst-design-specification-v0-3-final-pdf
48. NVIDIA Developer — *Designing Production-Ready Battery Energy Storage Systems for AI Factories* — https://developer.nvidia.com/blog/designing-production-ready-battery-energy-storage-systems-for-ai-factories
49. Bloom Energy — *Leveraging Bloom Fuel Cells' Native 800 VDC Output* — https://www.bloomenergy.com/wp-content/uploads/bloomenergy-800Vdc-technical-whitepaper.pdf
50. Uptime Institute — *Tier Classification System* — https://uptimeinstitute.com/tiers
51. Uptime Institute — *Tier Standard: Topology* (N, N+1, 2N, 12 h fuel, availability) — https://uptimeinstitute.com/uptime_assets/d60e4b92ffa912e586a68d76617c4f12c3700681477064382a03207927a1ee96-00001A.pdf
52. Uptime Institute — *Tier Certification Overview* — https://uptimeinstitute.com/uptime_assets/4fe36c0be8aa9f764583f4797221e4b5b840d123e2ebadad402cea3e7f1d33b7-tier-certification-overview-english.pdf

---

### 7.3 Cooling, water, and heat reuse

53. IEA 4E — *Liquid cooling in Data Centres* (final report, Jun 2026; DTC, immersion, RDHx; DTC ~43% market revenue) — https://www.iea-4e.org/wp-content/uploads/2026/06/EDNA-2026-LIQUID-COOLING-IN-DATA-CENTRES.pdf
54. Schneider Electric — *Water Usage at AI Scale: Insights from a 100 MW Comparative Analysis* (WP220) — https://www.se.com/us/en/download/document/SPD_WP220_EN
55. SPX Cooling — *Marley Data Center Portfolio* (NC8412 1,200 tons, NC8422 2,189 tons, dimensions) — https://spxcooling.com/wp-content/uploads/Brochure-Marley-DC-25b.pdf
56. Trane — *CenTraVac Water-Cooled Chillers with Symbio Controls* (200–3,950 tons) — https://www.trane.com/commercial/north-america/us/en/products-systems/chillers/water-cooled-chillers/centrifugal-liquid-cooled-chillers.html
57. Trane — *CenTraVac Product Catalog* (weights/dimensions) — https://www.tranehk.com/files/Products/CTV-PRC021G-EN_12202024.pdf
58. Schneider Electric — *Uniflair XCA air-cooled/free-cooling chillers* (1,200–2,500 kW, EER 4.66) — https://www.se.com/uk/en/about-us/newsroom/news/press-releases/Schneider-Electric-Introduces-New-Uniflair-XCA-Chiller-Line-Designed-to-Enhance-Energy-Performance-and-Operational-Stability-in-HighDensity-AI-Data-Centers-6a1e894ad8e4a8ed3c04dc8c
59. Daikin — *Data Center Solutions Product Catalogue* (Pro-W CRAH 175–500 kW) — https://www.daikin.ie/content/dam/global-assets/internet-denv/catalogues_brochures/commercial/Data_Center_Solutions_Product%20catalogue_ECPEN26-410A_English.pdf
60. Vertiv — *CoolChip CDU family* (70–2,300 kW) — https://www.vertiv.com/en-us/products-catalog/thermal-management/high-density-solutions/vertiv-coolchip-cdu/
61. Vertiv — *Liebert XDU1350 datasheet* (1,368 kW nominal, 2,912 kW max, dual/triple pumps, 13.7 kW) — https://www.vertiv.com/49cb8b/globalassets/shared/liebert-xdu1350-coolant-distribution-unitcdu-ds-en-na-sl-70799-web.pdf
62. Vertiv — *CoolChip CDU 2300 kW datasheet* (47.8 kW, 2,400×1,200×1,200 mm, 1,793 kg) — http://www.vertiv.com/4ada0d/globalassets/shared/vertiv-coolchipcdu-2300kw-_datasheet_global-english_sl-80607.pdf
63. Supermicro — *In-Row CDU datasheet* (1.8 / 2.5 / 5 MW; pump power) — https://www.supermicro.com/datasheet/datasheet_In_Row_CDU.pdf
64. ACEEE — *Growing Data Center Capacity and Reducing Grid Impact* (dry free cooling pPUE 1.05–1.08, WUE 0; adiabatic 0.094–0.142 L/kWh) — https://www.aceee.org/wp-content/uploads/2026/08/growing-data-center-capacity-and-reducing-grid.pdf
65. Kuhlwerx — *Data center water usage, from the national total to one cooling tower* (10 MW tower example, WUE 2.07, dry vs adiabatic) — https://kuhlwerx.com/blog/how-much-water-do-data-centers-use/
66. Environmental Law Institute — *Data Centers and Water Fact Sheet* (Jan 2026; 66 billion L direct use in 2023; evaporative losses) — https://www.eli.org/sites/default/files/files-pdf/Data%20Centers%20and%20Water%20Fact%20Sheet%20ELI%20January%202026%20(1).pdf
67. J. R. Sterling — *How much water does a 100 MW data centre use a year?* — https://julianrsterling.com/articles/how-much-water-does-a-data-centre-use
68. A2A — *First liquid-cooled data center connected to district heating, Brescia* (65°C, 16 GWh/yr) — https://www.gruppoa2a.it/en/media/press-releases/a2a-new-green-heat-brescia-first-liquid-cooled-data-center
69. Fortum — *Heat production at two large data centre sites in Finland* (~40% of 2 TWh district heat demand) — https://www.fortum.com/en/media/2026/05/fortum-has-started-heat-production-two-large-data-centre-sites-finland
70. Digital Realty — *Waste Heat in Data Centers* (2.5 MWth heat pumps, 1.6 MWth recovered, 690 t CO₂/yr) — https://www.digitalrealty.com/resources/blog/data-center-heat-waste
71. Helen / Equinix — *Helsinki excess heat* (heat for up to ~1,500 one-bedroom apartments) — https://www.helen.fi/en/news/2024/more-helsinki-homes-to-be-heated-using-excess-heat-from-equinix-data-centers
72. Aviva — *Data Centres: Detection and Fire Protection* (aspirating detection, sprinklers) — https://static.aviva.io/content/dam/document-library/risk-solutions/data_centres_detection_and_fire_protection_lps.pdf
73. Johnson Controls — *Fire protection of data centers* (pre-action sprinklers, water mist, clean agents, VEWFD) — https://www.johnsoncontrols.com/building-insights/feature-story/fire-protection-of-data-centers
74. VdS — *Fire Protection Requirements for IT Rooms and Data Centres* (VdS 6003; Class A ASD in hot/cold aisles) — https://shop.vds.de/download/vds-6003en/f7096de5-0096-4777-a47a-afc663873636

### 7.4 AI compute, servers, networking, and storage

75. NVIDIA — *H100 Tensor Core GPU* — https://www.nvidia.com/en-us/data-center/h100/
76. NVIDIA — *H200 Tensor Core GPU* — https://www.nvidia.com/en-us/data-center/h200/
77. NVIDIA — *HGX AI Factory (H100/H200/B200) Components* — https://docs.nvidia.com/reference-architectures/hgx-ai-factory-h100-h200-b200/components
78. NVIDIA — *DGX H100 datasheet* (~10.2 kW, 8 GPUs, 640 GB) — https://www.nvidia.com/content/dam/en-zz/Solutions/Data-Center/nvidia-dgx-h100-datasheet.pdf
79. NVIDIA — *DGX H100/H200 User Guide* — https://docs.nvidia.com/dgx/dgxh100-user-guide/introduction-to-dgxh100.html
80. NVIDIA — *GB200 NVL72* (specs, 36 Grace + 72 Blackwell, 13.4 TB HBM3e, 720 PFLOPS FP8 sparse) — https://www.nvidia.com/en-us/data-center/gb200-nvl72
81. NVIDIA — *GB300 NVL72* (72 Blackwell Ultra, 20 TB HBM3e, 1,080 PFLOPS FP4 dense, 720 FP8 sparse) — https://www.nvidia.com/en-us/data-center/gb300-nvl72
82. NVIDIA — *GB300 NVL72 System Hardware & Components* (142 kW max, 8×33 kW shelves, 90% liquid) — https://docs.nvidia.com/enterprise-reference-architectures/nvl72-ai-factory/latest/components.html
83. NVIDIA — *Vera Rubin NVL72 System Hardware* (72 Rubin + 36 Vera, 216 TB/s NVLink, 227 kW, 45°C inlet) — https://docs.nvidia.com/reference-architectures/vera-rubin-nvl72-ai-factory/system-hardware
84. NVIDIA — *Vera Rubin datasheet* (Max-P/Max-Q/MaxLPS power, 32.4 TB/s scale-out, 40k GPUs per 100 MW) — https://dam-cdn.nvd.orangelogic.com/AssetLink/v5rf2icnf86o26e464tf6djn23r8ibhe.pdf
85. HPE — *NVIDIA GB200 NVL72 QuickSpecs* (48U, 18 trays, 6–8× 33 kW shelves, 132 kW TDP / 192 kW EDPp, dimensions/weight) — https://www.hpe.com/us/en/collaterals/collateral.a50009224enw.html
86. HPE — *NVIDIA GB300 NVL72 QuickSpecs* (132 kW nominal / 155 kW EDPp, 3,300 lb, 2,495×600×1,068 mm) — https://www.hpe.com/psnow/doc/a50009244enw.html
87. Supermicro — *NVIDIA GB200 NVL72 Datasheet* (18 trays, 9 switches, 250 kW in-rack CDU, 1.3 MW in-row CDU) — https://www.supermicro.com/datasheet/datasheet_SuperCluster_GB200_NVL72.pdf
88. Lenovo Press — *NVIDIA GB300 NVL72 Rack Scale AI* (135 kW TDP, 155 kW peak, 288 GB HBM3e/GPU, 90% liquid) — https://lenovopress.lenovo.com/lp2357.pdf
89. AMD — *Instinct MI300X Datasheet* (192 GB HBM3, 5.3 TB/s, 750 W, FP8 2,614.9 dense) — https://www.amd.com/content/dam/amd/en/documents/instinct-tech-docs/data-sheets/amd-instinct-mi300x-data-sheet.pdf
90. AMD — *Instinct MI300X product page* — https://www.amd.com/en/products/accelerators/instinct/mi300/mi300x.html
91. AMD — *MI300X Platform datasheet* (8-GPU UBB platform) — https://www.amd.com/content/dam/amd/en/documents/instinct-tech-docs/data-sheets/amd-instinct-mi300x-platform-data-sheet.pdf.
92. Dell Technologies — *PowerEdge Server GPU Matrix* (H100/H200/B200/B300/MI300X/MI350X/RTX Pro 6000/Gaudi 3 specs) — https://www.delltechnologies.com/assetlink/doc/en-iq/poweredge-server-gpu-matrix-en-dl1h9a2-original.pdf
93. Lenovo Press — *42U and 48U Heavy Duty Rack Cabinets* (dimensions, weights, load ratings) — https://lenovopress.lenovo.com/lp1498.pdf
94. Vertiv — *Open Rack for NVIDIA MGX v1.1* (rack 2,236×600×1,068 mm, static load 1,600 kg) — https://www.vertiv.com/49912c/globalassets/shared/vertiv-mgxrack_data-sheet_emea_english_sl-80496_rev0426.pdf
95. nvl72.dev — *Anatomy of the Rack* (rack weights/floor loading context) — https://nvl72.dev/anatomy
96. NVIDIA — *Quantum-2 InfiniBand Platform* (64× 400G / 51.2 Tb/s switches) — https://www.nvidia.com/en-us/networking/quantum2
97. NVIDIA — *QM97XX 1U NDR 400Gbps InfiniBand Switch Systems User Manual* — https://networking-docs.nvidia.com/qm97x0hw/introduction
98. NVIDIA — *Ethernet Switching (Spectrum-4 SN5600)* (64× 800GbE, 51.2 Tb/s) — https://www.nvidia.com/en-us/networking/ethernet-switching
99. NVIDIA — *Quantum-X800 InfiniBand Platform* (144× 800 Gb/s per switch; 2-tier >10,000 NICs) — https://www.nvidia.com/en-us/networking/products/infiniband/quantum-x800
100. NVIDIA — *Q32xx/Q34xx XDR 800Gb/s Switch Systems User Manual* (Q3200 57.6 Tb/s, Q3400 115.2 Tb/s) — https://docs.nvidia.com/networking/display/nvidia-q32xx-and-q34xx-xdr-800gb-s-infiniband-switch-systems-user-manual.pdf
101. NVIDIA — *BlueField-3 DPU Specifications* (16 Arm cores, 32 GB DDR5, 2× QSFP112 400G) — https://docs.nvidia.com/networking/display/bf3dpu/specifications
102. GPUwerk — *NVIDIA GPU lineup 2026: every current GPU, specs and prices* (street prices, rates) — https://gpuwerk.com/blog/nvidia-gpu-lineup-2026
103. GPUPerHour — *H200, B200, A100 Prices: You Buy a Server, Not a GPU* — https://gpuperhour.com/blog/nvidia-gpu-prices
104. inthesingularity.ai — *GPU Compute Price Index* (Dec 16, 2026: H100 $4.27, H200 $5.89, B200 $8.82, B300 $10.88; spot H100 $2.60) — https://inthesingularity.ai/trackers/gpu-compute-price-index/
105. TokenWatt — *AMD MI300X price per hour* (Dec 17, 2026: $2.59 lowest, median $2.59) — https://www.tokenwatt.io/gpu-prices/mi300x.html
106. Savrn — *AMD Instinct MI300X Price Per Hour* (typical $3.45; Azure list $6.00; spot from $1.11) — https://savrn.com/ai-index/pricing/gpus/mi300x
107. Throughput — *NVIDIA H100 rental price, revenue per MW and payback* (Dec 16, 2026: ~$2.98/hr median, 713 GPUs/MW, $18.6M/MW/yr market, 3.8-yr payback on 5-yr contract) — https://throughputindex.com/compute/h100/
108. The Model Press — *H100 rental price* (Dec 17, 2026 on-demand lists and changes) — https://themodelpress.com/explainers/h100-rental-price
109. Lightyard — *Vera Rubin NVL144 power, price and timeline* (Max-P 227 kW, Max-Q 187 kW, MaxLPS 156 kW; $5–7.8M reported) — https://lightyard.ai/notes/vera-rubin-nvl144-2027
110. GPUSmith — *Revenue per Kilowatt by GPU Generation* (electricity share ~3.8–5.8% of H100 revenue) — https://gpusmith.com/articles/en/revenue-per-kilowatt-gpu-generation-h100-economics

---

### 7.5 Real projects, efficiency benchmarks, operations, and economics

111. Microsoft — *Inside the world's most powerful AI datacenter* (Fairwater Wisconsin: 315 acres, 1.2M sq ft, 120 mi MV cable, 72.6 mi piping) — https://blogs.microsoft.com/blog/2025/09/18/inside-the-worlds-most-powerful-ai-datacenter
112. Microsoft — *Infinite scale: architecture behind the Azure AI superfactory* (closed-loop liquid, no evaporation, single flat network) — https://blogs.microsoft.com/blog/2025/11/12/infinite-scale-the-architecture-behind-the-azure-ai-superfactory
113. Microsoft — *Measuring energy and water efficiency* (FY24/FY25 PUE/WUE by region) — https://datacenters.microsoft.com/efficiency
114. Microsoft — *2026 Environmental Sustainability Report* (FY25 PUE 1.17; WUE 0.27; water data) — https://cdn-dynmedia-1.microsoft.com/is/content/microsoftcorp/microsoft/msc/documents/presentations/CSR/2026-Microsoft-Environmental-Sustainability-Report-PDF.pdf
115. Microsoft — *Inside Microsoft's two-decade push to cut water intensity* (WUE 2.3 → 0.27 L/kWh; Phoenix −23% YoY) — https://blogs.microsoft.com/blog/2026/06/24/inside-microsofts-two-decade-push-to-cut-water-intensity-while-scaling-for-growth/
116. Google — *2026 Environmental Report* (fleet PUE 1.09; site PUE table; water withdrawal/consumption) — https://sustainability.google/files/google-2026-environmental-report
117. Meta — *2026 Sustainability Report* (WUE 0.14 in 2025, −26% YoY; water withdrawal) — https://sustainability.atmeta.com/wp-content/uploads/2026/08/Meta-2026-Sustainability-Report.pdf
118. Meta — *2025 Environmental Data Index* (PUE 1.08 for 2024; WUE 0.30 → 0.19 in 2024) — https://sustainability.atmeta.com/asset/2025-environmental-data-index
119. Megawatt Index — *PUE Benchmarks* (Google 1.09, Meta 1.08, AWS 1.14, Microsoft 1.17, Equinix 1.37, Digital Realty 1.2, Switch 1.18, site-level Google PUEs) — https://megawattindex.com/pue-benchmarks
120. Equinix — *2025 Form 10-K* (2024 annual average operational PUE 1.39) — https://www.sec.gov/Archives/edgar/data/1101239/000110123926000032/eqix-20251231.htm
121. QTS — *Ashburn 1 campus* (28 acres, 55 MW+ DC1, 22.5 MW+ DC2, liquid cooling) — https://q.com/data-centers/ashburn
122. QTS — *Cedar Rapids* (612 acres, 7 buildings, closed-loop zero-water cooling, 48M gal/yr saved) — https://q.com/data-centers/cedar-rapids/
123. xAI — *Colossus* (122 days to first training run, doubled to 200K GPUs in 92 days, 170 PB/s, 0.5 EB storage) — https://x.ai/colossus
124. The Model Press — *xAI Colossus explainer* (GPU milestones, ~150 MW grid power at Phase I full operational capability) — https://themodelpress.com/explainers/xai-colossus
125. Loudoun County — *Data Centers: The Loudoun Story* (233 buildings, 56.5M sq ft, average sizes, 2025 permits) — https://www.loudoun.gov/6408/Data-Centers-The-Loudoun-Story
126. LBNL — *2024 United States Data Center Energy Usage Report* (176 TWh 2023, 4.4%; 325–580 TWh by 2028; PUE 1.4 avg; WUE ~0.36 L/kWh) — https://eta-publications.lbl.gov/sites/default/files/2024-12/us_data_center_energy_usage_report_lbnl-2001637_0.pdf
127. LBNL — *United States Data Center Energy Usage Report: 2025 Update* (649 TWh and 11.8% by 2030 ref case; 464 TWh 2028) — https://datacenters.lbl.gov/publications/united-states-data-center-energy-2025
128. Congressional Research Service — *Data Centers and Their Energy Consumption: FAQ* (176 TWh ≈ 4.4% in 2023) — https://www.congress.gov/crs-product/R48646
129. LBNL — *Data Center Energy and Water Use: Metrics and Tradeoffs* (Nov 2026 slides; 192 TWh 2024; 649 TWh 2030; water concerns) — https://energy.hawaii.gov/wp-content/uploads/2026/10/Data-Center-Energy-and-Water-Uses-and-Metrics_HI-Large-DC-WG_Hoffman-LBNL-100526.pdf
130. Uptime Institute — *Global Data Center Survey 2026* (47% had impactful outage in 3 yrs; power leading cause; hiring difficulty) — https://datacenter.uptimeinstitute.com/rs/711-RIA-145/images/UptimeInstitute.GlobalDataCenterSurvey.2026.pdf
131. Uptime Institute — *Annual Outage Analysis 2026* (power 45%, cooling 14%, network 11%, cyber 9%; costs) — https://datacenter.uptimeinstitute.com/rs/711-RIA-145/images/2026.AnnualOutageAnalysis.pdf
132. Uptime Institute — *Press release: Annual Outage Analysis 2026* — https://uptimeinstitute.com/about-ui/press-releases/uptime-announces-annual-outage-analysis-report-2026
133. Uptime Institute — *Survey findings link higher redundancy to lower outage risk* (2N vs N outage incidence) — https://journal.uptimeinstitute.com/survey-findings-link-higher-redundancy-to-lower-outage-risk
134. Coloprice — *Data Center Operations: Teams, Shifts, Maintenance, SLAs* (57% outages >$100k; 20% >$1M in 2025 survey) — https://coloprice.com/guides/data-center-operations-guide
135. Watt & Rack — *Colocation SLAs: Uptime, Credits and the Fine Print* (downtime minutes by SLA) — https://wattandrack.com/guides/colocation-sla
136. Meta — *The Llama 3 Herd of Models* (16,384 H100s, 54 days, 419 unexpected interruptions; >90% effective training time) — https://arxiv.org/abs/2407.21783
137. Third Nine — *GPU failure rates: what the public data says* (Meta, FAIR, Lablup rates; 1,000 GPUs/week math) — https://thirdnine.ai/guides/gpu-failure-rates/
138. Lightyard — *GPU cluster SLA: uptime vs training goodput* (64-node example; 85–97% goodput) — https://lightyard.ai/notes/gpu-cluster-sla-goodput
139. DC Build X — *What Data Center Jobs Pay in the US: A 2026 Salary Map* (15 FTE example, $2.0M loaded, $200.6k/MW; role salaries) — https://dcbuildx.com/blogs/insights/us-data-center-salary-map-2026
140. HAM Institute — *Data Center Employment Forecast Analysis* (FTE/MW by scale, construction timelines) — https://hamminstitute.org/site-files/documents/data_center_workforce.pdf
141. DC Geeks — *How Many People Work at an AI Data Center* (FTE/MW by facility type; Meta 5 GW ≈ 1,000 staff) — https://dcgeeks.com/how-many-people-work-at-an-ai-data-center
142. Alpha Apex — *Data Center 24/7 Staffing: Shifts, Roles & Headcount Math* (4.9 FTE per 24/7 seat; 1–2 qualified on site) — https://www.alphaapexgroup.com/blog/data-center-workforce-24-7-operations
143. Houlihan Lokey — *Data Center Update, October 2026* (build cost $10–13M/MW; grid queue ~5 yrs; power-secured to energized ~3 yrs; cost allocation) — https://cdn.hl.com/pdf/2026/real-estate-data-center-update-october-2026.pdf
144. Nathan R.G. — *AI Data Center Power — NRG Insights* (JLL $11.3M/MW 2026E; 18-month 50 MW hall; 57% late; 4+ yr grid wait) — https://www.nathanrg.com/reports/ai-datacenter-power-nrg-insights.pdf
145. GR1D — *How Much Does It Cost to Build a Data Center in 2026?* ($17.6M/MW all-in before GPUs; cost shares; land $584k/MW; GPU fit-out) — https://gr1d.us/insights/data-center-cost-per-mw
146. Cenet Capital — *Data Center Construction Costs Hit $17.6M per MW* (Cushman & Wakefield 2026 guide summary) — https://www.cenetcapital.com/blog/data-center-construction-cost
147. Bain & Company — *AI Data Center Boom: Can We Build It If They Come?* (1 GW in 1–4 years; timeline examples) — https://www.bain.com/insights/ai-data-center-boom-can-we-build-it-if-they-come-technology-report-2026
148. Coloprice — *Colocation Pricing 2026* (CBRE H1 2026 $204.69/kW-mo avg; market rates; power rates) — https://coloprice.com/index/
149. CREFC — *Data Center Primer, Second Edition* (hyperscale $152/kW-mo + power; wholesale $166–178; retail $337 all-in) — https://www.crefc.org/common/uploaded%20files/Research/CREFC_Data_Center_Primer_Second_Edition_Nov2026.pdf
150. Datacenterprices.com — *Market Data 2026* ($204.69/kW-mo 250–500 kW; build $11.3M/MW; power 5.8–13¢/kWh) — https://datacenterprices.com/market-data.html
151. Enorb — *Who Pays Whom for a Megawatt* (AWS/Azure/CoreWeave/Lambda GPU-hour list rates, Dec 2026) — https://enorb.com/articles/ai-data-centre-leasing-business-models

### 7.6 Visual direction and game design references

152. Burrowloop — *Isometric City in Blender: camera, 2:1 projection, lighting, clay materials* — https://burrowloop.com/news/blender-isometric-city-lighting
153. GitHub — *city-builder ART-BIBLE.md* (stylized diorama, 2:1 dimetric 30°/45°, top-left key light, readable silhouettes) — https://github.com/adrianeyre/city-builder/blob/main/docs/ART-BIBLE.md
154. GitHub — *isometric-ops style guide* (three-tone plane shading, soft flat shadows, palette doctrine) — https://github.com/0xDarkMatter/claude-mods/blob/main/skills/isometric-ops/references/style-guide.md
155. lookbk.dev — *Isometric city animation: canvas code* (projection formulas, painter's algorithm, single angle) — http://lookbk.dev/effects/isometric-city
156. Lumitree — *Isometric Art: 2.5D Worlds With Code* (diamond tiles, 2:1, depth sort, shading) — https://lumitree.art/blog/isometric-art-2d5-worlds
157. Sunstrike Studios — *Isometric City Builder Art: Modular Buildings, Layout & Lighting* (2.5D sprites, modular kits, infrastructure as composition, performance budgets) — http://sunstrikestudios.com/en/blog/isometric-city-builder-art
158. Habrador — *The secrets behind the art of city building games* (details with purpose, buildings as UI feedback, interior mapping) — https://blog.habrador.com/2015/03/the-secrets-behind-art-of-city-building_16.html
159. Game Developer — *Cities: Skylines dev: Don't punish your players; teach them* (embedded guide system, readability, North American cityscape) — https://www.gamedeveloper.com/design/-i-cities-skylines-i-dev-don-t-punish-your-players-teach-them
160. Paradox Interactive — *Cities: Skylines II Feature Highlight: Game Progression* (milestones, active/passive XP) — https://www.paradoxinteractive.com/games/cities-skylines-ii/features/game-progression
161. Colossal Order — *Behind the Scenes #3: Game Balancing* (XP pacing, spaced unlocks) — https://colossalorder.fi/news/behind-the-scenes-3-game-balancing
162. Colossal Order — *Behind the Scenes #6: Tutorials & Advisor* (embedded tutorials + tooltips; no time limits) — https://colossalorder.fi/?p=1924
163. Colossal Order — *Development Diary #7: Maps & Themes* (themes/tiles, map expansion) — https://colossalorder.fi/?p=1767
164. NTGame — *Cities: Skylines 2 Gallery & Visual Guide* (zone silhouettes and visual IDs) — https://ntgame.com/en/citiesskylines2/gallery
165. Paradox Interactive — *City Corner #1: Upcoming Visual Updates* (rounded shapes, clearer icons, demand bars) — https://www.paradoxinteractive.com/games/cities-skylines-ii/news/upcoming-visual-updates
166. Paradox Interactive — *City Corner #14: Shaping the Environment* (biomes influence vegetation/rocks and visual consistency) — https://www.paradoxinteractive.com/games/cities-skylines-ii/news/shaping-the-environment
167. Building Centre — *Master Planning Unleashed: Gamers and Cities: Skylines* (visual level/function tells) — https://www.buildingcentre.co.uk/news/articles/master-planning-unleashed-gamers-and-cities-skylines
168. TemidaSoft — *Building a city builder: the basics of economy design* (sources/sinks, positive/negative feedback) — https://www.temidasoft.com/en/blog/city-builder-economy-design
169. Colossal Order — *Development Diary #9: Economy & Production* (money sources/sinks, government subsidies) — https://colossalorder.fi/news/development-diary-9-economy-production
170. Lunar Division — *Isometric Slicing* (depth sorting and performance with hundreds of buildings) — https://lunardivision.net/isometric-slicing

---

## 8. Open questions and risks

1. **Market prices are a snapshot.** GPU on-demand rates and street prices move weekly. All rates live in `balance.ts`; the Contracts drawer shows a static "market snapshot: 16 Dec 2026" label. Do not claim live pricing. For MI300X, use $3.45/GPU-hr (typical on-demand median); for GB200/Vera Rubin rates there is no mature open market, so mark `[GAME]` / "estimate" clearly.
2. **Vera Rubin naming and Rubin Ultra roadmap.** Early coverage called the 72-package rack "NVL144" (counting dies); NVIDIA's current materials call it **Vera Rubin NVL72** and the author used NVL72 throughout. Rubin Ultra / Kyber (NVL576 / 600 kW class) is a 2027–2028 roadmap with conflicting delay reports; it is deliberately **not** a core playable tier. The optional endgame "fill all 160 rack slots with Vera Rubin" reaches 36.3 MW, which is enough headroom for post-game goals. Do not add speculative Kyber numbers without a new research pass.
3. **Economy speed vs realism.** Sim months pass in 10 real seconds at 1×, while construction timers are 2–60 s. This is a deliberate city-builder compression. The balance numbers were checked for internal consistency (revenue, power, PUE/WUE, opex, FTE), but final pacing must be tuned in playtests. If the game ends too quickly, first lower stage grants or contract advance %, then raise infrastructure costs — do not make early racks unaffordable.
4. **PUE/WUE are simplified steady-state formulas.** Real annual PUE/WUE depend on climate traces, part-load curves, controls and heat-rejection sharing. The formulas here capture the right directions and reachable endpoints (1.09 PUE, ~0.20 WUE) but should be described in-game as "modeled" values, not engineering predictions. If playtesters find PUE targets trivial after warm-water + fluid coolers, require fluid L3 for Stage 4 and raise WUE targets slightly (already specified: Stage 4 ≤0.35, Stage 5 ≤0.22, Stage 6 ≤0.20).
5. **Cooling capacity accounting.** Counting `thermalPlant.firmKW + fluidCoolers.firmKW` as heat rejection is a simplification. It works for gameplay: thermal L4 + fluid L3 together are needed for the 30 MW final target because L3 thermal alone (15 MW) is short even with fluid L3 (14 MW → 29 MW < 30 MW). Tests should confirm Stage 5/6 capacity alerts nudge the player to both upgrades.
6. **Contract allocation & trade-ins.** The rules for allocating eligible GPUs and trade-in credits are specified, but they touch many edge cases (retrofit while contracted, rack-scale replacement changing GPU count from 32→72, cancellation). Implement allocation recomputation every step and add unit tests: (a) 32-GPU rack → 72-GPU rack while under an 8-GPU contract; (b) decommissioning blocked while reserved; (c) two contracts competing for scarce rank-6 GPUs; (d) model-eligible revenue changes immediately when a new model tier finishes training.
7. **Reset/autosave edge cases.** Make sure reset during an open stage modal, active construction queue, paused state, or after finale returns to the exact initial state and does not leave stale timers/alerts/camera state. Test twice in a row.
8. **Performance with 160 racks + animations.** If 60 fps is missed, reduce dynamic rack effects before cutting rack counts; use sprite caching, cull off-screen objects, cap steam particles at 60, and only animate 20–30 nearest racks with shimmer. Do not drop the 160-slot requirement.
9. **Mobile/touch.** Small rack hit targets in Hall D are the biggest usability risk. The hall drawer's slot list (numbered chips) is the guaranteed fallback for selecting a specific rack on small screens. Test tapping racks at 1× zoom; enlarge hit padding to 12–16 px at low zoom.
10. **Naming and brand.** "Oligarchy" is intentionally subtle. Avoid heavy political narrative or dark imagery. If stakeholders want a more neutral subtitle, the document uses "AI data center tycoon" as the descriptive genre; keep the wordmark small and the tone bright, dry and optimistic.
11. **True online accounts.** The brief asks for "accounts" as part of progression, but no backend was requested. This dossier specifies local profiles + save export/import, which are fully functional and testable. If cross-device accounts are required later, add an auth service as a separate task; do not block the core game on it.
12. **Real-world logos/trademarks.** Use company/model names descriptively in Field Notes (e.g., "NVIDIA H100 SXM", "Vertiv XDU1350", "Caterpillar 3516B") and avoid reproducing brand logos in art. The map should use original, clean zone colors and generic equipment silhouettes with real model names in text.

---

## Handoff summary (for the next agents)

- **Build this:** one browser game, fixed 36×30 bright 2:1 isometric diorama, 160 clickable rack slots across 5 cutaway halls, 34 map objects, 100+ upgrade purchases, 7 stages, 6 AI model tiers, 12 contract templates, 6 certifications, local profiles, autosave, full reset.
- **Do not lose:** exact GPU names/specs; visible power/cooling/water/network chains; small money pill; bright minimal Cities: Skylines-style diorama; every object clickable with real-world learning + trade-offs; reset button; long progression from 16 H100s to a 30 MW / 10,880-GPU campus.
- **All balance constants** (costs, rates, timers, thresholds, probabilities) belong in one config file. If implementation reveals a conflict, prefer the numbers in §4.2, §4.4, §4.6, and §4.11, and update this dossier's tables to match the shipped `balance.ts`.

*End of dossier.*

