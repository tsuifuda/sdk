# Passkey Vault SDK

English · [日本語](README.ja.md)

**Keep sensitive fields encrypted in your existing database. Let authorized people open them in their browser when needed.**

Encrypt selected fields, such as names or contact details, with a public key before saving them. Ordinary fields, such as submission dates and case statuses, still work with your existing lists and filters. The browser and the decryption support service ([Passkey Vault Relay](https://github.com/BatakoStudio/passkey-vault-relay)) each hold a share; neither share alone can decrypt a record.

> This is the unreleased threshold-decryption version. The published npm package at [0.1.0](https://www.npmjs.com/package/@batakostudio/passkey-vault-sdk/v/0.1.0) is the standalone version. Its records and keys do not work with the new format. There is no automatic migration.

## How it works

1. **Write:** Use the vault’s public key to encrypt a field. Store its ciphertext in your application database, with a stable record ID. Writing does not require a passkey.
2. **Grant access:** An administrator approves the device in Device Registration Approval. An existing authorized device then grants data access separately in This Device & Sharing. Registration approval alone cannot grant access to stored data.
3. **Read:** A passkey unlocks the browser’s share. The decryption support service supplies a contribution for the requested record, and the browser decrypts it. The two shares are not combined into an exportable vault private key.
4. **Revoke or recover:** Stop future reads from a lost device. A current encrypted backup file and its matching recovery code can restore access on a new device without rewriting ciphertext. Store the backup file and recovery code separately.

## Try the current source

Use Node.js 22.16+ and a compatible HTTPS browser and authenticator with WebAuthn PRF support. The threshold APIs are not yet available as stable npm exports. Run the SDK tests from this checkout:

```sh
npm ci
npm test
```

The source-level write entry point is `sealThresholdRecord(publicKey, recordId, plaintext)` in [src/threshold.mjs](src/threshold.mjs). The writer registers the record ID and its encapsulated key with the decryption support service and stores the encrypted record in the app database. For the browser side, see `createThresholdBrowserClient` in [src/threshold-browser.mjs](src/threshold-browser.mjs). Use the matching [decryption support service README](https://github.com/BatakoStudio/passkey-vault-relay).

## What it protects

- **A database copy alone:** It does not reveal protected fields. This complements storage encryption, which does not hide queried data from an authorized database account.
- **Not a general-purpose encrypted database:** The backend cannot sort, search, aggregate or send messages using the protected plaintext. Offline reading is not supported. Use server-side field encryption if the backend routinely needs plaintext.
- **Not protection from compromised clients:** This does not protect data from a hijacked device, a page that has been tampered with, logs that contain the original data, or copies someone already made. If your server encrypts on receipt, that server still sees plaintext at submission; encrypt in the browser if the server must never receive it.

[MIT License](LICENSE)
