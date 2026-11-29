import { getSession } from "../../src/server/session";

export default async (req: Request) => {
  const s = getSession(req);
  if (!s) {
    return new Response(JSON.stringify({ user: null }), {
      status: 401,
      headers: { "content-type": "application/json" },
    });
  }
  return new Response(
    JSON.stringify({
      user: {
        id: s.sub,
        username: s.u,
        pilot: s.r,
        // undefined = on-chain check didn't run; null = ran, no membership
        stroopies: s.t === undefined ? undefined : s.t,
        address: s.w ?? undefined,
      },
    }),
    { status: 200, headers: { "content-type": "application/json" } },
  );
};
