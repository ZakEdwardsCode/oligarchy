/* Oligarchy — shared domain types. Static content lives in catalog/upgrades; GameState is the saved dynamic state. */

export type GpuModelId = 'H100' | 'H200' | 'MI300X' | 'B200' | 'GB200' | 'GB300' | 'VR';
export type RackKind = 'node' | 'rackscale';
export type CoolingClass = 'air' | 'dlcOrRdhx' | 'dlc';

export interface GpuSpec {
  id: GpuModelId;
  displayName: string;
  shortName: string;
  vendor: 'NVIDIA' | 'AMD';
  architecture: string;
  kind: RackKind;
  gpusPerUnit: number;
  unitsPerRack: number;
  /** GPU nameplate power for node models, or whole-rack kW for rack-scale systems. */
  kwPerGpu: number;
  /** kW of one addable node, or of the full rack-scale unit. */
  kwPerUnit: number;
  gpusPerRack: number;
  kwPerFullRack: number;
  baseRatePerGpuHr: number;
  fabricPortsPerGpu: number;
  rank: 1 | 2 | 3 | 4 | 5 | 6;
  /** Per-node price (8 GPUs) for node models. */
  nodePrice: number;
  /** Per-system price for rack-scale models. */
  rackPrice?: number;
  /** Empty cabinet / starter frame cost. */
  framePrice: number;
  cooling: CoolingClass;
  accent: string;
  accentSoft: string;
  memoryGB: number;
  memoryType: string;
  memoryBandwidthTBs: number;
  maxGpuW: number;
  interconnect: string;
  denseCompute: string;
  streetPrice: string;
  rateNote: string;
  coolingNote: string;
  description: string;
  fieldNote: string;
  sourceLabel: string;
  sourceUrl: string;
  /** Whether this GPU can be installed at all without a cooling upgrade. */
  requires?: Array<'dlc' | 'rdhx' | 'warmWater45' | 'vdc800' | 'fabLab'>;
}

export type ObjectId =
  | 'utility-feed'
  | 'main-substation'
  | 'mv-switchgear'
  | 'unit-transformers'
  | 'epms'
  | 'generators'
  | 'fuel-farm'
  | 'bess'
  | 'thermal-plant'
  | 'cooling-towers'
  | 'water-main'
  | 'water-storage'
  | 'water-treatment'
  | 'fluid-coolers'
  | 'heat-reuse'
  | 'cdu-plant'
  | 'ups-farm'
  | 'vdc-800'
  | 'fabric-core'
  | 'thermal-store'
  | 'immersion-lab'
  | 'pilot-hall'
  | 'hall-a'
  | 'hall-b'
  | 'hall-c'
  | 'hall-d'
  | 'fab-lab'
  | 'solar-field'
  | 'training-center'
  | 'noc-admin'
  | 'loading-dock'
  | 'security-gate'
  | 'meet-me-room'
  | 'parking'
  | 'plaza'
  | 'retention-pond';

export type HallId = 'pilot-hall' | 'hall-a' | 'hall-b' | 'hall-c' | 'hall-d';
export type ZoneId = 'power' | 'cooling' | 'compute' | 'network' | 'operations' | 'community' | 'landscape';

export interface SourceRef {
  label: string;
  url: string;
}

export interface ObjectDef {
  id: ObjectId;
  name: string;
  shortName: string;
  zone: ZoneId;
  category: string;
  /** Masterplan footprint origin [x, y] in tiles and size [w, d]. */
  origin: [number, number];
  size: [number, number];
  /** Stage needed before this object can be built/upgraded. */
  stage: number;
  /** True when the object exists at tier 0 from the start (base capacity). */
  initiallyBuilt: boolean;
  /** Lucide icon name used by the UI. */
  icon: string;
  accent: string;
  summary: string;
  /** 2–3 paragraph real-world explanation. */
  realWorld: string;
  /** One-paragraph practical trade-off. */
  whyItMatters: string;
  realSpecs: Array<{ label: string; value: string }>;
  sources: SourceRef[];
  /** Present for the five data halls. */
  hall?: { rows: number; cols: number; slotCount: number; fascia: string; pitchX: number; pitchY: number; marginX: number; marginY: number };
}

export type GlobalCardId = 'containment' | 'rdhx' | 'dlc' | 'warmWater45' | 'immersion';
export type CertId = 'tier3' | 'soc2' | 'tier4' | 'iso27001' | 'iso50001' | 'iso14001';

export interface UpgradeTierDef {
  objectId: ObjectId;
  /** Target tier (1..N). Objects exist at tier 0 initially. */
  tier: number;
  name: string;
  cost: number;
  durationSec: number;
  capacity: string;
  description: string;
  tradeoff: string;
  requiresStage?: number;
  /** Short human-readable requirement chips (also enforced in engine). */
  requires?: string[];
  /** Multiplier applied to capex basis if this tier is bought (default 1 for generator/etc). */
  capexFactor?: number;
}

export interface ObjectUpgradeTree {
  objectId: ObjectId;
  maxTier: number;
  tiers: UpgradeTierDef[];
}

