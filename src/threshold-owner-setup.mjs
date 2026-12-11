import { p256 } from "@noble/curves/nist.js";
import { bytesToHex, hexToBytes } from "@noble/curves/utils.js";
import { createThresholdShare, combineThresholdPublicShares } from "./threshold.mjs";
import { backupThresholdGeneration, recoverThresholdGeneration } from "./threshold-recovery.mjs";

// Run only on the trusted client, never on the Relay. Only relaySetup is for
// the Relay operator; keep the backup and recoveryKey in separate storage.
export async function createThresholdOwnerSetup(vaultId) {
  if (typeof vaultId !== "string" || !/^[a-zA-Z0-9_.-]{1,128}$/.test(vaultId)) throw Error("Invalid vault");
  const epoch = 1;
  const device = createThresholdShare(), relay = createThresholdShare();
  const key = crypto.getRandomValues(new Uint8Array(32));
  try {
    const publicKey = combineThresholdPublicShares(device.publicShare, relay.publicShare);
    return { relaySetup: { vaultId, epoch, publicKey, relaySecret: relay.secret }, reference: {
      vaultId, epoch, publicKey, publicShare: device.publicShare, relayPublic: relay.publicShare,
    }, backup: await backupThresholdGeneration({ vaultId, epoch }, device.secret, key), recoveryKey: bytesToHex(key) };
  } finally { key.fill(0); }
}

// reference originates from trusted deployment configuration, not the
// selected backup nor the Relay. A new device is never silently granted
// sharing-owner status; the independent authority must pin it separately.
export async function prepareThresholdOwnerInstall(reference, backup, recoveryKey, persist) {
  if (typeof recoveryKey !== "string" || !/^[a-f0-9]{64}$/.test(recoveryKey) || typeof persist !== "function") {
    throw Error("Invalid recovery inputs");
  }
  if (combineThresholdPublicShares(reference.publicShare, reference.relayPublic) !== reference.publicKey) {
    throw Error("Invalid active vault reference");
  }
  const key = hexToBytes(recoveryKey);
  let share;
  try { share = hexToBytes(await recoverThresholdGeneration(reference, backup, key)); }
  finally { key.fill(0); }
  let used = false;
  let timer;
  const close = () => { clearTimeout(timer); share.fill(0); used = true; };
  timer = setTimeout(close, 60_000);
  return {
    close,
    async install(credentials) {
      if (used) throw Error("Owner installation expired or already used");
      used = true;
      clearTimeout(timer);
      try {
        if (bytesToHex(p256.getPublicKey(share, false)) !== reference.publicShare) throw Error("Owner share mismatch");
        return await persist(share, credentials);
      } finally { close(); }
    },
  };
}
