// Bypass Link Filter: skips Steam's "You are leaving Steam" warning page for http/https URLs

;(() => {
  "use strict"
  if (!/(^|\.)steamcommunity\.com$/i.test(location.hostname)) return
  if (!/^\/linkfilter\/?$/i.test(location.pathname)) return
  const params = new URLSearchParams(location.search)
  const raw = params.get("u") || params.get("url") || ""
  if (!raw) return
  try {
    const parsed = new URL(raw)
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      location.replace(parsed.href)
    }
  } catch {}
})()
