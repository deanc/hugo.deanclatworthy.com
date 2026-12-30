const index = document.querySelector(".skills-index");
const toggleIndex = index.querySelector("button");
const label = toggleIndex.querySelector("[data-current-skill]");
const list = index.querySelector("ul");
const links = [...index.querySelectorAll("a")];
const sections = links.map(link => document.getElementById(link.hash.slice(1)));
const compact = matchMedia("(max-width: 820px)");

function closeIndex() {
  toggleIndex.setAttribute("aria-expanded", "false");
}

function updateLayout() {
  closeIndex();
  toggleIndex.hidden = !compact.matches;
}

toggleIndex.addEventListener("click", () => {
  const opening = toggleIndex.getAttribute("aria-expanded") !== "true";
  toggleIndex.setAttribute("aria-expanded", opening);
  if (opening) {
    list.scrollTop = 0;
    if (list.getBoundingClientRect().bottom > innerHeight) {
      index.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }
});

index.addEventListener("click", event => {
  if (event.target.closest("a")) closeIndex();
});
index.addEventListener("keydown", event => {
  if (event.key === "Escape" && toggleIndex.getAttribute("aria-expanded") === "true") {
    closeIndex();
    toggleIndex.focus();
  }
});
function closeOutside(event) {
  if (!index.contains(event.target)) closeIndex();
}
document.addEventListener("click", closeOutside);
document.addEventListener("focusin", closeOutside);

let current;
function highlightSection() {
  const atEnd = window.scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
  const position = atEnd ? sections.length - 1
    : sections.findLastIndex(section => section.getBoundingClientRect().top <= 110);
  if (position === current) return;
  current = position;
  for (const link of links) link.removeAttribute("aria-current");
  links[Math.max(0, current)].setAttribute("aria-current", "location");
  label.textContent = current < 0 ? "On this page" : links[current].textContent.trim();
}

updateLayout();
highlightSection();
compact.addEventListener("change", updateLayout);
window.addEventListener("resize", highlightSection);
window.addEventListener("scroll", highlightSection, { passive: true });
