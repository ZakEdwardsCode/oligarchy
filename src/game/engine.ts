import { CONTRACT_TEMPLATES, OBJECTS, OBJECT_BY_ID, STAGES } from './catalog';
import {
  formatKW,
  formatMoney,
  formatMonthLabel,
  formatNumber,
  formatPercent,
} from './format';
import { GPU_ORDER, GPU_SPECS, MODEL_TIERS, getModelTierDef } from './gpus';
import {
  CAPACITIES,
  FUEL_REFILL_THRESHOLD,
  HALL_IDS,
  MONTH_SECONDS,
  activeContractRequiredGpus,
  computeDerived,
  getTier,
  hasCert,
  isBuilt,
  nextUpgradeFor,
  nextUpgradeHint,
  rackGpus,
  rackKW,
} from './formulas';
import {
  buildOfferFromTemplate,
  checkTemplateRequirements,
  contractAdvanceFor,
  createInitialState,
  deterministicUnit,
  emptyLedgerMonth,
  freeGpusForOffers,
  generateOffers,
} from './initialState';
import { chance, rand, randInt } from './rng';
import type {
  ActionResult,
  Alert,
  BuildJob,
  CertId,
  ContractState,
  ContractTemplateDef,
  DerivedState,
  GameState,
  GlobalCardId,
  GpuModelId,
  HallId,
  ObjectId,
  ObjectUpgradeTree,
  RackActionType,
  RackQueueItem,
  RackState,
  SimEvent,
  StageProgressItem,
  UpgradeTierDef,
} from './types';
import { CERT_BY_ID, CERT_DEFS, GLOBAL_CARD_BY_ID, GLOBAL_CARDS, UPGRADE_TREES } from './upgrades';

export { createInitialState } from './initialState';
export { computeDerived } from './formulas';

/* ------------------------------------------------------------------ */
/* Small utilities                                                     */
/* ------------------------------------------------------------------ */

let eventCounter = 0;

function makeEvent(
  type: SimEvent['type'],
  title: string,
  extra: Partial<Omit<SimEvent, 'id' | 'type' | 'title'>> = {},
): SimEvent {
  eventCounter += 1;
  return {
    id: `ev-${type}-${eventCounter}`,
    type,
    title,
    ...extra,
  };
}

function clampRep(state: GameState, delta: number): void {
  state.reputation = Math.max(0, Math.min(100, state.reputation + delta));
}

function unlock(state: GameState, id: string): void {
  if (!state.fieldGuide.unlocked.includes(id)) state.fieldGuide.unlocked.push(id);
}

function addLog(
  state: GameState,
  severity: 'info' | 'warning' | 'danger' | 'success',
  title: string,
  detail: string,
): void {
  state.eventLog.unshift({
    id: `log-${state.stats.monthsElapsed}-${state.eventLog.length}-${Date.now() % 100000}`,
    monthLabel: formatMonthLabel(state.calendar.year, state.calendar.month),
    severity,
    title,
    detail,
  });
  if (state.eventLog.length > 40) state.eventLog.length = 40;
}

function monthLabelNow(state: GameState): string {
  return formatMonthLabel(state.calendar.year, state.calendar.month);
}

function recalcComputeCapex(state: GameState): void {
  let total = 0;
  for (const rack of Object.values(state.racks)) total += rack.capexBasis || 0;
  state.capexBasis.compute = total;
}

function nextMonth(state: GameState): { year: number; month: number } {
  const month = state.calendar.month + 1;
  return month >= 12 ? { year: state.calendar.year + 1, month: 0 } : { year: state.calendar.year, month };
}

function maxTierOf(objectId: ObjectId): number {
  return UPGRADE_TREES[objectId]?.maxTier ?? 0;
}

function tierDef(objectId: ObjectId, tier: number): UpgradeTierDef | undefined {
  return UPGRADE_TREES[objectId]?.tiers.find((t) => t.tier === tier);
}

/* ------------------------------------------------------------------ */
/* Prerequisite checks                                                 */
/* ------------------------------------------------------------------ */

function checkTierPrerequisites(state: GameState, objectId: ObjectId, tier: number): string[] {
  const reasons: string[] = [];
  const need = (object: ObjectId, minTier: number, label: string) => {
    const os = state.objects[object];
    const have = os?.built ? os.tier : 0;
    if (!os?.built || have < minTier) reasons.push(`Needs ${label}`);
  };
  const needCard = (card: GlobalCardId, label: string) => {
    if (!state.globalCards[card]) reasons.push(`Needs ${label}`);
  };

  switch (objectId) {
    case 'utility-feed':
      if (tier === 2) need('mv-switchgear', 2, 'MV Switchgear L2');
      if (tier === 3) need('mv-switchgear', 3, 'MV Switchgear L3');
      if (tier === 4) need('mv-switchgear', 4, 'MV Switchgear L4');
      break;
    case 'main-substation':
      if (tier === 1) need('mv-switchgear', 1, 'MV Switchgear L1');
      if (tier === 2) {
        need('mv-switchgear', 2, 'MV Switchgear L2');
      }
      if (tier === 3) {
        need('utility-feed', 3, 'Grid Interconnect L3');
        need('mv-switchgear', 3, 'MV Switchgear L3');
      }
      if (tier === 4) need('mv-switchgear', 4, 'MV Switchgear L4');
      break;
    case 'mv-switchgear':
      if (tier === 2) need('utility-feed', 1, 'Grid Interconnect L1');
      break;
    case 'unit-transformers':
      if (tier === 1) need('main-substation', 1, 'Main Substation L1');
      if (tier === 2) need('main-substation', 2, 'Main Substation L2');
      if (tier === 3) need('main-substation', 3, 'Main Substation L3');
      break;
    case 'epms':
      if (tier === 2) need('noc-admin', 1, 'NOC & Admin L1');
      break;
    case 'generators':
      if (tier === 1) {
        need('fuel-farm', 1, 'Fuel Farm L1');
        need('mv-switchgear', 1, 'MV Switchgear L1');
      }
      if (tier === 2) need('fuel-farm', 2, 'Fuel Farm L2');
      if (tier === 3 || tier === 4) need('fuel-farm', 3, 'Fuel Farm L3');
      break;
    case 'bess':
      if (tier === 1) {
        need('epms', 2, 'EPMS L2');
        need('mv-switchgear', 3, 'MV Switchgear L3');
      }
      break;
    case 'thermal-plant':
      if (tier === 2) {
        need('cooling-towers', 1, 'Cooling Towers L1');
        need('water-main', 1, 'Water Main L1');
      }
      if (tier === 3) {
        need('cooling-towers', 2, 'Cooling Towers L2');
        need('utility-feed', 2, 'Grid Interconnect L2');
      }
      if (tier === 4) {
        need('cooling-towers', 3, 'Cooling Towers L3');
        need('main-substation', 3, 'Main Substation L3');
      }
      break;
    case 'cooling-towers':
      if (tier === 1) need('thermal-plant', 1, 'Thermal Plant L1');
      if (tier === 2) need('thermal-plant', 2, 'Thermal Plant L2');
      if (tier === 3) need('thermal-plant', 3, 'Thermal Plant L3');
      break;
    case 'fluid-coolers':
      if (tier === 1) {
        needCard('warmWater45', 'Warm-Water 45°C DLC');
        need('cdu-plant', 1, 'CDU Plant L1');
      }
      if (tier === 3) need('thermal-plant', 3, 'Thermal Plant L3');
      break;
    case 'cdu-plant':
      if (tier === 1) {
        need('thermal-plant', 2, 'Thermal Plant L2');
        need('cooling-towers', 1, 'Cooling Towers L1');
      }
      break;
    case 'thermal-store':
      if (tier === 1) {
        need('thermal-plant', 3, 'Thermal Plant L3');
        need('cooling-towers', 2, 'Cooling Towers L2');
      }
      break;
    case 'heat-reuse':
      if (tier === 1) {
        needCard('warmWater45', 'Warm-Water 45°C DLC');
        need('thermal-plant', 3, 'Thermal Plant L3');
      }
      break;
    case 'water-main':
      if (tier === 2) {
        need('water-treatment', 2, 'Water Treatment L2');
        need('water-storage', 2, 'Water Storage L2');
      }
      if (tier === 3) need('water-treatment', 3, 'Water Treatment L3');
      break;
    case 'water-treatment':
      if (tier === 2) need('water-main', 1, 'Water Main L1');
      if (tier === 3) need('water-main', 2, 'Water Main L2');
      break;
    case 'immersion-lab':
      if (tier === 1) {
        need('fab-lab', 2, 'Fab Lab L2');
        needCard('warmWater45', 'Warm-Water 45°C DLC');
      }
      break;
    case 'hall-b':
      if (tier === 1) {
        needCard('dlc', 'Direct-to-Chip Liquid Cooling');
        need('cdu-plant', 1, 'CDU Plant L1');
      }
      break;
    case 'hall-c':
      if (tier === 1) {
        needCard('dlc', 'Direct-to-Chip Liquid Cooling');
        need('thermal-plant', 3, 'Thermal Plant L3');
        need('fabric-core', 2, 'Fabric Core L2');
      }
      break;
    case 'hall-d':
      if (tier === 1) {
        need('vdc-800', 1, '800 VDC Station');
        needCard('dlc', 'Direct-to-Chip Liquid Cooling');
        need('thermal-plant', 4, 'Thermal Plant L4');
        need('fabric-core', 3, 'Fabric Core L3');
      }
      break;
    case 'fab-lab':
      if (tier === 2) needCard('dlc', 'Direct-to-Chip Liquid Cooling');
      if (tier === 3) need('training-center', 2, 'Training Center L2');
      break;
    case 'solar-field':
      if (tier === 1) need('parking', 1, 'Parking Solar Canopy L1');
      break;
    case 'training-center':
      if (tier === 2) need('fab-lab', 1, 'Fab Lab L1');
      if (tier === 3) need('noc-admin', 2, 'NOC & Admin L2');
      break;
    case 'noc-admin':
      if (tier === 2) need('epms', 1, 'EPMS L1');
      break;
    case 'loading-dock':
      if (tier === 2) need('noc-admin', 1, 'NOC & Admin L1');
      break;
    case 'plaza':
      if (tier === 2) need('retention-pond', 1, 'Retention Pond L1');
      break;
    default:
      break;
  }
  return reasons;
}

function checkGlobalCardPrerequisites(state: GameState, cardId: GlobalCardId): string[] {
  const reasons: string[] = [];
  const need = (object: ObjectId, minTier: number, label: string) => {
    const os = state.objects[object];
    if (!os?.built || os.tier < minTier) reasons.push(`Needs ${label}`);
  };
  switch (cardId) {
    case 'rdhx':
      need('thermal-plant', 2, 'Thermal Plant L2');
      if (!state.globalCards.containment) reasons.push('Needs Aisle Containment');
      break;
    case 'dlc':
      need('thermal-plant', 2, 'Thermal Plant L2');
      need('cooling-towers', 1, 'Cooling Towers L1');
      need('cdu-plant', 1, 'CDU Plant L1');
      if (!state.globalCards.containment) reasons.push('Needs Aisle Containment');
      break;
    case 'warmWater45':
      if (!state.globalCards.dlc) reasons.push('Needs Direct-to-Chip Liquid Cooling');
      need('cdu-plant', 2, 'CDU Plant L2');
      break;
    case 'immersion':
      need('fab-lab', 2, 'Fab Lab L2');
      if (!state.globalCards.warmWater45) reasons.push('Needs Warm-Water 45°C DLC');
      break;
    default:
      break;
  }
  return reasons;
}

