# Signing key

One key signs every published Bops phone and watch APK, so each new build installs over the last and the watch app can talk to the phone app. It is for Bops only: other apps have their own.

- **No key file belongs in this repo, encrypted or not.** The repo is public, and so is its history.
- The key lives in four repo secrets, and in the owner's private backup: `ANDROID_KEYSTORE_B64` (the PKCS12 file, base64), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD`.
- `release-cert.sha256` is the certificate's fingerprint (public). CI won't publish an APK signed by anything else.
- `refused-certs.sha256` lists exposed keys. Gradle stops before signing with one (`refuse-exposed-key.gradle.kts`), and CI checks the finished APKs too (`check-apk-signer.sh`).

**Exposed key:** `kevo-apps` (SHA-256 `E5:7A:57…C7:DF`) was committed here, encrypted, on 2026-11-11 and removed the same day, but it is still in the public history. No published Bops APK was signed with it. Never use it.

**To replace the key:** make a new one outside the repo, update the four secrets and `release-cert.sha256`, and add the old fingerprint to `refused-certs.sha256`. Every installed app then needs one uninstall and reinstall.
