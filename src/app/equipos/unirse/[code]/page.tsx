import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { auth } from "@/auth";
import { JoinScreen } from "@/components/equipos/JoinScreen";
import { TeamsGuestPrompt } from "@/components/equipos/TeamsGuestPrompt";
import { LoadingBlock } from "@/components/ui/LoadingBlock";
import { getDb } from "@/db/client";
import { DbRateLimiter } from "@/server/security/rateLimit";
import { previewInviteLimited } from "@/server/teams/inviteLimit";

export const metadata: Metadata = { title: "Unirse a un equipo", robots: { index: false } };

async function JoinGate({ params }: { params: Promise<{ code: string }> }) {
  await connection();
  const { code } = await params;
  const userId = (await auth())?.user?.id;
  if (!userId) return <TeamsGuestPrompt joining />;
  const db = getDb();
  const preview = await previewInviteLimited(db, new DbRateLimiter(db), userId, code);
  return <JoinScreen code={code} preview={preview} />;
}

export default function JoinPage({ params }: { params: Promise<{ code: string }> }) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <JoinGate params={params} />
    </Suspense>
  );
}
