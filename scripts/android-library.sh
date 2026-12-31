#!/bin/sh
# Makes modules/lottie/android/lottie-6.7.1.jar: Airbnb's Lottie for Android with only the helper code
# it uses, renamed so that it cannot clash with the AndroidX or Okio of another package in the app.
# Only what the four classes in the rules below reach stays. That leaves out LottieAnimationView, which
# needs the large appcompat library.
# Needs ANDROID_HOME, a JDK, curl and unzip. Run it only to change the version.
set -eu
cd "$(dirname "$0")/.."
out=$PWD/modules/lottie/android/lottie-6.7.1.jar
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cd "$work"

central=https://repo1.maven.org/maven2 google=https://dl.google.com/android/maven2
get() { # sha256 address
  file=$(basename "$2")
  curl -fsS -m 60 -O "$2"
  echo "$1  $file" | shasum -a 256 -c - >/dev/null || { echo "$file has another checksum" >&2; exit 1; }
  case $file in *.aar) unzip -qo "$file" classes.jar && mv classes.jar "${file%.aar}.jar";; esac
}
get 4423cb34732018f0ef7262fdf6c4ae0b5aaea0ec05f55c3eef7e90cb100f1da9 $central/com/airbnb/android/lottie/6.7.1/lottie-6.7.1.aar
get 8e88b055523cc80613dfb844d598740e10ada62f4bd98304cdd140c5854cc3b6 $central/com/squareup/okio/okio/1.17.6/okio-1.17.6.jar
get 875dbec888c91b05521575fd180cc08824d2c4d12b10b0261b4f9d6825214ef1 $google/androidx/core/core/1.6.0/core-1.6.0.aar
get 9c8d117b5c2bc120a1cdfeb857e05b495b16c36013570372a708f7827e3ac9f9 $google/androidx/collection/collection/1.0.0/collection-1.0.0.jar

cat > rules.pro <<'RULES'
-dontoptimize
-repackageclasses exact.local.lottie.libs
-keepattributes Signature,InnerClasses,EnclosingMethod,Exceptions,SourceFile,LineNumberTable
-keep class com.airbnb.lottie.LottieDrawable, com.airbnb.lottie.LottieComposition, com.airbnb.lottie.LottieCompositionFactory, com.airbnb.lottie.LottieResult { public *; }
-keepnames class com.airbnb.lottie.** { *; }
-keepclassmembers enum * { public static **[] values(); public static ** valueOf(java.lang.String); }
-dontwarn androidx.**
-dontwarn org.codehaus.mojo.animal_sniffer.**
-dontwarn javax.annotation.**
RULES
r8=$ANDROID_HOME/build-tools/37.0.0/lib/d8.jar
java -cp "$r8" com.android.tools.r8.R8 --classfile --release \
  --lib "$ANDROID_HOME/platforms/android-36/android.jar" \
  --lib "$ANDROID_HOME/build-tools/37.0.0/core-lambda-stubs.jar" --pg-conf rules.pro --output small.jar \
  lottie-6.7.1.jar okio-1.17.6.jar core-1.6.0.jar collection-1.0.0.jar
zip -dq small.jar 'META-INF/*.version' 'META-INF/maven/*'
mv small.jar "$out"
echo "$out"
