import { createPublicKey, verify } from "node:crypto";

const DISCORD_PUBLIC_KEY_PREFIX = Buffer.from(
  "302a300506032b6570032100",
  "hex"
);
const MAX_TIMESTAMP_AGE_MS = 5 * 60 * 1000;

export function verifyDiscordSignature(
  publicKeyHex,
  signatureHex,
  timestamp,
  body,
  now = Date.now()
) {
  if (
    !/^[a-f0-9]{64}$/i.test(publicKeyHex) ||
    !/^[a-f0-9]{128}$/i.test(signatureHex) ||
    !/^\d+$/.test(timestamp)
  ) {
    return false;
  }

  const timestampMs = Number(timestamp) * 1000;
  if (
    !Number.isSafeInteger(timestampMs) ||
    Math.abs(now - timestampMs) > MAX_TIMESTAMP_AGE_MS
  ) {
    return false;
  }

  const key = createPublicKey({
    key: Buffer.concat([
      DISCORD_PUBLIC_KEY_PREFIX,
      Buffer.from(publicKeyHex, "hex"),
    ]),
    format: "der",
    type: "spki",
  });

  return verify(
    null,
    Buffer.from(timestamp + body),
    key,
    Buffer.from(signatureHex, "hex")
  );
}
