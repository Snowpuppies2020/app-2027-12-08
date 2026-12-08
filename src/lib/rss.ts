/**
 * RSS（Google ニュース検索）の URL 生成と XML 解析。
 * 通信そのものは src/lib/news-sync.ts が、設定で RSS が ON のときだけ行う。
 * 変更したら npm test を実行すること。
 */

export type RssItem = {
  title: string;
  url: string;
  source: string;
  publishedAt: string; // ISO
};

export function googleNewsSearchUrl(query: string): string {
  const q = encodeURIComponent(query.trim());
  return `https://news.google.com/rss/search?q=${q}&hl=ja&gl=JP&ceid=JP:ja`;
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, body: string) => {
    if (body[0] === '#') {
      const code = body[1] === 'x' || body[1] === 'X' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[body.toLowerCase()] ?? m;
  });
}

function tag(block: string, name: string): string {
  const re = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i');
  const m = block.match(re);
  if (!m) return '';
  let v = m[1].trim();
  const cdata = v.match(/^<!\[CDATA\[([\s\S]*?)\]\]>$/);
  if (cdata) v = cdata[1];
  return decodeEntities(v).replace(/<[^>]+>/g, '').trim();
}

/** RSS 2.0 の <item> を取り出す。壊れた XML でも例外を出さず、読めた分だけ返す */
export function parseRss(xml: string): RssItem[] {
  const items: RssItem[] = [];
  const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) ?? [];
  for (const block of blocks) {
    let title = tag(block, 'title');
    const url = tag(block, 'link');
    let source = tag(block, 'source');
    if (!title || !/^https?:\/\//.test(url)) continue;
    // Google ニュースの見出しは「見出し - 配信元」形式
    const suffix = title.match(/\s-\s([^-]+)$/);
    if (suffix) {
      if (!source) source = suffix[1].trim();
      if (suffix[1].trim() === source) title = title.slice(0, suffix.index).trim();
    }
    const pub = new Date(tag(block, 'pubDate'));
    items.push({
      title,
      url,
      source,
      publishedAt: Number.isNaN(pub.getTime()) ? new Date().toISOString() : pub.toISOString(),
    });
  }
  return items;
}

const SHAREHOLDER_RETURN = /配当|増配|減配|無配|復配|優待|株主還元|自社株買い|自己株式取得|DOE|配当性向/;

/** 配当・優待など株主還元に関する記事か */
export function isShareholderReturnNews(title: string, summary = ''): boolean {
  return SHAREHOLDER_RETURN.test(title) || SHAREHOLDER_RETURN.test(summary);
}
