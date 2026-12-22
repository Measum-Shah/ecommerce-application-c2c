import { Moon, Sun } from "lucide-react";

/** Runs before the first paint, so dark mode never flashes white. */
export const themeScript = `try{var t=localStorage.getItem("theme");if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.dataset.theme="dark"}catch(e){}`;

export function ThemeToggle({ className = "" }: { className?: string }) {
  const toggle = () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("theme", next);
    } catch {
      // The choice lasts for this visit only.
    }
  };
  return (
    <button type="button" onClick={toggle} aria-label="Switch between light and dark" className={`grid size-11 place-items-center rounded-[3px] hover:bg-black/10 dark:hover:bg-white/15 ${className}`}>
      <Moon className="size-5 dark:hidden" />
      <Sun className="hidden size-5 dark:block" />
    </button>
  );
}
