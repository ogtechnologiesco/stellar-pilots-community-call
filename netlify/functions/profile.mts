import type { Context } from "@netlify/functions";
import { MongoClient } from "mongodb";
import { getSession, isAuthorized } from "../../src/server/session";

const uri = process.env.MONGODB_URI;

// Reuse the connection across warm invocations
let clientPromise: Promise<MongoClient> | null = null;
function getClient() {
  if (!clientPromise) {
    clientPromise = new MongoClient(uri!).connect();
  }
  return clientPromise;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default async (req: Request, _context: Context) => {
  const session = getSession(req);
  if (!session) return json({ error: "Login required" }, 401);
  if (!isAuthorized(session)) {
    return json({ error: "Pilot role required" }, 403);
  }
  if (!uri) return json({ error: "MONGODB_URI not set" }, 500);

  const profiles = () =>
    getClient().then((c) =>
      c.db("pilots_community_call").collection("profiles"),
    );

  if (req.method === "GET") {
    try {
      const doc = await (await profiles()).findOne(
        { member_id: session.sub },
        { projection: { _id: 0, email: 1 } },
      );
      return json({ email: doc?.email ?? "" });
    } catch (err) {
      console.error(err);
      return json({ error: "Could not load profile" }, 500);
    }
  }

  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  const email =
    typeof body.email === "string" ? body.email.trim().slice(0, 254) : "";
  if (email && !EMAIL_RE.test(email)) {
    return json({ error: "Invalid email address" }, 400);
  }

  try {
    await (await profiles()).updateOne(
      { member_id: session.sub },
      {
        $set: {
          member_id: session.sub,
          handle: session.u,
          wallet: session.w ?? "",
          email,
          updatedAt: new Date(),
        },
      },
      { upsert: true },
    );
    return json({ ok: true });
  } catch (err) {
    console.error(err);
    return json({ error: "Could not save profile" }, 500);
  }
};
