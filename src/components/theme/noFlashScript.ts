import { THEME_STORAGE_KEY } from "@/domain/theme";

/**
 * Inline script that sets `data-theme` on <html> before first paint. It mirrors
 * `parseThemePreference` (the unit test runs both against each other): "light" is the only
 * value that changes the default, so "system" and anything else resolve to dark.
 * Kept dependency-free because it runs before any bundle loads.
 */
export const NO_FLASH_SCRIPT = `(function(){var t="dark";try{if(localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})==="light"){t="light"}}catch(e){}document.documentElement.setAttribute("data-theme",t)})()`;
