import type { SQLiteDatabase } from 'expo-sqlite';
import * as WebBrowser from 'expo-web-browser';
import { Alert, Pressable, View } from 'react-native';

import { Badge, Card, Row, T } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { shortDate } from '@/lib/format';
import { isShareholderReturnNews } from '@/lib/rss';
import { deleteNews, markNewsRead, type NewsItem } from '@/storage/db';

export function NewsCard({
  item,
  db,
  onChanged,
  showHolding = true,
}: {
  item: NewsItem;
  db: SQLiteDatabase;
  onChanged: () => void;
  showHolding?: boolean;
}) {
  const t = useTheme();
  const sentimentColor = item.sentiment === 'pos' ? t.positive : item.sentiment === 'neg' ? t.negative : t.textSecondary;
  const sentimentLabel = item.sentiment === 'pos' ? '強気' : item.sentiment === 'neg' ? '弱気' : null;

  const open = async () => {
    if (!item.isRead) {
      await markNewsRead(db, item.id);
      onChanged();
    }
    if (item.url) {
      try {
        await WebBrowser.openBrowserAsync(item.url);
      } catch {
        Alert.alert('開けませんでした', 'オフラインのときは記事本文を開けません。見出しと要点は保存されています。');
      }
    }
  };

  const remove = () =>
    Alert.alert('このニュースを削除しますか？', item.title, [
      { text: 'キャンセル', style: 'cancel' },
      {
        text: '削除',
        style: 'destructive',
        onPress: async () => {
          await deleteNews(db, item.id);
          onChanged();
        },
      },
    ]);

  return (
    <Pressable onPress={open} onLongPress={remove} delayLongPress={400}>
      {({ pressed }) => (
        <Card style={{ opacity: pressed ? 0.7 : item.isRead ? 0.65 : 1 }}>
          <Row>
            {showHolding ? (
              <T size={12} weight="700" color={t.accent}>
                {item.holdingCode} {item.holdingName}
              </T>
            ) : null}
            {isShareholderReturnNews(item.title, item.summary) ? <Badge label="還元" color={t.yuutai} /> : null}
            {sentimentLabel ? <Badge label={sentimentLabel} color={sentimentColor} /> : null}
            {item.origin === 'manual' ? <Badge label="クリップ" color={t.info} /> : null}
            {!item.isRead ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: t.accent }} /> : null}
          </Row>
          <T size={15} weight={item.isRead ? '500' : '700'}>
            {item.title}
          </T>
          {item.summary ? (
            <T size={13} secondary>
              {item.summary}
            </T>
          ) : null}
          <T size={12} secondary>
            {[item.source, shortDate(item.publishedAt)].filter(Boolean).join(' ・ ')}
          </T>
        </Card>
      )}
    </Pressable>
  );
}
