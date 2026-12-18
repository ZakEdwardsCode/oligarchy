import { getModelTierDef, GPU_ORDER, GPU_SPECS } from './gpus';
import { STAGES } from './catalog';
import { formatKW, formatMoney, formatNumber, formatPercent } from './format';
import type {
  Alert,
  CertId,
  ContractState,
  CoolingDerived,
  DerivedState,
  GameState,
  GlobalCardId,
  GpuModelId,
  HallId,
  MonthlyDerived,
  ObjectId,
  PowerDerived,
  StageProgressItem,
  StageRequirementDef,
  StaffDerived,
} from './types';
import { UPGRADE_TREES } from './upgrades';

/* ------------------------------------------------------------------ */
/* [GAME] Capacity tables (indexed by tier)                            */
/* ------------------------------------------------------------------ */

export const HALL_IDS: HallId[] = ['pilot-hall', 'hall-a', 'hall-b', 'hall-c', 'hall-d'];

export const CAPACITIES = {
  gridKVA: [1_200, 5_000, 25_000, 45_000, 80_000] as number[],
  subKVA: [1_000, 2_500, 20_000, 50_000, 100_000] as number[],
  xfmrKVA: [1_000, 7_500, 27_500, 47_500] as number[],
  upsKW: [300, 750, 3_750, 10_500, 28_500, 40_500] as number[],
  gensFirmKW: [500, 6_000, 14_000, 30_000, 46_000] as number[],
  fuelL: [1_500, 40_000, 120_000, 300_000] as number[],
  thermalHeatKW: [350, 1_300, 5_000, 15_000, 35_000] as number[],
  thermalCrahKW: [150, 800, 2_500, 6_000, 14_000] as number[],
  towersKW: [0, 5_275, 15_825, 36_925] as number[],
  fluidCoolersKW: [0, 1_300, 3_900, 14_000] as number[],
  cduKW: [0, 1_368, 6_840, 23_256, 42_408] as number[],
  fabricPorts: [32, 1_024, 4_096, 16_384, 65_536] as number[],
  waterMainM3Day: [150, 1_500, 6_000, 20_000] as number[],
  waterStorageM3: [50, 500, 2_000, 5_000] as number[],
  treatmentWueMult: [1, 0.85, 0.85 * 0.9, 0.85 * 0.9 * 0.92] as number[],
  treatmentPotableShare: [1, 0.9, 0.65, 0.45] as number[],
  nocAutomation: [0, 0.15, 0.25, 0.35] as number[],
} as const;

export const MONTH_SECONDS = 10;
export const HOURS_PER_MONTH = 730;
export const ELECTRICITY_PRICE = 0.1;
export const POTABLE_WATER_PRICE = 1.5;
export const RECLAIMED_WATER_PRICE = 0.8;
export const TRUCKED_WATER_PRICE = 8;
export const DIESEL_BURN_L_PER_KWH = 0.25;
export const FUEL_REFILL_THRESHOLD = 0.35;
export const MODEL_RANK_RATE = [4.59, 4.59, 5.89, 8.82, 9.6, 10.88, 14.0] as number[];

/* ------------------------------------------------------------------ */
/* Pure lookup helpers                                                 */
/* ------------------------------------------------------------------ */

export function getTier(state: GameState, id: ObjectId): number {
  return state.objects[id]?.tier ?? 0;
}

export function isBuilt(state: GameState, id: ObjectId): boolean {
  return !!state.objects[id]?.built;
}

export function hasCert(state: GameState, id: CertId): boolean {
  return !!state.certifications[id]?.owned;
}

export function certCount(state: GameState): number {
  return (Object.keys(state.certifications) as CertId[]).filter((id) => hasCert(state, id)).length;
}

export function getModelMult(state: GameState): number {
  return getModelTierDef(state.models.tier)?.multiplier ?? 1;
}

export function getGpuSpec(model: GpuModelId) {
  return GPU_SPECS[model];
}

export function rackGpus(rack: { model: GpuModelId | null; units: number }): number {
  if (!rack.model || rack.units <= 0) return 0;
  return rack.units * GPU_SPECS[rack.model].gpusPerUnit;
}

export function rackKW(rack: { model: GpuModelId | null; units: number }): number {
  if (!rack.model || rack.units <= 0) return 0;
  return rack.units * GPU_SPECS[rack.model].kwPerUnit;
}

export function nextUpgradeFor(state: GameState, id: ObjectId) {
  const os = state.objects[id];
  if (!os) return undefined;
  return UPGRADE_TREES[id]?.tiers.find((tier) => tier.tier === os.tier + 1);
}

export function nextUpgradeHint(state: GameState, id: ObjectId): string {
  const os = state.objects[id];
  const next = nextUpgradeFor(state, id);
  if (!next) return 'Fully upgraded';
  const prefix = os && !os.built && os.tier === 0 ? 'Build' : 'Upgrade to';
  return `${prefix} ${next.name} (${formatMoney(next.cost)})`;
}

export function activeContractRequiredGpus(state: GameState): number {
  return state.contracts.reduce((sum, c) => sum + c.gpuCount, 0);
}

/* ------------------------------------------------------------------ */
/* PUE, WUE, capacity helpers                                          */
/* ------------------------------------------------------------------ */

interface Architecture {
  containment: boolean;
  rdhx: boolean;
  dlc: boolean;
  warmWater45: boolean;
  immersion: boolean;
  heatwave: boolean;
  drought: boolean;
  thermalTier: number;
  towersTier: number;
  fluidTier: number;
  cduTier: number;
  storeTier: number;
  heatReuseTier: number;
  fabTier: number;
  epmsTier: number;
  upsTier: number;
  vdc: boolean;
  iso50001: boolean;
}

function getArchitecture(state: GameState): Architecture {
  return {
    containment: !!state.globalCards.containment,
    rdhx: !!state.globalCards.rdhx,
    dlc: !!state.globalCards.dlc,
    warmWater45: !!state.globalCards.warmWater45,
    immersion: !!state.globalCards.immersion || isBuilt(state, 'immersion-lab'),
    heatwave: state.hazards.heatwaveMonths > 0,
    drought: state.hazards.droughtMonths > 0,
    thermalTier: getTier(state, 'thermal-plant'),
    towersTier: isBuilt(state, 'cooling-towers') ? getTier(state, 'cooling-towers') : 0,
    fluidTier: isBuilt(state, 'fluid-coolers') ? getTier(state, 'fluid-coolers') : 0,
    cduTier: isBuilt(state, 'cdu-plant') ? getTier(state, 'cdu-plant') : 0,
    storeTier: isBuilt(state, 'thermal-store') ? getTier(state, 'thermal-store') : 0,
    heatReuseTier: isBuilt(state, 'heat-reuse') ? getTier(state, 'heat-reuse') : 0,
    fabTier: getTier(state, 'fab-lab'),
    epmsTier: getTier(state, 'epms'),
    upsTier: getTier(state, 'ups-farm'),
    vdc: isBuilt(state, 'vdc-800') && getTier(state, 'vdc-800') >= 1,
    iso50001: hasCert(state, 'iso50001'),
  };
}

