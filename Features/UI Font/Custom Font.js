// Custom UI Font: applies user-defined font family from localStorage ("nk-custom-font")

;(() => {
  "use strict"
  const KEY = "nk-custom-font"

  function apply() {
    let raw = ""
    try { raw = (localStorage.getItem(KEY) || "").trim() } catch {}
    if (!raw) {
      document.documentElement.style.removeProperty("--nk-ui-font")
      return
    }
    const stack = raw.includes(",") ? raw : `"${raw.replaceAll('"', "")}", "Motiva Sans", Arial, sans-serif`
    document.documentElement.style.setProperty("--nk-ui-font", stack)
  }

  apply()
  window.addEventListener("nk-custom-font-change", apply)
  window.addEventListener("storage", e => { if (e.key === KEY) apply() })
})()
