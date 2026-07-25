const LABELS = {
  ko: { copy: "복사", copied: "복사됨", failed: "실패" },
  en: { copy: "Copy", copied: "Copied", failed: "Failed" },
};

const labels = LABELS[document.documentElement.lang] ?? LABELS.en;

const copyButtons = document.querySelectorAll(".copy-button");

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

copyButtons.forEach((button) => {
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

// Each option carries the counterpart page for that language.
document.querySelectorAll(".lang-select").forEach((select) => {
  select.addEventListener("change", () => {
    const target = select.value;
    if (target) {
      window.location.href = target;
    }
  });
});
