import UIKit
import WebKit
import PhotosUI
import UniformTypeIdentifiers

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication, configurationForConnecting session: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let config = UISceneConfiguration(name: nil, sessionRole: session.role)
        config.delegateClass = SceneDelegate.self
        return config
    }
}

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: scene)
        window.overrideUserInterfaceStyle = .dark
        window.rootViewController = StudioController()
        self.window = window
        window.makeKeyAndVisible()
    }
}

private typealias Reply = (Any?, String?) -> Void

private final class MessageBridge: NSObject, WKScriptMessageHandlerWithReply {
    weak var owner: StudioController?
    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage,
                               replyHandler: @escaping (Any?, String?) -> Void) {
        guard let owner, message.frameInfo.isMainFrame, message.webView === owner.web,
              message.frameInfo.request.url?.standardizedFileURL == owner.start,
              let body = message.body as? [String:String], let type = body["type"] else {
            replyHandler(nil, "This action is unavailable.")
            return
        }
        owner.handle(type, body["value"] ?? "", reply: replyHandler)
    }
}

private final class StudioController: UIViewController, WKNavigationDelegate,
    PHPickerViewControllerDelegate, UIDocumentPickerDelegate {
    let start = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "Studio")!.standardizedFileURL
    private let disk = DispatchQueue(label: "AIverse.storage")
    private var pending: Reply?
    private var rendering = false
    private(set) var web: WKWebView!
    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }

    override func viewDidLoad() {
        super.viewDidLoad()
        let config = WKWebViewConfiguration()
        let bridge = MessageBridge()
        bridge.owner = self
        config.userContentController.addScriptMessageHandler(bridge, contentWorld: .page, name: "studio")
        config.websiteDataStore = .nonPersistent()
        config.allowsInlineMediaPlayback = true
        web = WKWebView(frame: view.bounds, configuration: config)
        web.navigationDelegate = self
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.isOpaque = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        view.backgroundColor = UIColor(white: 0.065, alpha: 1)
        view.addSubview(web)
        openStudio()
    }

    private func openStudio() {
        web.loadFileURL(start, allowingReadAccessTo: Bundle.main.resourceURL!)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        openStudio()
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let local = action.request.url?.standardizedFileURL == start && action.targetFrame?.isMainFrame == true
        decisionHandler(local ? .allow : .cancel)
    }

    #if DEBUG && targetEnvironment(simulator)
    // A fresh nonce lets the Mac runner distinguish a verified launch from a previous run.
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        let args = ProcessInfo.processInfo.arguments
        guard let i = args.firstIndex(of: "-studio-check"), args.indices.contains(i + 1),
              let run = UUID(uuidString: args[i + 1]) else { return }
        let screen = args.indices.contains(i + 2) ? args[i + 2] : "Discover"
        verifyLaunch(run, screen: screen, remaining: 48)
    }

    private func verifyLaunch(_ run: UUID, screen: String, remaining: Int) {
        let check = "booted && !panic && !!native && !!document.querySelector('.hero') && document.querySelectorAll('.tile').length === 7"
        web.evaluateJavaScript(check) { [weak self] result, _ in
            guard result as? Bool == true else {
                if remaining > 0 {
                    DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) {
                        self?.verifyLaunch(run, screen: screen, remaining: remaining - 1)
                    }
                }
                return
            }
            if screen != "Discover" {
                // Populate real controls in memory, leaving the library untouched.
                let script: String
                switch screen {
                case "Create":
                    script = "go('create'); document.querySelectorAll('[data-new]').length === 5"
                case "Storyboard":
                    script = """
                    origin = 'create'; page = 'edit'; job = Project.read(catalog.find(v => v.id === 'train'));
                    index = 1; render(); !!document.querySelector('#stage')
                    """
                case "Battle":
                    script = """
                    origin = 'discover'; entry = catalog.find(v => v.id === 'tide'); page = 'battle';
                    render(); !!document.querySelector('video')
                    """
                default: return
                }
                self?.web.evaluateJavaScript(script) { visible, _ in
                    if visible as? Bool == true {
                        let proof = FileManager.default.temporaryDirectory.appendingPathComponent(run.uuidString + ".ok")
                        try? Data("OK".utf8).write(to: proof, options: .atomic)
                    }
                }
                return
            }
            let job = """
            {"category":"Animation","data":{"portrait":true,"frames":[
            {"x":10,"y":25,"art":"b","photo":"","text":"First","seconds":0.3},
            {"x":80,"y":65,"art":"sky","photo":"","text":"Second","seconds":0.3}
            ]}}
            """
            let output = FileManager.default.temporaryDirectory.appendingPathComponent(run.uuidString + ".mp4")
            Movie.render(job, to: output) { ok in
                if ok {
                    let receipt = output.deletingPathExtension().appendingPathExtension("ok")
                    try? Data("OK".utf8).write(to: receipt, options: .atomic)
                }
            }
        }
    }
    #endif

    func handle(_ type: String, _ value: String, reply: @escaping Reply) {
        if type == "load" || type == "save" {
            disk.async {
                do {
                    let fm = FileManager.default
                    let dir = try fm.url(for: .applicationSupportDirectory, in: .userDomainMask,
                                         appropriateFor: nil, create: true)
                    let url = dir.appendingPathComponent("Library.json")
                    let result: String
                    if type == "save" {
                        let data = Data(value.utf8)
                        guard data.count <= 60 * 1024 * 1024,
                              try JSONSerialization.jsonObject(with: data) is [String:Any] else {
                            throw CocoaError(.fileWriteOutOfSpace)
                        }
                        try data.write(to: url, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
                        result = "OK"
                    } else {
                        do { result = try String(contentsOf: url, encoding: .utf8) }
                        catch let error as CocoaError where error.code == .fileReadNoSuchFile { result = "" }
                    }
                    DispatchQueue.main.async { reply(result, nil) }
                } catch {
                    DispatchQueue.main.async { reply(nil, "Could not access your local library.") }
                }
            }
            return
        }
        guard presentedViewController == nil, pending == nil, !rendering else {
            reply(nil, "Finish the current action first.")
            return
        }
        switch type {
        case "web":
            let url = URL(string: "https://aiverse-create-explore.agilebutterfly256.chatgpt.site")!
            UIApplication.shared.open(url, options: [:]) { success in
                reply(success ? "OK" : nil, success ? nil : "Could not open the website.")
            }
        case "photo":
            pending = reply
            var config = PHPickerConfiguration()
            config.filter = .images
            config.selectionLimit = 1
            let picker = PHPickerViewController(configuration: config)
            picker.delegate = self
            present(picker, animated: true)
        case "import":
            pending = reply
            let picker = UIDocumentPickerViewController(forOpeningContentTypes: [.json], asCopy: true)
            picker.delegate = self
            picker.allowsMultipleSelection = false
            present(picker, animated: true)
        case "share":
            do {
                let payload = try JSONDecoder().decode([String:String].self, from: Data(value.utf8))
                guard let ext = payload["kind"], ["json", "txt", "wav"].contains(ext),
                      let text = payload["base64"], text.count < 18_000_000,
                      let data = Data(base64Encoded: text) else { throw CocoaError(.fileReadCorruptFile) }
                let url = try Self.exportURL(ext)
                try data.write(to: url, options: .atomic)
                share(url, reply: reply)
            } catch { reply(nil, "Could not prepare this file.") }
        case "movie":
            do {
                let url = try Self.exportURL("mp4")
                rendering = true
                let progress = UIActivityIndicatorView(style: .large)
                progress.center = view.center
                progress.backgroundColor = UIColor.black.withAlphaComponent(0.7)
                progress.bounds.size = CGSize(width: 90, height: 90)
                progress.layer.cornerRadius = 20
                view.addSubview(progress)
                progress.startAnimating()
                Movie.render(value, to: url) { [weak self] ok in
                    progress.removeFromSuperview()
                    self?.rendering = false
                    guard ok, let self else {
                        try? FileManager.default.removeItem(at: url.deletingLastPathComponent())
                        reply(nil, "Movie export failed. Check space and sequence length.")
                        return
                    }
                    self.share(url, reply: reply)
                }
            } catch { reply(nil, "Check available storage and try again.") }
        default: reply(nil, "Unknown action.")
        }
    }

    private static func exportURL(_ ext: String) throws -> URL {
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir.appendingPathComponent("AIverse").appendingPathExtension(ext)
    }

    private func share(_ url: URL, reply: @escaping Reply) {
        let share = UIActivityViewController(activityItems: [url], applicationActivities: nil)
        share.popoverPresentationController?.sourceView = view
        share.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
        share.completionWithItemsHandler = { _, _, _, error in
            try? FileManager.default.removeItem(at: url.deletingLastPathComponent())
            reply(error == nil ? "OK" : nil, error == nil ? nil : "Could not share this file.")
        }
        present(share, animated: true)
    }

    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
        let done = pending
        pending = nil
        done?("", nil)
    }

    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        let done = pending
        pending = nil
        guard let url = urls.first else { done?("", nil); return }
        disk.async {
            do {
                let file = try FileHandle(forReadingFrom: url)
                defer { try? file.close() }
                let limit = 12 * 1024 * 1024
                guard let data = try file.read(upToCount: limit + 1), data.count <= limit,
                      let text = String(data: data, encoding: .utf8) else { throw CocoaError(.fileReadCorruptFile) }
                DispatchQueue.main.async { done?(text, nil) }
            } catch {
                DispatchQueue.main.async { done?(nil, "Choose a JSON project under 12 MB.") }
            }
        }
    }

    func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
        picker.dismiss(animated: true)
        let done = pending
        pending = nil
        guard let provider = results.first?.itemProvider else { done?("", nil); return }
        provider.loadObject(ofClass: UIImage.self) { object, _ in
            guard let source = object as? UIImage, source.size.width > 0, source.size.height > 0 else {
                DispatchQueue.main.async { done?(nil, "Could not read that photo.") }
                return
            }
            let scale = min(1, 1280 / max(source.size.width, source.size.height))
            let size = CGSize(width: source.size.width * scale, height: source.size.height * scale)
            let format = UIGraphicsImageRendererFormat()
            format.scale = 1
            format.opaque = true
            let data = UIGraphicsImageRenderer(size: size, format: format).jpegData(withCompressionQuality: 0.78) { _ in
                source.draw(in: CGRect(origin: .zero, size: size))
            }
            let result = "data:image/jpeg;base64," + data.base64EncodedString()
            DispatchQueue.main.async { done?(result, nil) }
        }
    }
}
