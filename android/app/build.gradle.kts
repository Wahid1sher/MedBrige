import java.util.Properties

plugins {
    id("com.android.application")
}
// Optional: your own google-services.json (Firebase console > Android app). Without it the
// app uses the project's web config, which is enough for on-device Gemini Nano.
if (file("google-services.json").exists()) apply(plugin = "com.google.gms.google-services")

// Keep keys out of git: put FIREBASE_API_KEY=... in android/local.properties (git-ignored) or the environment.
val localProps = Properties().apply {
    rootProject.file("local.properties").takeIf { it.exists() }?.inputStream()?.use { load(it) }
}
fun secret(name: String) = localProps.getProperty(name) ?: System.getenv(name) ?: ""

android {
    namespace = "app.medbrige"
    compileSdk { version = release(37) { minorApiLevel = 2 } }
    defaultConfig {
        applicationId = "app.medbrige"
        minSdk = 26 // firebase-ai-ondevice minimum
        targetSdk = 37
        versionCode = 2
        versionName = "1.1"
        buildConfigField("String", "FIREBASE_API_KEY", "\"${secret("FIREBASE_API_KEY")}\"")
        buildConfigField("String", "APPCHECK_DEBUG_TOKEN", "\"${secret("APPCHECK_DEBUG_TOKEN")}\"")
    }
    buildFeatures { buildConfig = true }
}

// The app IS the web app: `npm run build:android` copies dist/ into assets/www.
val webIndex = file("src/main/assets/www/index.html")
tasks.named("preBuild") {
    doFirst { check(webIndex.exists()) { "Run `npm run build:android` in the repo root first." } }
}

dependencies {
    implementation("androidx.activity:activity-ktx:1.13.0")
    implementation("androidx.webkit:webkit:1.18.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.10.2")
    implementation("com.google.firebase:firebase-ai:18.2.0")
    implementation("com.google.firebase:firebase-ai-ondevice:16.0.0-beta08")
    implementation("com.google.firebase:firebase-appcheck-debug:20.1.0")
}
