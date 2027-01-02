// NEVKO-UI First-Run Welcome & Setup Wizard (2 steps: Welcome -> Colors)
// Also silently fixes missing/black (#000) system accent colors on Linux / Windows 10.
// Reads version, GitHub, and Discord dynamically from skin.json.
// Shows once when localStorage["nk-welcome-seen-v1"] is not set.

;(() => {
  "use strict"
  if (window.__nkWelcomeLoadedV4) return
  window.__nkWelcomeLoadedV4 = true
  window.__nkWelcomeLoaded = true

  const SEEN_KEY = "nk-welcome-seen-v1"
  const DEFAULT_ACCENT = "#006eff"
  const BOOSTY_URL = "https://boosty.to/dotfelixan/single-payment/donation/852455/target?share=target_link"
  const LOGO_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" fill="none"><path d="M6.5 7.3C6.9 6 8.6 5.2 9.9 6.3L12.8 8.8C13.9 9.7 15.2 10.2 16.5 10.2H19.8C21.2 10.2 22.5 9.6 23.5 8.4L25.8 6.2C27 5.2 28.5 5.9 28.9 7.3C30.9 12.6 32 18.1 32 23.6C32 27.4 29.1 30.4 25.6 30.4H10.8C6.9 30.4 4 27.4 4 23.6C4 18.1 4.9 12.6 6.5 7.3Z" fill="currentColor"/></svg>'
  const BOOSTY_ICON_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M2.661 14.337 6.801 0h6.362L11.88 4.444l-0.038 0.077 -3.378 11.733h3.15c-1.321 3.289 -2.35 5.867 -3.086 7.733 -5.816 -0.063 -7.442 -4.228 -6.02 -9.155M8.554 24l7.67 -11.035h-3.25l2.83 -7.073c4.852 0.508 7.137 4.33 5.791 8.952C20.16 19.81 14.344 24 8.68 24h-0.127z"/></svg>'

  const ACCENT_PRESETS = ["#006eff", "#7c5cff", "#2ecc71", "#ff6b6b", "#f5b942", "#00bcd4"]
  const BG_PRESETS = [
    { hex: "#161d25", ru: "Стандарт", en: "Default" },
    { hex: "#1b1d24", ru: "Графит", en: "Graphite" },
    { hex: "#101216", ru: "Тёмный", en: "Dark" },
  ]

  const meta = {
    version: "1.2.0",
    github: "https://github.com/dotFelixan/NEVKO-UI",
    discord: "https://discord.gg/UuAQWZ9HxE",
  }

  const getShared = () => window.opener || window.NEVKO_SHARED || window
  const getFfi = name => {
    const sh = getShared()
    return typeof sh?.MILLENNIUM_API?.ffi === "function" ? sh.MILLENNIUM_API.ffi("core", name) : null
  }
  const getThemeName = () => getShared()?.PLUGIN_LIST?.core?.activeTheme?.native || "NEVKO-UI-REWRITE"
  const normHex = v => {
    const s = String(v || "").trim().toLowerCase()
    if (/^#[0-9a-f]{6}$/.test(s)) return s
    if (/^#[0-9a-f]{3}$/.test(s)) return "#" + s[1] + s[1] + s[2] + s[2] + s[3] + s[3]
    return ""
  }
  const isBlackHex = v => {
    const h = normHex(v)
    return !h || h === "#000000"
  }

  // Silently replace missing / #000 system accent with default NEVKO blue (no UI warnings)
  async function ensureVisibleAccent() {
    try {
      const sh = getShared()
      const core = sh?.PLUGIN_LIST?.core
      if (!core?.accentColor) return
      const cur = core.accentColor.accent
      const orig = core.accentColor.originalAccent
      if (isBlackHex(cur) && isBlackHex(orig)) {
        await applyAccent(DEFAULT_ACCENT)
      }
    } catch {}
  }

  function buildAccentVarsCss(hex) {
    const r = parseInt(hex.slice(1, 3), 16)
    const g = parseInt(hex.slice(3, 5), 16)
    const b = parseInt(hex.slice(5, 7), 16)
    return {
      rgb: `${r}, ${g}, ${b}`,
      hex,
    }
  }

  async function applyAccent(hex) {
    const norm = normHex(hex)
    if (!norm) return
    const { rgb } = buildAccentVarsCss(norm)
    const root = document.documentElement
    root.style.setProperty("--SystemAccentColor", norm)
    root.style.setProperty("--SystemAccentColor-RGB", rgb)
    root.style.setProperty("--SystemAccentColor-Transparent", `color-mix(in srgb, ${norm} 15%, transparent)`)
    root.style.setProperty("--SystemAccentColor-Transparent-Alt", `color-mix(in srgb, ${norm} 10%, transparent)`)
    root.style.setProperty("--SystemAccentColor-Transparent-Alt2", `color-mix(in srgb, ${norm} 22%, transparent)`)
    const sh = getShared()
    const core = sh?.PLUGIN_LIST?.core
    if (core?.accentColor) {
      core.accentColor.accent = norm
      core.accentColor.accentRgb = rgb
    }
    try {
      const setAccent = getFfi("Core_ChangeAccentColor")
      if (setAccent) {
        const res = await setAccent(norm)
        const parsed = typeof res === "string" ? (() => { try { return JSON.parse(res) } catch { return null } })() : res
        if (parsed?.accent && core) core.accentColor = parsed
      }
    } catch {}
  }

  async function applyMainBg(hex) {
    const norm = normHex(hex)
    if (!norm) return
    document.documentElement.style.setProperty("--main-background", norm)
    const sh = getShared()
    const themeName = getThemeName()
    try {
      const getColorOpts = getFfi("Core_GetThemeColorOptions")
      const setColor = getFfi("Core_ChangeColor")
      if (getColorOpts && setColor) {
        const raw = await getColorOpts(themeName)
        const opts = typeof raw === "string" ? JSON.parse(raw) : raw
        const target = Array.isArray(opts) ? opts.find(o => o?.color === "--main-background") : null
        if (target) {
          await setColor(themeName, "--main-background", norm, target.type)
          const getRootColors = getFfi("Core_GetRootColors")
          if (getRootColors && sh?.PLUGIN_LIST?.core) {
            sh.PLUGIN_LIST.core.RootColors = await getRootColors().catch(() => sh.PLUGIN_LIST.core.RootColors)
          }
        }
      }
    } catch {}
  }

  let metaPromise = null
  function loadSkinMeta() {
    if (metaPromise) return metaPromise
    const themeDir = getThemeName()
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
    const sh = getShared()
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

  function el(tag, cls, text) {
    const e = document.createElement(tag)
    if (cls) e.className = cls
    if (text != null) e.textContent = text
    return e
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
    const L = (ru, en) => (isRu ? ru : en)
    const TOTAL_STEPS = 2
    let step = 0

    const bg = el("div", "nk-welcome-bg")
    const card = el("div", "nk-welcome-card")
    card.setAttribute("role", "dialog")
    card.setAttribute("aria-modal", "true")

    const dotsWrap = el("div", "nk-welcome-dots")
    const dots = Array.from({ length: TOTAL_STEPS }, (_, i) => {
      const d = el("button", "nk-welcome-dot")
      d.type = "button"
      d.setAttribute("aria-label", `${i + 1} / ${TOTAL_STEPS}`)
      d.addEventListener("click", () => { step = i; render() })
      dotsWrap.append(d)
      return d
    })

    const stage = el("div", "nk-welcome-stage")
    const foot = el("div", "nk-welcome-foot")

    const renderStep0 = () => {
      const head = el("div", "nk-welcome-head")
      const logo = el("div", "nk-welcome-logo")
      logo.setAttribute("aria-hidden", "true")
      logo.innerHTML = LOGO_SVG
      const title = el("div", "nk-welcome-title", "NEVKO-UI")
      const ver = el("span", "nk-welcome-ver", `v${meta.version}`)
      head.append(logo, title, ver)

      const body = el("div", "nk-welcome-body")
      const desc = el("p", "nk-welcome-desc")
      const ghLink = el("a", "nk-welcome-link", "GitHub")
      ghLink.href = meta.github
      ghLink.addEventListener("click", e => { e.preventDefault(); e.stopPropagation(); openExternalUrl(meta.github) })
      const dcLink = el("a", "nk-welcome-link", "Discord")
      dcLink.href = meta.discord
      dcLink.addEventListener("click", e => { e.preventDefault(); e.stopPropagation(); openExternalUrl(meta.discord) })
      desc.append(
        document.createTextNode(t("welcomePre", L("Тема ещё в разработке. Баги и идеи принимаем на ", "This theme is still in development. You can report bugs and suggest ideas on "))),
        ghLink,
        document.createTextNode(t("welcomeMid", L(" и в ", " and in "))),
        dcLink,
        document.createTextNode(t("welcomePost", "."))
      )
      const thanks = el("p", "nk-welcome-thanks", t("welcomeThanks", L("Спасибо, что пользуешься NEVKO-UI!", "Thank you for using NEVKO-UI!")))
      body.append(desc, thanks)

      const boosty = el("div", "nk-welcome-boosty")
      const bLeft = el("div", "nk-welcome-boosty-left")
      const catMini = el("span", "nk-welcome-cat-mini")
      catMini.setAttribute("aria-hidden", "true")
      catMini.innerHTML = LOGO_SVG
      const bTxt = el("div", "nk-welcome-boosty-txt")
      bTxt.append(
        el("b", "", t("welcomeBoostyTitle", L("Поддержать проект", "Support the project"))),
        el("small", "", t("welcomeBoostyDesc", L("Можно получить значок у ника в NEVKO-UI", "Get a badge next to your name in NEVKO-UI")))
      )
      bLeft.append(catMini, bTxt)
      const bBtn = el("button", "nk-welcome-boosty-btn")
      bBtn.type = "button"
      bBtn.innerHTML = BOOSTY_ICON_SVG + "<span>Boosty</span>"
      bBtn.addEventListener("click", e => {
        e.preventDefault()
        e.stopPropagation()
        closeWelcome(true)
        if (typeof window.__nkOpenSupportersModal === "function") window.__nkOpenSupportersModal("boosty")
        else openExternalUrl(BOOSTY_URL)
      })
      boosty.append(bLeft, bBtn)

      stage.replaceChildren(head, body, boosty)
      loadSkinMeta().then(m => {
        ver.textContent = `v${m.version}`
        ghLink.href = m.github
        dcLink.href = m.discord
      })
    }

    const renderStep1 = () => {
      const title = el("div", "nk-welcome-step-title", L("Цвета", "Colors"))
      const sub = el("p", "nk-welcome-step-sub", L("Выбери акцентный цвет и основной фон темы.", "Pick an accent color and main background."))

      const curAccent = normHex(getShared()?.PLUGIN_LIST?.core?.accentColor?.accent || getComputedStyle(document.documentElement).getPropertyValue("--SystemAccentColor")) || DEFAULT_ACCENT
      const accPanel = el("div", "nk-welcome-panel is-left")
      accPanel.append(el("div", "nk-welcome-plbl", L("Акцентный цвет", "Accent color")))
      const swRow = el("div", "nk-welcome-swatches")
      const swEls = ACCENT_PRESETS.map(hex => {
        const s = el("button", "nk-welcome-sw" + (curAccent === hex ? " is-active" : ""))
        s.type = "button"
        s.style.background = hex
        s.title = hex.toUpperCase()
        s.addEventListener("click", () => {
          swEls.forEach(x => x.classList.remove("is-active"))
          s.classList.add("is-active")
          picker.value = hex
          applyAccent(hex)
        })
        swRow.append(s)
        return s
      })
      const pickerWrap = el("label", "nk-welcome-sw-custom")
      pickerWrap.title = L("Свой цвет", "Custom color")
      const picker = el("input")
      picker.type = "color"
      picker.value = curAccent
      picker.addEventListener("input", () => {
        swEls.forEach(x => x.classList.remove("is-active"))
        applyAccent(picker.value)
      })
      pickerWrap.append(picker, el("span", "", "+"))
      swRow.append(pickerWrap)
      accPanel.append(swRow)

      const curBg = normHex(getComputedStyle(document.documentElement).getPropertyValue("--main-background")) || "#161d25"
      const bgPanel = el("div", "nk-welcome-panel is-left")
      bgPanel.append(el("div", "nk-welcome-plbl", L("Основной фон", "Main background")))
      const bgRow = el("div", "nk-welcome-seg")
      bgRow.style.gridTemplateColumns = `repeat(${BG_PRESETS.length}, 1fr)`
      for (const p of BG_PRESETS) {
        const b = el("button", "nk-welcome-seg-btn" + (curBg === p.hex ? " is-active" : ""), L(p.ru, p.en))
        b.type = "button"
        const dot = el("span", "nk-welcome-bg-dot")
        dot.style.background = p.hex
        b.prepend(dot)
        b.addEventListener("click", () => {
          bgRow.querySelectorAll(".nk-welcome-seg-btn").forEach(x => x.classList.remove("is-active"))
          b.classList.add("is-active")
          applyMainBg(p.hex)
        })
        bgRow.append(b)
      }
      bgPanel.append(bgRow)

      stage.replaceChildren(title, sub, accPanel, bgPanel)
    }

    const render = () => {
      dots.forEach((d, i) => d.classList.toggle("is-active", i === step))
      if (step === 0) renderStep0()
      else renderStep1()

      foot.replaceChildren()
      if (step === 0) {
        foot.className = "nk-welcome-foot is-2"
        const skip = el("button", "nk-welcome-btn", L("Пропустить", "Skip"))
        skip.type = "button"
        skip.addEventListener("click", () => closeWelcome(true))
        const next = el("button", "nk-welcome-btn is-primary", L("Настроить", "Set up"))
        next.type = "button"
        next.addEventListener("click", () => { step = 1; render() })
        foot.append(skip, next)
      } else {
        foot.className = "nk-welcome-foot is-3"
        const back = el("button", "nk-welcome-btn", L("Назад", "Back"))
        back.type = "button"
        back.addEventListener("click", () => { step--; render() })
        const sett = el("button", "nk-welcome-btn", t("welcomeSettings", L("Настройки", "Settings")))
        sett.type = "button"
        sett.addEventListener("click", () => { closeWelcome(true); openThemeSettings() })
        const done = el("button", "nk-welcome-btn is-primary", L("Готово", "Done"))
        done.type = "button"
        done.addEventListener("click", () => closeWelcome(true))
        foot.append(back, sett, done)
      }
    }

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

    card.append(dotsWrap, stage, foot)
    bg.append(card)
    document.body.append(bg)
    render()
  }

  window.__nkOpenWelcomeModal = openWelcomeModal
  window.__nkResetWelcome = () => {
    try { localStorage.removeItem(SEEN_KEY) } catch {}
  }

  function onReady() {
    ensureVisibleAccent()
    loadSkinMeta()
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

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", onReady, { once: true })
  } else {
    onReady()
  }
})()