function checkCertPrerequisites(state: GameState, certId: CertId): string[] {
  const def = CERT_BY_ID[certId];
  if (!def) return ['Unknown certification'];
  const need = (object: ObjectId, minTier: number, label: string) => {
    const os = state.objects[object];
    if (!os?.built || os.tier < minTier) return label;
    return null;
  };
  const labels: string[] = [];
  switch (certId) {
    case 'tier3': {
      if (!state.globalCards.containment) labels.push('Aisle Containment');
      for (const [id, min, label] of [
        ['utility-feed', 1, 'Grid Interconnect L1'],
        ['ups-farm', 2, 'UPS Farm L2'],
        ['generators', 1, 'Generator Bank L1'],
        ['cooling-towers', 1, 'Cooling Towers L1'],
        ['noc-admin', 1, 'NOC & Admin L1'],
      ] as Array<[ObjectId, number, string]>) {
        const miss = need(id, min, label);
        if (miss) labels.push(miss);
      }
      break;
    }
    case 'soc2':
      for (const [id, min, label] of [
        ['security-gate', 2, 'Security Gate L2'],
        ['noc-admin', 1, 'NOC & Admin L1'],
      ] as Array<[ObjectId, number, string]>) {
        const miss = need(id, min, label);
        if (miss) labels.push(miss);
      }
      break;
    case 'tier4':
      for (const [id, min, label] of [
        ['utility-feed', 3, 'Grid Interconnect L3'],
        ['ups-farm', 4, 'UPS Farm L4'],
        ['generators', 3, 'Generator Bank L3'],
        ['thermal-plant', 3, 'Thermal Plant L3'],
        ['cooling-towers', 2, 'Cooling Towers L2'],
        ['meet-me-room', 2, 'Meet-Me Room L2'],
        ['noc-admin', 2, 'NOC & Admin L2'],
        ['mv-switchgear', 3, 'MV Switchgear L3'],
      ] as Array<[ObjectId, number, string]>) {
        const miss = need(id, min, label);
        if (miss) labels.push(miss);
      }
      break;
    case 'iso27001':
      for (const [id, min, label] of [
        ['security-gate', 2, 'Security Gate L2'],
        ['meet-me-room', 1, 'Meet-Me Room L1'],
        ['training-center', 2, 'Training Center L2'],
      ] as Array<[ObjectId, number, string]>) {
        const miss = need(id, min, label);
        if (miss) labels.push(miss);
      }
      break;
    case 'iso50001':
      for (const [id, min, label] of [
        ['epms', 1, 'EPMS L1'],
        ['training-center', 1, 'Training Center L1'],
      ] as Array<[ObjectId, number, string]>) {
        const miss = need(id, min, label);
        if (miss) labels.push(miss);
      }
      break;
    case 'iso14001':
      for (const [id, min, label] of [
        ['water-treatment', 1, 'Water Treatment L1'],
        ['water-storage', 1, 'Water Storage L1'],
        ['retention-pond', 1, 'Retention Pond L1'],
      ] as Array<[ObjectId, number, string]>) {
        const miss = need(id, min, label);
        if (miss) labels.push(miss);
      }
      break;
  }
  return labels.map((l) => `Needs ${l}`);
}

/* ------------------------------------------------------------------ */
/* Object upgrades                                                     */
/* ------------------------------------------------------------------ */

export function canStartObjectUpgrade(
  state: GameState,
  objectId: ObjectId,
): { ok: boolean; reasons: string[]; tier?: UpgradeTierDef } {
  const os = state.objects[objectId];
  const def = OBJECT_BY_ID[objectId];
  if (!os || !def) return { ok: false, reasons: ['Unknown object'] };
  const tree: ObjectUpgradeTree | undefined = UPGRADE_TREES[objectId];
  const next = tree?.tiers.find((tier) => tier.tier === os.tier + 1);
  if (!next) return { ok: false, reasons: ['Fully upgraded'] };

  const reasons: string[] = [];
  if (os.build) {
    reasons.push(`${os.build.name} is already under construction`);
    return { ok: false, reasons, tier: next };
  }
  const stageNeeded = next.requiresStage ?? 0;
  if (state.stage < stageNeeded) reasons.push(`Reach Stage ${stageNeeded + 1}`);
  // Catalog stage also gates first-time builds for optional objects.
  if (!os.built && state.stage < (def.stage ?? 0)) {
    reasons.push(`Unlocks at Stage ${(def.stage ?? 0) + 1}`);
  }
  reasons.push(...checkTierPrerequisites(state, objectId, next.tier));
  if (state.funds < next.cost) reasons.push(`Need ${formatMoney(next.cost - state.funds)} more`);
  return { ok: reasons.length === 0, reasons: Array.from(new Set(reasons)), tier: next };
}

const REP_BONUSES: Partial<Record<ObjectId, Record<number, number>>> = {
  'heat-reuse': { 1: 4, 2: 8 },
  'immersion-lab': { 1: 5 },
  'meet-me-room': { 3: 5 },
  'noc-admin': { 3: 5 },
  'training-center': { 2: 5, 3: 8 },
  'security-gate': { 2: 3, 3: 5 },
  'fab-lab': { 3: 8 },
  'solar-field': { 1: 5, 2: 8 },
  plaza: { 1: 5, 2: 8 },
  'retention-pond': { 1: 5 },
};

export function startObjectUpgrade(state: GameState, objectId: ObjectId): ActionResult {
  const check = canStartObjectUpgrade(state, objectId);
  if (!check.ok || !check.tier) {
    return { ok: false, error: check.reasons.join(' · ') || 'Cannot upgrade now' };
  }
  const def = OBJECT_BY_ID[objectId];
  const tier = check.tier;
  state.funds -= tier.cost;
  let duration = tier.durationSec;
  let note = '';
  // Utility interconnection studies can add time, reduced or removed by EPMS.
  if (objectId === 'utility-feed' && tier.tier >= 3) {
    const epms = getTier(state, 'epms');
    if (epms < 2 && chance(state, 0.25)) {
      const extra = epms >= 1 ? 10 : 20;
      duration += extra;
      note = ` Utility study requested additional data (+${extra}s).`;
    }
  }
  state.objects[objectId].build = {
    kind: 'object',
    targetTier: tier.tier,
    remainingSec: duration,
    totalSec: duration,
    name: tier.name,
  };
  state.stats.totalUpgrades += 1;
  addLog(state, 'info', `${def.name}: construction started`, `${tier.name} · ${tier.durationSec}s${note}`);
  return {
    ok: true,
    events: [
      makeEvent('toast', `${def.shortName} upgrade started`, {
        severity: 'info',
        message: `${tier.name} · ready in ${Math.round(duration)}s.${note}`,
        objectId,
      }),
    ],
  };
}

/* ------------------------------------------------------------------ */
/* Global cooling cards                                                */
/* ------------------------------------------------------------------ */

export function startGlobalCard(state: GameState, cardId: GlobalCardId): ActionResult {
  const def = GLOBAL_CARD_BY_ID[cardId];
  if (!def) return { ok: false, error: 'Unknown cooling upgrade' };
  if (state.globalCards[cardId]) return { ok: false, error: `${def.shortName} is already installed` };
  if (state.globalBuilds[cardId]) return { ok: false, error: `${def.name} is already under construction` };
  if (cardId === 'immersion' && state.objects['immersion-lab']?.built && state.objects['immersion-lab'].tier >= 1) {
    return { ok: false, error: 'Immersion R&D is already installed' };
  }
  const reasons: string[] = [];
  if (state.stage < def.requiresStage) reasons.push(`Reach Stage ${def.requiresStage + 1}`);
  reasons.push(...checkGlobalCardPrerequisites(state, cardId));
  if (state.funds < def.cost) reasons.push(`Need ${formatMoney(def.cost - state.funds)} more`);
  if (reasons.length > 0) return { ok: false, error: Array.from(new Set(reasons)).join(' · ') };

  state.funds -= def.cost;
  state.globalBuilds[cardId] = {
    kind: 'global',
    targetTier: 1,
    remainingSec: def.durationSec,
    totalSec: def.durationSec,
    name: def.name,
  };
  state.stats.totalUpgrades += 1;
  addLog(state, 'info', `${def.shortName}: retrofit started`, `${def.name} · ${def.durationSec}s`);
  return {
    ok: true,
    events: [
      makeEvent('toast', `${def.shortName} retrofit started`, {
        severity: 'info',
        message: `${def.name} · ready in ${def.durationSec}s.`,
      }),
    ],
  };
}

/* ------------------------------------------------------------------ */
/* Certifications                                                      */
/* ------------------------------------------------------------------ */

export function startCertification(state: GameState, certId: CertId): ActionResult {
  const def = CERT_BY_ID[certId];
  if (!def) return { ok: false, error: 'Unknown certification' };
  const current = state.certifications[certId];
  if (current?.owned) return { ok: false, error: `${def.shortName} is already certified` };
  if (current?.job) return { ok: false, error: `${def.name} audit is already in progress` };
  const reasons: string[] = [];
  if (state.stage < def.requiresStage) reasons.push(`Reach Stage ${def.requiresStage + 1}`);
  reasons.push(...checkCertPrerequisites(state, certId));
  if (state.funds < def.cost) reasons.push(`Need ${formatMoney(def.cost - state.funds)} more`);
  if (reasons.length > 0) return { ok: false, error: Array.from(new Set(reasons)).join(' · ') };

  state.funds -= def.cost;
  state.certifications[certId] = {
    owned: false,
    job: {
      kind: 'cert',
      targetTier: 1,
      remainingSec: def.durationSec,
      totalSec: def.durationSec,
      name: def.name,
    },
  };
  state.stats.totalUpgrades += 1;
  addLog(state, 'info', `${def.shortName}: audit started`, `${def.name} · ${def.durationSec}s`);
  return {
    ok: true,
    events: [
      makeEvent('toast', `${def.shortName} audit started`, {
        severity: 'info',
        message: `${def.name} · ready in ${def.durationSec}s.`,
      }),
    ],
  };
}

/* ------------------------------------------------------------------ */
/* AI model training                                                   */
/* ------------------------------------------------------------------ */

function gpUsOfRank(state: GameState, minRank: number): number {
  let n = 0;
  for (const rack of Object.values(state.racks)) {
    if (!rack.model || rack.units <= 0) continue;
    const spec = GPU_SPECS[rack.model];
    if (spec.rank >= minRank) n += rack.units * spec.gpusPerUnit;
  }
  return n;
}

function totalGpuCount(state: GameState): number {
  let n = 0;
  for (const rack of Object.values(state.racks)) {
    if (!rack.model || rack.units <= 0) continue;
    n += rack.units * GPU_SPECS[rack.model].gpusPerUnit;
  }
  return n;
}

function modelTrainingReasons(state: GameState, def: (typeof MODEL_TIERS)[number]): string[] {
  const reasons: string[] = [];
  if (state.stage < def.requiresStage) reasons.push(`Reach Stage ${def.requiresStage + 1}`);
  const total = totalGpuCount(state);
  if (total < def.requiresGpus) reasons.push(`Need ${def.requiresGpus - total} more GPUs`);
  if (def.minRank && def.minRank > 1) {
    const rankCount = gpUsOfRank(state, def.minRank);
    if (rankCount < def.requiresGpus) {
      reasons.push(`Need ${def.requiresGpus - rankCount} more rank-${def.minRank}+ GPUs`);
    }
  }
  const noc = getTier(state, 'noc-admin');
  const training = getTier(state, 'training-center');
  const fab = getTier(state, 'fab-lab');
  const fabric = getTier(state, 'fabric-core');
  const meetMe = getTier(state, 'meet-me-room');
  switch (def.tier) {
    case 2:
      if (noc < 1) reasons.push('Need NOC L1');
      break;
    case 3:
      if (fabric < 2) reasons.push('Need Fabric Core L2');
      if (fab < 1) reasons.push('Need Fab Lab L1');
      break;
    case 4:
      if (noc < 2) reasons.push('Need NOC L2');
      if (training < 2) reasons.push('Need Training Center L2');
      break;
    case 5:
      if (!state.globalCards.warmWater45) reasons.push('Need Warm-Water 45°C DLC');
      if (training < 2) reasons.push('Need Training Center L2');
      break;
    case 6:
      if (fab < 3) reasons.push('Need Fab Lab L3');
      if (!hasCert(state, 'tier4')) reasons.push('Need Uptime Tier IV');
      if (!hasCert(state, 'iso27001')) reasons.push('Need ISO 27001');
      if (meetMe < 2) reasons.push('Need Meet-Me Room L2');
      break;
    default:
      break;
  }
  return reasons;
}

