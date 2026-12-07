import { ChallengeIntro } from "./ChallengeIntro";
import { HomeCta } from "./HomeCta";
import { HomeGallery } from "./HomeGallery";
import { HowItWorks } from "./HowItWorks";
import { OfficialLinks } from "./OfficialLinks";

/** The informative content of Home: what the challenge is, how it works, official links, and the way in. */
export function HomeInfo() {
  return (
    <div className="flex flex-col gap-4 lg:gap-6">
      <ChallengeIntro />
      <HowItWorks />
      <HomeGallery />
      <OfficialLinks />
      <HomeCta />
    </div>
  );
}
