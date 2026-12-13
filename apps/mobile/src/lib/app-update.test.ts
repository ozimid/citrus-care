import { describe, expect, it } from "vitest";
import { androidUpdate } from "./app-update";

const apk = {
  name: "citrus-care.apk",
  size: 169328637,
  state: "uploaded",
  browser_download_url: "https://github.com/ozimid/citrus-care/releases/download/v0.2.10/citrus-care.apk",
};
const release = { tag_name: "v0.2.10", draft: false, prerelease: false, assets: [apk] };

describe("Android updates", () => {
  it("offers the exact APK from the checked release and compares versions numerically", () => {
    const assets = [{ ...apk, name: "source.zip" }, apk];
    expect(androidUpdate("0.2.9", { ...release, assets })).toEqual({
      version: "0.2.10",
      url: apk.browser_download_url,
      sizeMB: 169,
    });
  });

  it.each(["0.2.10", "0.3.0", "1.0.0"])("does not reinstall or downgrade %s", (version) => {
    expect(androidUpdate(version, release)).toBeNull();
  });

  it.each([null, "", "unknown"])("does not guess the installed version for %s", (version) => {
    expect(() => androidUpdate(version, release)).toThrow();
  });

  it.each([
    null,
    { message: "API rate limit exceeded" },
    { ...release, draft: true },
    { ...release, prerelease: true },
    { ...release, tag_name: "v0.2.10-rc.1" },
    { ...release, tag_name: "v0.2.10/../other" },
    { ...release, assets: [] },
    { ...release, assets: [{ ...apk, name: "preview.apk" }] },
    { ...release, assets: [{ ...apk, state: "starter" }] },
    { ...release, assets: [{ ...apk, size: 0 }] },
    { ...release, assets: [{ ...apk, browser_download_url: "https://example.org/citrus-care.apk" }] },
    { ...release, assets: [{ ...apk, browser_download_url: apk.browser_download_url.replace("0.2.10", "0.2.1") }] },
  ])("rejects a malformed or incomplete release (%#)", (data) => {
    expect(() => androidUpdate("0.2.1", data)).toThrow();
  });
});
