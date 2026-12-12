import UIKit
import Capacitor

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = ChessBridgeViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}

final class ChessBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(ChessAppIconPlugin())
    }
}

@objc(ChessAppIconPlugin)
public final class ChessAppIconPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ChessAppIconPlugin"
    public let jsName = "ChessAppIcon"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getIcon", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setIcon", returnType: CAPPluginReturnPromise),
    ]

    private static let nativeNamesByIcon = [
        "royal": "Royal",
        "paper": "Paper",
        "original": "Original",
        "tournament": "Tournament",
    ]

    private static let iconIdsByNativeName = [
        "Royal": "royal",
        "Paper": "paper",
        "Original": "original",
        "Tournament": "tournament",
    ]

    @objc public func getIcon(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            call.resolve(Self.payload())
        }
    }

    @objc public func setIcon(_ call: CAPPluginCall) {
        guard let icon = call.getString("icon"),
              icon == "studio" || Self.nativeNamesByIcon[icon] != nil else {
            call.reject("Unknown app icon", "invalid_icon")
            return
        }

        DispatchQueue.main.async {
            let application = UIApplication.shared
            guard application.supportsAlternateIcons else {
                call.resolve(Self.payload())
                return
            }

            let requestedNativeName = Self.nativeNamesByIcon[icon]
            guard application.alternateIconName != requestedNativeName else {
                call.resolve(Self.payload())
                return
            }

            application.setAlternateIconName(requestedNativeName) { error in
                DispatchQueue.main.async {
                    let currentNativeName = UIApplication.shared.alternateIconName
                    if let error, currentNativeName != requestedNativeName {
                        call.reject(error.localizedDescription, "icon_change_failed")
                        return
                    }

                    call.resolve(Self.payload())
                }
            }
        }
    }

    private static func payload() -> [String: Any] {
        let application = UIApplication.shared
        let icon = application.alternateIconName.flatMap { iconIdsByNativeName[$0] } ?? "studio"
        return ["supported": application.supportsAlternateIcons, "icon": icon]
    }
}
