import { LOCALE_STORAGE_KEY } from "@/domain/locale";

/**
 * Inline script that sets `<html lang>` before first paint. It mirrors `resolveLocale` (the unit
 * test runs both against each other) and stays dependency-free because it runs before any bundle.
 * Tradeoff: the root layout is static, so the server HTML always carries Spanish copy. React
 * hydrates in Spanish and then switches to the resolved language, so an English user can see
 * Spanish text for a moment on a hard load. `lang` itself is already correct before paint.
 */
export const NO_FLASH_LANG_SCRIPT = `(function(){var l="es";try{var s=null;try{s=localStorage.getItem(${JSON.stringify(LOCALE_STORAGE_KEY)})}catch(e){}if(s==="es"||s==="en"){l=s}else{var n=navigator.languages&&navigator.languages.length?navigator.languages:navigator.language?[navigator.language]:[];if(n.length){l="en";for(var i=0;i<n.length;i++){var p=String(n[i]).toLowerCase().split("-")[0];if(p==="es"){l="es";break}if(p==="en"){l="en";break}}}}}catch(e){}document.documentElement.setAttribute("lang",l)})()`;
