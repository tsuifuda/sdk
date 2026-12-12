export interface ThresholdEnvelope {
  format: "pv-threshold-p256-hpke-v1";
  enc: string;
  ct: string;
}

export function createThresholdShare(): { secret: string; publicShare: string };
export function combineThresholdPublicShares(devicePublic: string, relayPublic: string): string;
export function makeThresholdContribution(shareSecret: string | Uint8Array, encapsulatedKey: string): string;
export function sealThresholdRecord(publicKey: string, recordId: string, plaintext: string): Promise<ThresholdEnvelope>;
export function openThresholdRecord(publicKey: string, recordId: string, row: ThresholdEnvelope,
  deviceSecret: string | Uint8Array, relayContribution: string): Promise<string>;
