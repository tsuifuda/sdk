import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const scratch = await mkdtemp(join(tmpdir(), "tsuifuda-sdk-pack-"));
const sdk = process.env.SDK_PACK_SOURCE ? resolve(process.env.SDK_PACK_SOURCE) : fileURLToPath(new URL("../", import.meta.url));
try {
  const manifest = JSON.parse(await readFile(join(sdk, "package.json"), "utf8"));
  const [{ filename, files, name, version }] = JSON.parse(execFileSync("npm",
    ["pack", "--json", "--offline", "--ignore-scripts", "--pack-destination", scratch], { cwd: sdk, encoding: "utf8" }));
  assert.equal(name, "@tsuifuda/sdk");
  assert.equal(version, manifest.version);
  assert.deepEqual(files.map(({ path }) => path).sort(), ["package.json", ...manifest.files].sort());
  for (const [entry, { types, import: source }] of Object.entries(manifest.exports)) {
    for (const target of [types, source]) assert.ok(files.some(({ path }) => path === target.slice(2)), entry + ": " + target);
  }
  await writeFile(join(scratch, "package.json"), '{"name":"sdk-consumer-fixture","private":true,"type":"module"}\n');
  // npm ci caches tarballs, but a fresh consumer can still need registry metadata.
  execFileSync("npm", ["install", "--no-save", "--ignore-scripts", "--no-audit", "--no-fund", join(scratch, filename)],
    { cwd: scratch, stdio: "inherit" });
  execFileSync(process.execPath, ["--input-type=module", "--eval", `
    import assert from "node:assert/strict";
    import { createThresholdBrowserClient, createThresholdBrowserStore, createThresholdSharingClient, sealThresholdRecord } from "@tsuifuda/sdk";
    import { combineThresholdPublicShares, createThresholdShare, makeThresholdContribution, openThresholdRecord } from "@tsuifuda/sdk/threshold";
    import { createThresholdBrowserStore as store } from "@tsuifuda/sdk/browser";
    import { createThresholdSharingClient as sharing } from "@tsuifuda/sdk/sharing";
    assert.equal(createThresholdBrowserStore, store);
    assert.equal(createThresholdSharingClient, sharing);
    assert.equal(typeof createThresholdBrowserClient, "function");
    assert.equal(typeof store().beginInitialEnrollment, "function");
    const device = createThresholdShare(), relay = createThresholdShare();
    const publicKey = combineThresholdPublicShares(device.publicShare, relay.publicShare);
    const row = await sealThresholdRecord(publicKey, "sdk-consumer-fixture", "架空データ");
    assert.equal(await openThresholdRecord(publicKey, "sdk-consumer-fixture", row, device.secret,
      makeThresholdContribution(relay.secret, row.enc)), "架空データ");
    await assert.rejects(openThresholdRecord(publicKey, "another-record", row, device.secret,
      makeThresholdContribution(relay.secret, row.enc)));
    await assert.rejects(import("@tsuifuda/sdk/lifecycle"), { code: "ERR_PACKAGE_PATH_NOT_EXPORTED" });
  `], { cwd: scratch, stdio: "inherit" });
  if (process.env.SDK_PACK_DESTINATION) {
    const out = resolve(process.env.SDK_PACK_DESTINATION);
    await mkdir(out, { recursive: true });
    await copyFile(join(scratch, filename), join(out, filename));
  }
  console.log("Installed the npm tarball and tested the public threshold exports from an unrelated project");
} finally {
  await rm(scratch, { recursive: true, force: true, maxRetries: 3 });
}
