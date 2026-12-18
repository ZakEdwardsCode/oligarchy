import type { DerivedState, GameState, ObjectId } from '../game/types';
import {
  formatKW,
  formatM3,
  formatMoney,
  formatNumber,
  formatPercent,
  formatPue,
  formatWue,
} from '../game/format';

export interface MetricTile {
  label: string;
  value: string;
  hint?: string;
}

const GRID_KVA = [1200, 5000, 25000, 45000, 80000];
const SUB_KVA = [1000, 2500, 20000, 50000, 100000];
const XFMR_KVA = [1000, 7500, 27500, 47500, 47500];
const TOWER_KW = [0, 5275, 15825, 36925];
const FLUID_KW = [0, 1300, 3900, 14000];
const WATER_CAP = [150, 1500, 6000, 20000];
const WATER_RESERVE = [50, 500, 2000, 5000];
const PORT_LABEL = ['Edge leaf-spine', '400G InfiniBand', '800G Spectrum-X', '800G IB / Ethernet spine', 'Hyperscale optical'];

function capAt(values: number[], tier: number): number {
  return values[Math.max(0, Math.min(values.length - 1, Math.floor(tier || 0)))] ?? 0;
}

/**
 * Live, object-specific tiles shown at the top of the Object Drawer.
 * Uses derived simulation values wherever possible; never mutates state.
 */
