import ExactAppModules
import Foundation
import LottieKit

/// Shows one Lottie file and moves it only when it is told how much time has passed.
/// Lottie's own `play()` runs on the wall clock, which Exact's tests cannot step, so it is never used.
@MainActor
final class LottiePlayer {
  enum Problem: Error {
    case missing(String)
    case unreadable(String)
  }

  var loop = true
  /// How many times faster than the file's own speed. Zero or less holds the picture still.
  var speed = 1.0
  private(set) var time = 0.0

  // The main thread engine draws the exact frame it is given. The Core Animation engine plays by itself.
  private let animation = LottieAnimationView(
    animation: nil, configuration: LottieConfiguration(renderingEngine: .mainThread))

  init() {
    animation.contentMode = .scaleAspectFit
    animation.backgroundBehavior = .pause
  }

  var view: ExactNativeView { animation }
  var duration: Double { animation.animation?.duration ?? 0 }
  var atEnd: Bool { duration > 0 && time >= duration }

  func load(_ file: URL) throws {
    animation.animation = nil
    time = 0
    guard FileManager.default.fileExists(atPath: file.path) else { throw Problem.missing(file.lastPathComponent) }
    guard let loaded = LottieAnimation.filepath(file.path) else { throw Problem.unreadable(file.lastPathComponent) }
    animation.animation = loaded
    show(0)
  }

  func restart() { show(0) }

  /// Moves the picture on. Returns true when a file that does not loop reaches its end.
  func advance(milliseconds: Double) -> Bool {
    guard duration > 0, speed > 0, milliseconds > 0, !atEnd || loop else { return false }
    let next = time + milliseconds / 1000 * speed
    if next < duration {
      show(next)
      return false
    }
    show(loop ? next.truncatingRemainder(dividingBy: duration) : duration)
    return !loop
  }

  private func show(_ seconds: Double) {
    time = seconds
    animation.currentTime = seconds
  }
}
