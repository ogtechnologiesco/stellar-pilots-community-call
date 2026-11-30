import { StrKey } from "@stellar/stellar-sdk";
import { newChallenge } from "../../src/server/wallet";

export default async (req: Request) => {
  const url = new URL(req.url);
  const address = url.searchParams.get("address") ?? "";

  if (!StrKey.isValidEd25519PublicKey(address)) {
    return new Response(
      JSON.stringify({
        error: "a classic account (G…) is required — contract wallets aren't supported yet",
      }),
      { status: 400, headers: { "content-type": "application/json" } },
    );
  }

  const { nonce, message } = newChallenge();
  const secure = url.protocol === "https:";
  return new Response(JSON.stringify({ message }), {
    status: 200,
    headers: {
      "content-type": "application/json",
      "set-cookie": `pcc_wallet_nonce=${nonce}; HttpOnly; Path=/; SameSite=Lax; Max-Age=600${secure ? "; Secure" : ""}`,
    },
  });
};
