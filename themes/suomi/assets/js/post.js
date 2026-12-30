(() => {
  const prose = document.querySelector(".article-prose");
  // Some older posts start their sections at h3. Keep the visual hierarchy
  // and expose the missing level to readers navigating by heading.
  if (!prose.querySelector("h2") && prose.querySelector("h3")) {
    for (const heading of prose.querySelectorAll("h3, h4")) {
      heading.setAttribute("aria-level", heading.matches("h3") ? "2" : "3");
    }
  }
  for (const frame of prose.querySelectorAll(".embed-responsive iframe:not([title])")) {
    frame.title = document.querySelector(".article-heading h1").textContent;
  }

  // Older, unhighlighted examples lack Hugo's keyboard scroll support.
  const examples = prose.querySelectorAll("pre:not([tabindex])");
  if (examples.length) {
    const observer = new ResizeObserver(entries => {
      for (const { target } of entries) {
        target.tabIndex = target.scrollWidth > target.clientWidth ? 0 : -1;
      }
    });
    examples.forEach(example => observer.observe(example));
  }

  const contents = document.querySelector(".article-contents");
  if (contents) {
    const wide = matchMedia("(min-width: 981px)");
    const links = [...contents.querySelectorAll("a")];
    const headings = links.map(link => document.getElementById(decodeURIComponent(link.hash.slice(1))));
    let current;

    function updateSection() {
      const index = headings.findLastIndex(heading => heading && heading.getBoundingClientRect().top <= 90);
      if (index === current) return;
      links[current]?.removeAttribute("aria-current");
      links[index]?.setAttribute("aria-current", "location");
      current = index;
    }

    function updateLayout() {
      contents.open = wide.matches;
      updateSection();
    }

    updateLayout();
    wide.addEventListener("change", updateLayout);
    window.addEventListener("scroll", updateSection, { passive: true });
    window.addEventListener("resize", updateSection);
  }
})();
