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

/** Teams need an account: guests get a prompt, signed-in users get their own teams. */
async function TeamsGate() {
  // Per request: the answer depends on who is signed in, never on build time.
  await connection();
  const userId = (await auth())?.user?.id;
  if (!userId) return <TeamsGuestPrompt />;
  return <TeamsScreen teams={await new TeamsRepository(getDb(), userId).listMyTeams()} />;
}

export default function TeamsPage() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <TeamsGate />
    </Suspense>
  );
}
