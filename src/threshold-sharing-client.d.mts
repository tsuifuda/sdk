import type { DeviceBinding, ThresholdBrowserStore } from "./threshold-browser.mjs";

export interface SharingRecipient extends DeviceBinding {
  subject: string;
  epoch: number;
  recipientPublic: string;
  proofKey: string;
}
export interface ThresholdSharingClient {
  requestRelayEnrollment(device: DeviceBinding, displayName?: string): Promise<unknown>;
  saveRelayDisplayName(device: DeviceBinding, displayName: string): Promise<unknown>;
  relayEnrollmentStatus(device: DeviceBinding): Promise<unknown>;
  register(device: DeviceBinding): Promise<unknown>;
  requestRecoveryApproval(device: DeviceBinding): Promise<unknown>;
  listTargets(device: DeviceBinding): Promise<SharingRecipient[]>;
  prepareSend(device: DeviceBinding, confirmed: SharingRecipient):
    Promise<(provider?: CredentialsContainer) => Promise<unknown>>;
}
export function createThresholdSharingClient(options: {
  origin?: string; devices: ThresholdBrowserStore; fetcher?: typeof fetch;
}): ThresholdSharingClient;
export function relayEnrollmentCode(proofKey: string): Promise<string>;
