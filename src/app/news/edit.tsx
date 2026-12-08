import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform } from 'react-native';

import { Button, Card, Chip, Field, Row, Screen, SectionTitle, T } from '@/components/ui';
import type { Holding } from '@/lib/calc';
import { insertNews, listHoldings, type Sentiment } from '@/storage/db';

const SENTIMENTS: { key: Sentiment; label: string }[] = [
  { key: 'pos', label: '強気' },
  { key: 'neutral', label: '中立' },
  { key: 'neg', label: '弱気' },
];

export default function NewsEditScreen() {
  const db = useSQLiteContext();
  const params = useLocalSearchParams<{ holdingId?: string }>();
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [holdingId, setHoldingId] = useState<number | null>(params.holdingId ? Number(params.holdingId) : null);
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [source, setSource] = useState('');
  const [summary, setSummary] = useState('');
  const [sentiment, setSentiment] = useState<Sentiment>('neutral');

  useEffect(() => {
    listHoldings(db).then((list) => {
      setHoldings(list);
      setHoldingId((cur) => cur ?? list[0]?.id ?? null);
    });
  }, [db]);

  const save = async () => {
    if (holdingId == null) {
      Alert.alert('銘柄を選んでください');
      return;
    }
    if (!title.trim()) {
      Alert.alert('見出しを入力してください');
      return;
    }
    const cleanUrl = url.trim();
    if (cleanUrl && !/^https?:\/\//.test(cleanUrl)) {
      Alert.alert('URL は http:// または https:// で始めてください');
      return;
    }
    const added = await insertNews(db, [
      {
        holdingId,
        title,
        url: cleanUrl || null,
        source: source || '自分メモ',
        summary,
        sentiment,
        origin: 'manual',
        publishedAt: new Date().toISOString(),
      },
    ]);
    if (added === 0) {
      Alert.alert('同じ URL の記事がすでに登録されています');
      return;
    }
    router.back();
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <SectionTitle>銘柄</SectionTitle>
        {holdings.length === 0 ? <T secondary>先に保有タブで銘柄を登録してください。</T> : null}
        <Row>
          {holdings.map((h) => (
            <Chip key={h.id} label={h.name || h.code} selected={holdingId === h.id} onPress={() => setHoldingId(h.id)} />
          ))}
        </Row>
        <Card>
          <Field label="見出し" value={title} onChangeText={setTitle} placeholder="例: ○○、増配を発表" />
          <Field
            label="URL（任意）"
            value={url}
            onChangeText={setUrl}
            placeholder="https://..."
            keyboardType="url"
            hint="オンライン時にタップで開けます。オフラインでも見出しと要点は見られます。"
          />
          <Field label="配信元（任意）" value={source} onChangeText={setSource} placeholder="例: 適時開示、日経" />
          <Field label="要点メモ" value={summary} onChangeText={setSummary} multiline placeholder="配当・優待への影響など" />
          <T size={13} weight="600" secondary>
            自分の見方
          </T>
          <Row>
            {SENTIMENTS.map((s) => (
              <Chip key={s.key} label={s.label} selected={sentiment === s.key} onPress={() => setSentiment(s.key)} />
            ))}
          </Row>
        </Card>
        <Button title="保存" onPress={save} disabled={holdings.length === 0} />
      </Screen>
    </KeyboardAvoidingView>
  );
}
