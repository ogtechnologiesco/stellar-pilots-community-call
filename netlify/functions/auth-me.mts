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
        global_name: s.g,
        avatar: s.av,
        member: s.m,
        pilot: s.r,
      },
    }),
    { status: 200, headers: { "content-type": "application/json" } },
  );
};
