# Citrus Care — Mobile (Expo)

**This app is the product.** Photo-driven plant care that runs entirely on the phone: no accounts, no
server, no API keys. Network use is limited to model downloads, anonymous weather lookups and
user-initiated Android update checks and downloads. No plant records or photos are sent by these requests.

## What it does

- **Assess** — snap a leaf, a whole plant or a pruning cut; the selected on-device model returns a
  photo estimate, possible symptoms, causes and suggested actions. In the v0.2.7 preview, score
  changes no longer produce recovery verdicts, even for imported history. A visual comparison
  needs distinct local photos of the same subject category, known capture times at least a day
  apart, and different walks if both came from Garden Walk. It cannot identify the same leaf.
- **Care log (v0.2.7 preview)** — Plants > plant > Care log. Save an action, then record a
  separate observation (including "Not sure"). Pending actions show a seven-day check-in on
  the plant list. The cue is local, not a push notification. Notes are part of the plant in
  manual backups; a restore does not overwrite existing plants. See the
  [pilot protocol](../../docs/research/care-pilot.md) for the limits of these observations.
- **Ask about this plant (F38)** — a per-plant chat grounded in that plant's own stored record: its care
  profile, its last assessment, its watering dates, its species pruning rules.
- **Where to prune (F23)** — photograph the plant and the model marks the regions to cut, over a
  deterministic season verdict and a species rule pack sourced from extension services
  (`docs/research/pruning-rules.md`). The rules are correct whether or not the model marks anything.
- **Watering** — weather-aware next-water dates from an on-device care profile plus anonymous Open-Meteo.
- **Timeline, before/after slider, reminders, backup** — all local.
- **Training** — four offline 3D activities under **Profile**, independent of AI setup.

Design contract for the two AI tools: `docs/design/plant-tools.md`.

### Training

| Activity | What you practice |
| --- | --- |
| Citrus harvest | Rotate the tree and pick ripe fruit. |
| Citrus pruning | Inspect six branches and decide which to keep or prune. |
| Citrus watering | Check below the surface, pour in stages, watch drainage and empty the saucer. Also available from a citrus plant's Watering section. |
| Citrus fertilizing | Across six visits, check growth, soil moisture and time since feeding. If feeding is due, use the practice label and pot volume to measure the dose. |

For example, a **practice** label of 1 scoop per 5 L gives 2 scoops for a 10 L pot.
The last visit changes the rate. Use your own product label for real trees. Wrong
amounts stay in the scoop; hints allow another attempt. The score counts first tries.
Practice never logs real care, updates reminders or changes a plant.

`src/screens/OrchardScreen.tsx` hosts the on-demand Three.js scene in Expo GL.
`src/lib/feeding-game.ts` handles decisions and scoring; `feeding-pot.ts` animates the
bag, scoop and granules. Test the native views on Android, including reduced motion,
rotation, compact screens and replay. See [screenshots](../../README.md).

## Setup

```bash
cd apps/mobile
npm install               # NOT an npm workspace — install it standalone
npx expo start            # dev server
```

**There is no configuration.** No `.env`, no keys, no Supabase, no OAuth client IDs — all of that was
deleted with the backend in D-17. If you find a doc telling you to set `EXPO_PUBLIC_*` variables, it is
older than the pivot.

Choose one on-device model on **Plants** and download it over Wi-Fi. The picker shows
the download size and free space required for each model (see `src/lib/model-catalogue.ts`).
Until it is installed, assessments, chat and pruning show an honest "not ready" state with a setup card;
everything else works.

### Deliberately not an npm workspace

Excluded from the root `workspaces` so React Native's pinned `react` can never collide with the web app's
React in hoisted `node_modules`. Shared types come from `packages/shared` via the `@citrus/shared` alias —
`tsconfig.json` paths for the compiler, `metro.config.js` for the bundler. Note `app.json` sets
`experiments.onDemandFilesystem: false`: Expo's on-demand filesystem breaks `expo export` for files
outside the project root, which `packages/shared` is.

## Commands

```bash
npm test                  # vitest (pure logic), run mode
npm run typecheck         # tsc --noEmit
npx expo start            # dev server / dev build
npx expo export --platform android   # metro production bundle — proves the app builds
```

### Building an APK locally

EAS cloud builds are optional; the local path needs no quota and takes ~8 minutes:

```bash
JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home \
ANDROID_HOME=~/Library/Android/sdk \
npx eas-cli build --local --profile preview --platform android --output ./build-local.apk
```

### Updating existing installs

For v0.2.5 and earlier, open the new signed `citrus-care.apk` once and select **Update** in Android.
Do not uninstall: uninstalling removes local data. On v0.2.2 through v0.2.5 the download is available
via **Profile > Check for updates**. Older versions need the website download.

From v0.2.6, **Profile > Check for updates** queries the public GitHub release only on request.
**Update** starts a private transfer of the versioned APK. Android may ask the user to allow
Citrus Care as an install source or to confirm installation. The local Android module checks the
release digest, signing certificate, package and version before using PackageInstaller. This
self-updater is for the directly distributed APK, not a Play Store build.

If prompted, enable **Allow from this source** for Citrus Care and return to the app.
If you decline, installation stops. Reopen the app if Android closes it after an update.
If verification fails, keep the current install, check connectivity and free space, and
retry from Profile. There are no background checks or mandatory updates.

The release metadata parser is in `src/lib/app-update.ts`; the user prompt lives in
`src/components/AppUpdateButton.tsx`. The local Expo module under `modules/citrus-updater`
handles permissions, transfer, verification and installation. A change to the native
module requires a new Android build, not just a JavaScript reload.

For each release, increase the stable `X.Y.Z` version and Android `versionCode`, keep
`com.citruscare.app` and the existing EAS signing key, and attach `citrus-care.apk` to the
matching `vX.Y.Z` GitHub release. Verify the signer against the previous public APK and test
installing over it before publishing. A build with a separate preview app ID is not an update.
Follow the [release checklist](../../SHIP.md).

## Architecture: the pure / `-io` split

Every module that touches AsyncStorage, the filesystem or an expo API is split in two:

- `src/lib/<name>.ts` — **pure**. All the logic. Imports no react-native and no expo, so plain vitest can
  test it with zero transform config. Reads degrade to empty/default; they never throw.
- `src/lib/<name>-io.ts` — **thin wiring**. Untested by policy, exercised by `expo export` and on device.

`src/lib/arch-guard.test.ts` enforces this by scanning the source tree, along with two other rules: no
backend/auth/cloud-AI imports anywhere, and every on-device flow must run under the shared inference
budget (`inference-budget.ts` — 25 s slow hint, 120 s interrupt ceiling).

The single model session runs **one request at a time** (FIFO mutex in `LocalEngineProvider`), so a
diagnosis, a care profile, a chat answer and a pruning run can never overlap.

## Testing

vitest, not jest-expo — the pure modules import no native code, the rest of the monorepo already uses
vitest, and it needs no Babel config. **Screens and `-io` files are not unit-tested by policy**; when
branching logic in a screen turns out to matter, it gets extracted into a pure module and tested there.

The full inventory, and the device V&V checklist that automated tests cannot replace, live in the
Obsidian **Test Plan** doc.
