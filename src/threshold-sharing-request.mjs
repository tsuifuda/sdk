import { bytesToHex } from "@noble/curves/utils.js";

const encoder = new TextEncoder();
const actions = new Set(["register", "targets", "share", "delivery", "recovery-ready", "relay-enroll", "relay-status", "relay-name"]);
const id = value => typeof value === "string" && /^[a-zA-Z0-9_.-]{1,128}$/.test(value);

export function thresholdSharingRequestMessage(origin, subject, request) {
  const { action, vaultId, deviceId, epoch, nonce, expiresAt, data } = request;
  return encoder.encode(JSON.stringify(["passkey-vault/independent-sharing/v1",
    origin, subject, action, vaultId, deviceId, epoch, nonce, expiresAt, data]));
}

export async function signThresholdSharingRequest(privateKey, { origin, subject, action, vaultId, deviceId, epoch,
  data = [], now = Math.floor(Date.now() / 1000) }) {
  if (typeof origin !== "string" || new URL(origin).origin !== origin || !origin.startsWith("https://") ||
      typeof subject !== "string" || !subject || !actions.has(action) || !id(vaultId) || !id(deviceId) ||
      !Number.isSafeInteger(epoch) || epoch < 1 || !Number.isSafeInteger(now) || !Array.isArray(data)) {
    throw Error("Invalid sharing request");
  }
  const request = { action, vaultId, deviceId, epoch, nonce: bytesToHex(crypto.getRandomValues(new Uint8Array(32))),
    expiresAt: now + 30, data: structuredClone(data) };
  const signature = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, privateKey,
    thresholdSharingRequestMessage(origin, subject, request));
  return { ...request, signature: bytesToHex(new Uint8Array(signature)) };
}
