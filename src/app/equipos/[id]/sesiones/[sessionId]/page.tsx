import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import { TeamSessionScreen } from "@/components/equipos/TeamSessionScreen";
import { TeamsGuestPrompt } from "@/components/equipos/TeamsGuestPrompt";
import { LoadingBlock } from "@/components/ui/LoadingBlock";
import { getDb } from "@/db/client";
import { NotFoundError } from "@/server/data/dbRepository";
import { TeamsRepository } from "@/server/data/teamsRepository";

type Params = Promise<{ id: string; sessionId: string }>;

/** Same gate as the team page: members only, everyone else gets a 404. */
async function TeamSessionGate({ params }: { params: Params }) {
  await connection();
  const { id, sessionId } = await params;
  const userId = (await auth())?.user?.id;
  if (!userId) return <TeamsGuestPrompt />;

  const repository = new TeamsRepository(getDb(), userId);
  const loaded = await Promise.all([repository.getTeam(id), repository.getTeamSession(id, sessionId)]).catch(
    (error: unknown) => {
      if (error instanceof NotFoundError) return null;
      throw error;
    },
  );
  if (!loaded) notFound();
  return <TeamSessionScreen teamName={loaded[0].name} detail={loaded[1]} currentUserId={userId} />;
}

export default function TeamSessionPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <TeamSessionGate params={params} />
    </Suspense>
  );
}
