// Config plugin: sign release builds with the AquaFix Capture release key.
//
// The keystore and its passwords never live in the repo. Gradle reads them from
// a properties file, by default %USERPROFILE%/.aquafix/signing/signing.properties
// (override with the AQUAFIX_SIGNING_PROPERTIES environment variable):
//   AQUAFIX_RELEASE_STORE_FILE=C:/Users/<you>/.aquafix/signing/aquafix-capture-release.jks
//   AQUAFIX_RELEASE_KEY_ALIAS=aquafix-capture
//   AQUAFIX_RELEASE_STORE_PASSWORD=...
//   AQUAFIX_RELEASE_KEY_PASSWORD=...
//
// Production (APP_ENV=production) release builds fail if that file is missing,
// so a client APK is never signed with the shared debug key. Staging and
// development release builds fall back to the debug key when it is missing.
const { withAppBuildGradle } = require("expo/config-plugins");

const MARKER = "// aquafix-release-signing";

module.exports = function withReleaseSigning(config, { required = false } = {}) {
  return withAppBuildGradle(config, (cfg) => {
    if (cfg.modResults.language !== "groovy") {
      throw new Error("with-release-signing: expected a Groovy app/build.gradle");
    }
    let src = cfg.modResults.contents;
    if (src.includes(MARKER)) return cfg;

    const loader = `${MARKER}
def aquafixSigningFile = file(System.getenv("AQUAFIX_SIGNING_PROPERTIES") ?: "\${System.getProperty('user.home')}/.aquafix/signing/signing.properties")
def aquafixSigning = new Properties()
if (aquafixSigningFile.exists()) {
    aquafixSigningFile.withInputStream { aquafixSigning.load(it) }
} else if (${required}) {
    throw new GradleException("Release signing properties not found at \${aquafixSigningFile}. Production APKs must be signed with the release key.")
}
`;
    const androidAnchor = /\nandroid\s*\{\n/;
    if (!androidAnchor.test(src)) {
      throw new Error("with-release-signing: android block not found in app/build.gradle");
    }
    src = src.replace(androidAnchor, (m) => `\n${loader}${m.slice(1)}`);

    const signingAnchor = /(\n\s*signingConfigs\s*\{\n)/;
    if (!signingAnchor.test(src)) {
      throw new Error("with-release-signing: signingConfigs block not found in app/build.gradle");
    }
    src = src.replace(
      signingAnchor,
      `$1        if (aquafixSigningFile.exists()) {
            release {
                storeFile file(aquafixSigning['AQUAFIX_RELEASE_STORE_FILE'])
                storePassword aquafixSigning['AQUAFIX_RELEASE_STORE_PASSWORD']
                keyAlias aquafixSigning['AQUAFIX_RELEASE_KEY_ALIAS']
                keyPassword aquafixSigning['AQUAFIX_RELEASE_KEY_PASSWORD']
            }
        }
`,
    );

    const releaseSigning = /(\n\s*release\s*\{[^}]*?)signingConfig signingConfigs\.debug/;
    if (!releaseSigning.test(src)) {
      throw new Error("with-release-signing: release buildType signingConfig not found in app/build.gradle");
    }
    src = src.replace(
      releaseSigning,
      "$1signingConfig aquafixSigningFile.exists() ? signingConfigs.release : signingConfigs.debug",
    );

    cfg.modResults.contents = src;
    return cfg;
  });
};
