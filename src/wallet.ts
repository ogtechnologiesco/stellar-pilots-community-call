// Wallet sign-in via Stellar Wallets Kit: pick a wallet, sign a challenge
// message (SEP-53 — off-chain, nothing is submitted), the server verifies
// the signature and mints the session after an on-chain membership check.

import { Networks } from "@creit.tech/stellar-wallets-kit/types";

let initDone = false;

async function getKit() {
  const [{ StellarWalletsKit }, { defaultModules }] = await Promise.all([
    import("@creit.tech/stellar-wallets-kit/sdk"),
    import("@creit.tech/stellar-wallets-kit/modules/utils"),
  ]);
  if (!initDone) {
    StellarWalletsKit.init({
      modules: defaultModules(),
      network: Networks.PUBLIC,
    });
    initDone = true;
  }
  return StellarWalletsKit;
}

// Wallets return the signature as base64, hex, or a byte array/object —
// normalize everything to base64 for transport.
function sigToBase64(sig: unknown): string {
  if (typeof sig === "string") return sig;
  const data =
    sig && typeof sig === "object" && Array.isArray((sig as { data?: number[] }).data)
      ? (sig as { data: number[] }).data
      : (sig as number[] | Uint8Array);
  return btoa(String.fromCharCode(...new Uint8Array(data)));
}

export async function loginWithWallet(): Promise<string | null> {
  try {
    const kit = await getKit();
    const { address } = await kit.authModal();
    if (!address) return "no wallet selected";

    const challenge = await fetch(
      `/api/auth/wallet-challenge?address=${encodeURIComponent(address)}`,
    );
    if (!challenge.ok)
      return ((await challenge.json().catch(() => ({}))) as { error?: string })
        .error ?? "challenge failed";
    const { message } = (await challenge.json()) as { message: string };

    // The kit's Albedo module never wired its sign_message intent — call
    // the wallet API directly (server verifies the Albedo signature scheme).
    let signature: string;
    if (kit.selectedModule?.productId === "albedo") {
      const { default: albedo } = await import("@albedo-link/intent");
      const res = await albedo.signMessage({ message, pubkey: address });
      signature = res.message_signature;
    } else {
      const { signedMessage } = await kit.signMessage(message, {
        networkPassphrase: Networks.PUBLIC,
        address,
      });
      if (!signedMessage) return "signature declined";
      signature = sigToBase64(signedMessage);
    }

    const verify = await fetch("/api/auth/wallet", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ address, signature }),
    });
    if (!verify.ok)
      return ((await verify.json().catch(() => ({}))) as { error?: string })
        .error ?? "login failed";

    location.reload();
    return null;
  } catch (err) {
    // The kit throws plain {code, message} objects, not Error instances
    const e = err as { message?: string; error?: { message?: string } } | string;
    if (typeof e === "string") return e;
    return e?.message ?? e?.error?.message ?? "wallet login failed";
  }
}
