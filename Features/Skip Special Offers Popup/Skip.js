// Skip Special Offers popup on startup.
// Layer 1: disables Steam's native enable_marketing_messages setting (saves previous value so Restore.js can revert).
// Layer 2: closes any Special Offers / Marketing Messages popup window if it opens before settings sync.

;(() => {
  "use strict"
  if (window.__nkSkipSpecialOffers) return
  window.__nkSkipSpecialOffers = true

  const PREV_KEY = "nk-prev-marketing-messages"
  const SAFE_KEYS = /^(SP Desktop|friendslist|contextmenu_)/i
  const TITLE_RE = /^(Steam\s*[-\u2013\u2014]\s*(News|Новости|Neuigkeiten|Actualités|Noticias|Nowości|Новини|Novidades|Notizie|Nieuws|Haberler)|Special Offers|Специальные предложения|Спеціальні пропозиції|Sonderangebote|Offres spéciales|Ofertas especiales|Ofertas especiais|Oferte speciale|Offerte speciali|Oferty specjalne|Speciale aanbiedingen|Özel Teklifler|特别优惠|特別優惠|スペシャルオファー|특별 할인)/i
  const KEY_RE = /marketingmessage|special.?offers|steam.?news.?popup/i

  function getShared() {
    try {
      const op = window.opener
      if (op && (op.settingsStore || op.g_PopupManager)) return op
    } catch {}
    return window
  }

  function disableNativeSetting(shared) {
    const ss = shared.settingsStore
    if (typeof ss?.GetClientSetting !== "function") return false
    try {
      const [val, setVal] = ss.GetClientSetting("enable_marketing_messages") || []
      if (typeof setVal !== "function") return false
      if (val === true) {
        try {
          if (shared.localStorage && shared.localStorage.getItem(PREV_KEY) === null) {
            shared.localStorage.setItem(PREV_KEY, "true")
          }
        } catch {}
        setVal(false)
      }
      return true
    } catch {
      return false
    }
  }

  function isSpecialOffersPopup(popup) {
    if (!popup) return false
    const key = String(popup.m_strName || popup.m_strKey || "")
    if (SAFE_KEYS.test(key)) return false
    if (KEY_RE.test(key)) return true

    const title = String(popup.m_strTitle || popup.params?.title || popup.window?.document?.title || "").trim()
    if (title && TITLE_RE.test(title)) return true

    try {
      const href = String(popup.window?.location?.href || "")
      if (/marketingmessages/i.test(href)) return true
      if (popup.window?.document?.querySelector?.("[class*='MarketingMessage'], iframe[src*='marketingmessages']")) return true
    } catch {}
    return false
  }

  function closePopup(popup) {
    try {
      popup.window?.SteamClient?.Window?.Close?.()
      popup.window?.close?.()
    } catch {}
  }

  function hookPopupManager(shared) {
    const pm = shared.g_PopupManager
    if (!pm) return false
    if (!shared.__nkSkipOffersHooked) {
      shared.__nkSkipOffersHooked = true
      try {
        if (typeof pm.AddPopupCreatedCallback === "function") {
          pm.AddPopupCreatedCallback(popup => {
            if (isSpecialOffersPopup(popup)) {
              closePopup(popup)
              return
            }
            // Title or iframe may populate slightly after popup creation
            setTimeout(() => {
              if (isSpecialOffersPopup(popup)) closePopup(popup)
            }, 150)
          })
        }
      } catch {}
    }
    try {
      const existing = typeof pm.GetPopups === "function" ? pm.GetPopups() : (pm.m_mapPopups ? [...pm.m_mapPopups.values()] : [])
      for (const popup of existing) {
        if (isSpecialOffersPopup(popup)) closePopup(popup)
      }
    } catch {}
    return true
  }

  let attempts = 0
  function init() {
    const shared = getShared()
    const okSetting = disableNativeSetting(shared)
    const okPm = hookPopupManager(shared)
    if ((!okSetting || !okPm) && ++attempts < 30) {
      setTimeout(init, 200)
    }
  }

  init()
})()
