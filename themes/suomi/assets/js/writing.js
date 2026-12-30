(() => {
  const tools = document.querySelector(".writing-tools");
  const search = tools.querySelector("input");
  const year = tools.querySelector("select");
  const status = tools.querySelector("[role=status]");
  const empty = document.querySelector(".writing-empty");

  function normalize(value) {
    return value.toLowerCase().replaceAll("’", "'").trim();
  }

  const groups = [...document.querySelectorAll(".writing-year")].map(section => ({
    section,
    year: section.querySelector("h2").textContent,
    entries: [...section.querySelectorAll("li")].map(item => ({
      item,
      text: normalize(item.querySelector("strong").textContent + " " + item.dataset.search)
    }))
  }));

  function filterPosts() {
    const terms = normalize(search.value).split(/\s+/);
    let total = 0;
    for (const group of groups) {
      let matches = 0;
      if (!year.value || year.value === group.year) {
        for (const entry of group.entries) {
          entry.item.hidden = !terms.every(term => entry.text.includes(term));
          if (!entry.item.hidden) matches++;
        }
      }
      group.section.hidden = !matches;
      total += matches;
    }
    status.textContent = total + (total === 1 ? " post" : " posts");
    empty.hidden = total !== 0;
  }

  search.addEventListener("input", filterPosts);
  year.addEventListener("change", filterPosts);
  empty.querySelector("button").addEventListener("click", () => {
    search.value = "";
    year.value = "";
    filterPosts();
    search.focus();
  });
  window.addEventListener("pageshow", filterPosts);
  tools.hidden = false;
  filterPosts();
})();
