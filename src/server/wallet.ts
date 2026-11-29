// Wallet sign-in: a challenge transaction the user signs client-side.
// The tx is a self manage_data no-op carrying the nonce — it is never
// submitted, the signature itself is the proof of key control.

import {
  Account,
  BASE_FEE,
  Keypair,
  Networks,
  Operation,
  StrKey,
  TransactionBuilder,
} from "@stellar/stellar-sdk";
import { randomBytes } from "crypto";

export function newChallenge(address: string) {
  const nonce = randomBytes(12).toString("hex"); // 24 chars, fits manageData
  const tx = new TransactionBuilder(new Account(address, "0"), {
    fee: BASE_FEE,
    networkPassphrase: Networks.PUBLIC,
  })
    .addOperation(
      Operation.manageData({
        name: "pcc-login",
        value: `login:${nonce}`,
        source: address,
      }),
    )
    .setTimeout(600)
    .build();
  return { nonce, xdr: tx.toXDR() };
}

// Returns the signing address when the signed challenge is valid.
export function verifyChallenge(
  xdrB64: string,
  expectedNonce: string,
): string | null {
  let tx;
  try {
    tx = TransactionBuilder.fromXDR(xdrB64, Networks.PUBLIC);
  } catch {
    return null;
  }
  if (!("operations" in tx) || !("source" in tx)) return null; // fee-bump envelope
  const op = tx.operations.find(
    (o) => o.type === "manageData" && o.name === "pcc-login",
  );
  // manageData value decodes as a byte-keyed object — normalize to string
  const raw = op && "value" in op ? op.value : undefined;
  const value =
    raw == null
      ? undefined
      : Buffer.isBuffer(raw)
        ? raw.toString()
        : Buffer.from(Object.values(raw as object)).toString();
  if (value !== `login:${expectedNonce}`) return null;

  const address = tx.source;
  if (!StrKey.isValidEd25519PublicKey(address)) return null; // C-addresses: no classic sigs
  const kp = Keypair.fromPublicKey(address);
  const hash = tx.hash();
  return tx.signatures.some((s) => {
    try {
      return kp.verify(hash, s.signature);
    } catch {
      return false;
    }
  })
    ? address
    : null;
}
