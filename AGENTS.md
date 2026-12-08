This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## このプロジェクトのルール
- クラウドバックエンド、外部サーバー、クラウドDB、外部APIは使わない
- 例外: 設定で「RSS自動取得」を ON にした時だけ、APIキー不要の公開RSS（src/lib/rss.ts）を取得してよい。OFF の間は一切通信しない
- データは端末内（expo-sqlite）に保存する。保存・読み込みは src/storage/db.ts にまとめる
- EAS Build などのクラウドビルドは使わず、ローカルでビルドする（npx expo run:android / run:ios、Xcode、Gradle）
- ライブラリは npx expo install で追加し、追加前に理由を説明する
- android/ と ios/ は直接編集せず、app.json か config plugin で設定する
- 変更は小さく分け、毎回「確認手順」を書く
- 仕様は SPEC.md に従う
- 計算ロジック（src/lib/calc.ts）と RSS 解析（src/lib/rss.ts）を変えたら npm test を実行する
