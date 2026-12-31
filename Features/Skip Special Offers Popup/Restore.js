// Restores Steam's enable_marketing_messages setting only if Skip.js previously turned it off.

;(() => {
  "use strict"
  const PREV_KEY = "nk-prev-marketing-messages"

  let shared = window
  try {
    if (window.opener && (window.opener.settingsStore || window.opener.localStorage)) shared = window.opener
  } catch {}

  let prev = null
  try { prev = shared.localStorage?.getItem(PREV_KEY) } catch {}
  if (prev !== "true") return

  let attempts = 0
  function restore() {
    const ss = shared.settingsStore
    if (typeof ss?.GetClientSetting === "function") {
      try {
        const [, setVal] = ss.GetClientSetting("enable_marketing_messages") || []
        if (typeof setVal === "function") {
          setVal(true)
          try { shared.localStorage?.removeItem(PREV_KEY) } catch {}
          return
        }
      } catch {}
    }
    if (++attempts < 20) setTimeout(restore, 250)
  }

  restore()
})()
