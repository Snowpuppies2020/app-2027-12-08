import { router } from 'expo-router';
import type { SQLiteDatabase } from 'expo-sqlite';
import { useMemo, useState } from 'react';
import { Alert } from 'react-native';

import { NewsCard } from '@/components/news-list';
import { Button, Chip, Empty, Row, Screen, T } from '@/components/ui';
import { useDbQuery } from '@/hooks/use-db-query';
import type { Holding } from '@/lib/calc';
import { syncNews } from '@/lib/news-sync';
import { isShareholderReturnNews } from '@/lib/rss';
import { getSettings, listHoldings, listNews, type NewsItem } from '@/storage/db';

async function load(db: SQLiteDatabase) {
  const [news, holdings, settings] = await Promise.all([listNews(db), listHoldings(db), getSettings(db)]);
  return { news, holdings, rssEnabled: settings.rssEnabled };
}

export default function NewsScreen() {
  const { data, loaded, reload, db } = useDbQuery(load, {
    news: [] as NewsItem[],
    holdings: [] as Holding[],
    rssEnabled: false,
  });
  const [filter, setFilter] = useState<number | null>(null);
  const [returnsOnly, setReturnsOnly] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const shown = useMemo(
    () =>
      data.news.filter(
        (n) => (filter == null || n.holdingId === filter) && (!returnsOnly || isShareholderReturnNews(n.title, n.summary)),
      ),
    [data.news, filter, returnsOnly],
  );

  const sync = async () => {
    setSyncing(true);
    try {
      const targets = filter == null ? data.holdings : data.holdings.filter((h) => h.id === filter);
      const r = await syncNews(db, targets);
      await reload();
      if (r.failed.length > 0) {
        Alert.alert(
          `${r.added}件追加しました`,
          `取得できなかった銘柄: ${r.failed.join('、')}\nオフラインの場合は、接続後にもう一度お試しください。`,
        );
      } else {
        Alert.alert('更新しました', `${r.added}件の新しい記事を保存しました。`);
      }
    } finally {
      setSyncing(false);
    }
  };

  if (loaded && data.holdings.length === 0) {
    return (
      <Screen>
        <Empty title="銘柄がありません" body="保有タブで銘柄を登録すると、銘柄ごとにニュースを整理できます。" />
      </Screen>
    );
  }

  return (
    <Screen>
      <Row style={{ flexWrap: 'nowrap' }}>
        <Button
          title="＋ クリップ"
          onPress={() =>
            router.push({ pathname: '/news/edit', params: filter != null ? { holdingId: String(filter) } : {} })
          }
        />
        {data.rssEnabled ? (
          <Button title={syncing ? '取得中…' : 'RSSで更新'} variant="secondary" disabled={syncing} onPress={sync} />
        ) : null}
      </Row>
      {!data.rssEnabled ? (
        <T size={12} secondary>
          オフラインモード：通信は行いません。自動取得は「設定」タブで RSS を ON にすると使えます。
        </T>
      ) : null}

      <Row>
        <Chip label="すべて" selected={filter == null} onPress={() => setFilter(null)} />
        {data.holdings.map((h) => (
          <Chip key={h.id} label={h.name || h.code} selected={filter === h.id} onPress={() => setFilter(h.id)} />
        ))}
      </Row>
      <Row>
        <Chip label={returnsOnly ? '✓ 還元関連のみ' : '還元関連のみ'} selected={returnsOnly} onPress={() => setReturnsOnly(!returnsOnly)} />
        <T size={12} secondary>
          {shown.length}件 ・ 長押しで削除
        </T>
      </Row>

      {loaded && shown.length === 0 ? (
        <T secondary style={{ textAlign: 'center', marginTop: 24 }}>
          {returnsOnly ? '配当・優待に関するニュースはまだありません。' : 'ニュースはまだありません。「＋ クリップ」で追加できます。'}
        </T>
      ) : null}

      {shown.map((n) => (
        <NewsCard key={n.id} item={n} db={db} onChanged={reload} />
      ))}
    </Screen>
  );
}