function seasonOf(month: number): 'summer' | 'winter' | 'shoulder' {
  const m = ((month % 12) + 12) % 12;
  if (m === 5 || m === 6 || m === 7) return 'summer';
  if (m === 11 || m === 0 || m === 1) return 'winter';
  return 'shoulder';
}

export function computePue(
  arch: Architecture,
  month: number,
  airHeatKW: number,
  dlcHeatKW: number,
  avgUtil: number,
): { pue: number; coolingOverhead: number; electricalOverhead: number } {
  const upsCredit = (arch.upsTier >= 2 ? 0.012 : 0) + (arch.upsTier >= 3 ? 0.008 : 0);
  const epmsCredit = arch.epmsTier >= 2 ? 0.01 : arch.epmsTier >= 1 ? 0.005 : 0;
  const vdcCredit = arch.vdc ? 0.02 : 0;
  const electricalOverhead = Math.max(0.015, 0.065 - upsCredit - epmsCredit - vdcCredit);

  const airBase = arch.containment ? (arch.thermalTier >= 1 ? 0.2 : 0.28) : 0.42;
  const rdhxAirOverhead = arch.rdhx ? 0.85 * 0.12 + 0.15 * airBase : airBase;

  let liquidCool: number;
  if (arch.warmWater45 && arch.fluidTier >= 1) liquidCool = 0.065;
  else if (arch.warmWater45) liquidCool = 0.095;
  else if (arch.fluidTier >= 1) liquidCool = 0.12;
  else liquidCool = 0.15;

  // Immersion R&D gives a single 2% credit on liquid-cooling overhead (applied once).
  const dlcOverhead = (0.88 * liquidCool + 0.12 * airBase) * (arch.immersion ? 0.98 : 1);

  const totalHeat = airHeatKW + dlcHeatKW;
  let coolingOverhead =
    totalHeat > 0 ? (airHeatKW * rdhxAirOverhead + dlcHeatKW * dlcOverhead) / totalHeat : airBase;
  if (arch.fabTier >= 2) coolingOverhead *= 0.97;

  const partLoad = 0.06 * Math.max(0, Math.min(1, 1 - avgUtil / 0.8));
  const season = seasonOf(month);
  const airShare = totalHeat > 0 ? airHeatKW / totalHeat : 1;
  const seasonPue =
    (season === 'summer' ? 0.02 : season === 'winter' ? -0.015 : 0) * (airShare >= 0.5 ? 1 : 0.5);
  const heatReuseCredit = arch.heatReuseTier >= 1 ? 0.015 : 0;
  const isoCredit = arch.iso50001 ? 0.005 : 0;
  const heatwavePue = arch.heatwave ? (arch.storeTier >= 2 ? 0 : arch.storeTier >= 1 ? 0.01 : 0.02) : 0;

  const pue = Math.max(
    1.06,
    Math.min(
      1.8,
      1 +
        electricalOverhead +
        coolingOverhead +
        0.015 +
        partLoad +
        seasonPue +
        heatwavePue -
        heatReuseCredit -
        isoCredit,
    ),
  );

  return { pue, coolingOverhead, electricalOverhead };
}

export function computeWue(
  arch: Architecture,
  month: number,
  itKW: number,
  fluidKW: number,
  treatmentTier: number,
): { wue: number; towerShare: number; potableShare: number } {
  const towerFactor = arch.warmWater45 ? 0.45 : 1.8;
  const nonTowerFactor = arch.fluidTier >= 1 ? (arch.warmWater45 ? 0.08 : 0.15) : 0.05;

  let baseWue: number;
  let towerShare = 0;
  const towerPath = arch.towersTier >= 1 && arch.thermalTier >= 2;
  if (towerPath) {
    towerShare = Math.max(0.2, Math.min(1, 1 - fluidKW / Math.max(itKW, 1)));
    baseWue = towerShare * towerFactor + (1 - towerShare) * nonTowerFactor;
  } else {
    baseWue = arch.fluidTier >= 1 ? 0.04 : 0.05;
    if (arch.fluidTier >= 1) towerShare = 0;
  }

  const season = seasonOf(month);
  let seasonalMult = 1;
  if (towerPath) {
    const nonTowerShare = 1 - towerShare;
    const towerSeason = season === 'summer' ? 0.25 : season === 'winter' ? -0.15 : 0;
    const drySeason = season === 'summer' ? 0.4 : season === 'winter' ? -0.4 : 0;
    seasonalMult = 1 + towerShare * towerSeason + nonTowerShare * drySeason;
  } else if (arch.fluidTier >= 1) {
    seasonalMult = season === 'summer' ? 1.25 : season === 'winter' ? 0.7 : 1;
  }

  const treatmentMult = CAPACITIES.treatmentWueMult[Math.max(0, Math.min(3, treatmentTier))] ?? 1;
  const heatwaveMult = arch.heatwave && arch.storeTier < 1 ? 1.25 : 1;
  const wue = Math.max(0, baseWue * seasonalMult * treatmentMult * heatwaveMult);
  return { wue, towerShare, potableShare: 0 };
}

export interface PueWueInputs {
  itKW: number;
  avgUtil: number;
  gpuCount: number;
  gpusByModel: Record<GpuModelId, number>;
  racks: Array<{ model: GpuModelId | null; units: number; hallId: HallId }>;
}

export interface PueWueResult {
  pue: number;
  wue: number;
  coolingOverhead: number;
  electricalOverhead: number;
  potableShare: number;
  towerShare: number;
  airHeatKW: number;
  dlcHeatKW: number;
}

