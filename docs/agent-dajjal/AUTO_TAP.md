# Agent Dajjal — Auto Tap Macro

## Product contract

- Public localized routes: `/id/tools/auto-tap` and `/en/tools/auto-tap`.
- Website configures tap count and interval; Android companion executes taps.
- The website cannot tap inside another Android app. A native Android companion is required.
- Android app ID: `com.dajjalfamily.autotap`.
- Deep link: `dajjalautotap://configure?count=<0..10000>&interval=<250..60000>`.
- Count 0 means unlimited. Default count 100; default interval 1000 ms.
- One manually selected screen coordinate; no automatic game-screen recognition.
- Floating bubble/panel can be moved; panel contains START, STOP, hide, and exit controls.
- The panel carries the `dajjalfamily.com` watermark.
- Tap target is hidden for the duration of each gesture so the overlay does not intercept its own tap.

## Privacy and permissions

No account, API, Supabase, server, or game telemetry is needed. The app stores only local macro settings and the selected point is held in memory for the active overlay session. Users manually grant overlay and Accessibility permissions. The Accessibility Service declares gesture dispatch and does not retrieve window content.

## Distribution

Workflow: `.github/workflows/build-auto-tap-android.yml`.
- `workflow_dispatch`: builds and uploads a 30-day GitHub Actions artifact.
- Push to main affecting Android source or this workflow: builds and publishes/refreshes the rolling prerelease `auto-tap-preview` with asset `auto-tap.apk`. Manual dispatch also creates a build artifact; the rolling release is published only on main.
- Current build type is debug-signed preview. Stable public distribution requires a protected signing keystore and secret management.
- Website download URL points to the latest GitHub Release asset; it remains unavailable until a tagged release is published.

## QA status and release gate

Source implementation has been committed to main. A successful Android Gradle build, installation, Accessibility permission flow, overlay behavior, tap accuracy, interval timing, STOP behavior, and Android device testing are not yet verified. Do not claim the APK is ready until the workflow succeeds and the APK is installed and tested on a real device.

## Follow-up

1. Run the GitHub Actions workflow and inspect build output.
2. Install preview APK on Android and test permissions, drag target, tap pass-through, count, interval, STOP, and orientation.
3. Prepare protected release signing before stable distribution.
4. Revisit game terms and Android platform policy before wider distribution.
