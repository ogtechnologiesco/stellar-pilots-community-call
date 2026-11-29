import { clearSessionCookie } from "../../src/server/session";

export default async (req: Request) => {
  const secure = new URL(req.url).protocol === "https:";
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: {
      "content-type": "application/json",
      "set-cookie": clearSessionCookie(secure),
    },
  });
};
