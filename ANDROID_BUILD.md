# Building PERFECT SLICE! as an Android APK (Android Studio / Android SDK)

This project is pre-configured with **Capacitor** (`capacitor.config.json`), a fullscreen portrait PWA manifest, and Android-compliant app icons under `public/`.

## Quickest Way (Zero Android Studio Required)
Open the published HTTPS app link in **Chrome on Android**, tap **Install App** (or Chrome's **⋮ menu → Install app**), and PERFECT SLICE! installs straight onto your home screen with full-screen play and offline caching.

## Compile a Native Android `.apk` or `.aab`
1. Export or clone this repository to your computer (requires Node.js 20+ and Android Studio with Android SDK).
2. Install dependencies and build the production bundle:
   ```bash
   npm install
   npm run build
   ```
3. Add Capacitor and generate the native Android project:
   ```bash
   npm install @capacitor/core @capacitor/cli @capacitor/android
   npx cap add android
   npx cap sync android
   ```
4. Open in Android Studio and build the APK:
   ```bash
   npx cap open android
   ```
   In Android Studio: **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
5. Transfer the generated `android/app/build/outputs/apk/debug/app-debug.apk` to your Android phone and tap it to install.

### Optional: Copy App Icon into Native Android Resources
Use the included `public/pwa-512x512.png` (and `public/pwa-maskable-512x512.png` for the adaptive foreground layer) inside Android Studio's **Image Asset Studio** (`app → New → Image Asset`).
