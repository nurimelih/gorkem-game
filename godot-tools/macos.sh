#!/bin/sh
set -eu
cd "$(dirname "$0")/../galata-godot"
mkdir -p ../build
app="../build/Galata.app"
"${GODOT:-godot}" --headless --import
"${GODOT:-godot}" --headless --export-release macOS "$app"
plutil -replace CFBundleDisplayName -string 'Galata Gündüz Turu' "$app/Contents/Info.plist"
cp credits.txt "$app/Contents/Resources/Credits.txt"
codesign --force --sign - --timestamp=none "$app"
codesign --verify --deep --strict --verbose=2 "$app"
ditto -c -k --keepParent "$app" ../build/Galata-macOS.zip
