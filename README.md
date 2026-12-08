# 配当・優待ノート

保有している日本株の **配当利回り・株主優待・権利確定月・ニュース** を端末内だけで管理するスマホアプリ（Expo SDK 58 / React Native 0.88）。
Android・iPhone の両方に対応。サーバー・ログイン・クラウドDBは使いません。仕様は [SPEC.md](./SPEC.md)、AIエージェント向けのルールは [AGENTS.md](./AGENTS.md)。

## 画面

| タブ / 画面 | できること |
| --- | --- |
| 保有 | 評価額・年間配当（税引前/後）・受取優待・総合利回りの合計、銘柄ごとの配当/優待/総合利回り、並べ替え |
| カレンダー | 今月から12か月の権利確定月。月ごとの配当見込み額と優待 |
| ニュース | 銘柄別の手動クリップ（見出し・URL・要点・強気/弱気）、「還元関連のみ」フィルタ、RSS が ON のときだけ自動取得 |
| 設定 | RSS 自動取得 ON/OFF（既定 OFF＝一切通信しない）、配当の税率、サンプルデータ、全削除 |
| 銘柄詳細 / 編集 | 各種利回り、優待の受け取り可否（必要株数まであと何株か）、その銘柄のニュース |

## 開発（Expo Go で確認）

```bash
npm install
```

```bash
npx expo start
```

表示された QR コードを、Android は Expo Go アプリ、iPhone は標準カメラで読み取る。

チェック類:

```bash
npm test
```

```bash
npx tsc --noEmit
```

```bash
npx expo lint
```

```bash
npx expo-doctor
```

## 実機ビルド（EAS は使わずローカルで）

ビルド前に **app.json の `android.package` と `ios.bundleIdentifier`（今は `com.yourname.haitouyuutai`）を自分の名前入りに変更**する（例: `com.taroyamada.haitouyuutai`）。そのままだと他人と重複して署名に失敗することがある。

### Android（APK）

署名鍵（Keystore）の作成と `android/` の署名設定は講習資料 第5章の手順に従う。鍵ファイル（`*.jks`）とパスワードは Git に入れない（`.gitignore` 済み）。

```bash
npx expo prebuild --platform android
```

```bash
npx expo run:android --variant release
```

### iPhone（Mac + Xcode）

```bash
npx expo prebuild --platform ios
```

`ios/*.xcworkspace` を Xcode で開き、Signing & Capabilities で Team を選択 → 実機を選んで実行（無料の Apple Account は7日間有効）。TestFlight の手順は講習資料 第6章。

## 完成チェック（機内モードで）

1. ホーム画面のアイコンから、PC 未接続・機内モードで起動できる
2. 銘柄を追加 → アプリを完全に終了 → 再起動しても残っている
3. 株価 1,000円・1株配当 40円・優待価値 2,000円・必要株数 100株 で「配当 4.00% ＋ 優待 2.00% ＝ 総合 6.00%」
4. 設定で RSS を ON → ニュースで「RSSで更新」→ 機内モードにしても取得済み記事が見られる

※ 株価・配当・優待はすべて手入力。表示される利回りは入力値からの計算で、投資判断は自己責任で。
