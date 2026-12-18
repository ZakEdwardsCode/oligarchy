# Oligarchy — Build Contract (Wave 1)

Single source for shared facts/design: `docs/data-center-research.md`. Shared types: `src/game/types.ts`. Formatters: `src/game/format.ts`.
Stack: React 18 + TypeScript + Vite, Canvas 2D map, DOM UI, no backend, no external art/fonts. Dependencies installed: `react`, `react-dom`, `lucide-react`.

Rules:
- Only edit files you own. Never rewrite files owned by another agent. If a contract is missing something, add a small local helper inside your own files.
- Use `write_file` for new files or big rewrites; split large files into smaller writes so no tool call is cut off.
- TypeScript strict. No `any` unless unavoidable. Use `import type` for types.
- Keep all `[GAME]` balance values clearly in config/engine; educational copy must use real numbers/sources from the dossier.

## Ownership

| Agent | Owns |
|---|---|
| Catalog & Learning | `src/game/gpus.ts`, `src/game/catalog.ts`, `src/game/fieldGuide.ts` |
| Simulation & Upgrades | `src/game/upgrades.ts`, `src/game/formulas.ts`, `src/game/initialState.ts`, `src/game/engine.ts`, `src/game/rng.ts` |
| Map & Visuals | `src/map/**` (all map files + `src/map/map.css`) |
| Progression, Accounts & Store | `src/game/persist.ts`, `src/game/profiles.ts`, `src/game/store.ts` |
| HUD & Object Drawers | `src/App.tsx`, `src/main.tsx`, `src/styles.css`, `src/ui/Hud.tsx`, `src/ui/ObjectDrawer.tsx`, `src/ui/RackDrawer.tsx`, `src/ui/HallDrawer.tsx`, `src/ui/Onboarding.tsx`, `src/ui/drawer.css`, any helper under `src/ui/` except `src/ui/panels/**` and `src/ui/modals/**` |
| Panels & Modals | `src/ui/panels/**`, `src/ui/modals/**`, `src/ui/panels.css` |

## 1. `src/game/gpus.ts` (Catalog & Learning)

```ts
export const GPU_ORDER: GpuModelId[]; // ['H100','H200','MI300X','B200','GB200','GB300','VR']
export const GPU_SPECS: Record<GpuModelId, GpuSpec>;
export const MODEL_TIERS: ModelTierDef[]; // M0..M6 (6 paid tiers, tier 0 = no model, multiplier 1.0)
export function getModelTierDef(tier: number): ModelTierDef | undefined;
```
Exact numbers from dossier §2.4 and §4.2: H100 80GB $4.59/GPU-hr $280k/node 10.2kW/node rank1; H200 141GB $5.89 $360k/node rank2; MI300X 192GB $3.45 $200k/node 8.0kW/node rank2; B200 180GB $8.82 $430k/node 14.3kW/node rank3 cooling `dlcOrRdhx` requires `dlc` or `rdhx`; GB200 NVL72 72 GPUs 132kW $3.0M $9.60/hr rank4 cooling `dlc`; GB300 NVL72 72 GPUs 135kW $3.8M $10.88/hr rank5 cooling `dlc`; Vera Rubin NVL72 72 GPUs 227kW $6.5M $14.00/hr rank6 cooling `dlc`, fabric 4 ports/GPU, requires `warmWater45` + `vdc800` + `dlc` + CDU L2 (engine enforces CDU). Frame cost $60k. `gpusPerUnit` = 8 for nodes, 72 for rack-scale. `unitsPerRack` = 4 for nodes, 1 for rack-scale. `kwPerUnit` = per-node kW for nodes, whole-rack kW for rack-scale. `kwPerFullRack` = 40.8, 40.8, 32.0, 57.2, 132, 135, 227. `fabricPortsPerGpu` = 1,1,1,2,2,2,4. Accents from dossier §3.2.

## 2. `src/game/catalog.ts` (Catalog & Learning)

