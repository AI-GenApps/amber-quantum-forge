#!/usr/bin/env bash
# Create an Android UPLOAD keystore for a game and register it as GitHub
# environment secrets. Run it on your own machine; nothing is committed and the
# keystore never leaves the directory you choose.
#
#   scripts/games/android-keystore.sh create  [game] [output-dir]
#   scripts/games/android-keystore.sh secrets [game] [keystore-path] [alias]
#
# game defaults to "ludo". The GitHub environment is games-<game>-release, the
# one games-android-release.yml runs in.
#
# Play App Signing: in Play Console choose "Use Google-generated key" (the
# default) when you create the app / upload the first bundle. Google then holds
# the real app-signing key and this keystore is only the UPLOAD key, which Play
# can reset if it is ever lost. Back the keystore and both passwords up in a
# password manager anyway.
set -euo pipefail

command_name="${1:-help}"
game="${2:-ludo}"
environment="games-${game}-release"

case "$command_name" in
  create)
    out_dir="${3:-$HOME/.android-keystores}"
    alias_name="${KEY_ALIAS:-${game}-upload}"
    keystore="$out_dir/${game}-upload.jks"
    mkdir -p "$out_dir"
    chmod 700 "$out_dir"
    if [ -e "$keystore" ]; then
      echo "Refusing to overwrite existing $keystore" >&2
      exit 1
    fi
    echo "Creating $keystore (alias $alias_name, valid 25+ years)."
    echo "keytool asks for the store password, the key password, and your name/org."
    echo "Use a strong store password; keep key password equal to it (PKCS12 requires that)."
    keytool -genkeypair -v \
      -keystore "$keystore" -storetype PKCS12 \
      -alias "$alias_name" -keyalg RSA -keysize 2048 -validity 10000
    chmod 600 "$keystore"
    echo
    echo "Created $keystore"
    echo "SHA-1 / SHA-256 fingerprints (register the SHA-1 with the Firebase Android app):"
    keytool -list -v -keystore "$keystore" -alias "$alias_name" | grep -E 'SHA1|SHA256' || true
    echo
    echo "Next: scripts/games/android-keystore.sh secrets $game $keystore $alias_name"
    ;;
  secrets)
    keystore="${3:?usage: android-keystore.sh secrets <game> <keystore-path> [alias]}"
    alias_name="${4:-${game}-upload}"
    test -s "$keystore" || { echo "No such keystore: $keystore" >&2; exit 1; }
    command -v gh >/dev/null || { echo "Install the GitHub CLI (gh) and run 'gh auth login'." >&2; exit 1; }
    read -r -s -p "Store password: " store_password; echo
    read -r -s -p "Key password (same as store password for PKCS12): " key_password; echo
    # Passwords stay off the command line (visible in the process list): keytool
    # reads them from this process's environment.
    STORE_PASSWORD="$store_password" keytool -list -keystore "$keystore" -storepass:env STORE_PASSWORD >/dev/null \
      || { echo "Store password does not open the keystore." >&2; exit 1; }
    gh api -X PUT "repos/{owner}/{repo}/environments/$environment" --silent \
      || echo "Could not create environment $environment automatically; create it in GitHub settings." >&2
    base64 < "$keystore" | tr -d '\n' | gh secret set ANDROID_KEYSTORE_BASE64 --env "$environment"
    printf '%s' "$alias_name" | gh secret set ANDROID_KEY_ALIAS --env "$environment"
    printf '%s' "$key_password" | gh secret set ANDROID_KEY_PASSWORD --env "$environment"
    printf '%s' "$store_password" | gh secret set ANDROID_STORE_PASSWORD --env "$environment"
    echo "Set ANDROID_KEYSTORE_BASE64, ANDROID_KEY_ALIAS, ANDROID_KEY_PASSWORD and ANDROID_STORE_PASSWORD in environment $environment."
    ;;
  *)
    sed -n '2,/^set -euo/p' "$0" | sed '$d' | sed 's/^# \{0,1\}//'
    ;;
esac