export interface GlobalCardDef {
  id: GlobalCardId;
  name: string;
  shortName: string;
  cost: number;
  durationSec: number;
  summary: string;
  description: string;
  tradeoff: string;
  requiresStage: number;
  requires: string[];
  accent: string;
  sources: SourceRef[];
}

export interface CertDef {
  id: CertId;
  name: string;
  shortName: string;
  cost: number;
  durationSec: number;
  description: string;
  effect: string;
  requiresStage: number;
  requires: string[];
  repReward: number;
}

export interface ModelTierDef {
  tier: number;
  name: string;
  cost: number;
  durationSec: number;
  multiplier: number;
  requiresStage: number;
  requiresGpus: number;
  minRank?: number;
  requiresText: string[];
  description: string;
  fieldNote: string;
}

export interface ContractTemplateDef {
  id: string;
  title: string;
  customer: string;
  blurb: string;
  minStage: number;
  minGpus: number;
  maxGpus: number;
  minRank: number;
  termMonths: number;
  slaPct: number;
  priceMult: number;
  modelEligible: boolean;
  requiredModelTier: number;
  requires: string[];
  requiresText: string[];
  minRep?: number;
  repReward: number;
  advancePct: number;
  accent: string;
}

export interface StageDef {
  index: number;
  name: string;
  tagline: string;
  description: string;
  grant: number;
  learnFact: string;
  unlocks: string[];
  requirements: StageRequirementDef[];
}

export interface StageRequirementDef {
  id: string;
  label: string;
  kind: 'itMW' | 'gpus' | 'pueMax' | 'wueMax' | 'reputation' | 'objectTier' | 'globalCard' | 'cert' | 'activeContractTier' | 'slaMonths';
  target: number;
  objectId?: ObjectId;
  cardId?: GlobalCardId;
  certId?: CertId;
  minRank?: number;
}

export interface FieldGuideEntry {
  id: string;
  title: string;
  category: 'Power' | 'Cooling & Water' | 'Compute' | 'Network' | 'Operations & Money' | 'Sustainability';
  /** Names of objects/actions/events that unlock this entry. */
  unlock: string[];
  summary: string;
  realNumber: string;
  body: string;
  tryIt: string;
  sourceLabel: string;
  sourceUrl: string;
}

/* ------------------------------------------------------------------ */
/* Dynamic state                                                      */
/* ------------------------------------------------------------------ */

export interface BuildJob {
  targetTier: number;
  remainingSec: number;
  totalSec: number;
  name: string;
  kind: 'object' | 'global' | 'cert';
}

export interface ObjectState {
  id: ObjectId;
  tier: number;
  built: boolean;
  build?: BuildJob;
}

export type RackActionType = 'addNode' | 'retrofit' | 'installRackScale' | 'decommission';

export interface RackQueueItem {
  action: RackActionType;
  targetModel?: GpuModelId;
  remainingSec: number;
  totalSec: number;
  costPaid: number;
  label: string;
}

export interface RackState {
  id: string;
  hallId: HallId;
  slotIndex: number;
  model: GpuModelId | null;
  /** Installed 8-GPU node count for node racks; 1 for rack-scale systems; 0 for empty. */
  units: number;
  queue: RackQueueItem[];
  capexBasis: number;
}

export interface ContractState {
  id: string;
  templateId: string;
  title: string;
  customer: string;
  blurb: string;
  gpuCount: number;
  minRank: number;
  termMonths: number;
  monthsElapsed: number;
  priceMult: number;
  modelEligible: boolean;
  requiredModelTier: number;
  slaPct: number;
  advancePct: number;
  status: 'offer' | 'active' | 'completed' | 'cancelled';
  repReward: number;
  signedAtMonth: string;
  breachMonths: number;
  accent: string;
  lockedReasons?: string[];
}

export interface LedgerMonth {
  label: string;
  revenue: {
    contracts: number;
    spot: number;
    other: number;
  };
  opex: {
    electricity: number;
    staff: number;
    maintenance: number;
    other: number;
    water: number;
    interest: number;
  };
  net: number;
}

export interface LedgerHistoryPoint {
  label: string;
  revenue: number;
  opex: number;
  net: number;
}

export interface Alert {
  id: string;
  severity: 'info' | 'warning' | 'danger' | 'success';
  title: string;
  message: string;
  objectId?: ObjectId;
  /** Optional cheaper fix hint shown in the UI. */
  hint?: string;
}

export interface SimEvent {
  id: string;
  type: 'toast' | 'stage-complete' | 'contract-complete' | 'lesson' | 'incident' | 'upgrade-complete';
  severity?: 'info' | 'success' | 'warning' | 'danger';
  title: string;
  message?: string;
  objectId?: ObjectId;
  stage?: number;
  lessonId?: string;
  grant?: number;
  repReward?: number;
  learnFact?: string;
}

export interface ActionResult {
  ok: boolean;
  error?: string;
  events?: SimEvent[];
}

