import { CONTRACT_TEMPLATES, HALL_IDS, HALL_SLOT_COUNTS, OBJECTS } from './catalog';
import { formatMonthLabel } from './format';
import { GPU_ORDER, GPU_SPECS, getModelTierDef } from './gpus';
import type {
  CertId,
  ContractState,
  ContractTemplateDef,
  GameState,
  GlobalCardId,
  GpuModelId,
  HallId,
  ObjectId,
  ObjectState,
  RackState,
} from './types';
import { CERT_DEFS } from './upgrades';

const CERT_IDS: CertId[] = ['tier3', 'soc2', 'tier4', 'iso27001', 'iso50001', 'iso14001'];
const GLOBAL_IDS: GlobalCardId[] = ['containment', 'rdhx', 'dlc', 'warmWater45', 'immersion'];
const SIZE_STEPS = [8, 16, 32, 64, 128, 256, 512, 1024, 2048, 4096];

export function emptyLedgerMonth(label: string) {
  return {
    label,
    revenue: { contracts: 0, spot: 0, other: 0 },
    opex: { electricity: 0, staff: 0, maintenance: 0, other: 0, water: 0, interest: 0 },
    net: 0,
  };
}

export function createRacks(): Record<string, RackState> {
  const racks: Record<string, RackState> = {};
  for (const hallId of HALL_IDS) {
    const count = HALL_SLOT_COUNTS[hallId] ?? 0;
    for (let i = 0; i < count; i += 1) {
      const id = `${hallId}-${i}`;
      racks[id] = {
        id,
        hallId,
        slotIndex: i,
        model: hallId === 'pilot-hall' && i === 0 ? 'H100' : null,
        units: hallId === 'pilot-hall' && i === 0 ? 2 : 0,
        queue: [],
        capexBasis: hallId === 'pilot-hall' && i === 0 ? 620_000 : 0,
      };
    }
  }
  return racks;
}

