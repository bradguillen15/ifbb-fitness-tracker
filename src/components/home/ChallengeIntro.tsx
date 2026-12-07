import { CATEGORY_COLORS } from "@/domain/catalog";
import type { CategoryId } from "@/domain/types";

const LEVELS: { id: CategoryId; name: string; text: string }[] = [
  { id: "oro", name: "Oro", text: "El nivel más exigente, con las mayores cargas." },
  { id: "plata", name: "Plata", text: "Nivel intermedio para atletas con base sólida." },
  { id: "bronce", name: "Bronce", text: "Nivel de entrada para comenzar a competir." },
];

/** Static explainer: what the challenge is and its three levels. */
export function ChallengeIntro() {
  return (
    <section
      aria-labelledby="que-es-heading"
      className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 lg:p-6"
    >
      <h2 id="que-es-heading" className="font-display m-0 text-[18px] font-bold">
        ¿Qué es el IFBB Fitness Challenge?
      </h2>
      <p className="m-0 text-[14px] text-muted">
        Es una competencia de fuerza y resistencia: un circuito de seis ejercicios en el que sumas
        la mayor cantidad de repeticiones posible. Hay tres niveles y esta app te ayuda a registrar
        tus sesiones y seguir tu progreso.
      </p>
      <ul className="m-0 flex list-none flex-col gap-2 p-0 lg:grid lg:grid-cols-3">
        {LEVELS.map((level) => (
          <li
            key={level.id}
            className="flex flex-col gap-1 rounded-[10px] bg-bg p-3 text-[13px]"
          >
            <span className="flex items-center gap-2 font-semibold">
              <span
                aria-hidden
                className="size-2.5 rounded-full"
                style={{ background: CATEGORY_COLORS[level.id] }}
              />
              {level.name}
            </span>
            <span className="text-muted">{level.text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
