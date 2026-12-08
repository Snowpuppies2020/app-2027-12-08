/**
 * 端末内ストレージ（expo-sqlite）。保存と読み込みはすべてこのファイルに集約する。
 * データの形を変えるときは MIGRATIONS の末尾に追加する（既存の要素は書き換えない）。
 */
import type { SQLiteDatabase } from 'expo-sqlite';

import { DEFAULT_TAX_RATE, formatMonths, parseMonths, type Account, type Holding } from '@/lib/calc';

export const DATABASE_NAME = 'haitou-yuutai.db';

const MIGRATIONS: string[] = [
  // v1
  `
  CREATE TABLE IF NOT EXISTS holdings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL DEFAULT '',
    name TEXT NOT NULL DEFAULT '',
    shares INTEGER NOT NULL DEFAULT 0,
    avg_cost REAL NOT NULL DEFAULT 0,
    price REAL NOT NULL DEFAULT 0,
    dps REAL NOT NULL DEFAULT 0,
    dividend_months TEXT NOT NULL DEFAULT '',
    account TEXT NOT NULL DEFAULT 'tokutei',
    yuutai_content TEXT NOT NULL DEFAULT '',
    yuutai_value REAL NOT NULL DEFAULT 0,
    yuutai_min_shares INTEGER NOT NULL DEFAULT 100,
    yuutai_months TEXT NOT NULL DEFAULT '',
    news_query TEXT NOT NULL DEFAULT '',
    memo TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL DEFAULT ''
  );
  CREATE TABLE IF NOT EXISTS news (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    holding_id INTEGER NOT NULL REFERENCES holdings(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    url TEXT,
    source TEXT NOT NULL DEFAULT '',
    summary TEXT NOT NULL DEFAULT '',
    sentiment TEXT NOT NULL DEFAULT 'neutral',
    origin TEXT NOT NULL DEFAULT 'manual',
    is_read INTEGER NOT NULL DEFAULT 0,
    published_at TEXT NOT NULL
  );
  CREATE UNIQUE INDEX IF NOT EXISTS news_holding_url ON news(holding_id, url);
  CREATE INDEX IF NOT EXISTS news_published ON news(published_at DESC);
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );
  `,
];

/** SQLiteProvider の onInit から呼ぶ。PRAGMA user_version で未適用のマイグレーションだけ流す */
export async function migrate(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  while (version < MIGRATIONS.length) {
    const sql = MIGRATIONS[version];
    await db.withTransactionAsync(async () => {
      await db.execAsync(sql);
    });
    version += 1;
    await db.execAsync(`PRAGMA user_version = ${version}`);
  }
}

// ---------- holdings ----------

type HoldingRow = {
  id: number;
  code: string | null;
  name: string | null;
  shares: number | null;
  avg_cost: number | null;
  price: number | null;
  dps: number | null;
  dividend_months: string | null;
  account: string | null;
  yuutai_content: string | null;
  yuutai_value: number | null;
  yuutai_min_shares: number | null;
  yuutai_months: string | null;
  news_query: string | null;
  memo: string | null;
  updated_at: string | null;
};

/** 古いデータや欠けた値でも落ちないよう、すべての列に既定値を入れて変換する */
function toHolding(r: HoldingRow): Holding {
  const num = (v: number | null | undefined) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  return {
    id: r.id,
    code: r.code ?? '',
    name: r.name ?? '',
    shares: num(r.shares),
    avgCost: num(r.avg_cost),
    price: num(r.price),
    dps: num(r.dps),
    dividendMonths: parseMonths(r.dividend_months ?? ''),
    account: (r.account === 'nisa' ? 'nisa' : 'tokutei') as Account,
    yuutaiContent: r.yuutai_content ?? '',
    yuutaiValue: num(r.yuutai_value),
    yuutaiMinShares: num(r.yuutai_min_shares) || 100,
    yuutaiMonths: parseMonths(r.yuutai_months ?? ''),
    newsQuery: r.news_query ?? '',
    memo: r.memo ?? '',
    updatedAt: r.updated_at ?? '',
  };
}

export async function listHoldings(db: SQLiteDatabase): Promise<Holding[]> {
  const rows = await db.getAllAsync<HoldingRow>('SELECT * FROM holdings ORDER BY code, id');
  return rows.map(toHolding);
}