```ts
export const OBJECTS: ObjectDef[]; // all 36 ids in types.ts, exactly the coordinates/footprints/hall slots from dossier §5.2
export const OBJECT_BY_ID: Record<ObjectId, ObjectDef>;
export const HALL_IDS: HallId[]; // ['pilot-hall','hall-a','hall-b','hall-c','hall-d']
export const HALL_SLOT_COUNTS: Record<HallId, number>; // 4, 12, 24, 48, 72 = 160
export const OBJECT_ICONS? // no, icon is string field in ObjectDef (lucide icon name, e.g. 'Zap','Server','Snowflake','Droplets','Network','ShieldCheck','Building2','Factory','Wind','Flame','BatteryCharging','Gauge','Cable','Boxes','Waves','TreePine','Car','Coffee','Users','Wrench','RadioTower','Warehouse','Landmark','Container')
export const STAGES: StageDef[]; // 7 stages index 0..6, grants 2M, 6M, 18M, 45M, 100M, 200M, 0 with exact requirements from dossier §4.4
export const CONTRACT_TEMPLATES: ContractTemplateDef[]; // C1..C12 exact as dossier §4.5
```
Notes:
- Every `ObjectDef.hall` must include `{ rows, cols, slotCount, fascia, pitchX, pitchY, marginX, marginY }` using §5.3 (pilot 2x2 pitch 1.0/1.4 margin 0.75/0.65; A 2x6 pitch 0.95/1.5 margin 1.0/0.75; B 4x6 pitch 0.92/0.78 margin 1.0/0.6; C 6x8 pitch 0.78/0.56 margin 1.1/0.55; D 6x12 pitch 0.62/0.55 margin 1.0/0.5). Slot center = `origin + (marginX + pitchX*(col+0.5), marginY + pitchY*(row+0.5))` with row-major `slotIndex = row*cols+col`. Map agent must implement exactly.
- `initiallyBuilt: true` for base objects that exist at tier 0: `utility-feed, main-substation, mv-switchgear, unit-transformers, epms, generators, fuel-farm, thermal-plant, water-main, water-storage, pilot-hall, training-center, noc-admin, loading-dock, security-gate, meet-me-room, fabric-core, ups-farm, parking, plaza, retention-pond, water-treatment`. Everything else false.
- `stage` values per dossier §4.4/§5.2: available from start = 0; cooling-towers/water-main L1 etc stage per table (cooling towers Stage 1, bess Stage 3, fluid coolers Stage 2, cdu plant Stage 1, hall-a 0, hall-b 1, hall-c 2, hall-d 3, fab-lab 0, solar 1, vdc-800 3, immersion-lab 4, thermal-store 3, heat-reuse 3, water-storage 1, water-treatment 1, fuel farm 0, generators 0, etc.). The engine enforces stage/unlocks.
- `STAGES[i].requirements` should be meaningful StageProgressItem ids for engine. Use ids: `pilot-full`, `noc-l1`, `active-contract`, `it-mw`, `gpus`, `containment`, `object-tier` with `objectId`, `cert`, `globalCard`, `active-contract-tier`, `pue`, `wue`, `reputation`, `sla-months`, `all-certs`. Engine's `computeDerived` builds stageProgress by evaluating requirements; keep every requirement achievable. For Stage 0 use `pilot-full` (32 H100 GPUs -> just check pilot hall rack get 32 GPUs; label "Pilot rack: 4 H100 nodes"), `noc-l1`, `active-contract`. Stage 0 unlock availability enables Hall A etc.
- `CONTRACT_TEMPLATES`: exact C1..C12 from §4.5. Include `minStage`, sizes, term, SLA, priceMult, modelEligible, requiredModelTier (0 if not required; e.g. C4 needs M2), requirements as strings matching engine requirement ids for upgrade tiers: use keys like `'meetMe:1'`, `'cert:tier3'`, `'cert:soc2'`, `'fabric:2'`, `'noc:2'`, `'meetMe:2'`, `'meetMe:3'`, `'fabric:4'`, `'model:2'`. Engine parses these. `requiresText` are short display labels. C1 pinned starter, C2 starter, C3 evergreen etc.
- Long accurate `realWorld` copy, `realSpecs`, `sources` for every object. Use `[FACT]` details from dossier; do not add unsupported claims.

## 3. `src/game/fieldGuide.ts` (Catalog & Learning)

```ts
export const FIELD_GUIDE_ENTRIES: FieldGuideEntry[]; // >= 30 entries covering every concept listed in dossier §4.3, with real facts/sources
export const FIELD_GUIDE_BY_ID: Record<string, FieldGuideEntry>;
```
Unlock ids are referenced by engine and object/upgrade ids, e.g. `'object:pilot-hall'`, `'object:cdu-plant'`, `'card:dlc'`, `'card:warmWater45'`, `'concept:pue'`, `'concept:wue'`, `'concept:sla'`, `'cert:tier4'`, `'event:heatwave'`, `'model:M2'`. Engine unlocks `object:<id>` when first built/upgraded (initially built objects unlock at start), `card:<id>` when global card bought, `concept:pue`/`concept:wue` from start. Entries whose unlock matches automatically appear. Each entry has body 3–5 sentences, realNumber, tryIt, sourceLabel, sourceUrl.

## 4. `src/game/upgrades.ts` (Simulation & Upgrades)

