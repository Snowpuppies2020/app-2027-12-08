import { router, Stack, useLocalSearchParams } from 'expo-router';
import type { SQLiteDatabase } from 'expo-sqlite';
import { useCallback } from 'react';
import { Alert } from 'react-native';

import { NewsCard } from '@/components/news-list';
import { Button, Card, Row, Screen, SectionTitle, Stat, T } from '@/components/ui';
import { useDbQuery } from '@/hooks/use-db-query';
import { useTheme } from '@/hooks/use-theme';
import { holdingMetrics } from '@/lib/calc';
import { monthsLabel, pct, signedYen, yen } from '@/lib/format';
import { deleteHolding, getHolding, getSettings, listNews } from '@/storage/db';

export default function HoldingDetailScreen() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const holdingId = Number(id);
  const loader = useCallback(
    async (db: SQLiteDatabase) => {
      const [holding, news, settings] = await Promise.all([
        getHolding(db, holdingId),
        listNews(db, holdingId),
        getSettings(db),
      ]);
      return { holding, news, taxRate: settings.taxRate };
    },
    [holdingId],
  );
  const { data, loaded, reload, db } = useDbQuery(loader, { holding: null, news: [], taxRate: 0.20315 });
  const h = data.holding;

  if (!h) {
    return <Screen>{loaded ? <T secondary>この銘柄は見つかりませんでした。</T> : null}</Screen>;
  }

  const m = holdingMetrics(h, data.taxRate);
  const hasYuutai = h.yuutaiValue > 0 || h.yuutaiContent.length > 0;

  const remove = () =>
    Alert.alert(`${h.name} を削除しますか？`, 'この銘柄のニュースも一緒に削除されます。', [
      { text: 'キャンセル', style: 'cancel' },
      {
        text: '削除',
        style: 'destructive',
        onPress: async () => {
          await deleteHolding(db, h.id);
          router.back();
        },
      },
    ]);

  return (
    <Screen>
      <Stack.Screen options={{ title: `${h.code} ${h.name}` }} />

      <Card>
        <Row style={{ rowGap: 12 }}>
          <Stat label="配当利回り" value={pct(m.dividendYield)} color={t.info} />
          <Stat label="取得利回り（YOC）" value={pct(m.yieldOnCost)} />
          <Stat label="優待利回り" value={hasYuutai ? pct(m.yuutaiYield) : '—'} color={t.yuutai} />
          <Stat label="総合利回り" value={pct(m.totalYield)} color={t.accent} />
        </Row>
      </Card>

      <Card>
        <Row style={{ rowGap: 12 }}>
          <Stat label="保有株数" value={`${h.shares.toLocaleString('ja-JP')}株`} />
          <Stat label="口座" value={h.account === 'nisa' ? 'NISA（非課税）' : '特定口座'} />
          <Stat label="現在株価" value={yen(h.price)} />
          <Stat label="平均取得単価" value={yen(h.avgCost)} />
          <Stat label="評価額" value={yen(m.marketValue)} />
          <Stat label="含み損益" value={signedYen(m.unrealizedPnL)} color={m.unrealizedPnL >= 0 ? t.positive : t.negative} />
        </Row>
      </Card>

      <SectionTitle>配当</SectionTitle>
      <Card>
        <Row style={{ rowGap: 12 }}>
          <Stat label="1株配当（年）" value={yen(h.dps)} />
          <Stat label="権利確定月" value={monthsLabel(h.dividendMonths)} />
          <Stat label="年間配当（税引前）" value={yen(m.annualDividend)} />
          <Stat label="年間配当（税引後）" value={yen(m.annualDividendAfterTax)} />
        </Row>
      </Card>

      <SectionTitle>株主優待</SectionTitle>
      <Card>
        {hasYuutai ? (
          <>
            <T size={15} weight="600">
              {h.yuutaiContent || '（内容未入力）'}
            </T>
            <Row style={{ rowGap: 12 }}>
              <Stat label="年間価値（円換算）" value={yen(h.yuutaiValue)} />
              <Stat label="権利確定月" value={monthsLabel(h.yuutaiMonths)} />
              <Stat label="必要株数" value={`${h.yuutaiMinShares.toLocaleString('ja-JP')}株`} />
              <Stat
                label="受け取り"
                value={m.yuutaiEligible ? '対象' : `あと${h.yuutaiMinShares - h.shares}株`}
                color={m.yuutaiEligible ? t.positive : t.negative}
              />
            </Row>
          </>
        ) : (
          <T secondary>優待は登録されていません。</T>
        )}
      </Card>

      {h.memo ? (
        <>
          <SectionTitle>メモ</SectionTitle>
          <Card>
            <T>{h.memo}</T>
          </Card>
        </>
      ) : null}

      <Row style={{ flexWrap: 'nowrap' }}>
        <Button title="編集" onPress={() => router.push({ pathname: '/holding/edit', params: { id: String(h.id) } })} />
        <Button title="削除" variant="danger" onPress={remove} />
      </Row>

      <SectionTitle>この銘柄のニュース（{data.news.length}件）</SectionTitle>
      <Button
        title="＋ ニュースをクリップ"
        variant="secondary"
        onPress={() => router.push({ pathname: '/news/edit', params: { holdingId: String(h.id) } })}
      />
      {data.news.map((n) => (
        <NewsCard key={n.id} item={n} db={db} onChanged={reload} showHolding={false} />
      ))}
    </Screen>
  );
}
