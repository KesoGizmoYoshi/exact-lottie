// swift-tools-version: 6.0
import PackageDescription

let package = Package(
  name: "LottieKit",
  platforms: [.iOS(.v16)],
  products: [.library(name: "LottieKit", targets: ["LottieKit"])],
  dependencies: [
    // Airbnb's prebuilt lottie-ios. Its source repository is much larger to download.
    .package(url: "https://github.com/airbnb/lottie-spm.git", exact: "4.6.1")
  ],
  targets: [
    .target(name: "LottieKit", dependencies: [.product(name: "Lottie", package: "lottie-spm")])
  ]
)
