const LABELS = {
  ko: { copy: "복사", copied: "복사됨", failed: "실패", anchor: "이 섹션 링크" },
  en: { copy: "Copy", copied: "Copied", failed: "Failed", anchor: "Link to this section" },
};

const labels = LABELS[document.documentElement.lang] ?? LABELS.en;

/* Copy buttons ---------------------------------------------------------- */

async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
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
      window.setTimeout(() => {
        button.textContent = labels.copy;
        button.disabled = false;
      }, 1400);
    } catch {
      button.textContent = labels.failed;
      window.setTimeout(() => {
        button.textContent = labels.copy;
      }, 1400);
    }
  });
});

/* Theme ----------------------------------------------------------------- */

// The stored value is applied by the inline script in <head>; this only flips it.
document.querySelectorAll(".theme-toggle").forEach((button) => {
  button.addEventListener("click", () => {
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const current = document.documentElement.dataset.theme ?? (prefersDark ? "dark" : "light");
    const next = current === "dark" ? "light" : "dark";

    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("theme", next);
    } catch {
      /* private mode — the choice just won't persist */
    }
  });
});

/* Section anchors ------------------------------------------------------- */

document.querySelectorAll(".doc-article .section h2[id]").forEach((heading) => {
  const anchor = document.createElement("a");
  anchor.className = "heading-anchor";
  anchor.href = `#${heading.id}`;
  anchor.textContent = "#";
  anchor.setAttribute("aria-label", labels.anchor);
  heading.prepend(anchor);
});

/* Table of contents ----------------------------------------------------- */

// Covers both the docs sidebar TOC and the in-article TOC on standalone posts.
const tocLinks = new Map();
document.querySelectorAll(".toc a[href^='#']").forEach((link) => {
  tocLinks.set(decodeURIComponent(link.getAttribute("href").slice(1)), link);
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

    tocLinks.forEach((link, id) => {
      link.classList.toggle("is-active", id === active);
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
