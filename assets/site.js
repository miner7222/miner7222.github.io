const LABELS = {
  ko: {
    copy: "복사",
    copied: "복사됨",
    failed: "실패",
    copyLink: "이 섹션 링크 복사",
    linkCopied: "링크 복사됨",
    lastUpdated: "마지막 수정",
    copiedCommand: "명령어를 클립보드에 복사함",
    copiedLink: "섹션 링크를 클립보드에 복사함",
    copyFailed: "클립보드에 복사하지 못함",
    switchToDarkTheme: "어두운 테마로 전환",
    switchToLightTheme: "밝은 테마로 전환",
  },
  en: {
    copy: "Copy",
    copied: "Copied",
    failed: "Failed",
    copyLink: "Copy link to this section",
    linkCopied: "Link copied",
    lastUpdated: "Last updated",
    copiedCommand: "Command copied to clipboard",
    copiedLink: "Section link copied to clipboard",
    copyFailed: "Could not copy to clipboard",
    switchToDarkTheme: "Switch to dark theme",
    switchToLightTheme: "Switch to light theme",
  },
};

const labels = LABELS[document.documentElement.lang] ?? LABELS.en;

/* Document last-modified time ----------------------------------------- */

// The build writes each article's source update time into the document. Formatting
// without an explicit locale or time zone uses the reader's own settings.
const documentTitle = document.querySelector(".doc-article > h1, .hero-copy > h1");
const updatedSource = document.querySelector('meta[name="document-updated"]')?.content;
const modifiedAt = updatedSource ? new Date(updatedSource) : null;

if (documentTitle && modifiedAt && !Number.isNaN(modifiedAt.getTime())) {
  const heading = document.createElement("div");
  heading.className = "document-heading";

  const updated = document.createElement("p");
  updated.className = "document-updated";

  const label = document.createElement("span");
  label.textContent = labels.lastUpdated;

  const time = document.createElement("time");
  time.dateTime = modifiedAt.toISOString();
  time.title = modifiedAt.toISOString();
  time.textContent = new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(modifiedAt);

  updated.append(label, " ", time);
  documentTitle.before(heading);
  heading.append(documentTitle, updated);
}

/* Copy buttons ---------------------------------------------------------- */

const liveRegion = document.createElement("p");
liveRegion.className = "sr-only";
liveRegion.setAttribute("role", "status");
liveRegion.setAttribute("aria-live", "polite");
document.body.append(liveRegion);

function announce(message) {
  liveRegion.textContent = "";
  window.setTimeout(() => {
    liveRegion.textContent = message;
  }, 0);
}

async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Rejected when the document is not focused, or the permission is denied.
      // Fall through to the legacy path rather than reporting failure outright.
    }
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.left = "-9999px";
  textarea.style.top = "0";
  document.body.appendChild(textarea);
  textarea.select();

  const copied = document.execCommand("copy");
  textarea.remove();

  if (!copied) {
    throw new Error("copy failed");
  }
}

document.querySelectorAll(".copy-button").forEach((button) => {
  button.addEventListener("click", async () => {
    const card = button.closest(".command-card");
    const code = card?.querySelector("code")?.innerText ?? "";
    if (!code.trim()) return;

    try {
      await copyText(code);
      button.textContent = labels.copied;
      button.disabled = true;
      announce(labels.copiedCommand);
      window.setTimeout(() => {
        button.textContent = labels.copy;
        button.disabled = false;
      }, 1400);
    } catch {
      button.textContent = labels.failed;
      announce(labels.copyFailed);
      window.setTimeout(() => {
        button.textContent = labels.copy;
      }, 1400);
    }
  });
});

/* Theme ----------------------------------------------------------------- */

// The stored value is applied by the inline script in <head>; this only flips it.
const themeButtons = document.querySelectorAll(".theme-toggle");

function resolvedTheme() {
  if (document.documentElement.dataset.theme) return document.documentElement.dataset.theme;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function updateThemeControls(theme) {
  const dark = theme === "dark";
  const label = dark ? labels.switchToLightTheme : labels.switchToDarkTheme;
  themeButtons.forEach((button) => {
    button.setAttribute("aria-pressed", String(dark));
    button.setAttribute("aria-label", label);
    button.title = label;
  });
}

updateThemeControls(resolvedTheme());

themeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const current = resolvedTheme();
    const next = current === "dark" ? "light" : "dark";

    document.documentElement.dataset.theme = next;
    updateThemeControls(next);
    try {
      localStorage.setItem("theme", next);
    } catch {
      /* private mode — the choice just won't persist */
    }
  });
});

/* Section link buttons -------------------------------------------------- */

