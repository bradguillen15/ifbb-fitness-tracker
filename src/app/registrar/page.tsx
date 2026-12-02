import { Suspense } from "react";
import { RegistrarScreen } from "@/components/registrar/RegistrarScreen";
import { LoadingBlock } from "@/components/ui/LoadingBlock";

export default function RegistrarPage() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <RegistrarScreen />
    </Suspense>
  );
}
