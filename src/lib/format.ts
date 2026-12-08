export function yen(v: number): string {
  if (!Number.isFinite(v)) return '—';
  return `¥${Math.round(v).toLocaleString('ja-JP')}`;
}

export function signedYen(v: number): string {
  const s = yen(Math.abs(v));
  return v > 0 ? `+${s}` : v < 0 ? `−${s}` : s;
}

export function pct(v: number, digits = 2): string {
  if (!Number.isFinite(v)) return '—';
  return `${(v * 100).toFixed(digits)}%`;
}

export function shortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
}

export function monthsLabel(months: number[]): string {
  return months.length ? months.map((m) => `${m}月`).join('・') : '—';
}
