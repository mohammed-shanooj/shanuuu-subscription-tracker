import UIKit
import WebKit
import PhotosUI
import Vision
import UniformTypeIdentifiers
import UserNotifications
import AuthenticationServices
import CryptoKit
import Security
import ImageIO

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

final class TrackerController: UIViewController, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate, PHPickerViewControllerDelegate, ASWebAuthenticationPresentationContextProviding {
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
        view.backgroundColor = .white
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .default()
        configuration.ignoresViewportScaleLimits = false
        let contentController = WKUserContentController()
        for name in ["scanPhotos", "savePlans", "shareFile", "startTrial", "syncReminders", "openSettings", "requestNotifications", "testNotification", "trackerAuth", "contactSupport", "settingsAction"] { contentController.add(self, name: name) }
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
        if message.name == "trackerAuth" {
            if let body = message.body as? [String: Any] { authAction(body) }
            return
        }
        if message.name == "contactSupport" { contactSupport(message.body as? String ?? "support"); return }
        guard canUseTracker else { return }
        switch message.name {
        case "savePlans":
            guard let value = message.body as? String, value.utf8.count < 15_000_000,
                  let bytes = value.data(using: .utf8), (try? JSONSerialization.jsonObject(with: bytes)) != nil else { return }
            if let key = scopedRecordsKey { UserDefaults.standard.set(value, forKey: key) }
        case "scanPhotos": chooseScreenshots()
        case "shareFile": shareFile(message.body)
        case "settingsAction": if let body = message.body as? [String: Any] { settingsAction(body) }
        case "startTrial":
            // Native checkout requests never create local real memberships.
            billingAction("billingCreate",body:["plan":"trial","billing_mode":"prepaid"])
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
        if let session = activeSession {
            Task { @MainActor in await self.loadMember(session) }
            if let id = UserDefaults.standard.string(forKey:"shanuuu.test.checkout." + session.id) {
                billingAction("billingStatus",body:["checkout_id":id])
            }
        }
    }


