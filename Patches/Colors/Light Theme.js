// Light theme detector - toggles html.nk-light based on --main-background brightness (zero DOM scanning)
;(() => {
  "use strict"

  const LIGHT_ON = 0.56
  const LIGHT_OFF = 0.50

  function parseRgb(raw) {
    const s = String(raw || "").trim().toLowerCase()
    if (!s) return null
    if (s.startsWith("#")) {
      let h = s.slice(1)
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]
      if (!/^[0-9a-f]{6}/.test(h)) return null
      const n = parseInt(h.slice(0, 6), 16)
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
    }
    const m = s.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/)
    if (!m) return null
    return [Number(m[1]), Number(m[2]), Number(m[3])]
  }

  function perceivedLightness(rgb) {
    return (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255
  }

  function syncLightTheme(explicitColor) {
    const root = document.documentElement
    if (!root) return false
    const raw = explicitColor || getComputedStyle(root).getPropertyValue("--main-background")
    const rgb = parseRgb(raw)
    if (!rgb) return root.classList.contains("nk-light")
    const l = perceivedLightness(rgb)
    const cur = root.classList.contains("nk-light")
    const next = cur ? l > LIGHT_OFF : l >= LIGHT_ON
    if (next !== cur) root.classList.toggle("nk-light", next)
    return next
  }

  function watchRootColors() {
    const rc = document.getElementById("RootColors")
    if (!rc || rc.dataset.nkLightWatch) return
    rc.dataset.nkLightWatch = "1"
    new MutationObserver(() => syncLightTheme()).observe(rc, {
      childList: true,
      characterData: true,
      subtree: true,
    })
  }

  window.__nkSyncLightTheme = syncLightTheme
  syncLightTheme()

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      syncLightTheme()
      watchRootColors()
    }, { once: true })
  } else {
    watchRootColors()
  }
})()
