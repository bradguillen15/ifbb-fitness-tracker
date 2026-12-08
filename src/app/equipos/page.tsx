import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { auth } from "@/auth";
import { TeamsGuestPrompt } from "@/components/equipos/TeamsGuestPrompt";
import { TeamsScreen } from "@/components/equipos/TeamsScreen";
import { LoadingBlock } from "@/components/ui/LoadingBlock";
import { getDb } from "@/db/client";
import { TeamsRepository } from "@/server/data/teamsRepository";

export const metadata: Metadata = { title: "Equipos · Fitness Challenge Tracker" };

/** Teams need an account: guests get a prompt, signed-in users get their invitations and teams. */
async function TeamsGate() {
  // Per request: the answer depends on who is signed in, never on build time.
  await connection();
  const userId = (await auth())?.user?.id;
  if (!userId) return <TeamsGuestPrompt />;
  const repository = new TeamsRepository(getDb(), userId);
  const [teams, invitations] = await Promise.all([repository.listMyTeams(), repository.listMyInvitations()]);
  return <TeamsScreen teams={teams} invitations={invitations} />;
}

export default function TeamsPage() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <TeamsGate />
    </Suspense>
  );
}
