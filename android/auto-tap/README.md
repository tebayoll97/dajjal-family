# DAJJAL FAMILY Auto Tap — Android Companion

A user-controlled Android floating macro companion for the DAJJAL FAMILY Auto Tap web tool.

## Current scope

- Up to eight independent floating eye controllers, each with its own manually positioned target and draggable panel.
- Independent START and STOP controls per eye plus a master STOP ALL control.
- Per-eye interval sequences (1–20 values, each 250–60,000 ms), entered as comma-separated milliseconds such as `1000,3000,5000`. The sequence repeats until stopped or the configured tap limit is reached.
- Configurable per-eye tap limit inherited from app configuration (0 = unlimited, maximum 10,000).
- A draggable master bubble and master panel for adding/removing eyes.
- Tap duration is 100 ms. Accessibility gestures are serialized to prevent concurrent dispatches from cancelling each other.
- Watermark: `dajjalfamily.com` in the floating panel.
- Deep link: `dajjalautotap://configure?count=100&interval=1000`.
- No account, network API, backend, game injection, root, or game data collection.

## Permissions

The user must manually enable:
1. Display over other apps (overlay permission).
2. DAJJAL FAMILY Auto Tap in Android Accessibility settings.

The Accessibility Service requests gesture dispatch only. It does not retrieve window content, inspect game state, or automate navigation. The user chooses the target coordinate by dragging the crosshair marker.

## Build

Requires JDK 17, Android SDK Platform 35, and Gradle 8.9.

```sh
gradle --no-daemon :app:assembleDebug
```

APK output:
`app/build/outputs/apk/debug/app-debug.apk`

The GitHub Actions workflow `.github/workflows/build-auto-tap-android.yml` builds an artifact on manual dispatch. A successful push to main publishes or refreshes the rolling prerelease `auto-tap-preview` with `auto-tap.apk`. The same workflow can be run manually from GitHub Actions.

## Distribution status

The workflow currently creates a debug-signed preview APK. It is suitable for controlled sideload testing, not a production signing setup. A stable public release needs a protected signing keystore and GitHub Actions secrets. Never commit a release keystore or passwords.

## Safety and platform notes

- The macro only runs after the user explicitly presses START and stops on STOP or when its configured count is reached.
- Unlimited mode is opt-in by setting count to zero.
- All app overlays are temporarily removed during each dispatched gesture so no floating panel can intercept the target. The target coordinate is read from `View.getLocationOnScreen()` in physical screen pixels immediately before dispatch. Gesture callbacks are serialized.
- Android Accessibility APIs have platform and distribution-policy restrictions. Do not claim Google Play approval. Review current Android/Google Play policies before any store distribution.
- Users should follow the game's rules and stop if the game warns against automation.
