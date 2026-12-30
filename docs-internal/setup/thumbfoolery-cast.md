# Google Cast for Thumbfoolery rooms

## Register the two receivers

Sign in to the [Cast SDK Developer Console](https://cast.google.com/publish/) with the owner account. Choose **Add new application** and **Custom Receiver** twice. Use a distinct name and HTTPS URL for each environment. Leave audio-only devices disabled.

| Application | Receiver URL | GitHub Actions repository variable |
| --- | --- | --- |
| Thumbfoolery Staging | `https://duo-pilot-staging.apis.workers.dev/cast` | `VITE_DUO_CAST_STAGING` |
| Thumbfoolery | `https://games.w3dev.app/cast` | `VITE_DUO_CAST_PRODUCTION` |

Save each application and copy its public application ID to the matching repository variable under **Settings → Secrets and variables → Actions → Variables**. Local builds read the same environment variables. Leave a variable empty to disable Cast in that build. Rebuild and deploy the web app and rebuild the Android phone app after a change. The staging APK and staging web app must use the same ID. The Android TV app needs no changes.

## Test before publishing

1. Connect the computer, phone and Cast display to the same Wi-Fi. In the console choose **Add new device**. Enter the Cast serial number and a description. To find the software serial on Android TV, cast the developer console page to the TV.
2. Wait 15 minutes and check for **Ready for Testing**. Power cycle the device. See [Google’s registration instructions](https://developers.google.com/cast/docs/registration).
3. Open a staging room in desktop Chrome, Chrome on Android and the staging Android app in turn. Choose **Room menu → Show on TV → Cast**. Pick the display and verify the lobby and Chess without typing a code. Try replacing a connected TV, idle for ten minutes, interrupt Wi-Fi, then stop from the phone and from the system controls. Check that the room releases the TV. Test QR and code entry separately.
4. Repeat with the production builds on a registered device before publishing only the production receiver in the console. Keep staging unpublished.

The receiver targets Chromium 94 or newer to support ES2022 syntax such as class static blocks. Test at 1280 × 720 and 1920 × 1080. Older devices show a browser fallback message.

A reload restores the viewer from session storage. A new navigation discards it and requests a fresh pairing. After a power cycle, cast a different room and verify the previous room never appears. An occupied receiver echoes just the request ID so the second phone can report it without stopping the first session. The Worker issues and checks each three-minute code. Only a request ID, code and expiry cross the Cast channel. The existing site has no script CSP restriction. If adding a CSP, check the Google SDK loads from `https://www.gstatic.com` on both Cast paths.

For Play Data safety, review [Google’s Cast SDK disclosure](https://developers.google.com/cast/docs/android_sender/data_disclosure) for anonymous discovery, session, device and app telemetry. Verify release traffic with discovery enabled and disabled.

The Android sender uses Cast Framework 22.3.1 with the project's API 36 toolchain. See [Android Sender](https://developers.google.com/cast/docs/android_sender/integrate), [Web Sender](https://developers.google.com/cast/docs/web_sender/integrate) and [receiver options](https://developers.google.com/cast/docs/reference/web_receiver/cast.framework.CastReceiverOptions).
