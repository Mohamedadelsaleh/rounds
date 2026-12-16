const { withAppBuildGradle } = require('expo/config-plugins');

// Gradle splits: one release APK per CPU architecture plus a universal fallback.
// Without this, expo prebuild packs every ABI into one 76 MB APK.
const SPLITS = `
    splits {
        abi {
            enable true
            reset()
            include 'arm64-v8a', 'armeabi-v7a'
            universalApk true
        }
    }`;

module.exports = function withAbiSplits(config) {
  return withAppBuildGradle(config, (cfg) => {
    if (cfg.modResults.language !== 'groovy') {
      throw new Error('withAbiSplits: app/build.gradle is not Groovy, splits were not applied');
    }
    let contents = cfg.modResults.contents;
    if (contents.includes('splits {')) {
      return cfg;
    }
    const anchor = /^android\s*\{/m;
    if (!anchor.test(contents)) {
      throw new Error('withAbiSplits: could not find the android block in app/build.gradle');
    }
    contents = contents.replace(anchor, (match) => match + SPLITS);
    cfg.modResults.contents = contents;
    return cfg;
  });
};
