import AVFoundation
import AudioToolbox
import Capacitor
import Foundation
import UIKit

/// Root view controller that registers the in-app plugins once the bridge is ready.
class MainViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(SessionGuidePlugin())
    }
}

/// In-app plugin "SessionGuide". JS contract: src/plugins/sessionGuide.js and docs/GUIDE_AUDIO.md.
///
/// Plays the cue schedule computed by the JS engine at the wall-clock times it was given. iOS keeps the app running
/// in the background only while audio plays, so when the screen may turn off the quiet ambient loop plays for the whole
/// session (UIBackgroundModes: audio). On an interruption (call, Siri, alarm, earphones unplugged) it says "breathe"
/// at once if the user is in a hold, drops the remaining cues and reports the interruption to JS.
@objc(SessionGuidePlugin)
public class SessionGuidePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SessionGuidePlugin"
    public let jsName = "SessionGuide"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "cueNow", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getState", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openBatterySettings", returnType: CAPPluginReturnPromise),
    ]

    struct Cue {
        let at: Double // ms since 1970
        let cue: String
        let file: String?
        let fallback: String?
        let vibrate: [Double]
    }

    private let staleMs: Double = 1500
    private let queue = DispatchQueue(label: "session-guide")
    private var pending: [Cue] = []
    private var timer: DispatchSourceTimer?
    private var players: [AVAudioPlayer] = []
    private var ambient: AVAudioPlayer?
    private var ambientFile: String?
    private var running = false
    private var interruptions: [[String: Any]] = []

    public override func load() {
        let nc = NotificationCenter.default
        nc.addObserver(self, selector: #selector(onInterruption(_:)), name: AVAudioSession.interruptionNotification, object: nil)
        nc.addObserver(self, selector: #selector(onRouteChange(_:)), name: AVAudioSession.routeChangeNotification, object: nil)
    }

    // MARK: - JS methods

    @objc func start(_ call: CAPPluginCall) {
        let cues = parse(call.getArray("cues", JSObject.self) ?? [])
        let ambientName = call.getString("ambient")
        queue.async {
            self.stopAll()
            self.running = true
            self.interruptions = []
            self.ambientFile = ambientName.map { "audio/\($0)" }
            self.activateSession()
            self.setPending(cues)
            call.resolve()
        }
    }

    @objc func update(_ call: CAPPluginCall) {
        let cues = parse(call.getArray("cues", JSObject.self) ?? [])
        queue.async {
            if self.running { self.activateSession() } // re-activate after a call ended
            self.setPending(cues)
            call.resolve()
        }
    }

    @objc func cueNow(_ call: CAPPluginCall) {
        let cue = parse([call.jsObjectRepresentation]).first
        queue.async {
            if let cue = cue { self.play(cue) }
            call.resolve()
        }
    }

    @objc func stop(_ call: CAPPluginCall) {
        queue.async {
            self.stopAll()
            call.resolve()
        }
    }

    @objc func getState(_ call: CAPPluginCall) {
        queue.async {
            call.resolve(["running": self.running, "interruptions": self.interruptions])
        }
    }

    /// Android only; iOS has no battery-optimization list.
    @objc func openBatterySettings(_ call: CAPPluginCall) {
        call.resolve()
    }

    // MARK: - schedule (runs on `queue`)

    private func parse(_ list: [JSObject]) -> [Cue] {
        list.compactMap { o in
            guard let at = o["at"] as? Double ?? (o["at"] as? Int).map(Double.init), let cue = o["cue"] as? String else { return nil }
            let vib = (o["vibrate"] as? [Any])?.compactMap { ($0 as? Double) ?? ($0 as? Int).map(Double.init) } ?? []
            return Cue(at: at, cue: cue, file: o["file"] as? String, fallback: o["fallback"] as? String, vibrate: vib)
        }
    }

    private func nowMs() -> Double { Date().timeIntervalSince1970 * 1000 }

    private func setPending(_ cues: [Cue]) {
        let now = nowMs()
        pending = running ? cues.filter { $0.at >= now - staleMs }.sorted { $0.at < $1.at } : []
        armTimer()
    }

    private func armTimer() {
        timer?.cancel()
        timer = nil
        guard let next = pending.first else { return }
        let t = DispatchSource.makeTimerSource(queue: queue)
        let delay = max(0, next.at - nowMs()) / 1000
        // Wall-clock deadline keeps counting while the device sleeps.
        t.schedule(wallDeadline: .now() + delay, leeway: .milliseconds(20))
        t.setEventHandler { [weak self] in self?.fireDue() }
        t.resume()
        timer = t
    }

    private func fireDue() {
        let now = nowMs()
        let due = pending.filter { $0.at <= now }
        pending.removeAll { $0.at <= now }
        let fresh = due.filter { now - $0.at < staleMs }
        for c in (fresh.isEmpty ? Array(due.suffix(1)) : fresh) { play(c) }
        armTimer()
    }

    // MARK: - audio

    private func activateSession() {
        let s = AVAudioSession.sharedInstance()
        // .playback plays with the ring/silent switch on (the user started this guided session);
        // .mixWithOthers keeps other apps' music playing.
        try? s.setCategory(.playback, mode: .spokenAudio, options: [.mixWithOthers])
        try? s.setActive(true)
        if let file = ambientFile, ambient == nil, let url = url(file) {
            ambient = try? AVAudioPlayer(contentsOf: url)
            ambient?.numberOfLoops = -1
            ambient?.volume = 0.5
            ambient?.play()
        } else {
            ambient?.play()
        }
    }

    private func url(_ file: String?) -> URL? {
        guard let file = file, let base = Bundle.main.resourceURL else { return nil }
        let u = base.appendingPathComponent("public").appendingPathComponent(file)
        return FileManager.default.fileExists(atPath: u.path) ? u : nil
    }

    private func play(_ c: Cue) {
        if let u = url(c.file) ?? url(c.fallback), let p = try? AVAudioPlayer(contentsOf: u) {
            players.removeAll { !$0.isPlaying }
            players.append(p)
            p.play()
        }
        vibrate(c.vibrate)
    }

    /// iOS has no custom patterns for apps without Core Haptics in the background; one buzz per "on" segment.
    private func vibrate(_ pattern: [Double]) {
        var offset = 0.0
        for (i, ms) in pattern.enumerated() {
            if i % 2 == 0 {
                queue.asyncAfter(deadline: .now() + offset) { AudioServicesPlaySystemSound(kSystemSoundID_Vibrate) }
                offset += max(ms, 400) / 1000 // the system buzz lasts about 0.4 s
            } else {
                offset += ms / 1000
            }
        }
    }

    private func stopAll() {
        timer?.cancel()
        timer = nil
        pending = []
        running = false
        ambient?.stop()
        ambient = nil
        ambientFile = nil
        players.forEach { $0.stop() }
        players = []
        try? AVAudioSession.sharedInstance().setActive(false, options: [.notifyOthersOnDeactivation])
    }

    // MARK: - interruptions

    /// Same rule as src/domain/guideCues.js inHold: the next pending "breathe" comes before the next "hold-start".
    private func breatheIfHolding() -> Cue? {
        for c in pending {
            if c.cue == "hold-start" { return nil }
            if c.cue == "breathe" { return c }
        }
        return nil
    }

    private func interrupt(_ reason: String) {
        guard running, !pending.isEmpty else { return }
        let breathe = breatheIfHolding()
        timer?.cancel()
        timer = nil
        pending = []
        if let b = breathe { play(b) } // during a call the sound may be silenced; the vibration still comes
        let event: [String: Any] = ["reason": reason, "at": nowMs(), "breathePlayed": breathe != nil]
        interruptions.append(event)
        notifyListeners("interruption", data: event)
    }

    @objc private func onInterruption(_ n: Notification) {
        guard let raw = n.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,
              AVAudioSession.InterruptionType(rawValue: raw) == .began else { return }
        queue.async { self.interrupt("call") }
    }

    @objc private func onRouteChange(_ n: Notification) {
        guard let raw = n.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt,
              AVAudioSession.RouteChangeReason(rawValue: raw) == .oldDeviceUnavailable else { return }
        queue.async { self.interrupt("earphones") }
    }
}