export function startModelTraining(state: GameState): ActionResult {
  if (state.models.training) return { ok: false, error: 'A model is already training' };
  const nextTier = state.models.tier + 1;
  const def = MODEL_TIERS.find((m) => m.tier === nextTier);
  if (!def) return { ok: false, error: 'You already have the most advanced model' };
  const reasons = modelTrainingReasons(state, def);
  const discount = getTier(state, 'fab-lab') >= 3 ? 0.75 : 1;
  const cost = Math.round(def.cost * discount);
  const duration = Math.round(def.durationSec * (getTier(state, 'training-center') >= 2 ? 0.8 : 1) * 10) / 10;
  if (state.funds < cost) reasons.push(`Need ${formatMoney(cost - state.funds)} more`);
  if (reasons.length > 0) return { ok: false, error: Array.from(new Set(reasons)).join(' · ') };

  state.funds -= cost;
  state.models.training = { targetTier: nextTier, remainingSec: duration, totalSec: duration, cost };
  state.stats.totalUpgrades += 1;
  addLog(state, 'info', `Model training started: ${def.name}`, `${formatMoney(cost)} · ${duration}s`);
  return {
    ok: true,
    events: [
      makeEvent('toast', 'Model training started', {
        severity: 'info',
        message: `${def.name} · ready in ${duration}s.`,
      }),
    ],
  };
}

/* ------------------------------------------------------------------ */
/* GPU unlock & rack actions                                           */
/* ------------------------------------------------------------------ */

export function isModelUnlocked(state: GameState, model: GpuModelId): { unlocked: boolean; reasons: string[] } {
  const spec = GPU_SPECS[model];
  if (!spec) return { unlocked: false, reasons: ['Unknown GPU model'] };
  const reasons: string[] = [];
  const stage = state.stage;
  const dlc = state.globalCards.dlc;
  const rdhx = state.globalCards.rdhx;
  const warm = state.globalCards.warmWater45;
  const cduTier = isBuilt(state, 'cdu-plant') ? getTier(state, 'cdu-plant') : 0;
  const vdc = isBuilt(state, 'vdc-800') && getTier(state, 'vdc-800') >= 1;
  const fabTier = getTier(state, 'fab-lab');

  switch (model) {
    case 'H100':
      break;
    case 'H200':
      if (stage < 1) reasons.push('Unlocks at Stage 1');
      break;
    case 'MI300X':
      if (stage < 1) reasons.push('Unlocks at Stage 1');
      if (fabTier < 1) reasons.push('Needs Fab Lab L1 (GPU burn-in)');
      break;
    case 'B200':
      if (stage < 1) reasons.push('Unlocks at Stage 1');
      if (!dlc && !rdhx) reasons.push('Needs Direct-to-Chip Liquid Cooling or Rear-Door Heat Exchangers');
      break;
    case 'GB200':
      if (stage < 2) reasons.push('Unlocks at Stage 2');
      if (!dlc) reasons.push('Needs Direct-to-Chip Liquid Cooling');
      if (cduTier < 1) reasons.push('Needs CDU Plant L1');
      break;
    case 'GB300':
      if (stage < 2) reasons.push('Unlocks at Stage 2');
      if (!dlc) reasons.push('Needs Direct-to-Chip Liquid Cooling');
      if (cduTier < 1) reasons.push('Needs CDU Plant L1');
      break;
    case 'VR':
      if (stage < 3) reasons.push('Unlocks at Stage 3');
      if (!vdc) reasons.push('Needs 800 VDC Station');
      if (!warm) reasons.push('Needs Warm-Water 45°C DLC');
      if (!dlc) reasons.push('Needs Direct-to-Chip Liquid Cooling');
      if (cduTier < 2) reasons.push('Needs CDU Plant L2');
      break;
    default:
      break;
  }
  return { unlocked: reasons.length === 0, reasons: Array.from(new Set(reasons)) };
}

function dockFactor(state: GameState): number {
  return isBuilt(state, 'loading-dock') && getTier(state, 'loading-dock') >= 1 ? 0.6 : 1;
}

function hallBuilt(state: GameState, hallId: HallId): boolean {
  return isBuilt(state, hallId);
}

function hallLabel(hallId: HallId): string {
  return OBJECT_BY_ID[hallId]?.name ?? hallId;
}

function projectionWarnings(
  state: GameState,
  addKW: number,
  addGpus: number,
  model: GpuModelId | null,
  removeKW = 0,
  removeGpus = 0,
  oldModel: GpuModelId | null = null,
): string[] {
  const warnings: string[] = [];
  const d = computeDerived(state);
  const newIt = Math.max(0, d.itKW - removeKW + addKW);
  const newPeak = newIt * d.pue;
  if (newPeak > Math.min(d.power.gridCapKW, d.power.subCapKW, d.power.xfmrCapKW) + 0.5) {
    warnings.push('Will exceed firm power capacity — site output will throttle until the power train is upgraded.');
  }
  if (newIt > d.power.upsCapKW + 0.5 && addKW > 0) {
    warnings.push('Will exceed UPS firm capacity — add UPS modules to avoid throttling.');
  }
  if (model) {
    const spec = GPU_SPECS[model];
    const oldPorts = oldModel && removeGpus > 0 ? removeGpus * GPU_SPECS[oldModel].fabricPortsPerGpu : 0;
    const newPorts = Math.max(0, d.fabric.demandPorts - oldPorts) + addGpus * spec.fabricPortsPerGpu;
    if (addGpus > 0 && newPorts > d.fabric.usablePorts + 0.5) {
      warnings.push(`Will need ${formatNumber(newPorts)} fabric ports vs ${formatNumber(d.fabric.usablePorts)} usable.`);
    }
  }
  const oldDlcHeat = oldModel && removeKW > 0 && GPU_SPECS[oldModel].cooling === 'dlc' ? removeKW : 0;
  const newDlcKW = Math.max(0, d.cooling.dlcHeatKW - oldDlcHeat) + (model && GPU_SPECS[model].cooling === 'dlc' ? addKW : 0);
  if (model && GPU_SPECS[model].cooling === 'dlc' && 0.88 * newDlcKW > d.cooling.cduCapKW + 0.5) {
    warnings.push('Liquid heat will exceed CDU capacity — the site will throttle until the CDU plant is upgraded.');
  }
  if (d.cooling.limit < 0.999) {
    warnings.push('Cooling is already short — adding heat will increase throttling.');
  }
  return Array.from(new Set(warnings)).slice(0, 3);
}

export interface RackQuote {
  action: 'addNode' | 'retrofit' | 'installRackScale';
  targetModel: GpuModelId;
  cost: number;
  tradeIn: number;
  durationSec: number;
  label: string;
  gpusBefore: number;
  gpusAfter: number;
  kwBefore: number;
  kwAfter: number;
  warnings: string[];
  ok: boolean;
  error?: string;
}

function failQuote(base: Omit<RackQuote, 'ok' | 'error'>, error: string): RackQuote {
  return { ...base, ok: false, error };
}

function baseQuoteFor(existing: RackState | undefined, targetModel: GpuModelId, action: RackQuote['action']): Omit<RackQuote, 'ok' | 'error'> {
  const target = GPU_SPECS[targetModel];
  const before = existing ? rackGpus(existing) : 0;
  const kwBefore = existing ? rackKW(existing) : 0;
  let after = before;
  let kwAfter = kwBefore;
  if (action === 'addNode') {
    after = before + target.gpusPerUnit;
    kwAfter = kwBefore + target.kwPerUnit;
  } else if (action === 'retrofit') {
    after = before;
    kwAfter = existing ? existing.units * target.kwPerUnit : 0;
  } else {
    after = target.gpusPerUnit;
    kwAfter = target.kwPerUnit;
  }
  return {
    action,
    targetModel,
    cost: 0,
    tradeIn: 0,
    durationSec: 0,
    label: target.displayName,
    gpusBefore: before,
    gpusAfter: after,
    kwBefore,
    kwAfter,
    warnings: [],
  };
}

export function quoteAddNode(state: GameState, rackId: string, model: GpuModelId): RackQuote {
  const rack = state.racks[rackId];
  const target = GPU_SPECS[model];
  const base = baseQuoteFor(rack, model, 'addNode');
  if (!rack) return failQuote(base, 'Rack slot not found');
  if (!target || target.kind !== 'node') return failQuote(base, 'Use a rack-scale install for GB200, GB300 or Vera Rubin');
  if (!hallBuilt(state, rack.hallId)) return failQuote(base, `Build ${hallLabel(rack.hallId)} first`);
  const pendingRetrofit = rack.queue.find((q) => q.action === 'retrofit' || q.action === 'installRackScale');
  if (pendingRetrofit) return failQuote(base, 'Wait for the queued rack change to finish first');
  if (rack.model && GPU_SPECS[rack.model].kind === 'rackscale') {
    return failQuote(base, 'This slot holds a rack-scale system. Replace it with a rack-scale install instead.');
  }
  if (rack.model && rack.model !== model) {
    return failQuote(base, `This rack is ${GPU_SPECS[rack.model].shortName}. Retrofit all units to ${target.shortName} first — one model per rack.`);
  }
  const pendingAdds = rack.queue.filter((q) => q.action === 'addNode').length;
  if (rack.units + pendingAdds >= 4) return failQuote(base, 'Rack is full (4 × 8-GPU nodes)');
  const unlock = isModelUnlocked(state, model);
  if (!unlock.unlocked) return failQuote(base, unlock.reasons.join(' · '));
  const needsFrame = !rack.model && rack.units === 0 && pendingAdds === 0;
  const cost = target.nodePrice + (needsFrame ? target.framePrice : 0);
  const duration = Math.round(2 * dockFactor(state) * 10) / 10;
  const warnings = projectionWarnings(state, target.kwPerUnit, target.gpusPerUnit, model);
  const quote: RackQuote = {
    ...base,
    cost,
    durationSec: duration,
    label: `Add ${target.shortName} node (+8 GPUs${needsFrame ? ' + frame' : ''})`,
    warnings,
    ok: true,
  };
  if (state.funds < cost) {
    quote.ok = false;
    quote.error = `Need ${formatMoney(cost - state.funds)} more`;
  }
  return quote;
}

export function quoteRetrofit(state: GameState, rackId: string, targetModel: GpuModelId): RackQuote {
  const rack = state.racks[rackId];
  const target = GPU_SPECS[targetModel];
  const base = baseQuoteFor(rack, targetModel, 'retrofit');
  if (!rack) return failQuote(base, 'Rack slot not found');
  if (!target || target.kind !== 'node') return failQuote(base, 'Only node racks can be retrofitted. Use a rack-scale install for NVL72 systems.');
  if (!rack.model || rack.units <= 0) return failQuote(base, 'Add a node to this slot before retrofitting');
  const old = GPU_SPECS[rack.model];
  if (old.kind !== 'node') return failQuote(base, 'Rack-scale systems are replaced with a rack-scale upgrade, not a node retrofit');
  if (rack.queue.length > 0) return failQuote(base, 'Wait for queued rack actions to finish before retrofitting');
  if (rack.model === targetModel) return failQuote(base, `Already ${target.shortName}`);
  const unlock = isModelUnlocked(state, targetModel);
  if (!unlock.unlocked) return failQuote(base, unlock.reasons.join(' · '));
  const tradeIn = 0.25 * rack.units * old.nodePrice;
  const cost = Math.max(0, rack.units * target.nodePrice - tradeIn);
  const duration = Math.round(4 * dockFactor(state) * 10) / 10;
  const warnings = projectionWarnings(
    state,
    target.kwPerUnit * rack.units,
    target.gpusPerUnit * rack.units,
    targetModel,
    old.kwPerUnit * rack.units,
    old.gpusPerUnit * rack.units,
    rack.model,
  );
  const quote: RackQuote = {
    ...base,
    cost,
    tradeIn,
    durationSec: duration,
    label: `Retrofit ${rack.units} × ${old.shortName} → ${target.shortName}`,
    warnings,
    ok: true,
  };
  if (state.funds < cost) {
    quote.ok = false;
    quote.error = `Need ${formatMoney(cost - state.funds)} more`;
  }
  return quote;
}

