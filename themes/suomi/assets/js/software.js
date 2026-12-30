document.querySelectorAll("[data-preview-dialog]").forEach((button) => {
  const dialog = document.getElementById(button.dataset.previewDialog);
  if (!dialog) return;
  button.addEventListener("click", () => dialog.showModal());
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
});

document.querySelectorAll(".rule-example").forEach((example) => {
  const conditions = [...example.querySelectorAll("input")];
  const result = example.querySelector(".rule-result");
  const ready = result.textContent;
  example.querySelector("[data-rule-hint]").textContent =
    "Change the conditions to try this example.";
  const showResult = () => {
    const missing = conditions.filter(input => !input.checked);
    if (!missing.length) result.textContent = ready;
    else if (missing.length === 1) result.textContent = `Waiting for ${missing[0].dataset.waiting}.`;
    else result.textContent = `Waiting for ${missing.length} conditions.`;
  };
  conditions.forEach(input => { input.hidden = false; });
  example.addEventListener("change", showResult);
  showResult();
});
