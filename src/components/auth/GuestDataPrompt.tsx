"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { clearGuestData, markUploaded, pendingGuestSessions, readUploadedIds } from "@/data/guestUpload";
import { getBrowserStorage, LocalStorageRepository } from "@/data/localStorageRepository";
import { reloadAccountStore, reloadGuestStore } from "@/data/stores";
import type { BodyWeightEntry, CategoryId, Session, Sex } from "@/domain/types";
import { useAuth } from "@/hooks/useAuth";
import { useI18n } from "@/hooks/useLocale";
import { uploadGuestDataAction } from "@/server/actions/data";

type Phase =
  | { name: "ask"; failed?: boolean }
  | { name: "uploading" }
  | { name: "uploaded"; inserted: number; skipped: number };

interface Offer {
  userId: string;
  sessions: Session[];
  bodyWeights: BodyWeightEntry[];
  profile: { sex: Sex; mainCategory: CategoryId; heightCm?: number } | null;
  phase: Phase;
}

const dismissKey = (userId: string) => `ifbb-fitness-tracker:upload-dismissed:${userId}`;

/**
 * RF-26: after signing in or registering, offers to upload the sessions a guest
 * kept in this browser. Upload dedupes by session id, so it is safe to retry.
 */
export function GuestDataPrompt() {
  const auth = useAuth();
  const { t } = useI18n();
  const userId = auth.status === "user" ? auth.user.id : null;
  const [offer, setOffer] = useState<Offer | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    try {
      if (window.sessionStorage.getItem(dismissKey(userId))) return;
    } catch {
      // sessionStorage can be blocked; the prompt then simply shows again
    }
    const storage = getBrowserStorage();
    void new LocalStorageRepository(storage).load().then((data) => {
      if (cancelled) return;
      const pending = pendingGuestSessions(data.sessions, readUploadedIds(storage, userId));
      // Decision: the offer only appears when there are pending sessions (the reported
      // scenario). Profile and weights ride along; tracking them separately is not worth it.
      if (pending.length === 0) return;
      setOffer({
        userId,
        sessions: pending,
        bodyWeights: data.profile?.bodyWeights ?? [],
        profile: data.profile
          ? {
              sex: data.profile.sex,
              mainCategory: data.profile.mainCategory,
              heightCm: data.profile.heightCm,
            }
          : null,
        phase: { name: "ask" },
      });
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (!offer || offer.userId !== userId) return null;

  const setPhase = (phase: Phase) => setOffer({ ...offer, phase });

  const dismiss = () => {
    try {
      window.sessionStorage.setItem(dismissKey(offer.userId), "1");
    } catch {
      // ignore
    }
    setOffer(null);
  };

  const upload = async () => {
    setPhase({ name: "uploading" });
    try {
      const result = await uploadGuestDataAction({
        sessions: offer.sessions,
        bodyWeights: offer.bodyWeights,
        profile: offer.profile,
      });
      markUploaded(getBrowserStorage(), offer.userId, offer.sessions.map((s) => s.id));
      await reloadAccountStore(offer.userId).catch(() => undefined);
      setOffer({ ...offer, phase: { name: "uploaded", ...result } });
    } catch {
      setPhase({ name: "ask", failed: true });
    }
  };

  const clearLocal = async () => {
    clearGuestData(getBrowserStorage());
    await reloadGuestStore().catch(() => undefined);
    toast.success(t.guest.localCleared);
    setOffer(null);
  };

  const { phase } = offer;
  const count = offer.sessions.length;

  if (phase.name === "uploaded") {
    return (
      <ConfirmDialog
        open
        title={t.guest.uploadedTitle}
        message={t.guest.uploadedMessage(phase.inserted, phase.skipped)}
        confirmLabel={t.guest.clearLocal}
        cancelLabel={t.guest.keep}
        onConfirm={() => void clearLocal()}
        onCancel={() => setOffer(null)}
      />
    );
  }

  return (
    <ConfirmDialog
      open
      title={t.guest.askTitle}
      message={
        phase.name === "uploading"
          ? t.guest.uploading
          : t.guest.askMessage(count, phase.failed ? t.guest.uploadFailed : null)
      }
      confirmLabel={phase.name === "ask" && phase.failed ? t.guest.retry : t.guest.upload}
      cancelLabel={t.guest.notNow}
      onConfirm={() => phase.name === "ask" && void upload()}
      onCancel={() => phase.name === "ask" && dismiss()}
    />
  );
}