export function quoteRackScale(state: GameState, rackId: string, targetModel: GpuModelId): RackQuote {
  const rack = state.racks[rackId];
  const target = GPU_SPECS[targetModel];
  const base = baseQuoteFor(rack, targetModel, 'installRackScale');
  if (!rack) return failQuote(base, 'Rack slot not found');
  if (!target || target.kind !== 'rackscale') return failQuote(base, 'Choose GB200 NVL72, GB300 NVL72 or Vera Rubin NVL72');
  if (!hallBuilt(state, rack.hallId)) return failQuote(base, `Build ${hallLabel(rack.hallId)} first`);
  if (rack.queue.length > 0) return failQuote(base, 'Wait for queued rack actions to finish');
  if (rack.model === targetModel && GPU_SPECS[targetModel].kind === 'rackscale') return failQuote(base, `Already ${target.shortName}`);
  const unlock = isModelUnlocked(state, targetModel);
  if (!unlock.unlocked) return failQuote(base, unlock.reasons.join(' · '));
  const price = target.rackPrice ?? 0;
  const tradeIn = rack.model && rack.units > 0 ? 0.25 * rack.capexBasis : 0;
  const cost = Math.max(0, price - tradeIn);
  const duration = Math.round(8 * dockFactor(state) * 10) / 10;
  const oldRack = rack.model ? GPU_SPECS[rack.model] : null;
  const gpusBefore = rackGpus(rack);
  const kwBefore = rackKW(rack);
  const warnings = projectionWarnings(state, target.kwPerUnit, target.gpusPerUnit, targetModel, kwBefore, gpusBefore, rack.model);
  const quote: RackQuote = {
    ...base,
    cost,
    tradeIn,
    durationSec: duration,
    label: oldRack
      ? `Replace ${oldRack.shortName}${oldRack.kind === 'node' && rack.units > 0 ? ` ×${rack.units}` : ''} → ${target.shortName} (72 GPUs)`
      : `Install ${target.shortName} rack (72 GPUs)`,
    warnings,
    ok: true,
  };
  if (state.funds < cost) {
    quote.ok = false;
    quote.error = `Need ${formatMoney(cost - state.funds)} more`;
  }
  return quote;
}

export function startRackAction(
  state: GameState,
  rackId: string,
  action: RackActionType,
  targetModel?: GpuModelId,
): ActionResult {
  const rack = state.racks[rackId];
  if (!rack) return { ok: false, error: 'Rack slot not found' };

  if (action === 'decommission') {
    if (!rack.model || rack.units <= 0) return { ok: false, error: 'This slot is already empty' };
    if (rack.queue.length > 0) return { ok: false, error: 'Wait for queued rack actions to finish' };
    const d = computeDerived(state);
    const gpusHere = rackGpus(rack);
    if (state.contracts.length > 0 && d.freeGpus < gpusHere) {
      return { ok: false, error: 'These GPUs are reserved by an active contract. Wait for the contract to finish before decommissioning.' };
    }
    const residual = 0.25 * rack.capexBasis;
    state.funds += residual;
    const label = rack.model ? GPU_SPECS[rack.model].shortName : 'rack';
    rack.model = null;
    rack.units = 0;
    rack.capexBasis = 0;
    recalcComputeCapex(state);
    addLog(state, 'info', 'Rack decommissioned', `${rackId} · ${label} sold for ${formatMoney(residual)} residual`);
    return {
      ok: true,
      events: [
        makeEvent('toast', 'Rack decommissioned', {
          severity: 'info',
          message: `${label} removed. ${formatMoney(residual)} residual credited. Capacity and power demand fall.`,
        }),
      ],
    };
  }

  if (!targetModel) return { ok: false, error: 'Choose a GPU model' };
  let quote: RackQuote;
  if (action === 'addNode') quote = quoteAddNode(state, rackId, targetModel);
  else if (action === 'retrofit') quote = quoteRetrofit(state, rackId, targetModel);
  else quote = quoteRackScale(state, rackId, targetModel);
  if (!quote.ok) return { ok: false, error: quote.error ?? 'Action not available' };

  state.funds -= quote.cost;
  rack.queue.push({
    action,
    targetModel,
    remainingSec: quote.durationSec,
    totalSec: quote.durationSec,
    costPaid: quote.cost,
    label: quote.label,
  });
  return {
    ok: true,
    events: [
      makeEvent('toast', `${GPU_SPECS[targetModel].shortName} install queued`, {
        severity: 'info',
        message: `${quote.label} · ${formatMoney(quote.cost)} · ${quote.durationSec}s`,
      }),
    ],
  };
}

/* ------------------------------------------------------------------ */
/* Bulk fill                                                           */
/* ------------------------------------------------------------------ */

export interface BulkFillQuote {
  racks: string[];
  cost: number;
  blocked: string[];
  newGpus: number;
  newItKW: number;
  warnings: string[];
  isRackScale: boolean;
  perRackCost: number;
  durationSec: number;
}

export function quoteBulkFill(state: GameState, hallId: HallId, model: GpuModelId): BulkFillQuote {
  const spec = GPU_SPECS[model];
  const empty = Object.values(state.racks)
    .filter((r) => r.hallId === hallId && !r.model && r.units === 0 && r.queue.length === 0)
    .sort((a, b) => a.slotIndex - b.slotIndex);
  const isRackScale = spec?.kind === 'rackscale';
  const result: BulkFillQuote = {
    racks: [],
    cost: 0,
    blocked: [],
    newGpus: 0,
    newItKW: 0,
    warnings: [],
    isRackScale,
    perRackCost: 0,
    durationSec: 0,
  };
  if (!spec) return result;
  if (!hallBuilt(state, hallId)) {
    result.blocked.push(`${hallLabel(hallId)} is not built yet`);
    return result;
  }
  if (empty.length === 0) {
    result.blocked.push('No empty rack slots in this hall');
    return result;
  }
  const unlock = isModelUnlocked(state, model);
  const perRackCost = isRackScale ? (spec.rackPrice ?? 0) : spec.nodePrice + spec.framePrice;
  result.perRackCost = perRackCost;
  result.durationSec = Math.round((isRackScale ? 8 : 2) * dockFactor(state) * 10) / 10;

  for (const rack of empty) {
    const quote = isRackScale ? quoteRackScale(state, rack.id, model) : quoteAddNode(state, rack.id, model);
    // quote helpers check funds against the full current balance; for bulk quotes we only want structural feasibility.
    const structuralError = !unlock.unlocked
      ? unlock.reasons.join(' · ')
      : quote.error && quote.error.startsWith('Need $')
        ? undefined
        : quote.error;
    if (!unlock.unlocked) {
      if (!result.blocked.includes(unlock.reasons.join(' · '))) result.blocked.push(unlock.reasons.join(' · '));
      continue;
    }
    if (structuralError) {
      if (!result.blocked.includes(structuralError)) result.blocked.push(structuralError);
      continue;
    }
    result.racks.push(rack.id);
    result.cost += quote.cost;
    result.newGpus += quote.gpusAfter - quote.gpusBefore;
    result.newItKW += quote.kwAfter - quote.kwBefore;
    for (const w of quote.warnings) if (!result.warnings.includes(w)) result.warnings.push(w);
  }
  result.warnings = result.warnings.slice(0, 3);
  return result;
}

export function startBulkFill(state: GameState, hallId: HallId, model: GpuModelId): ActionResult {
  const quote = quoteBulkFill(state, hallId, model);
  const spec = GPU_SPECS[model];
  if (!spec) return { ok: false, error: 'Unknown GPU model' };
  if (!hallBuilt(state, hallId)) return { ok: false, error: `${hallLabel(hallId)} is not built yet` };
  if (!isModelUnlocked(state, model).unlocked) {
    return { ok: false, error: isModelUnlocked(state, model).reasons.join(' · ') };
  }
  if (quote.racks.length === 0) {
    return { ok: false, error: quote.blocked[0] ?? `No empty slots can take ${spec.shortName}` };
  }
  if (state.funds < quote.cost) {
    return { ok: false, error: `Need ${formatMoney(quote.cost - state.funds)} more for ${quote.racks.length} × ${spec.shortName}` };
  }
  state.funds -= quote.cost;
  const action: RackActionType = quote.isRackScale ? 'installRackScale' : 'addNode';
  for (const rackId of quote.racks) {
    const rack = state.racks[rackId];
    const costEach = quote.isRackScale ? (spec.rackPrice ?? 0) : spec.nodePrice + spec.framePrice;
    rack.queue.push({
      action,
      targetModel: model,
      remainingSec: quote.durationSec,
      totalSec: quote.durationSec,
      costPaid: costEach,
      label: quote.isRackScale
        ? `Install ${spec.shortName} rack (72 GPUs)`
        : `Add ${spec.shortName} node (+8 GPUs + frame)`,
    });
  }
  addLog(
    state,
    'info',
    `${hallLabel(hallId)}: bulk install queued`,
    `${quote.racks.length} × ${spec.displayName} · ${formatMoney(quote.cost)} · +${formatNumber(quote.newGpus)} GPUs`,
  );
  return {
    ok: true,
    events: [
      makeEvent('toast', `${quote.racks.length} × ${spec.shortName} queued`, {
        severity: 'info',
        message: `+${formatNumber(quote.newGpus)} GPUs · ${formatKW(quote.newItKW)} · ${formatMoney(quote.cost)}`,
      }),
    ],
  };
}

/* ------------------------------------------------------------------ */
/* Contracts                                                           */
/* ------------------------------------------------------------------ */

function freeGpuCountsByModel(state: GameState): Record<GpuModelId, number> {
  const remaining = Object.fromEntries(GPU_ORDER.map((m) => [m, 0])) as Record<GpuModelId, number>;
  for (const rack of Object.values(state.racks)) {
    if (!rack.model || rack.units <= 0) continue;
    remaining[rack.model] += rack.units * GPU_SPECS[rack.model].gpusPerUnit;
  }
  const ordered = [...GPU_ORDER].sort((a, b) => GPU_SPECS[a].rank - GPU_SPECS[b].rank);
  const sorted = [...state.contracts].sort((a, b) => {
    if (b.priceMult !== a.priceMult) return b.priceMult - a.priceMult;
    if (a.modelEligible !== b.modelEligible) return a.modelEligible ? -1 : 1;
    return b.termMonths - a.termMonths;
  });
  for (const contract of sorted) {
    let need = contract.gpuCount;
    for (const model of ordered) {
      if (need <= 0) break;
      if (GPU_SPECS[model].rank < contract.minRank) continue;
      const take = Math.min(remaining[model], need);
      remaining[model] -= take;
      need -= take;
    }
  }
  return remaining;
}

function freeEligibleGpus(state: GameState, minRank: number): number {
  const free = freeGpuCountsByModel(state);
  let n = 0;
  for (const model of GPU_ORDER) {
    if (GPU_SPECS[model].rank >= minRank) n += free[model];
  }
  return n;
}

function templateForOffer(offer: ContractState): ContractTemplateDef | undefined {
  return CONTRACT_TEMPLATES.find((t) => t.id === offer.templateId);
}

export function canSignContract(state: GameState, offer: ContractState): { ok: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (offer.status !== 'offer') reasons.push('This offer is no longer open');
  const template = templateForOffer(offer);
  if (template) {
    const req = checkTemplateRequirements(state, template);
    if (!req.ok) reasons.push(...req.reasons);
  }
  if (offer.requiredModelTier > 0 && state.models.tier < offer.requiredModelTier) {
    reasons.push(`Needs Model M${offer.requiredModelTier}`);
  }
  if (state.stage < (template?.minStage ?? 0)) reasons.push(`Reach Stage ${(template?.minStage ?? 0) + 1}`);
  const freeEligible = freeEligibleGpus(state, offer.minRank);
  if (freeEligible < offer.gpuCount) {
    reasons.push(`Needs ${offer.gpuCount} free rank-${offer.minRank}+ GPUs (${freeEligible} free) — free ${offer.gpuCount - freeEligible} more`);
  }
  return { ok: reasons.length === 0, reasons: Array.from(new Set(reasons)) };
}

export function refreshOffers(state: GameState): void {
  const rnd = () => rand(state);
  state.offers = generateOffers(state, { random: rnd });
}

