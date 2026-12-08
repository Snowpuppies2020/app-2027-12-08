/**
 * RSS でニュースを取得して端末内に保存する。
 * このアプリで通信を行うのはここだけ。設定で RSS が OFF の場合は何もしない。
 */
import type { SQLiteDatabase } from 'expo-sqlite';

import type { Holding } from '@/lib/calc';
import { googleNewsSearchUrl, parseRss } from '@/lib/rss';
import { getSettings, insertNews, pruneRssNews } from '@/storage/db';

export type SyncResult = { added: number; failed: string[]; skipped: boolean };

const TIMEOUT_MS = 10_000;
const PER_HOLDING = 15;

async function fetchText(url: string): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

export function queryFor(h: Holding): string {
  return h.newsQuery.trim() || h.name.trim() || h.code.trim();
}

export async function syncNews(db: SQLiteDatabase, holdings: Holding[]): Promise<SyncResult> {
  const settings = await getSettings(db);
  if (!settings.rssEnabled) return { added: 0, failed: [], skipped: true };

  let added = 0;
  const failed: string[] = [];
  for (const h of holdings) {
    const q = queryFor(h);
    if (!q) continue;
    try {
      const xml = await fetchText(googleNewsSearchUrl(q));
      const items = parseRss(xml).slice(0, PER_HOLDING);
      added += await insertNews(
        db,
        items.map((it) => ({
          holdingId: h.id,
          title: it.title,
          url: it.url,
          source: it.source,
          summary: '',
          sentiment: 'neutral' as const,
          origin: 'rss' as const,
          publishedAt: it.publishedAt,
        })),
      );
    } catch {
      failed.push(h.name || h.code);
    }
  }
  await pruneRssNews(db);
  return { added, failed, skipped: false };
}
