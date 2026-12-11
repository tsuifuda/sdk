import { bytesToHex, hexToBytes } from "@noble/curves/utils.js";
import { createThresholdDeliverySender } from "./threshold-delivery.mjs";

export async function relayEnrollmentCode(proofKey) {
  if (typeof proofKey !== "string" || !/^04[0-9a-f]{128}$/.test(proofKey)) throw Error("Invalid proof key");
  const hash = bytesToHex(new Uint8Array(await crypto.subtle.digest("SHA-256", hexToBytes(proofKey))));
  return hash.slice(0,12).match(/.{4}/g).join("-").toUpperCase();
}

class SharingError extends Error {
  constructor(status) {
    super("Sharing service rejected the request (" + status + ")");
    this.status = status;
  }
}

// Run on the independently deployed sharing origin. A Relay URL, or client
// code served by the Relay, cannot substitute for this origin.
export function createThresholdSharingClient({ origin = globalThis.location?.origin, devices,
  fetcher = globalThis.fetch?.bind(globalThis) } = {}) {
  if (typeof origin !== "string" || !origin.startsWith("https://") || new URL(origin).origin !== origin ||
      (globalThis.location?.origin && origin !== globalThis.location.origin) ||
      typeof fetcher !== "function" || !devices) throw Error("Invalid independent sharing origin");
  const request = async (action, payload) => {
    const res = await fetcher(origin + "/api/sharing/" + action, { method: "POST", redirect: "error",
      credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
    if (!res.ok) throw new SharingError(res.status);
    if (!res.headers.get("content-type")?.startsWith("application/json")) throw Error("Invalid sharing response");
    return res.json();
  };
  async function scope(device) {
    const [identity, signer] = await Promise.all([request("session", {}), devices.prepareSharingSigner(device)]);
    const { vaultId, subject, epoch } = identity;
    if (device.vaultId !== vaultId || typeof subject !== "string" || !subject ||
        !Number.isSafeInteger(epoch) || epoch < 1) throw Error("Invalid sharing session");
    const send = async (action, data = []) => request(action, await signer.sign({ origin, subject, epoch }, action, data));
    return { signer, send, epoch };
  }
  return {
    async requestRelayEnrollment(device, displayName) {
      const { signer, send } = await scope(device);
      return send("relay-enroll", displayName===undefined?signer.enrollment:[...signer.enrollment,displayName]);
    },
    async saveRelayDisplayName(device, displayName) {
      const { send } = await scope(device);
      return send("relay-name", [displayName]);
    },
    async relayEnrollmentStatus(device) {
      const { send } = await scope(device);
      return send("relay-status");
    },
    async register(device) {
      const { signer, send } = await scope(device);
      return send("register", signer.enrollment);
    },
    async requestRecoveryApproval(device) {
      const { send, epoch } = await scope(device);
      if (await devices.deviceEpoch(device) !== epoch) throw Error("Restore the current generation on this device first");
      return send("recovery-ready");
    },
    async listTargets(device) {
      const { send } = await scope(device);
      return (await send("targets")).targets;
    },
    async prepareSend(device, confirmed) {
      const { send, epoch } = await scope(device);
      const { targets } = await send("targets");
      const target = targets.find(r => r.deviceId === confirmed?.deviceId && r.subject === confirmed.subject &&
        r.recipientPublic === confirmed.recipientPublic && r.proofKey === confirmed.proofKey && r.vaultId === device.vaultId && r.epoch === epoch);
      if (!target) throw Error("Verified sharing recipient changed");
      const sender = await createThresholdDeliverySender();
      const seal = await devices.prepareShare(device, target, sender.keyPair);
      return async credentials => {
        const p = await seal(credentials);
        return send("share", [p.deviceId, p.recipientPublic, sender.publicKey, p.newPublicShare, p.enc, p.ct]);
      };
    },
    async prepareReceive(device, expectedEpoch) {
      const { send, epoch } = await scope(device);
      if (expectedEpoch !== undefined && epoch !== expectedEpoch) throw Error("Sharing and Relay generations differ");
      const { packet, sender } = await send("delivery");
      if (packet?.epoch !== epoch || packet.vaultId !== device.vaultId || packet.deviceId !== device.deviceId) {
        throw Error("Invalid sharing delivery");
      }
      const receiver = await devices.prepareDelivery(device);
      return credentials => receiver.applyAndUnlock(packet, sender, credentials);
    },
  };
}