export function createInitialState(seed?: number): GameState {
  const s = (typeof seed === 'number' && Number.isFinite(seed) ? Math.floor(seed) : Date.now()) >>> 0;
  const monthLabel = formatMonthLabel(2027, 0);

  const objects = Object.fromEntries(
    OBJECTS.map((def) => [def.id, { id: def.id, tier: 0, built: def.initiallyBuilt } satisfies ObjectState]),
  ) as Record<ObjectId, ObjectState>;

  // Defensive fallback: ensure every known ObjectId exists even if catalog is trimmed.
  const allIds: ObjectId[] = [
    'utility-feed',
    'main-substation',
    'mv-switchgear',
    'unit-transformers',
    'epms',
    'generators',
    'fuel-farm',
    'bess',
    'thermal-plant',
    'cooling-towers',
    'water-main',
    'water-storage',
    'water-treatment',
    'fluid-coolers',
    'heat-reuse',
    'cdu-plant',
    'ups-farm',
    'vdc-800',
    'fabric-core',
    'thermal-store',
    'immersion-lab',
    'pilot-hall',
    'hall-a',
    'hall-b',
    'hall-c',
    'hall-d',
    'fab-lab',
    'solar-field',
    'training-center',
    'noc-admin',
    'loading-dock',
    'security-gate',
    'meet-me-room',
    'parking',
    'plaza',
    'retention-pond',
  ];
  for (const id of allIds) {
    if (!objects[id]) objects[id] = { id, tier: 0, built: false };
  }

  const certifications = Object.fromEntries(CERT_IDS.map((id) => [id, { owned: false }])) as Record<
    CertId,
    { owned: boolean; job?: undefined }
  >;
  const globalCards = Object.fromEntries(GLOBAL_IDS.map((id) => [id, false])) as Record<GlobalCardId, boolean>;

  const unlocked: string[] = ['concept:pue', 'concept:wue'];
  for (const def of OBJECTS) {
    if (def.initiallyBuilt) unlocked.push(`object:${def.id}`);
  }
  // Starter systems worth explaining from the first minute.
  unlocked.push('concept:containment', 'object:pilot-hall');

  const state: GameState = {
    schemaVersion: 1,
    seed: s,
    rngCounter: 0,
    calendar: { year: 2027, month: 0 },
    speed: 1,
    paused: false,
    monthFraction: 0,
    funds: 650_000,
    loanBalance: 0,
    reputation: 50,
    stage: 0,
    objects,
    racks: createRacks(),
    globalCards,
    globalBuilds: {},
    models: { tier: 0 },
    certifications,
    contracts: [],
    offers: [],
    completedContracts: [],
    staff: { count: 3, auto: true },
    fuelLiters: 1_500,
    capexBasis: { compute: 620_000, infra: 4_000_000 },
    ledger: { month: emptyLedgerMonth(monthLabel), lastMonths: [], history: [] },
    fieldGuide: { unlocked: Array.from(new Set(unlocked)), read: [] },
    onboarding: { coachStep: 0, dismissed: false, seenLessons: [] },
    settings: { reduceMotion: false, sound: false, fastTest: false },
    stats: {
      monthsElapsed: 0,
      outages: 0,
      downtimeHoursThisMonth: 0,
      monthsAtTargetSla: 0,
      totalGpusInstalled: 0,
      totalUpgrades: 0,
      monthsNegativeNet: 0,
      contractsSigned: 0,
      contractsCompleted: 0,
    },
    hazards: { heatwaveMonths: 0, droughtMonths: 0 },
    alerts: [],
    flags: {
      finaleDone: false,
      starterSigned: false,
      gridEventCount: 0,
      scripted: {},
    },
    eventLog: [],
    updatedAt: Date.now(),
  };

  // Pinned onboarding offers: C1 first, C2 second, then a second C2 variant as the third card.
  const c1 = CONTRACT_TEMPLATES.find((t) => t.id === 'C1');
  const c2 = CONTRACT_TEMPLATES.find((t) => t.id === 'C2');
  const initialOffers: ContractState[] = [];
  if (c1) initialOffers.push(buildOfferFromTemplate(state, c1, `offer-${c1.id}-0`));
  if (c2) initialOffers.push(buildOfferFromTemplate(state, c2, `offer-${c2.id}-1`));
  if (c2) {
    const harbor = buildOfferFromTemplate(state, c2, `offer-${c2.id}-2`);
    harbor.customer = 'Harbor VFX';
    harbor.title = 'Overnight Render Burst';
    harbor.blurb = 'A boutique visual-effects studio rents bare-metal GPUs for overnight batch rendering and compositing.';
    harbor.accent = '#5B6CFF';
    initialOffers.push(harbor);
  }
  state.offers = initialOffers;

  return state;
}

/* ------------------------------------------------------------------ */
/* Offer generation helpers (shared with the engine)                  */
/* ------------------------------------------------------------------ */

export function totalGpusByRank(state: GameState, minRank: number): number {
  let total = 0;
  for (const rack of Object.values(state.racks)) {
    if (!rack.model || rack.units <= 0) continue;
    const spec = GPU_SPECS[rack.model];
    if (spec.rank >= minRank) total += rack.units * spec.gpusPerUnit;
  }
  return total;
}

/** Conservative count of GPUs not already promised to active contracts. */
export function freeGpusForOffers(state: GameState, minRank: number): number {
  let total = 0;
  for (const rack of Object.values(state.racks)) {
    if (!rack.model || rack.units <= 0) continue;
    const spec = GPU_SPECS[rack.model];
    if (spec.rank >= minRank) total += rack.units * spec.gpusPerUnit;
  }
  let reserved = 0;
  for (const c of state.contracts) {
    // Any active contract reserves some GPUs; conservative: subtract all of them from free pool.
    reserved += c.gpuCount;
  }
  return Math.max(0, total - reserved);
}

