import assert from "node:assert/strict";
import { test } from "node:test";
import { bytesToHex } from "@noble/curves/utils.js";
import { createThresholdOwnerSetup, prepareThresholdOwnerInstall } from "../src/threshold-owner-setup.mjs";
import { createThresholdShare, makeThresholdContribution, openThresholdRecord, sealThresholdRecord } from "../src/threshold.mjs";

test("offline recovery installs the owner share without giving it to the Relay", async () => {
  const { relaySetup, reference, backup, recoveryKey } = await createThresholdOwnerSetup("vault");
  assert.deepEqual(Object.keys(relaySetup), ["vaultId", "epoch", "publicKey", "relaySecret"]);
  await assert.rejects(prepareThresholdOwnerInstall(reference, backup, "0".repeat(64), () => {}));
  await assert.rejects(prepareThresholdOwnerInstall({ ...reference, epoch: 2 }, backup, recoveryKey, () => {}), /active generation/);
  await assert.rejects(prepareThresholdOwnerInstall({ ...reference, relayPublic: createThresholdShare().publicShare },
    backup, recoveryKey, () => {}), /vault reference/);
  const row = await sealThresholdRecord(reference.publicKey, "row", "架空ログ");
  const contribution = makeThresholdContribution(relaySetup.relaySecret, row.enc);
  let buffer;
  const prepared = await prepareThresholdOwnerInstall(reference, backup, recoveryKey, async raw => {
    buffer = raw;
    const share = bytesToHex(raw);
    assert.equal(JSON.stringify(relaySetup).includes(share), false);
    assert.equal(JSON.stringify(backup).includes(share), false);
    assert.equal(JSON.stringify(backup).includes(recoveryKey), false);
    return openThresholdRecord(reference.publicKey, "row", row, share, contribution);
  });
  assert.equal(await prepared.install(), "架空ログ");
  assert.ok(buffer.every(n => n === 0));
  await assert.rejects(prepared.install(), /already used/);
});
