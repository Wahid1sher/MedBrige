buildscript {
    // AGP 9 bundles Kotlin 2.2; Firebase AI on-device libraries need a 2.4 compiler.
    dependencies { classpath("org.jetbrains.kotlin:kotlin-gradle-plugin:2.4.21") }
}
plugins {
    id("com.android.application") version "9.5.3" apply false
    id("com.google.gms.google-services") version "4.6.0" apply false
}
