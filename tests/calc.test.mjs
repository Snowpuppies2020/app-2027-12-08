// 計算ロジックのテスト（SPEC.md「6. 完成の判定方法」に対応）。実行: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  holdingMetrics,
  parseMonths,
  parseNumber,
  portfolioSummary,
  rightsCalendar,
  sortHoldings,
} from '../src/lib/calc.ts';

const base = {
  id: 1,
  code: '1001',
  name: 'テスト',
  shares: 100,
  avgCost: 800,
  price: 1000,
  dps: 40,
  dividendMonths: [3, 9],
  account: 'tokutei',
  yuutaiContent: 'QUOカード',
  yuutaiValue: 2000,
  yuutaiMinShares: 100,
  yuutaiMonths: [3],
  newsQuery: '',
  memo: '',
  updatedAt: '',
};

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test('SPEC の判定例: 配当4%・優待2%・総合6%', () => {
  const m = holdingMetrics(base);
  close(m.dividendYield, 0.04);
  close(m.yuutaiYield, 0.02);
  close(m.totalYield, 0.06);
  close(m.yieldOnCost, 0.05);
  assert.equal(m.yuutaiEligible, true);
  close(m.annualDividend, 4000);
  close(m.annualDividendAfterTax, 4000 * (1 - 0.20315));
});

test('NISA は非課税', () => {
  close(holdingMetrics({ ...base, account: 'nisa' }).annualDividendAfterTax, 4000);
});

test('株数不足なら優待は受け取れず、合計にも入らない', () => {
  const h = { ...base, shares: 50 };
  assert.equal(holdingMetrics(h).yuutaiEligible, false);
  assert.equal(portfolioSummary([h]).yuutaiValue, 0);
});

test('株価0でも NaN/Infinity にならない', () => {
  const m = holdingMetrics({ ...base, price: 0, avgCost: 0 });
  assert.equal(m.dividendYield, 0);
  assert.equal(m.yuutaiYield, 0);
  assert.equal(m.yieldOnCost, 0);
});

test('ポートフォリオ合計と利回り', () => {
  const s = portfolioSummary([base, { ...base, id: 2, yuutaiValue: 0, yuutaiContent: '' }]);
  close(s.marketValue, 200000);
  close(s.annualDividend, 8000);
  close(s.yuutaiValue, 2000);
  close(s.totalYield, 10000 / 200000);
});

test('カレンダー: 3,9月の配当は各月に半分ずつ、優待は3月のみ', () => {
  const cal = rightsCalendar([base], 1);
  assert.equal(cal.length, 12);
  assert.equal(cal[0].month, 1);
  const mar = cal.find((b) => b.month === 3);
  const sep = cal.find((b) => b.month === 9);
  close(mar.dividendTotal, 2000);
  close(sep.dividendTotal, 2000);
  assert.equal(mar.entries[0].hasYuutai, true);
  assert.equal(sep.entries[0].hasYuutai, false);
  assert.equal(cal.find((b) => b.month === 4).entries.length, 0);
});

test('カレンダーは開始月から12か月並ぶ', () => {
  const cal = rightsCalendar([], 11);
  assert.deepEqual(
    cal.map((b) => b.month),
    [11, 12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  );
});

test('月と数値の入力を解釈する', () => {
  assert.deepEqual(parseMonths('3, 9'), [3, 9]);
  assert.deepEqual(parseMonths('９月・３月'), [3, 9]);
  assert.deepEqual(parseMonths('3、3、13、0'), [3]);
  assert.equal(parseNumber('1,234'), 1234);
  assert.equal(parseNumber('１２．５'), 12.5);
  assert.equal(parseNumber('100株'), 100);
  assert.equal(parseNumber('abc'), 0);
});

test('並べ替え', () => {
  const a = { ...base, id: 1, code: '2000', dps: 10 };
  const b = { ...base, id: 2, code: '1000', dps: 50 };
  assert.deepEqual(sortHoldings([a, b], 'dividendYield').map((h) => h.id), [2, 1]);
  assert.deepEqual(sortHoldings([a, b], 'code').map((h) => h.id), [2, 1]);
});
