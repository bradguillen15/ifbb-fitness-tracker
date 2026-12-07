import { THEME_STORAGE_KEY } from "@/domain/theme";

/**
 * Inline script that sets `data-theme` on <html> before first paint. It mirrors
 * `parseThemePreference` + `resolveTheme` (the unit test runs both against each other).
 * Kept dependency-free because it runs before any bundle loads.
 */
export const NO_FLASH_SCRIPT = `(function(){var t="dark";try{var p=null;try{p=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})}catch(e){}if(p==="light"||p==="dark"){t=p}else{t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}}catch(e){}document.documentElement.setAttribute("data-theme",t)})()`;
