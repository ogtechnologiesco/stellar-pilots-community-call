import {
  Account,
  BASE_FEE,
  Contract,
  Networks,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
} from "@stellar/stellar-sdk";

const src = new Account(
  "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF",
  "0",
);

// Serves the member's on-chain stroopy picture: token_uri returns
// {name, image, attributes} with `image` an inline SVG data URI.
export default async (req: Request) => {
  const url = new URL(req.url);
  const id = Number(url.searchParams.get("id"));
  const contractId = process.env.STROOPIES_CONTRACT_ID;
  if (!contractId || !Number.isInteger(id) || id < 0) {
    return new Response(JSON.stringify({ error: "bad request" }), {
      status: 400,
      headers: { "content-type": "application/json" },
    });
  }

  try {
    const server = new rpc.Server(
      process.env.SOROBAN_RPC_URL ?? "https://mainnet.sorobanrpc.com",
    );
    const tx = new TransactionBuilder(src, {
      fee: BASE_FEE,
      networkPassphrase: Networks.PUBLIC,
    })
      .addOperation(
        new Contract(contractId).call(
          "token_uri",
          nativeToScVal(id, { type: "u32" }),
        ),
      )
      .setTimeout(30)
      .build();
    const sim = await server.simulateTransaction(tx);
    if (!rpc.Api.isSimulationSuccess(sim)) throw new Error("sim failed");
    // token_uri returns "data:application/json,{...}" — a data URI whose
    // payload is URL-encoded JSON holding {name, image, attributes}, where
    // image is itself a data URI (inline SVG). Serve the bytes so
    // <img src="/api/stroopy?id=N"> works directly.
    const uri = scValToNative(sim.result!.retval) as string;
    const meta = JSON.parse(
      decodeURIComponent(uri.slice(uri.indexOf(",") + 1)),
    ) as { image?: string };
    const m = meta.image?.match(/^data:(image\/[^;,]+)(;base64)?,(.*)$/s);
    if (!m) {
      return new Response(JSON.stringify({ error: "no image" }), {
        status: 404,
        headers: { "content-type": "application/json" },
      });
    }
    const body = m[2] ? Buffer.from(m[3], "base64") : decodeURIComponent(m[3]);
    return new Response(body, {
      status: 200,
      headers: {
        "content-type": m[1],
        "cache-control": "public, max-age=3600",
      },
    });
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ error: "lookup failed" }), {
      status: 500,
      headers: { "content-type": "application/json" },
    });
  }
};