    // Only the native app talks to Supabase. The WebView never receives a session token.
    private struct AuthConfig: Decodable {
        let url: String
        let publishableKey: String
        var base: URL? {
            guard let u = URL(string: url), u.scheme == "https",
                  let h = u.host, h.hasSuffix(".supabase.co"),
                  u.user == nil, u.password == nil, u.query == nil, u.fragment == nil,
                  u.path.isEmpty || u.path == "/", publishableKey.hasPrefix("sb_publishable_") else { return nil }
            return u
        }
    }
    private struct AuthFailure: Error {
        let message: String
        let status: Int
        init(_ message: String, _ status: Int = 0) { self.message = message; self.status = status }
    }
    private struct AccountSession {
        let access: String
        let refresh: String
        let id: String
        let email: String
        let name: String
        let avatarURL: String
        let provider: String
    }
    private lazy var authConfig: AuthConfig? = {
        guard let path = Bundle.main.url(forResource: "auth-config", withExtension: "json", subdirectory: "Web"),
              let bytes = try? Data(contentsOf: path) else { return nil }
        return try? JSONDecoder().decode(AuthConfig.self, from: bytes)
    }()
    private var providerSettings: [String: Bool] = [:]
    private var signupsDisabled = false
    private var emailAutoConfirm = false
    private var providerSettingsKnown = false
    private var activeSession: AccountSession?
    private var serverMember: (id: String, number: Int64, paidPlan: String, paidUntil: Double)?
    private var memberFetchInFlight = false
    private var rememberAccount = false
    private var profilePickerID: String?
    private var profileBusy = false
    private var pendingEmail: String?
    private var recoverySession: AccountSession?
    private var authBusy = false
    private var challenge: (email: String, kind: String, remember: Bool, origin: String, requestedAt: Date)?
    private var oauthSession: ASWebAuthenticationSession?
    private var authEpoch = 0
    private let authHTTP = URLSession(configuration: .ephemeral)
    private var canUseTracker: Bool { activeSession != nil }
    private var scopedRecordsKey: String? {
        if let account = activeSession { return recordsKey + "." + account.id }
        return nil
    }
    private var scopedTrialKey: String {
        if let account = activeSession { return trialKey + "." + account.id }
        return trialKey + ".signed-out"
    }
    private var authKeychainQuery: [String: Any] {
        [kSecClass as String: kSecClassGenericPassword,
         kSecAttrService as String: "com.shanuuu.subscriptiontracker.auth",
         kSecAttrAccount as String: authConfig?.base?.host ?? "unconfigured"]
    }
    private func readRefreshToken() -> String? {
        var query = authKeychainQuery
        query[kSecReturnData as String] = true
        query[kSecMatchLimit as String] = kSecMatchLimitOne
        var item: CFTypeRef?
        guard SecItemCopyMatching(query as CFDictionary, &item) == errSecSuccess,
              let bytes = item as? Data else { return nil }
        return String(data: bytes, encoding: .utf8)
    }
    @discardableResult private func writeRefreshToken(_ value: String?) -> Bool {
        let q = authKeychainQuery
        SecItemDelete(q as CFDictionary)
        guard let value = value else { return true }
        var entry = q
        entry[kSecValueData as String] = Data(value.utf8)
        entry[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
        return SecItemAdd(entry as CFDictionary, nil) == errSecSuccess
    }
    private func authReply(_ payload: [String: Any]) {
        var result = payload
        result["configured"] = authConfig?.base != nil
        result["emailReady"] = providerSettings["email"] ?? true
        result["googleEnabled"] = providerSettings["google"] == true
        result["githubEnabled"] = providerSettings["github"] == true
        result["providerSettingsKnown"] = providerSettingsKnown
        result["signupsDisabled"] = signupsDisabled
        web.callAsyncJavaScript("window.receiveTrackerAuth(result);", arguments: ["result": result], in: nil, in: .page, completionHandler: nil)
    }
    private func authCall(_ path: String, method: String = "POST", body: [String: Any]? = nil, token: String? = nil) async throws -> [String: Any] {
        guard let config = authConfig, let base = config.base,
              let url = URL(string: "/auth/v1/" + path, relativeTo: base)?.absoluteURL,
              url.host == base.host else { throw AuthFailure("Account setup is not available.") }
        var request = URLRequest(url: url, timeoutInterval: path == "settings" ? 8 : 25)
        request.httpMethod = method
        request.setValue(config.publishableKey, forHTTPHeaderField: "apikey")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        if let token = token { request.setValue("Bearer " + token, forHTTPHeaderField: "Authorization") }
        if let body = body { request.httpBody = try JSONSerialization.data(withJSONObject: body) }
        let (bytes, response) = try await authHTTP.data(for: request)
        guard let http = response as? HTTPURLResponse else { throw AuthFailure("No response from account service.") }
        let object = (try? JSONSerialization.jsonObject(with: bytes)) as? [String: Any] ?? [:]
        guard (200..<300).contains(http.statusCode) else {
            let code = object["error_code"] as? String ?? object["code"] as? String ?? ""
            let message: String
            switch code {
            case "invalid_credentials": message = "Email or password is incorrect."
            case "email_not_confirmed": message = "Confirm your email address before signing in."
            case "otp_expired": message = "That code has expired or is incorrect. Request a new code."
            case "weak_password": message = "Choose a stronger password."
            case "email_address_not_authorized": message = "Email delivery is restricted by the account service. Contact support to activate email delivery."
            case "over_email_send_rate_limit", "over_request_rate_limit": message = "Too many email requests. Wait before requesting another code."
            case "otp_disabled": message = "Email-code sign-in requires an existing account or enabled email registration. Try signing up, or use another sign-in method."
            case "email_provider_disabled", "signup_disabled": message = "Registration is not enabled on the account service. Please contact support."
            case "user_already_exists", "email_exists": message = "If you already have an account, log in or recover your password."
            case "provider_disabled": message = "This sign-in provider is not enabled yet."
            case "unexpected_failure" where ["signup","recover","otp","resend","user"].contains(path) && http.statusCode >= 500: message = "The email service could not send the verification message. Please try later or contact support. Your password is not the cause of this server error."
            default: message = http.statusCode == 429 ? "Too many requests. Try again later." : "Authentication was unsuccessful. Check your details or try again."
            }
            throw AuthFailure(message, http.statusCode)
        }
        return object
    }
    private func loadProviderSettings() async throws {
        let settings = try await authCall("settings", method: "GET")
        guard let external = settings["external"] as? [String: Bool] else {
            throw AuthFailure("Could not read sign-in provider settings.")
        }
        providerSettings = external
        signupsDisabled = settings["disable_signup"] as? Bool ?? false
        emailAutoConfirm = settings["mailer_autoconfirm"] as? Bool ?? false
        providerSettingsKnown = true
    }
    private func validateSession(_ payload: [String: Any]) async throws -> AccountSession {
        guard let access = payload["access_token"] as? String, !access.isEmpty,
              let refresh = payload["refresh_token"] as? String, !refresh.isEmpty else {
            throw AuthFailure("No verified account session was returned.")
        }
        let identity = try await authCall("user", method: "GET", token: access)
        guard let rawID = identity["id"] as? String, let uuid = UUID(uuidString: rawID),
              let email = identity["email"] as? String, !email.isEmpty,
              (identity["is_anonymous"] as? Bool) != true,
              let confirmed = identity["email_confirmed_at"] as? String, !confirmed.isEmpty else {
            throw AuthFailure("The account could not be verified.")
        }
        let meta = identity["user_metadata"] as? [String: Any] ?? [:]
        let name = ([meta["full_name"], meta["name"], meta["user_name"], meta["preferred_username"]].compactMap { $0 as? String }.first { !$0.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty } ?? "").prefix(100)
        let photo = ([meta["avatar_url"], meta["picture"]].compactMap { $0 as? String }.first { !$0.isEmpty } ?? "")
        let appMetadata = identity["app_metadata"] as? [String: Any] ?? [:]
        let provider = appMetadata["provider"] as? String ?? "unknown"
        return AccountSession(access: access, refresh: refresh, id: uuid.uuidString.lowercased(), email: email, name: String(name), avatarURL: photo, provider: provider)
    }
    private func enterAccount(_ session: AccountSession, remember: Bool, askToRemember: Bool = false) {
        activeSession = session
        cloudSnapshot = nil
        cloudBusy = false
        serverMember = nil
        memberFetchInFlight = false
        rememberAccount = remember && !askToRemember
        pendingEmail = UserDefaults.standard.string(forKey: profileKey(session.id) + ".pendingEmail")
        if pendingEmail?.caseInsensitiveCompare(session.email) == .orderedSame { pendingEmail = nil; UserDefaults.standard.removeObject(forKey:profileKey(session.id) + ".pendingEmail") }
        challenge = nil
        recoverySession = nil
        let saved = writeRefreshToken(rememberAccount ? session.refresh : nil)
        let records = scopedRecordsKey.flatMap { UserDefaults.standard.string(forKey: $0) } ?? "null"
        authReply(["event": "session", "user": accountProfile(session),
                   "records": records, "trialStart": UserDefaults.standard.double(forKey: scopedTrialKey),
                   "rememberSaved": saved])
        Task { @MainActor in await self.loadMember(session) }
        Task { @MainActor in await self.loadProviderAvatar(session) }
        billingAction("billingList",body:[:])
        if askToRemember && remember { offerRememberSignIn(session) }
    }
    // Save only a verified, revocable session token. Never persist or collect
    // an email password or an OAuth provider's password in the app.
    private func offerRememberSignIn(_ session: AccountSession) {
        let epoch = authEpoch
        let prompt = UIAlertController(title: "Save sign-in on this iPhone?",
            message: "Keep your account signed in securely using the iPhone Keychain. Your password is not stored by Shanuuu’s. You can sign out in Settings.", preferredStyle: .alert)
        prompt.addAction(UIAlertAction(title: "Not Now", style: .cancel))
        prompt.addAction(UIAlertAction(title: "Save Sign-In", style: .default) { [weak self] _ in
            guard let self = self, self.authEpoch == epoch, let current = self.activeSession, current.id == session.id else { return }
            if self.writeRefreshToken(current.refresh) { self.rememberAccount = true }
            else { self.alert("Sign-in was not saved", "Your account is signed in for this session. Sign in again next time.") }
        })
        // OAuth dismisses its browser asynchronously; present after dismissal.
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { [weak self] in
            guard let self = self, self.authEpoch == epoch, self.activeSession?.id == session.id else { return }
            if self.presentedViewController == nil { self.present(prompt, animated: true) }
        }
    }
    private func loadMember(_ session: AccountSession) async {
        guard activeSession?.id == session.id, !memberFetchInFlight,
              let config = authConfig, let base = config.base,
              let url = URL(string: "/rest/v1/tracker_members?select=member_number,paid_plan,paid_until", relativeTo: base)?.absoluteURL,
              url.host == base.host else { return }
        memberFetchInFlight = true
        let epoch = authEpoch
        defer { if authEpoch == epoch { memberFetchInFlight = false } }
        func request(_ token: String) -> URLRequest {
            var request = URLRequest(url: url, timeoutInterval: 12)
            request.setValue(config.publishableKey, forHTTPHeaderField: "apikey")
            request.setValue("Bearer " + token, forHTTPHeaderField: "Authorization")
            request.setValue("application/json", forHTTPHeaderField: "Accept")
            return request
        }
        do {
            var (bytes, response) = try await authHTTP.data(for: request(session.access))
            if (response as? HTTPURLResponse)?.statusCode == 401,
               authEpoch == epoch, activeSession?.id == session.id, !authBusy, !profileBusy {
                profileBusy = true
                defer { if authEpoch == epoch { profileBusy = false } }
                let fresh = try await refreshVerifiedAccount(session.id, epoch: epoch)
                (bytes, response) = try await authHTTP.data(for: request(fresh.access))
            }
            guard authEpoch == epoch, let current = activeSession, current.id == session.id,
                  (response as? HTTPURLResponse)?.statusCode == 200,
                  let rows = try JSONSerialization.jsonObject(with: bytes) as? [[String: Any]],
                  rows.count == 1, let row = rows.first,
                  let number = (row["member_number"] as? NSNumber)?.int64Value, number >= 11111 else { return }
            let iso = ISO8601DateFormatter()
            iso.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
            var until = 0.0
            if let raw = row["paid_until"] as? String, let date = iso.date(from: raw) ?? ISO8601DateFormatter().date(from: raw) {
                until = date.timeIntervalSince1970 * 1000
            }
            serverMember = (session.id, number, row["paid_plan"] as? String ?? "", until)
            UserDefaults.standard.set(String(number), forKey: profileKey(session.id) + ".memberNumber")
            emitProfile(current)
        } catch { /* Keep the existing verified display ID on transient failure. */ }
    }
    private func clearAccount() {
        authEpoch += 1
        activeSession = nil
        cloudSnapshot = nil
        cloudBusy = false
        billingBusy = false
        serverMember = nil
        memberFetchInFlight = false
        rememberAccount = false
        pendingEmail = nil
        profileBusy = false
        profilePickerID = nil
        recoverySession = nil
        challenge = nil
        oauthSession?.cancel()
        oauthSession = nil
        authBusy = false
        writeRefreshToken(nil)
        latestReminderEvents = []
        UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: ["shanuuu-pro-preview"])
        scheduleReminders([])
        web.callAsyncJavaScript("window.clearTrackerAccount();", arguments: [:], in: nil, in: .page, completionHandler: nil)
    }
    private func authAction(_ body: [String: Any]) {
        guard let action = body["action"] as? String else { return }
        if action.hasPrefix("profile") { handleProfileAction(action, body: body); return }
        if action == "cancel" { authEpoch += 1; challenge = nil; recoverySession = nil; oauthSession?.cancel(); oauthSession = nil; authBusy = false; return }
        if action == "logoutAll" {
            guard let session = activeSession, !authBusy, !profileBusy else {
                authReply(["event":"profileError","message":"Sign in and wait for other account updates."]); return
            }
            authBusy = true
            let epoch = authEpoch
            Task { @MainActor in
                defer { if self.authEpoch == epoch { self.authBusy = false } }
                do {
                    let fresh = try await self.refreshVerifiedAccount(session.id, epoch: epoch)
                    _ = try await self.authCall("logout?scope=global", token: fresh.access)
                    guard self.authEpoch == epoch else { return }
                    self.clearAccount()
                    self.authReply(["event":"signedOut","message":"Signed out. Other sessions must sign in again after their access tokens expire."])
                } catch {
                    if self.authEpoch == epoch { self.authReply(["event":"profileError","message":"Could not sign out other sessions. Please retry."]) }
                }
            }
            return
        }
        if action == "logout" {
            let token = activeSession?.access
            clearAccount()
            authReply(["event":"signedOut"])
            if let token = token { Task { _ = try? await authCall("logout?scope=local", token: token) } }
            return
        }
        guard !authBusy else { return }
        let email = (body["email"] as? String ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        let password = body["password"] as? String ?? ""
        let code = body["code"] as? String ?? ""
        let remember = body["remember"] as? Bool ?? true
        guard authConfig?.base != nil else { authReply(["event":action == "status" ? "signedOut" : "error","message":"Online accounts are not connected yet."]); return }
        authBusy = true
        let epoch = authEpoch
        Task { @MainActor in
            defer { if epoch == self.authEpoch && self.oauthSession == nil { self.authBusy = false } }
            do {
                if action == "status" {
                    // The launch cover remains visible while restoring the verified session.
                    // Do not delay an existing session with a redundant provider lookup.
                    if let token = self.readRefreshToken() {
                        let payload = try await self.authCall("token?grant_type=refresh_token", body: ["refresh_token": token])
                        guard epoch == self.authEpoch else { return }
                        if let rotated = payload["refresh_token"] as? String { _ = self.writeRefreshToken(rotated) }
                        let session = try await self.validateSession(payload)
                        guard epoch == self.authEpoch else { return }
                        self.enterAccount(session, remember: true)
                    } else { self.authReply(["event":"signedOut"]) }
                    return
                }
                if action == "oauth" {
                    guard let provider = body["provider"] as? String, ["github","google"].contains(provider) else { throw AuthFailure("Unknown sign-in provider.") }
                    try await self.loadProviderSettings()
                    guard epoch == self.authEpoch else { return }
                    guard self.providerSettings[provider] == true else { throw AuthFailure("\(provider == "github" ? "GitHub" : "Google") sign-in is not enabled on the account service yet. Try another sign-in method or contact support.") }
                    self.startOAuth(provider: provider, remember: remember)
                    return
                }
                let result: [String: Any]
                if action == "login" {
                    result = try await self.authCall("token?grant_type=password", body: ["email": email, "password": password])
                } else if action == "signup" {
                    guard password.count >= 8 else { throw AuthFailure("Use at least 8 characters.") }
                    try await self.loadProviderSettings()
                    guard epoch == self.authEpoch else { return }
                    guard !self.signupsDisabled, !self.emailAutoConfirm, self.providerSettings["email"] == true else {
                        throw AuthFailure("Verified email registration is not enabled on the account service. Contact support.")
                    }
                    result = try await self.authCall("signup", body: ["email": email, "password": password])
                    // Production email confirmation is required. Never unlock an unverified signup.
                    if result["access_token"] == nil {
                        guard epoch == self.authEpoch else { return }
                        self.challenge = (email, "email", remember, "signup", Date())
                        self.authReply(["event":"verify", "email": email, "retryAfterSeconds":60]); return
                    }
                } else if action == "forgot" || action == "otp" {
                    let path = action == "forgot" ? "recover" : "otp"
                    try await self.loadProviderSettings()
                    guard epoch == self.authEpoch else { return }
                    guard self.providerSettings["email"] == true else { throw AuthFailure("Email sign-in is not enabled. Contact support.") }
                    // New OTP accounts must confirm their email; existing accounts can still sign in.
                    let allowNew = !self.signupsDisabled && !self.emailAutoConfirm
                    let request: [String: Any] = action == "forgot" ? ["email":email] : ["email":email, "create_user":allowNew]
                    _ = try await self.authCall(path, body: request)
                    guard epoch == self.authEpoch else { return }
                    self.challenge = (email, action == "forgot" ? "recovery" : "email", remember, action, Date())
                    self.authReply(["event":action == "forgot" ? "recovery" : "verify", "email":email, "retryAfterSeconds":60]); return
                } else if action == "resendCode" {
                    guard var pending = self.challenge, self.recoverySession == nil else {
                        throw AuthFailure("Request an email code first.")
                    }
                    // Keep the original address, purpose and remember preference.
                    // Enforce the cooldown natively even when the WebView is backgrounded.
                    let remaining = Int(ceil(60 - Date().timeIntervalSince(pending.requestedAt)))
                    guard remaining <= 0 else {
                        self.authReply(["event":"resendWait","retryAfterSeconds":remaining,"message":"Please wait before requesting another code."]); return
                    }
                    pending.requestedAt = Date()
                    self.challenge = pending
                    switch pending.origin {
                    case "signup":
                        _ = try await self.authCall("resend", body: ["type":"signup","email":pending.email])
                    case "forgot":
                        _ = try await self.authCall("recover", body: ["email":pending.email])
                    case "otp":
                        _ = try await self.authCall("otp", body: ["email":pending.email,"create_user":false])
                    default: throw AuthFailure("Request an email code first.")
                    }
                    guard epoch == self.authEpoch else { return }
                    pending.requestedAt = Date()
                    self.challenge = pending
                    self.authReply(["event":pending.kind == "recovery" ? "recovery" : "verify", "email":pending.email, "resent":true, "retryAfterSeconds":60]); return
                } else if action == "verify" || action == "recovery" {
                    guard let pending = self.challenge, pending.email == email,
                          (action == "recovery") == (pending.kind == "recovery"),
                          (6...10).contains(code.count), code.allSatisfy({$0.isNumber}) else {
                        throw AuthFailure("Request an email code first.")
                    }
                    result = try await self.authCall("verify", body: ["email":email,"token":code,"type":pending.kind])
                    let session = try await self.validateSession(result)
                    guard epoch == self.authEpoch else { return }
                    if action == "recovery" {
                        self.recoverySession = session
                        self.authReply(["event":"reset"])
                    } else { self.enterAccount(session, remember: pending.remember, askToRemember: true) }
                    return
                } else if action == "reset" {
                    guard let session = self.recoverySession, password.count >= 8 else { throw AuthFailure("Verify your recovery code first and choose a longer password.") }
                    _ = try await self.authCall("user", method:"PUT", body:["password":password], token:session.access)
                    _ = try? await self.authCall("logout?scope=local", token:session.access)
                    guard epoch == self.authEpoch else { return }
                    self.recoverySession = nil
                    self.challenge = nil
                    self.writeRefreshToken(nil)
                    self.authReply(["event":"passwordChanged", "message":"Password updated. Log in with your new password."])
                    return
                } else { throw AuthFailure("Unknown account action.") }
                let session = try await self.validateSession(result)
                guard epoch == self.authEpoch else { return }
                self.enterAccount(session, remember: remember, askToRemember: true)
            } catch let failure as AuthFailure {
                guard epoch == self.authEpoch else { return }
                if action == "status" {
                    if [400,401,403].contains(failure.status) { self.writeRefreshToken(nil); self.authReply(["event":"signedOut","message":"Your session expired. Please sign in again."]) }
                    else { self.authReply(["event":"restoreFailed","message":"Could not restore your session. Please retry when connected."]) }
                } else { self.authReply(["message":failure.message]) }
            } catch {
                guard epoch == self.authEpoch else { return }
                self.authReply(["event": action == "status" ? "restoreFailed" : "error", "message":"Could not reach the account service. Check your internet connection."])
            }
        }
    }
    private func base64URL(_ data: Data) -> String {
        data.base64EncodedString().replacingOccurrences(of:"+",with:"-").replacingOccurrences(of:"/",with:"_").replacingOccurrences(of:"=",with:"")
    }
    private func startOAuth(provider: String, remember: Bool) {
        guard let config = authConfig, let base = config.base,
              ["github","google"].contains(provider), providerSettings[provider] == true else {
            authReply(["message":"This provider is not connected yet."]); return
        }
        var random = [UInt8](repeating:0,count:32)
        guard SecRandomCopyBytes(kSecRandomDefault, random.count, &random) == errSecSuccess else {
            authReply(["message":"Unable to start secure sign-in."]); return
        }
        let verifier = base64URL(Data(random))
        let hash = base64URL(Data(SHA256.hash(data:Data(verifier.utf8))))
        guard var components = URLComponents(url:base.appendingPathComponent("auth/v1/authorize"),resolvingAgainstBaseURL:false) else { authReply(["message":"Unable to open provider sign-in."]); return }
        components.queryItems = [URLQueryItem(name:"provider",value:provider),URLQueryItem(name:"redirect_to",value:"shanuuu-auth://callback"),URLQueryItem(name:"code_challenge",value:hash),URLQueryItem(name:"code_challenge_method",value:"s256")]
        if provider == "github" { components.queryItems?.append(URLQueryItem(name:"scopes",value:"read:user user:email")) }
        guard let url = components.url else { authReply(["message":"Unable to open provider sign-in."]); return }
        authBusy = true
        let epoch = authEpoch
        let session = ASWebAuthenticationSession(url:url,callbackURLScheme:"shanuuu-auth") { [weak self] callback,error in
            Task { @MainActor in
                guard let self = self, epoch == self.authEpoch else { return }
                defer { self.oauthSession = nil; self.authBusy = false }
                guard error == nil, let callback = callback, callback.scheme == "shanuuu-auth", callback.host == "callback",
                      let code = URLComponents(url:callback,resolvingAgainstBaseURL:false)?.queryItems?.first(where:{$0.name == "code"})?.value,
                      !code.isEmpty else { self.authReply(["message":"Sign-in was cancelled or did not complete."]); return }
                do {
                    let payload = try await self.authCall("token?grant_type=pkce",body:["auth_code":code,"code_verifier":verifier])
                    let identity = try await self.validateSession(payload)
                    if self.authEpoch == epoch { self.enterAccount(identity,remember:remember,askToRemember:true) }
                } catch { if self.authEpoch == epoch { self.authReply(["message":"Could not verify the provider sign-in."]) } }
            }
        }
        session.presentationContextProvider = self
        session.prefersEphemeralWebBrowserSession = !remember
        oauthSession = session
        if !session.start() { authBusy = false; oauthSession = nil; authReply(["message":"The sign-in browser could not open."]) }
    }
    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        return view.window ?? ASPresentationAnchor()
    }
    // Profile fields are presentation data, never authorization claims.
    // Photos and display-name overrides are stored privately per verified account on this device.
    private func profileKey(_ id: String) -> String { "shanuuu.profile.v1." + id }
    private func accountProfile(_ session: AccountSession) -> [String: Any] {
        let key = profileKey(session.id)
        let d = UserDefaults.standard
        let name = d.string(forKey:key + ".name") ?? session.name
        let photo = d.data(forKey:key + ".photo").map { "data:image/jpeg;base64," + $0.base64EncodedString() } ?? ""
        let member = serverMember?.id == session.id ? serverMember : nil
        let cachedNumber = d.string(forKey: key + ".memberNumber").flatMap { Int64($0) }
        let number = member?.number ?? cachedNumber
        let displayId = number.map { "sbt-" + String($0) } ?? ""
        return ["id":session.id,"email":session.email,"name":name,"photo":photo,"pendingEmail":pendingEmail ?? "", "provider":session.provider, "memberId":displayId, "paidPlan":member?.paidPlan ?? "", "paidUntil":member?.paidUntil ?? 0, "legacyBackupAvailable":legacyRecords() != nil]
    }
    private func emitProfile(_ session: AccountSession, message: String = "") {
        guard activeSession?.id == session.id else { return }
        authReply(["event":"profile","user":accountProfile(session),"message":message])
    }
    private func jpegAvatar(_ image: UIImage) -> Data? {
        guard image.size.width > 0, image.size.height > 0 else { return nil }
        let side: CGFloat = 240
        let scale = max(side/image.size.width,side/image.size.height)
        let size = CGSize(width:image.size.width*scale,height:image.size.height*scale)
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1; format.opaque = true
        let output = UIGraphicsImageRenderer(size:CGSize(width:side,height:side),format:format).image { context in
            context.cgContext.setFillColor(UIColor.white.cgColor); context.cgContext.fill(CGRect(x:0,y:0,width:side,height:side))
            image.draw(in:CGRect(x:(side-size.width)/2,y:(side-size.height)/2,width:size.width,height:size.height))
        }
        return output.jpegData(compressionQuality:0.78)
    }
    private func trustedAvatarURL(_ url: URL) -> Bool {
        guard url.scheme == "https", let host = url.host?.lowercased(), url.user == nil, url.password == nil else { return false }
        return host == "avatars.githubusercontent.com" || host == "googleusercontent.com" || host.hasSuffix(".googleusercontent.com")
    }
    private func loadProviderAvatar(_ session: AccountSession) async {
        let key = profileKey(session.id)
        let d = UserDefaults.standard
        guard d.data(forKey:key + ".photo") == nil, !d.bool(forKey:key + ".customPhoto"),
              let url = URL(string:session.avatarURL),trustedAvatarURL(url) else { return }
        do {
            let (bytes,response) = try await URLSession.shared.data(from:url)
            guard activeSession?.id == session.id, let http = response as? HTTPURLResponse,(200..<300).contains(http.statusCode),
                  let final = http.url,trustedAvatarURL(final),bytes.count < 4_000_000,!d.bool(forKey:key + ".customPhoto"),
                  let image = UIImage(data:bytes),let jpeg = jpegAvatar(image) else { return }
            d.set(jpeg,forKey:key + ".photo"); emitProfile(session)
        } catch { /* initials are an honest fallback */ }
    }
    private func chooseProfilePhoto(_ id: String) {
        guard activeSession?.id == id else { return }
        profilePickerID = id
        var config = PHPickerConfiguration(photoLibrary:.shared())
        config.selectionLimit = 1; config.filter = .images
        let picker = PHPickerViewController(configuration:config)
        picker.delegate = self
        present(picker,animated:true)
    }
    private func refreshVerifiedAccount(_ id: String, epoch: Int) async throws -> AccountSession {
        guard let old = activeSession,old.id == id else { throw AuthFailure("Sign in first.") }
        let payload = try await authCall("token?grant_type=refresh_token",body:["refresh_token":old.refresh])
        guard authEpoch == epoch, activeSession?.id == id else { throw AuthFailure("Account changed. Try again.") }
        if rememberAccount, let rotated = payload["refresh_token"] as? String { _ = writeRefreshToken(rotated) }
        let session = try await validateSession(payload)
        guard authEpoch == epoch, activeSession?.id == id, session.id == id else { throw AuthFailure("Account changed. Try again.") }
        activeSession = session
        if rememberAccount { _ = writeRefreshToken(session.refresh) }
        return session
    }
    private func handleProfileAction(_ action: String, body: [String: Any]) {
        guard let session = activeSession else { authReply(["event":"profileError","message":"Sign in to manage your account."]);return }
        let key = profileKey(session.id), d = UserDefaults.standard
        if action == "profileName" {
            let name = String((body["name"] as? String ?? "").trimmingCharacters(in:.whitespacesAndNewlines).prefix(100))
            d.set(name,forKey:key + ".name");emitProfile(session,message:"Name saved.");return
        }
        if action == "profilePhoto" { chooseProfilePhoto(session.id);return }
        if action == "profileRemovePhoto" {
            d.removeObject(forKey:key + ".photo");d.set(true,forKey:key + ".customPhoto");emitProfile(session,message:"Photo removed.");return
        }
        guard !profileBusy else { authReply(["event":"profileError","message":"Please wait for the current request."]);return }
        let email = (body["email"] as? String ?? "").trimmingCharacters(in:.whitespacesAndNewlines)
        let code = body["code"] as? String ?? ""
        let epoch = authEpoch
        profileBusy = true
        Task { @MainActor in
            defer { if self.authEpoch == epoch { self.profileBusy = false } }
            do {
                if action == "profileEmailStart" {
                    guard !email.isEmpty,email.count <= 254,email.contains("@"),email.caseInsensitiveCompare(session.email) != .orderedSame else { throw AuthFailure("Enter a different valid email address.") }
                    let fresh = try await self.refreshVerifiedAccount(session.id,epoch:epoch)
                    _ = try await self.authCall("user",method:"PUT",body:["email":email],token:fresh.access)
                    guard self.authEpoch == epoch,self.activeSession?.id == session.id else { return }
                    self.pendingEmail = email;d.set(email,forKey:key + ".pendingEmail")
                    self.emitProfile(fresh,message:"Check both your current and new email inboxes for confirmation codes.")
                } else if action == "profileEmailVerify" {
                    guard let pending = self.pendingEmail,
                          email.caseInsensitiveCompare(session.email) == .orderedSame || email.caseInsensitiveCompare(pending) == .orderedSame,
                          (6...10).contains(code.count),code.unicodeScalars.allSatisfy({(48...57).contains($0.value)}) else { throw AuthFailure("Choose the address that received your email-change code.") }
                    let result = try await self.authCall("verify",body:["email":email,"token":code,"type":"email_change"])
                    guard self.authEpoch == epoch,self.activeSession?.id == session.id else { return }
                    if result["access_token"] != nil {
                        let updated = try await self.validateSession(result)
                        guard self.authEpoch == epoch,self.activeSession?.id == session.id,updated.id == session.id else { throw AuthFailure("The email-change code did not match this account.") }
                        self.activeSession = updated
                        if self.rememberAccount { _ = self.writeRefreshToken(updated.refresh) }
                        if updated.email.caseInsensitiveCompare(pending) == .orderedSame {
                            self.pendingEmail = nil;d.removeObject(forKey:key + ".pendingEmail")
                            self.emitProfile(updated,message:"Verified email updated.")
                        } else { self.emitProfile(updated,message:"Confirm the other email address to finish the change.") }
                    } else { self.emitProfile(session,message:"Code accepted. Confirm the other email address if required.") }
                } else { throw AuthFailure("Unknown profile action.") }
            } catch let failure as AuthFailure {
                if self.authEpoch == epoch { self.authReply(["event":"profileError","message":failure.message]) }
            } catch { if self.authEpoch == epoch { self.authReply(["event":"profileError","message":"Could not reach the account service. Please try again."]) } }
        }
    }
    private func legacyRecords() -> String? {
        UserDefaults.standard.string(forKey: recordsKey) ?? UserDefaults.standard.string(forKey: "fashabmu.local.records.v1")
    }
    private func composeSupport(subject: String, body: String) {
        var components = URLComponents()
        components.scheme = "mailto"
        components.path = "mohammedshanooj03@gmail.com"
        components.queryItems = [URLQueryItem(name: "subject", value: subject), URLQueryItem(name: "body", value: body)]
        guard let url = components.url else { return }
        UIApplication.shared.open(url) { success in
            if !success { self.alert("Mail unavailable", "Open your preferred mail app and message mohammedshanooj03@gmail.com.") }
        }
    }
    // Razorpay TEST only. Account JWT stays in native code; the server owns prices and verification.
    private var billingBusy = false
    private func billingReply(_ result: [String: Any], accountID: String) {
        guard activeSession?.id == accountID else { return }
        var payload = result
        payload["accountID"] = accountID
        web.callAsyncJavaScript("if(window.receiveTestBilling) window.receiveTestBilling(result);", arguments: ["result": payload], in: nil, in: .page, completionHandler: nil)
    }
    private func billingAction(_ action: String, body: [String: Any]) {
        guard let session = activeSession, let config = authConfig, let base = config.base,
              let url = URL(string: "/functions/v1/razorpay-test-checkout", relativeTo: base)?.absoluteURL,
              url.host == base.host, !billingBusy else { return }
        let epoch = authEpoch
        var parameters: [String: Any] = [:]
        let opensCheckout = action == "billingCreate" || action == "billingResume"
        switch action {
        case "billingList": parameters["action"] = "list"
        case "billingCreate":
            guard let plan = body["plan"] as? String, ["trial","monthly","quarterly","halfyearly","yearly","lifetime"].contains(plan),
                  let mode = body["billing_mode"] as? String, ["prepaid","auto_renew"].contains(mode) else { return }
            parameters = ["action":"create","plan":plan,"billing_mode":mode]
        case "billingStatus", "billingResume", "billingCancel":
            guard let raw = body["checkout_id"] as? String, let id = UUID(uuidString:raw) else { return }
            parameters = ["action":action == "billingCancel" ? "cancel" : "status", "checkout_id":id.uuidString.lowercased()]
        default: return
        }
        billingBusy = true
        Task { @MainActor in
            defer { if authEpoch == epoch { billingBusy = false } }
            do {
                let bytes = try JSONSerialization.data(withJSONObject:parameters)
                func request(_ token: String) -> URLRequest {
                    var r = URLRequest(url:url,timeoutInterval:45)
                    r.httpMethod = "POST"
                    r.setValue(config.publishableKey,forHTTPHeaderField:"apikey")
                    r.setValue("Bearer " + token,forHTTPHeaderField:"Authorization")
                    r.setValue("application/json",forHTTPHeaderField:"Content-Type")
                    r.httpBody = bytes
                    return r
                }
                var (data, response) = try await authHTTP.data(for:request(session.access))
                if (response as? HTTPURLResponse)?.statusCode == 401,
                   authEpoch == epoch, activeSession?.id == session.id, !authBusy, !profileBusy {
                    profileBusy = true
                    defer { if authEpoch == epoch { profileBusy = false } }
                    let fresh = try await refreshVerifiedAccount(session.id,epoch:epoch)
                    (data,response) = try await authHTTP.data(for:request(fresh.access))
                }
                guard authEpoch == epoch, activeSession?.id == session.id else { return }
                guard let http = response as? HTTPURLResponse,
                      var result = try JSONSerialization.jsonObject(with:data) as? [String:Any],
                      result["mode"] as? String == "test" else {
                    throw AuthFailure("Test Checkout returned an unexpected response.")
                }
                if !(200..<300).contains(http.statusCode) {
                    billingReply(["error":result["error"] as? String ?? "checkout_service_unavailable"],accountID:session.id)
                    return
                }
                var checkoutURL: URL?
                if var checkout = result["checkout"] as? [String:Any] {
                    if let raw = checkout.removeValue(forKey:"checkout_url") as? String,
                       let candidate = URL(string:raw), candidate.scheme == "https",
                       candidate.user == nil, candidate.password == nil, candidate.port == nil,
                       let host = candidate.host?.lowercased(),
                       host == "rzp.io" || host == "razorpay.com" || host.hasSuffix(".razorpay.com") {
                        checkoutURL = candidate
                    }
                    result["checkout"] = checkout
                    if let id = checkout["id"] as? String, let state = checkout["status"] as? String {
                        let storageKey = "shanuuu.test.checkout." + session.id
                        if ["open","refund_pending","verified"].contains(state) { UserDefaults.standard.set(id,forKey:storageKey) }
                        else if UserDefaults.standard.string(forKey:storageKey) == id { UserDefaults.standard.removeObject(forKey:storageKey) }
                    }
                }
                if let list = result["checkouts"] as? [[String:Any]] {
                    result["checkouts"] = list.map { item in var safe = item; safe.removeValue(forKey:"checkout_url"); return safe }
                }
                billingReply(result,accountID:session.id)
                if opensCheckout {
                    if let checkoutURL = checkoutURL {
                        UIApplication.shared.open(checkoutURL) { success in
                            if !success { self.billingReply(["error":"checkout_open_failed"],accountID:session.id) }
                        }
                    }
                }
            } catch {
                if authEpoch == epoch { billingReply(["error":"checkout_service_unavailable"],accountID:session.id) }
            }
        }
    }
    // Explicitly opt-in, manual cloud backup. The native bridge owns access tokens.
    // Never overwrite a cloud copy that changed since the user compared revisions.
    private struct CloudSnapshot {
        let account: String
        let raw: String?
        let revision: Int64?
        let payload: [String: Any]?
    }
    private var cloudSnapshot: CloudSnapshot?
    private var cloudBusy = false
    private func cloudPrefs(_ account: String) -> String { "shanuuu.cloud." + account }
    private func cloudDigest(_ raw: String?) -> String {
        SHA256.hash(data: Data((raw ?? "null").utf8)).map { String(format:"%02x",$0) }.joined()
    }
    private func cloudBaseline(_ account: String) -> [String:Any] {
        UserDefaults.standard.dictionary(forKey:cloudPrefs(account)+".baseline") ?? [:]
    }
    private func setCloudBaseline(_ account: String, raw: String?, revision: Int64, count: Int) {
        UserDefaults.standard.set(["digest":cloudDigest(raw),"revision":revision,"count":count],forKey:cloudPrefs(account)+".baseline")
    }
    private func cloudReply(_ status: String, account: String, action: String, checked: Bool = false, hasCloud: Bool = false, busy: Bool = false, raw: String? = nil, revision: Int64? = nil, count: Int = 0, demo: Bool = false, remoteCount: Int = 0, remoteDemo: Bool = false) {
        guard activeSession?.id == account else { return }
        let baseline=cloudBaseline(account)
        let result: [String:Any] = ["accountID":account,"status":status,"action":action,"checked":checked,"hasCloud":hasCloud,"busy":busy,
          "autoEnabled":UserDefaults.standard.bool(forKey:cloudPrefs(account)+".enabled"),"baselineDigest":baseline["digest"] ?? NSNull(),"baselineRevision":baseline["revision"] ?? NSNull(),"baselineCount":baseline["count"] ?? 0,"localDigest":cloudDigest(raw),"remoteRevision":revision.map{ $0 as Any } ?? NSNull(),"localCount":count,"demo":demo,"remoteCount":remoteCount,"remoteDemo":remoteDemo]
        web.callAsyncJavaScript("window.receiveNativeCloud(result);", arguments: ["result":result], in: nil, in: .page, completionHandler: nil)
    }
    private func cloudCall(_ session: AccountSession, method: String = "GET", revision: Int64? = nil, payload: [String: Any]? = nil) async throws -> [[String: Any]] {
        guard let config = authConfig, let base = config.base,
              var url = URLComponents(url: base, resolvingAgainstBaseURL: false) else { throw AuthFailure("Account service unavailable.") }
        url.path = "/rest/v1/tracker_web_records"
        var query = [URLQueryItem(name:"select",value:"user_id,payload,revision")]
        if method != "POST" { query.append(URLQueryItem(name:"user_id",value:"eq." + session.id)) }
        if let revision = revision, method == "PATCH" { query.append(URLQueryItem(name:"revision",value:"eq." + String(revision))) }
        url.queryItems = query
        guard let endpoint = url.url else { throw AuthFailure("Account service unavailable.") }
        var request = URLRequest(url:endpoint,timeoutInterval:20)
        request.httpMethod = method
        request.setValue(config.publishableKey,forHTTPHeaderField:"apikey")
        request.setValue("Bearer " + session.access,forHTTPHeaderField:"Authorization")
        request.setValue("application/json",forHTTPHeaderField:"Accept")
        if let payload = payload {
            let rev = revision ?? 0
            guard rev >= 0, rev < Int64.max else { throw AuthFailure("Invalid cloud revision.") }
            var body: [String:Any] = ["payload":payload,"revision":rev+1]
            if method == "POST" { body["user_id"] = session.id }
            if method == "PATCH" { body["updated_at"] = ISO8601DateFormatter().string(from:Date()) }
            request.httpBody = try JSONSerialization.data(withJSONObject:body)
            request.setValue("application/json",forHTTPHeaderField:"Content-Type")
            request.setValue("return=representation",forHTTPHeaderField:"Prefer")
        }
        let (bytes,response) = try await authHTTP.data(for:request)
        guard let http = response as? HTTPURLResponse, (200...299).contains(http.statusCode),
              let rows = try? JSONSerialization.jsonObject(with:bytes) as? [[String:Any]],
              rows.count <= 1, rows.allSatisfy({ ($0["user_id"] as? String)?.lowercased() == session.id }) else {
            throw AuthFailure("Cloud request failed. Compare again; your iPhone copy is preserved.", (response as? HTTPURLResponse)?.statusCode ?? 0)
        }
        return rows
    }
    private func cloudAction(_ action: String, body: [String: Any]) {
        guard let session=activeSession, let localKey=scopedRecordsKey, !cloudBusy, !authBusy, !profileBusy else { return }
        let epoch=authEpoch, account=session.id, d=UserDefaults.standard, prefs=cloudPrefs(account)
        let enabled=d.bool(forKey:prefs+".enabled")
        if action == "cloudAuto" {
            let wanted=body["enabled"] as? Bool == true
            if wanted && cloudBaseline(account)["digest"] == nil {
                cloudReply("First compare and manually upload or restore a copy; then enable sync.",account:account,action:action)
                return
            }
            d.set(wanted,forKey:prefs+".enabled")
            cloudReply(wanted ? "Automatic sync enabled while the app is open." : "Automatic sync disabled; your copies remain unchanged.",account:account,action:action)
            return
        }
        if action == "cloudPoll" && !enabled {
            cloudReply("Automatic sync is off. Compare copies to begin.",account:account,action:action)
            return
        }
        let raw=d.string(forKey:localKey), previous=cloudSnapshot
        let local=raw.flatMap{$0.data(using:.utf8)}.flatMap{try? JSONSerialization.jsonObject(with:$0) as? [String:Any]} ?? ["items":[],"currency":"INR","demo":false]
        let localCount=(local["items"] as? [[String:Any]])?.count ?? 0, demo=local["demo"] as? Bool == true
        cloudBusy=true; profileBusy=true
        cloudReply("Checking account cloud backup…",account:account,action:action,busy:true)
        Task { @MainActor in
            defer { if authEpoch == epoch { cloudBusy=false; profileBusy=false } }
            do {
                let fresh=try await refreshVerifiedAccount(account,epoch:epoch)
                let rows=try await cloudCall(fresh)
                guard authEpoch==epoch, activeSession?.id==account, d.string(forKey:localKey)==raw else { throw AuthFailure("Local records or account changed. Compare again.") }
                let row=rows.first, revision=(row?["revision"] as? NSNumber)?.int64Value, remote=row?["payload"] as? [String:Any]
                if row != nil && (revision == nil || revision! < 1 || remote?["items"] as? [[String:Any]] == nil) { throw AuthFailure("Invalid cloud copy. Local records preserved.") }
                if action=="cloudInspect" || action=="cloudPoll" {
                    cloudSnapshot=CloudSnapshot(account:account,raw:raw,revision:revision,payload:remote)
                    let cloudCount=(remote?["items"] as? [[String:Any]])?.count ?? 0
                    cloudReply("iPhone: \(localCount) plans. " + (remote == nil ? "No cloud copy." : "Cloud: \(cloudCount) plans (revision \(revision ?? 0))."),account:account,action:action,checked:true,hasCloud:remote != nil,raw:raw,revision:revision,count:localCount,demo:demo,remoteCount:cloudCount,remoteDemo:remote?["demo"] as? Bool == true)
                    return
                }
                cloudSnapshot=nil
                guard let previous=previous, previous.account==account, previous.raw==raw, previous.revision==revision, NSDictionary(dictionary:previous.payload ?? [:]).isEqual(to:remote ?? [:]) else { throw AuthFailure("Copies changed since comparing. Compare both copies again.") }
                // Native guard independently checks the opt-in and last successful sync.
                if body["automatic"] as? Bool == true {
                    let b=cloudBaseline(account)
                    guard d.bool(forKey:prefs+".enabled"), let baselineDigest=b["digest"] as? String, let baselineRevision=(b["revision"] as? NSNumber)?.int64Value, let revision=revision, !demo else { throw AuthFailure("Automatic sync paused. Compare again.") }
                    let localChanged=cloudDigest(raw) != baselineDigest, remoteChanged=revision != baselineRevision
                    let previousCount=(b["count"] as? NSNumber)?.intValue ?? 0
                    let remoteCount=(remote?["items"] as? [[String:Any]])?.count ?? 0
                    guard remote?["demo"] as? Bool != true, !(remoteChanged && previousCount>0 && remoteCount==0) else { throw AuthFailure("Cloud copy cleared or contains sample plans. Compare again.") }
                    guard (action=="cloudUpload" && localChanged && !remoteChanged && !(previousCount>0 && localCount==0)) || (action=="cloudRestore" && !localChanged && remoteChanged && revision>baselineRevision) else { throw AuthFailure("Sync conflict. Compare and review both copies.") }
                }
                if action=="cloudUpload" {
                    guard !demo, local["items"] is [[String:Any]] else { throw AuthFailure("Sample or invalid records cannot be uploaded.") }
                    let updated=try await cloudCall(fresh,method:revision==nil ? "POST":"PATCH",revision:revision,payload:local)
                    guard authEpoch==epoch, activeSession?.id==account else { return }
                    guard updated.count==1, let newRevision=(updated.first?["revision"] as? NSNumber)?.int64Value else { throw AuthFailure("A cloud copy changed. No overwrite was made; compare again.") }
                    setCloudBaseline(account,raw:raw,revision:newRevision,count:localCount)
                    cloudReply("Cloud upload complete.",account:account,action:action)
                } else if action=="cloudRestore" {
                    guard let remote=remote, remote["demo"] as? Bool != true, let revision=revision, let expected=body["expected"] as? String, JSONSerialization.isValidJSONObject(remote) else { throw AuthFailure("No valid cloud copy exists.") }
                    let result=try await web.callAsyncJavaScript("return window.restoreNativeCloudRecords(record, expected);",arguments:["record":remote,"expected":expected],in:nil,in:.page)
                    guard authEpoch==epoch, activeSession?.id==account, let restored=result as? String, restored.utf8.count<15_000_000, d.string(forKey:localKey)==raw else { throw AuthFailure("Restore interrupted. Compare again.") }
                    d.set(restored,forKey:localKey)
                    let count=(remote["items"] as? [[String:Any]])?.count ?? 0
                    setCloudBaseline(account,raw:restored,revision:revision,count:count)
                    cloudReply("Cloud copy restored to this iPhone.",account:account,action:action)
                }
            } catch {
                guard authEpoch==epoch, activeSession?.id==account else { return }
                cloudSnapshot=nil
                cloudReply((error as? AuthFailure)?.message ?? "Cloud backup unavailable; local records preserved. Try again.",account:account,action:action)
            }
        }
    }

