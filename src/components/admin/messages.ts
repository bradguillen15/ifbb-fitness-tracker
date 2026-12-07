import type { AdminErrorCode } from "@/server/admin/result";

/** Spanish copy for the failures an admin action can report. */
export const ADMIN_ERROR_MESSAGES: Record<AdminErrorCode, string> = {
  forbidden: "No tienes permisos de administrador.",
  invalid: "Revisa los datos: alguno no es válido.",
  not_found: "No se encontró el elemento. Recarga la página e intenta de nuevo.",
  last_admin: "Debe quedar al menos un administrador.",
  conflict: "El cambio no es válido para esta categoría. Recarga la página e intenta de nuevo.",
};
