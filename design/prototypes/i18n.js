// Minimal i18n for the static prototypes. The real app should use a proper message catalog;
// this only proves the layout works in both locales and that money and dates come from Intl.
//
// Locales: "en" (default) and "es-CO" (full translation for the Colombian pilot).
// Choose with ?lang=es-CO, or with the language switch (remembered per browser).
// Classic script (not a module) so the prototypes open straight from disk (file://).

(function () {

const LOCALES = ["en", "es-CO"];
const KEY = "constancia.lang";

function getLocale() {
  const fromUrl = new URLSearchParams(location.search).get("lang");
  if (LOCALES.includes(fromUrl)) return fromUrl;
  try {
    const saved = localStorage.getItem(KEY);
    if (LOCALES.includes(saved)) return saved;
  } catch { /* storage blocked: fall through to default */ }
  return "en";
}

function setLocale(locale) {
  try { localStorage.setItem(KEY, locale); } catch { /* ignore */ }
  const url = new URL(location.href);
  url.searchParams.set("lang", locale);
  history.replaceState(null, "", url);
}

// Currency is a property of the record (COP), not of the UI language.
const money = (locale, amount, currency = "COP") =>
  new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);

const date = (locale, iso, opts = { day: "numeric", month: "long", year: "numeric" }) =>
  new Intl.DateTimeFormat(locale, { ...opts, timeZone: "UTC" }).format(new Date(iso));

const monthShort = (locale, iso) => date(locale, iso, { month: "short" }).replace(".", "");

// Fills every [data-t] element with messages[key]. Values may be functions of the locale.
// Messages are authored by us (trusted), so HTML such as <strong> is allowed.
function apply(messages, locale) {
  document.documentElement.lang = locale;
  document.querySelectorAll("[data-t]").forEach((el) => {
    const v = messages[el.dataset.t];
    if (v === undefined) { console.warn("missing message", locale, el.dataset.t); return; }
    el.innerHTML = typeof v === "function" ? v(locale) : v;
  });
  document.querySelectorAll("[data-t-label]").forEach((el) => {
    const v = messages[el.dataset.tLabel];
    if (v !== undefined) el.setAttribute("aria-label", typeof v === "function" ? v(locale) : v);
  });
  if (messages._title) document.title = messages._title;
}

window.I18n = { LOCALES, getLocale, setLocale, money, date, monthShort, apply };
})();