    // Draft endpoint remains unavailable until the backend has passed isolated-user security QA.
    private func deletionAction(_ action: String, code: String? = nil) {
        guard let session = activeSession, let config = authConfig, let base = config.base,
              let url = URL(string:"/functions/v1/account-deletion",relativeTo:base)?.absoluteURL,
              url.host == base.host, !authBusy, !profileBusy, !billingBusy, !cloudBusy else { return }
        let epoch = authEpoch
        if action == "confirm" {
            guard let code = code, code.range(of:"^[0-9]{6,10}$",options:.regularExpression) != nil else { alert("Invalid code","Enter the emailed verification code."); return }
        }
        profileBusy = true
        Task { @MainActor in
            defer { if authEpoch == epoch { profileBusy = false } }
            do {
                let fresh = try await refreshVerifiedAccount(session.id,epoch:epoch)
                var request = URLRequest(url:url,timeoutInterval:30)
                request.httpMethod = "POST"
                request.setValue(config.publishableKey,forHTTPHeaderField:"apikey")
                request.setValue("Bearer "+fresh.access,forHTTPHeaderField:"Authorization")
                request.setValue("application/json",forHTTPHeaderField:"Content-Type")
                var body: [String:Any] = ["action":action]
                if let code = code { body["code"] = code; body["confirmation"] = "DELETE" }
                request.httpBody = try JSONSerialization.data(withJSONObject:body)
                let (bytes,response) = try await authHTTP.data(for:request)
                guard authEpoch == epoch, activeSession?.id == session.id else { return }
                guard let http = response as? HTTPURLResponse, (200...299).contains(http.statusCode),
                      let result = try JSONSerialization.jsonObject(with:bytes) as? [String:Any] else {
                    throw AuthFailure("Online deletion is not available or verification failed. Use Contact Support if necessary.")
                }
                if action == "request", result["code_sent"] as? Bool == true {
                    let prompt = UIAlertController(title:"Verify account deletion",message:"Enter the email verification code. Deletion is permanent, removes your cloud records, and does not cancel external subscriptions. Export your backup first.",preferredStyle:.alert)
                    prompt.addTextField { field in field.placeholder = "Email code"; field.keyboardType = .numberPad; field.textContentType = .oneTimeCode }
                    prompt.addAction(UIAlertAction(title:"Cancel",style:.cancel))
                    prompt.addAction(UIAlertAction(title:"Delete my account",style:.destructive) { [weak self, weak prompt] _ in
                        guard let self = self, self.authEpoch == epoch, let code = prompt?.textFields?.first?.text else { return }
                        self.deletionAction("confirm",code:code)
                    })
                    self.present(prompt,animated:true)
                } else if action == "confirm", result["deleted"] as? Bool == true {
                    let d = UserDefaults.standard, id = session.id, profile = profileKey(id)
                    for key in d.dictionaryRepresentation().keys where key == profile || key.hasPrefix(profile+".") || key == recordsKey+"."+id || key == trialKey+"."+id || key == "shanuuu.test.checkout."+id || key.hasPrefix(cloudPrefs(id)+".") { d.removeObject(forKey:key) }
                    clearAccount()
                    authReply(["event":"signedOut","message":"Your account and cloud records were deleted. Copies on other devices or exports may remain."])
                } else { throw AuthFailure("The account service did not confirm the action.") }
            } catch {
                if authEpoch == epoch { alert("Account deletion",(error as? AuthFailure)?.message ?? "Request failed. Do not assume your account was deleted. Contact Support.") }
            }
        }
    }

