/* Shared UI behaviors for Gzeu tool landing pages (no dependencies). */
(function () {
  "use strict";
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.from((root || document).querySelectorAll(sel)); }

  function initTheme(root, key) {
    const btn = $("[data-tp-theme]", root);
    if (!btn) return;
    const storageKey = "gzeu-tool-theme:" + (key || document.title);
    let theme = "light";
    try { theme = localStorage.getItem(storageKey) || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"); } catch (e) {}
    function apply(t) {
      root.setAttribute("data-theme", t);
      btn.textContent = t === "dark" ? "☀️" : "🌙";
      btn.setAttribute("aria-label", t === "dark" ? "Switch to light theme" : "Switch to dark theme");
      try { localStorage.setItem(storageKey, t); } catch (e) {}
    }
    apply(theme);
    btn.addEventListener("click", function () {
      apply(root.getAttribute("data-theme") === "dark" ? "light" : "dark");
    });
  }

  function initNav(root) {
    const btn = $("[data-tp-menu]", root);
    const links = $("[data-tp-nav-links]", root);
    if (btn && links) btn.addEventListener("click", function () { links.classList.toggle("tp-open"); });
    $$("[data-tp-nav-links] a", root).forEach(function (a) {
      a.addEventListener("click", function () { links && links.classList.remove("tp-open"); });
    });
  }

  function toast(root, message) {
    let el = $(".tp-toast", root);
    if (!el) {
      el = document.createElement("div");
      el.className = "tp-toast";
      root.appendChild(el);
    }
    el.textContent = message;
    el.classList.add("tp-show");
    clearTimeout(el._timer);
    el._timer = setTimeout(function () { el.classList.remove("tp-show"); }, 2200);
  }

  function copyText(text, label) {
    if (!text) return Promise.resolve();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return label; })
        .catch(function () { return legacyCopy(text, label); });
    }
    return Promise.resolve(legacyCopy(text, label));
  }
  function legacyCopy(text, label) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (e) {}
    document.body.removeChild(ta);
    return label;
  }

  function initCopyButtons(root) {
    $$("[data-tp-copy]", root).forEach(function (btn) {
      btn.addEventListener("click", async function () {
        const target = btn.getAttribute("data-tp-copy");
        const el = target === "self" ? btn : $(target, root);
        if (!el) return;
        const text = el.tagName === "TEXTAREA" || el.tagName === "INPUT" ? el.value : el.textContent;
        await copyText(text);
        toast(root, "Copied to clipboard");
      });
    });
  }

  function initTabs(root) {
    $$("[data-tp-tabgroup]", root).forEach(function (group) {
      const tabs = $$("[data-tp-tab]", group);
      tabs.forEach(function (tab) {
        tab.addEventListener("click", function () {
          tabs.forEach(function (t) { t.classList.remove("tp-active"); });
          tab.classList.add("tp-active");
          const name = tab.getAttribute("data-tp-tab");
          $$("[data-tp-panel]", group).forEach(function (p) {
            p.classList.toggle("tp-hidden", p.getAttribute("data-tp-panel") !== name);
          });
        });
      });
    });
  }

  window.TP = {
    init: function (root, key) {
      root = root || document.querySelector(".tp-root") || document.body;
      initTheme(root, key);
      initNav(root);
      initCopyButtons(root);
      initTabs(root);
      return root;
    },
    toast: toast,
    copyText: copyText,
    $: $,
    $$: $$
  };
})();
