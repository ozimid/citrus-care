# Citrus Care

[![CI](https://github.com/ozimid/citrus-care/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/ozimid/citrus-care/actions/workflows/ci.yml)

**Photo-driven plant care that runs entirely on your phone.** Snap a leaf, a whole plant, or a pruning cut in the Android app; an AI model running **on the device** suggests possible causes and care steps from that photo. Each plant has a local timeline. Weather-aware watering guidance included.

**Android:** [Download the latest signed APK](https://github.com/ozimid/citrus-care/releases/latest/download/citrus-care.apk) · [Release notes](https://github.com/ozimid/citrus-care/releases/latest) · [Website](https://citruscare.net)

## What's new in [v0.2.7](https://github.com/ozimid/citrus-care/releases/tag/v0.2.7)

Open **Plants > your plant > Care log** to record an action. After seven days, the plant list shows **Follow-up due** until you record what you observed. You can choose **Not sure**. The log works offline without an AI model and is included in manual backups.

Photo scores are AI estimates. Citrus Care no longer labels a plant as improving or declining based on score changes. See the [validation pilot](docs/research/care-pilot.md) for how we plan to check the advice.

## Training

**Profile > Training > Citrus fertilizing** adds six offline visits to a 3D citrus tree. Decide when to feed or wait, read the practice label, and measure a dose for the pot. Mistakes give you another try. The examples are not instructions for a real product. Training needs no AI download and never changes plant records or reminders.

<p>
  <img src="docs/android/profile.png" width="29%" alt="Profile showing the four offline training activities and Check for updates">
  <img src="docs/android/measure.png" width="29%" alt="Measuring two scoops for a 10 L pot using a practice label">
  <img src="docs/android/spreading.png" width="29%" alt="The scoop spreading granules on the soil">
</p>

**Already installed? Do not uninstall.** On v0.2.2 through v0.2.5, use **Profile > Check for updates** and open the downloaded APK one last time. On v0.2.1 or earlier, use the download link above. Choose **Update** in Android to keep your data.

Starting with v0.2.6, tap **Profile > Check for updates > Update** when a newer version is available. Citrus Care verifies and installs it without a browser. Android may ask you to allow installs from Citrus Care or confirm the update. [Details and troubleshooting](apps/mobile/README.md#updating-existing-installs).

## The privacy claim — verify it yourself

This app has **no accounts, no server, no analytics, and no cloud AI**. Your photos, plants, and history never leave the phone. That's not a policy — it's the architecture, and this repo is public so you can check:

- The only AI is an on-device model via [`react-native-executorch`](https://github.com/software-mansion/react-native-executorch) (see `apps/mobile/src/components/LocalEngineSession.tsx`). There is no API key in this codebase because there is nothing to call.
- Network use: the AI model you choose, optional ZIP-based weather from [Open-Meteo](https://open-meteo.com/), and GitHub release checks and downloads you initiate. Version comparison happens locally. See the [privacy notice](https://citruscare.net/privacy).
- All data lives in on-device storage (`apps/mobile/src/lib/*-store*.ts`); backup is a manual JSON export you keep yourself (`apps/mobile/src/lib/backup.ts`).
- An architecture test (`apps/mobile/src/lib/arch-guard.test.ts`) fails CI if anyone adds a backend, auth, or cloud-AI dependency.

## Repo structure

```
apps/mobile/       THE product: Expo/React Native Android app — fully local.
                   Standalone install, NOT an npm workspace (React version isolation)
apps/web/          Static marketing landing (Next.js) — citruscare.net
packages/shared/   Types + Zod schemas shared by mobile and web tests
supabase/          Frozen history from an earlier architecture — unused, kept as record
```

## Build & run

There are **no environment variables and no secrets** — clone and go.

```bash
# Web landing
npm install
npm run dev          # http://localhost:3002
npm test             # Vitest
npm run e2e          # Playwright (once: npx playwright install chromium)
npm run typecheck

# Mobile app (standalone — its own install)
cd apps/mobile
npm install
npx vitest run       # unit tests (pure modules)
npx tsc --noEmit
npx expo start       # dev server (on-device AI needs a dev/EAS build, not Expo Go)
```

Android builds are made with [EAS](https://docs.expo.dev/build/introduction/): `eas build --profile preview --platform android`. Released APKs are attached to [GitHub Releases](https://github.com/ozimid/citrus-care/releases).

### Website quick start

The Android guide uses the three steps in `apps/web/app/_content/landing.ts` alongside the interactive Meyer lemon example. Keep the labels in sync with the Android controls. No tutorial recording is required.

The download button tracks GitHub's latest stable release. See the [release checklist](SHIP.md) for signing, publishing and verifying an update.

## Device requirements

A recent Android phone with room for the app and one model. The app checks available resources before the user starts the one-time model download. See `apps/mobile/src/lib/model-catalogue.ts` for sizes and memory requirements.

## License

Source-available for transparency: the code is public so the privacy claims are verifiable. All rights reserved for now — a permissive license may come later if the project opens to contributions.

## Known gotchas

- If `npm run build` fails with `Cannot read properties of null (reading 'useContext')` on `/_global-error`, your shell has `NODE_ENV=development` exported. The build script already unsets it; if you invoke `next build` directly, do `unset NODE_ENV` first. ([Next.js issue #87719](https://github.com/vercel/next.js/issues/87719))
