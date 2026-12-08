// RSS 解析のテスト。実行: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { decodeEntities, googleNewsSearchUrl, isShareholderReturnNews, parseRss } from '../src/lib/rss.ts';

const SAMPLE = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>"テスト" - Google ニュース</title>
<item>
  <title>テスト社、期末配当を増配 - 日本経済新聞</title>
  <link>https://news.google.com/rss/articles/abc?oc=5</link>
  <pubDate>Mon, 07 Dec 2026 06:00:00 GMT</pubDate>
  <description>&lt;a href="x"&gt;テスト社&lt;/a&gt;</description>
  <source url="https://www.nikkei.com">日本経済新聞</source>
</item>
<item>
  <title><![CDATA[株主優待を新設 &amp; 自社株買い]]></title>
  <link>https://example.com/2</link>
  <pubDate>invalid</pubDate>
</item>
<item><title>リンクなし</title></item>
</channel></rss>`;

test('item を取り出し、見出しから配信元を分離する', () => {
  const items = parseRss(SAMPLE);
  assert.equal(items.length, 2);
  assert.equal(items[0].title, 'テスト社、期末配当を増配');
  assert.equal(items[0].source, '日本経済新聞');
  assert.equal(items[0].url, 'https://news.google.com/rss/articles/abc?oc=5');
  assert.equal(items[0].publishedAt, '2026-12-07T06:00:00.000Z');
  assert.equal(items[1].title, '株主優待を新設 & 自社株買い');
  assert.ok(!Number.isNaN(new Date(items[1].publishedAt).getTime()));
});

test('壊れた入力でも例外を出さない', () => {
  assert.deepEqual(parseRss(''), []);
  assert.deepEqual(parseRss('<html>error</html>'), []);
  assert.deepEqual(parseRss('<item><title>a'), []);
});

test('URL とエンティティ', () => {
  assert.equal(
    googleNewsSearchUrl(' オリックス '),
    'https://news.google.com/rss/search?q=%E3%82%AA%E3%83%AA%E3%83%83%E3%82%AF%E3%82%B9&hl=ja&gl=JP&ceid=JP:ja',
  );
  assert.equal(decodeEntities('&lt;a&gt; &#12354; &#x3042; &unknown;'), '<a> あ あ &unknown;');
});

test('株主還元ニュースの判定', () => {
  assert.equal(isShareholderReturnNews('期末配当を増配'), true);
  assert.equal(isShareholderReturnNews('新製品を発表', '株主優待の拡充も'), true);
  assert.equal(isShareholderReturnNews('新製品を発表'), false);
});
