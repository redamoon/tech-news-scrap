const root = document.documentElement;
const THEME_KEY = "tech-news-scrap-theme";

function systemTheme() {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function currentTheme() {
  const stored = localStorage.getItem(THEME_KEY);
  return stored === "light" || stored === "dark" ? stored : "system";
}

function appliedTheme() {
  const theme = currentTheme();
  return theme === "system" ? systemTheme() : theme;
}

function renderThemeToggle() {
  const label = document.querySelector("[data-theme-label]");
  const button = document.querySelector("[data-theme-toggle]");
  const theme = appliedTheme();
  const names = { light: "ライト", dark: "ダーク" };
  if (label) label.textContent = names[theme];
  if (button) {
    const next = theme === "light" ? "ダーク" : "ライト";
    button.setAttribute("aria-label", `テーマを切り替える（現在: ${names[theme]}、次: ${next}）`);
  }
}

function applyTheme() {
  root.dataset.theme = appliedTheme();
  root.dataset.themeMode = currentTheme();
  renderThemeToggle();
}

function cycleTheme() {
  const next = appliedTheme() === "light" ? "dark" : "light";
  localStorage.setItem(THEME_KEY, next);
  applyTheme();
}

applyTheme();
document.querySelector("[data-theme-toggle]")?.addEventListener("click", cycleTheme);
window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyTheme);

function normalize(value) {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

function setupSearch() {
  const input = document.querySelector("[data-search-input]");
  const cards = [...document.querySelectorAll(".day-card")];
  const empty = document.querySelector("[data-empty-filter]");
  const count = document.querySelector("[data-result-count]");
  if (!input || !cards.length) return;

  const tagButtons = [...document.querySelectorAll("[data-tag-filters] [data-tag]")];
  const monthButtons = [...document.querySelectorAll("[data-month-filters] [data-month]")];
  const state = new URLSearchParams(location.search);

  function activeButton(buttons, value) {
    for (const button of buttons) {
      const isActive = button.dataset.tag === value || button.dataset.month === value;
      button.classList.toggle("is-active", isActive);
      button.setAttribute("aria-pressed", String(isActive));
    }
  }

  function filter() {
    const query = normalize(input.value);
    const tag = state.get("tag") ?? "";
    const month = state.get("month") ?? "";
    let visible = 0;

    for (const card of cards) {
      const haystack = card.dataset.search ?? "";
      const tags = (card.dataset.tags ?? "").split("|").filter(Boolean);
      const matchesQuery = !query || normalize(haystack).includes(query);
      const matchesTag = !tag || tags.includes(tag);
      const matchesMonth = !month || card.dataset.month === month;
      const show = matchesQuery && matchesTag && matchesMonth;
      card.classList.toggle("is-hidden", !show);
      if (show) visible += 1;
    }

    if (count) count.textContent = `${visible} 日分`;
    empty?.classList.toggle("is-hidden", visible !== 0);
  }

  function writeUrl() {
    const next = new URL(location.href);
    next.search = "";
    if (input.value.trim()) next.searchParams.set("q", input.value.trim());
    if (state.get("tag")) next.searchParams.set("tag", state.get("tag"));
    if (state.get("month")) next.searchParams.set("month", state.get("month"));
    history.replaceState({}, "", next);
  }

  input.value = state.get("q") ?? "";
  activeButton(tagButtons, state.get("tag") ?? "");
  activeButton(monthButtons, state.get("month") ?? "");
  filter();

  input.addEventListener("input", () => {
    writeUrl();
    filter();
  });

  for (const button of tagButtons) {
    button.addEventListener("click", () => {
      state.set("tag", button.dataset.tag ?? "");
      activeButton(tagButtons, button.dataset.tag ?? "");
      writeUrl();
      filter();
    });
  }

  for (const button of monthButtons) {
    button.addEventListener("click", () => {
      state.set("month", button.dataset.month ?? "");
      activeButton(monthButtons, button.dataset.month ?? "");
      writeUrl();
      filter();
    });
  }

  document.addEventListener("keydown", (event) => {
    if (event.key === "/" && document.activeElement !== input && !event.metaKey && !event.ctrlKey) {
      event.preventDefault();
      input.focus();
    }
  });
}

setupSearch();
setupTabs();

function setupTabs() {
  const roots = document.querySelectorAll("[data-source-tabs]");
  for (const root of roots) enhanceTabs(root);
}

function enhanceTabs(root) {
  const tabs = [...root.querySelectorAll('[role="tab"]')].filter(
    (tab) => tab.getAttribute("aria-disabled") !== "true" && !tab.disabled,
  );
  const panels = [...root.querySelectorAll('[role="tabpanel"]')];
  if (!tabs.length || !panels.length) return;

  root.classList.add("is-enhanced");

  function panelId(tab) {
    return tab.getAttribute("aria-controls") || (tab.getAttribute("href") ?? "").replace(/^#/, "");
  }

  function activate(id, { updateHash = true, focusTab = false } = {}) {
    const exists = panels.some((panel) => panel.id === id);
    const nextId = exists ? id : (panels[0]?.id ?? "articles");

    for (const tab of tabs) {
      const selected = panelId(tab) === nextId;
      tab.classList.toggle("is-active", selected);
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      if (selected && focusTab) tab.focus();
    }

    for (const panel of panels) {
      const selected = panel.id === nextId;
      panel.classList.toggle("is-active", selected);
      panel.hidden = !selected;
    }

    if (updateHash) {
      const next = new URL(location.href);
      next.hash = nextId;
      history.replaceState({}, "", next);
    }
  }

  function idFromLocation() {
    const hash = decodeURIComponent(location.hash.replace(/^#/, ""));
    if (hash === "articles" || hash === "x") return hash;
    if (hash.startsWith("topic-")) {
      const target = document.getElementById(hash);
      const panel = target?.closest("[role='tabpanel']");
      if (panel?.id) return panel.id;
    }
    return panels[0]?.id ?? "articles";
  }

  for (const tab of tabs) {
    tab.addEventListener("click", (event) => {
      event.preventDefault();
      activate(panelId(tab), { focusTab: true });
    });
    tab.addEventListener("keydown", (event) => {
      const index = tabs.indexOf(tab);
      let nextIndex = -1;
      if (event.key === "ArrowRight" || event.key === "ArrowDown") nextIndex = (index + 1) % tabs.length;
      else if (event.key === "ArrowLeft" || event.key === "ArrowUp") nextIndex = (index - 1 + tabs.length) % tabs.length;
      else if (event.key === "Home") nextIndex = 0;
      else if (event.key === "End") nextIndex = tabs.length - 1;
      if (nextIndex < 0) return;
      event.preventDefault();
      activate(panelId(tabs[nextIndex]), { focusTab: true });
    });
  }

  window.addEventListener("hashchange", () => {
    activate(idFromLocation(), { updateHash: false });
    scrollHashTarget();
  });

  activate(idFromLocation(), { updateHash: false });
  scrollHashTarget();
}

function scrollHashTarget() {
  const hash = decodeURIComponent(location.hash.replace(/^#/, ""));
  if (!hash.startsWith("topic-")) return;
  requestAnimationFrame(() => {
    document.getElementById(hash)?.scrollIntoView({ block: "start" });
  });
}
