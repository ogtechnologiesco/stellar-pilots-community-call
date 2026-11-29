// On-chain Pilot verification via the Stroopies membership contract.
// Reads are simulated transactions — free, no signatures.
// Docs: https://stroopies.org/docs/integration.md

import {
  Account,
  BASE_FEE,
  Contract,
  Networks,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";

const PROVIDER_DISCORD = 0;
const ROLE_PILOT = 3;

const contractId = () => process.env.STROOPIES_CONTRACT_ID ?? "";
const rpcUrl = () =>
  process.env.SOROBAN_RPC_URL ?? "https://mainnet.sorobanrpc.com";

const src = new Account(
  "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF",
  "0",
);

async function call(fn: string, ...args: xdr.ScVal[]) {
  const server = new rpc.Server(rpcUrl());
  const tx = new TransactionBuilder(src, {
    fee: BASE_FEE,
    networkPassphrase: Networks.PUBLIC,
  })
    .addOperation(new Contract(contractId()).call(fn, ...args))
    .setTimeout(30)
    .build();
  const sim = await server.simulateTransaction(tx);
  if (!rpc.Api.isSimulationSuccess(sim)) throw new Error(`${fn} sim failed`);
  return scValToNative(sim.result!.retval);
}

const u32 = (n: number) => nativeToScVal(n, { type: "u32" });

export interface StroopiesMember {
  pilot: boolean;
  tokenId: number | null;
  role: number | null;
  handle: string | null; // verified Discord handle bound on-chain
}

// Short-lived cache: roles change rarely (on-chain promotion vote).
const cache = new Map<string, { result: StroopiesMember; at: number }>();
const TTL = 10 * 60 * 1000;

// Resolves a Stellar address to its membership: token, effective role and
// the Discord handle bound on-chain. Undefined when not configured.
export async function memberByAddress(
  address: string,
): Promise<StroopiesMember | undefined> {
  if (!contractId()) return undefined;

  const hit = cache.get(address);
  if (hit && Date.now() - hit.at < TTL) return hit.result;

  const tokenId = (await call(
    "token_of",
    nativeToScVal(address, { type: "address" }),
  )) as number | null;

  if (tokenId == null) {
    const result: StroopiesMember = {
      pilot: false,
      tokenId: null,
      role: null,
      handle: null,
    };
    cache.set(address, { result, at: Date.now() });
    return result;
  }

  // governance() gives the effective role: 0 for revoked memberships
  // (member().role is the stored role and ignores revocation).
  const [gov, member] = (await Promise.all([
    call("governance", u32(tokenId)),
    call("member", u32(tokenId)),
  ])) as [
    { role: number },
    { external_accounts?: { accounts?: { provider: number; handle: string }[] } },
  ];

  const discord = member.external_accounts?.accounts?.find(
    (a) => a.provider === PROVIDER_DISCORD,
  );
  const result: StroopiesMember = {
    pilot: gov.role === ROLE_PILOT,
    tokenId,
    role: gov.role,
    handle: discord?.handle ?? null,
  };
  cache.set(address, { result, at: Date.now() });
  return result;
}
