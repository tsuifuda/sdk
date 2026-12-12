import type { ThresholdEnvelope } from "./threshold.mjs";
import type { ThresholdSharingClient } from "./threshold-sharing-client.mjs";

export interface DeviceBinding { vaultId: string; deviceId: string }
export interface NewDevice extends DeviceBinding { label: string }
export interface DeviceRegistration extends DeviceBinding { proofKey: string; deliveryKey?: string }
export interface InitialEnrollment extends DeviceBinding { proofKey: string; publicShare: string }
export type EnrollmentResult =
  | { state: "ready"; enrollment: InitialEnrollment }
  | { state: "needs-verification"; finish(credentialProvider?: CredentialsContainer): Promise<InitialEnrollment> };

export interface ThresholdBrowserStore {
  beginInitialEnrollment(binding: NewDevice, provider?: CredentialsContainer): Promise<EnrollmentResult>;
  getDevice(binding: DeviceBinding): Promise<DeviceRegistration | null>;
  deviceEpoch(binding: DeviceBinding): Promise<number | null>;
}

export interface ThresholdReadSession {
  open(publicKey: string, recordId: string, row: ThresholdEnvelope): Promise<string>;
  close(): void;
}

export type OpenSession = (provider?: CredentialsContainer) => Promise<ThresholdReadSession>;
export interface ThresholdBrowserClient {
  identity(): Promise<{ subject: string; canApprove: boolean; epoch?: number }>;
  prepareUnlock(binding: DeviceBinding): Promise<OpenSession>;
  prepareOpen(binding: DeviceBinding, pinnedSender: string): Promise<OpenSession>;
  prepareSharedOpen(binding: DeviceBinding, sharingClient: ThresholdSharingClient): Promise<OpenSession>;
  unlock(binding: DeviceBinding, provider?: CredentialsContainer): Promise<ThresholdReadSession>;
}
export function createThresholdPasskey(device: Pick<NewDevice, "deviceId" | "label">,
  provider?: CredentialsContainer): Promise<Uint8Array>;
export function createThresholdBrowserStore(factory?: IDBFactory): ThresholdBrowserStore;
export function createThresholdBrowserClient(options?: { fetcher?: typeof fetch; devices?: ThresholdBrowserStore }): ThresholdBrowserClient;
