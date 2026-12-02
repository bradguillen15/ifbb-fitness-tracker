import { Suspense } from "react";
import { connection } from "next/server";
import { RegisterScreen } from "@/components/auth/RegisterScreen";
import { isGoogleConfigured } from "@/server/auth/google";

/** Read per request so enabling Google only needs the env vars, not a rebuild. */
async function RegisterScreenWithProviders() {
  await connection();
  return <RegisterScreen googleEnabled={isGoogleConfigured(process.env)} />;
}

export default function RegistroPage() {
  return (
    <Suspense fallback={<RegisterScreen />}>
      <RegisterScreenWithProviders />
    </Suspense>
  );
}
