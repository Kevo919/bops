// Applied by the phone app and the watch app: stops the build if the supplied keystore holds a key listed in
// refused-certs.sha256, before anything is signed with it.
val refusedCerts = rootProject.file("signing/refused-certs.sha256").readLines()
    .map { it.substringBefore('#').trim().replace(":", "").lowercase() }
    .filter { it.isNotEmpty() }
check(refusedCerts.isNotEmpty()) { "android/signing/refused-certs.sha256 lists no certificates" }

System.getenv("BOPS_KEYSTORE_FILE")?.let { file(it) }?.takeIf { it.isFile }?.let { keystore ->
    val store = java.security.KeyStore.getInstance(keystore, System.getenv("BOPS_KEYSTORE_PASSWORD")?.toCharArray())
    for (alias in store.aliases()) {
        val cert = store.getCertificate(alias) ?: continue
        val sha256 = java.security.MessageDigest.getInstance("SHA-256").digest(cert.encoded)
            .joinToString("") { "%02x".format(it) }
        if (sha256 in refusedCerts) {
            throw GradleException("Refusing to sign Bops with \"$alias\": this key was exposed in the public repo. See android/signing/README.md.")
        }
    }
}
