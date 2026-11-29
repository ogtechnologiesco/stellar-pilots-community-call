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
    const sessionOk = isAuthorized(session);
    if (!keyOk && !sessionOk) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { "content-type": "application/json" },
      });
    }
    try {
      const client = await getClient();
      const docs = await client
        .db("pilots_community_call")
        .collection("survey_responses")
        .find(
          {},
          {
            projection: {
              _id: 0,
              handle: 0,
              discord_id: 0,
              discord_username: 0,
              summary: 0,
            },
          },
        )
        .sort({ createdAt: -1 })
        .limit(500)
        .toArray();
      return new Response(JSON.stringify(docs), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    } catch (err) {
      console.error(err);
      return new Response(
        JSON.stringify({ error: "Could not load responses" }),
        { status: 500, headers: { "content-type": "application/json" } },
      );
    }
  }

  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const session = getSession(req);
  if (!session || session.m === false) {
    return new Response(JSON.stringify({ error: "Login required" }), {
      status: 401,
      headers: { "content-type": "application/json" },
    });
  }
  if (!isAuthorized(session)) {
    return new Response(JSON.stringify({ error: "Pilot role required" }), {
      status: 403,
      headers: { "content-type": "application/json" },
    });
  }
  if (!uri) {
    return new Response(JSON.stringify({ error: "MONGODB_URI not set" }), {
      status: 500,
      headers: { "content-type": "application/json" },
    });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON" }), {
      status: 400,
      headers: { "content-type": "application/json" },
    });
  }

  const doc = {
    handle: str(body.handle, 64) || session.u,
    discord_id: session.sub,
    discord_username: session.u,
    discord_pilot: session.r ?? null,
    timezone: str(body.timezone, 64),
    availability: Array.isArray(body.availability)
      ? body.availability.slice(0, 200).map((k) => str(k, 16))
      : [],
    cadence: str(body.cadence, 64),
    duration: str(body.duration, 64),
    format: str(body.format, 64),
    topics: str(body.topics),
    facilitate: str(body.facilitate, 64),
    summary: str(body.summary, 8000),
    createdAt: new Date(),
  };

  try {
    const client = await getClient();
    // One response per Discord user — resubmitting updates the previous one
    await client
      .db("pilots_community_call")
      .collection("survey_responses")
      .updateOne(
        { discord_id: doc.discord_id },
        { $set: doc },
        { upsert: true },
      );
    return new Response(JSON.stringify({ ok: true }), {
      status: 201,
      headers: { "content-type": "application/json" },
    });
  } catch (err) {
    console.error(err);
    return new Response(
      JSON.stringify({ error: "Could not save response" }),
      { status: 500, headers: { "content-type": "application/json" } },
    );
  }
};
