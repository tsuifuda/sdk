# Tsuifuda Passkey Vault SDK

English · [日本語](README.ja.md)

**Keep sensitive fields encrypted in your existing database. Let authorized people open them in their browser when needed.**

Encrypt selected fields, such as names or contact details, with a public key before saving them. Ordinary fields, such as submission dates and case statuses, still work with your existing lists and filters. The browser and the decryption support service ([Passkey Vault Relay](https://github.com/tsuifuda/relay)) each hold a share; neither share alone can decrypt a record.

> This is the experimental threshold-decryption beta. It has not been independently audited. The published npm package at [0.1.0](https://www.npmjs.com/package/@batakostudio/passkey-vault-sdk/v/0.1.0) is the standalone version. Its records and keys do not work with the new format. There is no automatic migration.

## How it works

1. **Write:** Use the vault’s public key to encrypt a field. Store its ciphertext in your application database, with a stable record ID. Writing does not require a passkey.
2. **Grant access:** An administrator approves the device in Device Registration Approval. An existing authorized device then grants data access separately in This Device & Sharing. Registration approval alone cannot grant access to stored data.
3. **Read:** A passkey unlocks the browser’s share. The decryption support service supplies a contribution for the requested record, and the browser decrypts it. The two shares are not combined into an exportable vault private key.
4. **Revoke or recover:** Stop future reads from a lost device. A current encrypted backup file and its matching recovery code can restore access on a new device without rewriting ciphertext. Store the backup file and recovery code separately.

## Install the beta

```sh
npm install @tsuifuda/sdk@0.2.0-beta.1
```

Pin the exact beta version for deploys. Use Node.js 22.16+ and a compatible HTTPS browser and authenticator with WebAuthn PRF support.

```js
import { sealThresholdRecord } from "@tsuifuda/sdk";
import { createThresholdBrowserClient } from "@tsuifuda/sdk/browser";
```

On write, call `sealThresholdRecord(publicKey, recordId, plaintext)`. Register the record ID and the returned `enc` using the trusted writer binding, then store the complete envelope in your application database. On read, use the browser SDK with your registered device and a matching decryption support service. Do not use the local demo enrollment shortcut for real data. See the [service setup guide](https://github.com/tsuifuda/relay) and [inquiry demo](https://github.com/tsuifuda/demo).

For source checks, use `npm ci`, `npm test`, and `npm run check:pack`.

## What it protects

- **A database copy alone:** It does not reveal protected fields. This complements storage encryption, which does not hide queried data from an authorized database account.
- **Not a general-purpose encrypted database:** The backend cannot sort, search, aggregate or send messages using the protected plaintext. Offline reading is not supported. Use server-side field encryption if the backend routinely needs plaintext.
- **Not protection from compromised clients:** This does not protect data from a hijacked device, a page that has been tampered with, logs that contain the original data, or copies someone already made. If your server encrypts on receipt, that server still sees plaintext at submission; encrypt in the browser if the server must never receive it.

[MIT License](LICENSE)
