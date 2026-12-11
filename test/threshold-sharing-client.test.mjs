import assert from "node:assert/strict";
import { test } from "node:test";
import { createThresholdSharingClient } from "../src/threshold-sharing-client.mjs";

test("independent sharing rechecks the confirmed recipient before requesting a passkey", async () => {
  const origin = "https://sharing.example.invalid";
  const a = { deviceId: "a", vaultId: "vault" };
  const b = { deviceId: "b", vaultId: "vault", epoch: 1, subject: "reader", recipientPublic: "fixture-b" };
  const responses = { session: { subject: "owner", epoch: 1, vaultId: "vault" }, targets: { targets: [b] },
    share: { delivered: true }, register: { registered: true }, delivery: { packet: { ...b }, sender: "pinned" } };
  let clicks = 0;
  const calls = [];
  const devices = {
    async prepareSharingSigner() { return { enrollment: ["proof", "receiver"],
      sign: async (scope, action, data) => ({ scope, action, data }) }; },
    async prepareShare(_device, target) {
      assert.deepEqual(target, b);
      return async () => {
        clicks++;
        return { ...b, newPublicShare: "public-share", enc: "enc", ct: "ct" };
      };
    },
    async prepareDelivery(device) {
      assert.equal(device.deviceId, "b");
      return { applyAndUnlock: async (packet, sender) => ({ id: packet.deviceId, sender }) };
    },
  };
  const api = createThresholdSharingClient({ origin, devices, fetcher: async (url, request) => {
    assert.equal(request.redirect, "error");
    assert.equal(new URL(url).origin, origin);
    const route = url.split("/").at(-1);
    calls.push([route, JSON.parse(request.body)]);
    return Response.json(responses[route]);
  } });
  assert.deepEqual(await api.register(a), { registered: true });
  assert.deepEqual(await api.listTargets(a), [b]);
  await assert.rejects(api.prepareSend(a, { ...b, recipientPublic: "different" }), /recipient changed/);
  assert.equal(clicks, 0);
  const permit = await api.prepareSend(a, b);
  assert.equal(clicks, 0);
  assert.deepEqual(await permit(), { delivered: true });
  assert.equal(clicks, 1);
  assert.equal(calls.at(-1)[1].data[0], "b");
  assert.equal(calls.at(-1)[1].data[1], "fixture-b");
  assert.deepEqual(await (await api.prepareReceive(b))(), { id: "b", sender: "pinned" });
});