export function signContract(state: GameState, offerId: string): ActionResult {
  const index = state.offers.findIndex((o) => o.id === offerId);
  if (index < 0) return { ok: false, error: 'This offer is no longer available' };
  const offer = state.offers[index];
  const check = canSignContract(state, offer);
  if (!check.ok) return { ok: false, error: check.reasons.join(' · ') };

  state.offers.splice(index, 1);
  const signed: ContractState = {
    ...offer,
    status: 'active',
    monthsElapsed: 0,
    breachMonths: 0,
    signedAtMonth: monthLabelNow(state),
    lockedReasons: [],
  };
  const advance = contractAdvanceFor(signed);
  state.contracts.push(signed);
  state.funds += advance;
  state.stats.contractsSigned += 1;
  const firstStarter = !state.flags.starterSigned;
  state.flags.starterSigned = true;
  unlock(state, 'concept:sla');
  unlock(state, 'concept:contract');
  addLog(
    state,
    'success',
    `Contract signed: ${signed.customer}`,
    `${signed.title} · ${signed.gpuCount} GPUs · ${signed.termMonths} months · advance ${formatMoney(advance)}`,
  );
  // Keep three fresh offers visible after the starter is signed and whenever a slot empties.
  if (firstStarter) refreshOffers(state);
  else if (state.offers.length < 3) refreshOffers(state);
  return {
    ok: true,
    events: [
      makeEvent('toast', `Signed: ${signed.customer}`, {
        severity: 'success',
        message: `${signed.gpuCount} GPUs reserved for ${signed.termMonths} months · advance ${formatMoney(advance)} received.`,
      }),
    ],
  };
}

function monthlyValueOfContract(state: GameState, contract: ContractState): number {
  const spec = GPU_ORDER.map((m) => GPU_SPECS[m]).find((g) => g.rank >= contract.minRank) ?? GPU_SPECS.H100;
  const mult =
    contract.modelEligible && state.models.tier >= Math.max(1, contract.requiredModelTier)
      ? getModelTierDef(state.models.tier)?.multiplier ?? 1
      : 1;
  return contract.gpuCount * spec.baseRatePerGpuHr * 730 * contract.priceMult * mult;
}

export function cancelContract(state: GameState, contractId: string): ActionResult {
  const index = state.contracts.findIndex((c) => c.id === contractId);
  if (index < 0) return { ok: false, error: 'Active contract not found' };
  const contract = state.contracts[index];
  const remainingMonths = Math.max(1, contract.termMonths - contract.monthsElapsed);
  const penalty = 0.05 * remainingMonths * monthlyValueOfContract(state, contract);
  state.funds -= penalty;
  state.contracts.splice(index, 1);
  state.completedContracts.unshift({ ...contract, status: 'cancelled' });
  if (state.completedContracts.length > 20) state.completedContracts.length = 20;
  clampRep(state, -5);
  addLog(
    state,
    'warning',
    `Contract cancelled: ${contract.customer}`,
    `${contract.title} · early-termination penalty ${formatMoney(penalty)} · reputation −5`,
  );
  return {
    ok: true,
    events: [
      makeEvent('toast', `Cancelled: ${contract.customer}`, {
        severity: 'warning',
        message: `Penalty ${formatMoney(penalty)} · reputation −5 · GPUs released for new work.`,
      }),
    ],
  };
}

export function setStaffing(state: GameState, auto: boolean, count?: number): void {
  state.staff.auto = auto;
  if (typeof count === 'number' && Number.isFinite(count)) {
    state.staff.count = Math.max(0, Math.floor(count));
  }
  if (auto) {
    state.staff.count = computeDerived(state).staff.requiredFTE;
  }
}

/* ------------------------------------------------------------------ */
/* Simulation step: timers, rack installs, revenue & opex             */
/* ------------------------------------------------------------------ */

interface InstallGroup {
  action: RackActionType;
  model: GpuModelId;
  count: number;
  gpusDelta: number;
  kwDelta: number;
}

function applyRackCompletion(state: GameState, rack: RackState, item: RackQueueItem, groups: Map<string, InstallGroup>): void {
  if (!item.targetModel) return;
  const spec = GPU_SPECS[item.targetModel];
  if (!spec) return;
  const gpusBefore = rackGpus(rack);
  const kwBefore = rackKW(rack);
  let gpusDelta = 0;
  let kwDelta = 0;

  if (item.action === 'addNode') {
    if (rack.model === null) {
      rack.model = item.targetModel;
      rack.units = 1;
      rack.capexBasis += spec.nodePrice + spec.framePrice;
    } else {
      rack.units = Math.min(4, rack.units + 1);
      rack.capexBasis += spec.nodePrice;
    }
    gpusDelta = rackGpus(rack) - gpusBefore;
    kwDelta = rackKW(rack) - kwBefore;
  } else if (item.action === 'retrofit') {
    if (rack.model && rack.units > 0) {
      rack.model = item.targetModel;
      rack.capexBasis = rack.units * spec.nodePrice + spec.framePrice;
    }
    gpusDelta = 0;
    kwDelta = rackKW(rack) - kwBefore;
  } else if (item.action === 'installRackScale') {
    rack.model = item.targetModel;
    rack.units = 1;
    rack.capexBasis = spec.rackPrice ?? 0;
    gpusDelta = rackGpus(rack) - gpusBefore;
    kwDelta = rackKW(rack) - kwBefore;
  }

  state.stats.totalGpusInstalled += Math.max(0, gpusDelta);
  if (gpusDelta > 0) unlock(state, `gpu:${item.targetModel}`);

  const key = `${item.action}:${item.targetModel}`;
  const existing = groups.get(key);
  if (existing) {
    existing.count += 1;
    existing.gpusDelta += gpusDelta;
    existing.kwDelta += kwDelta;
  } else {
    groups.set(key, { action: item.action, model: item.targetModel, count: 1, gpusDelta, kwDelta });
  }
}

function advanceTimers(state: GameState, simDt: number, events: SimEvent[]): void {
  /* ---- Object builds ---- */
  for (const id of Object.keys(state.objects) as ObjectId[]) {
    const os = state.objects[id];
    const job = os.build;
    if (!job) continue;
    job.remainingSec -= simDt;
    if (job.remainingSec > 0) continue;
    const nextTier = job.targetTier;
    const def = OBJECT_BY_ID[id];
    const td = tierDef(id, nextTier);
    delete os.build;
    os.tier = nextTier;
    os.built = true;
    if (td?.cost) state.capexBasis.infra += td.cost;
    const bonus = REP_BONUSES[id]?.[nextTier] ?? 0;
    if (bonus) clampRep(state, bonus);
    unlock(state, `object:${id}`);
    if (id === 'immersion-lab') {
      state.globalCards.immersion = true;
      unlock(state, 'card:immersion');
    }
    addLog(
      state,
      'success',
      `${def?.name ?? id}: online`,
      `${job.name}${td?.capacity ? ` · ${td.capacity}` : ''}`,
    );
    events.push(
      makeEvent('upgrade-complete', `${def?.name ?? id} online`, {
        severity: 'success',
        objectId: id,
        message: `${job.name}${td?.capacity ? ` · ${td.capacity}` : ''}${bonus ? ` · +${bonus} reputation` : ''}.`,
      }),
    );
  }

  /* ---- Global cooling cards ---- */
  for (const id of Object.keys(state.globalBuilds) as GlobalCardId[]) {
    const job = state.globalBuilds[id];
    if (!job) continue;
    job.remainingSec -= simDt;
    if (job.remainingSec > 0) continue;
    const def = GLOBAL_CARD_BY_ID[id];
    delete state.globalBuilds[id];
    if (!def) continue;
    state.globalCards[id] = true;
    state.capexBasis.infra += def.cost;
    unlock(state, `card:${id}`);
    unlock(state, `concept:${id}`);
    if (id === 'containment') unlock(state, 'concept:containment');
    if (id === 'immersion') {
      clampRep(state, 5);
      const lab = state.objects['immersion-lab'];
      if (lab && !lab.built) {
        lab.built = true;
        lab.tier = 1;
        delete lab.build;
        unlock(state, 'object:immersion-lab');
      }
    }
    addLog(state, 'success', `${def.shortName} online`, def.summary);
    events.push(
      makeEvent('upgrade-complete', `${def.shortName} online`, {
        severity: 'success',
        message: `${def.summary} ${def.tradeoff}`,
      }),
    );
  }

  /* ---- Certifications ---- */
  for (const id of Object.keys(state.certifications) as CertId[]) {
    const cert = state.certifications[id];
    const job = cert?.job;
    if (!cert || !job) continue;
    job.remainingSec -= simDt;
    if (job.remainingSec > 0) continue;
    const def = CERT_BY_ID[id];
    cert.owned = true;
    delete cert.job;
    if (!def) continue;
    state.capexBasis.infra += def.cost;
    clampRep(state, def.repReward);
    unlock(state, `cert:${id}`);
    unlock(state, `concept:${id}`);
    addLog(state, 'success', `${def.name} certified`, def.effect);
    events.push(
      makeEvent('upgrade-complete', `${def.shortName} certified`, {
        severity: 'success',
        message: `${def.effect} Reputation +${def.repReward}.`,
      }),
    );
  }

  /* ---- AI model training ---- */
  const training = state.models.training;
  if (training) {
    training.remainingSec -= simDt;
    if (training.remainingSec <= 0) {
      const tier = training.targetTier;
      const def = MODEL_TIERS.find((m) => m.tier === tier);
      state.models.tier = tier;
      delete state.models.training;
      unlock(state, `model:M${tier}`);
      if (def) {
        addLog(state, 'success', `Model online: ${def.name}`, `Revenue multiplier ×${def.multiplier.toFixed(2)} on eligible AI services.`);
        events.push(
          makeEvent('upgrade-complete', `Model ready: ${def.name}`, {
            severity: 'success',
            message: `Eligible AI-service revenue now gets ×${def.multiplier.toFixed(2)}. ${def.fieldNote}`,
          }),
        );
      }
    }
  }

  /* ---- Rack queues ---- */
  const groups = new Map<string, InstallGroup>();
  for (const rack of Object.values(state.racks)) {
    if (rack.queue.length === 0) continue;
    let remaining = simDt;
    let guard = 0;
    while (remaining > 0 && rack.queue.length > 0 && guard < 20) {
      guard += 1;
      const item = rack.queue[0];
      if (item.remainingSec > remaining) {
        item.remainingSec -= remaining;
        remaining = 0;
        break;
      }
      remaining -= Math.max(0, item.remainingSec);
      item.remainingSec = 0;
      rack.queue.shift();
      applyRackCompletion(state, rack, item, groups);
    }
  }
  if (groups.size > 0) {
    recalcComputeCapex(state);
    for (const g of groups.values()) {
      const spec = GPU_SPECS[g.model];
      if (!spec) continue;
      let title: string;
      let message: string;
      if (g.action === 'installRackScale') {
        title = `${g.count} × ${spec.shortName} rack${g.count > 1 ? 's' : ''} online`;
        message = `${g.gpusDelta >= 0 ? '+' : '−'}${formatNumber(Math.abs(g.gpusDelta))} GPUs net · ${g.kwDelta >= 0 ? '+' : '−'}${formatKW(Math.abs(g.kwDelta))} IT load. Liquid cooling and fabric ports are now live.`;
      } else if (g.action === 'retrofit') {
        title = `${g.count} rack${g.count > 1 ? 's' : ''} retrofitted to ${spec.shortName}`;
        message = `Same GPU count, now running ${spec.displayName} (${formatKW(Math.abs(g.kwDelta))} ${g.kwDelta >= 0 ? 'more' : 'less'} IT load).`;
      } else {
        title = `${g.count} × ${spec.shortName} node${g.count > 1 ? 's' : ''} online`;
        message = `+${formatNumber(Math.max(0, g.gpusDelta))} GPUs · +${formatKW(Math.max(0, g.kwDelta))} IT load. Power, heat, water and fabric demand rose together.`;
      }
      events.push(makeEvent('upgrade-complete', title, { severity: 'success', message }));
      addLog(state, 'success', title, message);
    }
  }
}

/** Keep cash non-negative with the automatic bridge loan, up to its credit limit. */
function coverShortfall(state: GameState, monthlyOpex: number, events: SimEvent[]): void {
  if (state.funds >= 0) return;
  const safeOpex = Math.max(1, monthlyOpex);
  const limit = Math.max(2_000_000, 4 * safeOpex);
  const available = Math.max(0, limit - state.loanBalance);
  if (available > 0) {
    const borrow = Math.min(-state.funds, available);
    state.loanBalance += borrow;
    state.funds += borrow;
  }
  if (state.funds < -1e-6) {
    if (!state.paused) {
      state.paused = true;
      addLog(
        state,
        'danger',
        'Bridge loan limit reached',
        'The simulation paused because cash is negative and the bridge-loan limit is exhausted.',
      );
      events.push(
        makeEvent('toast', 'Bridge loan limit reached', {
          severity: 'danger',
          message: 'The simulation paused. Decommission a free rack, reschedule upgrades, sign a contract or cut staff, then resume.',
        }),
      );
    }
  }
}

