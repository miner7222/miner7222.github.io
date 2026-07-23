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
      const original = button.textContent;
      button.textContent = "복사됨";
      button.disabled = true;
      window.setTimeout(() => {
        button.textContent = original;
        button.disabled = false;
      }, 1400);
    } catch {
      button.textContent = "실패";
      window.setTimeout(() => {
        button.textContent = "복사";
      }, 1400);
    }
  });
});
