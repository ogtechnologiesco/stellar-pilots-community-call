import type { Context } from "@netlify/functions";
import { MongoClient } from "mongodb";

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
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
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
    handle: str(body.handle, 64),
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
    await client
      .db("pilots_community_call")
      .collection("survey_responses")
      .insertOne(doc);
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
