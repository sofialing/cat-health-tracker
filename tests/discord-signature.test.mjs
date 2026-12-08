import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { verifyDiscordSignature } from "../src/lib/discord/signature.mjs";

const { privateKey, publicKey } = generateKeyPairSync("ed25519");
const publicKeyHex = publicKey
  .export({ format: "der", type: "spki" })
  .subarray(-32)
  .toString("hex");

function createSignature(body, timestamp) {
  return sign(null, Buffer.from(timestamp + body), privateKey).toString("hex");
}

test("accepts a valid recent Discord signature", () => {
  const now = Date.now();
  const timestamp = Math.floor(now / 1000).toString();
  const body = JSON.stringify({ type: 1 });
  const signature = createSignature(body, timestamp);

  assert.equal(
    verifyDiscordSignature(publicKeyHex, signature, timestamp, body, now),
    true
  );
});

test("rejects a signature when the body has changed", () => {
  const now = Date.now();
  const timestamp = Math.floor(now / 1000).toString();
  const signature = createSignature('{"type":1}', timestamp);

  assert.equal(
    verifyDiscordSignature(
      publicKeyHex,
      signature,
      timestamp,
      '{"type":2}',
      now
    ),
    false
  );
});

test("rejects stale signatures and malformed headers", () => {
  const now = Date.now();
  const timestamp = Math.floor(now / 1000 - 301).toString();
  const body = JSON.stringify({ type: 1 });
  const signature = createSignature(body, timestamp);

  assert.equal(
    verifyDiscordSignature(publicKeyHex, signature, timestamp, body, now),
    false
  );
  assert.equal(
    verifyDiscordSignature(publicKeyHex, "invalid", timestamp, body, now),
    false
  );
  assert.equal(
    verifyDiscordSignature(publicKeyHex, signature, "not-a-time", body, now),
    false
  );
});

test("declares the expected English resource subcommands in the command JSON", async () => {
  const commands = JSON.parse(
    await readFile(
      new URL("../src/lib/discord/commands.json", import.meta.url),
      "utf8"
    )
  );
  const subcommands = Object.fromEntries(
    commands.map((command) => [
      command.name,
      (command.options ?? []).map((option) => option.name),
    ])
  );

  assert.deepEqual(subcommands, {
    account: ["link"],
    cats: ["list", "info", "medications"],
    incidents: ["log"],
    weight: ["log"],
    breathing: ["log"],
  });
});
