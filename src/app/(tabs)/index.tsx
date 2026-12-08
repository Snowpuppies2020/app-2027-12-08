import { router } from 'expo-router';
import type { SQLiteDatabase } from 'expo-sqlite';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Badge, Button, Card, Chip, Empty, Row, Screen, Stat, T } from '@/components/ui';
import { useDbQuery } from '@/hooks/use-db-query';
import { useTheme } from '@/hooks/use-theme';
import { holdingMetrics, portfolioSummary, sortHoldings, type Holding, type SortKey } from '@/lib/calc';
import { pct, signedYen, yen } from '@/lib/format';
import { getSettings, insertSampleData, listHoldings } from '@/storage/db';

async function load(db: SQLiteDatabase) {
  const [holdings, settings] = await Promise.all([listHoldings(db), getSettings(db)]);
  return { holdings, taxRate: settings.taxRate };
}

const SORTS: { key: SortKey; label: string }[] = [
  { key: 'totalYield', label: '総合利回り順' },
  { key: 'dividendYield', label: '配当利回り順' },
  { key: 'code', label: 'コード順' },
];

export default function PortfolioScreen() {
  const t = useTheme();
  const { data, loaded, error, reload, db } = useDbQuery(load, { holdings: [] as Holding[], taxRate: 0.20315 });
  const [sort, setSort] = useState<SortKey>('totalYield');
  const summary = useMemo(() => portfolioSummary(data.holdings, data.taxRate), [data]);
  const sorted = useMemo(() => sortHoldings(data.holdings, sort), [data.holdings, sort]);

  return (
    <Screen>
      {error ? <T color={t.negative}>読み込みに失敗しました: {error}</T> : null}

      <Card>
        <T size={13} weight="700" secondary>
          ポートフォリオ（{summary.count}銘柄）
        </T>
        <Row style={{ rowGap: 12 }}>
          <Stat label="評価額" value={yen(summary.marketValue)} />
          <Stat
            label="含み損益"
            value={signedYen(summary.unrealizedPnL)}
            color={summary.unrealizedPnL >= 0 ? t.positive : t.negative}
          />
          <Stat label="年間配当（税引前）" value={yen(summary.annualDividend)} />
          <Stat label="年間配当（税引後）" value={yen(summary.annualDividendAfterTax)} />
          <Stat label="受取優待（年・円換算）" value={yen(summary.yuutaiValue)} color={t.yuutai} />
          <Stat label="総合利回り（配当＋優待）" value={pct(summary.totalYield)} color={t.accent} />
        </Row>
        <T size={12} secondary>
          月平均の受取見込み（税引後配当＋優待）: {yen((summary.annualDividendAfterTax + summary.yuutaiValue) / 12)}
        </T>
      </Card>

      <Button title="＋ 銘柄を追加" onPress={() => router.push('/holding/edit')} />

      {loaded && data.holdings.length === 0 ? (
        <Empty title="まだ銘柄がありません" body={'「＋ 銘柄を追加」で保有銘柄を登録するか、\nサンプルデータで操作を試せます。'}>
          <Button
            title="サンプルデータを入れる"
            variant="secondary"
            onPress={async () => {
              await insertSampleData(db);
              reload();
            }}
          />
        </Empty>
      ) : null}

      {data.holdings.length > 1 ? (
        <Row>
          {SORTS.map((s) => (
            <Chip key={s.key} label={s.label} selected={sort === s.key} onPress={() => setSort(s.key)} />
          ))}
        </Row>
      ) : null}

      {sorted.map((h) => (
        <HoldingRow key={h.id} h={h} taxRate={data.taxRate} />
      ))}
    </Screen>
  );
}

function HoldingRow({ h, taxRate }: { h: Holding; taxRate: number }) {
  const t = useTheme();
  const m = holdingMetrics(h, taxRate);
  const hasYuutai = h.yuutaiValue > 0 || h.yuutaiContent.length > 0;
  return (
    <Pressable onPress={() => router.push({ pathname: '/holding/[id]', params: { id: String(h.id) } })}>
      {({ pressed }) => (
        <Card style={{ opacity: pressed ? 0.7 : 1 }}>
          <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
            <View style={{ flexShrink: 1 }}>
              <T size={12} secondary>
                {h.code} ・ {h.shares.toLocaleString('ja-JP')}株{h.account === 'nisa' ? ' ・ NISA' : ''}
              </T>
              <T size={17} weight="700" numberOfLines={1}>
                {h.name || '（名称未設定）'}
              </T>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <T size={12} secondary>
                総合利回り
              </T>
              <T size={20} weight="800" color={t.accent}>
                {pct(m.totalYield)}
              </T>
            </View>
          </Row>
          <Row>
            <T size={13} secondary>
              配当 {pct(m.dividendYield)}（取得 {pct(m.yieldOnCost)}）
            </T>
            {hasYuutai ? (
              <T size={13} color={t.yuutai}>
                優待 {pct(m.yuutaiYield)}
              </T>
            ) : null}
            <T size={13} secondary>
              年 {yen(m.annualDividend)}
            </T>
          </Row>
          {hasYuutai ? (
            <Row>
              {m.yuutaiEligible ? (
                <Badge label="優待あり" color={t.yuutai} />
              ) : (
                <Badge label={`優待まで ${Math.max(0, h.yuutaiMinShares - h.shares)}株`} color={t.textSecondary} />
              )}
              <T size={12} secondary numberOfLines={1} style={{ flexShrink: 1 }}>
                {h.yuutaiContent}
              </T>
            </Row>
          ) : null}
        </Card>
      )}
    </Pressable>
  );
}
