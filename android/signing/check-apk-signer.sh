#!/usr/bin/env bash
# Usage: check-apk-signer.sh release|debug <apk>...      (APKSIGNER = path to Android's apksigner)
# Reads who signed each finished APK and fails if: an exposed key was used, the APKs have different signers (the
# watch and phone can only talk when they match), or, for release, the signer isn't the one in release-cert.sha256.
set -euo pipefail
mode="${1:?release or debug}"; shift
[ "$#" -gt 0 ] || { echo "no APKs given"; exit 2; }
case "$mode" in release | debug) ;; *) echo "mode must be release or debug"; exit 2 ;; esac
here="$(cd "$(dirname "$0")" && pwd)"
apksigner="${APKSIGNER:-apksigner}"

fingerprints() { sed 's/#.*//' "$1" | tr -d ': \t\r' | tr 'A-F' 'a-f' | sed '/^$/d'; }
refused="$(fingerprints "$here/refused-certs.sha256")"
expected="$(fingerprints "$here/release-cert.sha256")"
[ -n "$refused" ] && [ -n "$expected" ] || { echo "::error::fingerprint lists are empty"; exit 1; }

first=""
for apk in "$@"; do
  report="$("$apksigner" verify --print-certs "$apk")"
  signer="$(printf '%s\n' "$report" | tr -d '\r' | sed -n 's/^.*certificate SHA-256 digest: *//p' | sort -u)"
  name="$(basename "$apk")"
  [[ "$signer" =~ ^[0-9a-f]{64}$ ]] || { echo "::error::$name: expected exactly one signer, got: ${signer:-none}"; exit 1; }
  echo "$name signed by $signer"
  if grep -qxF "$signer" <<< "$refused"; then echo "::error::$name is signed with an exposed key"; exit 1; fi
  if [ "$mode" = release ] && [ "$signer" != "$expected" ]; then
    echo "::error::$name is not signed with the Bops release key ($expected)"; exit 1
  fi
  if [ -n "$first" ] && [ "$signer" != "$first" ]; then echo "::error::APKs are signed with different keys"; exit 1; fi
  first="$signer"
done
echo "signer check passed ($mode)"
