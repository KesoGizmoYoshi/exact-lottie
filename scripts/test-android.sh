#!/bin/bash
# Installs the built Android app on the connected phone, presses every button and prints what it shows.
cd "$(dirname "$0")/.." || exit 1
adb get-state >/dev/null 2>&1 || { echo "No Android phone found. Connect one phone with USB debugging on."; exit 1; }
pkg=com.example.exact_lottie_demo
els() { adb shell dumpsys activity $pkg | grep '^ *element '; }
txt() { els | sed -nE "s/.*testId=\"$1\" text=\"(.*)\".*/\1/p" | head -1; }
tap() { set -- $(els | sed -nE "s/^ *element \[(.*),(.*)\]\[(.*),(.*)\] testId=\"$1\" .*/\1 \2 \3 \4/p" | head -1); [ $# = 4 ] && adb shell input tap $((($1+$3)/2)) $((($2+$4)/2)); }
state() { echo "$1 | status=$(txt status) | $(txt finishes) | $(txt play) | $(txt loop) | $(txt speed) | problem=$(txt problem)"; }
adb install -r .exact/build/android/app.apk | tail -1
adb logcat -c; adb shell am force-stop $pkg; adb shell am start -W -n $pkg/exact.android.ExactActivity >/dev/null; sleep 1
state "1 fresh        "; tap play; sleep .4; state "2 pause pressed"; tap play; sleep .4; state "3 play pressed "
tap loop; sleep 2.6; state "4 loop off, end"; tap play; sleep .3; state "5 play again   "; sleep 2.4; state "6 end again    "
tap speed; tap play; sleep 1.5; state "7 double speed "; tap loop; tap play; sleep .4; state "8 loop on      "
echo '--- errors'; adb logcat -d -s Exact:W AndroidRuntime:E | grep -v beginning
