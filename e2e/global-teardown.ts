import { removeE2eDatabase } from "./db";

export default async function globalTeardown() {
  removeE2eDatabase();
}
