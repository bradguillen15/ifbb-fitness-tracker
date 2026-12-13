import type { TeamRole } from "@/domain/teams";
import type { CategoryId, SessionType } from "@/domain/types";
import type { DemoUser } from "./demo-data";

/**
 * Demo teams for `pnpm dev:local` / `pnpm db:reset`, so every team role can be tried by hand.
 * Only scripts/seed-local.ts seeds them: the e2e suite and the unit tests keep the base data.
 * All dates are in the past of the demo (the last one is 2026-12-12).
 */

/** Extra accounts, all with the demo password. Names hint at the role they play. */
export const DEMO_TEAM_USERS: DemoUser[] = [
  {
    id: "demo-sublider",
    name: "Sofía Sublíder",
    email: "sublider@demo.local",
    role: "competitor",
    sex: "female",
    mainCategory: "plata",
    weights: [],
    sessions: [],
  },
  {
    id: "demo-miembro",
    name: "Mateo Miembro",
    email: "miembro@demo.local",
    role: "competitor",
    sex: "male",
    mainCategory: "bronce",
    weights: [],
    sessions: [],
  },
  {
    id: "demo-miembro2",
    name: "Marta Miembro",
    email: "miembro2@demo.local",
    role: "competitor",
    sex: "female",
    mainCategory: "oro",
    weights: [],
    sessions: [],
  },
  {
    id: "demo-invitado",
    name: "Ivo Invitado",
    email: "invitado@demo.local",
    role: "competitor",
    sex: "male",
    mainCategory: "bronce",
    weights: [],
    sessions: [],
  },
  {
    // Attended team sessions and then left the team: still in the record, flagged as a former member.
    id: "demo-exmiembro",
    name: "Ernesto Exmiembro",
    email: "exmiembro@demo.local",
    role: "competitor",
    sex: "male",
    mainCategory: "bronce",
    weights: [],
    sessions: [],
  },
];

/** One attendee of a team session: the demo user, a total (or explicit reps for an incomplete one) and the type. */
export interface DemoAttendance {
  userId: string;
  categoryId: CategoryId;
  type: SessionType;
  /** Total reps, split over the stations like the base seed. */
  total?: number;
  /** Explicit reps per station; `null` leaves it empty, which makes the session incomplete. */
  reps?: (number | null)[];
}

export interface DemoTeamSession {
  /** Stable key, part of the team session and session ids. */
  key: string;
  date: string;
  name: string | null;
  attendance: DemoAttendance[];
}

export interface DemoTeam {
  id: string;
  name: string;
  /** Every current member with their role. */
  members: { userId: string; role: TeamRole }[];
  /** Pending invitations: who is invited and by whom. */
  invitations: { userId: string; invitedBy: string }[];
  sessions: DemoTeamSession[];
}

/** Each member joined a day after the previous one, so the members list order is stable. */
export const DEMO_TEAM_EPOCH_MS = Date.UTC(2026, 9, 1);

export const DEMO_TEAMS: DemoTeam[] = [
  {
    id: "demo-team-1",
    name: "Equipo Demo",
    members: [
      { userId: "demo-atleta", role: "leader" },
      { userId: "demo-sublider", role: "subleader" },
      { userId: "demo-atleta2", role: "member" },
      { userId: "demo-miembro", role: "member" },
      { userId: "demo-miembro2", role: "member" },
    ],
    invitations: [{ userId: "demo-invitado", invitedBy: "demo-sublider" }],
    sessions: [
      {
        key: "circuito",
        date: "2026-11-14",
        name: "Circuito de noviembre",
        attendance: [
          { userId: "demo-atleta", categoryId: "plata", type: "training", total: 171 },
          // Ties Atleta Demo on 171 reps: they share the first place.
          { userId: "demo-sublider", categoryId: "plata", type: "competition", total: 171 },
          { userId: "demo-atleta2", categoryId: "bronce", type: "training", total: 133 },
          { userId: "demo-miembro", categoryId: "bronce", type: "training", total: 120 },
          { userId: "demo-miembro2", categoryId: "oro", type: "training", total: 150 },
          // No longer in the team, but their attendance stays in the record.
          { userId: "demo-exmiembro", categoryId: "bronce", type: "training", total: 110 },
        ],
      },
      {
        key: "sabado",
        date: "2026-12-05",
        name: null,
        attendance: [
          { userId: "demo-atleta", categoryId: "plata", type: "training", total: 179 },
          { userId: "demo-sublider", categoryId: "plata", type: "competition", total: 160 },
          { userId: "demo-miembro", categoryId: "bronce", type: "training", total: 128 },
          // Left stations empty: listed under "incomplete", never ranked.
          { userId: "demo-atleta2", categoryId: "bronce", type: "training", reps: [18, 24, 26, null, null, null] },
        ],
      },
      {
        key: "competencia",
        date: "2026-12-10",
        name: "Competencia interna",
        attendance: [
          { userId: "demo-atleta", categoryId: "plata", type: "competition", total: 186 },
          { userId: "demo-miembro2", categoryId: "oro", type: "competition", total: 160 },
          // Another tie, between a man and a woman of the same category.
          { userId: "demo-atleta2", categoryId: "bronce", type: "competition", total: 139 },
          { userId: "demo-miembro", categoryId: "bronce", type: "competition", total: 139 },
        ],
      },
    ],
  },
  {
    // The same two accounts in other roles: Atleta Dos leads here and Atleta Demo is a plain member.
    id: "demo-team-2",
    name: "Equipo de Atleta Dos",
    members: [
      { userId: "demo-atleta2", role: "leader" },
      { userId: "demo-atleta", role: "member" },
    ],
    invitations: [],
    sessions: [
      {
        key: "martes",
        date: "2026-12-08",
        name: "Entreno del martes",
        attendance: [
          { userId: "demo-atleta2", categoryId: "bronce", type: "training", total: 125 },
          { userId: "demo-atleta", categoryId: "plata", type: "training", total: 175 },
        ],
      },
    ],
  },
];
