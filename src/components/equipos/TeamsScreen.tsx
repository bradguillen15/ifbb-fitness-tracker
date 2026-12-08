"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PageHeader } from "@/components/shell/PageHeader";
import { CategoryPills } from "@/components/ui/CategoryPills";
import { OptionToggle } from "@/components/ui/OptionToggle";
import { TextField } from "@/components/ui/TextField";
import { MAX_TEAM_NAME_LENGTH } from "@/domain/limits";
import { TEAM_SEXES, type TeamSex } from "@/domain/teams";
import type { CategoryId } from "@/domain/types";
import { useI18n } from "@/hooks/useLocale";
import { createTeamAction } from "@/server/actions/teams";
import type { MyInvitation, TeamSummary } from "@/server/data/teamsRepository";
import { InvitationsCard } from "./InvitationsCard";
import { usePerform } from "./usePerform";

/** Pending invitations on top, then the signed-in user's teams and the form to create one. */
export function TeamsScreen({ teams, invitations }: { teams: TeamSummary[]; invitations: MyInvitation[] }) {
  const { t } = useI18n();
  return (
    <>
      <PageHeader title={t.teams.title} />
      <p className="m-0 text-[13px] text-muted">{t.teams.intro}</p>
      {invitations.length > 0 && <InvitationsCard invitations={invitations} />}
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start lg:gap-6">
        <section aria-label={t.teams.mine} className="flex flex-col gap-2.5 rounded-2xl border border-border bg-surface p-4">
          <h2 className="font-display m-0 text-[18px] font-bold">{t.teams.mine}</h2>
          {teams.length === 0 ? (
            <p className="m-0 text-[14px] text-muted">{t.teams.empty}</p>
          ) : (
            <ul className="m-0 flex list-none flex-col p-0">
              {teams.map((team) => (
                <li
                  key={team.id}
                  className="flex items-center justify-between gap-3 border-b py-2"
                  style={{ borderBottomColor: "var(--divider-soft)" }}
                >
                  <div className="min-w-0 flex-1">
                    <p className="m-0 truncate text-[15px] font-semibold">{team.name}</p>
                    <p className="m-0 text-[12px] text-muted">
                      {team.role === "leader" ? t.teams.roleLeader : t.teams.roleMember} · {t.teams.members(team.memberCount)}
                    </p>
                  </div>
                  <Link
                    href={`/equipos/${team.id}`}
                    aria-label={`${t.teams.open} ${team.name}`}
                    className="pressable hover-border flex h-11 items-center rounded-[10px] border border-border px-4 text-[13px] font-semibold text-text no-underline"
                  >
                    {t.teams.open}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <CreateTeamForm />
      </div>
    </>
  );
}

function CreateTeamForm() {
  const { t } = useI18n();
  const router = useRouter();
  const { perform, busy } = usePerform();
  const [name, setName] = useState("");
  const [category, setCategory] = useState<CategoryId | "all">("all");
  const [sex, setSex] = useState<TeamSex>("mixed");
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (!name.trim()) {
      setError(t.teams.errorName);
      return;
    }
    setError(null);
    const result = await perform(
      () => createTeamAction({ name, categoryId: category === "all" ? null : category, sex }),
      t.teams.created,
    );
    if (result?.ok) router.push(`/equipos/${result.data.id}`);
  };

  return (
    <form
      onSubmit={submit}
      noValidate
      aria-label={t.teams.createTitle}
      className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4"
    >
      <h2 className="font-display m-0 text-[18px] font-bold">{t.teams.createTitle}</h2>
      <TextField
        id="equipo-nombre"
        label={t.teams.name}
        value={name}
        maxLength={MAX_TEAM_NAME_LENGTH}
        onChange={(e) => setName(e.target.value)}
        error={error ?? undefined}
        autoComplete="off"
      />
      <div className="flex flex-col gap-1.5">
        <span className="text-[12px] text-muted">{t.teams.category}</span>
        <CategoryPills includeAll ariaLabel={t.teams.category} value={category} onChange={setCategory} />
        <span className="text-[12px] text-muted">{t.teams.categoryHint}</span>
      </div>
      <OptionToggle
        label={t.teams.sexLabel}
        value={sex}
        onChange={setSex}
        hint={t.teams.sexHint}
        options={TEAM_SEXES.map((id) => ({ id, label: t.teams.sexOptions[id] }))}
      />
      <button
        type="submit"
        disabled={busy}
        className="pressable hover-accent flex h-12 items-center justify-center rounded-xl bg-accent font-bold text-bg disabled:opacity-60"
      >
        {busy ? t.teams.creating : t.teams.create}
      </button>
    </form>
  );
}
