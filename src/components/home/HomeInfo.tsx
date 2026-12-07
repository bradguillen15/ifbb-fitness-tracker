import { ChallengeIntro } from "./ChallengeIntro";
import { OfficialLinks } from "./OfficialLinks";

/** Informative block shown on Home under the user's own progress. */
export function HomeInfo() {
  return (
    <div className="flex flex-col gap-4 lg:gap-6">
      <ChallengeIntro />
      <OfficialLinks />
    </div>
  );
}