function accrueForDm(state: GameState, d: DerivedState, dm: number, events: SimEvent[]): void {
  const m = d.monthly;
  const revContracts = m.contractsRevenue * dm;
  const revSpot = m.spotRevenue * dm;
  const revOther = m.otherRevenue * dm;
  const opElectricity = m.electricity * dm;
  const opStaff = m.staff * dm;
  const opMaintenance = m.maintenance * dm;
  const opOther = m.other * dm;
  const opWater = m.water * dm;
  const opInterest = m.interest * dm;

  const rev = revContracts + revSpot + revOther;
  const opex = opElectricity + opStaff + opMaintenance + opOther + opWater + opInterest;
  const net = rev - opex;

  state.ledger.month.revenue.contracts += revContracts;
  state.ledger.month.revenue.spot += revSpot;
  state.ledger.month.revenue.other += revOther;
  state.ledger.month.opex.electricity += opElectricity;
  state.ledger.month.opex.staff += opStaff;
  state.ledger.month.opex.maintenance += opMaintenance;
  state.ledger.month.opex.other += opOther;
  state.ledger.month.opex.water += opWater;
  state.ledger.month.opex.interest += opInterest;
  state.ledger.month.net += net;
  state.funds += net;

  coverShortfall(state, m.opex, events);

  // Automatic repayment only when cash is comfortably above a month of opex.
  if (state.loanBalance > 1 && m.opex > 0 && state.funds > 2 * m.opex) {
    const repay = Math.min(state.loanBalance, state.funds - m.opex);
    if (repay > 0) {
      state.loanBalance -= repay;
      state.funds -= repay;
    }
  }
}

/** Advance the whole simulation by dtRealSec seconds of real time. Mutates state. */
export function stepSim(state: GameState, dtRealSec: number): SimEvent[] {
  const events: SimEvent[] = [];
  if (!Number.isFinite(dtRealSec) || dtRealSec <= 0) return events;
  if (state.paused || state.speed === 0) return events;

  const fastFactor = state.settings.fastTest ? 8 : 1;
  const simDt = dtRealSec * state.speed * fastFactor;
  if (simDt <= 0) return events;

  advanceTimers(state, simDt, events);

  // Auto-staff keeps headcount in step with the site requirement.
  let d = computeDerived(state);
  if (state.staff.auto && state.staff.count !== d.staff.requiredFTE) {
    state.staff.count = d.staff.requiredFTE;
  }

  let dmLeft = simDt / MONTH_SECONDS;
  let guard = 0;
  while (dmLeft > 1e-12 && guard < 24) {
    guard += 1;
    const room = 1 - state.monthFraction;
    const take = Math.min(dmLeft, room);
    d = computeDerived(state);
    if (state.staff.auto) state.staff.count = d.staff.requiredFTE;
    accrueForDm(state, d, take, events);
    state.monthFraction += take;
    dmLeft -= take;
    if (state.monthFraction >= 1 - 1e-9) {
      state.monthFraction = 0;
      d = computeDerived(state);
      processMonthRollover(state, d, events);
      d = computeDerived(state);
      if (state.staff.auto) state.staff.count = d.staff.requiredFTE;
    }
    if (state.paused) break;
  }

  d = computeDerived(state);
  if (state.staff.auto) state.staff.count = d.staff.requiredFTE;
  state.alerts = d.alerts;

  // Stage checks run every step so completed builds trigger their chapter immediately.
  checkStageCompletion(state, d, events);

  state.updatedAt = Date.now();
  return events;
}

/* ------------------------------------------------------------------ */
/* Month rollover, SLA, hazards and incidents                         */
/* ------------------------------------------------------------------ */

function processMonthRollover(state: GameState, dEnd: DerivedState, events: SimEvent[]): void {
  const m = state.ledger.month;
  const totalRev = m.revenue.contracts + m.revenue.spot + m.revenue.other;
  const totalOpex = m.opex.electricity + m.opex.staff + m.opex.maintenance + m.opex.other + m.opex.water + m.opex.interest;

  // Downtime from incidents during the month costs the revenue for those hours.
  let lostRevenue = 0;
  if (state.stats.downtimeHoursThisMonth > 0.0001) {
    const factor = Math.min(1, state.stats.downtimeHoursThisMonth / 730);
    lostRevenue = totalRev * factor;
    state.funds -= lostRevenue;
    m.net -= lostRevenue;
  }

  // Book the closed month.
  const summaryCopy: typeof m = {
    label: m.label,
    revenue: { ...m.revenue },
    opex: { ...m.opex },
    net: m.net,
  };
  state.ledger.lastMonths.push(summaryCopy);
  if (state.ledger.lastMonths.length > 12) state.ledger.lastMonths.shift();
  state.ledger.history.push({
    label: summaryCopy.label,
    revenue: totalRev,
    opex: totalOpex + Math.max(0, lostRevenue),
    net: summaryCopy.net,
  });
  if (state.ledger.history.length > 24) state.ledger.history.shift();
  state.stats.monthsNegativeNet = summaryCopy.net < -0.01 ? state.stats.monthsNegativeNet + 1 : 0;

  // Advance the calendar.
  const nm = nextMonth(state);
  state.calendar = nm;
  state.stats.monthsElapsed += 1;
  state.ledger.month = emptyLedgerMonth(formatMonthLabel(nm.year, nm.month));

  // Contract SLA evaluation uses the month that just closed (dEnd) and its downtime.
  const uptime = 1 - Math.min(1, state.stats.downtimeHoursThisMonth / 730);
  const capacityShortfall = dEnd.opsFactor < 0.995 || dEnd.contractCoverage < 0.999;
  let anyBreach = false;
  const activeContracts = [...state.contracts];
  const toComplete: ContractState[] = [];

  for (const contract of activeContracts) {
    contract.monthsElapsed += 1;
    const slaMet = uptime + 1e-9 >= contract.slaPct / 100;
    if (!slaMet || capacityShortfall) {
      anyBreach = true;
      contract.breachMonths += 1;
      const monthlyVal = monthlyValueOfContract(state, contract);
      const penalty = 0.2 * monthlyVal;
      state.funds -= penalty;
      state.ledger.month.opex.other += penalty;
      state.ledger.month.net -= penalty;
      clampRep(state, -3);
      const detail = `${contract.title} missed ${contract.slaPct}% SLA (${(uptime * 100).toFixed(2)}% uptime${capacityShortfall ? ', capacity shortfall' : ''}). Service credit ${formatMoney(penalty)} · reputation −3.`;
      addLog(state, 'warning', `SLA credit: ${contract.customer}`, detail);
      events.push(
        makeEvent('toast', `SLA credit: ${contract.customer}`, {
          severity: 'warning',
          message: detail,
        }),
      );
    }
    if (contract.monthsElapsed >= contract.termMonths) {
      toComplete.push(contract);
    }
  }

  if (toComplete.length > 0) {
    const ids = new Set(toComplete.map((c) => c.id));
    state.contracts = state.contracts.filter((c) => !ids.has(c.id));
    for (const contract of toComplete) {
      state.completedContracts.unshift({ ...contract, status: 'completed' });
      state.stats.contractsCompleted += 1;
      clampRep(state, contract.repReward);
      unlock(state, 'concept:sla');
      const detail = `${contract.title} finished after ${contract.termMonths} months · +${contract.repReward} reputation · ${formatNumber(contract.gpuCount)} GPUs released for new work.`;
      addLog(state, 'success', `Contract completed: ${contract.customer}`, detail);
      events.push(
        makeEvent('contract-complete', `Contract complete: ${contract.customer}`, {
          severity: 'success',
          message: detail,
          repReward: contract.repReward,
        }),
      );
    }
    if (state.completedContracts.length > 20) state.completedContracts.length = 20;
  }

  // 99.982% campus target availability streak (for the finale milestone).
  const targetMet = !anyBreach && dEnd.opsFactor >= 0.999 && uptime + 1e-9 >= 0.99982;
  state.stats.monthsAtTargetSla = targetMet ? state.stats.monthsAtTargetSla + 1 : 0;
  state.stats.downtimeHoursThisMonth = 0;

  // Hazards applied last month expire now.
  state.hazards.heatwaveMonths = Math.max(0, state.hazards.heatwaveMonths - 1);
  state.hazards.droughtMonths = Math.max(0, state.hazards.droughtMonths - 1);

  // New month: refresh offers, roll events, test generators, refill fuel.
  refreshOffers(state);
  rollMonthlyEvents(state, events);
  maybeGeneratorTest(state, events);
  maybeRefuel(state, events);

  const dAfter = computeDerived(state);
  coverShortfall(state, dAfter.monthly.opex, events);
}

function nocDurationFactor(state: GameState): number {
  const tier = Math.max(0, Math.min(3, getTier(state, 'noc-admin')));
  return [1, 0.8, 0.65, 0.5][tier] ?? 1;
}

function emitOperationalEvent(
  state: GameState,
  events: SimEvent[],
  key: string,
  severity: 'info' | 'success' | 'warning' | 'danger',
  title: string,
  message: string,
): void {
  addLog(state, severity, title, message);
  const first = !state.onboarding.seenLessons.includes(key);
  if (first) {
    state.onboarding.seenLessons.push(key);
    events.push(makeEvent('incident', title, { severity, message, lessonId: key }));
  } else {
    events.push(makeEvent('toast', title, { severity, message }));
  }
}

function droughtMitigation(state: GameState): number {
  let m = 1;
  if (getTier(state, 'retention-pond') >= 1) m *= 0.8;
  if (hasCert(state, 'iso14001')) m *= 0.85;
  if (getTier(state, 'plaza') >= 2) m *= 0.9;
  return m;
}

function triggerGridDisturbance(state: GameState, events: SimEvent[]): void {
  const d = computeDerived(state);
  const gens = isBuilt(state, 'generators') ? getTier(state, 'generators') : -1;
  const genFirm = gens >= 0 ? CAPACITIES.gensFirmKW[Math.max(0, Math.min(4, gens))] ?? 0 : 0;
  const coverage = d.peakFacilityKW > 0 ? Math.max(0, Math.min(1, genFirm / d.peakFacilityKW)) : 1;
  const fuelHoursBefore = d.fuelHours;
  state.flags.gridEventCount += 1;
  unlock(state, 'event:grid');

  if (coverage >= 0.999 && fuelHoursBefore >= 4) {
    const burn = Math.min(state.fuelLiters * 0.9, d.peakFacilityKW * 0.25 * 4);
    state.fuelLiters = Math.max(0, state.fuelLiters - burn);
    clampRep(state, 1);
    const msg = `A grid disturbance hit the region. Your ${formatKW(genFirm)} generator bank carried ${formatKW(d.peakFacilityKW)} with zero downtime, burning 4 h of fuel. Backup only works when generators, fuel and maintenance are sized together.`;
    emitOperationalEvent(state, events, 'event-grid-seamless', 'success', 'Grid disturbance — seamless islanding', msg);
    return;
  }

  const epmsFactor = getTier(state, 'epms') >= 2 ? 0.8 : 1;
  let downtime = Math.max(1, 4 * (1 - coverage)) * nocDurationFactor(state) * epmsFactor;
  if (!Number.isFinite(downtime) || downtime < 0) downtime = 2;
  if (coverage > 0 && fuelHoursBefore > 0) {
    const carriedHours = Math.min(4, fuelHoursBefore);
    const burn = Math.min(state.fuelLiters * 0.9, d.peakFacilityKW * coverage * 0.25 * carriedHours);
    state.fuelLiters = Math.max(0, state.fuelLiters - burn);
  }
  state.stats.downtimeHoursThisMonth += downtime;
  state.stats.outages += 1;
  clampRep(state, -2);
  const msg = `A severe storm tripped the utility feed. Backup covered ${formatPercent(coverage, 0)} of ${formatKW(d.peakFacilityKW)} peak load, so about ${downtime.toFixed(1)} h of output was lost. Power is the leading cause of data-centre outages: size generators and fuel to carry the full facility load.`;
  emitOperationalEvent(state, events, 'event-grid', 'danger', 'Grid disturbance — generator shortfall', msg);
}

