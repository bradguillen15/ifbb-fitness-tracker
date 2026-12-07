/**
 * Spanish copy (the default language). Strings widen to `string`, so this object defines the
 * shape every other language must satisfy: `en` is typed against it and a missing key fails
 * typecheck. Parameterised copy is a function so each language controls word order and plurals.
 */
export const es = {
  nav: {
    mainMenu: "Menú principal",
    home: "Inicio",
    register: "Registrar sesión",
    history: "Historial",
    bodyWeight: "Peso corporal",
    profile: "Perfil",
    admin: "Administración",
    appName: "Fitness Challenge",
    signOut: "Cerrar sesión",
    signedOut: "Sesión cerrada",
    createAccount: "Crear cuenta",
    signIn: "Ingresar",
  },
  theme: {
    label: "Tema",
    system: "Sistema",
    light: "Claro",
    dark: "Oscuro",
  },
  language: {
    label: "Idioma",
    es: "Español",
    en: "English",
  },
};
