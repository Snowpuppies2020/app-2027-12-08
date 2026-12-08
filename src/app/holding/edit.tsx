import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform } from 'react-native';

import { Button, Card, Chip, Field, Row, Screen, SectionTitle, T } from '@/components/ui';
import { holdingMetrics, parseMonths, parseNumber, type Account, type Holding } from '@/lib/calc';
import { pct } from '@/lib/format';
import { getHolding, insertHolding, updateHolding, type HoldingInput } from '@/storage/db';

type Form = {
  code: string;
  name: string;
  shares: string;
  avgCost: string;
  price: string;
  dps: string;
  dividendMonths: string;
  account: Account;
  yuutaiContent: string;
  yuutaiValue: string;
  yuutaiMinShares: string;
  yuutaiMonths: string;
  newsQuery: string;
  memo: string;
};

const EMPTY: Form = {
  code: '',
  name: '',
  shares: '100',
  avgCost: '',
  price: '',
  dps: '',
  dividendMonths: '',
  account: 'tokutei',
  yuutaiContent: '',
  yuutaiValue: '',
  yuutaiMinShares: '100',
  yuutaiMonths: '',
  newsQuery: '',
  memo: '',
};

const numText = (v: number) => (v ? String(v) : '');

function toForm(h: Holding): Form {
  return {
    code: h.code,
    name: h.name,
    shares: numText(h.shares),
    avgCost: numText(h.avgCost),
    price: numText(h.price),
    dps: numText(h.dps),
    dividendMonths: h.dividendMonths.join(','),
    account: h.account,
    yuutaiContent: h.yuutaiContent,
    yuutaiValue: numText(h.yuutaiValue),
    yuutaiMinShares: numText(h.yuutaiMinShares),
    yuutaiMonths: h.yuutaiMonths.join(','),
    newsQuery: h.newsQuery,
    memo: h.memo,
  };
}

function toInput(f: Form): HoldingInput {
  return {
    code: f.code,
    name: f.name,
    shares: parseNumber(f.shares),
    avgCost: parseNumber(f.avgCost),
    price: parseNumber(f.price),
    dps: parseNumber(f.dps),
    dividendMonths: parseMonths(f.dividendMonths),
    account: f.account,
    yuutaiContent: f.yuutaiContent,
    yuutaiValue: parseNumber(f.yuutaiValue),
    yuutaiMinShares: parseNumber(f.yuutaiMinShares) || 100,
    yuutaiMonths: parseMonths(f.yuutaiMonths),
    newsQuery: f.newsQuery,
    memo: f.memo,
  };
}

export default function HoldingEditScreen() {
  const db = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editingId = id ? Number(id) : null;
  const [form, setForm] = useState<Form>(EMPTY);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (editingId == null) return;
    getHolding(db, editingId)
      .then((h) => h && setForm(toForm(h)))
      .catch(() => Alert.alert('読み込みに失敗しました'));
  }, [db, editingId]);

  const set = <K extends keyof Form>(key: K) => (value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  const input = toInput(form);
  const preview = holdingMetrics({ ...input, id: 0, updatedAt: '' });

  const save = async () => {
    if (!form.name.trim() && !form.code.trim()) {
      Alert.alert('銘柄名か証券コードを入力してください');
      return;
    }
    if (input.price <= 0) {
      Alert.alert('現在株価を入力してください', '利回りの計算に使います。');
      return;
    }
    setSaving(true);
    try {
      if (editingId == null) await insertHolding(db, input);
      else await updateHolding(db, editingId, input);
      router.back();
    } catch (e) {
      Alert.alert('保存に失敗しました', e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ title: editingId == null ? '銘柄を追加' : '銘柄を編集' }} />
      <Screen>
        <SectionTitle>基本情報</SectionTitle>
        <Card>
          <Field label="証券コード" value={form.code} onChangeText={set('code')} placeholder="例: 8591" keyboardType="number-pad" />
          <Field label="銘柄名" value={form.name} onChangeText={set('name')} placeholder="例: オリックス" />
          <Field label="保有株数" value={form.shares} onChangeText={set('shares')} keyboardType="number-pad" />
          <Field label="平均取得単価（円）" value={form.avgCost} onChangeText={set('avgCost')} keyboardType="decimal-pad" />
          <Field
            label="現在株価（円）"
            value={form.price}
            onChangeText={set('price')}
            keyboardType="decimal-pad"
            hint="株価は自動取得しません。証券アプリ等で確認して入力してください。"
          />
          <T size={13} weight="600" secondary>
            口座区分
          </T>
          <Row>
            <Chip label="特定・一般" selected={form.account === 'tokutei'} onPress={() => set('account')('tokutei')} />
            <Chip label="NISA（非課税）" selected={form.account === 'nisa'} onPress={() => set('account')('nisa')} />
          </Row>
        </Card>

        <SectionTitle>配当</SectionTitle>
        <Card>
          <Field
            label="1株あたり年間配当（予想・円）"
            value={form.dps}
            onChangeText={set('dps')}
            keyboardType="decimal-pad"
            hint="中間＋期末の合計"
          />
          <Field
            label="権利確定月"
            value={form.dividendMonths}
            onChangeText={set('dividendMonths')}
            placeholder="例: 3,9"
            hint="複数ある場合はカンマ区切り"
          />
        </Card>

        <SectionTitle>株主優待</SectionTitle>
        <Card>
          <Field
            label="優待内容"
            value={form.yuutaiContent}
            onChangeText={set('yuutaiContent')}
            placeholder="例: カタログギフト 5,000円相当"
          />
          <Field
            label="優待の年間価値（円換算）"
            value={form.yuutaiValue}
            onChangeText={set('yuutaiValue')}
            keyboardType="number-pad"
            hint="年2回なら2回分の合計。自分にとっての価値で構いません。"
          />
          <Field label="優待に必要な株数" value={form.yuutaiMinShares} onChangeText={set('yuutaiMinShares')} keyboardType="number-pad" />
          <Field label="優待の権利確定月" value={form.yuutaiMonths} onChangeText={set('yuutaiMonths')} placeholder="例: 3" />
        </Card>

        <Card>
          <T size={13} weight="700" secondary>
            プレビュー
          </T>
          <T>
            配当 {pct(preview.dividendYield)} ＋ 優待 {pct(preview.yuutaiYield)} ＝ 総合 {pct(preview.totalYield)}
          </T>
        </Card>

        <SectionTitle>その他</SectionTitle>
        <Card>
          <Field
            label="ニュース検索キーワード（RSS用）"
            value={form.newsQuery}
            onChangeText={set('newsQuery')}
            placeholder={form.name || '空欄なら銘柄名で検索'}
            hint="RSS 自動取得を ON にしたときだけ使います。"
          />
          <Field label="メモ" value={form.memo} onChangeText={set('memo')} multiline placeholder="買った理由、売る条件など" />
        </Card>

        <Button title={saving ? '保存中…' : '保存'} onPress={save} disabled={saving} />
      </Screen>
    </KeyboardAvoidingView>
  );
}
