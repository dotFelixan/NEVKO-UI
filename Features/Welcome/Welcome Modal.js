// NEVKO-UI First-Run Welcome Modal (Concept D: logo, version, inline GitHub/Discord links + thanks, Boosty badge card, Close/Settings buttons)
// Reads version, GitHub, and Discord dynamically from skin.json.
// Shows once when localStorage["nk-welcome-seen-v1"] is not set.

;(() => {
  "use strict"
  if (window.__nkWelcomeLoadedV3) return
  window.__nkWelcomeLoadedV3 = true
  window.__nkWelcomeLoaded = true

  const SEEN_KEY = "nk-welcome-seen-v1"
  const BOOSTY_URL = "https://boosty.to/dotfelixan/single-payment/donation/852455/target?share=target_link"
  const LOGO_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" fill="none"><path d="M6.5 7.3C6.9 6 8.6 5.2 9.9 6.3L12.8 8.8C13.9 9.7 15.2 10.2 16.5 10.2H19.8C21.2 10.2 22.5 9.6 23.5 8.4L25.8 6.2C27 5.2 28.5 5.9 28.9 7.3C30.9 12.6 32 18.1 32 23.6C32 27.4 29.1 30.4 25.6 30.4H10.8C6.9 30.4 4 27.4 4 23.6C4 18.1 4.9 12.6 6.5 7.3Z" fill="currentColor"/></svg>'
  const BOOSTY_ICON_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M2.661 14.337 6.801 0h6.362L11.88 4.444l-0.038 0.077 -3.378 11.733h3.15c-1.321 3.289 -2.35 5.867 -3.086 7.733 -5.816 -0.063 -7.442 -4.228 -6.02 -9.155M8.554 24l7.67 -11.035h-3.25l2.83 -7.073c4.852 0.508 7.137 4.33 5.791 8.952C20.16 19.81 14.344 24 8.68 24h-0.127z"/></svg>'

  const meta = {
    version: "1.2.0",
    github: "https://github.com/dotFelixan/NEVKO-UI",
    discord: "https://discord.gg/UuAQWZ9HxE",
  }

  let metaPromise = null
  function loadSkinMeta() {
    if (metaPromise) return metaPromise
    const sh = window.opener || window.NEVKO_SHARED || window
    const themeDir = sh?.PLUGIN_LIST?.core?.activeTheme?.native || "NEVKO-UI-REWRITE"
    const skinUrl = `https://millennium.host/v1/themes/${encodeURIComponent(themeDir)}/skin.json`
    metaPromise = fetch(skinUrl)
      .then(r => (r.ok ? r.json() : null))
      .then(skin => {
        if (!skin) return meta
        if (skin.version) meta.version = String(skin.version)
        if (skin.github?.owner && skin.github?.repo_name) {
          meta.github = `https://github.com/${skin.github.owner}/${skin.github.repo_name}`
        }
        if (skin.discord_support?.inviteCodeExcludingLink) {
          meta.discord = `https://discord.gg/${skin.discord_support.inviteCodeExcludingLink}`
        }
        return meta
      })
      .catch(() => meta)
    return metaPromise
  }

  function openExternalUrl(url) {
    const sc = window.SteamClient || window.NEVKO_SHARED?.SteamClient || window.opener?.SteamClient
    if (sc?.System?.OpenInSystemBrowser) sc.System.OpenInSystemBrowser(url)
    else window.open(url, "_blank")
  }

  function openThemeSettings() {
    const existing = document.querySelector(".MillenniumDesktopSidebar")
    if (existing && getComputedStyle(existing).display !== "none" && existing.offsetWidth > 0) return
    const sh = window.opener || window.NEVKO_SHARED || window
    try {
      const nav = sh?.MILLENNIUM_API?.Navigation?.Navigate
      if (typeof nav === "function") {
        nav("/millennium/settings/themes")
        return
      }
    } catch {}
    try {
      if (typeof sh?.Millennium?.openQuickAccess === "function") sh.Millennium.openQuickAccess()
    } catch {}
  }

  function t(key, fb) {
    const v = window.NEVKO_SETTINGS_TEXT?.preview?.(key)
    return typeof v === "string" && v.length ? v : fb
  }

  function closeWelcome(markSeen = true) {
    const bg = document.querySelector(".nk-welcome-bg")
    if (bg) {
      if (bg._nkOnKey) window.removeEventListener("keydown", bg._nkOnKey, true)
      bg.remove()
    }
    if (markSeen) {
      try { localStorage.setItem(SEEN_KEY, "1") } catch {}
    }
  }

  function openWelcomeModal() {
    closeWelcome(false)
    const isRu = (window.NEVKO_SETTINGS_TEXT?.lang?.() || document.documentElement.lang || "").toLowerCase().startsWith("ru")

    const bg = document.createElement("div")
    bg.className = "nk-welcome-bg"

    const card = document.createElement("div")
    card.className = "nk-welcome-card"
    card.setAttribute("role", "dialog")
    card.setAttribute("aria-modal", "true")

    const logo = document.createElement("div")
    logo.className = "nk-welcome-logo"
    logo.setAttribute("aria-hidden", "true")
    logo.innerHTML = LOGO_SVG

    const title = document.createElement("div")
    title.className = "nk-welcome-title"
    title.textContent = "NEVKO-UI"

    const ver = document.createElement("span")
    ver.className = "nk-welcome-ver"
    ver.textContent = `v${meta.version}`

    // Single main card: WIP note with inline links + thanks right underneath
    const body = document.createElement("div")
    body.className = "nk-welcome-body"
    const desc = document.createElement("p")
    desc.className = "nk-welcome-desc"

    const ghLink = document.createElement("a")
    ghLink.className = "nk-welcome-link"
    ghLink.href = meta.github
    ghLink.textContent = "GitHub"
    ghLink.addEventListener("click", e => {
      e.preventDefault()
      e.stopPropagation()
      openExternalUrl(meta.github)
    })

    const dcLink = document.createElement("a")
    dcLink.className = "nk-welcome-link"
    dcLink.href = meta.discord
    dcLink.textContent = "Discord"
    dcLink.addEventListener("click", e => {
      e.preventDefault()
      e.stopPropagation()
      openExternalUrl(meta.discord)
    })

    desc.append(
      document.createTextNode(t("welcomePre", isRu ? "Тема ещё в разработке. Баги и идеи принимаем на " : "This theme is still in development. You can report bugs and suggest ideas on ")),
      ghLink,
      document.createTextNode(t("welcomeMid", isRu ? " и в " : " and in ")),
      dcLink,
      document.createTextNode(t("welcomePost", "."))
    )

    const thanks = document.createElement("p")
    thanks.className = "nk-welcome-thanks"
    thanks.textContent = t("welcomeThanks", isRu ? "Спасибо, что пользуешься NEVKO-UI!" : "Thank you for using NEVKO-UI!")
    body.append(desc, thanks)

    // Boosty supporter badge card
    const boosty = document.createElement("div")
    boosty.className = "nk-welcome-boosty"
    const bLeft = document.createElement("div")
    bLeft.className = "nk-welcome-boosty-left"
    const catMini = document.createElement("span")
    catMini.className = "nk-welcome-cat-mini"
    catMini.setAttribute("aria-hidden", "true")
    catMini.innerHTML = LOGO_SVG
    const bTxt = document.createElement("div")
    bTxt.className = "nk-welcome-boosty-txt"
    const bTitle = document.createElement("b")
    bTitle.textContent = t("welcomeBoostyTitle", isRu ? "Поддержать проект" : "Support the project")
    const bDesc = document.createElement("small")
    bDesc.textContent = t("welcomeBoostyDesc", isRu ? "Можно получить значок у ника в NEVKO-UI" : "Get a badge next to your name in NEVKO-UI")
    bTxt.append(bTitle, bDesc)
    bLeft.append(catMini, bTxt)

    const bBtn = document.createElement("button")
    bBtn.type = "button"
    bBtn.className = "nk-welcome-boosty-btn"
    bBtn.innerHTML = BOOSTY_ICON_SVG + "<span>Boosty</span>"
    bBtn.addEventListener("click", e => {
      e.preventDefault()
      e.stopPropagation()
      closeWelcome(true)
      if (typeof window.__nkOpenSupportersModal === "function") {
        window.__nkOpenSupportersModal("boosty")
      } else {
        openExternalUrl(BOOSTY_URL)
      }
    })
    boosty.append(bLeft, bBtn)

    // Footer buttons (Concept 4)
    const foot = document.createElement("div")
    foot.className = "nk-welcome-foot"
    const closeBtn = document.createElement("button")
    closeBtn.type = "button"
    closeBtn.className = "nk-welcome-btn"
    closeBtn.textContent = t("welcomeClose", isRu ? "Закрыть" : "Close")
    closeBtn.addEventListener("click", () => closeWelcome(true))

    const settingsBtn = document.createElement("button")
    settingsBtn.type = "button"
    settingsBtn.className = "nk-welcome-btn"
    settingsBtn.textContent = t("welcomeSettings", isRu ? "Настройки темы" : "Theme Settings")
    settingsBtn.addEventListener("click", () => {
      closeWelcome(true)
      openThemeSettings()
    })
    foot.append(closeBtn, settingsBtn)

    const onKey = e => {
      if (e.key === "Escape") {
        e.stopPropagation()
        closeWelcome(true)
      }
    }
    bg._nkOnKey = onKey
    window.addEventListener("keydown", onKey, true)
    bg.addEventListener("click", e => {
      if (e.target === bg) closeWelcome(true)
    })

    card.append(logo, title, ver, body, boosty, foot)
    bg.append(card)
    document.body.append(bg)

    loadSkinMeta().then(m => {
      ver.textContent = `v${m.version}`
      ghLink.href = m.github
      dcLink.href = m.discord
    })
  }

  window.__nkOpenWelcomeModal = openWelcomeModal
  window.__nkResetWelcome = () => {
    try { localStorage.removeItem(SEEN_KEY) } catch {}
  }

  function maybeShowOnFirstRun() {
    try {
      if (localStorage.getItem(SEEN_KEY) === "1") return
    } catch {
      return
    }
    setTimeout(() => {
      try {
        if (localStorage.getItem(SEEN_KEY) === "1") return
      } catch {
        return
      }
      openWelcomeModal()
    }, 1500)
  }

  loadSkinMeta()
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", maybeShowOnFirstRun, { once: true })
  } else {
    maybeShowOnFirstRun()
  }
})()