    private func settingsAction(_ body: [String: Any]) {
        guard let session = activeSession, let action = body["action"] as? String else { return }
        switch action {
        case "billingList", "billingCreate", "billingStatus", "billingResume", "billingCancel":
            billingAction(action,body:body)
        case "feedback":
            let category = body["category"] as? String ?? ""
            let message = (body["message"] as? String ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            let reply = (body["reply"] as? String ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            guard ["Feature", "Bug", "Other", "Review"].contains(category), !message.isEmpty, message.count <= 4000, reply.count <= 254 else { return }
            composeSupport(subject: "Shanuuu’s – " + category, body: message + (reply.isEmpty ? "" : "\n\nReply email: " + reply))
        case "cloudInspect", "cloudUpload", "cloudRestore", "cloudPoll", "cloudAuto":
            cloudAction(action,body:body)
        case "deleteOnline":
            deletionAction("request")
        case "deleteRequest":
            composeSupport(subject: "Shanuuu’s – Account deletion request", body: "Please delete my account.\nAccount email: " + session.email + "\nMember ID: " + session.id + "\nI understand support will verify my identity before deletion.")
        case "accountExport":
            let records = scopedRecordsKey.flatMap { UserDefaults.standard.string(forKey: $0) } ?? "{}"
            let saved = records.data(using: .utf8).flatMap { try? JSONSerialization.jsonObject(with: $0) } ?? [:]
            let object: [String: Any] = ["account": accountProfile(session), "subscriptions": saved, "previewStart": UserDefaults.standard.double(forKey: scopedTrialKey)]
            if let bytes = try? JSONSerialization.data(withJSONObject: object, options: [.prettyPrinted, .sortedKeys]), let contents = String(data: bytes, encoding: .utf8) {
                shareFile(["name":"shanuuu-account-data.json","content":contents])
            }
        case "legacyBackup":
            if let legacy = legacyRecords() { shareFile(["name":"shanuuu-previous-device-backup.json","content":legacy]) }
        case "invite":
            let share = UIActivityViewController(activityItems: ["Track renewals, prepaid plans and trials with Shanuuu’s Subscription Tracker. Ask the app owner for the private installation link."], applicationActivities: nil)
            share.popoverPresentationController?.sourceView = view
            share.popoverPresentationController?.sourceRect = CGRect(x:view.bounds.midX,y:view.bounds.midY,width:1,height:1)
            present(share, animated: true)
        default: break
        }
    }
    private func contactSupport(_ type: String) {
        let feedback = type == "feedback"
        var components = URLComponents()
        components.scheme = "mailto"
        components.path = "mohammedshanooj03@gmail.com"
        components.queryItems = [URLQueryItem(name:"subject",value:feedback ? "Shanuuu’s – Feedback and review" : "Shanuuu’s – Support request"),
                                 URLQueryItem(name:"body",value:feedback ? "My feedback / review:\n\n" : "Please describe your issue:\n\n")]
        guard let url = components.url else { return }
        UIApplication.shared.open(url) { success in
            if !success { self.alert("Contact support","Send an email to mohammedshanooj03@gmail.com using your preferred mail app.") }
        }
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
            if self.activeSession != nil {
                let start = UserDefaults.standard.double(forKey: self.scopedTrialKey)
                let previewReminder = Date(timeIntervalSince1970: start / 1000 + 28 * 86400)
                if start > 0, previewReminder > now {
                    let content = UNMutableNotificationContent()
                    content.title = "Plus free trial ends in two days"
                    content.body = "Your membership returns to Free when the trial ends. You will not be charged."
                    content.sound = .default
                    let trigger = UNTimeIntervalNotificationTrigger(timeInterval: max(1, previewReminder.timeIntervalSinceNow), repeats: false)
                    try? await center.add(UNNotificationRequest(identifier: "shanuuu-pro-preview", content: content, trigger: trigger))
                    if Task.isCancelled || generation != self.reminderGeneration {
                        if self.activeSession == nil { center.removePendingNotificationRequests(withIdentifiers: ["shanuuu-pro-preview"]) }
                        return
                    }
                }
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
        if let id = profilePickerID {
            profilePickerID = nil
            guard let result = results.first, result.itemProvider.canLoadObject(ofClass:UIImage.self) else { return }
            result.itemProvider.loadObject(ofClass:UIImage.self) { [weak self] object,_ in
                guard let image = object as? UIImage else { return }
                DispatchQueue.main.async {
                    guard let self = self,let session = self.activeSession,session.id == id,let jpeg = self.jpegAvatar(image) else { return }
                    let key = self.profileKey(id)
                    UserDefaults.standard.set(jpeg,forKey:key + ".photo")
                    UserDefaults.standard.set(true,forKey:key + ".customPhoto")
                    self.emitProfile(session,message:"Profile picture updated.")
                }
            }
            return
        }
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
