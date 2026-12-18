/* Shared formatting helpers (UI-safe, no state). */

export function formatMoney(value: number, options: { sign?: boolean; compact?: boolean } = {}): string {
  const sign = options.sign && value > 0 ? '+' : value < 0 ? '−' : '';
  const abs = Math.abs(value);
  let body: string;
  if (options.compact === false) {
    body = '$' + Math.round(abs).toLocaleString('en-US');
  } else if (abs >= 1_000_000_000) {
    body = '$' + (abs / 1_000_000_000).toFixed(abs >= 10_000_000_000 ? 1 : 2) + 'B';
  } else if (abs >= 1_000_000) {
    body = '$' + (abs / 1_000_000).toFixed(abs >= 100_000_000 ? 1 : 2) + 'M';
  } else if (abs >= 1_000) {
    body = '$' + (abs / 1_000).toFixed(abs >= 100_000 ? 0 : 1) + 'k';
  } else {
    body = '$' + Math.round(abs).toLocaleString('en-US');
  }
  return sign + body;
}

export function formatMoneyExact(value: number): string {
  const sign = value < 0 ? '−' : '';
  return sign + '$' + Math.round(Math.abs(value)).toLocaleString('en-US');
}

export function formatKW(kw: number): string {
  if (!Number.isFinite(kw)) return '—';
  if (Math.abs(kw) >= 1_000_000) return (kw / 1_000_000).toFixed(2) + ' GW';
  if (Math.abs(kw) >= 10_000) return (kw / 1000).toFixed(1) + ' MW';
  if (Math.abs(kw) >= 1000) return (kw / 1000).toFixed(2) + ' MW';
  if (Math.abs(kw) >= 100) return Math.round(kw) + ' kW';
  return kw.toFixed(1) + ' kW';
}

export function formatMW(kw: number, digits = 2): string {
  return (kw / 1000).toFixed(digits) + ' MW';
}

export function formatKVA(kva: number): string {
  if (kva >= 1_000_000) return (kva / 1_000_000).toFixed(1) + ' GVA';
  if (kva >= 10_000) return (kva / 1000).toFixed(1) + ' MVA';
  if (kva >= 1000) return (kva / 1000).toFixed(2) + ' MVA';
  return Math.round(kva) + ' kVA';
}

export function formatNumber(value: number): string {
  return Math.round(value).toLocaleString('en-US');
}

export function formatPercent(value: number, digits = 1): string {
  return (value * 100).toFixed(digits) + '%';
}

export function formatPue(value: number): string {
  return value.toFixed(2);
}

export function formatWue(value: number): string {
  return value.toFixed(2) + ' L/kWh';
}

export function formatM3(value: number): string {
  if (value >= 1_000_000) return (value / 1_000_000).toFixed(2) + 'M m³/day';
  if (value >= 10_000) return Math.round(value).toLocaleString('en-US') + ' m³/day';
  if (value >= 100) return Math.round(value).toLocaleString('en-US') + ' m³/day';
  return value.toFixed(1) + ' m³/day';
}

export function formatTimer(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0s';
  if (seconds >= 60) {
    const m = Math.floor(seconds / 60);
    const s = Math.round(seconds % 60);
    return `${m}m ${s.toString().padStart(2, '0')}s`;
  }
  return seconds >= 10 ? Math.ceil(seconds) + 's' : seconds.toFixed(1) + 's';
}

export function formatMonthLabel(year: number, month: number): string {
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${names[((month % 12) + 12) % 12]} ${year}`;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function clamp01(value: number): number {
  return clamp(value, 0, 1);
}

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}
