import java.util.Properties

plugins {
    alias(libs.plugins.android.application)
}

// La firma de lanzamiento se lee de android/keystore.properties (fuera de Git). Sin ese archivo, solo se compila en modo debug.
val firma = Properties().apply {
    val f = rootProject.file("keystore.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}

android {
    namespace = "pe.ledger.app"
    compileSdk = 36

    defaultConfig {
        applicationId = "pe.ledger.app"
        minSdk = 29
        targetSdk = 36
        versionCode = 19
        versionName = "2.8"
    }

    signingConfigs {
        if (firma.containsKey("storeFile")) {
            create("release") {
                storeFile = rootProject.file(firma.getProperty("storeFile"))
                storePassword = firma.getProperty("storePassword")
                keyAlias = firma.getProperty("keyAlias")
                keyPassword = firma.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            if (firma.containsKey("storeFile")) signingConfig = signingConfigs.getByName("release")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_11
        targetCompatibility = JavaVersion.VERSION_11
    }
}

dependencies {
    implementation(libs.appcompat)
    implementation(libs.firebase.messaging)
}

// Notificaciones push (Firebase): solo se activan si existe app/google-services.json (ver docs/notificaciones-push.md).
if (file("google-services.json").exists()) {
    apply(plugin = "com.google.gms.google-services")
}