function triggerHeatwave(state: GameState, events: SimEvent[]): void {
  state.hazards.heatwaveMonths = 1;
  unlock(state, 'event:heatwave');
  const storeTier = isBuilt(state, 'thermal-store') ? getTier(state, 'thermal-store') : 0;
  const offset =
    storeTier >= 2
      ? ' Your thermal storage covers the peak: cooling is not derated.'
      : storeTier >= 1
        ? ' Thermal storage halves the cooling derate and removes the water spike.'
        : ' Cooling capacity is derated by 8% and water demand rises 25%.';
  const msg = `A summer heatwave is pushing ambient temperatures up.${offset} Hot weather makes heat rejection harder — that is why dry/adiabatic coolers and thermal storage exist.`;
  emitOperationalEvent(state, events, 'event-heatwave', 'warning', 'Summer heatwave', msg);
}

function triggerDrought(state: GameState, events: SimEvent[]): void {
  const duration = chance(state, 0.4) ? 2 : 1;
  state.hazards.droughtMonths = duration;
  unlock(state, 'event:drought');
  const msg = `The utility cut raw-water supply by 30% for ${duration} month${duration > 1 ? 's' : ''}. Storage, reclaimed water and dry fluid coolers buffer the cut; if supply still falls short the site pays $8/m³ for emergency trucked water. Evaporative cooling is cheap in energy but exposes you to water stress.`;
  emitOperationalEvent(state, events, 'event-drought', 'warning', 'Drought restriction', msg);
}

function triggerFiberCut(state: GameState, events: SimEvent[]): void {
  unlock(state, 'event:fiber');
  const mm = isBuilt(state, 'meet-me-room') ? getTier(state, 'meet-me-room') : 0;
  if (mm >= 1) {
    const msg = 'A contractor cut one fiber route outside the campus. Your dual-carrier meet-me room rerouted traffic with zero downtime. Two diverse fiber paths are as important as two power feeds.';
    emitOperationalEvent(state, events, 'event-fiber', 'info', 'Carrier fiber cut — rerouted', msg);
    return;
  }
  const downtime = Math.max(0.5, 2 * nocDurationFactor(state));
  state.stats.downtimeHoursThisMonth += downtime;
  state.stats.outages += 1;
  clampRep(state, -2);
  const msg = `A backhoe cut your single 10G transit. With one carrier there is no alternate path, so the campus lost about ${downtime.toFixed(1)} h of connectivity. A dual-carrier meet-me room makes a fiber cut a non-event.`;
  emitOperationalEvent(state, events, 'event-fiber', 'warning', 'Carrier fiber cut', msg);
}

function triggerGpuFault(state: GameState, events: SimEvent[]): void {
  const d = computeDerived(state);
  const fabTier = getTier(state, 'fab-lab');
  const nocTier = getTier(state, 'noc-admin');
  const dockTier = getTier(state, 'loading-dock');
  const repairCost =
    0.0004 *
    state.capexBasis.compute *
    (fabTier >= 1 ? 0.85 : 1) *
    (nocTier >= 2 ? 0.85 : 1) *
    (dockTier >= 2 ? 0.7 : 1);
  state.funds -= repairCost;
  state.ledger.month.opex.other += repairCost;
  state.ledger.month.net -= repairCost;
  // One rack at 50% for 1 h = 0.5 equivalent full-load hours. Fab Lab L1 halves that; Dock L2 cuts 30%.
  let partialHours = 0.5;
  if (fabTier >= 1) partialHours *= 0.5;
  if (dockTier >= 2) partialHours *= 0.7;
  state.stats.downtimeHoursThisMonth += partialHours;
  state.stats.outages += 1;
  const lowestAllowance =
    state.contracts.length > 0
      ? Math.min(...state.contracts.map((c) => 730 * (1 - c.slaPct / 100)))
      : Number.POSITIVE_INFINITY;
  if (partialHours > lowestAllowance) clampRep(state, -1);
  const msg = `One rack's GPUs ran at 50% for about 1 h while a failed batch was swapped from spares. Repair cost ${formatMoney(repairCost)}. At 16,000 GPUs, Meta's Llama 3 run saw 419 unexpected job interruptions in 54 days — spares, burn-in and checkpointing protect goodput.`;
  unlock(state, 'event:gpu-fault');
  emitOperationalEvent(state, events, 'event-gpu-fault', 'warning', 'GPU batch fault — spares swapped', msg);
}

function cyberChanceMitigation(state: GameState): number {
  const secTier = Math.max(0, Math.min(3, isBuilt(state, 'security-gate') ? getTier(state, 'security-gate') : 0));
  let m = [1, 0.75, 0.55, 0.4][secTier] ?? 1;
  if (getTier(state, 'noc-admin') >= 3) m *= 0.65;
  const mm = isBuilt(state, 'meet-me-room') ? getTier(state, 'meet-me-room') : 0;
  if (mm >= 2) m *= 0.7;
  return Math.max(0.08, m);
}

function triggerCyber(state: GameState, events: SimEvent[]): void {
  const durationHours = randInt(state, 2, 4);
  const effectiveHours = 0.5 * durationHours * nocDurationFactor(state);
  state.stats.downtimeHoursThisMonth += effectiveHours;
  state.stats.outages += 1;
  clampRep(state, -2);
  unlock(state, 'event:cyber');
  const msg = `A DDoS attempt saturated the edge for ${durationHours} h. Traffic was served at about 50% capacity (${effectiveHours.toFixed(1)} equivalent full-load hours lost). Security is layered: guards, badge controls, network diversity, monitoring and an incident-response plan all reduce the impact.`;
  emitOperationalEvent(state, events, 'event-cyber', 'danger', 'Cyber / DDoS attempt', msg);
}

function triggerHumanError(state: GameState, events: SimEvent[]): void {
  const durationHours = randInt(state, 1, 2);
  const trainingTier = getTier(state, 'training-center');
  const effectiveHours = 0.5 * durationHours * nocDurationFactor(state) * (trainingTier >= 3 ? 0.9 : 1);
  state.stats.downtimeHoursThisMonth += effectiveHours;
  state.stats.outages += 1;
  clampRep(state, -1);
  unlock(state, 'event:human-error');
  const msg = `A switching error during a routine procedure caused ${durationHours} h of partial downtime (${effectiveHours.toFixed(1)} equivalent full-load hours lost). One 24/7 seat needs about 4.9 FTE with leave and training in real life; clear procedures and drills reduce human error.`;
  emitOperationalEvent(state, events, 'event-human-error', 'warning', 'Human error — failed procedure', msg);
}

function rollMonthlyEvents(state: GameState, events: SimEvent[]): void {
  const scripted = state.flags.scripted;
  const month = state.calendar.month;
  const summer = month === 5 || month === 6 || month === 7;

  /* Grid disturbance */
  if (!scripted['grid-1'] && state.stage >= 1) {
    scripted['grid-1'] = true;
    triggerGridDisturbance(state, events);
  } else {
    const gridTier = isBuilt(state, 'utility-feed') ? getTier(state, 'utility-feed') : 0;
    let m = 1;
    if (gridTier >= 3) m *= 0.65;
    else if (gridTier >= 1) m *= 0.7;
    const bessL1 = isBuilt(state, 'bess') && getTier(state, 'bess') >= 1;
    const solarL1 = isBuilt(state, 'solar-field') && getTier(state, 'solar-field') >= 1;
    if (bessL1 || solarL1) m *= 0.75;
    if (state.stage >= 1 && chance(state, 0.05 * m)) triggerGridDisturbance(state, events);
  }

  /* Heatwave */
  if (summer) {
    if (!scripted['heatwave-1'] && state.stage >= 2) {
      scripted['heatwave-1'] = true;
      triggerHeatwave(state, events);
    } else if (state.stage >= 1 && state.hazards.heatwaveMonths === 0 && chance(state, 0.35)) {
      triggerHeatwave(state, events);
    }
  }

  /* Drought */
  const dAfterHeat = computeDerived(state);
  const towersActive = isBuilt(state, 'cooling-towers') && getTier(state, 'cooling-towers') >= 1;
  if (!scripted['drought-1'] && state.stage >= 2 && towersActive && dAfterHeat.waterNeedM3Day > 200) {
    scripted['drought-1'] = true;
    triggerDrought(state, events);
  } else if (
    summer &&
    state.stage >= 2 &&
    dAfterHeat.wue > 0.6 &&
    state.hazards.droughtMonths === 0 &&
    chance(state, 0.25 * droughtMitigation(state))
  ) {
    triggerDrought(state, events);
  }

  /* Carrier fiber cut */
  if (state.stage >= 1 && chance(state, 0.012)) triggerFiberCut(state, events);

  /* GPU batch fault */
  const dForGpu = computeDerived(state);
  if (state.stage >= 1 && dForGpu.gpuCount > 0) {
    const gpuChance =
      (0.01 + Math.min(0.2, dForGpu.gpuCount / 80000)) * (getTier(state, 'noc-admin') >= 2 ? 0.7 : 1);
    if (chance(state, gpuChance)) triggerGpuFault(state, events);
  }

  /* Cyber / DDoS */
  const publicActive = state.contracts.some((c) => c.modelEligible);
  if (!scripted['cyber-1'] && publicActive && state.stage >= 1) {
    scripted['cyber-1'] = true;
    triggerCyber(state, events);
  } else if (publicActive && state.stage >= 1) {
    const p = 0.025 * (1 + state.reputation / 150) * cyberChanceMitigation(state);
    if (chance(state, p)) triggerCyber(state, events);
  }

  /* Human error */
  const dForStaff = computeDerived(state);
  const understaffed = state.staff.count < dForStaff.staff.requiredFTE;
  const trainingTier = getTier(state, 'training-center');
  const humanChance =
    0.025 *
    (state.stage <= 1 ? 1 : understaffed ? 1.25 : 0.55) *
    (trainingTier >= 1 ? 0.9 : 1) *
    (getTier(state, 'noc-admin') >= 3 ? 0.65 : 1);
  if (state.stage >= 1 && chance(state, humanChance)) triggerHumanError(state, events);
}

function fuelTankCapacity(state: GameState): number {
  const tier = isBuilt(state, 'fuel-farm') ? getTier(state, 'fuel-farm') : 0;
  return CAPACITIES.fuelL[Math.max(0, Math.min(3, tier))] ?? 1500;
}

function maybeGeneratorTest(state: GameState, events: SimEvent[]): void {
  if (state.stats.monthsElapsed <= 0 || state.stats.monthsElapsed % 3 !== 0) return;
  if (state.flags.lastGeneratorTestMonth === state.stats.monthsElapsed) return;
  if (!isBuilt(state, 'generators')) return;
  state.flags.lastGeneratorTestMonth = state.stats.monthsElapsed;
  const tier = Math.max(0, Math.min(4, getTier(state, 'generators')));
  const genFirm = CAPACITIES.gensFirmKW[tier] ?? 0;
  const wanted = genFirm * 0.5 * 0.25; // 30 min test, 0.25 L/kWh
  const cap = fuelTankCapacity(state);
  const burn = Math.max(0, Math.min(wanted, state.fuelLiters - 0.1 * cap));
  state.fuelLiters = Math.max(0, state.fuelLiters - burn);
  const detail = `Monthly scheduled load test passed: ${genFirm > 0 ? formatKW(genFirm) : 'Generators'} ran for 30 minutes, burned ${formatNumber(burn)} L of diesel and carried the site without downtime.`;
  addLog(state, 'info', 'Scheduled generator test completed', detail);
  unlock(state, 'event:generator-test');
  events.push(makeEvent('toast', 'Scheduled generator test passed', { severity: 'info', message: detail }));
}

function maybeRefuel(state: GameState, events: SimEvent[]): void {
  const cap = fuelTankCapacity(state);
  if (state.fuelLiters >= FUEL_REFILL_THRESHOLD * cap) return;
  const litres = cap - state.fuelLiters;
  const cost = litres * 0.95;
  state.fuelLiters = cap;
  state.funds -= cost;
  state.ledger.month.opex.other += cost;
  state.ledger.month.net -= cost;
  const detail = `Fuel farm refilled automatically at 35%: ${formatNumber(litres)} L of diesel delivered for ${formatMoney(cost)}. Refills are folded into operating cost, so the constraint is hours of backup, not the diesel price.`;
  addLog(state, 'info', 'Fuel farm refilled', detail);
  events.push(makeEvent('toast', 'Fuel farm refilled', { severity: 'info', message: detail }));
}