/** Pure helper for callers that only need PUE/WUE (tests, UI previews). */
export function pueWueFor(state: GameState, itKW: number, avgUtil: number): PueWueResult {
  const arch = getArchitecture(state);
  let airHeatKW = 0;
  let dlcHeatKW = 0;
  for (const rack of Object.values(state.racks)) {
    if (!rack.model || rack.units <= 0) continue;
    const kw = rack.units * GPU_SPECS[rack.model].kwPerUnit;
    const spec = GPU_SPECS[rack.model];
    const liquid =
      spec.cooling === 'dlc' || (spec.cooling === 'dlcOrRdhx' && arch.dlc);
    if (liquid) dlcHeatKW += kw;
    else airHeatKW += kw;
  }
  const p = computePue(arch, state.calendar.month, airHeatKW, dlcHeatKW, avgUtil);
  const fluidKW = CAPACITIES.fluidCoolersKW[arch.fluidTier] ?? 0;
  const treatmentTier = getTier(state, 'water-treatment');
  const w = computeWue(arch, state.calendar.month, itKW, fluidKW, treatmentTier);
  const potableShare = CAPACITIES.treatmentPotableShare[Math.max(0, Math.min(3, treatmentTier))];
  return {
    pue: p.pue,
    wue: w.wue,
    coolingOverhead: p.coolingOverhead,
    electricalOverhead: p.electricalOverhead,
    potableShare,
    towerShare: w.towerShare,
    airHeatKW,
    dlcHeatKW,
  };
}

/* ------------------------------------------------------------------ */
/* Stage requirement evaluation                                        */
/* ------------------------------------------------------------------ */

interface StageEvalContext {
  itKW: number;
  gpuCount: number;
  pue: number;
  wue: number;
  gpusByModel: Record<GpuModelId, number>;
}

function ownedCertifications(state: GameState): number {
  let n = 0;
  for (const c of ['tier3', 'soc2', 'tier4', 'iso27001', 'iso50001', 'iso14001'] as CertId[]) {
    if (state.certifications[c]?.owned) n += 1;
  }
  return n;
}

function activeContractsAtLeastRank(state: GameState, minRank: number): number {
  return state.contracts.filter((c) => c.minRank >= minRank).length;
}

function pilotRackGpus(state: GameState): number {
  let gpus = 0;
  for (const rack of Object.values(state.racks)) {
    if (rack.hallId !== 'pilot-hall' || !rack.model) continue;
    gpus += rack.units * GPU_SPECS[rack.model].gpusPerUnit;
  }
  return gpus;
}

export function evaluateStageRequirement(
  state: GameState,
  req: StageRequirementDef,
  ctx: StageEvalContext,
): StageProgressItem {
  const id = req.id;
  const label = req.label;
  const lowerId = id.toLowerCase();
  const lowerLabel = label.toLowerCase();
  const rankGpus = (minRank: number) =>
    GPU_ORDER.filter((m) => GPU_SPECS[m].rank >= minRank).reduce((sum, m) => sum + ctx.gpusByModel[m], 0);

  // Heuristics first for id-based requirements, then explicit kinds.
  if (lowerId.includes('pilot') || lowerLabel.includes('pilot')) {
    const have = pilotRackGpus(state);
    const need = req.target > 0 ? req.target : 32;
    return { id, label, have, need, ok: have >= need, display: `${formatNumber(have)} / ${formatNumber(need)} GPUs`, unit: 'GPUs' };
  }
  if (lowerId === 'all-certs' || lowerId.includes('all-cert') || lowerLabel.includes('all 6')) {
    const have = ownedCertifications(state);
    const need = 6;
    return { id, label, have, need, ok: have >= need, display: `${have} / 6 certifications` };
  }
  if (lowerId === 'noc-l1' || (lowerId === 'noc-admin' && req.kind !== 'objectTier')) {
    return objectTierProgress(state, id, label, 'noc-admin', req.target > 0 ? req.target : 1);
  }
  if (lowerId === 'active-contract' && req.kind !== 'activeContractTier') {
    return activeContractProgress(state, id, label, 1, null, req.minRank);
  }
  if (lowerId === 'containment') {
    const need = req.target > 0 ? req.target : 1;
    const have = state.globalCards.containment ? 1 : 0;
    const cardId: GlobalCardId = req.cardId ?? 'containment';
    return { id, label, have, need, ok: have >= need, display: have >= need ? 'Installed' : `Needs ${cardId}` };
  }

  switch (req.kind) {
    case 'itMW': {
      const need = req.target > 100 ? req.target / 1000 : req.target;
      const have = ctx.itKW / 1000;
      return {
        id,
        label,
        have,
        need,
        ok: have + 1e-9 >= need,
        display: `${have.toFixed(2)} / ${need.toFixed(2)} MW IT`,
        unit: 'MW',
      };
    }
    case 'gpus': {
      const rankFiltered = req.minRank !== undefined && req.minRank > 1;
      const have = rankFiltered ? rankGpus(req.minRank as number) : ctx.gpuCount;
      const need = req.target;
      return {
        id,
        label,
        have,
        need,
        ok: have >= need,
        display: rankFiltered
          ? `${formatNumber(have)} / ${formatNumber(need)} rank-${req.minRank}+ GPUs`
          : `${formatNumber(have)} / ${formatNumber(need)} GPUs`,
        unit: 'GPUs',
      };
    }
    case 'pueMax': {
      const need = req.target > 3 ? req.target / 100 : req.target;
      return { id, label, have: ctx.pue, need, ok: ctx.pue <= need + 1e-9, display: `${ctx.pue.toFixed(2)} / ≤ ${need.toFixed(2)} PUE` };
    }
    case 'wueMax': {
      const need = req.target > 20 ? req.target / 100 : req.target;
      return { id, label, have: ctx.wue, need, ok: ctx.wue <= need + 1e-9, display: `${ctx.wue.toFixed(2)} / ≤ ${need.toFixed(2)} L/kWh` };
    }
    case 'reputation': {
      const have = state.reputation;
      const need = req.target;
      return { id, label, have, need, ok: have >= need, display: `${Math.round(have)} / ${need} reputation` };
    }
    case 'objectTier': {
      if (!req.objectId) {
        // Fall back to parsing ids like "hall-a", "noc-l1", etc.
        const parsed = parseRequirementTarget(lowerId);
        if (parsed) return objectTierProgress(state, id, label, parsed.objectId, parsed.tier);
        return { id, label, have: 0, need: req.target, ok: false, display: 'Not met' };
      }
      const targetTier = req.target > 0 ? req.target : getTier(state, req.objectId) + 1;
      return objectTierProgress(state, id, label, req.objectId, targetTier);
    }
    case 'globalCard': {
      const cardId = req.cardId ?? (lowerId.includes('warm') ? 'warmWater45' : lowerId.includes('dlc') ? 'dlc' : lowerId.includes('rdhx') ? 'rdhx' : lowerId.includes('immersion') ? 'immersion' : 'containment');
      const need = req.target > 0 ? req.target : 1;
      const have = state.globalCards[cardId] ? 1 : 0;
      return { id, label, have, need, ok: have >= need, display: have >= need ? 'Done' : 'Not yet' };
    }
    case 'cert': {
      const certId = req.certId ?? inferCertId(lowerId, lowerLabel);
      const need = req.target > 0 ? req.target : 1;
      const have = certId && state.certifications[certId]?.owned ? 1 : 0;
      return { id, label, have, need, ok: have >= need, display: have >= need ? 'Certified' : 'Not certified' };
    }
    case 'activeContractTier': {
      const minRank = req.minRank ?? (req.target >= 2 && req.target <= 6 ? req.target : 0);
      return activeContractProgress(state, id, label, req.target, null, minRank);
    }
    case 'slaMonths': {
      const have = state.stats.monthsAtTargetSla;
      const need = req.target;
      return { id, label, have, need, ok: have >= need, display: `${have} / ${need} months ≥ 99.982%` };
    }
    default: {
      // Unknown kind — try to infer from id.
      const parsed = parseRequirementTarget(lowerId);
      if (parsed) return objectTierProgress(state, id, label, parsed.objectId, parsed.tier);
      if (lowerId.includes('rank') || lowerLabel.includes('rank')) {
        const m = lowerId.match(/(\d+)/);
        const minRank = req.minRank ?? (m ? parseInt(m[1], 10) : 4);
        const have = rankGpus(minRank);
        const need = req.target;
        return { id, label, have, need, ok: have >= need, display: `${formatNumber(have)} / ${formatNumber(need)} rank-${minRank}+ GPUs` };
      }
      return { id, label, have: 0, need: req.target, ok: false, display: 'Not met' };
    }
  }
}

