import Flutter
import UIKit
import app_links

@main
@objc class AppDelegate: FlutterAppDelegate, FlutterImplicitEngineDelegate {
  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    // Diagnostic only: under the scene lifecycle `launchOptions` normally has
    // no URL (the launch URL arrives in `SceneDelegate.willConnectTo`). If
    // one does appear here, forward it too; the Dart router de-duplicates.
    if let url = launchOptions?[.url] as? URL {
      print("[ludo-deeplink] app didFinishLaunching url=\(url.absoluteString)")
      AppLinks.shared.handleLink(url: url)
    } else {
      print("[ludo-deeplink] app didFinishLaunching without launch url")
    }
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }

  func didInitializeImplicitFlutterEngine(_ engineBridge: FlutterImplicitEngineBridge) {
    GeneratedPluginRegistrant.register(with: engineBridge.pluginRegistry)
  }
}
