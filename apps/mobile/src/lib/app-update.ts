import parse from "semver/functions/parse";
import { z } from "zod";

const releaseSchema = z.object({
  tag_name: z.string(),
  draft: z.literal(false),
  prerelease: z.literal(false),
  assets: z.array(z.object({
    name: z.string(),
    state: z.string(),
    digest: z.string().nullish(),
    size: z.number().int().nonnegative(),
    browser_download_url: z.string(),
  })),
});

// Releases use vX.Y.Z and strictly increasing Android versionCodes. The
// public release API exposes the tag, not the versionCode inside the APK.
export function androidUpdate(installedVersion: string | null, data: unknown) {
  const release = releaseSchema.parse(data);
  const installed = parse(installedVersion);
  const latest = parse(release.tag_name);
  if (!installed || !latest || latest.prerelease.length || release.tag_name !== "v" + latest.version) {
    throw new Error("Unknown Android version");
  }
  if (latest.compare(installed) <= 0) return null;

  // Pin the user-confirmed version and owner. Never navigate to arbitrary
  // URLs in release metadata, or a moving latest link after checking it.
  const url = `https://github.com/ozimid/citrus-care/releases/download/v${latest.version}/citrus-care.apk`;
  const apk = release.assets.find((asset) =>
    asset.name === "citrus-care.apk" && asset.state === "uploaded" &&
    asset.size > 0 && asset.size <= 512 * 1024 * 1024 && asset.browser_download_url === url
  );
  if (!apk) throw new Error("Missing Android release APK");
  if (!apk.digest || !/^sha256:[0-9a-f]{64}$/.test(apk.digest)) throw new Error("Missing APK checksum");
  return { version: latest.version, bytes: apk.size, sha256: apk.digest.slice(7), sizeMB: Math.round(apk.size / 1_000_000) };
}
