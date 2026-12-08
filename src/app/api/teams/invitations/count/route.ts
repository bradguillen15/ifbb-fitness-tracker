import { connection } from "next/server";
import { auth } from "@/auth";
import { getDb } from "@/db/client";
import { TeamsRepository } from "@/server/data/teamsRepository";

/**
 * How many team invitations wait for the signed-in user, for the navigation badge. One COUNT
 * query, rendered per request (it depends on who is signed in); guests and failures count zero.
 */
export async function GET() {
  await connection();
  const headers = { "Cache-Control": "no-store" };
  const userId = (await auth())?.user?.id;
  if (!userId) return Response.json({ count: 0 }, { headers });
  try {
    return Response.json({ count: await new TeamsRepository(getDb(), userId).countMyInvitations() }, { headers });
  } catch (error) {
    console.error("Could not count team invitations", error);
    return Response.json({ count: 0 }, { status: 503, headers });
  }
}