function objectTierProgress(state: GameState, id: string, label: string, objectId: ObjectId, tier: number): StageProgressItem {
  const os = state.objects[objectId];
  const have = os?.built ? os.tier : 0;
  const ok = !!os?.built && os.tier >= tier;
  const display = !os?.built
    ? `Not built yet`
    : tier <= 0
      ? `Built`
      : `Tier ${os.tier} / ${tier}`;
  return { id, label, have, need: tier, ok, display };
}

function activeContractProgress(
  state: GameState,
  id: string,
  label: string,
  targetCount: number,
  specificRank: number | null,
  fallbackRank?: number,
): StageProgressItem {
  const minRank = specificRank ?? fallbackRank ?? (targetCount >= 2 && targetCount <= 6 ? targetCount : 0);
  let have = 0;
  for (const c of state.contracts) {
    if (c.minRank >= minRank) have += 1;
  }
  // Requirements with target 0 are counted as "at least 1".
  const need = targetCount > 0 ? targetCount : 1;
  let ok = have >= need;
  // If a requirement asks for a specific tier/rank via templateId or count 1, still require at least one active.
  if (minRank >= 4 && need === 1 && have === 0) ok = false;
  const display = have >= need ? `${have} active (rank ≥ ${minRank || 1})` : `${have} / ${need} active (rank ≥ ${minRank || 1})`;
  return { id, label, have, need, ok, display };
}

function inferCertId(id: string, label: string): CertId | undefined {
  const s = `${id} ${label}`.toLowerCase();
  if (s.includes('tier iv') || s.includes('tier 4') || s.includes('tier4') || s.includes('tier iv')) return 'tier4';
  if (s.includes('tier iii') || s.includes('tier 3') || s.includes('tier3')) return 'tier3';
  if (s.includes('soc 2') || s.includes('soc2')) return 'soc2';
  if (s.includes('27001')) return 'iso27001';
  if (s.includes('50001')) return 'iso50001';
  if (s.includes('14001')) return 'iso14001';
  return undefined;
}

