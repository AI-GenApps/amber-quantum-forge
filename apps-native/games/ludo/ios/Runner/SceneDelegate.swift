import Flutter
import UIKit
import app_links
import os

private let deepLinkLog = Logger(subsystem: "app.w3dev.ludo", category: "deeplink")

/// Forwards `w3dev-ludo://room/<code>` custom-scheme links (and universal
/// links) to the `app_links` plugin.
///
/// With `UIApplicationSceneManifest` in Info.plist, UIKit delivers URLs to
/// the scene delegate, not the app delegate, so `app_links` 6.4.1 (which only
/// registers `registrar.addApplicationDelegate`) never sees the cold-launch
/// URL (`launchOptions` is empty under the scene lifecycle) nor warm-start
/// `open url` callbacks. `AppLinks.shared.handleLink(url:)` is its public
/// entry point for custom scene/app delegates.
class SceneDelegate: FlutterSceneDelegate {

  // Cold start: the launching URL arrives in the connection options.
  override func scene(
    _ scene: UIScene,
    willConnectTo session: UISceneSession,
    options connectionOptions: UIScene.ConnectionOptions
  ) {
    // Always log what the launch carried, so a device run can tell "iOS gave
    // the scene no URL" apart from "the URL reached Dart and was dropped".
    let urlCount = connectionOptions.urlContexts.count
    let activityCount = connectionOptions.userActivities.count
    deepLinkLog.notice("scene willConnect urlContexts=\(urlCount) userActivities=\(activityCount)")
    print("[ludo-deeplink] scene willConnect urlContexts=\(urlCount) userActivities=\(activityCount)")
    if let url = connectionOptions.urlContexts.first?.url {
      deepLinkLog.notice("scene willConnect urlContext \(url.absoluteString, privacy: .public)")
      print("[ludo-deeplink] scene willConnect url=\(url.absoluteString)")
      AppLinks.shared.handleLink(url: url)
    } else if let url = connectionOptions.userActivities.first(where: {
      $0.webpageURL != nil
    })?.webpageURL {
      deepLinkLog.notice("scene willConnect userActivity \(url.absoluteString, privacy: .public)")
      print("[ludo-deeplink] scene willConnect activity url=\(url.absoluteString)")
      AppLinks.shared.handleLink(url: url)
    }
    super.scene(scene, willConnectTo: session, options: connectionOptions)
  }

  // Warm start: custom URL scheme while the scene is already connected.
  override func scene(
    _ scene: UIScene,
    openURLContexts URLContexts: Set<UIOpenURLContext>
  ) {
    for context in URLContexts {
      deepLinkLog.notice("scene openURLContexts \(context.url.absoluteString, privacy: .public)")
      print("[ludo-deeplink] scene openURLContexts url=\(context.url.absoluteString)")
      AppLinks.shared.handleLink(url: context.url)
    }
    super.scene(scene, openURLContexts: URLContexts)
  }

  // Warm start: universal links.
  override func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
    if let url = userActivity.webpageURL {
      deepLinkLog.notice("scene continue userActivity \(url.absoluteString, privacy: .public)")
      print("[ludo-deeplink] scene continue url=\(url.absoluteString)")
      AppLinks.shared.handleLink(url: url)
    }
    super.scene(scene, continue: userActivity)
  }
}