/* ------------------------------------------------------------------ */
/* Stage completion                                                    */
/* ------------------------------------------------------------------ */

function checkStageCompletion(state: GameState, derived: DerivedState, events: SimEvent[]): void {
  const stageIndex = Math.max(0, Math.min(6, state.stage));
  const def = STAGES.find((s) => s.index === stageIndex) ?? STAGES[stageIndex];
  if (!def) return;
  const progress = derived.stageProgress.length > 0 ? derived.stageProgress : [];
  if (progress.length === 0 || !progress.every((p) => p.ok)) return;

  if (stageIndex >= 6) {
    if (state.flags.finaleDone) return;
    state.flags.finaleDone = true;
    unlock(state, 'stage:6');
    unlock(state, 'concept:sla');
    const message = `${def.description} You now run a 30+ MW, 10,000+ GPU campus at PUE ≤ 1.10 and WUE ≤ 0.20 — and the region depends on it.`;
    addLog(state, 'success', 'Oligarchy — finale complete', message);
    events.push(
      makeEvent('stage-complete', 'Oligarchy — finale complete', {
        severity: 'success',
        stage: 6,
        grant: 0,
        message,
        learnFact: def.learnFact,
      }),
    );
    return;
  }

  const grant = def.grant ?? 0;
  state.funds += grant;
  clampRep(state, 5);
  state.stage = Math.min(6, stageIndex + 1);
  unlock(state, `stage:${stageIndex}`);
  unlock(state, 'concept:sla');
  const nextDef = STAGES.find((s) => s.index === state.stage);
  const detail = grant > 0 ? `${def.tagline}. ${formatMoney(grant)} financing secured. Next chapter: ${nextDef?.name ?? 'Oligarchy'}.` : `${def.tagline}.`;
  addLog(state, 'success', `Stage ${stageIndex + 1} complete: ${def.name}`, detail);
  events.push(
    makeEvent('stage-complete', `Stage ${stageIndex + 1} complete — ${def.name}`, {
      severity: 'success',
      // Internal stage index of the chapter just completed (6 is reserved for the finale).
      stage: stageIndex,
      grant,
      message: detail,
      learnFact: def.learnFact,
    }),
  );
  // New contracts and upgrade tiers become visible right away.
  refreshOffers(state);
  state.updatedAt = Date.now();
}

/* ------------------------------------------------------------------ */
/* Next objective helper (for HUD and onboarding)                     */
/* ------------------------------------------------------------------ */

export interface NextObjective {
  label: string;
  detail: string;
  objectId?: ObjectId;
  hallId?: HallId;
  tab?: 'stage' | 'contracts' | 'hall' | 'rack' | 'panel';
}

function cardObjectHint(cardId: GlobalCardId): ObjectId {
  switch (cardId) {
    case 'containment':
    case 'rdhx':
    case 'warmWater45':
      return 'thermal-plant';
    case 'dlc':
      return 'cdu-plant';
    case 'immersion':
      return 'fab-lab';
    default:
      return 'pilot-hall';
  }
}

export function getNextObjective(state: GameState, derived?: DerivedState): NextObjective {
  const d = derived ?? computeDerived(state);
  const stageIndex = Math.max(0, Math.min(6, state.stage));
  const stageDef = STAGES.find((s) => s.index === stageIndex) ?? STAGES[stageIndex];
  const progress = d.stageProgress.length > 0 ? d.stageProgress : [];

  if (state.flags.finaleDone) {
    const occupied = Object.values(state.racks).filter((r) => r.model && r.units > 0).length;
    if (d.pue > 1.08) {
      return {
        label: 'Optimize PUE to ≤ 1.08',
        detail: `Current PUE ${d.pue.toFixed(2)}. Add warm-water DLC, fluid coolers, efficient UPS, heat reuse and 800 VDC to cut overhead.`,
        objectId: 'thermal-plant',
      };
    }
    if (d.wue > 0.16) {
      return {
        label: 'Optimize WUE to ≤ 0.16 L/kWh',
        detail: `Current WUE ${d.wue.toFixed(2)} L/kWh. Warm-water DLC, dry fluid coolers and advanced water treatment cut water use.`,
        objectId: isBuilt(state, 'fluid-coolers') ? 'fluid-coolers' : 'water-treatment',
      };
    }
    if (state.reputation < 100) {
      return {
        label: 'Reach reputation 100',
        detail: `Reputation is ${Math.round(state.reputation)}. Complete contracts, certifications and community upgrades.`,
        tab: 'contracts',
      };
    }
    if (occupied < Object.keys(state.racks).length) {
      return {
        label: 'Fill all 160 rack slots',
        detail: `${occupied} / ${Object.keys(state.racks).length} rack slots online · ${formatNumber(d.gpuCount)} GPUs installed.`,
        tab: 'stage',
      };
    }
    const hasAllModels = GPU_ORDER.every((m) => d.gpusByModel[m] > 0);
    if (!hasAllModels) {
      return {
        label: 'Build a Museum Row',
        detail: 'Keep at least one rack of every GPU generation online, from H100 to Vera Rubin.',
        tab: 'stage',
      };
    }
    return {
      label: 'Campus optimized',
      detail: `PUE ${d.pue.toFixed(2)} · WUE ${d.wue.toFixed(2)} L/kWh · ${formatNumber(d.gpuCount)} GPUs · reputation ${Math.round(state.reputation)}. Keep experimenting.`,
      tab: 'stage',
    };
  }

  // Stage 0 is ordered to match the onboarding story: fill rack → sign customer → NOC L1.
  let unmet: StageProgressItem | undefined;
  if (stageIndex === 0) {
    const byId = (id: string) => progress.find((p) => p.id === id);
    const pilot = byId('pilot-full');
    const contract = byId('active-contract');
    const noc = byId('noc-l1');
    unmet = [pilot, contract, noc].find((p) => p && !p.ok) ?? progress.find((p) => !p.ok);
  } else {
    unmet = progress.find((p) => !p.ok);
  }

  if (!unmet) {
    return {
      label: 'Continue building',
      detail: stageDef
        ? `All Stage ${stageIndex + 1} goals are met — the chapter celebration is ready.`
        : 'Open the stage goals for the next chapter.',
      tab: 'stage',
    };
  }

  const width = stageDef?.requirements.find((r) => r.id === unmet.id);
  const lowerId = unmet.id.toLowerCase();

  if (unmet.id === 'pilot-full' || lowerId.includes('pilot')) {
    return {
      label: 'Fill Pilot Rack',
      detail: `Open the gold Pilot Hall rack and add H100 nodes — ${unmet.display}.`,
      objectId: 'pilot-hall',
      hallId: 'pilot-hall',
      tab: 'hall',
    };
  }
  if (unmet.id === 'noc-l1') {
    const next = nextUpgradeFor(state, 'noc-admin');
    return {
      label: 'Upgrade NOC to L1',
      detail: `Buy the 24/7 NOC + BMS/DCIM wall in NOC & Admin${next ? ` (${formatMoney(next.cost)})` : ''}.`,
      objectId: 'noc-admin',
    };
  }
  if (unmet.id === 'active-contract') {
    return {
      label: 'Sign your first customer',
      detail: 'Open Contracts and sign Riverside Chatbot Co. — 8 GPUs, 1.04× rate, 10% advance.',
      tab: 'contracts',
    };
  }
  if (width?.kind === 'activeContractTier') {
    const minRank = width.minRank ?? 1;
    if (unmet.id.toLowerCase().includes('sovereign') || minRank >= 5) {
      return {
        label: 'Win a sovereign contract',
        detail: 'Sign Republic of Aventine (rank 5+, Tier IV, ISO 27001, Meet-Me L2, Model M5) in Contracts.',
        tab: 'contracts',
      };
    }
    if (unmet.id.toLowerCase().includes('enterprise') || minRank >= 2) {
      return {
        label: 'Win an enterprise contract',
        detail: 'Sign a rank-2+ enterprise contract (Civic Health, Meridian Bank or Helix Bio) in Contracts.',
        tab: 'contracts',
      };
    }
    return { label: 'Sign a customer contract', detail: `${unmet.label} — open Contracts.`, tab: 'contracts' };
  }

  if (width?.kind === 'objectTier' && width.objectId) {
    const id = width.objectId;
    const os = state.objects[id];
    const def = OBJECT_BY_ID[id];
    const targetTier = width.target > 0 ? width.target : (os?.tier ?? 0) + 1;
    const next = nextUpgradeFor(state, id);
    const isHall = (HALL_IDS as string[]).includes(id);
    const costHint = next ? ` · ${formatMoney(next.cost)}` : '';
    const label = !os?.built
      ? `Build ${def?.shortName ?? id}`
      : `Upgrade ${def?.shortName ?? id} to L${targetTier}`;
    return {
      label,
      detail: `${unmet.label} — ${unmet.display}${costHint}.`,
      objectId: id,
      hallId: isHall ? (id as HallId) : undefined,
    };
  }

  if (width?.kind === 'globalCard' || unmet.id === 'containment') {
    const cardId: GlobalCardId =
      width?.cardId ?? (lowerId.includes('warm') ? 'warmWater45' : lowerId.includes('dlc') ? 'dlc' : lowerId.includes('rdhx') ? 'rdhx' : lowerId.includes('immersion') ? 'immersion' : 'containment');
    const card = GLOBAL_CARD_BY_ID[cardId];
    return {
      label: `Install ${card?.shortName ?? cardId}`,
      detail: `${unmet.label} · open a hall's Cooling upgrades (${card ? formatMoney(card.cost) : ''}).`,
      objectId: 'pilot-hall',
      hallId: 'pilot-hall',
      tab: 'hall',
    };
  }

  if (width?.kind === 'cert') {
    const certDef = width.certId ? CERT_BY_ID[width.certId] : undefined;
    return {
      label: `Earn ${certDef?.shortName ?? 'certification'}`,
      detail: `${unmet.label} — certifications are under Operations → Certifications${certDef ? ` (${formatMoney(certDef.cost)})` : ''}.`,
      tab: 'stage',
    };
  }

  if (width?.kind === 'pueMax') {
    return {
      label: `Cut PUE to ≤ ${unmet.need.toFixed(2)}`,
      detail: `Current PUE ${d.pue.toFixed(2)}. Containment, efficient UPS, warm-water DLC, fluid coolers and heat reuse trim overhead.`,
      tab: 'stage',
    };
  }
  if (width?.kind === 'wueMax') {
    return {
      label: `Cut WUE to ≤ ${unmet.need.toFixed(2)} L/kWh`,
      detail: `Current WUE ${d.wue.toFixed(2)} L/kWh. Raise coolant to 45°C, add fluid coolers and upgrade water treatment.`,
      tab: 'stage',
    };
  }
  if (width?.kind === 'itMW') {
    return {
      label: `Reach ${unmet.need.toFixed(1)} MW IT`,
      detail: `${unmet.display}. Build the next hall or fill empty rack slots with denser GPU systems.`,
      tab: 'stage',
    };
  }
  if (width?.kind === 'gpus') {
    return {
      label: width.minRank && width.minRank > 1 ? `Deploy ${formatNumber(unmet.need)} rank-${width.minRank}+ GPUs` : `Install ${formatNumber(unmet.need)} GPUs`,
      detail: `${unmet.display}. Fill empty hall slots with new racks; power, cooling, water and fabric scale with them.`,
      tab: 'stage',
    };
  }
  if (width?.kind === 'reputation') {
    return {
      label: `Raise reputation to ${unmet.need}`,
      detail: `${unmet.display}. Complete contracts, certify the campus and invest in community upgrades.`,
      tab: 'stage',
    };
  }
  if (width?.kind === 'slaMonths') {
    return {
      label: `Hold 99.982% availability (${unmet.have}/12 months)`,
      detail: 'Keep every system above its limit and run 12 consecutive months without an SLA miss or major outage.',
      tab: 'stage',
    };
  }

  return {
    label: `Next: ${unmet.label}`,
    detail: `${unmet.display}.`,
    tab: 'stage',
  };
}



