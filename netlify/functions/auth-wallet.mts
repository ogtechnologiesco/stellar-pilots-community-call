import { verifyChallenge } from "../../src/server/wallet";
import { memberByAddress } from "../../src/server/stroopies";
import { sessionCookie, signSession } from "../../src/server/session";

export default async (req: Request) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const url = new URL(req.url);
  const secure = url.protocol === "https:";
  const cookie = req.headers.get("cookie") ?? "";
  const nonce = cookie.match(/pcc_wallet_nonce=([^;]+)/)?.[1];
  if (!nonce) {
    return new Response(JSON.stringify({ error: "challenge expired — retry" }), {
      status: 400,
      headers: { "content-type": "application/json" },
    });
  }

  let body: { address?: string; signature?: unknown };
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON" }), {
      status: 400,
      headers: { "content-type": "application/json" },
    });
  }

  const address = verifyChallenge(body.address ?? "", body.signature, nonce);
  if (!address) {
    return new Response(
      JSON.stringify({
        error:
          "signature didn't verify — make sure your wallet is up to date and retry",
      }),
      {
      status: 401,
      headers: { "content-type": "application/json" },
    });
  }

  try {
    const check = await memberByAddress(address); // undefined = not configured
    const member = check ?? {
      pilot: false,
      tokenId: undefined as number | null | undefined,
      role: null,
      handle: null,
    };
    console.log(
      `wallet login: ${address} → token ${member.tokenId}, role ${member.role} (pilot=${member.pilot})`,
    );

    const token = signSession({
      sub: `wallet:${address}`,
      u: member.handle ?? `${address.slice(0, 6)}…${address.slice(-4)}`,
      w: address,
      r: member.pilot,
      t: member.tokenId,
    });

    const headers = new Headers({ "content-type": "application/json" });
    headers.append("set-cookie", sessionCookie(token, secure));
    headers.append("set-cookie", "pcc_wallet_nonce=; Path=/; Max-Age=0");
    // JS-readable flag so the landing page can show the verify modal once
    headers.append(
      "set-cookie",
      `pcc_just_logged_in=1; Path=/; SameSite=Lax; Max-Age=120${secure ? "; Secure" : ""}`,
    );
    return new Response(JSON.stringify({ ok: true, pilot: member.pilot }), {
      status: 200,
      headers,
    });
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ error: "login failed" }), {
      status: 500,
      headers: { "content-type": "application/json" },
    });
  }
};
