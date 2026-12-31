// swift-tools-version: 6.0
import PackageDescription

let package = Package(
  name: "LottieKit",
  platforms: [.macOS(.v14)],
  products: [.library(name: "LottieKit", targets: ["LottieKit"])],
  targets: [
    // The Swift files of github.com/airbnb/lottie-ios 4.6.1, unchanged. See LICENSE-lottie-ios.
    // Exact's Mac build refuses Airbnb's prebuilt framework, which the iPhone uses: it weakly links
    // @rpath/libswift_Concurrency.dylib. Their Git repository is a download of over 600 MB.
    .target(name: "Lottie", swiftSettings: [.swiftLanguageMode(.v5)]),
    .target(name: "LottieKit", dependencies: ["Lottie"]),
  ]
)
