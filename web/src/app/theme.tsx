"use client";

import { useEffect, useState } from "react";
import { THEME_KEY as KEY } from "./theme-script";

// Light / dark / follow the OS. The choice is a per-browser convenience kept
// in localStorage; tokens.css does the rest through data-theme on <html>.
export type ThemeChoice = "system" | "light" | "dark";

function apply(choice: ThemeChoice) {
  const root = document.documentElement;
  if (choice === "system") delete root.dataset.theme;
  else root.dataset.theme = choice;
  try {
    if (choice === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, choice);
  } catch {}
}

const OPTIONS: { value: ThemeChoice; label: string }[] = [
  { value: "system", label: "Auto" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

// A three-way segmented switch. `tone="chrome"` sits on the navy sidebar.
export function ThemeSwitch({ tone = "chrome" }: { tone?: "chrome" | "surface" }) {
  const [choice, setChoice] = useState<ThemeChoice>("system");
  useEffect(() => {
    const t = document.documentElement.dataset.theme;
    // Reading the DOM once after mount: the server can't know the choice.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (t === "light" || t === "dark") setChoice(t);
  }, []);

  const chrome = tone === "chrome";
  return (
    <div
      role="radiogroup"
      aria-label="Colour theme"
      className={`flex rounded-control p-[3px] ${chrome ? "bg-chrome-ink/10" : "bg-neutral-bg"}`}
    >
      {OPTIONS.map((o) => {
        const on = o.value === choice;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => {
              setChoice(o.value);
              apply(o.value);
            }}
            className={`h-7 flex-1 rounded-[6px] px-2 text-xs font-semibold transition-colors ${
              chrome
                ? on
                  ? "bg-chrome-active text-chrome-ink"
                  : "text-chrome-faint hover:text-chrome-ink"
                : on
                  ? "bg-card text-ink shadow-raised"
                  : "text-muted hover:text-ink"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
