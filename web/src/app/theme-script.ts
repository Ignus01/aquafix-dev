// Runs in <head> before first paint so a pinned theme (theme.tsx) never
// flashes. Shared by the root layout; keep the key in step with theme.tsx.
export const THEME_KEY = "aquafix-theme";
export const themeScript = `try{var t=localStorage.getItem("${THEME_KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;
