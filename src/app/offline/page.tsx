import type { Metadata } from "next";
import { OfflineScreen } from "@/components/pwa/OfflineScreen";

export const metadata: Metadata = { title: "Offline", robots: { index: false } };

export default function OfflinePage() {
  return <OfflineScreen />;
}
