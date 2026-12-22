import UIKit
import WebKit
import PhotosUI
import Vision
import UniformTypeIdentifiers

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?
    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        let w = UIWindow(frame: UIScreen.main.bounds)
        w.rootViewController = TrackerController()
        w.makeKeyAndVisible()
        window = w
        return true
    }
}

final class TrackerController: UIViewController, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate, PHPickerViewControllerDelegate {
    private var web: WKWebView!
    private let recordsKey = "fashabmu.local.records.v1"

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 0.96, green: 0.97, blue: 0.95, alpha: 1)
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .default()
        let contentController = WKUserContentController()
        for name in ["scanPhotos", "savePlans", "shareFile"] { contentController.add(self, name: name) }
        // Only the app's own previously stored records are injected.
        let saved = UserDefaults.standard.string(forKey: recordsKey) ?? "null"
        if let encoded = try? JSONEncoder().encode(saved), let literal = String(data: encoded, encoding: .utf8) {
            contentController.addUserScript(WKUserScript(source: "window.__fashabmuInitialBackup = \(literal);", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        configuration.userContentController = contentController
        web = WKWebView(frame: .zero, configuration: configuration)
        web.navigationDelegate = self
        web.uiDelegate = self
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(web)
        NSLayoutConstraint.activate([
            web.topAnchor.constraint(equalTo: view.topAnchor),
            web.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            web.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            web.trailingAnchor.constraint(equalTo: view.trailingAnchor)
        ])
        guard let home = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "Web") else {
            alert("App resources missing", "Rebuild the application with its Web folder.")
            return
        }
        web.loadFileURL(home, allowingReadAccessTo: home.deletingLastPathComponent())
    }
    override var preferredStatusBarStyle: UIStatusBarStyle { .darkContent }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, message.frameInfo.request.url?.isFileURL == true else { return }
        switch message.name {
        case "savePlans":
            guard let value = message.body as? String, value.utf8.count < 15_000_000,
                  let bytes = value.data(using: .utf8), (try? JSONSerialization.jsonObject(with: bytes)) != nil else { return }
            UserDefaults.standard.set(value, forKey: recordsKey)
        case "scanPhotos": chooseScreenshots()
        case "shareFile": shareFile(message.body)
        default: break
        }
    }
    private func chooseScreenshots() {
        var configuration = PHPickerConfiguration(photoLibrary: .shared())
        configuration.filter = .images
        configuration.selectionLimit = 30
        let picker = PHPickerViewController(configuration: configuration)
        picker.delegate = self
        present(picker, animated: true)
    }
    func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
        picker.dismiss(animated: true)
        guard !results.isEmpty else { return }
        let group = DispatchGroup()
        let lock = NSLock()
        var texts = Array(repeating: "", count: results.count)
        for (index, result) in results.enumerated() {
            guard result.itemProvider.canLoadObject(ofClass: UIImage.self) else { continue }
            group.enter()
            result.itemProvider.loadObject(ofClass: UIImage.self) { object, _ in
                defer { group.leave() }
                guard let image = object as? UIImage else { return }
                // Normalize orientation before passing a CGImage to Vision.
                let format = UIGraphicsImageRendererFormat()
                format.scale = 1
                let normalized = UIGraphicsImageRenderer(size: image.size, format: format).image { _ in image.draw(in: CGRect(origin: .zero, size: image.size)) }
                guard let cgImage = normalized.cgImage else { return }
                let request = VNRecognizeTextRequest()
                request.recognitionLevel = .accurate
                request.usesLanguageCorrection = true
                let handler = VNImageRequestHandler(cgImage: cgImage, options: [:])
                guard (try? handler.perform([request])) != nil else { return }
                let observations = (request.results ?? []).sorted {
                    let delta = $0.boundingBox.midY - $1.boundingBox.midY
                    return abs(delta) > 0.02 ? delta > 0 : $0.boundingBox.minX < $1.boundingBox.minX
                }
                let recognized = observations.compactMap { $0.topCandidates(1).first?.string }.joined(separator: "\n")
                lock.lock(); texts[index] = recognized; lock.unlock()
            }
        }
        group.notify(queue: .main) { [weak self] in
            guard let self = self else { return }
            let combined = texts.filter { !$0.isEmpty }.joined(separator: "\n")
            guard !combined.isEmpty else { self.alert("No text detected", "Choose a clear screenshot of your subscriptions or receipts."); return }
            // A parameter is passed as data, not interpolated as executable code.
            self.web.callAsyncJavaScript("window.receiveScanText(text);", arguments: ["text": combined], in: nil, in: .page) { result in
                if case .failure = result { self.alert("Import unavailable", "Try copying the text and pasting it into Scan & import.") }
            }
        }
    }
    private func shareFile(_ body: Any) {
        guard let info = body as? [String: Any], let name = info["name"] as? String, let contents = info["content"] as? String, !name.contains("/"), !name.contains(".."), contents.utf8.count < 15_000_000 else { return }
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(name)
        do { try contents.write(to: url, atomically: true, encoding: .utf8) } catch { alert("Cannot export", error.localizedDescription); return }
        let share = UIActivityViewController(activityItems: [url], applicationActivities: nil)
        share.popoverPresentationController?.sourceView = view
        share.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
        present(share, animated: true)
    }
    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = navigationAction.request.url else { decisionHandler(.cancel); return }
        if url.isFileURL || url.scheme == "about" { decisionHandler(.allow); return }
        if ["https", "http"].contains(url.scheme ?? "") { UIApplication.shared.open(url) }
        decisionHandler(.cancel)
    }
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = navigationAction.request.url, ["https", "http"].contains(url.scheme ?? "") { UIApplication.shared.open(url) }
        return nil
    }
    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let controller = UIAlertController(title: "Shanuuu’s Subscription Tracker", message: message, preferredStyle: .alert)
        controller.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() })
        present(controller, animated: true)
    }
    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let controller = UIAlertController(title: "Shanuuu’s Subscription Tracker", message: message, preferredStyle: .alert)
        controller.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(false) })
        controller.addAction(UIAlertAction(title: "Continue", style: .default) { _ in completionHandler(true) })
        present(controller, animated: true)
    }
    private func alert(_ title: String, _ message: String) {
        let controller = UIAlertController(title: title, message: message, preferredStyle: .alert)
        controller.addAction(UIAlertAction(title: "OK", style: .default))
        present(controller, animated: true)
    }
}