export function checkTemplateRequirements(
  state: GameState,
  template: ContractTemplateDef,
): { ok: boolean; reasons: string[]; missingText: string[] } {
  const reasons: string[] = [];
  const missingText: string[] = [];
  if (state.stage < template.minStage) {
    reasons.push(`Reach Stage ${template.minStage}`);
    missingText.push(`Stage ${template.minStage}`);
  }
  if (template.minRep !== undefined && state.reputation < template.minRep) {
    reasons.push(`Reputation ${Math.ceil(state.reputation)} / ${template.minRep}`);
    missingText.push(`Reputation ≥ ${template.minRep}`);
  }
  for (const req of template.requires) {
    const [key, rawValue] = req.split(':');
    const value = rawValue ?? '';
    switch (key) {
      case 'meetMe': {
        const need = parseInt(value, 10) || 0;
        const have = state.objects['meet-me-room']?.built ? state.objects['meet-me-room'].tier : -1;
        if (have < need) {
          const label = `Meet-Me Room L${need}`;
          reasons.push(label);
          missingText.push(label);
        }
        break;
      }
      case 'fabric': {
        const need = parseInt(value, 10) || 0;
        const have = state.objects['fabric-core']?.built ? state.objects['fabric-core'].tier : 0;
        if (have < need) {
          const label = `Fabric core L${need}`;
          reasons.push(label);
          missingText.push(label);
        }
        break;
      }
      case 'noc': {
        const need = parseInt(value, 10) || 0;
        const have = state.objects['noc-admin']?.built ? state.objects['noc-admin'].tier : 0;
        if (have < need) {
          const label = `NOC L${need}`;
          reasons.push(label);
          missingText.push(label);
        }
        break;
      }
      case 'model': {
        const need = parseInt(value, 10) || 0;
        if (state.models.tier < need) {
          const label = `Model M${need}`;
          reasons.push(label);
          missingText.push(label);
        }
        break;
      }
      case 'cert': {
        const certId = value as CertId;
        if (!state.certifications[certId]?.owned) {
          const def = CERT_DEFS.find((c) => c.id === certId);
          const label = def?.shortName ?? certId;
          reasons.push(label);
          missingText.push(label);
        }
        break;
      }
      default:
        break;
    }
  }
  return { ok: reasons.length === 0, reasons, missingText };
}

export function chooseOfferSize(freeEligible: number, template: ContractTemplateDef): number {
  const desired = Math.floor((0.7 * freeEligible) / 8) * 8;
  let chosen = 0;
  for (const step of SIZE_STEPS) {
    if (step > template.maxGpus) break;
    if (step <= desired) chosen = step;
  }
  if (chosen < template.minGpus) chosen = template.minGpus;
  if (chosen > template.maxGpus) chosen = template.maxGpus;
  return Math.max(8, chosen);
}

export function buildOfferFromTemplate(
  state: GameState,
  template: ContractTemplateDef,
  id: string,
  options: { size?: number; priceMult?: number; termMonths?: number } = {},
): ContractState {
  const freeEligible = freeGpusForOffers(state, template.minRank);
  const gpuCount = options.size ?? chooseOfferSize(freeEligible, template);
  const priceDelta = options.priceMult ?? 0;
  const priceMult = template.id === 'C1' ? template.priceMult : Math.round((template.priceMult + priceDelta) * 100) / 100;
  const req = checkTemplateRequirements(state, template);
  const reasons: string[] = [];
  if (!req.ok) reasons.push(...req.reasons);
  if (freeEligible < template.minGpus) {
    reasons.push(`Free ${template.minGpus - freeEligible} more eligible GPUs`);
  } else if (freeEligible < gpuCount) {
    reasons.push(`Free ${gpuCount - freeEligible} more eligible GPUs (or choose fewer)`);
  }
  return {
    id,
    templateId: template.id,
    title: template.title,
    customer: template.customer,
    blurb: template.blurb,
    gpuCount,
    minRank: template.minRank,
    termMonths: options.termMonths ?? template.termMonths,
    monthsElapsed: 0,
    priceMult,
    modelEligible: template.modelEligible,
    requiredModelTier: template.requiredModelTier,
    slaPct: template.slaPct,
    advancePct: template.advancePct,
    status: 'offer',
    repReward: template.repReward,
    signedAtMonth: '',
    breachMonths: 0,
    accent: template.accent,
    lockedReasons: reasons,
  };
}

/**
 * Fill `state.offers` with up to three feasible offers. Keeps starter C1/C2 pinned until
 * the first contract is signed, and otherwise draws from eligible templates.
 */