export async function getHolding(db: SQLiteDatabase, id: number): Promise<Holding | null> {
  const row = await db.getFirstAsync<HoldingRow>('SELECT * FROM holdings WHERE id = ?', id);
  return row ? toHolding(row) : null;
}

export type HoldingInput = Omit<Holding, 'id' | 'updatedAt'>;

function holdingParams(h: HoldingInput) {
  return [
    h.code.trim(),
    h.name.trim(),
    Math.max(0, Math.round(h.shares)),
    h.avgCost,
    h.price,
    h.dps,
    formatMonths(h.dividendMonths),
    h.account,
    h.yuutaiContent.trim(),
    h.yuutaiValue,
    Math.max(1, Math.round(h.yuutaiMinShares)),
    formatMonths(h.yuutaiMonths),
    h.newsQuery.trim(),
    h.memo,
    new Date().toISOString(),
  ];
}

export async function insertHolding(db: SQLiteDatabase, h: HoldingInput): Promise<number> {
  const res = await db.runAsync(
    `INSERT INTO holdings (code, name, shares, avg_cost, price, dps, dividend_months, account,
      yuutai_content, yuutai_value, yuutai_min_shares, yuutai_months, news_query, memo, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    holdingParams(h),
  );
  return res.lastInsertRowId;
}

export async function updateHolding(db: SQLiteDatabase, id: number, h: HoldingInput): Promise<void> {
  await db.runAsync(
    `UPDATE holdings SET code = ?, name = ?, shares = ?, avg_cost = ?, price = ?, dps = ?,
      dividend_months = ?, account = ?, yuutai_content = ?, yuutai_value = ?, yuutai_min_shares = ?,
      yuutai_months = ?, news_query = ?, memo = ?, updated_at = ?
     WHERE id = ?`,
    [...holdingParams(h), id],
  );
}

export async function deleteHolding(db: SQLiteDatabase, id: number): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM news WHERE holding_id = ?', id);
    await db.runAsync('DELETE FROM holdings WHERE id = ?', id);
  });
}

// ---------- news ----------

export type Sentiment = 'pos' | 'neutral' | 'neg';

export type NewsItem = {
  id: number;
  holdingId: number;
  holdingName: string;
  holdingCode: string;
  title: string;
  url: string | null;
  source: string;
  summary: string;
  sentiment: Sentiment;
  origin: 'manual' | 'rss';
  isRead: boolean;
  publishedAt: string;
};

type NewsRow = {
  id: number;
  holding_id: number;
  holding_name: string | null;
  holding_code: string | null;
  title: string;
  url: string | null;
  source: string | null;
  summary: string | null;
  sentiment: string | null;
  origin: string | null;
  is_read: number | null;
  published_at: string | null;
};

function toNews(r: NewsRow): NewsItem {
  return {
    id: r.id,
    holdingId: r.holding_id,
    holdingName: r.holding_name ?? '',
    holdingCode: r.holding_code ?? '',
    title: r.title ?? '',
    url: r.url,
    source: r.source ?? '',
    summary: r.summary ?? '',
    sentiment: r.sentiment === 'pos' || r.sentiment === 'neg' ? r.sentiment : 'neutral',
    origin: r.origin === 'rss' ? 'rss' : 'manual',
    isRead: r.is_read === 1,
    publishedAt: r.published_at ?? '',
  };
}

export async function listNews(db: SQLiteDatabase, holdingId?: number, limit = 300): Promise<NewsItem[]> {
  const where = holdingId != null ? 'WHERE n.holding_id = ?' : '';
  const params: (number | string)[] = holdingId != null ? [holdingId, limit] : [limit];
  const rows = await db.getAllAsync<NewsRow>(
    `SELECT n.*, h.name AS holding_name, h.code AS holding_code
     FROM news n LEFT JOIN holdings h ON h.id = n.holding_id
     ${where}
     ORDER BY n.published_at DESC, n.id DESC
     LIMIT ?`,
    params,
  );
  return rows.map(toNews);
}

export type NewsInput = {
  holdingId: number;
  title: string;
  url: string | null;
  source: string;
  summary: string;
  sentiment: Sentiment;
  origin: 'manual' | 'rss';
  publishedAt: string;
};

/** 同じ銘柄・同じ URL の記事は重複登録しない。追加された件数を返す */
export async function insertNews(db: SQLiteDatabase, items: NewsInput[]): Promise<number> {
  let added = 0;
  await db.withTransactionAsync(async () => {
    for (const n of items) {
      const res = await db.runAsync(
        `INSERT OR IGNORE INTO news (holding_id, title, url, source, summary, sentiment, origin, is_read, published_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`,
        [n.holdingId, n.title.trim(), n.url?.trim() || null, n.source.trim(), n.summary, n.sentiment, n.origin, n.publishedAt],
      );
      added += res.changes;
    }
  });
  return added;
}

export async function markNewsRead(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('UPDATE news SET is_read = 1 WHERE id = ?', id);
}

export async function deleteNews(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM news WHERE id = ?', id);
}

/** RSS 由来の古い記事を銘柄ごとに keep 件まで残して削除する（手動クリップは消さない） */
export async function pruneRssNews(db: SQLiteDatabase, keep = 30): Promise<void> {
  await db.runAsync(
    `DELETE FROM news WHERE origin = 'rss' AND id NOT IN (
       SELECT id FROM (
         SELECT id, ROW_NUMBER() OVER (PARTITION BY holding_id ORDER BY published_at DESC) AS rn
         FROM news WHERE origin = 'rss'
       ) WHERE rn <= ?
     )`,
    keep,
  );
}

// ---------- settings ----------

export type Settings = { rssEnabled: boolean; taxRate: number };

export async function getSettings(db: SQLiteDatabase): Promise<Settings> {
  const rows = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM settings');
  const map = new Map(rows.map((r) => [r.key, r.value]));
  const tax = Number(map.get('tax_rate'));
  return {
    rssEnabled: map.get('rss_enabled') === '1',
    taxRate: Number.isFinite(tax) && tax >= 0 && tax < 1 ? tax : DEFAULT_TAX_RATE,
  };
}

export async function setSetting(db: SQLiteDatabase, key: 'rss_enabled' | 'tax_rate', value: string): Promise<void> {
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key,
    value,
  );
}

// ---------- maintenance ----------

export async function deleteAllData(db: SQLiteDatabase): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.execAsync('DELETE FROM news; DELETE FROM holdings; DELETE FROM settings;');
  });
}

/** 動作確認用のサンプル。株価・配当・優待は例示用の値で、実際の数値ではない */
export async function insertSampleData(db: SQLiteDatabase): Promise<void> {
  const base: Omit<HoldingInput, 'code' | 'name'> = {
    shares: 100,
    avgCost: 0,
    price: 0,
    dps: 0,
    dividendMonths: [],
    account: 'tokutei',
    yuutaiContent: '',
    yuutaiValue: 0,
    yuutaiMinShares: 100,
    yuutaiMonths: [],
    newsQuery: '',
    memo: 'サンプル（例示用の値）。実際の株価・配当に書き換えてください。',
  };
  const samples: HoldingInput[] = [
    { ...base, code: '1001', name: 'サンプル商事', avgCost: 2400, price: 2800, dps: 110, dividendMonths: [3, 9] },
    {
      ...base,
      code: '1002',
      name: 'サンプル食品',
      shares: 100,
      avgCost: 1800,
      price: 1950,
      dps: 40,
      dividendMonths: [6, 12],
      yuutaiContent: '自社製品詰め合わせ 3,000円相当',
      yuutaiValue: 3000,
      yuutaiMonths: [6, 12],
      account: 'nisa',
    },
    {
      ...base,
      code: '1003',
      name: 'サンプルリース',
      shares: 200,
      avgCost: 1000,
      price: 1000,
      dps: 40,
      dividendMonths: [3, 9],
      yuutaiContent: 'カタログギフト 5,000円相当（3年以上保有で増額）',
      yuutaiValue: 5000,
      yuutaiMinShares: 100,
      yuutaiMonths: [3],
    },
  ];
  const now = Date.now();
  await db.withTransactionAsync(async () => {
    for (const [i, s] of samples.entries()) {
      const id = await insertHolding(db, s);
      await db.runAsync(
        `INSERT INTO news (holding_id, title, url, source, summary, sentiment, origin, is_read, published_at)
         VALUES (?, ?, NULL, '自分メモ', ?, ?, 'manual', 0, ?)`,
        [
          id,
          i === 1 ? `${s.name}、株主優待の内容を拡充` : `${s.name}、通期の増配を発表`,
          'サンプルのクリップです。自分で読んだ記事の要点をここに書きます。',
          'pos',
          new Date(now - i * 86400000).toISOString(),
        ],
      );
    }
  });
}
