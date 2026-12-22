import UIKit
import WebKit
import PhotosUI
import Vision
import UniformTypeIdentifiers
import UserNotifications

@main
final class AppDelegate: UIResponder, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    var window: UIWindow?
    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        UNUserNotificationCenter.current().delegate = self
        let w = UIWindow(frame: UIScreen.main.bounds)
        w.rootViewController = TrackerController()
        w.makeKeyAndVisible()
        window = w
        return true
    }
    func applicationDidBecomeActive(_ application: UIApplication) {
        (window?.rootViewController as? TrackerController)?.refresh()
    }
    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification, withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void) {
        completionHandler([.banner, .list, .sound])
    }
}

final class TrackerController: UIViewController, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate, PHPickerViewControllerDelegate {
    private var web: WKWebView!
    private let recordsKey = "shanuuu.local.records.v1"
    private let trialKey = "shanuuu.local.trialStart"
    private var reminderGeneration = 0
    private var reminderTask: Task<Void, Never>?
    private var notificationPermissionInFlight = false
    private var latestReminderEvents: [[String: Any]] = []
    private let reminderPrefix = "shanuuu-day-"
    private let reminderHistoryKey = "shanuuu.reminder.history.v1"

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 0.96, green: 0.97, blue: 0.95, alpha: 1)
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .default()
        configuration.ignoresViewportScaleLimits = false
        let contentController = WKUserContentController()
        for name in ["scanPhotos", "savePlans", "shareFile", "startTrial", "syncReminders", "openSettings", "requestNotifications", "testNotification"] { contentController.add(self, name: name) }
        // Only the app's own previously stored records are injected.
        let saved = UserDefaults.standard.string(forKey: recordsKey) ?? UserDefaults.standard.string(forKey: "fashabmu.local.records.v1") ?? "null"
        let trialStart = UserDefaults.standard.double(forKey: trialKey)
        contentController.addUserScript(WKUserScript(source: "window.__shanuuuTrialStart = \(trialStart);", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        if let encoded = try? JSONEncoder().encode(saved), let literal = String(data: encoded, encoding: .utf8) {
            contentController.addUserScript(WKUserScript(source: "window.__fashabmuInitialBackup = \(literal);", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        configuration.userContentController = contentController
        web = WKWebView(frame: .zero, configuration: configuration)
        web.navigationDelegate = self
        web.uiDelegate = self
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.scrollView.minimumZoomScale = 1
        web.scrollView.maximumZoomScale = 1
        web.scrollView.bouncesZoom = false
        web.scrollView.pinchGestureRecognizer?.isEnabled = false
        web.pageZoom = 1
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
        guard message.frameInfo.isMainFrame, message.webView === web,
              let url = web.url, url.isFileURL,
              url.lastPathComponent == "index.html" else { return }
        switch message.name {
        case "savePlans":
            guard let value = message.body as? String, value.utf8.count < 15_000_000,
                  let bytes = value.data(using: .utf8), (try? JSONSerialization.jsonObject(with: bytes)) != nil else { return }
            UserDefaults.standard.set(value, forKey: recordsKey)
        case "scanPhotos": chooseScreenshots()
        case "shareFile": shareFile(message.body)
        case "startTrial":
            var start = UserDefaults.standard.double(forKey: trialKey)
            if start == 0 {
                start = Date().timeIntervalSince1970 * 1000
                UserDefaults.standard.set(start, forKey: trialKey)
            }
            web.callAsyncJavaScript("window.receiveTrialStart(start);", arguments: ["start": start], in: nil, in: .page, completionHandler: nil)
        case "syncReminders":
            guard let payload = message.body as? [String: Any], let events = payload["events"] as? [[String: Any]] else { return }
            latestReminderEvents = events
            if !notificationPermissionInFlight { scheduleReminders(events) }
        case "requestNotifications":
            requestNotifications()
        case "testNotification":
            testNotification()
        case "openSettings":
            openNotificationSettings()
        default: break
        }
    }
    func refresh() {
        guard isViewLoaded, let web = web else { return }
        web.evaluateJavaScript("if (window.refreshTracker) window.refreshTracker();", completionHandler: nil)
    }

    private func openNotificationSettings() {
        if let url = URL(string: UIApplication.openNotificationSettingsURLString) {
            UIApplication.shared.open(url) { opened in
                if !opened, let fallback = URL(string: UIApplication.openSettingsURLString) {
                    UIApplication.shared.open(fallback)
                }
            }
        }
    }
    // Explicit permission flow is separate from refresh/scheduling: returning from the
    // iOS prompt cannot cancel the task that requested permission.
    private func requestNotifications() {
        guard !notificationPermissionInFlight else { return }
        notificationPermissionInFlight = true
        reminderTask?.cancel()
        Task { @MainActor [weak self] in
            guard let self = self else { return }
            let center = UNUserNotificationCenter.current()
            let before = await center.notificationSettings()
            do {
                if before.authorizationStatus == .notDetermined || before.authorizationStatus == .provisional {
                    _ = try await center.requestAuthorization(options: [.alert, .sound, .badge])
                }
                let after = await center.notificationSettings()
                self.notificationPermissionInFlight = false
                self.scheduleReminders(self.latestReminderEvents)
                if after.authorizationStatus == .denied {
                    self.alert("Notifications are off", "Open iPhone Settings → Notifications → Shanuuu’s and enable Allow Notifications. Then return here and send a test.")
                } else if [.authorized, .provisional, .ephemeral].contains(after.authorizationStatus) {
                    self.alert("Notifications enabled", "You can now send a test notification. Saved dated plans will be scheduled one day before the due date.")
                } else {
                    self.alert("Permission not enabled", "Check iPhone Settings and try again. Some signing or device settings may prevent notifications.")
                }
            } catch {
                self.notificationPermissionInFlight = false
                self.sendReminderStatus("error", pending: 0, total: 0)
                self.alert("Unable to enable notifications", error.localizedDescription + "\nCheck iPhone settings and your signing configuration.")
            }
        }
    }
    private func testNotification() {
        Task { @MainActor [weak self] in
            guard let self = self else { return }
            let center = UNUserNotificationCenter.current()
            let settings = await center.notificationSettings()
            guard [.authorized, .provisional, .ephemeral].contains(settings.authorizationStatus) else {
                self.requestNotifications()
                return
            }
            let content = UNMutableNotificationContent()
            content.title = "Shanuuu’s reminder test"
            content.body = "Notifications are working. Your dated subscription reminders can be delivered by iOS."
            content.sound = .default
            let trigger = UNTimeIntervalNotificationTrigger(timeInterval: 5, repeats: false)
            do {
                try await center.add(UNNotificationRequest(identifier: "shanuuu-notification-test", content: content, trigger: trigger))
                self.alert("Test scheduled", "Close this message. A notification is scheduled in 5 seconds. iOS notification and Focus settings control delivery.")
            } catch {
                self.alert("Unable to schedule test", error.localizedDescription)
            }
        }
    }

    // Group reminders by due date to maximize coverage within iOS's pending-request limit.
    // Alerts use local time and do not depend on a network connection or background execution.
    private func scheduleReminders(_ events: [[String: Any]]) {
        reminderGeneration += 1
        let generation = reminderGeneration
        reminderTask?.cancel()
        reminderTask = Task { @MainActor [weak self] in
            guard let self = self else { return }
            let center = UNUserNotificationCenter.current()
            let settings = await center.notificationSettings()
            guard !Task.isCancelled, generation == self.reminderGeneration else { return }
            let authorization: String
            switch settings.authorizationStatus {
            case .authorized: authorization = "authorized"
            case .provisional: authorization = "provisional"
            case .ephemeral: authorization = "ephemeral"
            case .denied: authorization = "denied"
            case .notDetermined: authorization = "notDetermined"
            @unknown default: authorization = "unknown"
            }
            guard [.authorized, .provisional, .ephemeral].contains(settings.authorizationStatus) else {
                self.sendReminderStatus(authorization, pending: 0, total: 0)
                return
            }
            let calendar = Calendar.current
            let parser = DateFormatter()
            parser.locale = Locale(identifier: "en_US_POSIX")
            parser.calendar = Calendar(identifier: .gregorian)
            parser.dateFormat = "yyyy-MM-dd"
            parser.timeZone = .current
            parser.isLenient = false
            let now = Date()
            let today = calendar.startOfDay(for: now)
            var grouped: [String: (Date, [String])] = [:]
            for event in events.prefix(70000) {
                guard let text = event["date"] as? String, let due = parser.date(from: text),
                      let name = event["name"] as? String, let kind = event["kind"] as? String,
                      let day = calendar.date(byAdding: .day, value: -1, to: calendar.startOfDay(for: due)),
                      day >= today, let time = calendar.date(bySettingHour: 9, minute: 0, second: 0, of: day) else { continue }
                let key = self.reminderPrefix + text
                let shortName = String(name.prefix(80))
                let shortKind = String(kind.prefix(40))
                let price = event["price"] as? String ?? ""
                let pricePart = price.isEmpty ? "" : " · " + String(price.prefix(40))
                let line = "\(shortName) — \(shortKind)\(pricePart)"
                if grouped[key] == nil { grouped[key] = (time, []) }
                grouped[key]?.1.append(line)
            }
            let existing = await center.pendingNotificationRequests()
            guard !Task.isCancelled, generation == self.reminderGeneration else { return }
            let old = Dictionary(uniqueKeysWithValues: existing.filter { $0.identifier.hasPrefix(self.reminderPrefix) }.map { ($0.identifier, $0) })
            let sorted = grouped.sorted { $0.value.0 < $1.value.0 }
            let available = max(0, 60 - existing.filter { !$0.identifier.hasPrefix(self.reminderPrefix) }.count)
            let selected = Array(sorted.prefix(available))
            let newKeys = Set(selected.map { $0.key })
            center.removePendingNotificationRequests(withIdentifiers: Array(Set(old.keys).subtracting(newKeys)))
            var history = UserDefaults.standard.dictionary(forKey: self.reminderHistoryKey) as? [String: String] ?? [:]
            history = history.filter { grouped[$0.key] != nil }
            var pendingCount = 0
            for (key, entry) in selected {
                guard !Task.isCancelled, generation == self.reminderGeneration else { return }
                let lines = entry.1
                let message = lines.prefix(3).joined(separator: "\n") + (lines.count > 3 ? "\n+" + String(lines.count - 3) + " more — open the tracker" : "")
                if let request = old[key], request.content.body == message { pendingCount += 1; continue }
                // If a same-day alert was already delivered, do not repeatedly show it on launch.
                if entry.0 <= now && old[key] == nil && history[key] == message { continue }
                let content = UNMutableNotificationContent()
                content.title = lines.count == 1 ? "Subscription due tomorrow" : "\(lines.count) subscriptions due tomorrow"
                content.body = message
                content.sound = .default
                let trigger: UNNotificationTrigger
                if entry.0 <= now {
                    trigger = UNTimeIntervalNotificationTrigger(timeInterval: 5, repeats: false)
                } else {
                    let components = calendar.dateComponents([.year, .month, .day, .hour, .minute], from: entry.0)
                    trigger = UNCalendarNotificationTrigger(dateMatching: components, repeats: false)
                }
                do {
                    try await center.add(UNNotificationRequest(identifier: key, content: content, trigger: trigger))
                    history[key] = message
                    pendingCount += 1
                } catch { /* The status reflects only successfully queued requests. */ }
            }
            guard !Task.isCancelled, generation == self.reminderGeneration else { return }
            UserDefaults.standard.set(history, forKey: self.reminderHistoryKey)
            self.sendReminderStatus(authorization, pending: pendingCount, total: sorted.count)
        }
    }
    private func sendReminderStatus(_ authorization: String, pending: Int, total: Int) {
        web.callAsyncJavaScript("window.receiveReminderStatus(status);", arguments: ["status": ["authorization": authorization, "pending": pending, "total": total]], in: nil, in: .page, completionHandler: nil)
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
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        webView.scrollView.setZoomScale(1, animated: false)
        webView.scrollView.pinchGestureRecognizer?.isEnabled = false
        refresh()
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
