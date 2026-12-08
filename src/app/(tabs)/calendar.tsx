import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, View } from 'react-native';

import { Badge, Card, Empty, Row, Screen, T } from '@/components/ui';
import { useDbQuery } from '@/hooks/use-db-query';
import { useTheme } from '@/hooks/use-theme';
import { rightsCalendar, type Holding } from '@/lib/calc';
import { yen } from '@/lib/format';
import { listHoldings } from '@/storage/db';

export default function CalendarScreen() {
  const t = useTheme();
  const { data: holdings, loaded } = useDbQuery(listHoldings, [] as Holding[]);
  const thisMonth = new Date().getMonth() + 1;
  const buckets = useMemo(() => rightsCalendar(holdings, thisMonth), [holdings, thisMonth]);
  const yearTotal = buckets.reduce((s, b) => s + b.dividendTotal, 0);

  if (loaded && holdings.length === 0) {
    return (
      <Screen>
        <Empty title="銘柄がありません" body="保有タブで銘柄を登録すると、権利確定月がここに並びます。" />
      </Screen>
    );
  }

  return (
    <Screen>
      <T size={13} secondary>
        今月から12か月分。金額は年間配当を権利確定月の数で割った税引前の見込みです（実際の入金は確定から約2〜3か月後）。
      </T>
      <T size={14} weight="700">
        12か月の配当見込み合計: {yen(yearTotal)}
      </T>
      {buckets.map((b) => {
        const isNow = b.month === thisMonth;
        return (
          <Card key={b.month} style={isNow ? { borderWidth: 2, borderColor: t.accent } : undefined}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T size={18} weight="800" color={isNow ? t.accent : undefined}>
                {b.month}月{isNow ? '（今月）' : ''}
              </T>
              {b.dividendTotal > 0 ? (
                <T size={14} weight="700">
                  配当 {yen(b.dividendTotal)}
                </T>
              ) : null}
            </Row>
            {b.entries.length === 0 ? (
              <T size={13} secondary>
                権利確定なし
              </T>
            ) : (
              b.entries.map((e) => (
                <Pressable
                  key={e.holding.id}
                  onPress={() => router.push({ pathname: '/holding/[id]', params: { id: String(e.holding.id) } })}>
                  <View style={{ gap: 2, paddingVertical: 4 }}>
                    <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
                      <T size={15} weight="600" numberOfLines={1} style={{ flexShrink: 1 }}>
                        {e.holding.code} {e.holding.name}
                      </T>
                      {e.hasDividend ? <T size={14}>{yen(e.dividend)}</T> : null}
                    </Row>
                    <Row>
                      {e.hasDividend ? <Badge label="配当" color={t.info} /> : null}
                      {e.hasYuutai ? (
                        <Badge label={e.yuutaiEligible ? '優待' : '優待（株数不足）'} color={e.yuutaiEligible ? t.yuutai : t.textSecondary} />
                      ) : null}
                      {e.hasYuutai && e.holding.yuutaiContent ? (
                        <T size={12} secondary numberOfLines={1} style={{ flexShrink: 1 }}>
                          {e.holding.yuutaiContent}
                        </T>
                      ) : null}
                    </Row>
                  </View>
                </Pressable>
              ))
            )}
          </Card>
        );
      })}
    </Screen>
  );
}
