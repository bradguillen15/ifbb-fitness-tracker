import { Suspense } from "react";
import { connection } from "next/server";
import { LoginScreen } from "@/components/auth/LoginScreen";
import { isGoogleConfigured } from "@/server/auth/google";

/** Read per request so enabling Google only needs the env vars, not a rebuild. */
async function LoginScreenWithProviders() {
  await connection();
  return <LoginScreen googleEnabled={isGoogleConfigured(process.env)} />;
}

export default function IngresarPage() {
  return (
    <Suspense fallback={<LoginScreen />}>
      <LoginScreenWithProviders />
    </Suspense>
  );
}