function parseRequirementTarget(id: string): { objectId: ObjectId; tier: number } | null {
  const map: Array<[string, ObjectId]> = [
    ['hall-a', 'hall-a'],
    ['hall-b', 'hall-b'],
    ['hall-c', 'hall-c'],
    ['hall-d', 'hall-d'],
    ['noc-admin', 'noc-admin'],
    ['noc', 'noc-admin'],
    ['grid', 'utility-feed'],
    ['utility', 'utility-feed'],
    ['substation', 'main-substation'],
    ['mv', 'mv-switchgear'],
    ['ups', 'ups-farm'],
    ['gen', 'generators'],
    ['thermal', 'thermal-plant'],
    ['tower', 'cooling-towers'],
    ['cdu', 'cdu-plant'],
    ['fabric', 'fabric-core'],
    ['meetme', 'meet-me-room'],
    ['meet-me', 'meet-me-room'],
    ['water-main', 'water-main'],
    ['water-storage', 'water-storage'],
    ['water-treatment', 'water-treatment'],
    ['vdc', 'vdc-800'],
    ['fab', 'fab-lab'],
    ['training', 'training-center'],
    ['security', 'security-gate'],
    ['solar', 'solar-field'],
    ['fluid', 'fluid-coolers'],
    ['heat-reuse', 'heat-reuse'],
    ['thermal-store', 'thermal-store'],
    ['loading', 'loading-dock'],
  ];
  for (const [needle, objectId] of map) {
    if (id.includes(needle)) {
      const m = id.match(/(\d+)/);
      return { objectId, tier: m ? parseInt(m[1], 10) : 1 };
    }
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Main derived-state computation                                      */
/* ------------------------------------------------------------------ */

export function computeDerived(state: GameState): DerivedState {
  const arch = getArchitecture(state);
  const gpusByModel = Object.fromEntries(GPU_ORDER.map((m) => [m, 0])) as Record<GpuModelId, number>;
  const modelUnitKW = Object.fromEntries(GPU_ORDER.map((m) => [m, 0])) as Record<GpuModelId, number>;

  let itKW = 0;
  let gpuCount = 0;
  let airHeatKW = 0;
  let dlcHeatKW = 0;

  for (const rack of Object.values(state.racks)) {
    if (!rack.model || rack.units <= 0) continue;
    const spec = GPU_SPECS[rack.model];
    const kw = rack.units * spec.kwPerUnit;
    const gpus = rack.units * spec.gpusPerUnit;
    itKW += kw;
    gpuCount += gpus;
    gpusByModel[rack.model] += gpus;
    modelUnitKW[rack.model] += kw;
    const liquid = spec.cooling === 'dlc' || (spec.cooling === 'dlcOrRdhx' && arch.dlc);
    if (liquid) dlcHeatKW += kw;
    else airHeatKW += kw;
  }

  const modelMult = getModelMult(state);
  const totalGpus = gpuCount;
  const itMW = itKW / 1000;

  /* ---- Contract allocation (nominal, before ops clamp) ---- */
  const available: Record<GpuModelId, number> = { ...gpusByModel };
  const orderedModels = [...GPU_ORDER].sort((a, b) => GPU_SPECS[a].rank - GPU_SPECS[b].rank);
  const activeSorted = [...state.contracts].sort((a, b) => {
    if (b.priceMult !== a.priceMult) return b.priceMult - a.priceMult;
    if (a.modelEligible !== b.modelEligible) return a.modelEligible ? -1 : 1;
    return b.termMonths - a.termMonths;
  });

  let reservedGpus = 0;
  let contractsNominal = 0;
  let totalContractNeed = 0;
  for (const contract of activeSorted) {
    totalContractNeed += contract.gpuCount;
    const contractMult =
      contract.modelEligible && state.models.tier >= Math.max(1, contract.requiredModelTier) ? modelMult : 1;
    let remaining = contract.gpuCount;
    for (const model of orderedModels) {
      if (remaining <= 0) break;
      const spec = GPU_SPECS[model];
      if (spec.rank < contract.minRank) continue;
      const take = Math.min(available[model], remaining);
      if (take <= 0) continue;
      available[model] -= take;
      remaining -= take;
      reservedGpus += take;
      contractsNominal += take * spec.baseRatePerGpuHr * HOURS_PER_MONTH * contract.priceMult * contractMult;
    }
  }
  let freeGpus = 0;
  for (const model of GPU_ORDER) freeGpus += available[model];

  const rep = Math.max(0, Math.min(100, state.reputation));
  const spotFill = Math.max(0.65, Math.min(0.85, 0.65 + 0.002 * rep));
  const spotRateFactor = 0.82 * modelMult * (0.92 + 0.001 * rep);
  let spotBaseRateSum = 0;
  for (const model of GPU_ORDER) {
    spotBaseRateSum += available[model] * GPU_SPECS[model].baseRatePerGpuHr;
  }
  const spotNominal = spotBaseRateSum * spotRateFactor * HOURS_PER_MONTH * spotFill;
  const spotServedGpus = freeGpus * spotFill;

  const servedNominal = reservedGpus + spotServedGpus;
  const utilBeforeOps = totalGpus > 0 ? servedNominal / totalGpus : 0;

  /* ---- First pass: PUE/power/cooling/fabric/staff ---- */
  let avgUtil = utilBeforeOps;

  const computeEverything = () => {
    // Cooling capacities
    const heatFactor = arch.heatwave ? (arch.storeTier >= 2 ? 1 : arch.storeTier >= 1 ? 0.96 : 0.92) : 1;
    const thermalHeatBase = CAPACITIES.thermalHeatKW[Math.max(0, Math.min(4, arch.thermalTier))] ?? 0;
    const thermalCrahBase = CAPACITIES.thermalCrahKW[Math.max(0, Math.min(4, arch.thermalTier))] ?? 0;
    const cduCapKW = (CAPACITIES.cduKW[Math.max(0, Math.min(4, arch.cduTier))] ?? 0) * heatFactor;
    const crahCapKW = thermalCrahBase * heatFactor;
    const fluidKW = CAPACITIES.fluidCoolersKW[Math.max(0, Math.min(3, arch.fluidTier))] ?? 0;
    const heatRejectionCapKW = (thermalHeatBase + fluidKW) * heatFactor;
    const cduNeedKW = 0.88 * dlcHeatKW;
    const airRoomHeatKW = airHeatKW * (arch.rdhx ? 0.15 : 1) + 0.12 * dlcHeatKW;
    const heatRejectionNeedKW = itKW;

    const cduLimit = cduNeedKW > 0 ? Math.min(1, cduCapKW / cduNeedKW) : 1;
    const crahLimit = airRoomHeatKW > 0 ? Math.min(1, crahCapKW / airRoomHeatKW) : 1;
    const heatRejectionLimit = heatRejectionNeedKW > 0 ? Math.min(1, heatRejectionCapKW / heatRejectionNeedKW) : 1;

    let coolingLimit = 1;
    let coolingLimiting: ObjectId | undefined;
    if (cduLimit < coolingLimit) {
      coolingLimit = cduLimit;
      coolingLimiting = 'cdu-plant';
    }
    if (crahLimit < coolingLimit) {
      coolingLimit = crahLimit;
      coolingLimiting = 'thermal-plant';
    }
    if (heatRejectionLimit < coolingLimit) {
      coolingLimit = heatRejectionLimit;
      coolingLimiting = arch.thermalTier >= 4 ? 'fluid-coolers' : 'thermal-plant';
    }
    coolingLimit = Math.max(0, Math.min(1, coolingLimit));

    // PUE
    const pueRes = computePue(arch, state.calendar.month, airHeatKW, dlcHeatKW, avgUtil);
    const pue = pueRes.pue;
    const peakFacilityKW = itKW * pue;

    // Power
    const gridCapKW = (CAPACITIES.gridKVA[Math.max(0, Math.min(4, getTier(state, 'utility-feed')))] ?? 0) * 0.95;
    const subCapKW = (CAPACITIES.subKVA[Math.max(0, Math.min(4, getTier(state, 'main-substation')))] ?? 0) * 0.95;
    const xfmrCapKW = (CAPACITIES.xfmrKVA[Math.max(0, Math.min(3, getTier(state, 'unit-transformers')))] ?? 0) * 0.95;
    const upsCapKW = isBuilt(state, 'ups-farm') ? (CAPACITIES.upsKW[Math.max(0, Math.min(5, getTier(state, 'ups-farm')))] ?? 0) : 0;

    let powerLimit = 1;
    let powerLimiting: ObjectId | undefined;
    const considerPower = (cap: number, objectId: ObjectId, compareTo: number) => {
      const ratio = compareTo > 0 ? Math.min(1, cap / compareTo) : 1;
      if (ratio < powerLimit) {
        powerLimit = ratio;
        powerLimiting = objectId;
      }
    };
    considerPower(gridCapKW, 'utility-feed', peakFacilityKW);
    considerPower(subCapKW, 'main-substation', peakFacilityKW);
    considerPower(xfmrCapKW, 'unit-transformers', peakFacilityKW);
    considerPower(upsCapKW, 'ups-farm', itKW);
    powerLimit = Math.max(0, Math.min(1, powerLimit));

    // Fabric
    let demandPorts = 0;
    for (const model of GPU_ORDER) demandPorts += gpusByModel[model] * GPU_SPECS[model].fabricPortsPerGpu;
    const usablePorts = isBuilt(state, 'fabric-core')
      ? (CAPACITIES.fabricPorts[Math.max(0, Math.min(4, getTier(state, 'fabric-core')))] ?? 0)
      : 0;
    const fabricLimit = demandPorts > 0 ? Math.min(1, usablePorts / Math.max(demandPorts, 1)) : 1;

    // Staff
    const trainingTier = getTier(state, 'training-center');
    const automation = CAPACITIES.nocAutomation[Math.max(0, Math.min(3, getTier(state, 'noc-admin')))] ?? 0;
    const trainingFteFactor = trainingTier >= 3 ? 0.1 : 0;
    const requiredFTE = Math.max(
      2,
      Math.ceil((1 + 5.2 * Math.pow(Math.max(itMW, 0), 0.4)) * (1 - automation) * (1 - trainingFteFactor)),
    );
    const staffCount = state.staff.auto ? requiredFTE : state.staff.count;
    const staffLimit = requiredFTE > 0 ? Math.max(0, Math.min(1, staffCount / requiredFTE)) : 1;

    // Water & WUE
    const treatmentTier = Math.max(0, Math.min(3, getTier(state, 'water-treatment')));
    const w = computeWue(arch, state.calendar.month, itKW, fluidKW, treatmentTier);
    const potableShare = CAPACITIES.treatmentPotableShare[treatmentTier] ?? 1;
    const wue = w.wue;

    const opsFactor = Math.max(0, Math.min(1, powerLimit, coolingLimit, fabricLimit, staffLimit));
    const nextAvgUtil = Math.max(0, Math.min(1, utilBeforeOps * opsFactor));
    const avgITkW = itKW * (0.35 + 0.65 * nextAvgUtil);
    const waterNeedM3Day = (wue * avgITkW * 24) / 1000;

    const waterMainCap = CAPACITIES.waterMainM3Day[Math.max(0, Math.min(3, getTier(state, 'water-main')))] ?? 150;
    const waterStorageReserve = CAPACITIES.waterStorageM3[Math.max(0, Math.min(3, getTier(state, 'water-storage')))] ?? 50;
    let shortageFactor = 1;
    if (arch.drought) {
      shortageFactor = 0.7;
      if (getTier(state, 'retention-pond') >= 1) shortageFactor += (1 - 0.7) * 0.2;
      if (hasCert(state, 'iso14001')) shortageFactor += (1 - shortageFactor) * 0.15;
      if (getTier(state, 'water-main') >= 3) shortageFactor = Math.max(shortageFactor, 0.85);
    }
    const rawWaterCapM3Day = waterMainCap * shortageFactor + waterStorageReserve / 7;
    const rawWaterLimit = waterNeedM3Day > 0.0001 ? Math.min(1, rawWaterCapM3Day / waterNeedM3Day) : 1;
    const waterShortfallM3Day = Math.max(0, waterNeedM3Day - rawWaterCapM3Day);
    const emergencyTrucking = waterShortfallM3Day > 0 && state.funds > 100_000;

    // If emergency trucking is possible, cooling keeps running; the cost is paid in opex.
    const effectiveWaterLimit = rawWaterLimit;
    const waterLimitForOps = emergencyTrucking ? 1 : effectiveWaterLimit;
    const finalOpsFactor = Math.max(
      0,
      Math.min(1, powerLimit, coolingLimit, fabricLimit, staffLimit, waterLimitForOps),
    );
    const finalAvgUtil = Math.max(0, Math.min(1, utilBeforeOps * finalOpsFactor));
    const finalAvgITkW = itKW * (0.35 + 0.65 * finalAvgUtil);

    // Re-evaluate PUE with final average utilization (part-load credit) and recompute limits once.
    const pueFinalRes = computePue(arch, state.calendar.month, airHeatKW, dlcHeatKW, finalAvgUtil);
    const pue2 = pueFinalRes.pue;
    const peakFacility2 = itKW * pue2;
    powerLimit = 1;
    powerLimiting = undefined;
    considerPower(gridCapKW, 'utility-feed', peakFacility2);
    considerPower(subCapKW, 'main-substation', peakFacility2);
    considerPower(xfmrCapKW, 'unit-transformers', peakFacility2);
    considerPower(upsCapKW, 'ups-farm', itKW);
    powerLimit = Math.max(0, Math.min(1, powerLimit));
    const opsFactor2 = Math.max(
      0,
      Math.min(1, powerLimit, coolingLimit, fabricLimit, staffLimit, emergencyTrucking ? 1 : rawWaterLimit),
    );
    const avgUtil2 = Math.max(0, Math.min(1, utilBeforeOps * opsFactor2));
    const avgITkW2 = itKW * (0.35 + 0.65 * avgUtil2);
    const w2 = computeWue(arch, state.calendar.month, itKW, fluidKW, treatmentTier);
    const waterNeed2 = (w2.wue * avgITkW2 * 24) / 1000;

    const contractsRevenue = contractsNominal * opsFactor2;
    const spotRevenue = spotNominal * opsFactor2;

    // Other revenue
    const bessTier = isBuilt(state, 'bess') ? getTier(state, 'bess') : 0;
    const bessRevenue = bessTier >= 2 ? 360_000 : bessTier >= 1 ? 120_000 : 0;
    const heatReuseMWth = arch.heatReuseTier >= 2 ? 10 : arch.heatReuseTier >= 1 ? 1.5 : 0;
    const heatRevenue = heatReuseMWth * HOURS_PER_MONTH * 22;
    const otherRevenue = bessRevenue + heatRevenue;
    const revenue = contractsRevenue + spotRevenue + otherRevenue;

    // Opex — electricity
    const parkingTier = getTier(state, 'parking');
    const solarTier = isBuilt(state, 'solar-field') ? getTier(state, 'solar-field') : 0;
    const solarAndParkingDiscount = (parkingTier >= 1 ? 0.02 : 0) + (solarTier >= 2 ? 0.12 : solarTier >= 1 ? 0.06 : 0);
    const bessDiscount = bessTier >= 2 ? 0.07 : bessTier >= 1 ? 0.04 : 0;
    const electricityDiscount = Math.min(0.3, Math.max(0, solarAndParkingDiscount + bessDiscount));
    const facilityAvgKW = avgITkW2 * pue2;
    const electricity = facilityAvgKW * HOURS_PER_MONTH * ELECTRICITY_PRICE * (1 - electricityDiscount);

    // Staff
    const staffMonthly = staffCount * 10_000 * (trainingTier >= 2 ? 0.9 : 1);

    // Maintenance & insurance/sales
    const fabTier = arch.fabTier;
    const loadingTier = getTier(state, 'loading-dock');
    const dockMaintFactor = loadingTier >= 2 ? 0.95 : 1;
    const computeMaint = 0.006 * state.capexBasis.compute * (fabTier >= 1 ? 0.85 : 1);
    const infraMaint = 0.0015 * state.capexBasis.infra;
    const maintenance = (computeMaint + infraMaint) * dockMaintFactor;
    const otherOpex = 0.02 * revenue;

    // Water cost (30-day month approximation)
    const potableM3 = waterNeed2 * 30 * potableShare;
    const reclaimedM3 = waterNeed2 * 30 * (1 - potableShare);
    const truckingCost = emergencyTrucking ? waterShortfallM3Day * 30 * TRUCKED_WATER_PRICE : 0;
    const water = potableM3 * POTABLE_WATER_PRICE + reclaimedM3 * RECLAIMED_WATER_PRICE + truckingCost;

    const interest = state.loanBalance * 0.015;
    const opex = electricity + staffMonthly + maintenance + otherOpex + water + interest;
    const net = revenue - opex;

    // Fuel / backup
    const generatorsBuilt = isBuilt(state, 'generators');
    const genFirm = generatorsBuilt ? (CAPACITIES.gensFirmKW[Math.max(0, Math.min(4, getTier(state, 'generators')))] ?? 0) : 0;
    const backupCoverage = peakFacility2 > 0 ? Math.max(0, Math.min(1, genFirm / peakFacility2)) : 1;
    const carriedKW = Math.min(peakFacility2, genFirm);
    const usableFuelL = Math.max(0, state.fuelLiters) * 0.9;
    const fuelHours = carriedKW > 0 ? usableFuelL / (carriedKW * DIESEL_BURN_KWH_FACTOR + 0.01) : 0;
    // Note: DIESEL_BURN_L_PER_KWH is 0.25 L/kWh = 0.25 L per kWh, so kW × 0.25 = L/h.

    /* ---- Assemble derived ---- */
    const power: PowerDerived = {
      peakFacilityKW: peakFacility2,
      gridCapKW,
      subCapKW,
      xfmrCapKW,
      upsCapKW,
      limit: powerLimit,
      limiting: powerLimiting,
    };
    const cooling: CoolingDerived = {
      airHeatKW,
      dlcHeatKW,
      cduNeedKW,
      cduCapKW,
      airRoomHeatKW,
      crahCapKW,
      heatRejectionCapKW,
      heatRejectionNeedKW,
      limit: coolingLimit,
      limiting: coolingLimiting,
    };
    const staff: StaffDerived = { requiredFTE, count: staffCount, limit: staffLimit, automation };
    const waterDerived = {
      limit: rawWaterLimit,
      limiting: rawWaterLimit < 1 ? ('water-main' as ObjectId) : undefined,
      capKW: emergencyTrucking ? waterNeed2 : rawWaterCapM3Day,
    };
    const fabricDerived = {
      demandPorts,
      usablePorts,
      limit: fabricLimit,
      limiting: fabricLimit < 1 ? ('fabric-core' as ObjectId) : undefined,
    };

    // Current design heat load rejected to the atmosphere (IT power becomes heat).
    const coolingRejectionUsedKW = itKW;
    const monthly: MonthlyDerived = {
      revenue,
      contractsRevenue,
      spotRevenue,
      otherRevenue,
      electricity,
      staff: staffMonthly,
      maintenance,
      other: otherOpex,
      water,
      interest,
      opex,
      net,
    };

    // Alerts
    const alerts: Alert[] = [];
    const push = (a: Alert) => {
      if (!alerts.some((x) => x.id === a.id)) alerts.push(a);
    };

    if (itKW > 0 && powerLimit < 0.999) {
      const limitingId: ObjectId = (powerLimiting as ObjectId | undefined) ?? 'utility-feed';
      const capFor = limitingId === 'utility-feed'
        ? gridCapKW
        : limitingId === 'main-substation'
          ? subCapKW
          : limitingId === 'unit-transformers'
            ? xfmrCapKW
            : upsCapKW;
      const needed = limitingId === 'ups-farm' ? itKW : peakFacility2;
      push({
        id: `power-${limitingId}`,
        severity: 'danger',
        title: 'Power shortfall',
        message: `${formatKW(needed)} needed vs ${formatKW(capFor)} firm on ${objectLabel(limitingId)}. IT output is clamped to ${formatPercent(powerLimit, 0)}.`,
        objectId: limitingId,
        hint: nextUpgradeHint(state, limitingId),
      });
    }
    if (itKW > 0 && coolingLimit < 0.999) {
      const limitingId = coolingLimiting ?? 'thermal-plant';
      let detail: string;
      if (limitingId === 'cdu-plant') {
        detail = `Liquid heat needs ${formatKW(cduNeedKW)} of CDU capacity, but ${formatKW(cduCapKW)} is firm.`;
      } else if (limitingId === 'fluid-coolers') {
        detail = `Heat rejection needs ${formatKW(heatRejectionNeedKW)}, but thermal plant plus fluid coolers provide ${formatKW(heatRejectionCapKW)}.`;
      } else {
        const whyCrah = crahLimit <= heatRejectionLimit;
        detail = whyCrah
          ? `Air-side room heat is ${formatKW(airRoomHeatKW)} against ${formatKW(crahCapKW)} of CRAH capacity.`
          : `Heat rejection needs ${formatKW(heatRejectionNeedKW)}, but the thermal plant provides ${formatKW(heatRejectionCapKW)}.`;
      }
      push({
        id: `cooling-${limitingId}`,
        severity: 'danger',
        title: 'Cooling shortfall',
        message: `${detail} IT output is clamped to ${formatPercent(coolingLimit, 0)}.`,
        objectId: limitingId,
        hint: nextUpgradeHint(state, limitingId),
      });
    }
    if (itKW > 0 && rawWaterLimit < 0.999) {
      push({
        id: 'water-shortfall',
        severity: emergencyTrucking ? 'warning' : 'danger',
        title: emergencyTrucking ? 'Emergency trucked water in use' : 'Water supply shortfall',
        message: emergencyTrucking
          ? `Water demand is ${formatNumber(waterNeed2)} m³/day vs ${formatNumber(rawWaterCapM3Day)} m³/day supplied. Trucking the ${formatNumber(waterShortfallM3Day)} m³/day shortfall costs about ${formatMoney(waterShortfallM3Day * 30 * TRUCKED_WATER_PRICE)}/month.`
          : `Water demand is ${formatNumber(waterNeed2)} m³/day vs ${formatNumber(rawWaterCapM3Day)} m³/day available. Cooling is clamped to ${formatPercent(rawWaterLimit, 0)}.`,
        objectId: 'water-main',
        hint: nextUpgradeHint(state, 'water-main'),
      });
    }
    if (arch.drought && rawWaterLimit >= 0.999) {
      push({
        id: 'drought-active',
        severity: 'info',
        title: 'Drought restriction active',
        message: 'The utility cut raw-water supply. Storage and reclaimed water are carrying the site.',
        objectId: 'water-main',
      });
    }
    if (arch.heatwave) {
      push({
        id: 'heatwave-active',
        severity: 'info',
        title: 'Summer heatwave',
        message:
          arch.storeTier >= 2
            ? 'Thermal storage is covering the heatwave; cooling capacity is not derated.'
            : 'Cooling capacity is derated. Thermal storage or dry fluid coolers reduce the impact.',
        objectId: 'thermal-plant',
      });
    }
    if (demandPorts > usablePorts && itKW > 0) {
      push({
        id: 'fabric-fabric-core',
        severity: 'danger',
        title: 'Network fabric shortfall',
        message: `${formatNumber(demandPorts)} fabric ports needed vs ${formatNumber(usablePorts)} usable. GPU goodput is clamped to ${formatPercent(fabricLimit, 0)}.`,
        objectId: 'fabric-core',
        hint: nextUpgradeHint(state, 'fabric-core'),
      });
    }
    if (staffLimit < 0.999) {
      push({
        id: 'staff-shortfall',
        severity: 'warning',
        title: 'Understaffed',
        message: `${staffCount} staff on site vs ${requiredFTE} FTE needed. Operations are clamped to ${formatPercent(staffLimit, 0)}.`,
        objectId: 'noc-admin',
        hint: 'Turn on Auto-staff or hire more people in Operations.',
      });
    }
    if (genFirm > 0 && fuelHours < 12) {
      push({
        id: 'fuel-low',
        severity: 'warning',
        title: 'Low generator fuel',
        message: `Only ${fuelHours.toFixed(1)} hours of fuel at the current backup load. The fuel farm refills below 35%.`,
        objectId: 'fuel-farm',
        hint: nextUpgradeHint(state, 'fuel-farm'),
      });
    }
    if (monthly.net < 0 && state.stats.monthsNegativeNet >= 2) {
      push({
        id: 'negative-net',
        severity: 'warning',
        title: 'Negative monthly cash flow',
        message: `Monthly net is ${formatMoney(monthly.net, { sign: true })}. Sign contracts, fill empty racks, or trim staff costs.`,
      });
    }
    if (state.funds < 0) {
      push({
        id: 'funds-negative',
        severity: 'danger',
        title: 'Bridge loan in use',
        message: 'Cash is negative. The bridge loan is covering the shortfall up to its credit limit.',
      });
    }

    return {
      itKW,
      peakFacilityKW: peakFacility2,
      gpuCount,
      gpusByModel,
      computeCapex: state.capexBasis.compute,
      infraCapex: state.capexBasis.infra,
      avgUtil: avgUtil2,
      opsFactor: opsFactor2,
      pue: pue2,
      wue: w2.wue,
      potableShare,
      reclaimedShare: 1 - potableShare,
      waterNeedM3Day: waterNeed2,
      waterCapM3Day: rawWaterCapM3Day,
      power,
      cooling,
      water: waterDerived,
      fabric: fabricDerived,
      staff,
      fuelHours,
      backupCoverage,
      modelMult,
      coolingOverhead: pueFinalRes.coolingOverhead,
      electricalOverhead: pueFinalRes.electricalOverhead,
      heatReuseMWth,
      monthly,
      stageProgress: [] as StageProgressItem[],
      alerts,
      contractCoverage: totalContractNeed > 0 ? (reservedGpus / totalContractNeed) * opsFactor2 : 1,
      freeGpus,
      reservedGpus,
      coolingRejectionUsedKW,
      solarPercent: solarAndParkingDiscount,
    } satisfies DerivedState;
  };

  // Iterate twice for stable part-load / power / water coupling.
  let result = computeEverything();
  avgUtil = result.avgUtil;
  result = computeEverything();

  // Stage progress for the current stage
  result.stageProgress = computeStageProgress(state, result);

  return result;
}

// 0.25 L/kWh × 1 kW = 0.25 L/h (written as a named constant for clarity in formulas)
const DIESEL_BURN_KWH_FACTOR = DIESEL_BURN_L_PER_KWH;

function objectLabel(id: ObjectId): string {
  const names: Partial<Record<ObjectId, string>> = {
    'utility-feed': 'Grid Interconnect',
    'main-substation': 'Main Substation',
    'unit-transformers': 'Unit Transformers',
    'ups-farm': 'UPS & Battery Farm',
    'thermal-plant': 'Thermal Plant',
    'cooling-towers': 'Cooling Towers',
    'cdu-plant': 'CDU Plant',
    'fluid-coolers': 'Fluid Coolers',
    'fabric-core': 'Fabric Core',
    'water-main': 'Water Connection',
    'water-storage': 'Water Storage',
    'noc-admin': 'NOC & Admin',
    'fuel-farm': 'Fuel Farm',
  };
  return names[id] ?? id;
}

export function computeStageProgress(state: GameState, derived: DerivedState): StageProgressItem[] {
  const stageIndex = Math.max(0, Math.min(6, state.stage));
  const def = STAGES.find((s) => s.index === stageIndex) ?? STAGES[stageIndex];
  if (!def) return [];
  const ctx: StageEvalContext = {
    itKW: derived.itKW,
    gpuCount: derived.gpuCount,
    pue: derived.pue,
    wue: derived.wue,
    gpusByModel: derived.gpusByModel,
  };
  const progress = def.requirements.map((req) => evaluateStageRequirement(state, req, ctx));
  // If the current stage definition has no requirements (should not happen), treat as complete.
  return progress;
}

export function isStageComplete(state: GameState, derived: DerivedState): boolean {
  const progress = computeStageProgress(state, derived);
  return progress.length > 0 && progress.every((p) => p.ok);
}

/** Count of active contracts, optionally filtered by minimum rank. */
export function countActiveContracts(state: GameState, minRank = 0): number {
  return state.contracts.filter((c) => c.minRank >= minRank).length;
}

/** Whether an active contract is model-eligible and can be counted as public AI service. */
export function hasPublicContractActive(state: GameState): boolean {
  return state.contracts.some((c) => c.modelEligible);
}

export function contractTemplateFor(state: GameState, contract: ContractState) {
  // Local shape-only access; templates are looked up by the engine when needed.
  return { id: contract.templateId, minRank: contract.minRank, gpus: contract.gpuCount, state: state.stage };
}
