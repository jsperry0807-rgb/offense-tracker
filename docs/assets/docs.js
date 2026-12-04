/* ==========================================================================
   Offense Tracker documentation interactions
   - theme toggle
   - mobile navigation
   - auto table of contents
   - code copy buttons
   - client-side search (search-index.json)
   ========================================================================== */

(function () {
  "use strict";

  var root = document.documentElement;
  var body = document.body;
  var THEME_KEY = "ot-docs-theme";
  var REPO = "https://github.com/jsperry0807-rgb/offense-tracker";

  /* ----------------------------------------------------------------------
     Theme
     ---------------------------------------------------------------------- */

  function currentTheme() {
    return root.dataset.theme === "dark" ? "dark" : "light";
  }

  function updateThemeButton() {
    var dark = currentTheme() === "dark";
    document.querySelectorAll("[data-toggle-theme]").forEach(function (button) {
      button.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
      button.setAttribute("title", dark ? "Switch to light theme" : "Switch to dark theme");
      var glyph = button.querySelector("[data-theme-glyph]");
      if (glyph) glyph.textContent = dark ? "☀" : "☾";
    });
  }

  function toggleTheme() {
    var next = currentTheme() === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch (_) {
      /* storage may be unavailable in private modes */
    }
    updateThemeButton();
  }

  document.querySelectorAll("[data-toggle-theme]").forEach(function (button) {
    button.addEventListener("click", toggleTheme);
  });
  updateThemeButton();

  /* ----------------------------------------------------------------------
     Mobile navigation
     ---------------------------------------------------------------------- */

  function closeNav() {
    body.classList.remove("nav-open");
    var toggle = document.querySelector("[data-toggle-nav]");
    if (toggle) toggle.setAttribute("aria-expanded", "false");
  }

  document.querySelectorAll("[data-toggle-nav]").forEach(function (button) {
    button.addEventListener("click", function () {
      var open = body.classList.toggle("nav-open");
      button.setAttribute("aria-expanded", open ? "true" : "false");
    });
  });

  document.querySelectorAll("[data-close-nav]").forEach(function (element) {
    element.addEventListener("click", closeNav);
  });

  document.querySelectorAll(".nav a").forEach(function (link) {
    link.addEventListener("click", closeNav);
  });

  /* ----------------------------------------------------------------------
     Active navigation + edit link
     ---------------------------------------------------------------------- */

  var page = (location.pathname.split("/").pop() || "index.html").toLowerCase();
  if (page === "") page = "index.html";

  document.querySelectorAll(".nav a").forEach(function (link) {
    var href = (link.getAttribute("href") || "").split("#")[0].toLowerCase();
    if (href === page) {
      link.setAttribute("aria-current", "page");
    }
  });

  document.querySelectorAll("[data-edit-link]").forEach(function (link) {
    if (/\.html?$/i.test(page)) {
      link.href = REPO + "/edit/main/docs/" + encodeURIComponent(page);
    } else {
      link.href = REPO;
    }
  });

  /* ----------------------------------------------------------------------
     Table of contents + heading anchors
     ---------------------------------------------------------------------- */

  var tocRoot = document.querySelector("[data-toc]");
  var article = document.querySelector("article.content");

  function slugify(value) {
    return value
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-");
  }

  function buildToc() {
    if (!article) return [];

    var headings = Array.prototype.slice.call(article.querySelectorAll("h2, h3"));
    headings = headings.filter(function (heading) {
      return heading.textContent.trim().length > 0;
    });

    headings.forEach(function (heading) {
      if (!heading.id) heading.id = slugify(heading.textContent);
      if (heading.querySelector(".anchor")) return;
      var anchor = document.createElement("a");
      anchor.className = "anchor";
      anchor.href = "#" + heading.id;
      anchor.setAttribute("aria-label", "Link to this section");
      anchor.textContent = "#";
      heading.appendChild(anchor);
    });

    if (!tocRoot) return headings;

    var topList = document.createElement("ol");
    var topItems = new Map();
    var currentSub = null;

    headings.forEach(function (heading) {
      var link = document.createElement("a");
      link.href = "#" + heading.id;
      link.textContent = heading.textContent.replace(/#$/, "").trim();
      link.dataset.tocFor = heading.id;

      var item = document.createElement("li");
      item.appendChild(link);

      if (heading.tagName === "H2") {
        topList.appendChild(item);
        topItems.set(heading.id, item);
        currentSub = null;
      } else {
        var parent = null;
        var ids = Array.from(topItems.keys());
        if (ids.length) parent = topItems.get(ids[ids.length - 1]);
        if (!parent) {
          topList.appendChild(item);
        } else {
          if (!currentSub) {
            currentSub = document.createElement("ol");
            parent.appendChild(currentSub);
          }
          currentSub.appendChild(item);
        }
      }
    });

    var title = document.createElement("p");
    title.className = "toc-title";
    title.textContent = "On this page";
    tocRoot.appendChild(title);
    tocRoot.appendChild(topList);
    return headings;
  }

  var headings = buildToc();

  function setActiveToc(id) {
    document.querySelectorAll("[data-toc-for]").forEach(function (link) {
      link.classList.toggle("active", link.dataset.tocFor === id);
    });
  }

  if (headings.length && "IntersectionObserver" in window) {
    var visible = new Map();
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) visible.set(entry.target.id, entry.boundingClientRect.top);
          else visible.delete(entry.target.id);
        });
        if (!visible.size) return;
        var first = Array.from(visible.entries()).sort(function (a, b) {
          return a[1] - b[1];
        })[0];
        if (first) setActiveToc(first[0]);
      },
      { rootMargin: "-90px 0px -65% 0px", threshold: [0, 1] },
    );
    headings.forEach(function (heading) {
      observer.observe(heading);
    });
  }

  /* ----------------------------------------------------------------------
     Copy buttons for code blocks
     ---------------------------------------------------------------------- */

  function fallbackCopy(text) {
    var field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.opacity = "0";
    document.body.appendChild(field);
    field.select();
    var ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (_) {
      ok = false;
    }
    field.remove();
    if (!ok) throw new Error("copy failed");
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return Promise.resolve().then(function () {
      fallbackCopy(text);
    });
  }

  document.querySelectorAll("pre").forEach(function (block) {
    if (block.querySelector(".copy-code")) return;
    var button = document.createElement("button");
    button.type = "button";
    button.className = "copy-code";
    button.textContent = "Copy";
    var codeNode = block.querySelector("code");
    button.addEventListener("click", function () {
      copyText((codeNode ? codeNode.textContent : block.textContent) || "")
        .then(function () {
          button.textContent = "Copied";
          setTimeout(function () {
            button.textContent = "Copy";
          }, 1500);
        })
        .catch(function () {
          button.textContent = "Failed";
          setTimeout(function () {
            button.textContent = "Copy";
          }, 1500);
        });
    });
    block.appendChild(button);
  });

  /* ----------------------------------------------------------------------
     Search
     ---------------------------------------------------------------------- */

  var searchModal = null;
  var searchInput = null;
  var searchResults = null;
  var indexPromise = null;
  var searchEntries = null;
  var indexReady = false;
  var activeIndex = 0;
  var results = [];

  function loadIndex() {
    if (!indexPromise) {
      indexPromise = fetch(new URL("assets/search-index.json", document.baseURI), {
        cache: "no-cache",
      })
        .then(function (response) {
          if (!response.ok) throw new Error("search index unavailable");
          return response.json();
        })
        .then(function (entries) {
          searchEntries = Array.isArray(entries) ? entries : [];
          indexReady = true;
          return searchEntries;
        })
        .catch(function () {
          searchEntries = [];
          indexReady = true;
          return searchEntries;
        });
    }
    return indexPromise;
  }

  function createSearchModal() {
    if (searchModal) return;
    searchModal = document.createElement("div");
    searchModal.className = "search-modal";
    searchModal.hidden = true;
    searchModal.innerHTML =
      '<div class="search-panel" role="dialog" aria-modal="true" aria-label="Search documentation">' +
      '<div class="search-head">' +
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg>' +
      '<input type="search" placeholder="Search the documentation…" aria-label="Search the documentation" autocomplete="off" spellcheck="false">' +
      '<button type="button" class="icon-button" data-close-search aria-label="Close search">✕</button>' +
      "</div>" +
      '<ul class="search-results" data-search-results></ul>' +
      '<div class="search-foot"><kbd>↑</kbd><kbd>↓</kbd> navigate <kbd>Enter</kbd> open <kbd>Esc</kbd> close</div>' +
      "</div>";
    document.body.appendChild(searchModal);
    searchInput = searchModal.querySelector("input");
    searchResults = searchModal.querySelector("[data-search-results]");

    searchModal.addEventListener("click", function (event) {
      if (event.target === searchModal) closeSearch();
    });
    searchModal.querySelector("[data-close-search]").addEventListener("click", closeSearch);
    searchInput.addEventListener("input", function () {
      runSearch(searchInput.value);
    });
    searchInput.addEventListener("keydown", function (event) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        moveActive(1);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        moveActive(-1);
      } else if (event.key === "Enter") {
        event.preventDefault();
        var link = results[activeIndex];
        if (link) window.location.href = link;
      }
    });
  }

  function openSearch() {
    createSearchModal();
    searchModal.hidden = false;
    body.style.overflow = "hidden";
    loadIndex().then(function (entries) {
      runSearch(searchInput.value, entries);
    });
    setTimeout(function () {
      searchInput.focus();
      searchInput.select();
    }, 0);
  }

  function closeSearch() {
    if (!searchModal) return;
    searchModal.hidden = true;
    body.style.overflow = "";
    if (searchInput) searchInput.value = "";
    results = [];
    activeIndex = 0;
    if (searchResults) searchResults.innerHTML = "";
  }

  function normalize(value) {
    return String(value || "").toLowerCase();
  }

  function runSearch(query, loaded) {
    if (!searchResults) return;
    var q = normalize(query).trim();
    var entries = loaded || searchEntries || [];

    if (!q) {
      results = [];
      activeIndex = 0;
      searchResults.innerHTML =
        '<li><p class="sr-empty">Type to search pages and sections.</p></li>';
      return;
    }

    if (!indexReady && !loaded) {
      results = [];
      activeIndex = 0;
      searchResults.innerHTML =
        '<li><p class="sr-empty">Loading search index…</p></li>';
      loadIndex().then(function (index) {
        if (searchInput && searchInput.value.trim() === query.trim()) {
          runSearch(query, index);
        }
      });
      return;
    }

    var tokens = q.split(/\s+/).filter(Boolean);
    var scored = entries
      .map(function (entry) {
        var haystack = normalize(
          [entry.title, entry.context, entry.description].filter(Boolean).join(" "),
        );
        var score = 0;
        tokens.forEach(function (token) {
          if (!haystack.includes(token)) score -= 1000;
          if (normalize(entry.title).includes(token)) score += 8;
          if (normalize(entry.context).includes(token)) score += 3;
          if (normalize(entry.description).includes(token)) score += 2;
        });
        return { entry: entry, score: score };
      })
      .filter(function (row) {
        return row.score > 0;
      })
      .sort(function (a, b) {
        return b.score - a.score || a.entry.title.localeCompare(b.entry.title);
      })
      .slice(0, 14);

    results = scored.map(function (row) {
      return row.entry.url;
    });
    activeIndex = 0;
    searchResults.innerHTML = "";

    if (!scored.length) {
      searchResults.innerHTML =
        '<li><p class="sr-empty">No matches for “' +
        escapeHtml(query) +
        '”. Try a file name, route, or concept.</p></li>';
      return;
    }

    scored.forEach(function (row, index) {
      var entry = row.entry;
      var li = document.createElement("li");
      var link = document.createElement("a");
      link.href = entry.url;
      link.innerHTML =
        '<span class="sr-title">' +
        escapeHtml(entry.title) +
        "</span>" +
        '<span class="sr-context">' +
        escapeHtml(entry.context || "") +
        "</span>";
      if (index === activeIndex) link.classList.add("is-active");
      link.addEventListener("mouseenter", function () {
        activeIndex = index;
        markActive();
      });
      li.appendChild(link);
      searchResults.appendChild(li);
    });
    markActive();
  }

  function markActive() {
    if (!searchResults) return;
    searchResults.querySelectorAll("a").forEach(function (link, index) {
      link.classList.toggle("is-active", index === activeIndex);
    });
  }

  function moveActive(delta) {
    if (!results.length) return;
    activeIndex = (activeIndex + delta + results.length) % results.length;
    markActive();
    var active = searchResults.querySelector("a.is-active");
    if (active) active.scrollIntoView({ block: "nearest" });
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  document.querySelectorAll("[data-open-search]").forEach(function (button) {
    button.addEventListener("click", openSearch);
  });

  document.addEventListener("keydown", function (event) {
    var target = event.target;
    var typing =
      target &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable);

    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      if (searchModal && !searchModal.hidden) closeSearch();
      else openSearch();
      return;
    }

    if (event.key === "/" && !typing) {
      event.preventDefault();
      openSearch();
      return;
    }

    if (event.key === "Escape") {
      if (searchModal && !searchModal.hidden) closeSearch();
      else closeNav();
    }
  });

  /* Preload the index when the browser is idle for faster first search. */
  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(function () {
      loadIndex();
    });
  }
})();
