import type { SQLiteDatabase } from 'expo-sqlite';
import { useState } from 'react';
import { Alert, Switch } from 'react-native';

import { Button, Card, Field, Row, Screen, SectionTitle, T } from '@/components/ui';
import { useDbQuery } from '@/hooks/use-db-query';
import { useTheme } from '@/hooks/use-theme';
import { parseNumber } from '@/lib/calc';
import { deleteAllData, getSettings, insertSampleData, setSetting } from '@/storage/db';

async function load(db: SQLiteDatabase) {
  return getSettings(db);
}

export default function SettingsScreen() {
  const t = useTheme();
  const { data, reload, db } = useDbQuery(load, { rssEnabled: false, taxRate: 0.20315 });
  const [taxInput, setTaxInput] = useState<string | null>(null);
  const taxText = taxInput ?? (data.taxRate * 100).toFixed(3);

  const toggleRss = async (on: boolean) => {
    await setSetting(db, 'rss_enabled', on ? '1' : '0');
    reload();
  };

  const saveTax = async () => {
    const v = parseNumber(taxText) / 100;
    if (!(v >= 0 && v < 1)) {
      Alert.alert('税率は 0〜100 の数値で入力してください');
      return;
    }
    await setSetting(db, 'tax_rate', String(v));
    setTaxInput(null);
    reload();
  };

  return (
    <Screen>
      <SectionTitle>ニュースの自動取得</SectionTitle>
      <Card>
        <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
          <T size={16} weight="700" style={{ flexShrink: 1 }}>
            RSS で自動取得する
          </T>
          <Switch value={data.rssEnabled} onValueChange={toggleRss} trackColor={{ true: t.accent }} />
        </Row>
        <T size={13} secondary>
          {data.rssEnabled
            ? 'ON：ニュース画面の「RSSで更新」を押したときだけ、Google ニュースの公開 RSS から各銘柄の記事見出しを取得します（APIキー・ログイン不要）。取得した記事は端末内に保存され、機内モードでも一覧を見られます。'
            : 'OFF（既定）：アプリは一切通信しません。ニュースは「＋ クリップ」で自分で登録します。'}
        </T>
      </Card>

      <SectionTitle>配当の税率</SectionTitle>
      <Card>
        <Field
          label="特定口座の税率（%）"
          value={taxText}
          onChangeText={setTaxInput}
          keyboardType="decimal-pad"
          hint="既定は 20.315%（所得税・復興特別所得税・住民税）。NISA 口座の銘柄は非課税で計算します。"
        />
        <Button title="税率を保存" variant="secondary" onPress={saveTax} disabled={taxInput == null} />
      </Card>

      <SectionTitle>データ</SectionTitle>
      <Card>
        <T size={13} secondary>
          データはこの端末の中だけに保存されています。アプリを削除するとデータも消えます。
        </T>
        <Button
          title="サンプルデータを追加"
          variant="secondary"
          onPress={async () => {
            await insertSampleData(db);
            Alert.alert('サンプルデータを追加しました', '保有タブで確認できます。');
          }}
        />
        <Button
          title="すべてのデータを削除"
          variant="danger"
          onPress={() =>
            Alert.alert('すべてのデータを削除しますか？', '保有銘柄・ニュース・設定がすべて消え、元に戻せません。', [
              { text: 'キャンセル', style: 'cancel' },
              {
                text: '削除する',
                style: 'destructive',
                onPress: async () => {
                  await deleteAllData(db);
                  setTaxInput(null);
                  reload();
                },
              },
            ])
          }
        />
      </Card>

      <T size={12} secondary>
        株価・配当・優待はすべて手入力です。表示される利回りは入力値からの計算結果で、投資判断は自己責任で行ってください。
      </T>
    </Screen>
  );
}
