/**
 * 配当・優待の計算ロジック（純粋関数）。
 * 計算式は SPEC.md「5. 計算式」に対応する。変更したら npm test を実行すること。
 */

export type Account = 'tokutei' | 'nisa';

export type Holding = {
  id: number;
  code: string;
  name: string;
  shares: number;
  avgCost: number;
  price: number;
  dps: number;
  dividendMonths: number[];
  account: Account;
  yuutaiContent: string;
  yuutaiValue: number;
  yuutaiMinShares: number;
  yuutaiMonths: number[];
  newsQuery: string;
  memo: string;
  updatedAt: string;
};

export type HoldingMetrics = {
  marketValue: number;
  costBasis: number;
  unrealizedPnL: number;
  annualDividend: number;
  annualDividendAfterTax: number;
  dividendYield: number;
  yieldOnCost: number;
  yuutaiEligible: boolean;
  yuutaiYield: number;
  totalYield: number;
  /** 優待を受け取れる場合のみ計上する年間価値 */
  yuutaiValueReceived: number;
};

export const DEFAULT_TAX_RATE = 0.20315;

const safeDiv = (a: number, b: number) => (b > 0 && Number.isFinite(a) ? a / b : 0);

export function holdingMetrics(h: Holding, taxRate: number = DEFAULT_TAX_RATE): HoldingMetrics {
  const marketValue = h.shares * h.price;
  const costBasis = h.shares * h.avgCost;
  const annualDividend = h.shares * h.dps;
  const tax = h.account === 'nisa' ? 0 : taxRate;
  const hasYuutai = h.yuutaiValue > 0 || h.yuutaiContent.trim().length > 0;
  const yuutaiEligible = hasYuutai && h.shares >= Math.max(1, h.yuutaiMinShares);
  const dividendYield = safeDiv(h.dps, h.price);
  const yuutaiYield = safeDiv(h.yuutaiValue, h.price * Math.max(1, h.yuutaiMinShares));
  return {
    marketValue,
    costBasis,
    unrealizedPnL: marketValue - costBasis,
    annualDividend,
    annualDividendAfterTax: annualDividend * (1 - tax),
    dividendYield,
    yieldOnCost: safeDiv(h.dps, h.avgCost),
    yuutaiEligible,
    yuutaiYield,
    totalYield: dividendYield + yuutaiYield,
    yuutaiValueReceived: yuutaiEligible ? h.yuutaiValue : 0,
  };
}

export type PortfolioSummary = {
  marketValue: number;
  costBasis: number;
  unrealizedPnL: number;
  annualDividend: number;
  annualDividendAfterTax: number;
  yuutaiValue: number;
  /** 評価額に対する（税引前配当＋受取優待）の利回り */
  totalYield: number;
  dividendYield: number;
  count: number;
};

export function portfolioSummary(holdings: Holding[], taxRate: number = DEFAULT_TAX_RATE): PortfolioSummary {
  const s = holdings.reduce(
    (acc, h) => {
      const m = holdingMetrics(h, taxRate);
      acc.marketValue += m.marketValue;
      acc.costBasis += m.costBasis;
      acc.annualDividend += m.annualDividend;
      acc.annualDividendAfterTax += m.annualDividendAfterTax;
      acc.yuutaiValue += m.yuutaiValueReceived;
      return acc;
    },
    { marketValue: 0, costBasis: 0, annualDividend: 0, annualDividendAfterTax: 0, yuutaiValue: 0 },
  );
  return {
    ...s,
    unrealizedPnL: s.marketValue - s.costBasis,
    dividendYield: safeDiv(s.annualDividend, s.marketValue),
    totalYield: safeDiv(s.annualDividend + s.yuutaiValue, s.marketValue),
    count: holdings.length,
  };
}

export type MonthEntry = {
  holding: Holding;
  /** その月に権利確定する配当の見込み額（税引前、年間配当を確定月数で均等割り） */
  dividend: number;
  hasDividend: boolean;
  hasYuutai: boolean;
  yuutaiEligible: boolean;
};

export type MonthBucket = { month: number; entries: MonthEntry[]; dividendTotal: number };

/** 1〜12月の権利確定カレンダーを作る。startMonth から順に12か月並べる */
export function rightsCalendar(holdings: Holding[], startMonth = 1): MonthBucket[] {
  const buckets: MonthBucket[] = [];
  for (let i = 0; i < 12; i++) {
    const month = ((startMonth - 1 + i) % 12) + 1;
    const entries: MonthEntry[] = [];
    for (const h of holdings) {
      const hasDividend = h.dividendMonths.includes(month) && h.dps > 0;
      const hasYuutai = h.yuutaiMonths.includes(month);
      if (!hasDividend && !hasYuutai) continue;
      const dividend = hasDividend ? (h.shares * h.dps) / h.dividendMonths.length : 0;
      entries.push({
        holding: h,
        dividend,
        hasDividend,
        hasYuutai,
        yuutaiEligible: holdingMetrics(h).yuutaiEligible,
      });
    }
    entries.sort((a, b) => b.dividend - a.dividend);
    buckets.push({ month, entries, dividendTotal: entries.reduce((s, e) => s + e.dividend, 0) });
  }
  return buckets;
}

/** "3, 9" や "３・９月" のような入力を [3, 9] にする */
export function parseMonths(input: string): number[] {
  const normalized = toHalfWidth(input);
  const nums = normalized.match(/\d+/g) ?? [];
  const set = new Set<number>();
  for (const n of nums) {
    const v = Number(n);
    if (v >= 1 && v <= 12) set.add(v);
  }
  return [...set].sort((a, b) => a - b);
}

export function formatMonths(months: number[]): string {
  return months.join(',');
}

/** 全角数字・記号を半角にする（日本語キーボード入力対策） */
export function toHalfWidth(s: string): string {
  return s
    .replace(/[０-９．，－]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/、/g, ',');
}

/** 数値入力を解釈する。カンマ・全角・空白を許容し、解釈できなければ 0 */
export function parseNumber(input: string): number {
  const v = Number(toHalfWidth(input).replace(/[,\s円株]/g, ''));
  return Number.isFinite(v) ? v : 0;
}

export type SortKey = 'totalYield' | 'dividendYield' | 'code';

export function sortHoldings(holdings: Holding[], key: SortKey): Holding[] {
  const copy = [...holdings];
  if (key === 'code') return copy.sort((a, b) => a.code.localeCompare(b.code));
  return copy.sort((a, b) => holdingMetrics(b)[key] - holdingMetrics(a)[key]);
}