export function getObjectMetrics(id: ObjectId, state: GameState, derived: DerivedState): MetricTile[] {
  const tier = state.objects[id]?.tier ?? 0;
  const peak = derived.peakFacilityKW;
  const itKW = derived.itKW;

  switch (id) {
    case 'utility-feed':
      return [
        { label: 'Firm grid capacity', value: formatKW(derived.power.gridCapKW), hint: 'After 0.95 power factor' },
        { label: 'Peak facility load', value: formatKW(peak), hint: 'IT load × PUE' },
        {
          label: 'Headroom',
          value: derived.power.gridCapKW >= peak ? formatKW(derived.power.gridCapKW - peak) : `Short ${formatKW(peak - derived.power.gridCapKW)}`,
          hint: peak > 0 ? `${formatPercent(Math.min(1, derived.power.gridCapKW / peak), 0)} of peak covered` : 'No IT load yet',
        },
        { label: 'Interconnect', value: ['13.8 kV single', 'Dual 13.8 kV', '34.5 kV feeder', 'Dual 34.5 kV', '115 kV gantry'][Math.min(4, tier)] ?? '—' },
      ];
    case 'main-substation':
      return [
        { label: 'Transformer firm capacity', value: formatKW(derived.power.subCapKW), hint: `${capAt(SUB_KVA, tier).toLocaleString('en-US')} kVA × 0.95` },
        { label: 'Peak facility load', value: formatKW(peak) },
        {
          label: 'Loading',
          value: derived.power.subCapKW > 0 ? formatPercent(peak / derived.power.subCapKW, 0) : '0%',
          hint: peak > derived.power.subCapKW ? 'Overloaded' : 'Within nameplate',
        },
        { label: 'Redundancy', value: tier === 0 ? 'N (single)' : tier === 4 ? '3 × 50 MVA ring' : tier === 1 ? 'N+1' : `N+1 · ${capAt(SUB_KVA, tier) >= 50000 ? '115/34.5 kV' : '34.5/13.8 kV'}` },
      ];
    case 'mv-switchgear':
      return [
        { label: 'Voltage class', value: ['15 kV', '15 kV', '34.5 kV', '34.5 kV', '115 kV'][Math.min(4, tier)] ?? '15 kV' },
        { label: 'Continuous rating', value: ['600 A', '1,200 A', '2,500 A', '2 × 2,500 A', '3,000 A'][Math.min(4, tier)] ?? '600 A' },
        { label: 'Bus topology', value: tier >= 3 ? '2N A/B buses' : tier >= 2 ? 'N+1 single bus' : 'Single lineup' },
        { label: 'Fault rating', value: tier >= 2 ? '40 kA' : tier >= 1 ? '31.5 kA' : '25 kA' },
      ];
    case 'unit-transformers':
      return [
        { label: 'Firm LV capacity', value: formatKW(derived.power.xfmrCapKW), hint: '~2,500 kVA blocks, N+1' },
        { label: 'Peak facility load', value: formatKW(peak) },
        {
          label: 'Utilisation',
          value: derived.power.xfmrCapKW > 0 ? formatPercent(peak / derived.power.xfmrCapKW, 0) : '0%',
          hint: derived.power.limiting === id ? 'This is the bottleneck' : 'Feeds UPS and cooling',
        },
        { label: 'Nameplate', value: `${capAt(XFMR_KVA, tier).toLocaleString('en-US')} kVA` },
      ];
    case 'epms':
      return [
        { label: 'PUE credit', value: tier >= 2 ? '−0.010' : tier >= 1 ? '−0.005' : '—', hint: 'From monitoring & load management' },
        { label: 'Outage detection', value: tier >= 2 ? 'Predictive' : tier >= 1 ? 'SCADA alarms' : 'Local only' },
        { label: 'Overload ride-through', value: tier >= 2 ? '+3%' : '—' },
        { label: 'Grid services', value: tier >= 2 ? 'Ready' : '—' },
      ];
    case 'generators':
      return [
        { label: 'Backup coverage', value: formatPercent(Math.min(1, derived.backupCoverage), 0), hint: derived.backupCoverage >= 1 ? 'Full peak facility load' : `Short at ${formatKW(peak * (1 - Math.min(1, derived.backupCoverage)))}` },
        { label: 'Firm backup', value: formatKW(derived.backupCoverage * peak), hint: 'Delivered at current peak' },
        { label: 'Fuel runtime', value: `${Math.round(derived.fuelHours)} h`, hint: 'At current peak load' },
        { label: 'Fuel on site', value: `${formatNumber(state.fuelLiters)} L`, hint: 'Refills automatically' },
      ];
    case 'fuel-farm':
      return [
        { label: 'Fuel on site', value: `${formatNumber(state.fuelLiters)} L` },
        { label: 'Usable margin', value: '90%', hint: 'Tank heel and margin' },
        { label: 'Runtime at peak', value: `${Math.round(derived.fuelHours)} h` },
        { label: 'Refill policy', value: 'Automatic', hint: 'Below 35% triggers a tanker' },
      ];
    case 'bess':
      return [
        { label: 'Energy storage', value: tier >= 2 ? '60 MWh' : tier >= 1 ? '20 MWh' : 'Not installed' },
        { label: 'Power rating', value: tier >= 2 ? '30 MW' : tier >= 1 ? '10 MW' : '—' },
        { label: 'Ancillary revenue', value: tier >= 2 ? `${formatMoney(360000)}/mo` : tier >= 1 ? `${formatMoney(120000)}/mo` : '—' },
        { label: 'Electricity bill', value: tier >= 2 ? '−7%' : tier >= 1 ? '−4%' : '—', hint: 'Peak shaving & load buffering' },
      ];
    case 'thermal-plant':
      return [
        { label: 'Heat rejection', value: formatKW(derived.cooling.heatRejectionCapKW), hint: 'Firm capacity incl. dry coolers' },
        { label: 'CRAH / fan walls', value: formatKW(derived.cooling.crahCapKW), hint: 'Room-air cooling' },
        { label: 'Cooling overhead', value: derived.coolingOverhead.toFixed(2), hint: 'Share of IT power' },
        { label: 'PUE', value: formatPue(derived.pue), hint: 'Lower is better' },
      ];
    case 'cooling-towers':
      return [
        { label: 'Evaporative capacity', value: tier >= 1 ? formatKW(capAt(TOWER_KW, tier)) : 'Not installed', hint: 'Firm, N+1' },
        { label: 'Current WUE', value: formatWue(derived.wue), hint: 'Litres per IT kWh' },
        { label: 'Water demand', value: formatM3(derived.waterNeedM3Day) },
        { label: 'Plume risk', value: tier >= 1 ? (state.globalCards.warmWater45 ? 'Lower with 45°C' : 'Visible plume') : '—' },
      ];
    case 'fluid-coolers':
      return [
        { label: 'Dry rejection', value: tier >= 1 ? formatKW(capAt(FLUID_KW, tier)) : 'Not installed', hint: 'Adiabatic assist only when hot' },
        { label: 'Current WUE', value: formatWue(derived.wue) },
        { label: 'Facility loop', value: state.globalCards.warmWater45 ? 'Warm 45°C' : '32°C' },
        { label: 'Heat rejected', value: formatKW(derived.coolingRejectionUsedKW), hint: 'Current design load' },
      ];
    case 'cdu-plant':
      return [
        { label: 'Firm CDU capacity', value: formatKW(derived.cooling.cduCapKW), hint: 'N+1 XDU1350-class units' },
        { label: 'Liquid heat load', value: formatKW(derived.cooling.dlcHeatKW) },
        { label: 'CDU load required', value: formatKW(derived.cooling.cduNeedKW), hint: '88% of liquid rack heat' },
        { label: 'Coolant supply', value: state.globalCards.warmWater45 ? '45°C warm water' : '32°C facility water' },
      ];
    case 'thermal-store':
      return [
        { label: 'Cooling ride-through', value: tier >= 2 ? '60 min' : tier >= 1 ? '30 min' : 'None' },
        { label: 'Chilled-water store', value: tier >= 2 ? '≈25 MWh' : tier >= 1 ? '≈10 MWh' : '—' },
        { label: 'Heatwave buffer', value: tier >= 2 ? 'Full for 1 month' : tier >= 1 ? 'Halved penalty' : 'None' },
        { label: 'Chiller cycling', value: tier >= 1 ? 'Smoothed' : 'Direct' },
      ];
    case 'heat-reuse':
      return [
        { label: 'Heat recovered', value: `${derived.heatReuseMWth.toFixed(1)} MWth` },
        { label: 'District-heat revenue', value: tier >= 2 ? `${formatMoney(160000)}/mo` : tier >= 1 ? `${formatMoney(24000)}/mo` : '—' },
        { label: 'PUE credit', value: tier >= 1 ? '−0.015' : '—' },
        { label: 'Supply temperature', value: tier >= 1 ? '≈65°C' : '—', hint: 'Heat pumps lift 45°C return' },
      ];
    case 'water-main':
      return [
        { label: 'Permitted supply', value: tier >= 1 ? formatM3(capAt(WATER_CAP, tier)) : formatM3(WATER_CAP[0]), hint: state.hazards.droughtMonths > 0 ? 'Reduced 30% by drought' : undefined },
        { label: 'Current demand', value: formatM3(derived.waterNeedM3Day) },
        { label: 'Supply cover', value: formatPercent(derived.water.limit, 0), hint: derived.water.limiting === id ? 'Cooling is water-limited' : 'Cap × 0.70 during drought' },
        { label: 'Sources', value: tier >= 3 ? 'Raw + reclaimed' : tier >= 2 ? 'Potable + reclaimed' : 'Municipal potable' },
      ];
    case 'water-storage':
      return [
        { label: 'Reserve tank', value: `${formatNumber(capAt(WATER_RESERVE, tier))} m³` },
        { label: 'Buffer contribution', value: formatM3(capAt(WATER_RESERVE, tier) / 7), hint: 'Treated as daily supply buffer' },
        { label: 'Drought backup', value: tier >= 3 ? 'Up to 5,000 m³' : tier >= 1 ? 'Days of reserve' : 'Fire water only' },
        { label: 'Rainwater capture', value: tier >= 3 ? 'Enabled' : '—' },
      ];
    case 'water-treatment':
      return [
        { label: 'Current WUE', value: formatWue(derived.wue), hint: 'Treatment cuts evaporation & blowdown' },
        { label: 'Potable share', value: formatPercent(derived.potableShare, 0) },
        { label: 'Reclaimed share', value: formatPercent(derived.reclaimedShare, 0) },
        { label: 'Treatment stage', value: ['Basic filtration', 'Side-stream + scale control', 'Softening / RO + reclaimed', 'Advanced recycling / ZLD polish'][Math.min(3, tier)] ?? 'Basic filtration' },
      ];
    case 'vdc-800':
      return [
        { label: 'Distribution', value: tier >= 1 ? '800 VDC + AC' : '415 / 480 V AC' },
        { label: 'PUE credit', value: tier >= 1 ? '−0.020' : '—' },
        { label: 'Vera Rubin ready', value: tier >= 1 ? 'Yes' : 'No', hint: 'Also needs 45°C loop + CDU L2' },
        { label: 'Copper headroom', value: tier >= 1 ? '+25% busway' : 'Baseline' },
      ];
    case 'fabric-core':
      return [
        { label: 'Usable fabric ports', value: formatNumber(derived.fabric.usablePorts), hint: '400G-equivalent, after overhead' },
        { label: 'Port demand', value: formatNumber(derived.fabric.demandPorts), hint: '1–4 ports per GPU' },
        { label: 'Network limit', value: formatPercent(derived.fabric.limit, 0), hint: derived.fabric.limiting === id ? 'Fabric is throttling compute' : 'Ports cover every GPU' },
        { label: 'Fabric generation', value: PORT_LABEL[Math.min(4, tier)] ?? 'Edge' },
      ];
    case 'solar-field':
      return [
        { label: 'Solar capacity', value: tier >= 2 ? '6 MW' : tier >= 1 ? '2 MW' : 'Not built' },
        { label: 'Electricity bill', value: tier >= 2 ? '−12%' : tier >= 1 ? '−6%' : '—' },
        { label: 'Battery storage', value: tier >= 2 ? '12 MWh' : tier >= 1 ? '4 MWh' : '—' },
        { label: 'Reputation', value: tier >= 2 ? '+8' : tier >= 1 ? '+5' : '—' },
      ];
    case 'fab-lab':
      return [
        { label: 'Compute maintenance', value: tier >= 1 ? '×0.85 (−15%)' : '×1.00' },
        { label: 'Cooling R&D factor', value: tier >= 2 ? '×0.97 PUE' : '—' },
        { label: 'Model R&D costs', value: tier >= 3 ? '−25%' : '—' },
        { label: 'Unlocks', value: tier >= 1 ? 'MI300X · spares' : 'Repair lab at L1', hint: tier >= 2 ? 'Immersion R&D & leak reduction' : undefined },
      ];
    case 'training-center':
      return [
        { label: 'Staff cost', value: tier >= 2 ? '−10%' : '—' },
        { label: 'Required FTE', value: tier >= 3 ? '−10%' : '—' },
        { label: 'Model training timers', value: tier >= 2 ? '−20%' : '—' },
        { label: 'Human-error risk', value: tier >= 1 ? '×0.90' : 'Baseline' },
      ];
    case 'noc-admin':
      return [
        { label: 'Required FTE', value: formatNumber(derived.staff.requiredFTE), hint: '24/7 coverage & automation adjusted' },
        { label: 'Staff on site', value: `${state.staff.count} FTE`, hint: state.staff.auto ? 'Auto-staffing is on' : 'Manual staffing' },
        { label: 'Automation', value: formatPercent(derived.staff.automation, 0), hint: 'Fewer people per MW' },
        { label: 'Incident recovery', value: tier >= 3 ? '×0.50' : tier >= 2 ? '×0.65' : tier >= 1 ? '×0.80' : '×1.00' },
      ];
    case 'loading-dock':
      return [
        { label: 'Install timers', value: tier >= 1 ? '×0.6 (−40%)' : '×1.0' },
        { label: 'Parallel staging', value: tier >= 1 ? 'Up to 4 racks' : 'Sequential' },
        { label: 'Spare-parts cage', value: tier >= 2 ? 'Active (−30% downtime)' : '—' },
        { label: 'Maintenance', value: tier >= 2 ? '×0.95' : '×1.00' },
      ];
    case 'security-gate':
      return [
        { label: 'Access control', value: tier >= 3 ? 'Zero-trust + thermal' : tier >= 1 ? 'Biometric mantrap' : 'Badge gate' },
        { label: 'Incident risk', value: tier >= 3 ? '×0.40' : tier >= 2 ? '×0.55' : tier >= 1 ? '×0.75' : '×1.00' },
        { label: 'Perimeter', value: tier >= 3 ? 'Thermal / drone' : tier >= 2 ? 'Analytics CCTV' : 'Basic CCTV' },
        { label: 'Compliance', value: state.certifications.soc2?.owned ? 'SOC 2 controls live' : 'SOC 2 prerequisite at L2' },
      ];
    case 'meet-me-room':
      return [
        { label: 'Carrier diversity', value: tier >= 3 ? 'Dark-fiber ring + IX' : tier >= 2 ? '4 diverse paths' : tier >= 1 ? 'Dual carrier' : 'Single transit' },
        { label: 'Fibre-cut resilience', value: tier >= 1 ? 'Rides through' : 'Outage risk' },
        { label: 'Latency badge', value: tier >= 2 ? '<5 ms regional' : tier >= 1 ? 'Diverse metro' : 'Best effort' },
        { label: 'Enterprise access', value: tier >= 2 ? 'Sovereign-ready' : tier >= 1 ? 'Reserved & research' : 'Starter only' },
      ];
    case 'parking':
      return [
        { label: 'Solar canopy', value: tier >= 1 ? 'Installed' : 'Planned' },
        { label: 'Electricity bill', value: tier >= 1 ? '−2%' : '—' },
        { label: 'EV chargers', value: tier >= 1 ? '2 active' : '—' },
        { label: 'Reputation', value: tier >= 1 ? '+2' : '—' },
      ];
    case 'plaza':
      return [
        { label: 'Community trust', value: tier >= 2 ? 'Visitor center' : tier >= 1 ? 'Café plaza' : 'Courtyard' },
        { label: 'Reputation bonus', value: tier >= 2 ? '+8' : tier >= 1 ? '+5' : '—' },
        { label: 'Permit reviews', value: tier >= 1 ? '50% shorter' : 'Standard' },
        { label: 'Heat-reuse exhibit', value: tier >= 2 ? 'On display' : '—' },
      ];
    case 'retention-pond':
      return [
        { label: 'Habitat', value: tier >= 1 ? 'Biodiversity park' : 'Stormwater basin' },
        { label: 'Reputation', value: tier >= 1 ? '+5' : '—' },
        { label: 'Drought impact', value: tier >= 1 ? '×0.80 softened' : '×1.00' },
        { label: 'Stormwater', value: 'Retention & fire reserve' },
      ];
    case 'immersion-lab':
      return [
        { label: 'Immersion basin', value: tier >= 1 ? '6-rack tank' : 'Not built' },
        { label: 'DLC research credit', value: state.globalCards.immersion ? '−2% overhead' : '—' },
        { label: 'Reputation', value: tier >= 1 ? '+5' : '—' },
        { label: 'Research focus', value: tier >= 1 ? 'Single/two-phase fluids' : '—' },
      ];
    default:
      return [
        { label: 'Peak IT load', value: formatKW(itKW) },
        { label: 'Peak facility load', value: formatKW(peak) },
        { label: 'PUE', value: formatPue(derived.pue) },
        { label: 'Utilisation', value: formatPercent(derived.avgUtil, 0) },
      ];
  }
}
