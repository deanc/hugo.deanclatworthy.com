const viewer = document.querySelector(".product-viewer");
if (viewer) {
  const image = viewer.querySelector("img");
  const viewport = image.parentElement;
  const zoom = viewer.querySelector("[data-zoom]");

  function setZoom(enlarged, x = 0.5, y = 0.5) {
    viewer.classList.toggle("is-zoomed", enlarged);
    zoom.title = enlarged ? "Fit to screen" : "Zoom in";
    zoom.setAttribute("aria-label", zoom.title);
    if (enlarged) {
      // Centre the part of the screenshot the visitor selected.
      viewport.scrollLeft = x * image.width - viewport.clientWidth / 2;
      viewport.scrollTop = y * image.height - viewport.clientHeight / 2;
    }
  }

  zoom.addEventListener("click", () => setZoom(!viewer.classList.contains("is-zoomed")));
  image.addEventListener("click", event => {
    setZoom(!viewer.classList.contains("is-zoomed"), event.offsetX / image.width, event.offsetY / image.height);
  });
  viewer.addEventListener("close", () => setZoom(false));
}

// Offer first-launch help without interrupting the direct download.
const installHelp = document.querySelector("[data-install-help]");
if (installHelp) {
  document.querySelector(".product-actions a.primary-action")?.addEventListener("click", () => {
    installHelp.hidden = false;
  }, { once: true });
}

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
