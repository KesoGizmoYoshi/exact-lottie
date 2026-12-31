import ExactAppModules
import Foundation

final class LottieModule: ExactModule {
  override class var views: [String: ExactNativeFactory] {
    [LottiePlayerView.tag: LottiePlayerView.factory { _, events in LottiePlayerView(events: events) }]
  }
}

/// The `lottie-view` tag. It asks Exact's clock for frames, and only while the animation moves.
private final class LottiePlayerView: LocalLottie_LottieView {
  private let player = LottiePlayer()
  private var source: String?
  private var paused = true
  private var ticket: ExactTicket?
  override var view: ExactNativeView { player.view }

  override func update(_ props: Props) {
    player.loop = props.loop
    player.speed = props.speed
    if props.source != source {
      source = props.source
      load(props.source)
    }
    // Play after the end starts again, as on a video.
    if paused, !props.paused, player.atEnd { player.restart() }
    paused = props.paused
    follow()
  }

  override func destroy() {
    ticket?.stop()
    ticket = nil
  }

  private func load(_ source: String) {
    do {
      guard let resources = Bundle.main.resourceURL else { throw LottiePlayer.Problem.missing(source) }
      try player.load(resources.appendingPathComponent(source))
    } catch LottiePlayer.Problem.missing {
      report("No file \(source). List its folder under assets in app.json.")
    } catch {
      report("\(source) is not a Lottie file that this player can read.")
    }
  }

  /// Runs after the update that found the problem, so the page is ready to hear it.
  private func report(_ message: String) {
    DispatchQueue.main.async { [weak self] in try? self?.emitFailed(message) }
  }

  private func follow() {
    guard !paused, player.duration > 0, player.loop || !player.atEnd else {
      ticket?.stop()
      ticket = nil
      return
    }
    guard ticket == nil else { return }
    ticket = events.frames { [weak self] tick in self?.step(tick.dt) }
  }

  private func step(_ milliseconds: Double) {
    guard player.advance(milliseconds: milliseconds) else { return }
    follow()
    try? emitFinished()
  }
}
