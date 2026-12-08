import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import { TeamScreen } from "@/components/equipos/TeamScreen";
import { TeamsGuestPrompt } from "@/components/equipos/TeamsGuestPrompt";
import { LoadingBlock } from "@/components/ui/LoadingBlock";
import { getDb } from "@/db/client";
import { NotFoundError } from "@/server/data/dbRepository";
import { TeamsRepository } from "@/server/data/teamsRepository";

/**
 * Server-side gate: nothing of the team (not even that it exists) is produced unless the
 * database says the signed-in user is a member. Everyone else gets a 404.
 */
async function TeamGate({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const userId = (await auth())?.user?.id;
  if (!userId) return <TeamsGuestPrompt />;

  const repository = new TeamsRepository(getDb(), userId);
  const loaded = await Promise.all([
    repository.getTeam(id),
    repository.listTeamSessions(id),
    repository.getRankingCandidates(id),
  ]).catch((error: unknown) => {
    if (error instanceof NotFoundError) return null;
    throw error;
  });
  if (!loaded) notFound();
  return <TeamScreen team={loaded[0]} sessions={loaded[1]} ranking={loaded[2].candidates} currentUserId={userId} />;
}

export default function TeamPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <TeamGate params={params} />
    </Suspense>
  );
}