export interface GameState {
  schemaVersion: 1;
  seed: number;
  rngCounter: number;
  calendar: { year: number; month: number };
  speed: 0 | 1 | 2 | 4;
  paused: boolean;
  /** 0..1 fraction of a simulated month accumulated. */
  monthFraction: number;
  funds: number;
  loanBalance: number;
  reputation: number;
  /** Current stage index 0..6. Increments when a stage's requirements are met. */
  stage: number;
  objects: Record<ObjectId, ObjectState>;
  racks: Record<string, RackState>;
  globalCards: Record<GlobalCardId, boolean>;
  globalBuilds: Partial<Record<GlobalCardId, BuildJob>>;
  models: {
    tier: number;
    training?: { targetTier: number; remainingSec: number; totalSec: number; cost: number };
  };
  certifications: Record<CertId, { owned: boolean; job?: BuildJob }>;
  contracts: ContractState[];
  offers: ContractState[];
  completedContracts: ContractState[];
  staff: { count: number; auto: boolean };
  fuelLiters: number;
  capexBasis: { compute: number; infra: number };
  ledger: { month: LedgerMonth; lastMonths: LedgerMonth[]; history: LedgerHistoryPoint[] };
  fieldGuide: { unlocked: string[]; read: string[] };
  onboarding: { coachStep: number; dismissed: boolean; seenLessons: string[] };
  settings: { reduceMotion: boolean; sound: boolean; fastTest: boolean };
  stats: {
    monthsElapsed: number;
    outages: number;
    downtimeHoursThisMonth: number;
    monthsAtTargetSla: number;
    totalGpusInstalled: number;
    totalUpgrades: number;
    monthsNegativeNet: number;
    contractsSigned: number;
    contractsCompleted: number;
  };
  hazards: { heatwaveMonths: number; droughtMonths: number };
  alerts: Alert[];
  flags: {
    finaleDone: boolean;
    starterSigned: boolean;
    gridEventCount: number;
    lastGeneratorTestMonth?: number;
    scripted: Record<string, boolean>;
  };
  eventLog: Array<{ id: string; monthLabel: string; severity: 'info' | 'warning' | 'danger' | 'success'; title: string; detail: string }>;
  updatedAt: number;
}

export interface PowerDerived {
  peakFacilityKW: number;
  gridCapKW: number;
  subCapKW: number;
  xfmrCapKW: number;
  upsCapKW: number;
  limit: number;
  limiting?: ObjectId;
}

export interface CoolingDerived {
  airHeatKW: number;
  dlcHeatKW: number;
  cduNeedKW: number;
  cduCapKW: number;
  airRoomHeatKW: number;
  crahCapKW: number;
  heatRejectionCapKW: number;
  heatRejectionNeedKW: number;
  limit: number;
  limiting?: ObjectId;
}

export interface StaffDerived {
  requiredFTE: number;
  count: number;
  limit: number;
  automation: number;
}

export interface MonthlyDerived {
  revenue: number;
  contractsRevenue: number;
  spotRevenue: number;
  otherRevenue: number;
  electricity: number;
  staff: number;
  maintenance: number;
  other: number;
  water: number;
  interest: number;
  opex: number;
  net: number;
}

export interface StageProgressItem {
  id: string;
  label: string;
  have: number;
  need: number;
  ok: boolean;
  display: string;
  unit?: string;
}

export interface DerivedState {
  itKW: number;
  peakFacilityKW: number;
  gpuCount: number;
  gpusByModel: Record<GpuModelId, number>;
  computeCapex: number;
  infraCapex: number;
  /** Effective utilisation including contract/reservation, spot fill, ops clamp. 0..1. */
  avgUtil: number;
  opsFactor: number;
  pue: number;
  wue: number;
  potableShare: number;
  reclaimedShare: number;
  waterNeedM3Day: number;
  waterCapM3Day: number;
  power: PowerDerived;
  cooling: CoolingDerived;
  water: { limit: number; limiting?: ObjectId; capKW: number };
  fabric: { demandPorts: number; usablePorts: number; limit: number; limiting?: ObjectId };
  staff: StaffDerived;
  fuelHours: number;
  backupCoverage: number;
  modelMult: number;
  coolingOverhead: number;
  electricalOverhead: number;
  heatReuseMWth: number;
  monthly: MonthlyDerived;
  stageProgress: StageProgressItem[];
  alerts: Alert[];
  /** 0..1 share of contract-reserved GPUs that are served (computed after limits). */
  contractCoverage: number;
  freeGpus: number;
  reservedGpus: number;
  coolingRejectionUsedKW: number;
  solarPercent: number;
}

export type Selection = { kind: 'object'; id: ObjectId } | { kind: 'rack'; rackId: string };

export interface Toast {
  id: string;
  severity: 'info' | 'success' | 'warning' | 'danger';
  title: string;
  message?: string;
}

export interface PlayerProfileMeta {
  id: string;
  displayName: string;
  companyName: string;
  accentColor: string;
  createdAt: number;
  updatedAt: number;
}

export interface PlayerProfile extends PlayerProfileMeta {
  state: GameState;
}

export interface SavedPayload {
  schemaVersion: number;
  exportedAt: string;
  profile: PlayerProfileMeta;
  state: GameState;
}