```ts
export const UPGRADE_TREES: Record<ObjectId, ObjectUpgradeTree>; // every ObjectId, maxTier maybe 0 with empty tiers
export const GLOBAL_CARDS: GlobalCardDef[]; // containment, rdhx, dlc, warmWater45, immersion
export const GLOBAL_CARD_BY_ID: Record<GlobalCardId, GlobalCardDef>;
export const CERT_DEFS: CertDef[]; // tier3, soc2, tier4, iso27001, iso50001, iso14001
export const CERT_BY_ID: Record<CertId, CertDef>;
```
Populate every tier from dossier §4.6 with exact costs, timers, names, capacity, description, tradeoff, requiresStage, requires. Use `tier` = 1..N for paid tiers; tier 0 is initial/base. Halls have one paid tier: build shell (tier 1) with costs/timers from §4.6.3. `water-storage`: L0 included then tiers 1..3. `water-treatment`: L0 included then 1..3. `plaza` L0 included then 1..2. `retention-pond` L0 included then 1. `training-center`, etc. `solar-field`, `bess`, `cooling-towers`, `fluid-coolers`, `cdu-plant`, `thermal-store`, `heat-reuse`, `vdc-800`, `immersion-lab`, `fab-lab` (L0 built empty, tiers 1..3) as per tables. `pilot-hall` no paid tiers. `parking` L1. Do not omit upgrades for any initially-built upgradable object. At least 100 paid tiers total across objects+certs+global.

## 5. `src/game/rng.ts` (Simulation & Upgrades)

```ts
export function mulberry32(seed: number): () => number; // or rngNext(state): number mutating rngCounter
```
Engine must never call `Math.random()`.

## 6. `src/game/initialState.ts` (Simulation & Upgrades)

```ts
export function createInitialState(seed?: number): GameState;
```
Starts Jan 2027, speed 1, paused false, funds $650,000, reputation 50, stage 0, initial objects built/tier from catalog/upgrades, 160 racks generated (slot 0 of pilot = H100 x2 units, all others empty), pilot capexBasis 620k, fuelLiters initial (L0 day tank 1500 L), staff {count:3, auto:true}, offers generated with C1 pinned first and C2 pinned second (C1 size 8 or 16, cost 0; offers generation rules in §4.5; offer IDs deterministic like `offer-c1-0`), field guide unlocked for initially built objects + `concept:pue`,`concept:wue`, onboarding {coachStep:0,dismissed:false,seenLessons:[]}, stageProgress computed. `capexBasis.compute=620000`, `capexBasis.infra=4_000_000`. No named exports other than createInitialState (optional helpers).

## 7. `src/game/engine.ts` (Simulation & Upgrades)

Re-export `createInitialState`. All action functions mutate the passed state and return `ActionResult`; they never clone. Store clones before calling. `stepSim` mutates state. Use dossier §4.2, §4.4–4.8, §6.2.

