import assert from "node:assert/strict";
import { test } from "node:test";
import { hexToBytes } from "@noble/curves/utils.js";
import { createThresholdDeviceProof } from "../src/threshold-device.mjs";
import { signThresholdSharingRequest, thresholdSharingRequestMessage } from "../src/threshold-sharing-request.mjs";

test("sharing request proof binds origin identity action generation and packet", async () => {
  const { privateKey, proofKey } = await createThresholdDeviceProof();
  const key = await crypto.subtle.importKey("raw", hexToBytes(proofKey), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
  const base = { origin: "https://sharing.example.invalid", subject: "owner", action: "share",
    vaultId: "vault", deviceId: "a", epoch: 2, data: ["b", "example-envelope"], now: 100 };
  const proof = await signThresholdSharingRequest(privateKey, base);
  assert.equal(proof.expiresAt, 130);
  const verify = (origin, actor, request) => crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" },
    key, hexToBytes(proof.signature), thresholdSharingRequestMessage(origin, actor, request));
  assert.equal(await verify(base.origin, base.subject, proof), true);
  assert.equal(await verify("https://other.example.invalid", base.subject, proof), false);
  assert.equal(await verify(base.origin, "other", proof), false);
  for (const altered of [{ action: "delivery" }, { epoch: 1 }, { data: ["other", "example-envelope"] }]) {
    assert.equal(await verify(base.origin, base.subject, { ...proof, ...altered }), false);
  }
});
