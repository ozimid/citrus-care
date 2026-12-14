# Citrus Care release checklist

The product is the [Android app](apps/mobile/README.md). The [website](https://citruscare.net)
is a separate static guide and APK link. There is no backend migration, account setup
or website deployment required for an APK-only release.

## Before building

- [ ] Update `version` and Android `versionCode` in `apps/mobile/app.json`. Match the
  version in the mobile package manifest and lockfile. Use a stable `X.Y.Z` version
  and a higher code than every previous public build.
- [ ] In `apps/mobile`, run `npm ci`, `npm test` and `npm run typecheck`. Root CI
  checks the web workspace, not the standalone mobile installation.
- [ ] At the repo root, run `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`,
  `npm run build` and `npm run e2e` (install Playwright Chromium once).
- [ ] Check release notes, permissions, network disclosures and the diff. Keep local
  attachments, keystores, exports, credentials and APK binaries out of Git.

## Verify the Android APK

- [ ] Build the [preview APK](apps/mobile/README.md#building-an-apk-locally) using
  the existing EAS credentials. Keep its exact bytes as `citrus-care.apk`.
- [ ] Check `aapt dump badging citrus-care.apk` for `com.citruscare.app`, version and
  code. Run `apksigner verify --print-certs citrus-care.apk` and compare the signer
  with the previous public APK. Record the size and `shasum -a 256 citrus-care.apk`.
- [ ] On a disposable device, install the previous public version, create a plant,
  then update without uninstalling. Verify the installed version, original install
  time, plant and photos. Check Profile, training, offline behavior and replay.
- [ ] For updater changes test permission refusal, retry, confirmation if required,
  verification failure and a successful upgrade with a matching signed fixture.
  Never publish a test fixture. Do not ship this installer in a store build.
- [ ] Get approval for the tested artifact. Do not rebuild it after review.

## Publish on GitHub

- [ ] Fast-forward `main` with reviewed changes and check CI. Tag the matching
  revision `vX.Y.Z`. Never move an existing release tag.
- [ ] Create a **draft** GitHub release on that tag. Include what changed, in-place
  upgrade instructions, package, version code and SHA-256. Attach the reviewed
  `citrus-care.apk` as a release asset, not a source commit.
- [ ] Check the staged asset name, uploaded state, byte count and GitHub
  `sha256:` digest against the local file. Publish as the **latest stable** release.
- [ ] Check the [public release API](https://api.github.com/repos/ozimid/citrus-care/releases/latest)
  with the app's `androidUpdate` parser. Older installs must see the versioned APK,
  current installs must see no update. Verify the prompt on the previous version.
- [ ] Follow **Download the APK** on [citruscare.net](https://citruscare.net) and
  compare the downloaded bytes to the approved artifact. Check the in-place install.
- [ ] For a website change only, deploy the reviewed web workspace to the Fly app
  in `fly.toml` and run `PLAYWRIGHT_BASE_URL=https://citruscare.net npm run e2e`.
  Check the relevant public document as well as the download.

## Recovery

If a release is faulty, stop promoting it and restore the last known good release as
latest for new downloads. Existing phones will not downgrade in place. Publish a
corrected build with a **higher** version and code using the same signing key.
Never tell users to uninstall to fix an update: it removes local data.
