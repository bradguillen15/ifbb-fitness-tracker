/** Upper bound for the reps of one station. */
export const MAX_REPS = 999;
/** Upper bound for any stored weight in kg (exercise or body), enforced by the data schema. */
export const MAX_WEIGHT_KG = 500;
/** Upper bound for the name in a profile. */
export const MAX_PROFILE_NAME_LENGTH = 60;
/** Range the profile form accepts for a body weight entry, in kg. */
export const MIN_BODY_WEIGHT_KG = 20;
export const MAX_BODY_WEIGHT_KG = 400;
/** Range accepted for a height, in cm. */
export const MIN_HEIGHT_CM = 100;
export const MAX_HEIGHT_CM = 250;
/** Upper bounds for the optional photo of a catalog exercise. */
export const MAX_EXERCISE_IMAGE_URL_LENGTH = 500;
export const MAX_EXERCISE_IMAGE_CREDIT_LENGTH = 200;
/** Upper bound for the name of a catalog exercise. */
export const MAX_EXERCISE_NAME_LENGTH = 120;
/** Upper bound for the name of a team and of a team session. */
export const MAX_TEAM_NAME_LENGTH = 60;
/** Teams cap their size so a team cannot grow without bound. */
export const MAX_TEAM_MEMBERS = 100;
