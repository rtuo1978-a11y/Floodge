#!/usr/bin/env bash
# Installe l'application sur l'émulateur, l'ouvre et vérifie que le premier écran s'affiche.
set -u
mkdir -p captures
adb install -r android/app/build/outputs/apk/release/app-release.apk || exit 1
adb logcat -c
adb shell am start -W -n ci.flowmanage.app/.MainActivity
for i in $(seq 1 12); do
  sleep 5
  adb shell uiautomator dump /sdcard/ecran.xml >/dev/null 2>&1
  adb pull /sdcard/ecran.xml captures/ecran.xml >/dev/null 2>&1
  if grep -q "Voyez le risque" captures/ecran.xml 2>/dev/null; then
    adb exec-out screencap -p > captures/accueil.png
    echo "::notice::L'application démarre et affiche son premier écran."
    exit 0
  fi
done
adb exec-out screencap -p > captures/echec.png
adb logcat -d > captures/journal.txt
erreur=$(grep -E "FATAL EXCEPTION|AndroidRuntime: |ReactNativeJS: " captures/journal.txt | head -15 | sed 's/%/%25/g' | awk 'BEGIN{ORS="%0A"}{print}')
echo "::error::Le premier écran ne s'affiche pas. ${erreur}"
exit 1