const LINK_ICON =
  '<svg viewBox="0 0 16 16" aria-hidden="true" fill="currentColor"><path d="M7.775 3.275a.75.75 0 0 0 1.06 1.06l1.25-1.25a2 2 0 1 1 2.83 2.83l-2.5 2.5a2 2 0 0 1-2.83 0 .75.75 0 0 0-1.06 1.06 3.5 3.5 0 0 0 4.95 0l2.5-2.5a3.5 3.5 0 0 0-4.95-4.95l-1.25 1.25Zm-4.69 9.64a2 2 0 0 1 0-2.83l2.5-2.5a2 2 0 0 1 2.83 0 .75.75 0 0 0 1.06-1.06 3.5 3.5 0 0 0-4.95 0l-2.5 2.5a3.5 3.5 0 0 0 4.95 4.95l1.25-1.25a.75.75 0 0 0-1.06-1.06l-1.25 1.25a2 2 0 0 1-2.83 0Z"/></svg>';

const CHECK_ICON =
  '<svg viewBox="0 0 16 16" aria-hidden="true" fill="currentColor"><path d="M13.78 4.22a.75.75 0 0 1 0 1.06l-7.25 7.25a.75.75 0 0 1-1.06 0L2.22 9.28a.75.75 0 0 1 1.06-1.06L6 10.94l6.72-6.72a.75.75 0 0 1 1.06 0Z"/></svg>';

// Prefer the canonical URL so a copied link is the public one regardless of how
// this page was reached (localhost, a directory URL, an existing fragment).
const pageUrl =
  document.querySelector('link[rel="canonical"]')?.href ??
  window.location.href.split("#")[0];

document.querySelectorAll(".article .section h2").forEach((heading) => {
  // Docs pages put the id on the heading; standalone posts put it on the section.
  const id = heading.id || heading.closest(".section")?.id;
  if (!id) return;

  const button = document.createElement("button");
  button.type = "button";
  button.className = "heading-copy";
  button.innerHTML = LINK_ICON;
  button.title = labels.copyLink;
  button.setAttribute("aria-label", labels.copyLink);

  let reset;
  button.addEventListener("click", async () => {
    window.clearTimeout(reset);
    try {
      await copyText(`${pageUrl}#${id}`);
      button.innerHTML = CHECK_ICON;
      button.classList.add("is-copied");
      button.title = labels.linkCopied;
      button.setAttribute("aria-label", labels.linkCopied);
      announce(labels.copiedLink);
    } catch {
      button.title = labels.failed;
      button.setAttribute("aria-label", labels.failed);
      announce(labels.copyFailed);
    }
    reset = window.setTimeout(() => {
      button.innerHTML = LINK_ICON;
      button.classList.remove("is-copied");
      button.title = labels.copyLink;
      button.setAttribute("aria-label", labels.copyLink);
    }, 1600);
  });

  heading.append(button);
});

/* Table of contents ----------------------------------------------------- */

// Long LTBox pages keep their section navigation at tablet and mobile widths.
const desktopDocToc = document.querySelector(".doc-toc");
const documentArticle = document.querySelector(".doc-article");

if (desktopDocToc && documentArticle) {
  const mobileToc = document.createElement("details");
  mobileToc.className = "mobile-toc";
  mobileToc.setAttribute("aria-label", desktopDocToc.getAttribute("aria-label") ?? "On this page");

  const summary = document.createElement("summary");
  summary.textContent = desktopDocToc.querySelector("p")?.textContent.trim() ?? "On this page";

  const links = document.createElement("nav");
  links.setAttribute("aria-label", summary.textContent);
  desktopDocToc.querySelectorAll("a[href^='#']").forEach((link) => {
    links.append(link.cloneNode(true));
  });

  links.addEventListener("click", (event) => {
    if (event.target.closest("a")) mobileToc.open = false;
  });

  mobileToc.append(summary, links);
  documentArticle.before(mobileToc);
}

// Covers the desktop, generated mobile, and standalone-post tables of contents.
const tocLinks = new Map();
document.querySelectorAll(".toc a[href^='#']").forEach((link) => {
  const id = decodeURIComponent(link.getAttribute("href").slice(1));
  const links = tocLinks.get(id) ?? [];
  links.push(link);
  tocLinks.set(id, links);
});

if (tocLinks.size > 0) {
  const headings = [...tocLinks.keys()]
    .map((id) => document.getElementById(id))
    .filter(Boolean);

  // The heading that most recently passed under the sticky header wins. At the
  // end of the page the last section may never reach that line, so claim it.
  const syncActive = () => {
    let active = headings[0]?.id ?? null;
    for (const heading of headings) {
      if (heading.getBoundingClientRect().top > 100) break;
      active = heading.id;
    }

    const bottom = window.scrollY + window.innerHeight;
    if (bottom >= document.documentElement.scrollHeight - 2) {
      active = headings[headings.length - 1]?.id ?? active;
    }

    tocLinks.forEach((links, id) => {
      links.forEach((link) => link.classList.toggle("is-active", id === active));
    });
  };

  let queued = false;
  const onScroll = () => {
    if (queued) return;
    queued = true;
    window.requestAnimationFrame(() => {
      queued = false;
      syncActive();
    });
  };

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });
  syncActive();
}
