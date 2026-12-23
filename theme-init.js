(function () {
  try {
    var theme = JSON.parse(localStorage.getItem("kreezz_theme_v1"));
    if (theme === "light") document.documentElement.dataset.theme = "light";
    var seen = sessionStorage.getItem("kreezz_intro_seen") === "1";
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!seen && !reduce) document.documentElement.classList.add("has-intro");
    document.querySelectorAll('meta[property="og:image"], meta[name="twitter:image"]').forEach(function (m) {
      m.setAttribute("content", new URL(m.getAttribute("content"), location.href).href);
    });
  } catch (e) {}
})();
