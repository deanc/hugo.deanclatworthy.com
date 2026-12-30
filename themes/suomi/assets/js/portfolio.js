const tools = document.querySelector(".project-tools");
const projects = [...document.querySelectorAll("details.project")];
const filters = tools.querySelectorAll("[data-filter]");
const expand = tools.querySelector("[data-expand]");
const earlier = document.querySelector(".other-projects");

function visibleProjects() {
  return projects.filter(project => !project.hidden);
}

function syncExpand() {
  const allOpen = visibleProjects().every(project => project.open);
  expand.textContent = allOpen ? "Collapse all" : "Expand all";
  expand.classList.toggle("collapse", allOpen);
}

function filterProjects(filter) {
  for (const button of filters) {
    button.setAttribute("aria-pressed", button.dataset.filter === filter);
  }
  for (const project of projects) {
    project.hidden = filter === "awards" ? !project.hasAttribute("data-awards")
      : filter !== "all" && project.dataset.category !== filter;
    if (project.hidden) project.open = false;
  }
  earlier.hidden = filter !== "all";
  tools.querySelector("[role=status]").textContent = visibleProjects().length + " projects";
  syncExpand();
}

for (const button of filters) {
  button.addEventListener("click", () => filterProjects(button.dataset.filter));
}
expand.addEventListener("click", () => {
  const visible = visibleProjects();
  const open = visible.some(project => !project.open);
  for (const project of visible) project.open = open;
});

// Do not leave a link to a closed project in the address bar.
for (const project of projects) {
  project.addEventListener("toggle", () => {
    if (!project.open && location.hash === "#" + project.id) {
      history.replaceState(history.state, "", location.pathname + location.search);
    }
    syncExpand();
  });
}

function revealProject() {
  const target = document.getElementById(location.hash.slice(1));
  const project = target?.closest(".project, .other-projects");
  if (!project) return;
  if (project.hidden) filterProjects("all");
  project.open = true;
  target.scrollIntoView({ behavior: "instant" });
}

filterProjects("all");
tools.hidden = false;
window.addEventListener("hashchange", revealProject);
revealProject();
