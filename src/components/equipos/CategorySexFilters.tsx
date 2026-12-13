"use client";

import { CategoryPills } from "@/components/ui/CategoryPills";
import { OptionToggle } from "@/components/ui/OptionToggle";
import type { SessionRankingFilters } from "@/domain/teams";
import { useI18n } from "@/hooks/useLocale";

/**
 * Category and sex filters shared by the team ranking and the ranking of one team session. The
 * caller wraps them in its own labelled group and may add more filters after them.
 */
export function CategorySexFilters<F extends SessionRankingFilters>({
  filters,
  onChange,
}: {
  filters: F;
  onChange: (next: F) => void;
}) {
  const { t } = useI18n();
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <span className="text-[12px] text-muted">{t.teams.rankingCategory}</span>
        <CategoryPills
          includeAll
          ariaLabel={t.teams.rankingCategory}
          value={filters.categoryId}
          onChange={(categoryId) => onChange({ ...filters, categoryId })}
        />
      </div>
      <OptionToggle
        label={t.sex.label}
        value={filters.sex}
        onChange={(sex) => onChange({ ...filters, sex })}
        inset
        options={[
          { id: "all", label: t.teams.rankingAll },
          { id: "male", label: t.sex.male },
          { id: "female", label: t.sex.female },
        ]}
      />
    </>
  );
}
