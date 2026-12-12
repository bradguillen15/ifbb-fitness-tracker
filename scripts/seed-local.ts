import { DEMO_PASSWORD } from "../src/db/seed/demo-data";
import { runLocalSeed } from "../src/db/seed/local";
import { resolveBcryptRounds } from "../src/server/auth/password";

const reset = process.argv.includes("--reset");

async function main() {
  const result = await runLocalSeed({
    databaseUrl: process.env.TURSO_DATABASE_URL,
    reset,
    demoTeams: true,
    bcryptRounds: resolveBcryptRounds(process.env),
  });

  console.log(`Local database ${reset ? "reset and " : ""}ready: ${result.databasePath}`);
  console.log(`Demo users (password: ${DEMO_PASSWORD}):`);
  for (const user of result.users) {
    console.log(
      `  ${user.email.padEnd(22)} ${user.role.padEnd(10)} ${user.sex.padEnd(7)} ${user.mainCategory.padEnd(7)} ${user.sessionCount} sessions`,
    );
  }
  console.log("Demo teams (role of each account right now):");
  for (const user of result.demoTeamRoles ?? []) {
    console.log(`  ${user.email.padEnd(22)} ${user.teams.length > 0 ? user.teams.join(" · ") : "no team"}`);
  }
  console.log("Use a private window per user to be signed in as two people at once; `pnpm db:reset` starts over.");
}

main().catch((error: unknown) => {
  console.error("Could not seed the local database:", error instanceof Error ? error.message : error);
  process.exit(1);
});
