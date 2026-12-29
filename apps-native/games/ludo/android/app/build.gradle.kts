plugins {
    id("com.android.application")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

// Task 29: Firebase is optional. google-services.json is git-ignored and holds
// the Firebase project config (app.w3dev.ludo and app.w3dev.ludo.debug). The
// plugin fails the build when the file is missing, so apply it only when the
// file is present; without it the app still builds and plays every local mode,
// and ensureLudoFirebaseInitialized() leaves online play disabled.
if (file("google-services.json").exists()) {
    apply(plugin = "com.google.gms.google-services")
    // Crashlytics Gradle plugin (needs the google-services config): uploads the
    // R8/native mapping files on release builds so production crashes are
    // readable. The app uses firebase_crashlytics (lib/src/telemetry/
    // ludo_crash_reporter.dart); without Firebase config the reporter is a no-op.
    apply(plugin = "com.google.firebase.crashlytics")
}

val gameEnvironment = project.findProperty("gameEnvironment")?.toString() ?: "debug"
if (gameEnvironment !in setOf("debug", "staging", "production")) throw GradleException("Unsupported gameEnvironment: $gameEnvironment")
// Task 26h: AdMob app id for the manifest. Google's sample app id is the
// fallback, so a build without console provisioning can only ever serve test
// ads (and the Dart config requests none outside debug without real units).
val googleSampleAdMobAppId = "ca-app-pub-3940256099942544~3347511713"
val admobAppId = project.findProperty("LUDO_ADMOB_APP_ID")?.toString()
    ?: System.getenv("LUDO_ADMOB_APP_ID")
    ?: googleSampleAdMobAppId
if (gameEnvironment == "production" && admobAppId == googleSampleAdMobAppId) {
    logger.warn("LUDO_ADMOB_APP_ID is not set: this production build uses Google's sample AdMob app id and will show no real ads.")
}
// Task 30: Meta (Facebook) App Events. Both values are optional build inputs,
// resolved exactly like LUDO_ADMOB_APP_ID (Gradle property, then environment).
// Unset they resolve to an empty value: the manifest keeps the SDK off, the Dart
// side never starts it, and the build still works. They are not credentials of
// this repo; the client token is passed as a CI secret.
val metaAppId = (project.findProperty("LUDO_META_APP_ID")?.toString()
    ?: System.getenv("LUDO_META_APP_ID")
    ?: "").trim()
val metaClientToken = (project.findProperty("LUDO_META_CLIENT_TOKEN")?.toString()
    ?: System.getenv("LUDO_META_CLIENT_TOKEN")
    ?: "").trim()
if (gameEnvironment == "production" && (metaAppId.isEmpty() || metaClientToken.isEmpty())) {
    logger.warn("LUDO_META_APP_ID and/or LUDO_META_CLIENT_TOKEN is not set: this production build will not start the Meta SDK, so Meta install attribution is off.")
}
val androidKeystorePath = System.getenv("ANDROID_KEYSTORE_PATH")
val androidKeystoreAlias = System.getenv("ANDROID_KEY_ALIAS")
val androidKeystorePassword = System.getenv("ANDROID_KEY_PASSWORD")
val androidStorePassword = System.getenv("ANDROID_STORE_PASSWORD")

android {
    namespace = "app.w3dev.ludo"
    compileSdk = flutter.compileSdkVersion
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    signingConfigs {
        if (gameEnvironment == "production") {
            val keystorePath = androidKeystorePath ?: throw GradleException("ANDROID_KEYSTORE_PATH is required for production builds")
            val keyAlias = androidKeystoreAlias ?: throw GradleException("ANDROID_KEY_ALIAS is required for production builds")
            val keyPassword = androidKeystorePassword ?: throw GradleException("ANDROID_KEY_PASSWORD is required for production builds")
            val storePassword = androidStorePassword ?: throw GradleException("ANDROID_STORE_PASSWORD is required for production builds")
            create("gamesRelease") {
                storeFile = file(keystorePath)
                this.keyAlias = keyAlias
                this.keyPassword = keyPassword
                this.storePassword = storePassword
            }
        }
    }

    defaultConfig {
        applicationId = "app.w3dev.ludo"
        // You can update the following values to match your application needs.
        // For more information, see: https://flutter.dev/to/review-gradle-config.
        minSdk = flutter.minSdkVersion
        targetSdk = flutter.targetSdkVersion
        // Uses the version code from pubspec.yaml. When using split APKs, 1000 * ABI_VERSION
        // is added automatically by Flutter. (https://developer.android.com/studio/build/configure-apk-splits#configure-APK-versions)
        // You can force using the value of versionCode by specifying the `-P force-version-code-ignoring-abi=true`
        // flag during build.
        versionCode = flutter.versionCode
        versionName = flutter.versionName
        manifestPlaceholders["admobAppId"] = admobAppId
        manifestPlaceholders["metaAppId"] = metaAppId
        manifestPlaceholders["metaClientToken"] = metaClientToken
    }

    buildTypes {
        debug {
            if (gameEnvironment == "staging") {
                applicationIdSuffix = ".staging"
            } else {
                applicationIdSuffix = ".debug"
            }
        }
        release {
            if (gameEnvironment == "debug") {
                applicationIdSuffix = ".debug"
                signingConfig = signingConfigs.getByName("debug")
            } else if (gameEnvironment == "staging") {
                applicationIdSuffix = ".staging"
                signingConfig = signingConfigs.getByName("debug")
            } else {
                signingConfig = signingConfigs.getByName("gamesRelease")
            }
        }
    }
}

// Task 30: the facebook_app_events plugin asks for facebook-core as the dynamic
// range [19.0,20.0). Pin the version that was audited (manifest merged, consent
// switches checked) so a Meta release cannot change the shipped SDK silently.
// Bump it deliberately, together with a re-check of the merged manifest.
dependencies {
    constraints {
        implementation("com.facebook.android:facebook-core") {
            version { strictly("19.1.0") }
            because("pins the audited Meta SDK; the plugin declares [19.0,20.0)")
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
    }
}

flutter {
    source = "../.."
}
