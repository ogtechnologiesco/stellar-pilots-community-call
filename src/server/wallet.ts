// Wallet sign-in via SEP-53: the wallet signs a nonce message client-side
// (no transaction involved — nothing is ever submitted), the signature
// itself is the proof of key control.

import { Keypair, StrKey } from "@stellar/stellar-sdk";
import { createHash, randomBytes } from "crypto";

export function newChallenge() {
  const nonce = randomBytes(12).toString("hex");
  return { nonce, message: `Pilots Community Call · login:${nonce}` };
}

// Wallets return the SEP-53 signature base64-encoded; some return hex or a
// raw byte array — normalize to the 64-byte ed25519 signature.
function decodeSignature(sig: unknown): Buffer | null {
  let bytes: Buffer | null = null;
  if (typeof sig === "string") {
    bytes = Buffer.from(sig, "base64");
    if (bytes.length !== 64) bytes = Buffer.from(sig, "hex");
  } else if (sig && typeof sig === "object") {
    const data = (sig as { data?: number[] }).data;
    if (Array.isArray(data)) bytes = Buffer.from(data);
    else if (ArrayBuffer.isView(sig)) bytes = Buffer.from(sig.buffer);
  }
  return bytes && bytes.length === 64 ? bytes : null;
}

// Returns the signing address when the SEP-53 signature over the challenge
// message is valid for it.
export function verifyChallenge(
  address: string,
  signature: unknown,
  expectedNonce: string,
): string | null {
  if (!StrKey.isValidEd25519PublicKey(address)) return null; // C-addresses: no classic sigs
  const sig = decodeSignature(signature);
  if (!sig) return null;

  const message = `Pilots Community Call · login:${expectedNonce}`;
  try {
    const kp = Keypair.fromPublicKey(address);
    if (kp.verifyMessage(message, sig)) return address;
    // Albedo's pre-SEP-53 scheme: ed25519 over sha256("<pubkey>:<message>").
    // Both prove control of the key for this nonce-bound message.
    const albedoDigest = createHash("sha256")
      .update(`${address}:${message}`, "utf8")
      .digest();
    return kp.verify(albedoDigest, sig) ? address : null;
  } catch {
    return null;
  }
}