```ts
export { createInitialState } from './initialState';
export function computeDerived(state: GameState): DerivedState;
export function stepSim(state: GameState, dtRealSec: number): SimEvent[];
export function canStartObjectUpgrade(state: GameState, objectId: ObjectId): { ok: boolean; reasons: string[]; tier?: UpgradeTierDef };
export function startObjectUpgrade(state: GameState, objectId: ObjectId): ActionResult;
export function startGlobalCard(state: GameState, cardId: GlobalCardId): ActionResult;
export function startCertification(state: GameState, certId: CertId): ActionResult;
export function startModelTraining(state: GameState): ActionResult;
export function isModelUnlocked(state: GameState, model: GpuModelId): { unlocked: boolean; reasons: string[] };
export interface RackQuote {
  action: 'addNode' | 'retrofit' | 'installRackScale';
  targetModel: GpuModelId;
  cost: number; tradeIn: number; durationSec: number; label: string;
  gpusBefore: number; gpusAfter: number; kwBefore: number; kwAfter: number;
  warnings: string[]; ok: boolean; error?: string;
}
export function quoteAddNode(state: GameState, rackId: string, model: GpuModelId): RackQuote;
export function quoteRetrofit(state: GameState, rackId: string, targetModel: GpuModelId): RackQuote;
export function quoteRackScale(state: GameState, rackId: string, targetModel: GpuModelId): RackQuote;
export function startRackAction(state: GameState, rackId: string, action: RackActionType, targetModel?: GpuModelId): ActionResult;
export function quoteBulkFill(state: GameState, hallId: HallId, model: GpuModelId): { racks: string[]; cost: number; blocked: string[]; newGpus: number; newItKW: number; warnings: string[]; isRackScale: boolean; perRackCost: number; durationSec: number };
export function startBulkFill(state: GameState, hallId: HallId, model: GpuModelId): ActionResult;
export function signContract(state: GameState, offerId: string): ActionResult;
export function canSignContract(state: GameState, offer: ContractState): { ok: boolean; reasons: string[] };
export function cancelContract(state: GameState, contractId: string): ActionResult;
export function setStaffing(state: GameState, auto: boolean, count?: number): void;
export function getNextObjective(state: GameState, derived?: DerivedState): { label: string; detail: string; objectId?: ObjectId; hallId?: HallId; tab?: 'stage' | 'contracts' | 'hall' | 'rack' | 'panel' };
export function refreshOffers(state: GameState): void; // exported for store/init if useful
```
Required engine behaviors:
- Time: `dm = dtReal * speed * fastTestFactor / 10` (fastTest ×8). Timers decrement by `dtReal * speed`. Paused/speed 0 stops all. Recompute derived after completions. Month rollover: book ledger month into history/lastMonths (keep last 12), pay SLA penalties/complete contracts, refresh offers, roll incidents/scripted events, decrement hazards, generator test every 3rd month, refill fuel automatically, stage checks and grants. Stage completion → grant added, state.stage increments (up to 6), `stage-complete` SimEvent with title/grant/learnFact; stage 6 sets `flags.finaleDone` and stays 6 (show celebration once). Never auto-pause.
- `stepSim` also needs to complete rack queues (FIFO), object builds, global builds, certs, model training with events. Node rack apply: when addNode completes, if rack empty set model targetModel & units++ and capexBasis += nodePrice (+frame if empty); retrofit completes → model updated, capexBasis adjusted, gpus unchanged; installRackScale completes → model=targetModel, units=1, capexBasis=price. Retrofits/fills preserve revenues spot etc.
- Add-node queue special case: when rack empty, quote includes frame $60k. Duration 2s (×0.6 with loading dock L1, max 4 parallel bulk; startBulkFill can enqueue all racks but durations sequential for first 4? Keep simple: enqueue all racks, each timer counts down; before dock L1 sequential-ish not essential). Retrofit 4s, rackscale 8s (dock L1 ×0.6). Apply dock L1 discount. Retrofitting/target model unlocking and cooling requirement enforced. Cannot add node to rack with pending retrofit? Block if queue non-empty for addNode? Spec allows queue; simplify: allow enqueue if slot compatible; block addNode if queue already has retrofit/rackscale or existing rack-scale. Fill hall queues one action for each empty rack.
- Contracts: offer generation pinned C1/C2 until starter signed; 3 offers; requirements parsing; sign checks free eligible GPU count (not reserved by active contracts) and requirement model (if requiredModelTier>0, state.models.tier >= requiredModelTier; for C1 modelEligible doesn't require model, multiplier applies if M>=1). Advance payment immediate. Active contract reservations allocated each derived compute: sort by priceMult desc, allocate eligible GPUs lowest rank first; compute revenue from actual allocated models; apply opsFactor; SLA handling.
- Billing: Each step, subtract revenue/opex using `dm` based on current derived rates; accumulate ledger. Use conditional full recompute each step? 10Hz × 160 racks trivial. stepSim calls computeDerived before revenue and after; engine simple is acceptable. Ledger `month` accumulates the per-tick shares: rev * dm, cost * dm. Avoid double adding; compute monthly at current state each tick. At month rollover push ledger to history and reset month accumulators with new label.
- PUE/WUE/power/cooling/water/fabric/staff formulas from dossier §4.2. Where dossier and tiers differ, use tier table capacities: gridCapKW = utility-feed tier capacity kVA × 0.95; main-substation kVA×0.95; unit-transformers kVA×0.95; UPS firm kW values [300,750,3750,10500,28500,40500]; generators firm [500,6000,14000,30000,46000]; thermal-plant: L0 heat 350, CRAH 150; L1 1300/800; L2 5000/2500; L3 15000/6000; L4 35000/14000. cooling towers firm [0,5275,15825,36925]; fluid coolers [0,1300,3900,14000]; CDU [0,1368,6840,23256,42408]. Fabric ports [32,1024,4096,16384,65536]. Grid capacities kVA [1200,5000,25000,45000,80000]; substation [1000,2500,20000,50000,100000]; unit transformers [1000,7500,27500,47500]; water main [150,1500,6000,20000] m3/day; water storage [50,500,2000,5000]; water treatment tiers 0..3 (×0.85/×0.90/×0.92 cumulative, potable 1/0.9/0.65/0.45); fuel tiers [1500,40000,120000,300000] L.
- Heatwave: cooling capacity ×0.92 & PUE +0.02 & water demand ×1.25 unless thermal-store offsets; practice simply apply cooling capacities ×0.92 unless thermal-store≥1 (half penalty), water WUE season already accounts summer. Drought: water cap ×0.70, emergency trucked water $8/m³ cost (fold in water monthly cost when cap short, add to water bill) and waterLimit clamps cooling. Keep formulas deterministic.
- Incidents: scripted first grid event when stage>=1 & no flag; scripted first heatwave at stage>=2 in summer or force month to Jul? Sim month is 10s; waiting months okay. Scripted cyber after first public (model-eligible) active contract and stage>=1; scheduled gen test every 3rd month. Random rolls per month as specified. Keep events educational, non-destructive. In each outage compute downtime hours; `downtimeHoursThisMonth`, apply lost revenue at month rollover as `(downtime / 730) × revenue` net? Simpler deduct immediate `lostRevenue = monthly revenue × (downtimeHours/730)` from funds and log. Contract monthly SLA credit 20% at rollover if downtime/served shortfall missed.
- Revenue: apply `opsFactor`; avgUtil = opsFactor * (servedNominally / totalGpus) where spot fill uses spotFill × available free GPUs (spotFill 0.65..0.85 based rep). Nominal capacity: each GPU is either allocated to contracts (100% of eligible reserved) or goes to spot with spotFill. `avgUtil = opsFactor * (allocatedContractGpus + freeGpus*spotFill)/totalGpus` (0 if no GPUs). Actual revenue per month = opsFactor × nominal. Contracts that cannot be fully reserved due to insufficient eligible GPUs contribute partial servedFraction. Electricity uses avgITkW=itKW×(0.35+0.65×avgUtil). Contract revenue should also only be opsFactor-scaled. Keep `contractCoverage` meaningful.
- Model mult: applies to spot always and to modelEligible contracts when `state.models.tier >= 1` (C1 with requiredModelTier 0 becomes eligible at M1); required contracts check state.models.tier >= requiredModelTier.
- Staff: requiredFTE = max(2, ceil((1 + 5.2*IT_MW^0.4)*(1-autoReduction)*(1-training L3 ? 0.10 : 0))); L0 auto-staff sets count=requiredFTE each compute; staffLimit=min(1,count/requiredFTE); cost = count × 10000/mo (×0.9 training L2).
- Alerts: always include bottleneck alerts with exact shortage + cheapest next fix, fuel low (<12h), water shortfall, building completion soon? no. Also `CO2` not needed. Keep alerts deduped in derived and copied to state.alerts on step.
- Field guide unlocks: helper unlock by id; unlocked entries on object completion (including tier 0 built at start), global card buy, model training? e.g. `model:${name}` not defined exactly; Catalog & Learning should define unlock strings; engine should unlock `object:<id>`, `card:<id>`, `cert:<id>`, `event:heatwave`, `event:drought`, `event:grid`, `event:fiber`, `event:cyber`, `model:M1`..`M6`, `concept:containment`, etc. Do your best and UI can show all entries grouped with locked state.
- `computeDerived` must be pure (no state mutation).
- Stage requirements evaluation as above; skip completed/incremented stage. Stage 6 is not incremented further: when stage === 6 and requirements met and !flags.finaleDone → set finaleDone true, add SimEvent stage-complete title Oligarchy, grant 0, no stage increment. For stages 0..5, on complete add grant, increment stage. Stage is 0..6.
- Objective: getNextObjective returns current stage's first unmet requirement mapped to action, or if stage requirement is an object upgrade, point to it; e.g. Stage 0: if pilot not full → rack action "Fill Pilot Rack"; else if no active contract → contracts; else if noc <1 → objectId noc-admin. Else stage drawer.

## 8. `src/game/persist.ts`, `profiles.ts`, `store.ts` (Progression, Accounts & Store)

`persist.ts`:
- Keys: `oligarchy.profiles.v1`, `oligarchy.activeProfile.v1`, `oligarchy.backup.<timestamp>`. localStorage safe try/catch (SSR safe).
- `loadProfileStore(): ProfileStore` where `ProfileStore = { activeId: string; profiles: PlayerProfile[] }`. On first load create default profile `Founder`/`Lumen Compute`, call `createInitialState()` with `?seed=` if present.
- `saveProfileStore(store)`, `saveActiveProfile(profile)` (updates updatedAt/state.updatedAt), `resetProfileState(profileId, opts?: {keepIdentity?: boolean})`, `exportProfileJson(profile): string`, `importProfileJson(json: string): { ok: boolean; profile?: PlayerProfile; error?: string }` (accept exported payload/raw state, validate schemaVersion, cap length ~5MB, migrate missing object keys via createInitialState merge if feasible), `createProfile(defaults?)`, `profileMeta(profile)`, max 3 profiles. Do not store `any` where avoidable.
- Hydrate/migrate: merge objects/certs/globalCards from a fresh initial state for missing keys; recompute derived in store. Clear build timers etc on reset.

`store.ts`:
```ts
export interface Celebration { kind: 'stage' | 'contract'; title: string; message: string; grant?: number; repReward?: number; learnFact?: string; stage?: number; }
export interface LessonState { id: string; title: string; message: string; }
export interface GameStoreApi { ... } // as defined below
export function GameProvider(props: { children: React.ReactNode }): JSX.Element;
export function useGame(): GameStoreApi;
```
GameStoreApi:
```ts
state: GameState; derived: DerivedState; profile: PlayerProfileMeta; profiles: PlayerProfileMeta[];
selection: Selection | null; toasts: Toast[];
celebration: Celebration | null; lesson: LessonState | null;
storageWarning: string | null; ready: boolean; welcomeOpen: boolean;
selectObject(id: ObjectId): void; selectRack(rackId: string): void; clearSelection(): void;
setSpeed(speed: 1|2|4): void; togglePause(): void;
dismissToast(id: string): void; dismissCelebration(): void; dismissLesson(): void; dismissWelcome(): void;
buyObjectUpgrade(objectId: ObjectId): ActionResult;
buyGlobalCard(cardId: GlobalCardId): ActionResult;
buyCertification(certId: CertId): ActionResult;
trainModel(): ActionResult;
addRackNode(rackId: string, model: GpuModelId): ActionResult;
retrofitRack(rackId: string, targetModel: GpuModelId): ActionResult;
installRackScale(rackId: string, targetModel: GpuModelId): ActionResult;
decommissionRack(rackId: string): ActionResult;
bulkFillHall(hallId: HallId, model: GpuModelId): ActionResult;
signContract(offerId: string): ActionResult;
cancelContract(contractId: string): ActionResult;
setStaffAuto(auto: boolean): void; setStaffCount(count: number): void;
resetProgress(): void; saveNow(): void; exportSave(): void;
importSave(json: string): { ok: boolean; error?: string };
updateProfile(patch: { displayName?: string; companyName?: string; accentColor?: string }): void;
createProfile(displayName?: string, companyName?: string): void;
switchProfile(id: string): void; deleteProfile(id: string): void;
setReduceMotion(value: boolean): void; setFastTest(value: boolean): void; setSound(value: boolean): void;
skipOnboarding(): void; completeCoachStep(step: number): void;
markGuideRead(id: string): void;
}
```
Behavior:
- On mount load profiles, active profile, computeDerived. `welcomeOpen` true for a newly created first-ever profile (not for returning saves); expose dismissWelcome.
- rAF loop accumulates real time; at most every 100ms clone state, call `stepSim(clone, elapsedRealSec)`, store result, `computeDerived`, process events (toasts, celebration, lesson). Use `speed` from state (and fastTest). Pause via state.paused/speed. Continue even when hidden? visibility handled by autosave.
- Process SimEvents: `stage-complete` → celebration {kind:'stage'...}; `contract-complete` → celebration; `lesson`/incidents → setLesson (queue if needed; keep first non-null; toasts for incidents); `toast`/`upgrade-complete` → toast stack max 3 auto-remove after 3.5s (warning/danger 5s); dedupe.
- Autosave every 5s, on hidden/pagehide, after actions and major events. Use refs to avoid stale closures.
- Every user action: clone state, call engine function, if ok recompute derived, setState, save, emit toasts for result events. On `resetProgress`: replace active profile state with fresh createInitialState(), clear selection/toasts/celebration/lesson, welcomeOpen false (onboarding should restart: coach marks active with step 1? dossier says keep coach marks enabled; set onboarding.dismissed=false, coachStep=1 so guided bar shows without re-showing the huge welcome? Let's set fresh state onboarding {coachStep:1,dismissed:false} and welcomeOpen=false after reset. Engine initial has 0; store can bump to 1). Save immediately. `completeCoachStep` updates onboarding.coachStep = max(current, step) and dismissed when step>=5.
- `switchProfile` saves current, loads target, recompute, clears UI state. `deleteProfile`: can't delete last profile; if active deleted choose another. `createProfile`: max 3.
- `exportSave`: downloads JSON file `oligarchy-save-<company>-<date>.json`. `importSave` validates and replaces active profile state, recompute, clears selection.
- Note: need to round-trip draft state via `structuredClone` (or JSON). Racks 160, fine. Do not mutate React state object in place.
- In `selectObject(id)`, if id is rack? no. selectObject sets selection {kind:'object',id}. Selecting a hall shows Hall drawer via App.

## 9. `src/map/**` (Map & Visuals)

Owns all map code. Public API in `src/map/MapView.tsx`:
```ts
export interface MapViewProps {
  state: GameState;
  derived: DerivedState;
  selection: Selection | null;
  flows: boolean;
  reduceMotion?: boolean;
  onSelectObject: (id: ObjectId) => void;
  onSelectRack: (rackId: string) => void;
  onBackgroundClick: () => void;
}
export const MapView: React.ForwardRefExoticComponent<MapViewProps & React.RefAttributes<MapViewHandle>>;
export interface MapViewHandle { focusObject(id: ObjectId): void; focusRack(rackId: string): void; setPreset(preset: MapPreset): void; resetView(): void; zoomBy(factor: number): void; }
export type MapPreset = 'pilot' | 'power' | 'cooling' | 'halls' | 'front' | 'overview';
```
Requirements:
- Canvas 2D high-DPI, one 2:1 isometric projection: `sx=(x-y)*64`, `sy=(x+y)*32 - z*60` scaled by zoom; fixed angle; pan/zoom (wheel, drag, pinch, buttons); initial framing on the pilot hall with top utility plots visible and planned pads for locked objects. Auto-pan/focus when `selection` changes (center selected object/rack gently or immediately; ensure drawer on right doesn't cover it, offset center left when wide screen).
- Full 36×30 diorama slab with rounded clipped corners, cutaway soil layers, soft shadow, sunny sky gradient background, drifting clouds, gentle animations (fans, steam, flow pulses, rack LEDs, construction rings, vehicles/people) respecting reduceMotion.
- Bright, minimal, hyper-detailed vector/procedural art per dossier §3 & §5: 3-tone faces, top-left key light, cool soft shadows, clean bevels, specific silhouettes for all 36 objects with tier-based visual growth (more transformer bays, generator containers, cooling tower cells, chiller barrels, tall gantries, solar rows, …). Use catalog `OBJECT_BY_ID[id]` origin/size/hall metadata and upgrades tier/state. Draw locked future plots as pale dashed pads with low silhouette and lock/price hint; always clickable. Draw under-construction markers with progress arcs.
- Halls: cutaway shells with fascia color, raised floor grid, aisle strips, CRAH/CRAH fans, CDU cabinets when built/cooling, overhead trays, and 160 clickable racks. Each rack's sprite must reflect its model/units/queue/status: H100 gold, H200 orange, MI300X ruby, B200 green, GB200 teal, GB300 blue, Vera Rubin violet; node racks show up to 4 node blocks; rack-scale show 18 thin trays; heights/accents from dossier §5.4. Empty slots are ghost racks with plus sign; clicking empty slot selects the hall object. Racks take hit-test priority over halls. Add subtle glow/LED shimmer, throttled amber warning bubble for limiting hall bottlenecks.
- Connection overlay: useful colored ground corridors always; when `flows` toggled animate dashed pulses power→halls, water/coolant loops, network meet-me→fabric→halls, generator/fuel, heat reuse, 800VDC; small labels if feasible; dim non-flow elements slightly in Flows view. Keep subtle and clean.
- Hit testing for objects and racks with hover tooltip (DOM overlay or canvas) showing name/status. Pointer cursor. Click background → onBackgroundClick. Touch pan/pinch. Clamp camera zoom 0.6–2.4; keep diorama in view.
- Render at 60fps; cache static ground/objects where reasonable, but correctness first. Use ResizeObserver. No external images. TypeScript strict. Import types and `OBJECT_BY_ID`, `GPU_SPECS`, `HALL_SLOT_COUNTS`, `formatMoney` etc. Do NOT import `useGame` inside MapView (props only). Include small camera preset buttons ("Overview", "Pilot", "Power", "Cooling", "Halls", "Front") + zoom controls in the map layer (bottom center/left, styled bright pills matching UI). Also draw a subtle editable campus monument sign "OLIGARCHY" near entry.
- Import `./map.css` for overlay controls/hover tooltip.

## 10. UI (HUD & Object Drawers + Panels & Modals)

Both UI agents consume `useGame()` from `../game/store` (or `../../game/store` from panels), `MapView`, catalog, upgrades, engine quote helpers, format helpers. UI must look like a high-end bright city-builder: warm white cards, rounded 16–20px, soft shadows, dark slate ink, pastel accent colors, Manrope/system font stack. No dark backgrounds, no neon glow, no clutter. Do not use emoji as primary icons; use `lucide-react`.

`src/App.tsx` (HUD agent):
- Renders `<MapView>` full screen with store state, selection, flows, callbacks. Local UI state: `flows`, `activePanel`, `toast`? (store holds toasts). On `selectObject/selectRack` open the correct drawer. Click background clears selection.
- Top bar: small OLIGARCHY wordmark (wide tracking, tiny hex mark) + stage chip ("Stage 1 · Pilot Hall"); right small money pill (coin icon + compact funds; hover title shows monthly net), speed segmented control (pause, 1×, 2×, 4×), Menu button. Month/year not prominent.
- Bottom-left: next objective chip (from `getNextObjective`) with progress dot; click → StagePanel, or directly open object/contracts if objective points there. Coach bar (Onboarding.tsx) above it with step, "Skip guide"; auto-advance via store completeCoachStep. Dismissed hides.
- Bottom-right action pills: Contracts, Field Guide, Flows toggle, Operations (alerts badge with count + dot), maybe Stage. Keep compact, bright glass-free.
- Drawers on right (420px, mobile bottom sheet): `ObjectDrawer` for non-hall objects, `HallDrawer` for halls, `RackDrawer` for racks. Use components you own. They read store and compute quotes/upgrade options from engine/upgrades. Object drawer sections: header with icon/zone chip/status; mini visual accent; At a glance 3–4 stat tiles; "How it works" (realWorld); "Why it matters here" (whyItMatters); real spec grid; upgrade cards for each tier: name, cost, timer, capacity, tradeoff, requirement chips, installed/building/available/locked/too-expensive states, progress bar for current build; buy button uses store.buyObjectUpgrade (engine auto next tier). For global cooling cards, surface them prominently in hall drawers and cooling/thermal drawers with buy buttons `buyGlobalCard`. Certifications surface in NOC/operations panels (Panels agent) + NOC drawer link maybe.
- RackDrawer: model-specific specs (memory, bandwidth, power, interconnect, compute, ports/GPU, street price note, field note, source link), current nodes/GPUs/kW, queue status with progress; add node picker (node models with availability reasons, quote cost, Buy); retrofit picker; rack-scale install/upgrade cards (GB200/GB300/Vera with requirements); decommission free rack. Use engine `isModelUnlocked`, quote helpers.
- HallDrawer: cutaway summary (racks occupied/total, GPUs, IT MW, cooling mode, coolant temp), slot chip grid (clicking chip selectRack), Fill empty slots picker (model cards + quoteBulkFill + store.bulkFillHall), "Cooling upgrades" cards (containment/RDHx/DLC/warmWater45) using GLOBAL_CARDS + store.buyGlobalCard, hint to click racks.
- `Onboarding.tsx`: Welcome hero overlay (if welcomeOpen) — bright sunlit card, "Build the intelligence engine of a region — one rack at a time.", Begin button; CoachBar for steps 1–4, auto-advance via state facts (pilot rack 4 units, active contract signed, NOC L1) and provide "Skip guide". Onboarding state from store.
- Keyboard: Esc closes drawer/panel/modal. Space pause, 1/2/3 speeds, F flows when not typing.
- Imports panel/modal components from `src/ui/panels` and `src/ui/modals` using exact contract below.

`src/ui/panels/**` and `src/ui/modals/**` (Panels & Modals agent):
Exports:
- `src/ui/panels/ContractsPanel.tsx`: `export function ContractsPanel({ open, onClose }: { open: boolean; onClose: () => void })` — side/bottom sheet or wide modal (owned styling in panels.css). Tabs Offered / Active / History. Offer cards with customer, blurb, GPU count, min rank chip, term, SLA, price ×, model eligibility, requirements as chips; sign button calls store.signContract (disabled with canSignContract reasons); pinned starter. Active: progress bar months, monthly value estimate, SLA, cancel with confirm (store.cancelContract). Reputation meter. Market rate strip with GPU base rates from GPU_SPECS, "on-demand index/estimate" labels. Must scroll, responsive, Esc closes.
- `src/ui/panels/FieldGuidePanel.tsx`: `({ open, onClose })` — grouped entries from `FIELD_GUIDE_ENTRIES`; unlocked = entry.unlock intersects unlocked state or unlocked list; locked entries show ??? with "Unlocks as you build"; unlocked entries show summary, real number, body, Try it, source link; mark as read button `store.markGuideRead`; read progress; category filters.
- `src/ui/panels/OperationsPanel.tsx`: `({ open, onClose })` — ledger breakdown revenue/opex/net, loan, PUE/WUE/uptime chips, capacity bars Power/Cooling/Water/Fabric/Staff with limiting names, staffing toggle/count stepper, alerts list (clicking selects object + closes), searchable jump list of all objects/racks (selects rack/object + closes), PUE/WUE explanation note, certifications list with buy buttons (CERT_DEFS + canStart via engine? Simply call buyCertification; show costs/statuses from state.certifications and cert defs).
- `src/ui/panels/StagePanel.tsx`: `({ open, onClose })` — current stage chip/list with progress bars from derived.stageProgress, grant, unlocks, real-world "why this milestone" note, upcoming stage preview.
- `src/ui/modals/SettingsModal.tsx`: `({ open, onClose })` — profile name/company/accent editor (store.updateProfile), local profiles list (switch/create max 3/delete non-last), Save now, Export save, Import save (file input + textarea fallback, confirm before replace, show error), reset progress with explicit two-step confirm modal section ("Reset everything" wipes state; requires second click; note "keeps profile name and settings" + restart guide), toggles reduce motion / fast test / sound, keyboard shortcuts help, data-source note. Use store APIs. Design reset prominently but safe.
- `src/ui/modals/Overlays.tsx`: exports `CelebrationModal`, `LessonCard`, `Toasts`, `ResetConfirm`? Could include Toasts and Celebration and Lesson. `CelebrationModal()` reads store celebration, uses map/abstract vector or icon + title/message/grant/learnFact, primary "Continue building"; overlay above everything. `LessonCard()` reads store.lesson → dismissible small bottom/side card with "Got it". `Toasts()` reads store.toasts → top-center/bottom-center stacked max 3, dismiss button.
- CSS imported from `src/ui/panels.css` (panels + modals). Do not edit styles.css, App.tsx, Hud, drawers, map files. Use CSS variables with fallbacks (`var(--ink, #1f2a37)`, `var(--card, #fcfaf5)`, `var(--line, #e4e9ec)`, `var(--accent, #ffc83d)`, `var(--muted, #6b7a89)`, `var(--mint, #24b47e)`, `var(--coral, #ff8066)`, etc.).

Ensure all interactive elements have accessible labels and min 40px targets.

## Verification expectations for every agent
- Run `npx tsc --noEmit` only on your own if the whole project may not compile yet; report errors coming from missing sibling modules but fix all errors in your files. Do not edit files owned by others.
- Write complete files, no placeholders/TODO/stub UI.
- Final report: files written, exports, key decisions, any contract deviations.
