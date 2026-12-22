import type { Context } from "@netlify/functions";
import { MongoClient } from "mongodb";
import { timingSafeEqual } from "crypto";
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

const str = (v: unknown, max = 2000) =>
  typeof v === "string" ? v.slice(0, max) : "";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

// Round 2 survey — next-call dates, cadence and topics. Same access rules
// as /api/responses: reads need a Pilot session or the shared results key.
export default async (req: Request, _context: Context) => {
  if (req.method === "GET") {
    const key = req.headers.get("x-results-key");
    const session = getSession(req);
    const keyOk =
      !!process.env.RESULTS_KEY &&
      !!key &&
      key.length === process.env.RESULTS_KEY.length &&
      timingSafeEqual(
        Buffer.from(key),
        Buffer.from(process.env.RESULTS_KEY),
      );
    if (!keyOk && !isAuthorized(session)) {
      return json({ error: "Unauthorized" }, 401);
    }
    try {
      const client = await getClient();
      const docs = await client
        .db("pilots_community_call")
        .collection("schedule_responses")
        .find(
          {},
          {
            projection: {
              _id: 0,
              handle: 0,
              member_id: 0,
              summary: 0,
            },
          },
        )
        .sort({ createdAt: -1 })
        .limit(500)
        .toArray();
      return json(docs);
    } catch (err) {
      console.error(err);
      return json({ error: "Could not load responses" }, 500);
    }
  }

  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const session = getSession(req);
  if (!session) return json({ error: "Login required" }, 401);
  if (!isAuthorized(session)) {
    return json({ error: "Pilot role required" }, 403);
  }
  if (!uri) return json({ error: "MONGODB_URI not set" }, 500);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  const doc = {
    handle: str(body.handle, 64) || session.u,
    member_id: session.sub,
    pilot: session.r ?? null,
    timezone: str(body.timezone, 64),
    dates: Array.isArray(body.dates)
      ? body.dates.slice(0, 60).map((k) => str(k, 40))
      : [],
    cadence: str(body.cadence, 64),
    topics: str(body.topics),
    facilitate: str(body.facilitate, 64),
    summary: str(body.summary, 8000),
    createdAt: new Date(),
  };

  try {
    const client = await getClient();
    // One response per member — resubmitting updates the previous one
    await client
      .db("pilots_community_call")
      .collection("schedule_responses")
      .updateOne(
        { member_id: doc.member_id },
        { $set: doc },
        { upsert: true },
      );
    return json({ ok: true }, 201);
  } catch (err) {
    console.error(err);
    return json({ error: "Could not save response" }, 500);
  }
};