export function generateOffers(state: GameState, options: { random?: (n: number) => number; keepIds?: boolean } = {}): ContractState[] {
  const offers: ContractState[] = [];
  const nextId = (prefix: string, index: number) => `${prefix}-${state.stats.monthsElapsed}-${state.rngCounter}-${index}`;
  const eligibleTemplates = CONTRACT_TEMPLATES.filter((tpl) => {
    if (state.stage < tpl.minStage) return false;
    if (tpl.minRep !== undefined && state.reputation < tpl.minRep) return false;
    return checkTemplateRequirements(state, tpl).ok;
  });

  if (!state.flags.starterSigned) {
    const c1 = CONTRACT_TEMPLATES.find((t) => t.id === 'C1');
    const c2 = CONTRACT_TEMPLATES.find((t) => t.id === 'C2');
    if (c1) offers.push(buildOfferFromTemplate(state, c1, `offer-C1-${state.stats.monthsElapsed}-0`));
    if (c2) offers.push(buildOfferFromTemplate(state, c2, `offer-C2-${state.stats.monthsElapsed}-1`));
    if (c2) offers.push(buildOfferFromTemplate(state, c2, `offer-C2-${state.stats.monthsElapsed}-2`));
    return offers;
  }

  // Prefer the highest-stage templates first, and avoid showing the same template twice.
  const sorted = [...eligibleTemplates].sort((a, b) => {
    if (b.minStage !== a.minStage) return b.minStage - a.minStage;
    return b.priceMult - a.priceMult;
  });
  for (const tpl of sorted) {
    if (offers.length >= 3) break;
    // Evergreen C3 is always a candidate if eligible and not duplicated; skip if free pool can't fill min size?
    // Keep it visible with lockedReasons so the player can see the goal.
    const termOptions = tpl.id === 'C3' ? [6, 12, 18, 24] : [tpl.termMonths];
    const random: (n: number) => number = options.random ?? (() => Math.random());
    const term = termOptions[Math.floor(random(1) * termOptions.length) % termOptions.length];
    const delta = tpl.id === 'C1' ? 0 : (Math.floor(random(1) * 5) - 2) * 0.01;
    offers.push(buildOfferFromTemplate(state, tpl, nextId(`offer-${tpl.id}`, offers.length), { priceMult: delta, termMonths: term }));
  }

  // Fill remaining slots with evergreen-style repeats if fewer than 3 templates are eligible yet.
  const fallback = eligibleTemplates.find((t) => t.id === 'C2') ?? eligibleTemplates.find((t) => t.id === 'C1') ?? eligibleTemplates[0];
  let guard = 0;
  while (offers.length < 3 && fallback && guard < 6) {
    guard += 1;
    const suffix = offers.length;
    const alt = buildOfferFromTemplate(state, fallback, nextId(`offer-${fallback.id}-alt`, suffix));
    if (fallback.id === 'C2' && suffix > 0) {
      alt.customer = 'Harbor VFX';
      alt.title = 'Overnight Render Burst';
      alt.blurb = 'A boutique visual-effects studio rents bare-metal GPUs for overnight batch rendering and compositing.';
      alt.accent = '#5B6CFF';
    }
    offers.push(alt);
  }
  return offers.slice(0, 3);
}

/** Deterministic pseudo-random for initial/fallback offer generation, without touching state. */
export function deterministicUnit(seed: number, counter: number): number {
  let h = (seed ^ Math.imul(counter + 1, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** First offer advance payment helper used by engine and UI previews. */
export function contractAdvanceFor(offer: ContractState): number {
  const rankRate = [4.59, 4.59, 5.89, 8.82, 9.6, 10.88, 14.0][Math.max(1, Math.min(6, offer.minRank))];
  return offer.advancePct * offer.gpuCount * rankRate * 730 * offer.termMonths * offer.priceMult;
}

/** Month-1 estimated contract value if served by GPUs of the minimum rank. */
export function contractMonthlyEstimate(offer: ContractState): number {
  const spec = GPU_ORDER.map((m) => GPU_SPECS[m]).find((g) => g.rank >= offer.minRank);
  if (!spec) return 0;
  return offer.gpuCount * spec.baseRatePerGpuHr * 730 * offer.priceMult;
}

export { getModelTierDef };
