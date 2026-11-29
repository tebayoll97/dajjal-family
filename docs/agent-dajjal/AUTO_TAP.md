# Agent Dajjal — Auto Tap Macro

## Product contract

- Public localized routes: `/id/tools/auto-tap` and `/en/tools/auto-tap`.
- Website configures tap count and interval; Android companion executes taps.
- The website cannot tap inside another Android app. A native Android companion is required.
- Android app ID: `com.dajjalfamily.autotap`.
- Deep link: `dajjalautotap://configure?count=<0..10000>&interval=<250..60000>`.
- Count 0 means unlimited. Default count 100; default interval 1000 ms.
- Up to eight independent eye controllers, each with its own manually selected screen coordinate and draggable panel.
- Each eye has independent START/STOP, sequence editor, tap counter, and status. The master panel can add/remove eyes and STOP ALL.
- Each eye accepts 1–20 interval values in milliseconds (250–60,000), e.g. `1000,3000,5000`; the sequence repeats until STOP or the shared configured tap limit is reached.
- The panel carries the `dajjalfamily.com` watermark.
- All floating overlays are temporarily removed during each gesture. Target coordinates are sampled using `View.getLocationOnScreen()` immediately before dispatch. Accessibility gestures are serialized so simultaneous eyes do not cancel one another.

## Privacy and permissions

No account, API, Supabase, server, or game telemetry is needed. The app stores only local macro settings and the selected point is held in memory for the active overlay session. Users manually grant overlay and Accessibility permissions. The Accessibility Service declares gesture dispatch and does not retrieve window content.

## Distribution

Workflow: `.github/workflows/build-auto-tap-android.yml`.
- `workflow_dispatch`: builds and uploads a 30-day GitHub Actions artifact.
- Push to main affecting Android source or this workflow: builds and publishes/refreshes the rolling prerelease `auto-tap-preview` with asset `auto-tap.apk`. Manual dispatch also creates a build artifact; the rolling release is published only on main.
- Current build type is debug-signed preview. Stable public distribution requires a protected signing keystore and secret management.
- Preview asset is published at `https://github.com/tebayoll97/dajjal-family/releases/download/auto-tap-preview/auto-tap.apk`; the website download link is enabled. The rolling prerelease is debug-signed and intended for controlled sideload testing only.

## QA status and release gate

Latest Multi-Eye APK build: GitHub Actions run `46254012907` completed successfully (`success`) on main commit `b3892a20cc92aad1f8856e70d41aee93fdbbb166`. The build, distributable preparation, artifact upload, and rolling release publish steps all succeeded. The new APK is 846,907 bytes and its verified SHA-256 is `9877fdc2ca68c25fe634ac8af9f908f43dc3d7ac2ec40ab8f4d3e47c662364ae`; the downloaded workflow artifact checksum matches the release asset digest. Artifact ID `15307605920`, expires 2026-12-29. This APK contains the Multi-Eye implementation; the previously published APK does not.

Source implementation for the original single-eye preview is committed to main. GitHub Actions run `46251688294` completed successfully on commit `237fcc304f1d18405df6b14cb3cd065de08bfd99`; the build, artifact upload, and rolling release publish steps all succeeded. The release contains `auto-tap.apk` (835,579 bytes) and its SHA-256 sidecar. The artifact ZIP was downloaded and inspected; its APK SHA-256 matches the included checksum: `d1b92eb53e2f2d82247713e5910980fef138dda6a196456ba03890fcce45b663`. The website download link is enabled and both localized routes returned HTTP 200 with the release URL in the rendered HTML. Installation and runtime behavior on a physical Android device remain unverified; do not describe this preview as device-tested or production-signed.

## Follow-up

1. Install the preview APK on a physical Android device and test permissions, drag target, tap pass-through, count, interval, STOP, and orientation.
2. Prepare protected release signing before stable distribution.
3. Revisit game terms and Android platform policy before wider distribution.
