import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import { AdminScreen } from "@/components/admin/AdminScreen";
import { LoadingBlock } from "@/components/ui/LoadingBlock";
import { getDb } from "@/db/client";
import { ForbiddenError } from "@/server/admin/errors";
import { AdminRepository } from "@/server/data/adminRepository";

/**
 * Server-side gate: nothing of the panel (not even its data) is produced unless the database
 * says the signed-in user is an admin. Guests go to sign-in; everyone else gets a 404 so the
 * route does not advertise itself.
 */
async function AdminGate() {
  // Per request: the answer depends on who is signed in, never on build time.
  await connection();
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect("/ingresar");

  const repository = new AdminRepository(getDb(), userId);
  const loaded = await Promise.all([repository.loadCatalog(), repository.listUsers()]).catch((error: unknown) => {
    if (error instanceof ForbiddenError) return null;
    throw error;
  });
  if (!loaded) notFound();
  return <AdminScreen data={loaded[0]} users={loaded[1]} currentUserId={userId} />;
}

export default function AdminPage() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <AdminGate />
    </Suspense>
  );
}
