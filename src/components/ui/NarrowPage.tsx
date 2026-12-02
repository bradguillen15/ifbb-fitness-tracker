/** Phones: a transparent pass-through. Desktop: a centered ~480px column (Perfil, Ingresar, Registro). */
export function NarrowPage({ children }: { children: React.ReactNode }) {
  return (
    <div className="contents lg:mx-auto lg:flex lg:w-full lg:max-w-[480px] lg:flex-col lg:gap-6">
      {children}
    </div>
  );
}

/** Desktop-only card chrome for the forms inside a NarrowPage. */
export const FORM_CARD_CLASS =
  "lg:rounded-2xl lg:border lg:border-border lg:bg-surface lg:p-8";
