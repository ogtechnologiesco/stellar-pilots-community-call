// Wallet sign-in via Stellar Wallets Kit: pick a wallet, sign a challenge
// tx (never submitted — the signature is the proof), server verifies and
// mints the session after checking the membership contract on-chain.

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
    const { xdr } = (await challenge.json()) as { xdr: string };

    const { signedTxXdr } = await kit.signTransaction(xdr, {
      networkPassphrase: Networks.PUBLIC,
      address,
    });
    if (!signedTxXdr) return "signature declined";

    const verify = await fetch("/api/auth/wallet", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ xdr: signedTxXdr }),
    });
    if (!verify.ok)
      return ((await verify.json().catch(() => ({}))) as { error?: string })
        .error ?? "login failed";

    location.reload();
    return null;
  } catch (err) {
    return err instanceof Error ? err.message : "wallet login failed";
  }
}
