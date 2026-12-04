# Fork signing key (TEST ONLY)

`ek-fork.keystore` is a throwaway key committed on purpose so that **every** APK
built from this fork (debug and release) has the same signature and the same
`applicationId` (`com.expressive.keyboard`). Result: any build can update in
place over any previously installed fork build — `adb install -r app.apk` just
works, no uninstall.

- alias: `ekfork`, store/key password: `ekfork2026` (override via
  `local.properties`: `FORK_STORE_PASSWORD`, `FORK_KEY_ALIAS`, `FORK_KEY_PASSWORD`)
- Never use this key for real releases; upstream signs releases with its own
  key from secrets (`RELEASE_STORE_FILE` in `local.properties` still wins when set).

The first install still requires uninstalling an author-signed build once
(different signature); from then on, all fork builds update each other.
