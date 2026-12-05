(() => {
  const root = document.documentElement;
  const media = matchMedia("(prefers-color-scheme: dark)");
  let chosen = null;
  try {
    chosen = localStorage.getItem("theme");
  } catch {}

  function apply() {
    const theme = chosen === "light" || chosen === "dark" ? chosen : media.matches ? "dark" : "light";
    root.dataset.theme = theme;
    const button = document.getElementById("themeToggle");
    if (button) {
      const label = theme === "dark" ? "Switch to the light theme" : "Switch to the dark theme";
      button.setAttribute("aria-label", label);
      button.title = label;
    }
  }

  apply();
  media.addEventListener("change", apply);
  document.addEventListener("DOMContentLoaded", () => {
    apply();
    document.getElementById("themeToggle")?.addEventListener("click", () => {
      chosen = root.dataset.theme === "dark" ? "light" : "dark";
      try {
        localStorage.setItem("theme", chosen);
      } catch {}
      apply();
    });
  });
})();
