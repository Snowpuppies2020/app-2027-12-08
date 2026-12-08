/**
 * Android のリリースビルドを自分の署名鍵（Keystore）で署名する config plugin。
 * android/ は prebuild --clean で作り直されるため、署名設定はここで毎回追加する。
 *
 * パスワードはプロジェクト内に書かず、~/.gradle/gradle.properties に次の形で書く:
 *   YUUTAI_UPLOAD_STORE_FILE=credentials/release.keystore   （プロジェクト直下からの相対パス、または絶対パス）
 *   YUUTAI_UPLOAD_KEY_ALIAS=release
 *   YUUTAI_UPLOAD_STORE_PASSWORD=（鍵ストアのパスワード）
 *   YUUTAI_UPLOAD_KEY_PASSWORD=（鍵のパスワード）
 *
 * 設定が無いままリリースビルドすると、debug 鍵に黙って戻さずエラーで止まる。
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = '// withReleaseSigning';

const RELEASE_SIGNING_CONFIG = `
        release { ${MARKER}
            if (project.hasProperty('YUUTAI_UPLOAD_STORE_PASSWORD')) {
                def storePath = project.findProperty('YUUTAI_UPLOAD_STORE_FILE') ?: 'credentials/release.keystore'
                def f = new File(storePath)
                storeFile f.isAbsolute() ? f : new File(rootProject.projectDir.parentFile, storePath)
                storePassword project.property('YUUTAI_UPLOAD_STORE_PASSWORD')
                keyAlias project.findProperty('YUUTAI_UPLOAD_KEY_ALIAS') ?: 'release'
                keyPassword project.findProperty('YUUTAI_UPLOAD_KEY_PASSWORD') ?: project.property('YUUTAI_UPLOAD_STORE_PASSWORD')
            }
        }`;

function applyReleaseSigning(gradle) {
  if (gradle.includes(MARKER)) return gradle;

  // 1. signingConfigs { debug {...} } の後ろに release を追加
  const debugBlock = /(signingConfigs\s*\{\s*debug\s*\{[^}]*\})/;
  if (!debugBlock.test(gradle)) {
    throw new Error('withReleaseSigning: signingConfigs.debug が見つかりません（Expo のテンプレートが変わった可能性）');
  }
  let out = gradle.replace(debugBlock, `$1${RELEASE_SIGNING_CONFIG}`);

  // 2. buildTypes.release の署名を debug から release に変える
  const releaseType = /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/;
  if (!releaseType.test(out)) {
    throw new Error('withReleaseSigning: buildTypes.release の signingConfig が見つかりません');
  }
  out = out.replace(releaseType, '$1signingConfig signingConfigs.release');
  return out;
}

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    if (cfg.modResults.language !== 'groovy') {
      throw new Error('withReleaseSigning: build.gradle（Groovy）にのみ対応しています');
    }
    cfg.modResults.contents = applyReleaseSigning(cfg.modResults.contents);
    return cfg;
  });
};

module.exports.applyReleaseSigning = applyReleaseSigning;
