import Link from "next/link";

/** Full-width button at the bottom on phones; a compact button in the header on desktop. */
export function RegisterButton({ placement }: { placement: "header" | "bottom" }) {
  const layout =
    placement === "header"
      ? "hidden h-12 rounded-xl px-5 text-[15px] lg:order-4 lg:flex"
      : "h-14 rounded-2xl text-[16px] lg:hidden";
  return (
    <Link
      href="/registrar"
      className={`pressable hover-accent flex items-center justify-center bg-accent font-bold text-bg no-underline ${layout}`}
    >
      + Registrar sesión
    </Link>
  );
}
