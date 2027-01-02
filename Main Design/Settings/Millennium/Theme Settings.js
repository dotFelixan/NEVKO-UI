// NEVKO-UI Settings Redesign: left sidebar with brand logo, real category navigation, version footer, and live preview
// Drives Millennium's native .MillenniumDesktopSidebar_EditorHeader .DialogDropDown so all settings save natively

;(() => {
  "use strict"

  const EDITOR = ".MillenniumDesktopSidebar_Editor"
  const HEADER_DD = ".MillenniumDesktopSidebar_EditorHeader .DialogDropDown"
  const CONTENT = ".MillenniumDesktopSidebar_EditorContent"
  let themeVersion = ""
  let versionPromise = null

  function getThemeSkinUrl() {
    const src = document.currentScript?.src
      || [...document.scripts].map(s => s.src).find(u => /\/themes\/[^/]+\/.*Theme(%20|\+| )Settings\.js/.test(u))
      || ""
    const base = src.match(/^.*\/themes\/[^/]+\//)?.[0] || "https://millennium.host/v1/themes/NEVKO-UI-REWRITE/"
    return base + "skin.json"
  }

  function applyThemeVersion(v) {
    if (!v) return
    const text = "v" + String(v).trim().replace(/^v/i, "")
    themeVersion = text
    for (const node of document.querySelectorAll(".nk-set-version")) {
      if (node.textContent !== text) node.textContent = text
    }
  }

  function loadThemeVersion() {
    if (themeVersion) return Promise.resolve(themeVersion)
    if (versionPromise) return versionPromise
    versionPromise = fetch(getThemeSkinUrl())
      .then(r => (r.ok ? r.json() : null))
      .then(json => {
        if (json?.version) applyThemeVersion(json.version)
        return themeVersion
      })
      .catch(() => "")
    return versionPromise
  }

  const LOGO = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" fill="none"><path d="M6.5 7.3C6.9 6 8.6 5.2 9.9 6.3L12.8 8.8C13.9 9.7 15.2 10.2 16.5 10.2H19.8C21.2 10.2 22.5 9.6 23.5 8.4L25.8 6.2C27 5.2 28.5 5.9 28.9 7.3C30.9 12.6 32 18.1 32 23.6C32 27.4 29.1 30.4 25.6 30.4H10.8C6.9 30.4 4 27.4 4 23.6C4 18.1 4.9 12.6 6.5 7.3Z" fill="currentColor"/></svg>'
  // Standard Millennium tab order; Colors is always last
  const TABS = ["General", "UI Personalization", "Chats", "Privacy", "Colors"]
  const EXTRA_TAB_ALIASES = {
    General: ["general", "общие"],
    "UI Personalization": ["ui personalization"],
    Chats: ["chats", "чаты"],
    Privacy: ["privacy", "приватность"],
    Colors: ["colors", "colours", "colour", "цвета", "кольори", "цветове", "farben", "couleurs", "colores", "cores", "colori", "kleuren", "kolory", "barvy", "színek", "culori", "farver", "värit", "färger", "farger", "χρώματα", "renkler", "สี", "màu sắc", "warna", "カラー", "색상", "颜色", "顏色", "الألوان"],
  }
  const normalizeTabKey = raw => {
    const l = String(raw || "").trim().toLowerCase()
    if (!l) return ""
    const all = window.NEVKO_SETTINGS_TEXT?.all
    for (const key of TABS) {
      if (l === key.toLowerCase()) return key
      if (EXTRA_TAB_ALIASES[key]?.includes(l)) return key
      if (all) {
        for (const lang of Object.values(all)) {
          const tv = lang?.tabs?.[key]
          if (typeof tv === "string" && tv.trim().toLowerCase() === l) return key
        }
      }
    }
    return ""
  }
  const isColorsTabName = raw => normalizeTabKey(raw) === "Colors"
  const tabsMatch = (a, b) => {
    const ka = normalizeTabKey(a), kb = normalizeTabKey(b)
    return ka && kb ? ka === kb : String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase()
  }

  const el = (tag, cls, text) => {
    const e = document.createElement(tag)
    if (cls) e.className = cls
    if (text != null) e.textContent = text
    return e
  }

  const pv = (key, fb, arg) => {
    const s = window.NEVKO_SETTINGS_TEXT?.preview?.(key, arg)
    return s || (arg != null && fb ? fb.replace("%s", String(arg)) : fb)
  }
  const pvOpt = (key, fb) => window.NEVKO_SETTINGS_TEXT?.option?.(key) || fb || key
  const pvEl = (tag, cls, key, fb) => {
    const e = el(tag, cls, pv(key, fb))
    e.dataset.nkPv = key
    return e
  }
  const pvOptEl = (tag, cls, key, fb) => {
    const e = el(tag, cls, pvOpt(key, fb))
    e.dataset.nkPvOpt = key
    return e
  }

  function getLeafTextNode(node) {
    if (!node) return null
    for (const n of node.childNodes) {
      if (n.nodeType === 3 && n.nodeValue.trim()) return n
    }
    for (const c of node.children) {
      const found = getLeafTextNode(c)
      if (found) return found
    }
    return null
  }

  function findMenuItem(targetName) {
    const lower = targetName.toLowerCase()
    const docs = [document]
    const popups = (window.opener?.g_PopupManager?.GetPopups?.() || [])
    for (const p of popups) {
      if (p?.window?.document) docs.push(p.window.document)
    }
    for (const d of docs) {
      const items = d.querySelectorAll(".contextMenu.visible .contextMenuItem, .DialogMenuPosition .contextMenuItem")
      for (const item of items) {
        const t = item.textContent?.trim()?.toLowerCase()
        if (tabsMatch(t, targetName)) return item
      }
    }
    return null
  }

  let switching = false
  let activeTabName = ""
  let pendingTabSwitch = false
  let activeTabFreeze = null
  const clearTabFreeze = () => {
    if (activeTabFreeze) {
      activeTabFreeze.remove()
      activeTabFreeze = null
    }
  }
  function switchTab(editor, targetName) {
    const dd = editor.querySelector(HEADER_DD)
    if (!dd) return
    const lower = targetName.toLowerCase()
    const matchOpt = label => tabsMatch(label, targetName)
    // Primary (0ms, zero popup flash): call Millennium's Dropdown React onChange directly
    const fk = Object.keys(dd).find(k => k.startsWith("__reactFiber"))
    if (fk) {
      for (let f = dd[fk], i = 0; f && i < 10; f = f.return, i++) {
        const p = f.memoizedProps
        if (Array.isArray(p?.rgOptions) && typeof p?.onChange === "function") {
          const opt = p.rgOptions.find(o => matchOpt(o?.label) || (typeof o?.data === "string" && tabsMatch(o.data, targetName)))
            || (isColorsTabName(targetName) && p.rgOptions.length === TABS.length ? p.rgOptions[p.rgOptions.length - 1] : null)
          if (opt) {
            const content = editor.querySelector(CONTENT)
            // Highlight clicked sidebar button immediately, but keep activeTabName & old previews intact until React commits the new tab!
            for (const btn of editor.querySelectorAll(".nk-set-nav-btn")) {
              const t = btn.dataset.tab.toLowerCase()
              btn.classList.toggle("active", tabsMatch(lower, t))
            }
            if (content) {
              clearTabFreeze()
              pendingTabSwitch = true
              let done = false
              const toColors = isColorsTabName(lower)
              const prevHeaders = [...content.querySelectorAll(".SettingsDialogSubHeader")].map(h => h.textContent).join("|")
              if (toColors) {
                const cr = content.getBoundingClientRect()
                if (cr.width > 0 && cr.height > 0) {
                  const prevScroll = content.scrollTop
                  const freeze = el("div", "nk-clr-freeze")
                  freeze.style.cssText = `position:fixed;left:${cr.left}px;top:${cr.top}px;width:${cr.width}px;height:${cr.height}px;z-index:99990;pointer-events:none;overflow:hidden;background:var(--main-background);`
                  const snap = content.cloneNode(true)
                  snap.style.cssText = "width:100%;height:100%;overflow:hidden;pointer-events:none;margin:0;"
                  freeze.append(snap)
                  document.body.append(freeze)
                  snap.scrollTop = prevScroll
                  activeTabFreeze = freeze
                }
              }
              const finish = () => {
                if (done) return
                done = true
                pendingTabSwitch = false
                activeTabName = targetName
                obs.disconnect()
                content.scrollTop = 0
                syncActive(editor)
                clearTabFreeze()
              }
              const obs = new MutationObserver(() => {
                if (toColors) {
                  if (content.querySelectorAll("input.MillenniumColorPicker:not(.nk-clr-accent-inp)").length >= 6) finish()
                  return
                }
                const nowHeaders = [...content.querySelectorAll(".SettingsDialogSubHeader")].map(h => h.textContent).join("|")
                if (nowHeaders !== prevHeaders && nowHeaders !== "") finish()
              })
              obs.observe(content, { childList: true, subtree: true })
              p.onChange(opt)
              setTimeout(() => { if (!done) finish() }, toColors ? 400 : 300)
            } else {
              activeTabName = targetName
              p.onChange(opt)
              syncActive(editor)
            }
            return
          }
        }
      }
    }
    // Fallback: click the dropdown menu item
    if (switching) return
    switching = true
    dd.click()
    let tries = 0
    const pick = () => {
      const item = findMenuItem(targetName)
      if (item) {
        item.click()
        switching = false
        requestAnimationFrame(() => syncActive(editor))
        return
      }
      if (++tries < 15) setTimeout(pick, 25)
      else switching = false
    }
    setTimeout(pick, 20)
  }

  let activeResetCleanup = null
  function closeResetPopover() {
    if (typeof activeResetCleanup === "function") {
      const fn = activeResetCleanup
      activeResetCleanup = null
      fn()
    }
  }

  async function resetAllThemeSettings() {
    const sh = window.opener || window.NEVKO_SHARED || window
    const core = sh?.PLUGIN_LIST?.core
    const activeTheme = core?.activeTheme
    const themeName = activeTheme?.native
    const ffi = name => (typeof sh?.MILLENNIUM_API?.ffi === "function" ? sh.MILLENNIUM_API.ffi("core", name) : null)

    try {
      const setCond = ffi("Core_ChangeCondition")
      const conds = activeTheme?.data?.Conditions || {}
      const curConds = core?.conditionals?.[themeName] || {}
      if (setCond && themeName) {
        // Argument order of Core_ChangeCondition is (themeName, newValue, conditionKey)
        const todo = Object.entries(conds).filter(([k, cfg]) => cfg?.default !== undefined && curConds[k] !== cfg.default)
        for (const [k, cfg] of todo) {
          try {
            await setCond(themeName, cfg.default, k)
            if (core?.conditionals?.[themeName]) core.conditionals[themeName][k] = cfg.default
          } catch (err) {
            console.warn("[NEVKO Reset] Condition failed:", k, err)
          }
        }
        if (core) core.ConditionConfigHasChanged = true
      }
    } catch (e) {
      console.error("[NEVKO Reset] Conditions reset failed:", e)
    }

    try {
      const getColorOpts = ffi("Core_GetThemeColorOptions")
      const setColor = ffi("Core_ChangeColor")
      if (getColorOpts && setColor && themeName) {
        const raw = await getColorOpts(themeName)
        const opts = typeof raw === "string" ? JSON.parse(raw) : raw
        if (Array.isArray(opts)) {
          for (const opt of opts) {
            if (!opt?.color || !opt?.defaultColor) continue
            if (normHex(opt.hex) !== normHex(opt.defaultColor)) {
              await setColor(themeName, opt.color, opt.defaultColor, opt.type).catch(() => null)
            }
          }
        }
        const getRootColors = ffi("Core_GetRootColors")
        if (getRootColors && core) {
          core.RootColors = await getRootColors().catch(() => core.RootColors)
        }
      }
    } catch (e) {
      console.error("[NEVKO Reset] Colors reset failed:", e)
    }

    try {
      const setAccent = ffi("Core_ChangeAccentColor")
      const origRaw = normHex(core?.accentColor?.originalAccent)
      const targetAccent = (!origRaw || origRaw === "#000000") ? "#006eff" : origRaw
      const curAccent = core?.accentColor?.accent
      if (setAccent && normHex(curAccent) !== targetAccent) {
        await setAccent(targetAccent).catch(() => null)
      }
    } catch (e) {
      console.error("[NEVKO Reset] Accent reset failed:", e)
    }

    try {
      for (const k of Object.keys(localStorage)) {
        if (k.startsWith("nk-") || k.startsWith("nevko-")) {
          localStorage.removeItem(k)
        }
      }
    } catch {}

    setTimeout(reloadSteamUI, 60)
  }

  function toggleResetPopover(side, resetBtn) {
    if (!side || !resetBtn) return
    if (side.querySelector(":scope > .nk-reset-pop")) {
      closeResetPopover()
      return
    }
    closeResetPopover()
    const pvLocal = (k, fb) => window.NEVKO_SETTINGS_TEXT?.preview?.(k) || fb

    const pop = el("div", "nk-reset-pop")
    pop.setAttribute("role", "dialog")
    pop.setAttribute("aria-label", pvLocal("resetAllTitle", "Reset all settings?"))

    const title = el("div", "nk-reset-pop-title", pvLocal("resetAllTitle", "Reset all settings?"))
    const desc = el("p", "nk-reset-pop-desc", pvLocal("resetAllQuestion", "Are you sure you want to reset all theme settings to defaults? Steam UI will reload."))
    const btns = el("div", "nk-reset-pop-btns")
    const noBtn = el("button", "nk-reset-pop-btn is-no", pvLocal("resetAllNo", "No"))
    noBtn.type = "button"
    const yesBtn = el("button", "nk-reset-pop-btn is-yes", pvLocal("resetAllYes", "Yes"))
    yesBtn.type = "button"
    btns.append(noBtn, yesBtn)
    pop.append(title, desc, btns)
    side.append(pop)
    resetBtn.classList.add("is-open")

    const onKey = e => {
      if (e.key === "Escape") {
        e.stopPropagation()
        closeResetPopover()
      }
    }
    const onOutside = e => {
      if (pop.contains(e.target) || resetBtn.contains(e.target)) return
      closeResetPopover()
    }
    const cleanup = () => {
      window.removeEventListener("keydown", onKey, true)
      document.removeEventListener("pointerdown", onOutside, true)
      resetBtn.classList.remove("is-open")
      pop.remove()
    }
    activeResetCleanup = cleanup
    window.addEventListener("keydown", onKey, true)
    document.addEventListener("pointerdown", onOutside, true)

    noBtn.addEventListener("click", e => {
      e.preventDefault()
      e.stopPropagation()
      closeResetPopover()
    })
    yesBtn.addEventListener("click", async e => {
      e.preventDefault()
      e.stopPropagation()
      if (yesBtn.disabled) return
      yesBtn.disabled = true
      noBtn.disabled = true
      yesBtn.textContent = "..."
      window.removeEventListener("keydown", onKey, true)
      document.removeEventListener("pointerdown", onOutside, true)
      await resetAllThemeSettings()
    })
  }

  const EVENTS_REGISTRY = [
    {
      key: "New Year Event",
      titleFallback: "New Year Event",
      descFallback: "Seasonal winter effects in the header, Library top, and Theme Settings",
    },
  ]

  function closeEventsModal(editor) {
    const bg = editor?.querySelector(":scope > .nk-events-modal-bg")
    if (!bg) return
    if (bg._nkOnKey) window.removeEventListener("keydown", bg._nkOnKey, true)
    bg.remove()
  }

  function openEventsModal(editor) {
    const host = editor?.isConnected ? editor : document.querySelector(EDITOR)
    if (!host) return
    closeEventsModal(host)
    const isRu = (window.NEVKO_SETTINGS_TEXT?.lang?.() || document.documentElement.lang || "").toLowerCase().startsWith("ru")
    const ST = window.NEVKO_SETTINGS_TEXT
    const sh = window.opener || window.NEVKO_SHARED || window
    const core = sh?.PLUGIN_LIST?.core
    const themeName = core?.activeTheme?.native
    const ffi = name => (typeof sh?.MILLENNIUM_API?.ffi === "function" ? sh.MILLENNIUM_API.ffi("core", name) : null)

    const bg = el("div", "nk-sup-modal-bg nk-events-modal-bg")
    const card = el("div", "nk-sup-modal nk-events-modal")
    card.setAttribute("role", "dialog")
    card.setAttribute("aria-modal", "true")

    const head = el("div", "nk-sup-modal-head")
    const titleWrap = el("div", "nk-sup-modal-title nk-events-modal-title")
    const bugIco = el("span", "nk-events-bug-ico")
    bugIco.setAttribute("aria-hidden", "true")
    titleWrap.append(bugIco, el("span", "", isRu ? "Суперсекретные настройки" : "Super Secret Settings"))

    const closeBtn = el("button", "nk-sup-modal-close")
    closeBtn.type = "button"
    closeBtn.setAttribute("aria-label", isRu ? "Закрыть" : "Close")
    closeBtn.addEventListener("click", e => { e.stopPropagation(); closeEventsModal(host) })
    head.append(titleWrap, closeBtn)

    const body = el("div", "nk-events-body")

    // Section 1: Events
    const evSection = el("div", "nk-events-sec")
    evSection.append(el("div", "nk-events-sec-lbl", isRu ? "Ивенты" : "Events"))
    const list = el("div", "nk-events-list")
    for (const ev of EVENTS_REGISTRY) {
      const condCfg = core?.activeTheme?.data?.Conditions?.[ev.key]
      const curVal = core?.conditionals?.[themeName]?.[ev.key] ?? condCfg?.default ?? "no"
      const isOn = curVal === "yes"
      const row = el("div", "nk-events-row")
      const txt = el("div", "nk-events-txt")
      const tr = ST?.setting?.(ev.key)
      txt.append(
        el("span", "nk-events-name", (Array.isArray(tr) && tr[0]) ? tr[0] : ev.titleFallback),
        el("span", "nk-events-desc", (Array.isArray(tr) && tr[1]) ? tr[1] : ev.descFallback)
      )
      const toggle = el("button", "nk-steam-toggle" + (isOn ? " is-on" : ""))
      toggle.type = "button"
      toggle.setAttribute("role", "switch")
      toggle.setAttribute("aria-checked", isOn ? "true" : "false")
      toggle.append(el("span", "nk-steam-toggle-rail"), el("span", "nk-steam-toggle-knob"))
      toggle.addEventListener("click", async e => {
        e.stopPropagation()
        const liveCur = core?.conditionals?.[themeName]?.[ev.key] ?? condCfg?.default ?? "no"
        const nextVal = liveCur === "yes" ? "no" : "yes"
        const nextOn = nextVal === "yes"
        toggle.classList.toggle("is-on", nextOn)
        toggle.setAttribute("aria-checked", nextOn ? "true" : "false")
        const setCond = ffi("Core_ChangeCondition")
        if (setCond && themeName) {
          try {
            await setCond(themeName, nextVal, ev.key)
            if (core?.conditionals?.[themeName]) core.conditionals[themeName][ev.key] = nextVal
            if (core) core.ConditionConfigHasChanged = true
            markNeedsReload()
          } catch (err) {
            console.warn("[NEVKO Events] Toggle failed:", ev.key, err)
          }
        }
      })
      row.append(txt, toggle)
      list.append(row)
    }
    evSection.append(list)

    // Section 2: Debug
    const dbgSection = el("div", "nk-events-sec")
    dbgSection.append(el("div", "nk-events-sec-lbl", isRu ? "Дебаг" : "Debug"))
    const dbgList = el("div", "nk-events-list")

    const showRow = el("div", "nk-events-row")
    const showTxt = el("div", "nk-events-txt")
    showTxt.append(
      el("span", "nk-events-name", isRu ? "Отобразить Welcome-окно" : "Show Welcome Window"),
      el("span", "nk-events-desc", isRu ? "Сразу открыть окно приветствия для проверки" : "Open the welcome window immediately for preview")
    )
    const showBtn = el("button", "nk-sup-copy-btn", isRu ? "Открыть" : "Open")
    showBtn.type = "button"
    showBtn.addEventListener("click", e => {
      e.stopPropagation()
      closeEventsModal(host)
      window.__nkOpenWelcomeModal?.()
    })
    showRow.append(showTxt, showBtn)

    const resetRow = el("div", "nk-events-row")
    const resetTxt = el("div", "nk-events-txt")
    resetTxt.append(
      el("span", "nk-events-name", isRu ? "Сбросить прогресс Welcome" : "Reset Welcome Progress"),
      el("span", "nk-events-desc", isRu ? "Окно приветствия снова откроется при следующем запуске" : "The welcome window will appear again on next launch")
    )
    const resetWelcomeBtn = el("button", "nk-sup-copy-btn", isRu ? "Сбросить" : "Reset")
    resetWelcomeBtn.type = "button"
    let resetTimer = 0
    resetWelcomeBtn.addEventListener("click", e => {
      e.stopPropagation()
      if (typeof window.__nkResetWelcome === "function") window.__nkResetWelcome()
      else { try { localStorage.removeItem("nk-welcome-seen-v1") } catch {} }
      resetWelcomeBtn.textContent = isRu ? "Сброшено!" : "Reset!"
      clearTimeout(resetTimer)
      resetTimer = setTimeout(() => {
        resetWelcomeBtn.textContent = isRu ? "Сбросить" : "Reset"
      }, 1500)
    })
    resetRow.append(resetTxt, resetWelcomeBtn)

    dbgList.append(showRow, resetRow)
    dbgSection.append(dbgList)

    body.append(evSection, dbgSection)

    const onKey = e => {
      if (e.key === "Escape") {
        e.stopPropagation()
        closeEventsModal(host)
      }
    }
    bg._nkOnKey = onKey
    window.addEventListener("keydown", onKey, true)
    bg.addEventListener("click", e => {
      if (e.target === bg) closeEventsModal(host)
    })

    card.append(head, body)
    bg.append(card)
    host.append(bg)
  }

  function buildSidebar(editor) {
    const side = el("aside", "nk-set-side")
    const brand = el("div", "nk-set-brand")
    const logo = el("div", "nk-set-logo")
    logo.setAttribute("role", "button")
    logo.tabIndex = 0
    const logoInner = el("div", "nk-set-logo-inner")
    logoInner.innerHTML = LOGO
    logo.append(logoInner)
    let logoClicks = 0
    let logoTimer = 0
    let tapTimer = 0
    const clearTap = () => {
      clearTimeout(tapTimer)
      tapTimer = 0
      logo.classList.remove("is-tap")
    }
    logoInner.addEventListener("animationend", clearTap)
    logo.addEventListener("dragstart", event => event.preventDefault())
    logo.addEventListener("click", event => {
      event.stopPropagation()
      clearTap()
      void logoInner.offsetWidth
      logo.classList.add("is-tap")
      tapTimer = setTimeout(clearTap, 240)
      clearTimeout(logoTimer)
      logoClicks++
      if (logoClicks >= 10) {
        logoClicks = 0
        logoTimer = 0
        openEventsModal(editor)
        return
      }
      logoTimer = setTimeout(() => { logoClicks = 0 }, 2500)
    })
    brand.append(logo)

    const nav = el("nav", "nk-set-nav")
    const ST = window.NEVKO_SETTINGS_TEXT
    for (const name of TABS) {
      const btn = el("button", "nk-set-nav-btn", ST ? ST.tab(name) : name)
      btn.type = "button"
      btn.dataset.tab = name
      btn.addEventListener("click", () => switchTab(editor, name))
      nav.append(btn)
    }

    const foot = el("div", "nk-set-foot")
    const resetBtn = el("button", "nk-set-reset-all")
    resetBtn.type = "button"
    const resetTip = ST?.preview?.("resetAllBtn") || "Reset all settings"
    resetBtn.title = resetTip
    resetBtn.setAttribute("aria-label", resetTip)
    resetBtn.addEventListener("click", event => {
      event.preventDefault()
      event.stopPropagation()
      toggleResetPopover(side, resetBtn)
    })
    const ver = el("div", "nk-set-version", themeVersion)
    loadThemeVersion()
    foot.append(resetBtn, ver, el("span", "nk-set-foot-spacer"))
    side.append(brand, el("div", "nk-set-sep"), nav, foot)
    return side
  }

  function buildPreview() {
    const card = el("div", "nk-set-preview hidden")
    const mock = el("div", "nk-set-mock")

    const bar = el("div", "nk-set-mock-bar")
    bar.append(
      el("span", "nk-set-mock-pill", "Library"),
      el("span", "nk-set-mock-pill ghost", "Store"),
      el("span", "nk-set-mock-spacer"),
      el("span", "nk-set-mock-dotbtn"),
      el("span", "nk-set-mock-dotbtn"),
    )

    const body = el("div", "nk-set-mock-body")
    const list = el("div", "nk-set-mock-list")
    for (const [name, sel] of [["Core Keeper", true], ["Deadlock", false], ["ATLYSS", false]]) {
      const row = el("div", "nk-set-mock-row" + (sel ? " sel" : ""))
      row.append(el("span", "nk-set-mock-sq"), el("span", "", name))
      list.append(row)
    }

    const cover = el("div", "nk-set-mock-cover")
    const friends = el("div", "nk-set-mock-friends")
    friends.append(el("span", "nk-set-mock-av"), el("span", "nk-set-mock-av"))
    cover.append(friends, el("div", "nk-set-mock-copies", "2"))

    body.append(list, cover)
    mock.append(bar, body)
    card.append(mock)
    return card
  }

  const STEAM_ID64_BASE = 76561197960265728n
  function toSteamId64(player) {
    if (player?.steamid64) return String(player.steamid64)
    if (player?.m_steamid?.ConvertTo64BitString) {
      try { return String(player.m_steamid.ConvertTo64BitString()) } catch {}
    }
    if (player?.accountid) {
      try { return String(STEAM_ID64_BASE + BigInt(player.accountid)) } catch {}
    }
    return ""
  }

  const BADGE_REMOTE_BASE = "https://raw.githubusercontent.com/dotFelixan/NEVKO-UI/badges/"
  const BADGE_CDN_BASE = "https://cdn.jsdelivr.net/gh/dotFelixan/NEVKO-UI@badges/"
  const BADGE_SALT = "nevko-badge-v1:"
  const badgeHashCache = new Map() // steamid64 -> sha256 hex
  const badgeHashPending = new Set()
  const badgePendingNodes = new Set()

  function resolveBadgeIcon(val) {
    const s = String(val || "").trim()
    if (!s) return ""
    if (s.startsWith("<svg") || s.startsWith("data:") || /^https?:\/\//i.test(s)) return s
    return BADGE_REMOTE_BASE + s.replace(/^\/+/, "")
  }

  function requestBadgeHash(sid) {
    if (badgeHashPending.has(sid) || badgeHashCache.has(sid) || !globalThis.crypto?.subtle) return
    badgeHashPending.add(sid)
    crypto.subtle.digest("SHA-256", new TextEncoder().encode(BADGE_SALT + sid)).then(buf => {
      const hex = [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("")
      badgeHashCache.set(sid, hex)
      badgeHashPending.delete(sid)
      for (const item of [...badgePendingNodes]) {
        if (item.sid === sid) {
          badgePendingNodes.delete(item)
          if (item.node?.isConnected) {
            delete item.node.dataset.nkKey
            updateNameWithBadge(item.node, item.person)
          }
        }
      }
    }).catch(() => {
      badgeHashPending.delete(sid)
    })
  }

  function getBadgeList(steamid64) {
    let data = null
    try { data = window.__nevkoBadgesData || window.NEVKO_SHARED?.__nevkoBadgesData || window.opener?.__nevkoBadgesData } catch {}
    if (!data || !steamid64) return []
    const sid = String(steamid64)

    // v2 format: developers / custom_animated / custom / nevko with SHA-256 hashes (duplicates allowed)
    if (data.version >= 2 || data.developers || data.custom_animated || data.custom || data.nevko) {
      const hex = badgeHashCache.get(sid)
      if (!hex) {
        requestBadgeHash(sid)
        return undefined // pending hash
      }
      const nevkoDef = data.defaults?.nevko || { icon: "standard/nevko-chan.svg", description: "NEVKO-UI Supporter" }
      const order = ["developers", "custom_animated", "custom", "nevko"]
      const out = []
      for (const cat of order) {
        const list = Array.isArray(data[cat]) ? data[cat] : []
        for (const entry of list) {
          if (!entry || (String(entry.hash || "").toLowerCase() !== hex && String(entry.id || "") !== sid)) continue
          const def = cat === "nevko" ? nevkoDef : null
          const icon = resolveBadgeIcon(entry.icon || def?.icon || "")
          if (!icon) continue
          out.push({ icon, title: entry.description || def?.description || "" })
        }
      }
      return out
    }

    // Legacy fallback format
    const all = [
      ...(Array.isArray(data.users) ? data.users : []),
      ...(Array.isArray(data.users_legacy) ? data.users_legacy : []),
    ]
    const out = []
    for (const entry of all) {
      if (!entry || String(entry.id) !== sid) continue
      const icon = resolveBadgeIcon(data.icons?.[entry.badge] || "")
      if (icon) out.push({ icon, title: entry.description || entry.badge })
    }
    return out
  }

  function getBadgeData(steamid64) {
    const list = getBadgeList(steamid64)
    return list === undefined ? undefined : (list[0] || null)
  }

  let cachedFriend = undefined
  let cachedFriends = []
  let cachedFramedFriend = undefined
  function getChatPreviewPeople() {
    const win = window.NEVKO_SHARED || window.opener || window
    const store = win?.g_FriendsUIApp?.FriendStore
    const self = store?.self
    const myId = self?.accountid || (typeof self?.m_steamid?.GetAccountID === "function" ? (() => { try { return self.m_steamid.GetAccountID() } catch { return 0 } })() : 0)
    const mySteamId = toSteamId64(self)
    const myName = self?.display_name || "You"
    // Prefer avatar_url_medium: Steam already caches it for the friends list, so it loads instantaneously
    const myAvatar = self?.persona?.avatar_url_medium || self?.persona?.avatar_url_full || self?.persona?.avatar_url || ""
    const myHash = self?.persona?.m_strAvatarHash || (myAvatar.match(/([0-9a-f]{40})/i)?.[1] || "")
    const myFrame = self?.miniProfileData?.m_communityData?.avatar_frame || ""

    const isSelfPlayer = (p, sid = "", url = "") => {
      if (self && p && p === self) return true
      if (myId && p?.accountid && String(p.accountid) === String(myId)) return true
      if (myId && typeof p?.m_steamid?.GetAccountID === "function") {
        try { if (String(p.m_steamid.GetAccountID()) === String(myId)) return true } catch {}
      }
      if (mySteamId && sid && String(sid) === String(mySteamId)) return true
      if (myAvatar && url && url === myAvatar) return true
      if (myHash && p?.persona?.m_strAvatarHash && p.persona.m_strAvatarHash === myHash) return true
      if (myHash && url && url.includes(myHash)) return true
      return false
    }

    // Invalidate any cached friend entry if it turns out to be the current user (e.g. cached before FriendStore.self finished loading)
    if (myId || mySteamId || myAvatar || myHash) {
      if (cachedFriend && isSelfPlayer(cachedFriend.player, cachedFriend.steamid, cachedFriend.avatar)) cachedFriend = undefined
      if (cachedFramedFriend && isSelfPlayer(cachedFramedFriend.player, cachedFramedFriend.steamid, cachedFramedFriend.avatar)) cachedFramedFriend = undefined
      if (cachedFriends.length) {
        cachedFriends = cachedFriends.filter(x => x && !isSelfPlayer(x.player, x.steamid, x.avatar))
      }
    }

    const canPickSelfFree = !!(myId || mySteamId || myAvatar || myHash)
    const hasFriendsSource = (Array.isArray(store?.all_friends) && store.all_friends.length > 0) || !!store?.m_mapPlayerCache
    if ((!cachedFriend || !cachedFramedFriend || cachedFriends.length < 3) && hasFriendsSource) {
      const pool = []
      const framedPool = []
      const seen = new Set()
      const pushCandidate = p => {
        if (!p || !p.persona) return
        const sid = toSteamId64(p)
        const url = p.persona.avatar_url_medium || p.persona.avatar_url_full || p.persona.avatar_url || ""
        if (isSelfPlayer(p, sid, url)) return
        if (!url || !p.display_name) return
        const key = sid || `${p.accountid || ""}|${p.display_name}`
        if (seen.has(key)) return
        seen.add(key)
        // Trigger lazy load so real avatar_frame becomes available quickly
        if (pool.length < 15) {
          try { p.miniProfileData?.EnsureCommunityDataLoaded?.() } catch {}
        }
        const comm = p.miniProfileData?.community_data || p.miniProfileData?.m_communityData
        const frame = comm?.avatar_frame || ""
        const item = {
          name: p.display_name,
          avatar: url,
          frame,
          steamid: sid,
          player: p,
          isTheme: false,
        }
        pool.push(item)
        if (frame) framedPool.push(item)
      }
      // Prefer real friends list first (never contains self), then fallback to player cache excluding self
      if (Array.isArray(store?.all_friends)) {
        for (const f of store.all_friends) pushCandidate(f)
      }
      if (pool.length < 3 && store?.m_mapPlayerCache && typeof store.m_mapPlayerCache.values === "function") {
        for (const p of store.m_mapPlayerCache.values()) pushCandidate(p)
      }
      // Only lock in cached choices once self is known (or when coming from all_friends)
      if (pool.length && (canPickSelfFree || (Array.isArray(store?.all_friends) && store.all_friends.length > 0))) {
        if (!cachedFriend) {
          cachedFriend = pool[Math.floor(Math.random() * pool.length)]
        }
        if (cachedFriends.length < 3) {
          const picked = []
          if (cachedFriend) picked.push(cachedFriend)
          for (const item of pool) {
            if (picked.length >= 3) break
            if (picked.some(x => x.steamid && item.steamid ? x.steamid === item.steamid : x.name === item.name)) continue
            picked.push(item)
          }
          cachedFriends = picked
        }
        if (!cachedFramedFriend && framedPool.length) {
          cachedFramedFriend = framedPool[Math.floor(Math.random() * framedPool.length)]
        }
      }
    }

    const other = cachedFriend || { name: "NEVKO UI", avatar: "", frame: "", steamid: "", player: null, isTheme: true }
    const me = { name: myName, avatar: myAvatar, frame: myFrame, steamid: mySteamId, player: self || null, isTheme: !myAvatar }
    // Never show current user's own avatar in the second (friend) preview slot
    const framed = cachedFramedFriend || other
    const friends = cachedFriends.length ? cachedFriends : [other]
    return { me, other, framed, friends }
  }

  let hoverStore = undefined
  function getFriendHover(player) {
    if (!player) return null
    if (hoverStore === undefined) {
      hoverStore = null
      try {
        const w = window.NEVKO_SHARED || window.opener || window
        if (w?.webpackChunksteamui) {
          let req
          w.webpackChunksteamui.push([[Symbol("nk-set")], {}, r => { req = r }])
          const id = Object.keys(req.m).find(k => /FriendHoverStore=/.test(req.m[k].toString()))
          const ui = id && Object.values(req(id)).find(v => v && typeof v === "object" && "FriendHoverStore" in v)
          hoverStore = ui?.FriendHoverStore ?? null
        }
      } catch {}
    }
    return hoverStore?.GetHover?.(player) || null
  }

  function findFriendsListRow(accountid) {
    if (!accountid) return null
    const w = window.NEVKO_SHARED || window.opener || window
    const myId = w?.g_FriendsUIApp?.FriendStore?.self?.accountid
    const fl = [...(w?.g_PopupManager?.GetPopups?.() || [])]
      .find(p => /friendslist|Список друзей|Friends List/i.test(`${p.m_strName || ""} ${p.m_popup?.document?.title || ""}`))
    const doc = fl?.m_popup?.document
    if (!doc) return null
    // Current user's own row lives in .currentUserContainer, not .friend
    if (myId && accountid === myId) {
      return doc.querySelector(".currentUserContainer .avatarHolder, .currentUserContainer")
    }
    for (const row of doc.querySelectorAll(".friend, .favoriteElement")) {
      const fk = Object.keys(row).find(x => x.startsWith("__reactFiber"))
      if (!fk) continue
      for (let f = row[fk], i = 0; f && i < 12; f = f.return, i++) {
        const p = f.memoizedProps
        if (p?.friend?.accountid === accountid || p?.persona?.accountid === accountid) return row
      }
    }
    return null
  }

  function triggerMiniProfile(person, event, handlerName) {
    const player = person?.player
    if (!player) return
    const h = getFriendHover(player)
    if (h) {
      if (handlerName === "onMouseEnter") h.Show?.(event, event.currentTarget, { eDirection: "right" })
      else h.Hide?.(event)
      return
    }
    // Fallback for Vite Steam builds: delegate to native friends list React hover handler
    const row = findFriendsListRow(player.accountid)
    if (!row) return
    const hoverEl = row.classList.contains("favoriteElement") ? row : (row.querySelector(".avatarHolder") || row)
    const pk = Object.keys(hoverEl).find(x => x.startsWith("__reactProps"))
    if (!pk || typeof hoverEl[pk]?.[handlerName] !== "function") return
    const target = event.currentTarget
    hoverEl[pk][handlerName]({
      view: target.ownerDocument?.defaultView || window,
      target,
      currentTarget: target,
      clientX: event.clientX,
      clientY: event.clientY,
      nativeEvent: event,
      preventDefault() {},
      stopPropagation() {},
    })
  }

  function bindMiniProfile(box, person) {
    box._nkPerson = person
    if (box.dataset.nkMpBind) return
    box.dataset.nkMpBind = "1"
    box.addEventListener("mouseenter", event => {
      if (box._nkPerson?.player) triggerMiniProfile(box._nkPerson, event, "onMouseEnter")
    })
    box.addEventListener("mouseleave", event => {
      if (box._nkPerson?.player) triggerMiniProfile(box._nkPerson, event, "onMouseLeave")
    })
  }

  function updateAvatarNode(box, person) {
    bindMiniProfile(box, person)
    const src = person.avatar || ""
    const frame = person.frame || ""
    if (box.dataset.nkSrc === src && box.dataset.nkFrame === frame && box.classList.contains("is-logo") === !!person.isTheme) return
    box.dataset.nkSrc = src
    box.dataset.nkFrame = frame
    box.classList.toggle("is-logo", !!person.isTheme)
    box.classList.toggle("has-frame", !!frame)
    box.innerHTML = ""
    if (src) {
      const img = el("img", "nk-cp-av-img")
      img.decoding = "sync"
      img.src = src
      img.draggable = false
      box.append(img)
    } else {
      box.innerHTML = LOGO
    }
    if (frame) {
      const fw = el("span", "nk-cp-av-frame")
      const fi = el("img")
      fi.src = frame
      fi.draggable = false
      fw.append(fi)
      box.append(fw)
    }
  }

  function bindBadgeTip(badgeEl, text) {
    if (!text) return
    badgeEl.addEventListener("mouseenter", () => {
      let tip = document.getElementById("nk-set-badge-tip")
      if (!tip) {
        tip = el("div", "nk-set-badge-tip")
        tip.id = "nk-set-badge-tip"
        document.body.append(tip)
      }
      tip.textContent = text
      tip.classList.add("show")
      const r = badgeEl.getBoundingClientRect()
      const tw = tip.offsetWidth || 80
      const th = tip.offsetHeight || 24
      tip.style.left = `${Math.round(Math.max(8, Math.min(r.left + r.width / 2 - tw / 2, innerWidth - tw - 8)))}px`
      tip.style.top = `${Math.round(r.top > th + 12 ? r.top - th - 8 : r.bottom + 8)}px`
    })
    badgeEl.addEventListener("mouseleave", () => {
      document.getElementById("nk-set-badge-tip")?.classList.remove("show")
    })
  }

  let supporterBadgesEnabled = null

  function areSupporterBadgesEnabled(content) {
    if (content) {
      const v = readFieldValue(content, "badges for contributors")
      if (v !== null) {
        supporterBadgesEnabled = v === "yes"
        return supporterBadgesEnabled
      }
    }
    if (supporterBadgesEnabled !== null) return supporterBadgesEnabled
    return !!document.querySelector('script[src*="Badges"][src*="Contributors.js"], #nevko-badges-style')
  }

  function syncBadgesOffClass(editor, content) {
    if (!editor) return
    const enabled = areSupporterBadgesEnabled(content)
    editor.classList.toggle("nk-badges-off", !enabled)
  }

  function updateNameWithBadge(node, person) {
    const content = document.querySelector(CONTENT)
    const enabled = areSupporterBadgesEnabled(content)
    if (!enabled) {
      const key = `${person.name}|off`
      if (node.dataset.nkKey === key) return
      node.dataset.nkKey = key
      node.innerHTML = ""
      node.append(el("span", "nk-cp-name-txt", person.name))
      return
    }
    const badges = person.steamid ? getBadgeList(person.steamid) : []
    if (badges === undefined) {
      badgePendingNodes.add({ node, person, sid: String(person.steamid) })
      if (!node.dataset.nkKey) {
        node.dataset.nkKey = `${person.name}|pending`
        node.innerHTML = ""
        node.append(el("span", "nk-cp-name-txt", person.name))
      }
      return
    }
    const key = `${person.name}|${badges.map(b => b.icon).join(",")}`
    if (node.dataset.nkKey === key) return
    node.dataset.nkKey = key
    node.innerHTML = ""
    node.append(el("span", "nk-cp-name-txt", person.name))
    for (const badge of badges) {
      const b = el("span", "nk-cp-badge")
      bindBadgeTip(b, badge.title)
      if (badge.icon.trimStart().startsWith("<svg")) {
        b.innerHTML = badge.icon
      } else {
        const bi = el("img")
        bi.alt = ""
        bi.draggable = false
        const tryCdn = () => {
          if (bi.dataset.nkFallback) return
          bi.dataset.nkFallback = "1"
          if (badge.icon.startsWith(BADGE_REMOTE_BASE)) {
            bi.src = BADGE_CDN_BASE + badge.icon.slice(BADGE_REMOTE_BASE.length)
          }
        }
        bi.addEventListener("error", tryCdn, { once: true })
        bi.src = badge.icon
        if (bi.complete && bi.naturalWidth === 0) tryCdn()
        b.append(bi)
      }
      node.append(b)
    }
  }

  function makeAvatarNode(person, cls) {
    const box = el("div", cls)
    updateAvatarNode(box, person)
    return box
  }

  function getDirectTextNode(node) {
    for (const n of node.childNodes) {
      if (n.nodeType === 3 && n.nodeValue.trim()) return n
    }
    return null
  }

  function getOrigHeader(h) {
    let cur = ""
    for (const n of h.childNodes) {
      if (n.nodeType === 3) cur += n.nodeValue
      else if (!n.classList?.contains("nk-prev-hdr-reset")) cur += n.textContent || ""
    }
    cur = cur.trim()
    if (h.dataset.nkOrigHeader && cur === h.dataset.nkSetText) return h.dataset.nkOrigHeader
    if (cur) {
      h.dataset.nkOrigHeader = cur
      delete h.dataset.nkSetText
    }
    return h.dataset.nkOrigHeader || cur
  }

  function getOrigFieldKey(row) {
    const cond = (row.getAttribute("data-condition") || "").trim()
    if (cond) {
      row.dataset.nkOrigKey = cond
      return cond
    }
    const lbl = row.querySelector(".FieldLabel, [class*='FieldLabel_']")
    const tn = lbl ? getDirectTextNode(lbl) : null
    const cur = tn ? tn.nodeValue.trim() : ""
    if (row.dataset.nkOrigKey && cur === row.dataset.nkSetLabel) return row.dataset.nkOrigKey
    if (cur) {
      row.dataset.nkOrigKey = cur
      delete row.dataset.nkSetLabel
    }
    return row.dataset.nkOrigKey || cur
  }

  function getOrigDisplay(disp) {
    const cur = (disp.textContent || "").trim()
    if (disp.dataset.nkOrigVal && cur === disp.dataset.nkSetText) return disp.dataset.nkOrigVal
    if (cur) {
      disp.dataset.nkOrigVal = cur
      delete disp.dataset.nkSetText
    }
    return disp.dataset.nkOrigVal || cur
  }

  function readFieldValue(content, labelPart, exact = false) {
    const needle = labelPart.toLowerCase()
    for (const row of content.querySelectorAll(".Field, [class*='Field_'], .PanelSectionRow")) {
      const origKey = getOrigFieldKey(row).toLowerCase()
      const rowTxt = row.textContent?.toLowerCase() || ""
      const hit = exact
        ? origKey === needle
        : (origKey ? origKey.includes(needle) : rowTxt.includes(needle))
      if (!hit) continue
      // 1. Segmented buttons (most reliable & instant after click)
      const segActive = row.querySelector(".nk-set-seg > button.active")
      if (segActive) return (segActive.dataset.nkOrigVal || segActive.dataset.val || segActive.textContent || "").trim().toLowerCase()
      // 1b. Inline clickable preview cards (Chat Header Style, Game List Style, Context Menu)
      const cwSel = row.querySelector(".nk-cw-grid > .nk-cw-opt.sel")
      if (cwSel) return cwSel.dataset.title || ""
      const plSel = row.querySelector(".nk-pl-grid > .nk-pl-opt.sel")
      if (plSel) return plSel.dataset.style || ""
      const pmSel = row.querySelector(".nk-pm-grid > .nk-pm-opt.sel")
      if (pmSel) return pmSel.dataset.mode || ""
      // 2. Native checkbox / aria-checked toggle
      const checked = row.querySelector("input[type='checkbox']")
      if (checked) return checked.checked ? "yes" : "no"
      const aria = row.querySelector("[aria-checked]")
      if (aria) return aria.getAttribute("aria-checked") === "true" ? "yes" : "no"
      // 3. Steam DialogToggle class fallback
      const toggle = row.querySelector(".DialogToggle_Field, [class*='Toggle']")
      if (toggle) {
        const cls = toggle.className || ""
        return /_Enabled|Checked|Active|On\b/i.test(cls) ? "yes" : "no"
      }
      // 4. Native Dropdown visible display text
      const disp = row.querySelector(".DialogDropDown_CurrentDisplay")
      if (disp) return getOrigDisplay(disp).trim().toLowerCase()
      const dd = row.querySelector(".DialogDropDown, [class*='Dropdown']")
      if (dd) return (dd.dataset.nkOrigVal || dd.textContent || "").trim().toLowerCase()
    }
    return null
  }

  function hasStylesheet(part) {
    const lower = part.toLowerCase()
    for (const s of document.styleSheets) {
      if (s.href && decodeURIComponent(s.href).toLowerCase().includes(lower)) return true
    }
    return false
  }

  function syncMessagesPreview(editor) {
    const content = editor.querySelector(CONTENT)
    if (!content) return
    const dd = editor.querySelector(HEADER_DD)
    const curTab = (activeTabName || dd?.textContent || "").trim().toLowerCase()
    const isChatsTab = normalizeTabKey(curTab) === "Chats"
    const headers = isChatsTab ? content.querySelectorAll(".SettingsDialogSubHeader") : []
    let msgHeader = null
    for (const h of headers) {
      const t = getOrigHeader(h).toLowerCase()
      if (t === "messages" || t === "сообщения") {
        msgHeader = h
        break
      }
    }
    if (!msgHeader) {
      for (const stale of content.querySelectorAll(".nk-set-chat-wrap")) {
        previewCache.set("nk-set-chat-wrap", stale)
        stale.remove()
      }
      for (const stale of content.querySelectorAll(".nk-set-chat-prev")) stale.remove()
      return
    }

    const { me, other } = getChatPreviewPeople()
    const expiredText = pv("msgExpired", "Expired message")
    const inMsgText = other.isTheme ? pv("msgThemeHello", "Hi! I'm NEVKO UI.") : pv("msgFriendHello", "Hi! How do you like the theme?")
    const outMsgText = pv("msgThemeReply", "Looks great!")
    let wrap = content.querySelector(".nk-set-chat-wrap")
    if (!wrap && previewCache.has("nk-set-chat-wrap")) {
      wrap = previewCache.get("nk-set-chat-wrap")
      msgHeader.after(wrap)
    }
    let card = wrap?.querySelector(".nk-set-chat-prev") || content.querySelector(".nk-set-chat-prev")
    if (!card) {
      wrap = el("div", "nk-set-chat-wrap nk-set-inline-prev")
      card = el("div", "nk-set-chat-prev")

      const inRow = el("div", "nk-cp-row incoming")
      const inWrap = el("div", "nk-cp-col")
      const inName = el("div", "nk-cp-name")
      updateNameWithBadge(inName, other)
      const inBub = el("div", "nk-cp-bubble")
      inBub.append(
        el("span", "nk-cp-text", inMsgText),
        el("span", "nk-cp-time", "20:39")
      )
      inWrap.append(inName, inBub)
      inRow.append(makeAvatarNode(other, "nk-cp-av"), inWrap)

      const delRow = el("div", "nk-cp-row incoming deleted")
      const delWrap = el("div", "nk-cp-col")
      const delBub = el("div", "nk-cp-bubble")
      delBub.append(
        el("span", "nk-cp-text", expiredText),
        el("span", "nk-cp-time expired", "20:40")
      )
      delWrap.append(delBub)
      delRow.append(el("div", "nk-cp-av-spacer"), delWrap)

      const outRow = el("div", "nk-cp-row outgoing")
      const outWrap = el("div", "nk-cp-col")
      const outName = el("div", "nk-cp-name")
      updateNameWithBadge(outName, me)
      const outBub = el("div", "nk-cp-bubble out")
      outBub.append(
        el("span", "nk-cp-text", outMsgText),
        el("span", "nk-cp-time", "20:41")
      )
      outWrap.append(outName, outBub)
      outRow.append(makeAvatarNode(me, "nk-cp-av"), outWrap)

      card.append(inRow, delRow, outRow)
      wrap.append(card)
      msgHeader.after(wrap)
    } else {
      if (!wrap) {
        wrap = el("div", "nk-set-chat-wrap nk-set-inline-prev")
        card.before(wrap)
        wrap.append(card)
      }
      // Refresh avatars/names/badges immediately if FriendStore or badges finished loading after first render
      const inAv = card.querySelector(".nk-cp-row.incoming:not(.deleted) .nk-cp-av")
      const inName = card.querySelector(".nk-cp-row.incoming:not(.deleted) .nk-cp-name")
      const inText = card.querySelector(".nk-cp-row.incoming:not(.deleted) .nk-cp-text")
      const delText = card.querySelector(".nk-cp-row.deleted .nk-cp-text")
      const delTime = card.querySelector(".nk-cp-row.deleted .nk-cp-time")
      const outAv = card.querySelector(".nk-cp-row.outgoing .nk-cp-av")
      const outName = card.querySelector(".nk-cp-row.outgoing .nk-cp-name")
      const outText = card.querySelector(".nk-cp-row.outgoing .nk-cp-text")
      if (inAv) updateAvatarNode(inAv, other)
      if (inName) updateNameWithBadge(inName, other)
      if (inText && inText.textContent !== inMsgText) inText.textContent = inMsgText
      if (outText && outText.textContent !== outMsgText) outText.textContent = outMsgText
      if (delText && delText.textContent !== expiredText) delText.textContent = expiredText
      if (delTime) delTime.classList.add("expired")
      if (outAv) updateAvatarNode(outAv, me)
      if (outName) updateNameWithBadge(outName, me)
      // Keep wrap pinned directly under the Messages header after React patches siblings
      if (wrap.previousElementSibling !== msgHeader) msgHeader.after(wrap)
    }

    const sideVal = readFieldValue(content, "my messages side")
    const isRight = sideVal ? sideVal.includes("right") : hasStylesheet("My Messages Right.css")
    const avVal = readFieldValue(content, "chat avatars")
    const showAv = !isRight ? true : (avVal ? avVal === "yes" : !hasStylesheet("Hide Chat Avatars.css"))
    const saveDelVal = readFieldValue(content, "save deleted messages")
    const showDeleted = saveDelVal ? saveDelVal === "yes" : true
    const fadeVal = readFieldValue(content, "faded deleted messages")
    const isFaded = fadeVal ? fadeVal === "yes" : hasStylesheet("Faded Deleted Messages.css")

    card.classList.toggle("my-right", isRight)
    card.classList.toggle("no-avatars", !showAv)
    card.classList.toggle("hide-deleted", !showDeleted)
    card.classList.toggle("fade-deleted", isFaded)
  }

  // Declarative dependency / incompatibility rules between settings.
  // When `when(sourceVal)` is true, `target` is dimmed, click-blocked, and clicking it explains why.
  const DEPENDENCIES = [
    { source: "Hide Friends Tabs", when: v => v === "yes", target: "Default Friends Tab", kind: "enabled" },
    { source: "Chat Header Style", when: v => (v || "").includes("tabs"), target: "Auto Close Chat Tabs", kind: "value", valueLabel: "Tabs" },
    { source: "Chat Header Style", when: v => (v || "").includes("tabs"), target: "Chat Header Background", kind: "value", valueLabel: "Tabs" },
    { source: "Save Deleted Messages", when: v => v === "no", target: "Faded Deleted Messages", kind: "disabled" },
    { source: "Library Side Panel", when: v => (v || "").includes("none"), target: "Hide Side Panel on Game Page", kind: "value", valueLabel: "None" },
    // Game Page Side applies to all layouts (Center, Bar, and Compact)
    { source: "My Messages Side", when: v => (v || "").includes("left"), target: "Chat Avatars", kind: "value", valueLabel: "Left", forceValue: "yes" },
  ]

  function findFieldRow(content, labelPart) {
    const needle = labelPart.toLowerCase()
    const rows = [...content.querySelectorAll(".Field, [class*='Field_'], .PanelSectionRow")]
    for (const row of rows) {
      if (getOrigFieldKey(row).toLowerCase() === needle) return row
    }
    for (const row of rows) {
      const origKey = getOrigFieldKey(row).toLowerCase()
      if (origKey ? origKey.includes(needle) : (row.textContent?.toLowerCase() || "").includes(needle)) return row
    }
    return null
  }

  function formatConflict(rule) {
    const ST = window.NEVKO_SETTINGS_TEXT
    if (ST?.conflict) {
      const msg = ST.conflict(rule.kind, rule.source, rule.valueLabel)
      if (msg) return msg
    }
    const T = window.NEVKO_TEXT
    const pick = (k, fallback) => (T?.pick && T[k] ? T.pick(T[k]) : fallback)
    let tpl
    if (rule.kind === "enabled") tpl = pick("settingsConflictEnabled", 'You enabled “%s” - this setting is incompatible with it')
    else if (rule.kind === "disabled") tpl = pick("settingsConflictDisabled", 'You disabled “%s” - this setting requires it to be enabled')
    else tpl = pick("settingsConflictValue", '“%s” is set to “%v” - this setting is incompatible with it')
    return tpl.replace("%s", rule.source).replace("%v", rule.valueLabel || "")
  }

  let toastTimer = 0
  function showConflictToast(row, message) {
    const modal = row?.closest?.(".MillenniumDesktopSidebar") || document.querySelector(".MillenniumDesktopSidebar")
    const host = modal || document.body
    let toast = document.getElementById("nk-set-conflict-toast")
    if (!toast) {
      toast = el("div", "nk-set-conflict-toast")
      toast.id = "nk-set-conflict-toast"
    }
    if (toast.parentElement !== host) host.append(toast)
    toast.classList.toggle("is-modal-center", !!modal)
    toast.textContent = message
    toast.classList.add("show")
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2600)
  }

  function syncDependencies(editor) {
    const content = editor.querySelector(CONTENT)
    if (!content) return
    // Clear previous locks first so disabling a source unlocks immediately
    for (const row of content.querySelectorAll(".nk-set-locked")) {
      row.classList.remove("nk-set-locked")
      delete row.dataset.nkLockMsg
      delete row.dataset.nkForced
      row.removeAttribute("aria-disabled")
    }
    for (const rule of DEPENDENCIES) {
      const targetRow = findFieldRow(content, rule.target)
      if (!targetRow) continue
      const val = readFieldValue(content, rule.source)
      if (val === null) continue
      if (rule.when(val)) {
        // Auto-switch target to required value (e.g. force Chat Avatars: yes when My Messages Side is Left)
        if (rule.forceValue && readFieldValue(content, rule.target) !== rule.forceValue) {
          const segBtns = [...targetRow.querySelectorAll(".nk-set-seg > button")]
          if (segBtns.length) {
            const match = segBtns.find(b => (b.dataset.nkOrigVal || b.dataset.val || b.textContent).trim().toLowerCase() === rule.forceValue.toLowerCase())
            if (match && !match.classList.contains("active")) {
              const dd = targetRow.querySelector(".DialogDropDown")
              const liveProps = dd ? getDropdownReact(dd) : null
              const seg = targetRow.querySelector(".nk-set-seg")
              if (seg) seg.dataset.nkPicked = match.dataset.val
              for (const b of segBtns) b.classList.toggle("active", b === match)
              if (liveProps?.rgOptions && liveProps?.onChange) {
                const opt = liveProps.rgOptions.find(o => String(o?.label ?? "").trim().toLowerCase() === rule.forceValue.toLowerCase() || String(o?.data ?? "").trim().toLowerCase() === rule.forceValue.toLowerCase())
                if (opt) { liveProps.onChange(opt); markNeedsReload() }
              }
            }
          } else if (targetRow.dataset.nkForced !== rule.forceValue) {
            const toggle = targetRow.querySelector(".DialogToggle_Field, [role='switch'], [aria-checked]")
            if (toggle) {
              targetRow.dataset.nkForced = rule.forceValue
              toggle.click()
              markNeedsReload()
            }
          }
        }
        targetRow.classList.add("nk-set-locked")
        targetRow.dataset.nkLockMsg = formatConflict(rule)
        targetRow.setAttribute("aria-disabled", "true")
      }
    }
  }

  function getDropdownReact(dd) {
    if (!dd) return null
    const fk = Object.keys(dd).find(k => k.startsWith("__reactFiber"))
    if (!fk) return null
    for (let f = dd[fk], i = 0; f && i < 10; f = f.return, i++) {
      const p = f.memoizedProps
      if (Array.isArray(p?.rgOptions) && typeof p?.onChange === "function") return p
    }
    return null
  }

  // Exact live Steam titlebar window button SVGs (viewBox 0 0 256 256, 16x16px inside 32x32px button)
  const WB_MIN_SVG = '<svg viewBox="0 0 256 256" xmlns="http://www.w3.org/2000/svg"><line fill="none" stroke="currentColor" stroke-width="18" stroke-miterlimit="10" x1="24" y1="209.01" x2="232" y2="209.01"/></svg>'
  const WB_MAX_SVG = '<svg viewBox="0 0 256 256" xmlns="http://www.w3.org/2000/svg"><rect x="24" y="42.167" fill="none" stroke="currentColor" stroke-width="18" stroke-miterlimit="10" width="208" height="171.667"/><line fill="none" stroke="currentColor" stroke-width="42" stroke-miterlimit="10" x1="24" y1="54.01" x2="232" y2="54.01"/></svg>'
  const WB_MAP = {
    "000": "None",
    "100": "[Collapse] Only",
    "010": "[Expand] Only",
    "001": "[Close] Only",
    "110": "[Collapse + Expand]",
    "101": "[Collapse + Close]",
    "011": "[Expand + Close]",
    "111": "All",
  }
  const WB_REV = Object.fromEntries(Object.entries(WB_MAP).map(([k, v]) => [v.toLowerCase(), k]))

  function enhanceWindowButtons(editor, row, dd, props) {
    dd.classList.add("nk-set-dd-hidden")
    dd.classList.remove("nk-set-dd-accent")
    const oldSeg = dd.parentElement?.querySelector(":scope > .nk-set-seg")
    if (oldSeg) oldSeg.remove()
    let box = dd.parentElement?.querySelector(":scope > .nk-wb-editor")
    if (!box) {
      box = el("div", "nk-wb-editor")
      const defs = [
        ["c", WB_MIN_SVG, pv("collapse", "Minimize")],
        ["e", WB_MAX_SVG, pv("expand", "Maximize")],
        ["x", CLOSE_SVG, pv("close", "Close")],
      ]
      for (const [key, svg, title] of defs) {
        const b = el("button", "nk-wb-btn")
        b.type = "button"
        b.dataset.wb = key
        b.title = title
        b.innerHTML = svg
        b.addEventListener("click", event => {
          event.stopPropagation()
          const cur = (box.dataset.mask || "000").split("")
          const idx = key === "c" ? 0 : key === "e" ? 1 : 2
          cur[idx] = cur[idx] === "1" ? "0" : "1"
          const nextMask = cur.join("")
          const targetLabel = WB_MAP[nextMask] || "None"
          box.dataset.mask = nextMask
          for (const btn of box.querySelectorAll(".nk-wb-btn")) {
            const i = btn.dataset.wb === "c" ? 0 : btn.dataset.wb === "e" ? 1 : 2
            btn.classList.toggle("off", cur[i] === "1")
          }
          const liveProps = getDropdownReact(dd)
          if (liveProps?.rgOptions && liveProps?.onChange) {
            const opt = liveProps.rgOptions.find(o => String(o?.label ?? "").trim().toLowerCase() === targetLabel.toLowerCase() || String(o?.data ?? "").trim().toLowerCase() === targetLabel.toLowerCase())
            if (opt) { liveProps.onChange(opt); markNeedsReload() }
          }
        })
        box.append(b)
      }
      dd.after(box)
    }
    if (!box.dataset.mask) {
      const disp = dd.querySelector(".DialogDropDown_CurrentDisplay")
      const rawLabel = ((disp ? disp.textContent : dd.textContent) || "").trim().toLowerCase()
      const sel = props?.selectedOption
      const selKey = (sel && typeof sel === "object" ? String(sel.label ?? sel.data ?? "") : String(sel ?? "")).trim().toLowerCase()
      box.dataset.mask = WB_REV[rawLabel] || WB_REV[selKey] || "000"
    }
    const mask = box.dataset.mask
    for (const btn of box.querySelectorAll(".nk-wb-btn")) {
      const i = btn.dataset.wb === "c" ? 0 : btn.dataset.wb === "e" ? 1 : 2
      btn.classList.toggle("off", mask[i] === "1")
    }
  }

  function normalizeGlStyle(raw) {
    const v = String(raw ?? "").trim().toLowerCase()
    if (v.includes("classic")) return "classic"
    if (v.includes("cover") || v.includes("icon")) return "covers"
    if (v.includes("plaque")) return "plaques"
    return ""
  }

  const formatLibHours = mins => {
    const unit = (count, name, digits) => {
      try {
        const lang = window.NEVKO_TEXT?.language?.() || navigator.language || "en"
        return new Intl.NumberFormat(lang, { style: "unit", unit: name, unitDisplay: "short", maximumFractionDigits: digits }).format(count)
      } catch {
        return `${count} ${name === "hour" ? "h" : "min"}`
      }
    }
    return mins >= 60 ? unit(Math.round(mins / 6) / 10, "hour", 1) : (mins > 0 ? unit(mins, "minute", 0) : unit(0, "hour", 0))
  }

  let cachedLibGames = null
  function getLibrarySampleGames() {
    if (cachedLibGames) return cachedLibGames
    const pool = []
    const seen = new Set()
    const sh = window.NEVKO_SHARED || window.opener || window
    const store = sh?.appStore
    // Read real apps from Steam's appStore so we get icon, vertical cover, local header AND local hero banner (matches Library Home.js, no external CDN)
    const apps = store?.allApps || []
    let usedAppStore = false
    for (const app of apps) {
      if (!app?.display_name || app.app_type !== 1 || seen.has(app.display_name)) continue
      seen.add(app.display_name)
      usedAppStore = true
      const mins = app.minutes_playtime_forever || 0
      const hrs = formatLibHours(mins)
      const icon = store?.GetIconURLForApp?.(app) || ""
      const cover = store?.GetCachedVerticalCapsuleURL?.(app)?.[0] || icon
      const plainHeader = `https://steamloopback.host/assets/${app.appid}/header.jpg`
      const header = app.header_filename
        ? `https://steamloopback.host/assets/${app.appid}/${app.header_filename}`
        : plainHeader
      const customHero = store?.GetCustomHeroImageURLs?.(app) || []
      const headerFallbacks = [header, plainHeader, cover, icon].filter(Boolean)
      const heroFallbacks = [
        ...(Array.isArray(customHero) ? customHero : []),
        `https://steamloopback.host/clientassets/libraryhero/${app.appid}/library_hero.jpg`,
        `https://steamloopback.host/assets/${app.appid}/library_hero.jpg`,
        header,
        plainHeader,
        cover,
        icon,
      ].filter(Boolean)
      pool.push({ appid: app.appid, name: app.display_name, hrs, mins, installed: !!app.installed, icon, cover, header, headerFallbacks, heroFallbacks })
    }
    // Fallback to live DOM rows if appStore wasn't ready
    if (!pool.length) {
      for (const row of document.querySelectorAll(".nk-gl-game")) {
        const name = row.querySelector(".nk-gl-name")?.textContent?.trim()
        if (!name || seen.has(name)) continue
        seen.add(name)
        const hrs = row.querySelector(".nk-gl-sub")?.textContent?.trim() || formatLibHours(0)
        const icon = row.querySelector("img.nk-gl-icon")?.src || ""
        pool.push({ name, hrs, mins: 0, installed: !row.classList.contains("off"), icon, cover: icon })
      }
    }
    // Empty library Easter eggs - never cache them so real games appear as soon as appStore finishes loading!
    if (!pool.length) {
      return [
        { name: "No games", hrs: "Buy Gabe a yacht", mins: 0, installed: true, icon: "", isEmpty: true },
        { name: "Half-Life 3", hrs: "Still waiting...", mins: 0, installed: false, icon: "", isEmpty: true },
        { name: "Cake is a lie", hrs: "0.0 h in Aperture", mins: 0, installed: true, icon: "", isEmpty: true },
        { name: "Wallet: safe", hrs: "Until the Summer Sale", mins: 0, installed: true, icon: "", isEmpty: true },
      ]
    }
    const shuffle = arr => {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp
      }
      return arr
    }
    const installedPlayed = shuffle(pool.filter(g => g.installed && g.mins > 0))
    const installedAny = shuffle(pool.filter(g => g.installed))
    const offPlayed = shuffle(pool.filter(g => !g.installed && g.mins > 0))
    const offAny = shuffle(pool.filter(g => !g.installed))
    const restAll = shuffle(pool.slice())

    const picked = []
    const take = candidates => {
      const hit = candidates.find(g => !picked.includes(g))
      if (hit) picked.push(hit)
    }
    // Slot 0: installed game (with playtime preferred)
    take(installedPlayed)
    if (picked.length < 1) take(installedAny)
    if (picked.length < 1) take(restAll)
    // Slot 1: uninstalled game WITH playtime so "Hide Label" visibly reveals playtime in Plaques
    take(offPlayed)
    if (picked.length < 2) take(offAny)
    if (picked.length < 2) take(restAll)
    // Slots 2-7: any other distinct games (for richer Library Home preview side list & recent shelf)
    while (picked.length < 8 && picked.length < pool.length) take(restAll)
    // Only cache once real appStore data (with covers & headers) is loaded
    if (usedAppStore) cachedLibGames = picked
    return picked
  }

  function getLiveNewsSample(limit = 3) {
    try {
      const newsPane = document.querySelectorAll(".nk-lib-pane")[0]
      if (newsPane) {
        const imgs = [...newsPane.querySelectorAll('img[src*="clan.steamstatic"]')]
        const out = []
        const seen = new Set()
        for (const img of imgs) {
          const src = img.src
          if (!src || seen.has(src)) continue
          seen.add(src)
          let c = img.parentElement
          for (let i = 0; i < 4 && c && !c.innerText?.trim(); i++) c = c.parentElement
          if (c?.parentElement && (c.innerText?.trim().length || 0) < 25) c = c.parentElement
          const raw = (c?.innerText || "").trim().replace(/\s+/g, " ")
          const icon = c?.querySelector('img[src*="steamloopback.host/assets/"]')?.src || ""
          out.push({ img: src, title: raw.slice(0, 48) || "Game update", sub: raw.slice(48, 96) || "", icon })
          if (out.length >= limit) return out
        }
      }
    } catch {}
    const games = getLibrarySampleGames()
    return games.slice(0, limit).map(g => ({
      img: g?.header || g?.cover || "",
      title: g?.name || "Game update",
      sub: "Recent update",
      icon: g?.icon || "",
    }))
  }

  function getOnlineFriendsSample(limit = 6) {
    // 1. Prefer reading real game groups & icons straight from the live Library side panel if populated
    try {
      const sh = window.NEVKO_SHARED || window.opener || window
      const fs = sh?.g_FriendsUIApp?.FriendStore
      const store = sh?.appStore
      const liveGameIcons = new Map()
      for (const gh of document.querySelectorAll(".nk-lib-game-head")) {
        const gName = gh.querySelector(".nk-lib-group-name")?.textContent?.trim()
        const gSrc = gh.querySelector("img")?.src || ""
        if (gName && gSrc) liveGameIcons.set(gName.toLowerCase(), gSrc)
      }
      const myId = fs?.self?.accountid
      const mySteamId = toSteamId64(fs?.self)
      const all = fs?.all_friends || []
      const live = all
        .filter(f => {
          if (!f || f === fs?.self) return false
          if (myId && f.accountid && String(f.accountid) === String(myId)) return false
          if (mySteamId && toSteamId64(f) === mySteamId) return false
          return !!(f.persona?.is_ingame || f.persona?.is_online)
        })
        .sort((a, b) => (b.persona?.is_ingame ? 1 : 0) - (a.persona?.is_ingame ? 1 : 0))
        .slice(0, limit)
        .map(f => {
          const game = f.persona?.GetCurrentGameName?.() || ""
          const appid = Number(f.persona?.GetCurrentGamePlayedAppID?.() || f.persona?.m_gameid || 0)
          const app = appid ? store?.GetAppOverviewByAppID?.(appid) : null
          const iconFromStore = app ? (store?.GetIconURLForApp?.(app) || "") : ""
          const iconFromLive = game ? (liveGameIcons.get(game.toLowerCase()) || "") : ""
          const iconFromHash = appid && app?.icon_hash ? `https://shared.steamstatic.com/community_assets/images/apps/${appid}/${app.icon_hash}.jpg` : ""
          return {
            name: f.display_name || f.persona?.m_strPlayerName || "Friend",
            inGame: !!f.persona?.is_ingame,
            away: !!f.persona?.is_awayOrSnooze,
            game,
            gameIcon: iconFromLive || iconFromStore || iconFromHash || "",
            avatar: f.persona?.avatar_url_medium || f.persona?.avatar_url || "",
            frame: f.miniProfileData?.m_strAvatarFrameURL || "",
            appid,
          }
        })
      if (live.length) return live
    } catch {}
    const { other, friends } = getChatPreviewPeople()
    const second = friends.find(f => f && f !== other && (other?.steamid ? f.steamid !== other.steamid : f.name !== other?.name))
    return [
      { name: other?.name || "Friend", inGame: true, away: false, game: "Deadlock", gameIcon: "", avatar: other?.avatar || "", frame: "", appid: 0 },
      { name: second?.name || "Friend 2", inGame: false, away: false, game: "", gameIcon: "", avatar: second?.avatar || "", frame: "", appid: 0 },
    ]
  }

  function syncNotInstalledPreview(content) {
    if (!content) return
    const grid = content.querySelector(".nk-pl-grid")
    if (!grid) return
    const raw = readFieldValue(content, "not installed games", true)
    const val = raw !== null ? raw.toLowerCase() : ""
    const dim = val
      ? val.includes("dim")
      : (hasStylesheet("Dim Not Installed.css") || hasStylesheet("Dim and Hide Not Installed Label.css"))
    const hideLabel = val
      ? val.includes("hide")
      : (getComputedStyle(document.documentElement).getPropertyValue("--nk-gl-off-label").trim() === "hide")
    grid.classList.toggle("ni-dim", dim)
    grid.classList.toggle("ni-hide-label", hideLabel)
    for (const sub of grid.querySelectorAll(".nk-pl-plaque.off .nk-pl-hrs")) {
      const target = hideLabel ? (sub.dataset.hrs || "") : (sub.dataset.notInst || "Not installed")
      if (sub.textContent !== target) sub.textContent = target
    }
  }

  function enhanceGameListStyle(editor, row, dd, props) {
    dd.classList.add("nk-set-dd-hidden")
    dd.classList.remove("nk-set-dd-accent")
    const oldSeg = dd.parentElement?.querySelector(":scope > .nk-set-seg")
    if (oldSeg) oldSeg.remove()
    row.classList.add("nk-gl-style-row")
    let grid = row.querySelector(":scope > .nk-pl-grid")
    const games = getLibrarySampleGames()
    const isEmpty = !!games[0]?.isEmpty
    // Rebuild immediately if earlier render caught empty Easter eggs before appStore finished loading
    if (grid && grid.dataset.nkEmpty === "1" && !isEmpty) {
      grid.remove()
      grid = null
    }
    if (!grid) {
      grid = el("div", "nk-pl-grid")
      grid.dataset.nkEmpty = isEmpty ? "1" : "0"

      const mkSq = (cls, g, useCover = false) => {
        const sq = el("span", cls)
        const src = useCover ? (g?.cover || g?.icon) : g?.icon
        if (src) {
          const img = el("img")
          img.src = src
          img.draggable = false
          sq.append(img)
        }
        return sq
      }

      const makeOpt = (styleKey, optKey, buildBody) => {
        const opt = el("button", "nk-pl-opt")
        opt.type = "button"
        opt.dataset.style = styleKey
        const body = el("div", "nk-pl-body")
        buildBody(body)
        opt.append(body, pvOptEl("div", "nk-pl-lbl", optKey, optKey))
        opt.addEventListener("click", event => {
          event.stopPropagation()
          grid.dataset.nkPicked = styleKey
          window.__nkPickedGlStyle = styleKey
          for (const card of grid.querySelectorAll(".nk-pl-opt")) {
            card.classList.toggle("sel", card.dataset.style === styleKey)
          }
          const liveProps = getDropdownReact(dd)
          if (liveProps?.rgOptions && liveProps?.onChange) {
            const match = liveProps.rgOptions.find(o => {
              const lbl = normalizeGlStyle(o?.label)
              const dat = normalizeGlStyle(o?.data)
              return lbl === styleKey || dat === styleKey
            })
            if (match) { liveProps.onChange(match); markNeedsReload() }
          }
          requestAnimationFrame(() => syncOtherPreviews(editor))
        })
        return opt
      }

      const notInstText = pv("notInstalled", window.NEVKO_TEXT?.pick?.(window.NEVKO_TEXT?.library?.notInstalled) || "Not installed")

      const cOpt = makeOpt("classic", "Classic", body => {
        games.slice(0, 3).forEach((g, idx) => {
          const isOff = idx === 1
          const r = el("div", "nk-pl-classic" + (idx === 0 ? " act" : "") + (isOff ? " off" : ""))
          r.append(mkSq("nk-pl-sq", g), el("span", "nk-pl-c-txt", g.name))
          if (isOff) r.append(pvEl("span", "nk-pl-c-sub", "notInstalled", notInstText))
          body.append(r)
        })
      })

      const pOpt = makeOpt("plaques", "Plaques", body => {
        games.slice(0, 2).forEach((g, idx) => {
          const isOff = idx === 1
          const r = el("div", "nk-pl-plaque" + (idx === 0 ? " act" : "") + (isOff ? " off" : ""))
          const meta = el("div", "nk-pl-meta")
          const hrsEl = el("span", "nk-pl-hrs", isOff ? notInstText : g.hrs)
          if (isOff) {
            hrsEl.dataset.hrs = g.hrs
            hrsEl.dataset.notInst = notInstText
            hrsEl.dataset.nkPv = "notInstalled"
          }
          meta.append(el("span", "nk-pl-title", g.name), hrsEl)
          r.append(mkSq("nk-pl-sq lg", g), meta)
          body.append(r)
        })
      })

      const iOpt = makeOpt("covers", "Covers", body => {
        const ig = el("div", "nk-pl-icons")
        for (let i = 0; i < 4; i++) {
          ig.append(mkSq("nk-pl-ico-sq" + (i === 0 ? " act" : "") + (i === 1 ? " off" : ""), isEmpty ? null : games[i], true))
        }
        body.append(ig)
      })

      grid.append(cOpt, pOpt, iOpt)
      row.append(grid)
    }
    syncNotInstalledPreview(editor.querySelector(CONTENT))
    const disp = dd.querySelector(".DialogDropDown_CurrentDisplay")
    const sel = props?.selectedOption
    const reactStyle =
      normalizeGlStyle(sel && typeof sel === "object" ? (sel.label ?? sel.data) : sel) ||
      normalizeGlStyle(disp ? disp.textContent : dd.textContent) ||
      "plaques"
    if (grid.dataset.nkPicked && grid.dataset.nkPicked === reactStyle) {
      delete grid.dataset.nkPicked
    }
    const activeStyle = grid.dataset.nkPicked || reactStyle
    for (const opt of grid.querySelectorAll(".nk-pl-opt")) {
      opt.classList.toggle("sel", opt.dataset.style === activeStyle)
    }
  }

  function normalizeCwTitle(raw) {
    const v = String(raw ?? "").trim().toLowerCase()
    if (v.includes("tab")) return "tabs"
    if (v.includes("head")) return "header"
    return ""
  }

  function enhanceChatWindowTitle(editor, row, dd, props) {
    dd.classList.add("nk-set-dd-hidden")
    dd.classList.remove("nk-set-dd-accent")
    const oldSeg = dd.parentElement?.querySelector(":scope > .nk-set-seg")
    if (oldSeg) oldSeg.remove()
    row.classList.add("nk-gl-style-row")
    let grid = row.querySelector(":scope > .nk-cw-grid")
    if (!grid) {
      grid = el("div", "nk-cw-grid")
      const { other, friends } = getChatPreviewPeople()

      const makeOpt = (styleKey, optKey, contentNode) => {
        const opt = el("button", `nk-cw-opt ${styleKey}`)
        opt.type = "button"
        opt.dataset.title = styleKey
        opt.append(contentNode, pvOptEl("div", "nk-pl-lbl", optKey, optKey))
        opt.addEventListener("click", event => {
          event.stopPropagation()
          grid.dataset.nkPicked = styleKey
          for (const card of grid.querySelectorAll(".nk-cw-opt")) {
            card.classList.toggle("sel", card.dataset.title === styleKey)
          }
          syncDependencies(editor)
          const liveProps = getDropdownReact(dd)
          if (liveProps?.rgOptions && liveProps?.onChange) {
            const match = liveProps.rgOptions.find(o => {
              const lbl = normalizeCwTitle(o?.label)
              const dat = normalizeCwTitle(o?.data)
              return lbl === styleKey || dat === styleKey
            })
            if (match) { liveProps.onChange(match); markNeedsReload() }
          }
          requestAnimationFrame(() => syncOtherPreviews(editor))
        })
        return opt
      }

      const hBar = el("div", "nk-cw-head")
      const hBg = el("div", "nk-hdr-backdrop")
      const hAv = el("span", "nk-cw-av")
      const hNm = el("span", "nk-cw-name", other.name)
      const hMenuBtn = el("span", "nk-cw-menu-btn")
      hMenuBtn.append(el("span", "nk-ph-ico ico-menu nk-cw-menu"))
      hBar.append(hBg, hAv, hNm, hMenuBtn)

      const tBar = el("div", "nk-cw-tabs")
      for (let i = 0; i < 3; i++) {
        const u = friends[i] || other
        const t = el("span", "nk-cw-tab" + (i === 0 ? " act" : ""))
        const tAv = el("span", "nk-ctab-av")
        const tNm = el("span", "nk-ctab-name", u.name)
        const tClose = el("span", "nk-ph-ico ico-ctab-close")
        t.append(tAv, tNm, tClose)
        tBar.append(t)
      }

      grid.append(makeOpt("header", "Header", hBar), makeOpt("tabs", "Tabs", tBar))
      row.append(grid)
    }
    const disp = dd.querySelector(".DialogDropDown_CurrentDisplay")
    const sel = props?.selectedOption
    const reactStyle =
      normalizeCwTitle(sel && typeof sel === "object" ? (sel.label ?? sel.data) : sel) ||
      normalizeCwTitle(disp ? disp.textContent : dd.textContent) ||
      "header"
    if (grid.dataset.nkPicked && grid.dataset.nkPicked === reactStyle) {
      delete grid.dataset.nkPicked
    }
    const activeStyle = grid.dataset.nkPicked || reactStyle
    for (const opt of grid.querySelectorAll(".nk-cw-opt")) {
      opt.classList.toggle("sel", opt.dataset.title === activeStyle)
    }
  }

  function normalizeContextMenuMode(raw) {
    const v = String(raw ?? "").trim().toLowerCase()
    if (v.includes("legacy")) return "legacy"
    if (v.includes("refresh")) return "refresh"
    return ""
  }

  function enhanceContextMenu(editor, row, dd, props) {
    dd.classList.add("nk-set-dd-hidden")
    dd.classList.remove("nk-set-dd-accent")
    const oldSeg = dd.parentElement?.querySelector(":scope > .nk-set-seg")
    if (oldSeg) oldSeg.remove()
    row.classList.add("nk-gl-style-row")
    let grid = row.querySelector(":scope > .nk-pm-grid")
    if (!grid) {
      grid = el("div", "nk-pm-grid")
      const mkMenu = (mode, optKey) => {
        const opt = el("button", `nk-pm-opt ${mode}`)
        opt.type = "button"
        opt.dataset.mode = mode
        const box = el("div", `nk-pm-box ${mode}`)
        for (const [icoCls, pvKey, fb, active] of [
          ["ico-pm-play", "play", "Play", true],
          ["ico-pm-edit", "manage", "Manage", false],
          ["ico-pm-set", "properties", "Properties...", false],
        ]) {
          const item = el("div", "nk-pm-item" + (active ? " act" : ""))
          item.append(el("span", `nk-ph-ico ${icoCls}`), pvEl("span", "", pvKey, fb))
          box.append(item)
        }
        opt.append(box, pvOptEl("div", "nk-pl-lbl", optKey, optKey))
        opt.addEventListener("click", event => {
          event.stopPropagation()
          grid.dataset.nkPicked = mode
          for (const card of grid.querySelectorAll(".nk-pm-opt")) {
            card.classList.toggle("sel", card.dataset.mode === mode)
          }
          const liveProps = getDropdownReact(dd)
          if (liveProps?.rgOptions && liveProps?.onChange) {
            const match = liveProps.rgOptions.find(o => {
              const lbl = normalizeContextMenuMode(o?.label)
              const dat = normalizeContextMenuMode(o?.data)
              return lbl === mode || dat === mode
            })
            if (match) { liveProps.onChange(match); markNeedsReload() }
          }
          syncOtherPreviews(editor)
          syncDependencies(editor)
        })
        return opt
      }
      grid.append(mkMenu("legacy", "Legacy"), mkMenu("refresh", "Refresh"))
      row.append(grid)
    }
    const disp = dd.querySelector(".DialogDropDown_CurrentDisplay")
    const sel = props?.selectedOption
    const reactMode =
      normalizeContextMenuMode(sel && typeof sel === "object" ? (sel.label ?? sel.data) : sel) ||
      normalizeContextMenuMode(disp ? disp.textContent : dd.textContent) ||
      "refresh"
    if (grid.dataset.nkPicked && grid.dataset.nkPicked === reactMode) {
      delete grid.dataset.nkPicked
    }
    const activeMode = grid.dataset.nkPicked || reactMode
    for (const opt of grid.querySelectorAll(".nk-pm-opt")) {
      opt.classList.toggle("sel", opt.dataset.mode === activeMode)
    }
  }

  function enhanceDropdowns(editor) {
    const content = editor.querySelector(CONTENT)
    if (!content) return
    for (const dd of content.querySelectorAll(".DialogDropDown")) {
      const props = getDropdownReact(dd)
      if (!props) continue
      const row = dd.closest(".Field, [class*='Field_'], .PanelSectionRow")
      const condLower = row ? getOrigFieldKey(row).toLowerCase() : ""
      if (condLower === "window buttons") {
        enhanceWindowButtons(editor, row, dd, props)
        row?.querySelector(":scope > .nk-wb-bar")?.setAttribute("data-nk-owner-tab", "ui personalization")
        continue
      }
      if (condLower === "game list style") {
        enhanceGameListStyle(editor, row, dd, props)
        row?.querySelector(":scope > .nk-pl-grid")?.setAttribute("data-nk-owner-tab", "ui personalization")
        continue
      }
      if (condLower === "chat header style") {
        enhanceChatWindowTitle(editor, row, dd, props)
        row?.querySelector(":scope > .nk-cw-grid")?.setAttribute("data-nk-owner-tab", "chats")
        continue
      }
      if (condLower === "context menu") {
        enhanceContextMenu(editor, row, dd, props)
        row?.querySelector(":scope > .nk-pm-grid")?.setAttribute("data-nk-owner-tab", "ui personalization")
        continue
      }
      // React reuses .Field DOM nodes across tabs - strip any stale custom grid left over from another tab!
      if (row) {
        const stale = row.querySelectorAll(":scope > .nk-pl-grid, :scope > .nk-cw-grid, :scope > .nk-pm-grid, :scope > .nk-wb-bar")
        if (stale.length) {
          for (const s of stale) s.remove()
          row.classList.remove("nk-gl-style-row")
        }
        if (condLower !== "ui font") {
          row.querySelector(":scope > .nk-custom-font-row")?.remove()
          row.classList.remove("nk-custom-font-on")
        }
      }
      const opts = props.rgOptions.filter(o => o && o.label != null && typeof o.label !== "object" && !o.bIsHR)
      const curNode = dd.querySelector(".DialogDropDown_CurrentDisplay")
      const curLabel = (curNode ? getOrigDisplay(curNode) : (dd.dataset.nkOrigVal || dd.textContent || "")).trim().toLowerCase()
      const totalLen = opts.reduce((sum, o) => sum + String(o.label).trim().length, 0)
      const maxLen = opts.length ? Math.max(...opts.map(o => String(o.label).trim().length)) : 0
      const useSeg = opts.length >= 2 && opts.length <= 3 && totalLen <= 28 && maxLen <= 14

      if (useSeg) {
        // Variant A: segmented buttons (0ms React onChange, zero popup flash)
        dd.classList.add("nk-set-dd-hidden")
        dd.classList.remove("nk-set-dd-accent")
        let seg = dd.parentElement?.querySelector(":scope > .nk-set-seg")
        const key = opts.map(o => `${o.data}:${o.label}`).join("|")
        if (!seg || seg.dataset.nkKey !== key) {
          if (seg) seg.remove()
          seg = el("div", "nk-set-seg")
          seg.dataset.nkKey = key
          const ST = window.NEVKO_SETTINGS_TEXT
          for (const opt of opts) {
            const label = String(opt.label).trim()
            const btn = el("button", "", ST ? ST.option(label) : label)
            btn.type = "button"
            btn.dataset.val = String(opt.data ?? label)
            btn.dataset.nkOrigVal = label
            btn.addEventListener("click", event => {
              event.stopPropagation()
              const liveProps = getDropdownReact(dd)
              seg.dataset.nkPicked = btn.dataset.val
              for (const b of seg.querySelectorAll("button")) b.classList.remove("active")
              btn.classList.add("active")
              if (liveProps?.onChange) { liveProps.onChange(opt); markNeedsReload() }
              requestAnimationFrame(() => { syncMessagesPreview(editor); syncOtherPreviews(editor); syncDependencies(editor); applySettingsTranslations(editor) })
              setTimeout(() => { syncMessagesPreview(editor); syncOtherPreviews(editor); syncDependencies(editor); applySettingsTranslations(editor) }, 60)
            })
            seg.append(btn)
          }
          dd.after(seg)
        }
        const rawSel = props.selectedOption
        const selectedData = rawSel && typeof rawSel === "object"
          ? (rawSel.data != null ? String(rawSel.data) : null)
          : (rawSel != null ? String(rawSel) : null)
        // Keep user's clicked value so stale Millennium React props never snap it back when clicking other options
        const picked = seg.dataset.nkPicked ?? null
        if (picked !== null && selectedData === picked) delete seg.dataset.nkPicked
        const targetVal = picked !== null ? picked : selectedData
        const buttons = [...seg.querySelectorAll("button")]
        let matched = false
        for (const btn of buttons) {
          const isMatch = targetVal !== null && btn.dataset.val === targetVal
          btn.classList.toggle("active", isMatch)
          if (isMatch) matched = true
        }
        // Fallback: match by displayed label text (handles Millennium passing labels/indices/objects)
        if (!matched && curLabel) {
          for (const btn of buttons) {
            const lbl = (btn.dataset.nkOrigVal || btn.textContent || "").trim().toLowerCase()
            if (lbl === curLabel) {
              btn.classList.add("active")
              matched = true
              break
            }
          }
        }
        // Final fallback: match props.strDefaultLabel if present
        if (!matched && typeof props.strDefaultLabel === "string") {
          const defLbl = props.strDefaultLabel.trim().toLowerCase()
          for (const btn of buttons) {
            if ((btn.dataset.nkOrigVal || btn.textContent || "").trim().toLowerCase() === defLbl) {
              btn.classList.add("active")
              break
            }
          }
        }
      } else {
        // Variant B (4+ options): compact accent inline value dropdown
        dd.classList.remove("nk-set-dd-hidden")
        dd.classList.add("nk-set-dd-accent")
        const oldSeg = dd.parentElement?.querySelector(":scope > .nk-set-seg")
        if (oldSeg) oldSeg.remove()
      }
      if (row && condLower === "ui font") {
        syncCustomFontInput(row, curLabel)
      }
    }
  }

  const BOOSTY_URL = "https://boosty.to/dotfelixan/single-payment/donation/852455/target?share=target_link"
  const FLUENTY_URL = "https://steambrew.app/fluenty-steam"
  const BOOSTY_ICON_SVG = `<svg role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" width="14" height="14"><path fill="currentColor" d="M2.661 14.337 6.801 0h6.362L11.88 4.444l-0.038 0.077 -3.378 11.733h3.15c-1.321 3.289 -2.35 5.867 -3.086 7.733 -5.816 -0.063 -7.442 -4.228 -6.02 -9.155M8.554 24l7.67 -11.035h-3.25l2.83 -7.073c4.852 0.508 7.137 4.33 5.791 8.952C20.16 19.81 14.344 24 8.68 24h-0.127z"/></svg>`

  function openExternalUrl(url) {
    if (window.SteamClient?.System?.OpenInSystemBrowser) SteamClient.System.OpenInSystemBrowser(url)
    else window.open(url, "_blank")
  }
  function openBoostyUrl() {
    openExternalUrl(BOOSTY_URL)
  }

  function closeSupportersModal(editor) {
    const bg = editor?.querySelector(":scope > .nk-sup-modal-bg:not(.nk-events-modal-bg)")
    if (!bg) return
    if (bg._nkOnKey) document.removeEventListener("keydown", bg._nkOnKey, true)
    bg.remove()
  }

  function getSupportersCopy() {
    const s = window.NEVKO_SETTINGS_TEXT?.supporters?.()
    if (s) return s
    return {
      btn: "Info", title: "Supporter Badges", close: "Close",
      aiNote: "This theme was created mostly with the help of AI (Gemini and Claude). Please make sure to support real human developers too.",
      nonComm: "NEVKO-UI was not made for commercial gain or profit. Support only goes toward further development of this and other projects.",
      t1: ["NEVKO-Chan", "NEVKO-UI Supporter", "~$3"],
      t2: ["Custom", "Your static badge and custom description", "~$11"],
      t3: ["Animated", "Your animated badge and custom description", "~$17"],
      noPerks: "Badges grant no extra features or perks. Purely a token of support, visible only in NEVKO-UI.",
      rateNote: "Approx. converted from 250 / 1 000 / 1 500 RUB.",
      exTip: "Random user badge shown as an example (click to switch)",
      boostyTitle: "What to send",
      previewLbl: "Preview",
      orderLbl: "Send in this order",
      back: "Back",
      copyId: "Copy SteamID",
      copied: "Copied!",
      goBoosty: "Go to Boosty",
      onlineLbl: "Online",
      stepSid: ["Your SteamID64", "To link the badge to your profile"],
      stepSidOnly: ["Your SteamID64", "Nothing else is needed for this badge"],
      stepImg: ["Static image", "PNG / JPG / SVG file or direct link"],
      stepAnim: ["Animated image", "GIF / APNG / WebP file or direct link"],
      stepDesc: ["Badge description", "Short text shown on hover"]
    }
  }

  function getCurrentSteamId() {
    const { me } = getChatPreviewPeople()
    if (me?.steamid) return String(me.steamid)
    for (const w of [window.NEVKO_SHARED, window.opener, window]) {
      try {
        const self = w?.g_FriendsUIApp?.FriendStore?.self
        const sid = toSteamId64(self)
        if (sid) return sid
        if (w?.App?.m_CurrentUser?.strSteamID) return String(w.App.m_CurrentUser.strSteamID)
      } catch {}
    }
    return ""
  }

  async function copyTextWithFallback(text) {
    if (!text) return false
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text)
        return true
      }
    } catch {}
    try {
      const ta = document.createElement("textarea")
      ta.value = text
      ta.style.position = "fixed"
      ta.style.left = "-9999px"
      ta.style.opacity = "0"
      document.body.append(ta)
      ta.select()
      const ok = document.execCommand("copy")
      ta.remove()
      return ok
    } catch {
      return false
    }
  }

  function getCurrentUserPreviewMeta(copy) {
    const { me } = getChatPreviewPeople()
    const self = me?.player
    try { self?.miniProfileData?.EnsureCommunityDataLoaded?.() } catch {}
    const content = document.querySelector(CONTENT)
    const decoVal = content ? readFieldValue(content, "hide avatar frames") : null
    const hideDeco = decoVal !== null ? decoVal === "yes" : hasStylesheet("HAD.css")
    const indVal = content ? (readFieldValue(content, "online indicator") || "") : ""
    const isModern = indVal ? indVal.includes("modern") : hasStylesheet("Modern Status Indicator.css")
    const p = self?.persona
    const game = p?.m_strGameExtraInfo || p?.current_game_name || ""
    const eState = p?.m_ePersonaState
    let stateCls = "online"
    let subText = copy.onlineLbl || "Online"
    if (game) {
      stateCls = "play"
      subText = game
    } else if (eState === 0) {
      stateCls = "offline"
      subText = "Offline"
    }
    return {
      person: hideDeco ? { ...me, frame: "" } : me,
      steamid: getCurrentSteamId(),
      isModern,
      stateCls,
      subText,
      name: me?.name || p?.m_strPlayerName || "You"
    }
  }

  const SUP_RUB = ["250 ₽", "1 000 ₽", "1 500 ₽"]
  const SUP_SKIP_ICONS = new Set(["NEVKO", "MATERIAL_DEV", "CONTRIBUTOR_MATERIAL"])

  function getExampleBadgeIcons() {
    let data = null
    try { data = window.__nevkoBadgesData || window.NEVKO_SHARED?.__nevkoBadgesData || window.opener?.__nevkoBadgesData } catch {}
    if (!data) return []
    if (Array.isArray(data.customIcons) && data.customIcons.length) {
      return data.customIcons.map((val, i) => ({ key: `CUSTOM_${i + 1}`, val }))
    }
    const icons = data.icons
    if (!icons) return []
    const out = []
    for (const [key, val] of Object.entries(icons)) {
      if (SUP_SKIP_ICONS.has(key) || typeof val !== "string" || !val) continue
      out.push({ key, val })
    }
    return out
  }

  function renderBadgeIconInto(node, val) {
    node.innerHTML = ""
    if (val.trim().startsWith("<svg")) {
      node.innerHTML = val
    } else {
      const img = document.createElement("img")
      img.src = val
      img.draggable = false
      img.alt = ""
      node.append(img)
    }
  }

  function makeExampleTipParts(copy) {
    const tipMatch = String(copy.exTip || "").match(/^(.+?)\s*[(（](.+?)[)）]\s*$/)
    return {
      main: tipMatch ? tipMatch[1] : (copy.exTip || ""),
      sub: tipMatch ? (tipMatch[2].charAt(0).toUpperCase() + tipMatch[2].slice(1)) : ""
    }
  }

  function openSupportersModal(editor, initialView = "info") {
    if (!editor) return
    closeSupportersModal(editor)
    const copy = getSupportersCopy()
    const isRu = (window.NEVKO_SETTINGS_TEXT?.lang?.() || document.documentElement.lang || "").toLowerCase().startsWith("ru")
    const examples = getExampleBadgeIcons()
    const state = {
      view: initialView,
      canGoBack: false,
      tier: 0,
      exIdx: examples.length ? Math.floor(Math.random() * examples.length) : 0,
      copyTimer: 0
    }
    const tiers = [
      { key: "t1", data: copy.t1, rub: SUP_RUB[0], ico: "cat" },
      { key: "t2", data: copy.t2, rub: SUP_RUB[1], ico: "custom" },
      { key: "t3", data: copy.t3, rub: SUP_RUB[2], ico: "anim" },
    ]
    const tipParts = makeExampleTipParts(copy)

    const bg = el("div", editor === document.body ? "nk-sup-modal-bg is-global" : "nk-sup-modal-bg")
    const card = el("div", "nk-sup-modal")
    card.setAttribute("role", "dialog")

    function makeCloseBtn() {
      const closeBtn = el("button", "nk-sup-modal-close")
      closeBtn.type = "button"
      closeBtn.setAttribute("aria-label", copy.close)
      closeBtn.addEventListener("click", e => { e.stopPropagation(); closeSupportersModal(editor) })
      return closeBtn
    }

    function renderInfo() {
      card.innerHTML = ""
      card.classList.remove("is-boosty")
      const head = el("div", "nk-sup-modal-head")
      const titleWrap = el("div", "nk-sup-modal-title")
      const hCat = el("span", "nk-sup-cat-ico")
      hCat.setAttribute("aria-hidden", "true")
      hCat.innerHTML = LOGO
      titleWrap.append(hCat, el("span", "", copy.title))
      head.append(titleWrap, makeCloseBtn())

      const body = el("div", "nk-sup-modal-body")
      const note = el("div", "nk-sup-modal-note")
      const fluentyP = el("p", "nk-sup-fluenty-line")
      const fluentyLink = el("a", "nk-sup-inline-link", copy.fluentyLink || "Fluenty")
      fluentyLink.href = FLUENTY_URL
      fluentyLink.addEventListener("click", e => {
        e.preventDefault()
        e.stopPropagation()
        openExternalUrl(FLUENTY_URL)
      })
      fluentyP.append(
        document.createTextNode(copy.fluentyPrefix || "Better yet, support the developer of Millennium and "),
        fluentyLink,
        document.createTextNode(copy.fluentySuffix || ".")
      )
      note.append(el("p", "", copy.aiNote), el("p", "", copy.nonComm), fluentyP)

      const list = el("div", "nk-sup-tier-list")
      for (const tier of tiers) {
        const [name, desc, price] = tier.data || []
        const row = el("div", "nk-sup-tier-row")
        const left = el("div", "nk-sup-tier-left")

        if (tier.ico === "custom" && examples.length) {
          const icoBtn = el("button", "nk-sup-tier-ico-btn")
          icoBtn.type = "button"
          icoBtn.setAttribute("aria-label", copy.exTip || "")
          renderBadgeIconInto(icoBtn, examples[state.exIdx].val)
          const tip = el("span", "nk-sup-ex-tip")
          tip.append(el("span", "nk-sup-ex-tip-main", tipParts.main))
          if (tipParts.sub) tip.append(el("span", "nk-sup-ex-tip-sub", tipParts.sub))
          icoBtn.append(tip)
          icoBtn.addEventListener("click", e => {
            e.preventDefault()
            e.stopPropagation()
            state.exIdx = (state.exIdx + 1) % examples.length
            const tipNode = icoBtn.querySelector(".nk-sup-ex-tip")
            renderBadgeIconInto(icoBtn, examples[state.exIdx].val)
            if (tipNode) icoBtn.append(tipNode)
          })
          left.append(icoBtn)
        } else {
          const ico = el("span", `nk-sup-tier-ico ico-${tier.ico}`)
          ico.setAttribute("aria-hidden", "true")
          if (tier.ico === "cat") ico.innerHTML = LOGO
          left.append(ico)
        }

        const txt = el("div", "nk-sup-tier-txt")
        txt.append(el("span", "nk-sup-tier-name", name || ""), el("span", "nk-sup-tier-desc", desc || ""))
        left.append(txt)

        const priceWrap = el("div", "nk-sup-tier-price-wrap")
        priceWrap.append(el("span", "nk-sup-tier-price", price || ""))
        if (!isRu && price !== tier.rub) {
          priceWrap.append(el("span", "nk-sup-tier-rub", tier.rub))
        }
        row.append(left, priceWrap)
        list.append(row)
      }

      body.append(note, list)

      const foot = el("div", "nk-sup-modal-foot")
      foot.append(el("div", "nk-sup-modal-hint", copy.noPerks))
      const bBtn = el("button", "nk-sup-boosty-btn")
      bBtn.type = "button"
      const bIco = el("span", "nk-sup-boosty-ico")
      bIco.innerHTML = BOOSTY_ICON_SVG
      const bLabel = window.NEVKO_TEXT?.pick ? (window.NEVKO_TEXT.pick(window.NEVKO_TEXT.boostyTooltip) || "Support on Boosty") : "Support on Boosty"
      bBtn.append(bIco, el("span", "", bLabel))
      bBtn.addEventListener("click", e => {
        e.preventDefault()
        e.stopPropagation()
        state.view = "boosty"
        state.canGoBack = true
        renderBoosty()
      })
      foot.append(bBtn)
      card.append(head, body, foot)
    }

    function renderBoosty() {
      card.innerHTML = ""
      card.classList.add("is-boosty")
      const head = el("div", "nk-sup-modal-head")
      const titleWrap = el("div", "nk-sup-modal-title")
      const bHeadIco = el("span", "nk-sup-boosty-ico")
      bHeadIco.setAttribute("aria-hidden", "true")
      bHeadIco.innerHTML = BOOSTY_ICON_SVG
      titleWrap.append(bHeadIco, el("span", "", copy.boostyTitle || "What to send"))
      head.append(titleWrap, makeCloseBtn())

      const body = el("div", "nk-sup-modal-body")

      // 1. Live preview on the current user (authentic Friends List plaque)
      const meta = getCurrentUserPreviewMeta(copy)
      const prevPanel = el("div", "nk-sup-prev-panel")
      prevPanel.classList.toggle("modern-ind", meta.isModern)
      prevPanel.classList.toggle("legacy-ind", !meta.isModern)

      const prevRow = el("div", "nk-sup-prev-user")
      const avBox = el("div", `nk-pu-av nk-sup-prev-av ${meta.person.frame ? "framed" : "plain"}`)
      if (meta.stateCls === "offline") avBox.classList.add("offline")
      updateAvatarNode(avBox, meta.person)
      const dotCls = meta.stateCls === "play" ? "nk-pu-dot playing" : (meta.stateCls === "offline" ? "nk-pu-dot mp-offline" : "nk-pu-dot")
      avBox.append(el("span", dotCls))

      const uMeta = el("div", "nk-sup-prev-meta")
      const nameRow = el("div", "nk-sup-prev-name-row")
      const nameEl = el("span", "nk-sup-prev-name", meta.name)
      const badgeSlot = el("span", "nk-sup-prev-badge-slot")
      nameRow.append(nameEl, badgeSlot)
      const subEl = el("span", `nk-ua-sub ${meta.stateCls === "offline" ? "muted" : meta.stateCls}`, meta.subText)
      uMeta.append(nameRow, subEl)

      prevRow.append(avBox, uMeta)
      prevPanel.append(prevRow)

      // 2. Tier selector (exact NEVKO-UI .nk-set-seg look)
      const seg = el("div", "nk-sup-tier-seg")
      const segBtns = tiers.map((tier, idx) => {
        const [tName, , tPrice] = tier.data || []
        const btn = el("button", "nk-sup-seg-btn")
        btn.type = "button"
        btn.append(el("span", "nk-sup-seg-name", tName || ""))
        const priceLine = (!isRu && tPrice && tPrice !== tier.rub) ? `${tPrice} (${tier.rub})` : (tPrice || tier.rub)
        btn.append(el("span", "nk-sup-seg-price", priceLine))
        btn.addEventListener("click", e => {
          e.preventDefault()
          e.stopPropagation()
          state.tier = idx
          syncBoostyTier()
        })
        seg.append(btn)
        return btn
      })

      // 2-3. Unified tier selector + numbered order panel (flat NEVKO-UI card style)
      const orderPanel = el("div", "nk-sup-order-panel")
      orderPanel.append(seg, el("div", "nk-sup-panel-lbl nk-sup-order-lbl", copy.orderLbl || "Send in this order"))
      const stepsBox = el("div", "nk-sup-step-list")
      orderPanel.append(stepsBox)

      function syncBoostyTier() {
        const tier = tiers[state.tier]
        const [tName, tDesc] = tier.data || []
        segBtns.forEach((b, i) => b.classList.toggle("active", i === state.tier))

        // Update badge next to the current user's name
        badgeSlot.innerHTML = ""
        if (tier.ico === "custom" && examples.length) {
          const bBtn = el("button", "nk-sup-prev-badge-btn")
          bBtn.type = "button"
          bBtn.setAttribute("aria-label", copy.exTip || "")
          renderBadgeIconInto(bBtn, examples[state.exIdx].val)
          const tip = el("span", "nk-sup-ex-tip nk-sup-prev-tip")
          tip.append(el("span", "nk-sup-ex-tip-main", tDesc || tipParts.main))
          if (tipParts.sub) tip.append(el("span", "nk-sup-ex-tip-sub", tipParts.sub))
          bBtn.append(tip)
          bBtn.addEventListener("click", e => {
            e.preventDefault()
            e.stopPropagation()
            state.exIdx = (state.exIdx + 1) % examples.length
            const tipNode = bBtn.querySelector(".nk-sup-ex-tip")
            renderBadgeIconInto(bBtn, examples[state.exIdx].val)
            if (tipNode) bBtn.append(tipNode)
          })
          badgeSlot.append(bBtn)
        } else {
          const badge = el("span", `nk-sup-prev-badge ico-${tier.ico}`)
          if (tier.ico === "cat") badge.innerHTML = LOGO
          const tip = el("span", "nk-sup-ex-tip nk-sup-prev-tip")
          tip.append(el("span", "nk-sup-ex-tip-main", tDesc || tName || ""))
          badge.append(tip)
          badgeSlot.append(badge)
        }

        // Update numbered steps
        stepsBox.innerHTML = ""
        const steps = tier.key === "t1"
          ? [copy.stepSidOnly || ["Your SteamID64", "Nothing else is needed for this badge"]]
          : tier.key === "t2"
            ? [
                copy.stepSid || ["Your SteamID64", "To link the badge to your profile"],
                copy.stepImg || ["Static image", "PNG / JPG / SVG file or direct link"],
                copy.stepDesc || ["Badge description", "Short text shown on hover"]
              ]
            : [
                copy.stepSid || ["Your SteamID64", "To link the badge to your profile"],
                copy.stepAnim || ["Animated image", "GIF / APNG / WebP file or direct link"],
                copy.stepDesc || ["Badge description", "Short text shown on hover"]
              ]
        steps.forEach(([title, sub], i) => {
          const row = el("div", "nk-sup-step-row")
          row.append(el("span", "nk-sup-step-num", String(i + 1)))
          const txt = el("div", "nk-sup-step-txt")
          txt.append(el("span", "nk-sup-step-title", title), el("span", "nk-sup-step-sub", sub))
          row.append(txt)
          stepsBox.append(row)
        })
      }

      syncBoostyTier()
      const warnBox = el("div", "nk-sup-dm-warn")
      const warnTop = el("div", "nk-sup-dm-warn-top")
      const warnIco = el("span", "nk-sup-dm-warn-ico")
      warnIco.setAttribute("aria-hidden", "true")
      warnTop.append(warnIco, el("span", "", copy.dmWarnTitle || "Important"))
      const warnText = el("p", "nk-sup-dm-warn-txt", copy.dmWarnText || "When sending support, please open your direct messages on Boosty so I can contact you if needed. Keep in mind this is a voluntary donation, not a purchase - the badge is a thank-you reward for supporting the project. If you do not send anything and do not reach out, it simply stays a donation.")
      const ackLabel = el("label", "nk-sup-dm-ack")
      const ackChk = el("input", "nk-sup-dm-ack-chk")
      ackChk.type = "checkbox"
      ackLabel.append(ackChk, el("span", "", copy.dmWarnAck || "Got it, I have read and understood everything"))
      warnBox.append(warnTop, warnText, ackLabel)
      body.append(prevPanel, orderPanel, warnBox)

      // 4. Footer
      const foot = el("div", "nk-sup-modal-foot nk-sup-boosty-foot")
      const leftSlot = el("div", "nk-sup-foot-left")
      if (state.canGoBack) {
        const backBtn = el("button", "nk-sup-back-btn")
        backBtn.type = "button"
        backBtn.append(el("span", "nk-sup-back-ico"), el("span", "", copy.back || "Back"))
        backBtn.addEventListener("click", e => {
          e.preventDefault()
          e.stopPropagation()
          state.view = "info"
          renderInfo()
        })
        leftSlot.append(backBtn)
      }

      const rightSlot = el("div", "nk-sup-foot-actions")
      const copyBtn = el("button", "nk-sup-copy-btn")
      copyBtn.type = "button"
      const copyIco = el("span", "nk-sup-copy-ico")
      const copyLbl = el("span", "", copy.copyId || "Copy SteamID")
      copyBtn.append(copyIco, copyLbl)
      copyBtn.addEventListener("click", async e => {
        e.preventDefault()
        e.stopPropagation()
        const sid = getCurrentSteamId()
        const ok = await copyTextWithFallback(sid)
        if (!ok) return
        copyBtn.classList.add("is-copied")
        copyLbl.textContent = copy.copied || "Copied!"
        clearTimeout(state.copyTimer)
        state.copyTimer = setTimeout(() => {
          copyBtn.classList.remove("is-copied")
          copyLbl.textContent = copy.copyId || "Copy SteamID"
        }, 1600)
      })

      const goBtn = el("button", "nk-sup-boosty-btn")
      goBtn.type = "button"
      goBtn.disabled = true
      const goIco = el("span", "nk-sup-boosty-ico")
      goIco.innerHTML = BOOSTY_ICON_SVG
      goBtn.append(goIco, el("span", "", copy.goBoosty || "Go to Boosty"))
      goBtn.addEventListener("click", e => {
        e.preventDefault()
        e.stopPropagation()
        if (goBtn.disabled) return
        openBoostyUrl()
      })
      ackChk.addEventListener("change", () => {
        goBtn.disabled = !ackChk.checked
      })

      rightSlot.append(copyBtn, goBtn)
      foot.append(leftSlot, rightSlot)
      card.append(head, body, foot)
    }

    if (initialView === "boosty") renderBoosty()
    else renderInfo()

    bg.append(card)
    bg.addEventListener("click", e => {
      if (e.target === bg) closeSupportersModal(editor)
    })
    const onKey = e => {
      if (e.key === "Escape") closeSupportersModal(editor)
    }
    bg._nkOnKey = onKey
    document.addEventListener("keydown", onKey, true)
    editor.append(bg)
  }
  window.__nkOpenSupportersModal = view => {
    const ed = document.querySelector(EDITOR)
    const isVisible = ed && ed.offsetWidth > 0 && getComputedStyle(ed).display !== "none"
    openSupportersModal(isVisible ? ed : document.body, view || "boosty")
  }

  function syncSupportersRow(editor, content, isGeneral) {
    syncBadgesOffClass(editor, isGeneral ? content : null)
    if (!isGeneral) {
      for (const stale of content.querySelectorAll(".nk-supporters-row")) stale.remove()
      closeSupportersModal(editor)
      return
    }
    let row = null
    for (const r of content.querySelectorAll(".Field, [class*='Field_'], .PanelSectionRow")) {
      if (getOrigFieldKey(r).toLowerCase() === "badges for contributors") { row = r; break }
    }
    if (!row) return
    row.classList.add("nk-supporters-on")
    const lbl = row.querySelector(".FieldLabel, [class*='FieldLabel_']")
    if (lbl && !lbl.querySelector(":scope > .nk-sup-cat-ico")) {
      const cat = el("span", "nk-sup-cat-ico")
      cat.setAttribute("aria-hidden", "true")
      cat.innerHTML = LOGO
      lbl.prepend(cat)
    }
    if (row.querySelector(":scope > .nk-supporters-row")) return
    const copy = getSupportersCopy()
    const wrap = el("div", "nk-supporters-row")
    wrap.dataset.nkOwnerTab = "general"

    const boostyBtn = el("button", "nk-sup-boosty-btn")
    boostyBtn.type = "button"
    const boostyIco = el("span", "nk-sup-boosty-ico")
    boostyIco.innerHTML = BOOSTY_ICON_SVG
    const boostyLabel = window.NEVKO_TEXT?.pick ? (window.NEVKO_TEXT.pick(window.NEVKO_TEXT.boostyTooltip) || "Support on Boosty") : "Support on Boosty"
    boostyBtn.append(boostyIco, el("span", "", boostyLabel))
    boostyBtn.addEventListener("click", e => { e.preventDefault(); e.stopPropagation(); openSupportersModal(editor, "boosty") })

    const infoBtn = el("button", "nk-sup-info-btn")
    infoBtn.type = "button"
    infoBtn.append(el("span", "nk-sup-info-ico"), el("span", "", copy.btn))
    infoBtn.addEventListener("click", e => { e.preventDefault(); e.stopPropagation(); openSupportersModal(editor, "info") })

    const refreshBtn = el("button", "nk-sup-refresh-btn")
    refreshBtn.type = "button"
    const isRu = /^ru/i.test(window.NEVKO_TEXT?.language?.() || "")
    refreshBtn.title = isRu ? "Сбросить кэш и обновить значки" : "Clear cache and refresh badges"
    refreshBtn.setAttribute("aria-label", refreshBtn.title)
    refreshBtn.append(el("span", "nk-sup-refresh-ico"))
    let refreshBusy = false
    let refreshTimer = 0
    refreshBtn.addEventListener("click", async e => {
      e.preventDefault()
      e.stopPropagation()
      if (refreshBusy) return
      refreshBusy = true
      clearTimeout(refreshTimer)
      refreshBtn.classList.remove("is-done")
      refreshBtn.classList.add("is-loading")
      let ok = false
      try {
        localStorage.removeItem("nevko-badges-remote-v2")
        if (typeof window.__nkRefreshBadges === "function") {
          ok = await window.__nkRefreshBadges()
        } else {
          const res = await fetch(`https://raw.githubusercontent.com/dotFelixan/NEVKO-UI/badges/users/badges.json?t=${Date.now()}`, { cache: "no-store" })
          if (res.ok) {
            const json = await res.json()
            localStorage.setItem("nevko-badges-remote-v2", JSON.stringify({ at: Date.now(), data: json }))
            ok = true
          }
        }
        try { window.opener?.__nkRefreshBadges?.() } catch {}
      } catch {}
      refreshBtn.classList.remove("is-loading")
      if (ok) {
        refreshBtn.classList.add("is-done")
        refreshTimer = setTimeout(() => refreshBtn.classList.remove("is-done"), 1400)
      }
      refreshBusy = false
    })

    wrap.append(boostyBtn, infoBtn, refreshBtn)
    row.append(wrap)
  }

  function syncCustomFontInput(row, curLabel) {
    const isCustom = curLabel === "custom"
    let wrap = row.querySelector(":scope > .nk-custom-font-row")
    if (!isCustom) {
      if (wrap) wrap.remove()
      row.classList.remove("nk-custom-font-on")
      return
    }
    row.classList.add("nk-custom-font-on")
    if (wrap) return
    wrap = el("div", "nk-custom-font-row")
    wrap.dataset.nkOwnerTab = "general"
    const input = el("input", "nk-custom-font-input")
    input.type = "text"
    input.placeholder = pv("customFontPlaceholder", "Font name (e.g. JetBrains Mono, Fira Sans)")
    input.spellcheck = false
    input.autocomplete = "off"
    try { input.value = localStorage.getItem("nk-custom-font") || "" } catch {}
    const hint = pvEl("span", "nk-custom-font-hint", "customFontHint", "System font name or CSS stack")
    const commit = () => {
      try {
        const val = input.value.trim()
        if (val) localStorage.setItem("nk-custom-font", val)
        else localStorage.removeItem("nk-custom-font")
      } catch {}
      window.dispatchEvent(new CustomEvent("nk-custom-font-change"))
    }
    input.addEventListener("input", e => { e.stopPropagation(); commit() })
    input.addEventListener("change", e => { e.stopPropagation(); commit() })
    input.addEventListener("keydown", e => { e.stopPropagation() })
    input.addEventListener("click", e => { e.stopPropagation() })
    wrap.append(input, hint)
    row.append(wrap)
  }

  // Cache detached section preview DOM nodes across tab switches so images & layout re-attach in 0ms with no flicker
  const previewCache = new Map()
  function ensureSectionPreview(content, active, headerNames, cls, buildFn) {
    if (!active) {
      for (const stale of content.querySelectorAll(`.${cls}`)) {
        previewCache.set(cls, stale)
        stale.remove()
      }
      return null
    }
    let header = null
    for (const h of content.querySelectorAll(".SettingsDialogSubHeader")) {
      const t = getOrigHeader(h).toLowerCase()
      if (headerNames.includes(t)) {
        header = h
        break
      }
    }
    if (!header) {
      for (const stale of content.querySelectorAll(`.${cls}`)) {
        previewCache.set(cls, stale)
        stale.remove()
      }
      return null
    }
    let card = content.querySelector(`.${cls}`)
    if (!card && previewCache.has(cls)) {
      card = previewCache.get(cls)
      header.after(card)
    }
    if (!card) {
      card = el("div", `nk-set-inline-prev ${cls}`)
      buildFn(card)
      header.after(card)
    } else if (card.previousElementSibling !== header) {
      header.after(card)
    }
    return card
  }

  function ensureTopPreview(content, active, cls, buildFn) {
    if (!active) {
      for (const stale of content.querySelectorAll(`.${cls}`)) stale.remove()
      return null
    }
    const body = content.querySelector(":scope > .DialogBody") || content
    let card = content.querySelector(`.${cls}`)
    if (!card) {
      card = el("div", `nk-set-inline-prev ${cls}`)
      buildFn(card)
      body.prepend(card)
    } else if (card.parentElement !== body || body.firstElementChild !== card) {
      body.prepend(card)
    }
    return card
  }

  const FUN_CUSTOM_NICKS = [
    "Sus Friend",
    "Not The Impostor",
    "Best Frenemy",
    "The Cake Is Real",
    "Rise and Shine",
    "Test Subject #42",
    "Weighted Cube",
    "Crowbar Enjoyer",
    "G-Man's Intern",
    "Headcrab Pet",
    "Still Alive",
    "Vented Again",
    "Definitely Human",
  ]
  const pickedCustomNick = FUN_CUSTOM_NICKS[Math.floor(Math.random() * FUN_CUSTOM_NICKS.length)]

  let mpWaitTimer = 0
  let mpWaitTries = 0
  function waitForMiniProfile(editor, mpData) {
    if (!mpData || mpData.community_data_ready || mpWaitTimer || mpWaitTries >= 12) return
    mpWaitTries++
    mpWaitTimer = setTimeout(() => {
      mpWaitTimer = 0
      const liveEd = editor?.isConnected ? editor : document.querySelector(EDITOR)
      if (!liveEd) return
      if (mpData.community_data_ready) {
        syncOtherPreviews(liveEd)
      } else {
        waitForMiniProfile(liveEd, mpData)
      }
    }, 350)
  }

  const PREV_ANIM_SRC = /\.(gif|apng|webp)(\?|$)|\/community_assets\/images\/items\/.+\.png(\?|$)/i
  function syncPreviewAnimFreeze(card, active) {
    for (const stale of card.querySelectorAll("canvas.nk-prev-aa-still")) {
      const prev = stale.previousSibling
      if (!active || !prev || prev.tagName !== "IMG" || !PREV_ANIM_SRC.test(prev.currentSrc || prev.src || "")) {
        prev?.classList?.remove?.("nk-prev-aa-img")
        stale.remove()
      }
    }
    if (!active) {
      for (const img of card.querySelectorAll("img.nk-prev-aa-img")) img.classList.remove("nk-prev-aa-img")
      return
    }
    for (const img of card.querySelectorAll(".nk-pu-av img")) {
      const src = img.currentSrc || img.getAttribute("src") || ""
      if (!PREV_ANIM_SRC.test(src)) continue
      const draw = () => {
        if (!img.isConnected || !img.complete || !img.naturalWidth || !img.naturalHeight) return
        const parent = img.parentElement
        if (!parent) return
        let canvas = img.nextSibling?.classList?.contains?.("nk-prev-aa-still") ? img.nextSibling : null
        if (canvas && canvas.dataset.src === src) {
          img.classList.add("nk-prev-aa-img")
          return
        }
        if (!canvas) {
          canvas = document.createElement("canvas")
          canvas.className = "nk-prev-aa-still"
          canvas.setAttribute("aria-hidden", "true")
          img.after(canvas)
        }
        const scale = Math.min(1, 256 / Math.max(img.naturalWidth, img.naturalHeight))
        const w = Math.max(1, Math.round(img.naturalWidth * scale))
        const h = Math.max(1, Math.round(img.naturalHeight * scale))
        if (canvas.width !== w) canvas.width = w
        if (canvas.height !== h) canvas.height = h
        const ctx = canvas.getContext("2d")
        if (!ctx) return
        ctx.imageSmoothingEnabled = true
        ctx.imageSmoothingQuality = "high"
        try {
          ctx.clearRect(0, 0, w, h)
          ctx.drawImage(img, 0, 0, w, h)
        } catch { return }
        canvas.dataset.src = src
        img.classList.add("nk-prev-aa-img")
      }
      if (img.complete && img.naturalWidth > 0) draw()
      else img.addEventListener("load", draw, { once: true })
    }
  }

  function syncOtherPreviews(editor) {
    const content = editor.querySelector(CONTENT)
    if (!content) return
    const dd = editor.querySelector(HEADER_DD)
    const curTab = (activeTabName || dd?.textContent || "").trim().toLowerCase()
    const curKey = normalizeTabKey(curTab)
    const isGeneral = curKey === "General"
    const isUI = curKey === "UI Personalization"
    const isChats = curKey === "Chats"
    const isPrivacy = curKey === "Privacy"
    const { me, other, framed } = getChatPreviewPeople()

    // Remove legacy Main card preview if still in DOM
    for (const old of content.querySelectorAll(".nk-prev-main")) old.remove()

    // 1. General -> Users (Variant A: 3 realistic friend-list plaques)
    const usersCard = ensureSectionPreview(content, isGeneral, ["users", "пользователи"], "nk-prev-users", card => {
      const grid = el("div", "nk-ua-grid")

      // Plaque 1: Current user (Rounding Avatars + Online Indicator Legacy/Modern + Fake Device Status)
      const c1 = el("div", "nk-ua-card")
      const av1 = el("div", "nk-pu-av plain")
      const m1 = el("div", "nk-ua-meta")
      const n1Row = el("div", "nk-ua-name-row")
      const n1 = el("div", "nk-ua-name")
      const devIco = el("span", "nk-dev-ico")
      n1Row.append(n1, devIco)
      m1.append(n1Row, pvEl("div", "nk-ua-sub online", "online", "Online"))
      c1.append(av1, m1)

      // Plaque 2: Friend with custom nickname asterisk (Hide Custom Username Icon -> reveals real Steam persona name)
      const c2 = el("div", "nk-ua-card")
      const av2 = el("div", "nk-pu-av framed")
      const m2 = el("div", "nk-ua-meta")
      const n2 = el("div", "nk-ua-name custom")
      n2.append(el("span", "nk-ua-nick"), el("span", "nk-ua-star", "*"))
      m2.append(n2, pvEl("div", "nk-ua-sub play", "inGame", "In-Game"))
      c2.append(av2, m2)

      // Plaque 3: Group avatar (Rounding Group Avatars)
      const c3 = el("div", "nk-ua-card")
      const av3 = el("div", "nk-pu-av group")
      av3.innerHTML = LOGO
      const m3 = el("div", "nk-ua-meta")
      m3.append(pvEl("div", "nk-ua-name", "group", "Group"), pvEl("div", "nk-ua-sub muted", "members12", "12 members"))
      c3.append(av3, m3)

      grid.append(c1, c2, c3)
      card.append(grid)
    })
    if (usersCard) {
      const plainAv = usersCard.querySelector(".nk-pu-av.plain")
      const framedAv = usersCard.querySelector(".nk-pu-av.framed")
      const n1 = usersCard.querySelector(".nk-ua-card:nth-child(1) .nk-ua-name")
      const n2Nick = usersCard.querySelector(".nk-ua-nick")
      const decoVal = readFieldValue(content, "hide avatar frames")
      const hideDeco = decoVal !== null ? decoVal === "yes" : hasStylesheet("HAD.css")
      if (plainAv) {
        updateAvatarNode(plainAv, { ...me, frame: "" })
        if (!plainAv.querySelector(".nk-pu-dot")) plainAv.append(el("span", "nk-pu-dot"))
      }
      if (framedAv) {
        updateAvatarNode(framedAv, hideDeco ? { ...framed, frame: "" } : framed)
        framedAv.classList.remove("mock-frame")
        if (!framedAv.querySelector(".nk-pu-dot")) framedAv.append(el("span", "nk-pu-dot playing"))
      }
      if (n1) updateNameWithBadge(n1, me)
      const indVal = readFieldValue(content, "online indicator") || ""
      const isModern = indVal ? indVal.includes("modern") : hasStylesheet("Modern Status Indicator.css")
      usersCard.classList.toggle("modern-ind", isModern)
      usersCard.classList.toggle("legacy-ind", !isModern)
      const hideIcon = readFieldValue(content, "hide custom username icon") === "yes"
      usersCard.classList.toggle("hide-star", hideIcon)
      // When Hide Custom Username Icon is on, revert to the friend's real Steam persona name
      if (n2Nick) {
        const p = framed.player
        const realName = p?.persona?.m_strPlayerName || p?.display_name || framed.name
        n2Nick.textContent = hideIcon ? realName : pickedCustomNick
      }
      const devVal = (readFieldValue(content, "fake device status") || "disabled").toLowerCase()
      usersCard.classList.toggle("dev-bp", devVal.includes("big picture"))
      usersCard.classList.toggle("dev-mob", devVal.includes("mobile"))

      const aaRaw = (readFieldValue(content, "animated avatars") || "").toLowerCase()
      const aaMode = aaRaw.includes("off") ? "off"
        : aaRaw.includes("hover") ? "hover"
        : aaRaw.includes("always") ? "always"
        : hasStylesheet("Animated Avatars/Off.css") ? "off"
        : hasStylesheet("Animated Avatars/On Hover.css") ? "hover"
        : "always"
      usersCard.classList.toggle("aa-off", aaMode === "off")
      usersCard.classList.toggle("aa-hover", aaMode === "hover")
      usersCard.classList.toggle("aa-always", aaMode === "always")
      syncPreviewAnimFreeze(usersCard, aaMode !== "always")
    }

    // Remove Fake Device Status preview from Other section as requested
    for (const stale of content.querySelectorAll(".nk-prev-device")) stale.remove()

    // 1a. General -> Contributors: Boosty donate + Info modal sub-row under Badges for Contributors
    syncSupportersRow(editor, content, isGeneral)

    // 1b. General -> General: authentic Steam mini-profile preview card for Relative Last Seen
    const lsCard = ensureSectionPreview(content, isGeneral, ["general", "общие"], "nk-prev-lastseen", card => {
      const mp = el("div", "nk-mp-card")
      const media = el("div", "nk-mp-media")
      const body = el("div", "nk-mp-body")
      const av = el("div", "nk-pu-av plain offline nk-mp-av")
      const meta = el("div", "nk-mp-meta")
      const nm = el("div", "nk-mp-name")
      const st = el("div", "nk-mp-status nk-ls-status")
      meta.append(nm, st)
      body.append(av, meta)

      const foot = el("div", "nk-mp-foot")
      const badgeWrap = el("div", "nk-mp-fbadge")
      const lvlWrap = el("div", "nk-mp-lvl-row")
      foot.append(badgeWrap, lvlWrap)

      mp.append(media, body, foot)
      card.append(mp)
    })
    if (lsCard) {
      const mpData = me.player?.miniProfileData
      try { mpData?.EnsureCommunityDataLoaded?.() } catch {}
      if (mpData && !mpData.community_data_ready) waitForMiniProfile(editor, mpData)
      const comm = mpData?.community_data || mpData?.m_communityData || null
      const av = lsCard.querySelector(".nk-mp-av")
      const nm = lsCard.querySelector(".nk-mp-name")
      const st = lsCard.querySelector(".nk-ls-status")
      const media = lsCard.querySelector(".nk-mp-media")
      const foot = lsCard.querySelector(".nk-mp-foot")
      const badgeWrap = lsCard.querySelector(".nk-mp-fbadge")
      const lvlWrap = lsCard.querySelector(".nk-mp-lvl-row")

      const decoValMp = readFieldValue(content, "hide avatar frames")
      const hideDecoMp = decoValMp !== null ? decoValMp === "yes" : hasStylesheet("HAD.css")
      const frameUrl = hideDecoMp ? "" : (comm?.avatar_frame || me.frame || "")
      if (av) {
        updateAvatarNode(av, { ...me, frame: frameUrl })
        if (!av.querySelector(".nk-pu-dot")) av.append(el("span", "nk-pu-dot mp-offline"))
      }
      const indMp = readFieldValue(content, "online indicator") || ""
      const isModernMp = indMp ? indMp.includes("modern") : hasStylesheet("Modern Status Indicator.css")
      lsCard.classList.toggle("modern-ind", isModernMp)
      lsCard.classList.toggle("legacy-ind", !isModernMp)
      if (nm) updateNameWithBadge(nm, me)

      // Sync Mini-Profile Backgrounds toggle (Show / Hide) + prefer animated video background
      const mpBgVal = (readFieldValue(content, "mini-profile backgrounds") || "").toLowerCase()
      const hideMpBg = mpBgVal ? (mpBgVal.includes("hide") || mpBgVal.includes("скры")) : hasStylesheet("Hide Mini-Profile Backgrounds/Hide.css")
      lsCard.classList.toggle("hide-mp-bg", hideMpBg)

      const readBgFields = p => {
        const pd = p?.player?.miniProfileData
        if (!pd) return null
        try { pd.EnsureCommunityDataLoaded?.() } catch {}
        if (!pd.community_data_ready) waitForMiniProfile(editor, pd)
        const c = pd.community_data || pd.m_communityData || null
        const obj = c?.profile_background || pd.profile_background || null
        if (!obj) return null
        if (typeof obj === "string") return { webm: "", mp4: "", img: obj }
        const webm = obj["video/webm"] || obj.video_webm || obj.movie_webm || ""
        const mp4 = obj["video/mp4"] || obj.video_mp4 || obj.movie_mp4 || ""
        const img = obj.image || obj.image_large || ""
        return (webm || mp4 || img) ? { webm, mp4, img } : null
      }
      let bgPicked = readBgFields(me)
      if (!bgPicked || (!bgPicked.webm && !bgPicked.mp4)) {
        const { other: mpOther, friends: mpFriends } = getChatPreviewPeople()
        for (const cand of [mpOther, ...(mpFriends || [])]) {
          const b = readBgFields(cand)
          if (b && (b.webm || b.mp4)) { bgPicked = b; break }
          if (!bgPicked && b) bgPicked = b
        }
      }
      const webm = bgPicked?.webm || ""
      const mp4 = bgPicked?.mp4 || ""
      const imgBg = bgPicked?.img || ""
      const bgKey = `${hideMpBg ? "off" : "on"}|${webm}|${mp4}|${imgBg}`
      if (media && media.dataset.nkKey !== bgKey) {
        media.dataset.nkKey = bgKey
        media.innerHTML = ""
        media.style.backgroundImage = ""
        if (!hideMpBg) {
          if (webm || mp4) {
            const vid = document.createElement("video")
            vid.autoplay = true
            vid.loop = true
            vid.muted = true
            vid.playsInline = true
            if (webm) {
              const s1 = document.createElement("source")
              s1.src = webm
              s1.type = "video/webm"
              vid.append(s1)
            }
            if (mp4) {
              const s2 = document.createElement("source")
              s2.src = mp4
              s2.type = "video/mp4"
              vid.append(s2)
            }
            media.append(vid)
            vid.play?.().catch(() => {})
          } else if (imgBg) {
            media.style.backgroundImage = `url("${imgBg}")`
          }
        }
      }

      // Real favorite badge + Steam level in footer
      const fav = comm?.favorite_badge || mpData?.player_badge || null
      const lvl = comm?.level ?? mpData?.player_level ?? null
      const hasFoot = !!(fav || lvl != null)
      if (foot) foot.style.display = hasFoot ? "flex" : "none"
      if (badgeWrap) {
        const fk = fav ? `${fav.icon}|${fav.name}` : ""
        if (badgeWrap.dataset.nkKey !== fk) {
          badgeWrap.dataset.nkKey = fk
          badgeWrap.innerHTML = ""
          if (fav?.icon) {
            const bi = el("img")
            bi.src = fav.icon
            bi.draggable = false
            const bt = el("div", "nk-mp-fb-txt")
            bt.append(
              el("span", "nk-mp-fb-name", fav.name || ""),
              el("span", "nk-mp-fb-xp", fav.xp ? pv("xpUnits", "%s XP", fav.xp) : ""),
            )
            badgeWrap.append(bi, bt)
          }
        }
      }
      if (lvlWrap) {
        const lk = lvl != null ? String(lvl) : ""
        if (lvlWrap.dataset.nkKey !== lk) {
          lvlWrap.dataset.nkKey = lk
          lvlWrap.innerHTML = ""
          if (lvl != null) {
            const ring = el("span", `nk-mp-lvl-ring ${comm?.level_class || mpData?.player_level_class || ""}`, String(lvl))
            lvlWrap.append(ring, pvEl("span", "nk-mp-lvl-txt", "steamLevel", "Steam Level"))
          }
        }
      }

      const lsVal = (readFieldValue(content, "friend last seen") || "exact time").toLowerCase()
      const tfVal = (readFieldValue(content, "time format") || "24h").toLowerCase()
      const sampleTime = tfVal.includes("12") ? "2:00 PM" : "14:00"
      const isExact = !lsVal.includes("disable")
      const T = window.NEVKO_TEXT
      const exactTxt = T?.pick && T.lastSeenPrefix && T.lastSeenToday
        ? `${T.pick(T.lastSeenPrefix)} ${T.pick(T.lastSeenToday)} ${sampleTime}`
        : `${pv("lastPlayed", "Last seen")}: ${pv("today", "Today")} ${sampleTime}`
      const offTxt = pv("lastOnlineAgo", "Last online: 3 hrs ago")
      if (st) st.textContent = isExact ? exactTxt : offTxt
    }

    // 2. UI Personalization -> Left Header (Main buttons) & Right Header (Account / Extras)
    const STEAM_MODES_SVG = '<svg viewBox="0 0 20 20" fill="currentColor"><path d="M 18.8891 3.1665 H 1.11133 V 14.7776 H 5.88911 L 5.00022 17.9443 H 15.0002 L 14.1113 14.7776 H 18.8891 V 3.1665 Z M 16.6669 12.6665 H 3.33355 V 5.27762 H 16.6669 V 12.6665 Z"/></svg>'
    const mkIco = cls => el("span", `nk-ph-ico ${cls}`)
    const mkNav = (id, label) => {
      const p = el("span", `nk-ph-pill nav-${id}`)
      p.append(mkIco(`ico-${id}`), el("span", "nk-ph-p-txt", label))
      return p
    }

    // Combined Header preview inside UI Personalization -> Header (single row + drag-to-reorder & right-click hide/show)
    const HDR_ORDER_KEY = "nk-header-main-order"
    const HDR_HIDDEN_KEY = "nk-header-main-hidden"
    const HDR_RIGHT_ORDER_KEY = "nk-header-right-order"
    const HDR_RIGHT_HIDDEN_KEY = "nk-header-right-hidden"
    const HDR_BASE = ["store", "library", "community", "profile"]
    const HDR_LEFT_DRAG = ["arrL", "store", "library", "community", "profile", "arrR"]
    const HDR_DEF_ORDER = ["arrL", "library", "store", "community", "profile", "arrR"]
    const HDR_DEF_HIDDEN = ["profile"]
    const HDR_RIGHT_DRAG = ["add", "modes", "downloads", "friends", "news", "notif", "acc"]
    const HDR_DEF_RIGHT_ORDER = ["add", "modes", "downloads", "friends", "news", "notif", "acc"]
    const HDR_DEF_RIGHT_HIDDEN = ["modes", "news"]
    const normalizeHdrRightOrder = raw => {
      const order = raw.filter(id => HDR_RIGHT_DRAG.includes(id))
      for (const id of HDR_RIGHT_DRAG) {
        if (order.includes(id)) continue
        if (id === "news") {
          const notifIdx = order.indexOf("notif")
          if (notifIdx !== -1) { order.splice(notifIdx, 0, id); continue }
        }
        order.push(id)
      }
      return order
    }
    const START_PAGE_MAP = {
      store: "store",
      library: "library",
      community: "community",
      profile: "friendactivity",
    }
    const START_PAGE_REV = {
      store: "store",
      library: "library",
      community: "community",
      friendactivity: "profile",
      news: "library",
    }
    const HDR_STARTUP_KEY = "nk-header-startup-page"
    const getSharedWin = () => window.NEVKO_SHARED || window.opener || window
    let pendingStartupId = ""
    let pendingStartupUntil = 0
    const readStartPage = () => {
      if (pendingStartupId && Date.now() < pendingStartupUntil) return pendingStartupId
      try {
        const raw = getSharedWin()?.settingsStore?.m_ClientSettings?.start_page
        if (raw) return START_PAGE_REV[String(raw).toLowerCase()] || "library"
      } catch {}
      try {
        const local = localStorage.getItem(HDR_STARTUP_KEY)
        if (local && HDR_BASE.includes(local)) return local
      } catch {}
      return "library"
    }
    const writeStartPage = (id, onSynced) => {
      const val = START_PAGE_MAP[id]
      if (!val) return
      pendingStartupId = id
      pendingStartupUntil = Date.now() + 600
      let applied = false
      try {
        const sh = getSharedWin()
        const entry = sh?.settingsStore?.GetClientSetting?.("start_page")
        const setter = Array.isArray(entry) ? entry[1] : null
        if (typeof setter === "function") {
          const ret = setter(val)
          applied = true
          if (ret && typeof ret.then === "function") {
            ret.then(() => { pendingStartupUntil = 0; onSynced?.() }).catch(() => { pendingStartupUntil = 0; onSynced?.() })
          }
        }
      } catch {}
      try { localStorage.setItem(HDR_STARTUP_KEY, id) } catch {}
      if (applied) {
        setTimeout(() => { pendingStartupUntil = 0; onSynced?.() }, 250)
      } else {
        pendingStartupUntil = 0
      }
    }
    const readHdrList = (k, fb) => {
      try {
        const raw = localStorage.getItem(k)
        const p = raw ? JSON.parse(raw) : fb
        return Array.isArray(p) ? p : fb
      } catch { return fb }
    }
    const saveHdrLayout = (order, hidden) => {
      try {
        localStorage.setItem(HDR_ORDER_KEY, JSON.stringify(order))
        localStorage.setItem(HDR_HIDDEN_KEY, JSON.stringify(hidden))
      } catch {}
      markNeedsReload()
      window.dispatchEvent(new CustomEvent("nk-header-layout-change"))
    }
    const saveHdrRightHidden = hidden => {
      try { localStorage.setItem(HDR_RIGHT_HIDDEN_KEY, JSON.stringify(hidden)) } catch {}
      markNeedsReload()
      window.dispatchEvent(new CustomEvent("nk-header-layout-change"))
    }
    const saveHdrRightOrder = order => {
      try { localStorage.setItem(HDR_RIGHT_ORDER_KEY, JSON.stringify(order)) } catch {}
      markNeedsReload()
      window.dispatchEvent(new CustomEvent("nk-header-layout-change"))
    }
    const applyHdrRightPreview = rightRow => {
      if (!rightRow) return
      const order = normalizeHdrRightOrder(readHdrList(HDR_RIGHT_ORDER_KEY, HDR_DEF_RIGHT_ORDER))
      const hidden = new Set(readHdrList(HDR_RIGHT_HIDDEN_KEY, HDR_DEF_RIGHT_HIDDEN))
      for (const item of rightRow.querySelectorAll("[data-right-id]")) {
        const id = item.dataset.rightId
        item.style.order = String(order.indexOf(id) + 1)
        item.classList.toggle("is-hidden", id === "modes" || id === "add" || id === "news" ? hidden.has(id) : false)
      }
    }
    const applyHdrPreviewLayout = leftGroup => {
      if (!leftGroup) return
      const order = readHdrList(HDR_ORDER_KEY, HDR_DEF_ORDER).filter(id => HDR_LEFT_DRAG.includes(id))
      for (const id of HDR_LEFT_DRAG) if (!order.includes(id)) order.push(id)
      const hidden = new Set(readHdrList(HDR_HIDDEN_KEY, HDR_DEF_HIDDEN).filter(id => HDR_LEFT_DRAG.includes(id)))
      const startupId = readStartPage()
      for (const item of leftGroup.querySelectorAll("[data-left-id]")) {
        const id = item.dataset.leftId
        item.style.order = String(order.indexOf(id) + 1)
        item.classList.toggle("is-hidden", hidden.has(id))
        if (HDR_BASE.includes(id)) {
          item.classList.toggle("is-startup", id === startupId)
          item.title = id === startupId
            ? pv("ttStartup", "Default startup window · Drag to reorder · Right-click to hide / show")
            : pv("ttReorderStartup", "Drag to reorder · Right-click to hide / show · Double-click to set as startup window")
        } else {
          item.title = pv("ttReorderHide", "Drag to reorder · Right-click to hide / show")
        }
      }
    }
    const bindHdrDragGroup = (container, itemSel, idAttr, getOrder, saveOrder, onUpdate) => {
      let dragState = null
      const clearUi = () => {
        for (const elItem of container.querySelectorAll(itemSel)) elItem.classList.remove("dragging", "drop-over")
        if (dragState?.ghost) dragState.ghost.remove()
        document.body.classList.remove("nk-hdr-dragging", "nk-hdr-drag-blocked")
      }
      container.addEventListener("pointerdown", event => {
        if (event.button !== 0) return
        const item = event.target?.closest?.(itemSel)
        if (!item || !container.contains(item)) return
        // Snapshot all rects ONCE on pointerdown (zero getBoundingClientRect reflows during pointermove!)
        const itemRect = item.getBoundingClientRect()
        const cRect = container.getBoundingClientRect()
        const items = [...container.querySelectorAll(itemSel)]
        const itemBoxes = items.map(elItem => {
          const r = elItem.getBoundingClientRect()
          return { id: elItem.dataset[idAttr], el: elItem, left: r.left, right: r.right, top: r.top - 12, bottom: r.bottom + 12 }
        })
        dragState = {
          id: item.dataset[idAttr],
          item,
          startX: event.clientX,
          startY: event.clientY,
          offX: event.clientX - itemRect.left,
          offY: event.clientY - itemRect.top,
          width: itemRect.width,
          height: itemRect.height,
          cRect,
          itemBoxes,
          active: false,
          ghost: null,
          targetId: null,
          rafId: 0,
          lastX: event.clientX,
          lastY: event.clientY,
        }
        const renderMove = () => {
          if (!dragState || !dragState.active) return
          dragState.rafId = 0
          const cx = dragState.lastX
          const cy = dragState.lastY
          if (dragState.ghost) {
            dragState.ghost.style.transform = `translate3d(${cx - dragState.offX}px, ${cy - dragState.offY}px, 0) scale(1.04)`
          }
          const cr = dragState.cRect
          const outside = cx < cr.left - 8 || cx > cr.right + 8 || cy < cr.top - 24 || cy > cr.bottom + 24
          document.body.classList.toggle("nk-hdr-drag-blocked", outside)
          dragState.ghost?.classList.toggle("blocked", outside)

          const under = outside ? null : dragState.itemBoxes.find(b => b.id !== dragState.id && cx >= b.left && cx <= b.right && cy >= b.top && cy <= b.bottom)
          const tId = under ? under.id : null
          if (tId !== dragState.targetId) {
            dragState.targetId = tId
            for (const b of dragState.itemBoxes) b.el.classList.toggle("drop-over", b.id === tId)
          }
        }
        const onMove = ev => {
          if (!dragState) return
          dragState.lastX = ev.clientX
          dragState.lastY = ev.clientY
          if (!dragState.active && Math.hypot(ev.clientX - dragState.startX, ev.clientY - dragState.startY) > 2) {
            dragState.active = true
            dragState.item.classList.add("dragging")
            const ghost = dragState.item.cloneNode(true)
            ghost.classList.remove("dragging", "drop-over", "is-hidden")
            ghost.classList.add("nk-hdr-drag-ghost")
            ghost.style.width = `${Math.round(dragState.width)}px`
            ghost.style.height = `${Math.round(dragState.height)}px`
            const x = ev.clientX - dragState.offX
            const y = ev.clientY - dragState.offY
            const hdrRow = container.closest(".nk-prev-hdr-row")
            if (hdrRow) {
              const wrap = el("div", container.className + " nk-hdr-drag-ghost-wrap")
              if (container.classList.contains("nk-ph-nav")) {
                const leftPar = container.closest(".nk-prev-hdr-left")
                if (leftPar) wrap.className = leftPar.className + " nk-hdr-drag-ghost-wrap"
              }
              wrap.style.transform = `translate3d(${x}px, ${y}px, 0) scale(1.04)`
              wrap.append(ghost)
              document.body.append(wrap)
              dragState.ghost = wrap
            } else {
              ghost.style.transform = `translate3d(${x}px, ${y}px, 0) scale(1.04)`
              document.body.append(ghost)
              dragState.ghost = ghost
            }
            document.body.classList.add("nk-hdr-dragging")
          }
          if (dragState.active && !dragState.rafId) {
            dragState.rafId = requestAnimationFrame(renderMove)
          }
        }
        const onUp = () => {
          window.removeEventListener("pointermove", onMove, true)
          window.removeEventListener("pointerup", onUp, true)
          window.removeEventListener("pointercancel", onUp, true)
          if (dragState?.rafId) cancelAnimationFrame(dragState.rafId)
          if (dragState?.active && dragState.targetId) {
            const order = getOrder()
            const fromIdx = order.indexOf(dragState.id)
            const toIdx = order.indexOf(dragState.targetId)
            if (fromIdx >= 0 && toIdx >= 0) {
              order.splice(fromIdx, 1)
              order.splice(toIdx, 0, dragState.id)
              saveOrder(order)
              onUpdate()
            }
          }
          clearUi()
          dragState = null
        }
        window.addEventListener("pointermove", onMove, true)
        window.addEventListener("pointerup", onUp, true)
        window.addEventListener("pointercancel", onUp, true)
      })
    }

    const hdrCard = ensureSectionPreview(content, isUI, ["header", "шапка"], "nk-prev-hdr", card => {
      const STEAM_ARROW_SVG = '<svg viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path fill="currentColor" d="M9.75467 6.5L5.56047 2.43952C5.56047 2.43952 5.68487 1.26955 6.27511 0.70555C6.86535 0.141549 8 -3.49691e-07 8 -3.49691e-07C8 -3.49691e-07 16.0009 7.08692 16 8C15.9991 8.91308 8 16 8 16C8 16 6.87982 15.8258 6.27511 15.2535C5.6704 14.6812 5.56047 13.5605 5.56047 13.5605L9.75462 9.5L0.677395 9.5C0.677395 9.5 3.49692e-07 9 3.49691e-07 8C3.4969e-07 7 0.677395 6.5 0.677395 6.5L9.75467 6.5Z"/></svg>'
      const row = el("div", "nk-prev-hdr-row")
      const leftRow = el("div", "nk-prev-hdr-left")
      const steamBtn = el("span", "nk-ph-pill nav-steam")
      const sLogo = el("span", "nk-ph-ico ico-steam")
      steamBtn.append(sLogo, el("span", "nk-ph-steam-txt", "Steam"))
      const navGroup = el("div", "nk-ph-nav")
      const arrL = el("span", "nk-ph-arrow left")
      arrL.dataset.leftId = "arrL"
      arrL.innerHTML = STEAM_ARROW_SVG
      navGroup.append(arrL)
      for (const [id, pvKey, fb] of [["store", "store", "Store"], ["library", "library", "Library"], ["community", "community", "Community"], ["profile", "profile", "Profile"]]) {
        const pill = el("span", `nk-ph-pill nav-${id}`)
        pill.append(mkIco(`ico-${id}`), pvEl("span", "nk-ph-p-txt", pvKey, fb))
        pill.dataset.navId = id
        pill.dataset.leftId = id
        navGroup.append(pill)
      }
      const arrR = el("span", "nk-ph-arrow right")
      arrR.dataset.leftId = "arrR"
      arrR.innerHTML = STEAM_ARROW_SVG
      navGroup.append(arrR)
      leftRow.append(steamBtn, navGroup)

      const divider = el("span", "nk-prev-hdr-divider")
      divider.title = pv("hdrDividerTip", "Left and right buttons stay on their own side")
      divider.append(el("span", "nk-prev-hdr-dot"), el("span", "nk-prev-hdr-dot"), el("span", "nk-prev-hdr-dot"))

      const rightRow = el("div", "nk-prev-hdr-right")
      const extras = el("div", "nk-ph-extras")
      const addBtn = el("span", "nk-ph-btn square add")
      addBtn.dataset.rightId = "add"
      addBtn.title = pv("ttReorderHide", "Drag to reorder · Right-click to hide / show")
      addBtn.append(mkIco("ico-gs-add"))
      const modes = el("span", "nk-ph-btn square modes")
      modes.dataset.rightId = "modes"
      modes.title = pv("ttReorderHide", "Drag to reorder · Right-click to hide / show")
      modes.append(mkIco("ico-gs-gamepad"))
      const dl = el("span", "nk-ph-btn downloads")
      dl.dataset.rightId = "downloads"
      dl.title = pv("ttDlMode", "Drag to reorder · Right-click to switch normal / compact")
      dl.append(mkIco("ico-gs-downloads"), pvEl("span", "nk-ph-dl-txt", "downloads", "Downloads"))
      const friends = el("span", "nk-ph-btn friends")
      friends.dataset.rightId = "friends"
      friends.title = pv("ttReorder", "Drag to reorder")
      friends.append(mkIco("ico-gs-friends"))
      const newsBtn = el("span", "nk-ph-btn news")
      newsBtn.dataset.rightId = "news"
      newsBtn.title = pv("ttReorderHide", "Drag to reorder · Right-click to hide / show")
      newsBtn.append(mkIco("ico-gs-news"))
      const notif = el("span", "nk-ph-btn notif")
      notif.dataset.rightId = "notif"
      notif.title = pv("ttReorder", "Drag to reorder")
      notif.append(mkIco("ico-gs-notif"))
      extras.append(addBtn, modes, dl, friends, newsBtn, notif)

      const acc = el("div", "nk-ph-acc")
      acc.dataset.rightId = "acc"
      acc.title = pv("ttReorder", "Drag to reorder")
      const accAv = el("div", "nk-ph-acc-av")
      const accName = el("span", "nk-ph-acc-name")
      const accChevron = el("span", "nk-ph-ico ico-arrow-down")
      const accBal = el("span", "nk-ph-acc-bal", "2,00₸")
      acc.append(accAv, accName, accChevron, accBal)
      rightRow.append(extras, acc)

      row.append(leftRow, divider, rightRow)
      const hint = el("div", "nk-prev-hdr-hint")
      const chipDrag = el("span", "nk-prev-hdr-chip")
      chipDrag.append(el("span", "nk-ph-ico ico-hint-reorder"), pvEl("span", "", "hintDragReorder", "Drag - reorder"))
      const chipRmb = el("span", "nk-prev-hdr-chip")
      chipRmb.append(el("span", "nk-ph-ico ico-hint-mouse"), pvEl("span", "", "hintRmbHide", "Right-click - hide / mode"))
      const chipDbl = el("span", "nk-prev-hdr-chip")
      chipDbl.append(el("span", "nk-ph-ico ico-hint-home"), pvEl("span", "", "hintDblStartup", "Double-click - startup"))
      const resetBtn = el("button", "nk-prev-hdr-chip nk-prev-hdr-reset")
      resetBtn.type = "button"
      const resetLbl = el("span", "", window.NEVKO_SETTINGS_TEXT?.color?.("reset") || "Reset")
      resetBtn.append(el("span", "nk-ph-ico ico-hint-reset"), resetLbl)
      const sameArr = (a, b) => a.length === b.length && a.every((v, i) => v === b[i])
      const syncHdrResetState = () => {
        const lOrd = readHdrList(HDR_ORDER_KEY, HDR_DEF_ORDER).filter(id => HDR_LEFT_DRAG.includes(id))
        for (const id of HDR_LEFT_DRAG) if (!lOrd.includes(id)) lOrd.push(id)
        const lHid = readHdrList(HDR_HIDDEN_KEY, HDR_DEF_HIDDEN).filter(id => HDR_LEFT_DRAG.includes(id))
        const rOrd = normalizeHdrRightOrder(readHdrList(HDR_RIGHT_ORDER_KEY, HDR_DEF_RIGHT_ORDER))
        const rHid = readHdrList(HDR_RIGHT_HIDDEN_KEY, HDR_DEF_RIGHT_HIDDEN).filter(id => HDR_RIGHT_DRAG.includes(id))
        const isDef =
          sameArr(lOrd, HDR_DEF_ORDER) &&
          sameArr([...lHid].sort(), [...HDR_DEF_HIDDEN].sort()) &&
          sameArr(rOrd, HDR_DEF_RIGHT_ORDER) &&
          sameArr([...rHid].sort(), [...HDR_DEF_RIGHT_HIDDEN].sort()) &&
          readStartPage() === "library"
        resetBtn.classList.toggle("is-default", isDef)
        const txt = window.NEVKO_SETTINGS_TEXT?.color?.("reset") || "Reset"
        if (resetLbl.textContent !== txt) resetLbl.textContent = txt
      }
      card._nkSyncReset = syncHdrResetState
      resetBtn.addEventListener("click", event => {
        event.preventDefault()
        event.stopPropagation()
        saveHdrLayout([...HDR_DEF_ORDER], [...HDR_DEF_HIDDEN])
        saveHdrRightOrder([...HDR_DEF_RIGHT_ORDER])
        saveHdrRightHidden([...HDR_DEF_RIGHT_HIDDEN])
        writeStartPage("library", () => {
          applyHdrPreviewLayout(navGroup)
          syncHdrResetState()
        })
        applyHdrPreviewLayout(navGroup)
        applyHdrRightPreview(rightRow)
        syncHdrResetState()
        card._nkSyncWrap?.()
      })
      hint.append(chipDrag, chipRmb, chipDbl)
      card._nkResetBtn = resetBtn
      card.append(row, hint)

      // Separate left & right drag-and-drop groups (buttons stay on their own side)
      bindHdrDragGroup(
        navGroup,
        "[data-left-id]",
        "leftId",
        () => {
          const ord = readHdrList(HDR_ORDER_KEY, HDR_DEF_ORDER).filter(id => HDR_LEFT_DRAG.includes(id))
          for (const id of HDR_LEFT_DRAG) if (!ord.includes(id)) ord.push(id)
          return ord
        },
        nextOrd => {
          const hidden = readHdrList(HDR_HIDDEN_KEY, HDR_DEF_HIDDEN).filter(id => HDR_LEFT_DRAG.includes(id))
          saveHdrLayout(nextOrd, hidden)
        },
        () => { applyHdrPreviewLayout(navGroup); card._nkSyncReset?.() }
      )
      bindHdrDragGroup(
        rightRow,
        "[data-right-id]",
        "rightId",
        () => normalizeHdrRightOrder(readHdrList(HDR_RIGHT_ORDER_KEY, HDR_DEF_RIGHT_ORDER)),
        nextOrd => saveHdrRightOrder(nextOrd),
        () => { applyHdrRightPreview(rightRow); card._nkSyncReset?.() }
      )
      navGroup.addEventListener("dblclick", event => {
        const pill = event.target?.closest?.(".nk-ph-pill[data-nav-id]")
        if (!pill) return
        event.preventDefault()
        event.stopPropagation()
        const id = pill.dataset.navId
        writeStartPage(id, () => { applyHdrPreviewLayout(navGroup); card._nkSyncReset?.() })
        applyHdrPreviewLayout(navGroup)
        card._nkSyncReset?.()
      })
      navGroup.addEventListener("contextmenu", event => {
        const item = event.target?.closest?.("[data-left-id]")
        if (!item) return
        event.preventDefault()
        event.stopPropagation()
        const id = item.dataset.leftId
        const order = readHdrList(HDR_ORDER_KEY, HDR_DEF_ORDER).filter(x => HDR_LEFT_DRAG.includes(x))
        for (const x of HDR_LEFT_DRAG) if (!order.includes(x)) order.push(x)
        const hidden = new Set(readHdrList(HDR_HIDDEN_KEY, HDR_DEF_HIDDEN).filter(x => HDR_LEFT_DRAG.includes(x)))
        if (hidden.has(id)) hidden.delete(id)
        else hidden.add(id)
        saveHdrLayout(order, [...hidden])
        applyHdrPreviewLayout(navGroup)
        card._nkSyncReset?.()
      })
      applyHdrPreviewLayout(navGroup)
      applyHdrRightPreview(rightRow)

      // Right-click controls for Add Game, Steam Modes, News (hide/show), and Downloads (normal / compact)
      rightRow.addEventListener("contextmenu", event => {
        const modesEl = event.target?.closest?.(".nk-ph-btn.modes")
        const addEl = event.target?.closest?.(".nk-ph-btn.add")
        const newsEl = event.target?.closest?.(".nk-ph-btn.news")
        const dlEl = event.target?.closest?.(".nk-ph-btn.downloads")
        if (modesEl || addEl || newsEl) {
          event.preventDefault()
          event.stopPropagation()
          const key = modesEl ? "modes" : addEl ? "add" : "news"
          const hidden = new Set(readHdrList(HDR_RIGHT_HIDDEN_KEY, HDR_DEF_RIGHT_HIDDEN))
          if (hidden.has(key)) hidden.delete(key)
          else hidden.add(key)
          saveHdrRightHidden([...hidden])
          applyHdrRightPreview(rightRow)
          card._nkSyncReset?.()
          return
        }
        if (dlEl) {
          event.preventDefault()
          event.stopPropagation()
          const fieldRow = findFieldRow(content, "compact downloads button")
          const segBtns = fieldRow ? [...fieldRow.querySelectorAll(".nk-set-seg > button")] : []
          if (segBtns.length === 2) {
            const target = segBtns.find(b => !b.classList.contains("active")) || segBtns[0]
            target.click()
            return
          }
          const toggle = fieldRow?.querySelector(".DialogToggle_Field, [role='switch'], [aria-checked]")
          if (toggle) {
            toggle.click()
            return
          }
          rightRow.classList.toggle("compact-dl")
        }
      })
    })

    // Remove legacy split previews if present
    for (const old of content.querySelectorAll(".nk-prev-header, :scope > .nk-prev-hdr-left, :scope > .nk-prev-hdr-right, .DialogBody > .nk-prev-hdr-left, .DialogBody > .nk-prev-hdr-right")) old.remove()

    if (hdrCard) {
      // Interactive press animation matching Features/Animations/Actions/Button Press.js
      if (!hdrCard.dataset.nkPressBind) {
        hdrCard.dataset.nkPressBind = "1"
        const BTN_SEL = ".nk-ph-pill, .nk-ph-arrow, .nk-ph-btn, .nk-ph-acc"
        let activeBtn = null
        let activeAnim = null
        const release = () => {
          if (!activeBtn) return
          const target = activeBtn
          activeBtn = null
          try { activeAnim?.cancel() } catch {}
          activeAnim = target.animate(
            [{ transform: "scale(0.96)" }, { transform: "scale(1)" }],
            { duration: 160, fill: "none", easing: "cubic-bezier(.2, .7, .3, 1.4)" }
          )
        }
        hdrCard.addEventListener("pointerdown", event => {
          const btn = event.target?.closest?.(BTN_SEL)
          if (!btn || event.button !== 0) return
          if (hdrCard.dataset.nkPressOn !== "1") return
          activeBtn = btn
          try { activeAnim?.cancel() } catch {}
          activeAnim = btn.animate(
            [{ transform: "scale(1)" }, { transform: "scale(0.96)" }],
            { duration: 60, fill: "forwards", easing: "ease-out" }
          )
          window.addEventListener("pointerup", release, { capture: true, once: true })
          window.addEventListener("pointercancel", release, { capture: true, once: true })
        })
      }
      const pressVal = readFieldValue(content, "button press animation")
      hdrCard.dataset.nkPressOn = pressVal !== null ? (pressVal === "yes" ? "1" : "0") : "1"

      const leftRow = hdrCard.querySelector(".nk-prev-hdr-left")
      const rightRow = hdrCard.querySelector(".nk-prev-hdr-right")
      if (leftRow) {
        applyHdrPreviewLayout(leftRow.querySelector(".nk-ph-nav"))
        const mainBtns = (readFieldValue(content, "main buttons", true) || readFieldValue(content, "main buttons") || "").trim()
        leftRow.classList.toggle("btns-icons", mainBtns === "icons")
        leftRow.classList.toggle("btns-text", mainBtns === "text")
      }
      if (rightRow) {
        const indValHdr = readFieldValue(content, "online indicator") || ""
        const isModernHdr = indValHdr ? indValHdr.includes("modern") : hasStylesheet("Modern Status Indicator.css")
        rightRow.classList.toggle("modern-ind", isModernHdr)
        rightRow.classList.toggle("legacy-ind", !isModernHdr)
        applyHdrRightPreview(rightRow)
        const dlRow = findFieldRow(content, "compact downloads button")
        if (dlRow) dlRow.classList.add("nk-set-row-hidden")
        const compactDl = readFieldValue(content, "compact downloads button")
        rightRow.classList.toggle("compact-dl", compactDl === "yes")
        const accVal = (readFieldValue(content, "account button") || "").toLowerCase()
        const isAccMin = accVal ? accVal.includes("minimal") : hasStylesheet("Minimal.css")
        const isAccHideName = accVal ? (accVal.includes("nickname") || accVal.includes("both") || isAccMin) : (hasStylesheet("Nickname.css") || hasStylesheet("Balance and Nickname.css") || isAccMin)
        const isAccHideBal = accVal ? (accVal.includes("balance") || accVal.includes("both") || isAccMin) : (hasStylesheet("Balance.css") || hasStylesheet("Balance and Nickname.css") || isAccMin)
        rightRow.classList.toggle("acc-minimal", isAccMin)
        rightRow.classList.toggle("hide-name", isAccHideName)
        rightRow.classList.toggle("hide-bal", isAccHideBal)
        const accAv = rightRow.querySelector(".nk-ph-acc-av")
        const accName = rightRow.querySelector(".nk-ph-acc-name")
        if (accAv) {
          updateAvatarNode(accAv, { ...me, frame: "" })
          if (!accAv.querySelector(".nk-pu-dot")) accAv.append(el("span", "nk-pu-dot acc-dot"))
        }
        if (accName) updateNameWithBadge(accName, me)
      }
      // Wrap right header group cleanly below left group with horizontal dots when narrow
      const syncHdrWrap = () => {
        if (!hdrCard.isConnected) return
        const r = hdrCard.querySelector(".nk-prev-hdr-row")
        const l = hdrCard.querySelector(".nk-prev-hdr-left")
        const d = hdrCard.querySelector(".nk-prev-hdr-divider")
        const rt = hdrCard.querySelector(".nk-prev-hdr-right")
        if (!r || !l || !rt) return
        const avail = r.clientWidth
        if (avail <= 0) return
        const divW = d ? 8 : 0
        const need = l.scrollWidth + divW + rt.scrollWidth + 16
        const was = hdrCard.classList.contains("is-wrapped")
        hdrCard.classList.toggle("is-wrapped", was ? need > avail - 6 : need > avail)
      }
      syncHdrWrap()
      hdrCard._nkSyncWrap = syncHdrWrap
      const hdrSub = hdrCard.previousElementSibling
      if (hdrSub?.classList?.contains("SettingsDialogSubHeader") && hdrCard._nkResetBtn && hdrCard._nkResetBtn.parentElement !== hdrSub) {
        hdrSub.append(hdrCard._nkResetBtn)
      }
      hdrCard._nkSyncReset?.()
      requestAnimationFrame(syncHdrWrap)
      if (!hdrCard._nkWrapRo && typeof ResizeObserver === "function") {
        hdrCard._nkWrapRo = new ResizeObserver(syncHdrWrap)
        hdrCard._nkWrapRo.observe(hdrCard)
      }
    } else {
      for (const stale of content.querySelectorAll(".SettingsDialogSubHeader > .nk-prev-hdr-reset")) stale.remove()
    }

    // 2b. Remove old standalone Library preview (now merged into clickable Game List Style row)
    content.querySelector(":scope > .nk-prev-library, .nk-prev-library")?.remove()

    // 2c. Remove old standalone Chat Window preview (now merged into clickable Chat Window Title row)
    content.querySelector(":scope > .nk-prev-chatwin, .nk-prev-chatwin")?.remove()
    const extractProfileBg = person => {
      try {
        const loader = person?.player?.miniProfileData
        if (!loader) return null
        loader.EnsureCommunityDataLoaded?.()
        if (!loader.community_data_ready) waitForMiniProfile(editor, loader)
        const bgObj = loader.profile_background || loader.community_data?.profile_background || loader.m_communityData?.profile_background
        if (!bgObj) return null
        if (typeof bgObj === "string") return bgObj ? { image: bgObj, webm: "", mp4: "" } : null
        const image = bgObj.image || ""
        const webm = bgObj["video/webm"] || ""
        const mp4 = bgObj["video/mp4"] || ""
        if (image || webm || mp4) return { image, webm, mp4 }
      } catch {}
      return null
    }
    const syncBackdropNode = (bgNode, personList, show) => {
      if (!bgNode) return
      bgNode.classList.toggle("is-on", !!show)
      if (!show) return
      let found = null
      for (const p of personList) {
        found = extractProfileBg(p)
        if (found) break
      }
      const key = found ? `${found.webm}|${found.mp4}|${found.image}` : ""
      if (bgNode.dataset.nkBgKey === key) return
      bgNode.dataset.nkBgKey = key
      bgNode.innerHTML = ""
      if (!found) return
      if (found.webm || found.mp4) {
        const vid = document.createElement("video")
        vid.autoplay = true
        vid.loop = true
        vid.muted = true
        vid.playsInline = true
        if (found.webm) {
          const s1 = document.createElement("source")
          s1.src = found.webm
          s1.type = "video/webm"
          vid.append(s1)
        }
        if (found.mp4) {
          const s2 = document.createElement("source")
          s2.src = found.mp4
          s2.type = "video/mp4"
          vid.append(s2)
        }
        bgNode.append(vid)
        vid.play?.().catch(() => {})
      } else if (found.image) {
        const img = document.createElement("img")
        img.src = found.image
        img.draggable = false
        bgNode.append(img)
      }
    }
    const hdrBgVal = readFieldValue(content, "chat header background")
    const showHdrBg = hdrBgVal ? hdrBgVal === "yes" : !hasStylesheet("No Header Background.css")

    const cwInline = content.querySelector(".nk-cw-grid")
    if (cwInline) {
      const autoClose = readFieldValue(content, "auto close chat tabs")
      cwInline.classList.toggle("show-menu-icon", autoClose === "no")
      cwInline.classList.toggle("show-hdr-bg", showHdrBg)
      const { other: cwOther, friends: cwFriends } = getChatPreviewPeople()
      const hBg = cwInline.querySelector(".nk-hdr-backdrop")
      syncBackdropNode(hBg, [cwOther, ...cwFriends], showHdrBg)
      const hAv = cwInline.querySelector(".nk-cw-av")
      if (hAv) updateAvatarNode(hAv, cwOther)
      const hNm = cwInline.querySelector(".nk-cw-name")
      if (hNm) hNm.textContent = cwOther.name
      const tabs = cwInline.querySelectorAll(".nk-cw-tab")
      tabs.forEach((tab, i) => {
        const u = cwFriends[i] || cwOther
        const tAv = tab.querySelector(".nk-ctab-av")
        const tNm = tab.querySelector(".nk-ctab-name")
        if (tAv) updateAvatarNode(tAv, { ...u, frame: "" })
        if (tNm) tNm.textContent = u.name
        else tab.textContent = u.name
      })
    }

    // 3. Chats -> Friends List: authentic NEVKO-UI Friends + Chat live preview (Docked vs Separate windows)
    const getSteamDockedState = () => {
      try {
        const sh = window.NEVKO_SHARED || window.opener || window
        const fs = sh?.settingsStore?.m_FriendSettings || sh?.g_FriendsUIApp?.SettingsStore?.FriendsSettings
        if (typeof fs?.bSingleWindowMode === "boolean") return fs.bSingleWindowMode
      } catch {}
      return true
    }
    // Exact live Steam .chatEntry SVGs (extracted from DevTools: Submit, Emoticon, Paperclip)
    const PF_SVG_CLIP = '<svg viewBox="0 0 36 36" fill="none"><path fill="currentColor" d="M25.1181 30.1923C23.8364 31.4691 22.2052 32.3377 20.4303 32.6884C18.6554 33.0391 16.8165 32.8562 15.1454 32.1628C13.4744 31.4693 12.0462 30.2965 11.0411 28.7922C10.0359 27.2879 9.49891 25.5196 9.49776 23.7104L9.49776 7.91381C9.65271 6.56298 10.2991 5.31635 11.3139 4.41135C12.3286 3.50635 13.6408 3.00623 15.0005 3.00623C16.3601 3.00623 17.6723 3.50635 18.6871 4.41135C19.7018 5.31635 20.3482 6.56298 20.5032 7.9138L20.5032 23.9715H16.8086L16.7955 7.91381C16.7858 7.43731 16.5922 6.98305 16.2552 6.64605C15.9182 6.30905 15.4639 6.11542 14.9874 6.10568C14.5109 6.11542 14.0567 6.30905 13.7197 6.64605C13.3827 6.98305 13.189 7.43732 13.1793 7.91381L13.1858 23.717C13.2181 25.1446 13.8079 26.5028 14.829 27.5011C15.8501 28.4993 17.2214 29.0582 18.6494 29.0582C20.0773 29.0582 21.4486 28.4993 22.4697 27.5011C23.4908 26.5028 24.0806 25.1446 24.1129 23.717V6.45816L27.8271 6.42553L27.8075 23.717C27.8046 26.1465 26.8373 28.4755 25.1181 30.1923Z"/></svg>'
    const PF_SVG_EMO = '<svg viewBox="0 0 36 36" fill="none"><path fill="currentColor" fill-rule="evenodd" clip-rule="evenodd" d="M18 3C15.0333 3 12.1332 3.87973 9.66645 5.52796C7.19972 7.17618 5.27713 9.51886 4.14181 12.2597C3.0065 15.0006 2.70945 18.0166 3.28823 20.9264C3.86701 23.8361 5.29562 26.5088 7.3934 28.6066C9.49119 30.7044 12.1639 32.133 15.0737 32.7118C17.9834 33.2906 20.9994 32.9935 23.7403 31.8582C26.4811 30.7229 28.8238 28.8003 30.472 26.3336C32.1203 23.8668 33 20.9667 33 18C33 16.0302 32.612 14.0796 31.8582 12.2597C31.1044 10.4399 29.9995 8.78628 28.6066 7.3934C27.2137 6.00052 25.5601 4.89563 23.7403 4.14181C21.9204 3.38799 19.9698 3 18 3ZM9.00001 15C9.00001 14.4067 9.17595 13.8266 9.5056 13.3333C9.83524 12.8399 10.3038 12.4554 10.852 12.2284C11.4001 12.0013 12.0033 11.9419 12.5853 12.0576C13.1672 12.1734 13.7018 12.4591 14.1213 12.8787C14.5409 13.2982 14.8266 13.8328 14.9424 14.4147C15.0581 14.9967 14.9987 15.5999 14.7716 16.1481C14.5446 16.6962 14.1601 17.1648 13.6667 17.4944C13.1734 17.8241 12.5934 18 12 18C11.2044 18 10.4413 17.6839 9.87869 17.1213C9.31608 16.5587 9.00001 15.7956 9.00001 15ZM24 18C23.4067 18 22.8266 17.8241 22.3333 17.4944C21.8399 17.1648 21.4554 16.6962 21.2284 16.1481C21.0013 15.5999 20.9419 14.9967 21.0576 14.4147C21.1734 13.8328 21.4591 13.2982 21.8787 12.8787C22.2982 12.4591 22.8328 12.1734 23.4147 12.0576C23.9967 11.9419 24.5999 12.0013 25.1481 12.2284C25.6962 12.4554 26.1648 12.8399 26.4944 13.3333C26.8241 13.8266 27 14.4067 27 15C27 15.7956 26.6839 16.5587 26.1213 17.1213C25.5587 17.6839 24.7957 18 24 18ZM26.3149 23.6788C26.7672 22.8295 27 21.9193 27 21H18H9C9 21.9193 9.23279 22.8295 9.68508 23.6788C10.1374 24.5281 10.8003 25.2997 11.636 25.9497C12.4718 26.5998 13.4639 27.1154 14.5558 27.4672C15.6478 27.8189 16.8181 28 18 28C19.1819 28 20.3522 27.8189 21.4442 27.4672C22.5361 27.1154 23.5282 26.5998 24.364 25.9497C25.1997 25.2997 25.8626 24.5281 26.3149 23.6788Z"/></svg>'
    const PF_SVG_SEND = '<svg viewBox="0 0 36 36" fill="none"><path fill-rule="evenodd" clip-rule="evenodd" d="M4.16683 8.982C4.10732 8.3908 3.83847 7.42693 4.15486 7.17995C4.46877 6.93489 4.7797 6.90487 5.90123 7.31306L31.1931 17.2282C32.2693 17.6503 32.2686 18.335 31.1931 18.7564L5.90123 28.6715C4.77972 29.1235 4.46864 29.0497 4.15487 28.8049C3.83836 28.5579 4.0953 27.5939 4.15484 27.0028L4.7797 21.2151C4.89862 20.0374 5.92644 18.9801 7.0706 18.854L15.467 18.4429C24.1686 17.9924 24.1686 17.9924 15.467 17.5419L7.0706 17.1313C5.92423 17.0053 4.89825 15.9476 4.7797 14.7706L4.16683 8.982Z" fill="currentColor"/></svg>'

    const flCard = ensureSectionPreview(content, isChats, ["friends & chat window", "friends list", "список друзей", "друзья и окно чата"], "nk-prev-friends", card => {
      const wrap = el("div", "nk-pf-wrap")

      // Left pane: Friends List window (Tabs + Secondary-bg rounded card - no current user row)
      const listWin = el("div", "nk-pf-win list")

      const tabs = el("div", "nk-pf-tabs")
      const tabFriends = pvOptEl("button", "nk-pf-tab active", "Friends", "Friends")
      const tabChats = pvOptEl("button", "nk-pf-tab", "Chats", "Chats")
      tabFriends.type = "button"
      tabChats.type = "button"
      tabFriends.dataset.pfTab = "friends"
      tabChats.dataset.pfTab = "chats"
      tabs.append(tabFriends, tabChats)
      tabs.addEventListener("click", event => {
        const btn = event.target?.closest?.(".nk-pf-tab")
        if (!btn) return
        event.stopPropagation()
        card.dataset.nkManualTab = btn.dataset.pfTab
        card.classList.toggle("tab-chats", btn.dataset.pfTab === "chats")
        for (const t of tabs.querySelectorAll(".nk-pf-tab")) t.classList.toggle("active", t === btn)
      })

      // Friends tab card body (real var(--secondary-background) rounded card)
      const friendsBody = el("div", "nk-pf-card nk-pf-friends-pane")
      const unreadGrp = el("div", "nk-pf-unread-grp")
      unreadGrp.append(pvEl("span", "nk-pf-grp-title", "unread", "Unread"), el("span", "nk-pf-grp-cnt", "· 1"))
      const row1 = el("div", "nk-pf-row is-unread")
      const av1 = el("div", "nk-pf-av")
      const m1 = el("div", "nk-pf-meta")
      const nm1 = el("span", "nk-pf-name")
      m1.append(nm1, pvEl("span", "nk-pf-sub online", "online", "Online"))
      const badge = el("span", "nk-pf-unread", "2")
      row1.append(av1, m1, badge)

      const onlineGrp = el("div", "nk-pf-online-grp")
      onlineGrp.append(pvEl("span", "nk-pf-grp-title", "online", "Online"), el("span", "nk-pf-grp-cnt", "· 1"))

      const row2 = el("div", "nk-pf-row is-peer")
      const av2 = el("div", "nk-pf-av")
      const m2 = el("div", "nk-pf-meta")
      const nm2 = el("span", "nk-pf-name")
      m2.append(nm2, pvEl("span", "nk-pf-sub online", "online", "Online"))
      row2.append(av2, m2)
      friendsBody.append(unreadGrp, row1, onlineGrp, row2)

      // Chats tab body: Recent Chats card + Group Chats card (reordered by Group Chats Position)
      const chatsBody = el("div", "nk-pf-chats-pane")
      const recentCard = el("div", "nk-pf-card nk-pf-recent-card")
      recentCard.append(pvEl("div", "nk-pf-sec-lbl", "recentChats", "Recent Chats"))
      const rRow = el("div", "nk-pf-row")
      const rAv = el("div", "nk-pf-av")
      const rMeta = el("div", "nk-pf-meta")
      const rNm = el("span", "nk-pf-name")
      rMeta.append(rNm, pvEl("span", "nk-pf-sub muted", "msgPreviewIn2", "Nice!"))
      rRow.append(rAv, rMeta)
      recentCard.append(rRow)

      const groupsCard = el("div", "nk-pf-card nk-pf-groups-card")
      groupsCard.append(pvEl("div", "nk-pf-sec-lbl", "groupChats", "Group Chats"))
      const gRow = el("div", "nk-pf-row")
      const gAv = el("div", "nk-pf-av group")
      gAv.append(el("span", "nk-ph-ico ico-pf-group"))
      const gMeta = el("div", "nk-pf-meta")
      gMeta.append(pvEl("span", "nk-pf-name plain", "groupChat", "Group Chat"), pvEl("span", "nk-pf-sub muted", "members12", "12 members"))
      gRow.append(gAv, gMeta)
      groupsCard.append(gRow)
      chatsBody.append(recentCard, groupsCard)

      listWin.append(tabs, friendsBody, chatsBody)

      // Right pane: Chat window (Header or Tabs + realistic bubbles + authentic round Composer)
      const chatWin = el("div", "nk-pf-win chat")
      const chHead = el("div", "nk-pf-chat-head")
      const chBg = el("div", "nk-hdr-backdrop")
      const chAv = el("div", "nk-pf-av xs")
      const chTitle = el("span", "nk-pf-chat-title")
      const chMenu = el("span", "nk-pf-chat-menu")
      chMenu.append(el("span", "nk-ph-ico ico-menu"))
      chHead.append(chBg, chAv, chTitle, chMenu)

      const chTabs = el("div", "nk-pf-chat-tabs")
      for (let i = 0; i < 2; i++) {
        const t = el("span", "nk-pf-ctab" + (i === 0 ? " act" : ""))
        const tAv = el("span", "nk-pf-av xs")
        const tNm = el("span", "nk-ctab-name")
        const tClose = el("span", "nk-ph-ico ico-ctab-close")
        t.append(tAv, tNm, tClose)
        chTabs.append(t)
      }

      const chBody = el("div", "nk-pf-chat-body")
      const mkPfMsg = (cls, pvKey, fb, time) => {
        const isOut = cls.includes("out")
        const row = el("div", `nk-pf-msg ${cls}`)
        const mAv = el("span", "nk-pf-av xs nk-pf-msg-av " + (isOut ? "is-me" : "is-in"))
        const col = el("div", "nk-pf-msg-col")
        const nm = el("span", "nk-pf-msg-name " + (isOut ? "is-me" : "is-in"))
        const bub = el("div", "nk-pf-bub" + (isOut ? " out" : ""))
        bub.append(pvEl("span", "nk-pf-bub-txt", pvKey, fb), el("span", "nk-pf-bub-time", time))
        col.append(nm, bub)
        row.append(mAv, col)
        return row
      }
      chBody.append(
        mkPfMsg("in", "msgPreviewIn1", "Hey! Ready to play?", "20:39"),
        mkPfMsg("out", "msgPreviewOut1", "Yep, launching now", "20:40"),
        mkPfMsg("in", "msgPreviewIn2", "Nice!", "20:41"),
      )

      const chEntry = el("div", "nk-pf-entry")
      const chClip = el("span", "nk-pf-cbtn clip")
      chClip.innerHTML = PF_SVG_CLIP
      const chField = el("div", "nk-pf-field")
      chField.append(pvEl("span", "nk-pf-placeholder", "msgPlaceholder", "Message..."))
      const chSendIn = el("span", "nk-pf-send-in")
      chSendIn.innerHTML = PF_SVG_SEND
      chField.append(chSendIn)
      const chEmo = el("span", "nk-pf-cbtn emo")
      chEmo.innerHTML = PF_SVG_EMO
      const chSendOut = el("span", "nk-pf-cbtn send-out")
      chSendOut.innerHTML = PF_SVG_SEND
      chEntry.append(chClip, chField, chEmo, chSendOut)
      chatWin.append(chHead, chTabs, chBody, chEntry)

      wrap.append(listWin, chatWin)
      card.append(wrap)
    })
    if (flCard) {
      const isDocked = getSteamDockedState()
      flCard.classList.toggle("is-docked", isDocked)

      const hideTabs = readFieldValue(content, "hide friends tabs") === "yes"
      flCard.classList.toggle("hide-tabs", hideTabs)
      const hideUnread = readFieldValue(content, "hide unread count in friends") === "yes"
      flCard.classList.toggle("hide-unread", hideUnread)
      const hideUnreadGrp = readFieldValue(content, "hide unread messages group") === "yes"
      flCard.classList.toggle("hide-unread-grp", hideUnreadGrp)
      const onlineCnt = flCard.querySelector(".nk-pf-online-grp .nk-pf-grp-cnt")
      if (onlineCnt) {
        const nextCnt = hideUnreadGrp ? "· 2" : "· 1"
        if (onlineCnt.textContent !== nextCnt) onlineCnt.textContent = nextCnt
      }

      const defTabVal = (readFieldValue(content, "default friends tab") || "").toLowerCase()
      const defIsChats = defTabVal ? defTabVal.includes("chat") : hasStylesheet("Default Tab Chats.css")
      const grpPos = (readFieldValue(content, "group chats position") || "").toLowerCase()
      const grpTop = grpPos ? grpPos.includes("top") : !hasStylesheet("Group Chats Bottom.css")

      // Auto-sync preview tab when Default Friends Tab or Group Chats Position changes in Settings
      const prevDef = flCard.dataset.nkLastDef || ""
      const prevGrp = flCard.dataset.nkLastGrp || ""
      if (prevDef && prevDef !== String(defIsChats)) delete flCard.dataset.nkManualTab
      if (prevGrp && prevGrp !== String(grpTop)) flCard.dataset.nkManualTab = "chats"
      flCard.dataset.nkLastDef = String(defIsChats)
      flCard.dataset.nkLastGrp = String(grpTop)

      const activeChatsTab = flCard.dataset.nkManualTab ? flCard.dataset.nkManualTab === "chats" : defIsChats
      flCard.classList.toggle("tab-chats", activeChatsTab)
      flCard.classList.toggle("groups-top", grpTop)
      for (const t of flCard.querySelectorAll(".nk-pf-tab")) {
        t.classList.toggle("active", (t.dataset.pfTab === "chats") === activeChatsTab)
      }

      // Sync Chat Header Style + Auto Close + Message Field Buttons + My Messages Side
      const cwTitleVal = (readFieldValue(content, "chat header style", true) || "").toLowerCase()
      const cwTabsMode = cwTitleVal ? cwTitleVal.includes("tab") : !hasStylesheet("Chat Window Header.css")
      const autoCloseVal = readFieldValue(content, "auto close chat tabs")
      const autoCloseOn = autoCloseVal ? autoCloseVal !== "no" : hasStylesheet("Auto Close Tabs.css")
      const msgBtnsVal = (readFieldValue(content, "message field buttons") || "").toLowerCase()
      const btnsInside = msgBtnsVal ? msgBtnsVal.includes("inside") : hasStylesheet("Message Buttons Inside.css")
      const sideVal = readFieldValue(content, "my messages side")
      const myRight = sideVal ? sideVal.includes("right") : hasStylesheet("My Messages Right.css")
      const chatAvVal = readFieldValue(content, "chat avatars")
      const showChatAv = !myRight ? true : (chatAvVal ? chatAvVal === "yes" : !hasStylesheet("Hide Chat Avatars.css"))
      flCard.classList.toggle("cw-tabs", cwTabsMode)
      flCard.classList.toggle("cw-show-menu", !cwTabsMode && !autoCloseOn)
      flCard.classList.toggle("btns-inside", btnsInside)
      flCard.classList.toggle("my-right", myRight)
      flCard.classList.toggle("no-avatars", !showChatAv)

      const { friends: pfPeople } = getChatPreviewPeople()
      const p1 = other
      const p2 = pfPeople[1] || framed || other
      const av1 = flCard.querySelector(".nk-pf-friends-pane .nk-pf-row.is-unread .nk-pf-av")
      const nm1 = flCard.querySelector(".nk-pf-friends-pane .nk-pf-row.is-unread .nk-pf-name")
      const av2 = flCard.querySelector(".nk-pf-friends-pane .nk-pf-row.is-peer .nk-pf-av")
      const nm2 = flCard.querySelector(".nk-pf-friends-pane .nk-pf-row.is-peer .nk-pf-name")
      const rAv = flCard.querySelector(".nk-pf-recent-card .nk-pf-av")
      const rNm = flCard.querySelector(".nk-pf-recent-card .nk-pf-name")
      const chAv = flCard.querySelector(".nk-pf-chat-head .nk-pf-av")
      const chTitle = flCard.querySelector(".nk-pf-chat-title")
      const ctabs = flCard.querySelectorAll(".nk-pf-ctab")

      if (av1) {
        updateAvatarNode(av1, p1)
        if (!av1.querySelector(".nk-pf-dot")) av1.append(el("span", "nk-pf-dot online"))
      }
      if (nm1) updateNameWithBadge(nm1, p1)
      if (av2) {
        updateAvatarNode(av2, p2)
        const d2 = av2.querySelector(".nk-pf-dot")
        if (d2) d2.classList.remove("playing")
        else av2.append(el("span", "nk-pf-dot online"))
      }
      if (nm2) updateNameWithBadge(nm2, p2)
      if (rAv) {
        updateAvatarNode(rAv, p1)
        if (!rAv.querySelector(".nk-pf-dot")) rAv.append(el("span", "nk-pf-dot online"))
      }
      if (rNm) updateNameWithBadge(rNm, p1)
      if (chAv) {
        updateAvatarNode(chAv, { ...p1, frame: "" })
        if (!chAv.querySelector(".nk-pf-dot")) chAv.append(el("span", "nk-pf-dot online"))
      }
      for (const mAv of flCard.querySelectorAll(".nk-pf-msg-av.is-in")) {
        updateAvatarNode(mAv, { ...p1, frame: "" })
      }
      for (const mAv of flCard.querySelectorAll(".nk-pf-msg-av.is-me")) {
        updateAvatarNode(mAv, { ...me, frame: "" })
      }
      for (const mNm of flCard.querySelectorAll(".nk-pf-msg-name.is-in")) {
        if (mNm.textContent !== p1.name) mNm.textContent = p1.name
      }
      for (const mNm of flCard.querySelectorAll(".nk-pf-msg-name.is-me")) {
        if (mNm.textContent !== me.name) mNm.textContent = me.name
      }
      const chHeadBg = flCard.querySelector(".nk-pf-chat-head .nk-hdr-backdrop")
      syncBackdropNode(chHeadBg, [p1, p2, ...pfPeople], showHdrBg && !cwTabsMode)
      flCard.classList.toggle("show-hdr-bg", showHdrBg && !cwTabsMode)
      if (chTitle) chTitle.textContent = p1.name
      ctabs.forEach((tab, i) => {
        const u = i === 0 ? p1 : p2
        const tAv = tab.querySelector(".nk-pf-av")
        const tNm = tab.querySelector(".nk-ctab-name")
        if (tAv) updateAvatarNode(tAv, { ...u, frame: "" })
        if (tNm) tNm.textContent = u.name
        else tab.textContent = u.name
      })
    }

    // 4. Privacy -> Main: clean placeholder card while preview is in development
    content.querySelector(".nk-prev-privacy")?.remove()
    ensureSectionPreview(content, isPrivacy, ["main", "основное"], "nk-prev-placeholder-privacy", card => {
      card.classList.add("nk-prev-placeholder", "nk-prev-ph-compact")
      card.append(
        pvEl("div", "nk-ph-empty-title", "privacyDevTitle", "Privacy preview - in development"),
        pvEl("div", "nk-ph-empty-sub", "privacyDevSub", "Placeholder - nothing here yet"),
      )
    })
    // 5. Remove standalone Menus preview (now merged directly into clickable Context Menu row)
    content.querySelector(".nk-prev-menus, .nk-prev-placeholder-menus, .nk-prev-placeholder-lib")?.remove()

    // 5b. Sync Not Installed Games state into Game List Style inline preview (2nd game)
    syncNotInstalledPreview(content)

    // 5c. Remove old top Library Layout card; build real Library Home & Game Page previews inside their own sections
    content.querySelector(".nk-prev-lib-layout, .nk-prev-placeholder-home, .nk-prev-placeholder-gp")?.remove()

    const libReady = !getLibrarySampleGames()[0]?.isEmpty
    if (libReady) {
      for (const cls of ["nk-prev-lib-home", "nk-prev-game-page"]) {
        const cached = previewCache.get(cls)
        if (cached?.dataset?.nkEmpty === "1") previewCache.delete(cls)
        const live = content.querySelector(`.${cls}`)
        if (live?.dataset?.nkEmpty === "1") live.remove()
      }
    }

    const libHomeCard = ensureSectionPreview(content, isUI, ["library home", "главная библиотеки"], "nk-prev-lib-home", card => {
      card.dataset.rtab = "friends"
      const games = getLibrarySampleGames()
      card.dataset.nkEmpty = games[0]?.isEmpty ? "1" : "0"
      const frame = el("div", "nk-lhp-frame")

      // Left sidebar (Game List): pointer-drag to swap with Right panel
      const leftRail = el("div", "nk-lhp-left")
      leftRail.title = pv("dragSwapTip", "Drag to swap Left & Right panels")
      const lrCtrl = el("div", "nk-lhp-lr-ctrl")
      const lrBtns = el("div", "nk-lhp-lr-btns")
      for (const cls of ["ico-home", "ico-col", "ico-filter"]) {
        const b = el("span", "nk-lhp-lr-btn")
        b.append(el("span", "nk-lhp-ico " + cls))
        lrBtns.append(b)
      }
      // Search bar: fully rounded, icon ALWAYS on the right
      const lrSearch = el("div", "nk-lhp-lr-search")
      lrSearch.append(pvEl("span", "nk-lhp-lr-stxt", "search", "Search"), el("span", "nk-lhp-ico ico-search"))
      lrCtrl.append(lrBtns, lrSearch)
      const lrDiv = el("div", "nk-lhp-lr-div")
      const lrList = el("div", "nk-lhp-lr-list")
      const notInstText = pv("notInstalled", window.NEVKO_TEXT?.pick?.(window.NEVKO_TEXT?.library?.notInstalled) || "Not installed")
      games.slice(0, 7).forEach((g, idx) => {
        const isOff = idx === 1
        const row = el("div", "nk-lhp-lr-row" + (idx === 0 ? " act" : "") + (isOff ? " off" : ""))
        const sq = el("span", "nk-lhp-lr-sq")
        if (g?.icon || g?.cover) {
          const im = el("img")
          im.src = g.icon || g.cover
          im.dataset.icon = g.icon || ""
          im.dataset.cover = g.cover || g.icon || ""
          im.draggable = false
          sq.append(im)
        }
        const meta = el("div", "nk-lhp-lr-meta")
        meta.append(el("span", "nk-lhp-lr-name", g.name))
        const sub = el("span", "nk-lhp-lr-sub", isOff ? notInstText : g.hrs)
        if (isOff) {
          sub.dataset.hrs = g.hrs
          sub.dataset.notInst = notInstText
        }
        meta.append(sub)
        row.append(sq, meta)
        lrList.append(row)
      })
      leftRail.append(lrCtrl, lrDiv, lrList)

      // Center: authentic Library Home replica (exact topOrder: Hero -> Stats -> Chips -> Shelf -> Add Shelf)
      const shell = el("div", "nk-lh-prev-shell")

      // 1. Big Last Played Hero card (TOP) — matches our redesigned Game Page-style hero card
      const hero = el("div", "nk-lhp-hero")
      const hArt = el("img", "nk-lhp-hero-art")
      hArt.draggable = false
      const liveHeroArt = document.querySelector(".nk-home-hero-art")?.src || document.querySelector('img[src*="libraryhero/"]')?.src
      hArt.src = liveHeroArt || games[0]?.header || games[0]?.cover || games[0]?.icon || ""

      const hStats = el("div", "nk-lhp-hero-stats")
      const addHStat = (icoCls, lbl, val, barPct) => {
        const s = el("div", "nk-lhp-hstat")
        s.append(el("span", "nk-lhp-ico " + icoCls))
        const tx = el("div", "nk-lhp-hstxt")
        tx.append(el("div", "nk-lhp-hlbl", lbl))
        const vr = el("div", "nk-lhp-hval")
        vr.append(el("span", "", val))
        if (barPct != null) {
          const bar = el("span", "nk-lhp-hach-bar")
          const fill = el("span", "nk-lhp-hach-fill")
          fill.style.width = `${barPct}%`
          bar.append(fill)
          vr.append(bar)
        }
        tx.append(vr)
        s.append(tx)
        hStats.append(s)
      }
      addHStat("ico-recent", pv("lastPlayed", "Last Played"), pv("yesterday", "Yesterday"))
      addHStat("ico-clock-solid", pv("playTime", "Play Time"), games[0]?.hrs || "42 h")
      addHStat("ico-ach", pv("achievements", "Achievements"), "45/73", 62)
      hStats.append(el("span", "nk-lhp-hcloud"))

      const hInfo = el("div", "nk-lhp-hero-info")
      const liveLogoSrc = document.querySelector(".nk-home-hero-logo")?.src || document.querySelector(".TitleLogo")?.src
      if (liveLogoSrc) {
        const hLogo = el("img", "nk-lhp-hero-logo")
        hLogo.draggable = false
        hLogo.src = liveLogoSrc
        hLogo.onerror = () => hLogo.replaceWith(el("div", "nk-lhp-hero-title", games[0]?.name || "Game"))
        hInfo.append(hLogo)
      } else {
        hInfo.append(el("div", "nk-lhp-hero-title", games[0]?.name || "Game"))
      }
      const playBtn = el("span", "nk-lhp-play")
      playBtn.title = pv("play", "Play")
      playBtn.append(el("span", "nk-lhp-ico ico-play"), el("span", "nk-lhp-play-txt", pv("play", "Play")))
      hInfo.append(playBtn)

      const hActs = el("div", "nk-lhp-hero-acts")
      for (const cls of ["ico-heart", "ico-info-btn", "ico-dots"]) {
        const ab = el("span", "nk-lhp-hact" + (cls === "ico-heart" ? " is-fav" : ""))
        ab.append(el("span", "nk-lhp-ico " + cls))
        hActs.append(ab)
      }
      hero.append(hArt, hStats, hInfo, hActs)

      // 2. Stats: 4 cards with exact icon boxes
      const stats = el("div", "nk-lhp-stats")
      const liveStats = [...document.querySelectorAll(".nk-home-stat")]
      const statDefs = [
        ["ico-library", liveStats[0]?.querySelector(".nk-home-stat-value")?.textContent?.trim() || "468", liveStats[0]?.querySelector(".nk-home-stat-label")?.textContent?.trim() || pv("statGames", "Games")],
        ["ico-clock", liveStats[1]?.querySelector(".nk-home-stat-value")?.textContent?.trim() || "9.2 h", liveStats[1]?.querySelector(".nk-home-stat-label")?.textContent?.trim() || pv("statTwoWeeks", "Two weeks")],
        ["ico-dl", liveStats[2]?.querySelector(".nk-home-stat-value")?.textContent?.trim() || "30", liveStats[2]?.querySelector(".nk-home-stat-label")?.textContent?.trim() || pv("statInstalled", "Installed")],
        ["ico-disk", liveStats[3]?.querySelector(".nk-home-stat-value")?.textContent?.trim() || "627 GB", liveStats[3]?.querySelector(".nk-home-stat-label")?.textContent?.trim() || pv("statOnDisk", "On disk")],
      ]
      for (const [icoCls, val, lbl] of statDefs) {
        const s = el("div", "nk-lhp-stat")
        const ib = el("span", "nk-lhp-sico-box")
        ib.append(el("span", "nk-lhp-ico " + icoCls))
        const tx = el("div", "nk-lhp-stext")
        tx.append(el("div", "nk-lhp-sval", val), el("div", "nk-lhp-slbl", lbl))
        s.append(ib, tx)
        stats.append(s)
      }

      // 3. Filter chips with exact icons + Edit button
      const chips = el("div", "nk-lhp-chips")
      const liveChips = [...document.querySelectorAll(".nk-home-chip")]
      const chipDefs = [
        ["ico-check", liveChips[0]?.textContent?.trim() || pv("chipInstalled", "Installed")],
        ["ico-playtime", liveChips[1]?.textContent?.trim() || pv("chipNotPlayed", "Not played")],
        ["ico-refresh", liveChips[2]?.textContent?.trim() || pv("chipUpdates", "Updates")],
        ["ico-coop", liveChips[3]?.textContent?.trim() || pv("chipFriends", "Friends playing")],
      ]
      for (const [icoCls, lbl] of chipDefs) {
        const c = el("span", "nk-lhp-chip")
        c.append(el("span", "nk-lhp-ico " + icoCls), el("span", "", lbl))
        chips.append(c)
      }
      const editBtn = el("span", "nk-lhp-edit")
      editBtn.append(el("span", "nk-lhp-ico ico-edit"))
      chips.append(editBtn)

      // 4. Recent games shelf: local Steam artwork synced with Recent Games Cover option (Wide Banner / Game Page Banner / Steam)
      const shelf = el("div", "nk-lhp-shelf")
      const rec = el("div", "nk-lhp-recent")
      games.slice(0, 5).forEach((g, idx) => {
        const tile = el("div", "nk-lhp-tile" + (idx === 0 ? " first" : "") + (idx === 4 ? " extra" : ""))
        tile._nkGame = g
        const im = el("img")
        im.draggable = false
        im.decoding = "async"
        tile.append(im)
        if (idx === 1) {
          const cp = el("span", "nk-lhp-copies")
          cp.append(el("span", "nk-lhp-ico ico-friends"), el("span", "", "2"))
          tile.append(cp)
        }
        rec.append(tile)
      })
      shelf.append(rec)

      // 5. Add Shelf dashed card
      const addShelf = el("div", "nk-lhp-addshelf")
      addShelf.append(el("span", "nk-lhp-ico ico-add"), pvEl("span", "", "addShelf", "Add Shelf"))

      shell.append(hero, stats, chips, shelf, addShelf)

      // Right side panel: separate clickable tabs (News | Friends), matching .nk-lib-tabs; pointer-drag to swap
      const rightRail = el("div", "nk-lhp-right")
      rightRail.title = pv("dragSwapTip", "Drag to swap Left & Right panels")
      const rTabs = el("div", "nk-lhp-rtabs")
      const mkTab = (key, label) => {
        const t = el("button", "nk-lhp-rtab", label)
        t.type = "button"
        t.dataset.rtab = key
        t.addEventListener("click", event => {
          event.stopPropagation()
          card.dataset.rtab = key
          for (const b of rTabs.querySelectorAll(".nk-lhp-rtab")) b.classList.toggle("active", b.dataset.rtab === key)
          rightRail.classList.toggle("tab-news", key === "news")
          rightRail.classList.toggle("tab-friends", key === "friends")
          try { localStorage.setItem("nk-lhp-rtab", key) } catch {}
          window.dispatchEvent(new CustomEvent("nk-lib-tab-change", { detail: { tab: key } }))
        })
        return t
      }
      const liveTabNames = [...document.querySelectorAll(".nk-lib-tab")].map(b => b.textContent.trim())
      rTabs.append(mkTab("news", liveTabNames[0] || pv("news", "News")), mkTab("friends", liveTabNames[1] || pvOpt("Friends", "Friends")))

      const rBody = el("div", "nk-lhp-rbody")
      const newsPane = el("div", "nk-lhp-rpane nk-lhp-pnews")
      const liveNews = getLiveNewsSample(3)
      for (const n of liveNews) {
        const nc = el("div", "nk-lhp-ncard")
        const th = el("div", "nk-lhp-nthumb")
        if (n.img) {
          const im = el("img")
          im.src = n.img
          im.draggable = false
          im.decoding = "async"
          th.append(im)
        }
        const nMeta = el("div", "nk-lhp-nmeta")
        if (n.icon) {
          const ic = el("img", "nk-lhp-nico")
          ic.src = n.icon
          ic.draggable = false
          nMeta.append(ic)
        }
        nMeta.append(el("span", "nk-lhp-ntitle", n.title))
        nc.append(th, nMeta)
        if (n.sub) nc.append(el("div", "nk-lhp-nsub", n.sub))
        newsPane.append(nc)
      }
      const frPane = el("div", "nk-lhp-rpane nk-lhp-pfriends")
      // Friends filter bar + Search pill (mirrors exact .nk-lib-friends-bar from Library Layout.css)
      const fBar = el("div", "nk-lhp-fbar")
      const fChips = el("div", "nk-lhp-fchips")
      for (const [cls, act, tip] of [["ico-f-all", true, pv("all", "All")], ["ico-f-games", false, pv("inMyGames", "In my games")], ["ico-f-coop", false, pv("joinable", "Joinable")]]) {
        const cb = el("span", "nk-lhp-fchip" + (act ? " active" : ""))
        cb.title = tip
        cb.append(el("span", "nk-lhp-ico " + cls))
        fChips.append(cb)
      }
      const fSearch = el("div", "nk-lhp-fsearch")
      fSearch.append(pvEl("span", "nk-lhp-lr-stxt", "search", "Search"), el("span", "nk-lhp-ico ico-search"))
      fBar.append(fChips, fSearch)
      const fList = el("div", "nk-lhp-rflist")
      frPane.append(fBar, fList)
      rBody.append(newsPane, frPane)
      rightRail.append(rTabs, rBody)

      // Visual 3-square-dot separators between Left<->Center and Center<->Right (no resize in preview)
      const mkSplit = cls => {
        const sp = el("div", "nk-lhp-split " + cls)
        sp.append(el("span"), el("span"), el("span"))
        return sp
      }
      const splitLeft = mkSplit("split-left")
      const splitRight = mkSplit("split-right")

      // Pointer-based drag-to-swap Left <-> Right panels with floating copy ghost (also works when Side Panel = None!)
      const bindSwapPanel = (panel, otherPanel) => {
        panel.addEventListener("pointerdown", event => {
          if (event.button !== 0) return
          if (event.target.closest("button, input, .nk-lhp-rtab, .nk-lhp-fchip, .nk-lhp-chat-btn")) return
          const startX = event.clientX
          const startY = event.clientY
          const startRect = panel.getBoundingClientRect()
          const offsetX = startX - startRect.left
          const offsetY = startY - startRect.top
          const sideHidden = card.classList.contains("side-none")
          let started = false
          let overTarget = false
          let ghost = null
          let dropSlot = null

          const onMove = e => {
            if (!started && Math.hypot(e.clientX - startX, e.clientY - startY) < 6) return
            if (!started) {
              started = true
              panel.classList.add("is-dragging")
              frame.classList.add("is-swapping")
              // Floating visual copy ghost wrapped with preview state classes so style modifiers stay intact
              const copy = panel.cloneNode(true)
              copy.classList.remove("is-dragging", "is-drag-over")
              copy.classList.add("nk-lhp-drag-ghost")
              copy.style.width = `${Math.round(startRect.width)}px`
              copy.style.height = `${Math.round(startRect.height)}px`
              const wrap = el("div", card.className + " nk-lhp-drag-ghost-wrap")
              wrap.style.transform = `translate3d(${Math.round(e.clientX - offsetX)}px, ${Math.round(e.clientY - offsetY)}px, 0)`
              wrap.append(copy)
              document.body.append(wrap)
              ghost = wrap
              // When Side Panel is hidden, show a dashed landing zone on the opposite side
              if (sideHidden && panel === leftRail) {
                dropSlot = el("div", "nk-lhp-drop-slot")
                dropSlot.style.width = `${Math.round(startRect.width)}px`
                dropSlot.style.order = card.classList.contains("panels-swapped") ? "1" : "5"
                frame.append(dropSlot)
              }
            }
            if (ghost) {
              ghost.style.transform = `translate3d(${Math.round(e.clientX - offsetX)}px, ${Math.round(e.clientY - offsetY)}px, 0)`
            }
            if (sideHidden && panel === leftRail) {
              const fr = frame.getBoundingClientRect()
              const midX = fr.left + fr.width / 2
              const isSwapped = card.classList.contains("panels-swapped")
              const hit = isSwapped ? (e.clientX < midX) : (e.clientX > midX)
              if (hit !== overTarget) {
                overTarget = hit
                if (dropSlot) dropSlot.classList.toggle("is-drag-over", hit)
              }
            } else {
              const r = otherPanel.getBoundingClientRect()
              const hit = e.clientX >= r.left - 12 && e.clientX <= r.right + 12 && e.clientY >= r.top - 12 && e.clientY <= r.bottom + 12
              if (hit !== overTarget) {
                overTarget = hit
                otherPanel.classList.toggle("is-drag-over", hit)
              }
            }
          }
          const onUp = () => {
            window.removeEventListener("pointermove", onMove, true)
            panel.classList.remove("is-dragging")
            otherPanel.classList.remove("is-drag-over")
            frame.classList.remove("is-swapping")
            ghost?.remove()
            dropSlot?.remove()
            ghost = null
            dropSlot = null
            if (started && overTarget) {
              const swapped = card.classList.toggle("panels-swapped")
              try { localStorage.setItem("nk-lhp-swapped", swapped ? "1" : "0") } catch {}
              document.documentElement.classList.toggle("nk-lib-swapped", swapped)
              window.dispatchEvent(new CustomEvent("nk-lib-swap-change", { detail: { swapped } }))
            }
          }
          window.addEventListener("pointermove", onMove, true)
          window.addEventListener("pointerup", onUp, { capture: true, once: true })
        })
      }
      bindSwapPanel(leftRail, rightRail)
      bindSwapPanel(rightRail, leftRail)
      try {
        const swapped = localStorage.getItem("nk-lhp-swapped") === "1"
        if (swapped) card.classList.add("panels-swapped")
        document.documentElement.classList.toggle("nk-lib-swapped", swapped)
      } catch {}

      frame.append(leftRail, splitLeft, shell, splitRight, rightRail)

      // Bottom hint bar matching Header preview style (small hyphen, theme icons)
      const hint = el("div", "nk-prev-hdr-hint nk-lhp-hint")
      const chipSwap = el("span", "nk-prev-hdr-chip")
      chipSwap.append(el("span", "nk-ph-ico ico-hint-reorder"), pvEl("span", "", "hintSwapPanels", "Drag panel - swap left / right"))
      const chipTabs = el("span", "nk-prev-hdr-chip")
      chipTabs.append(el("span", "nk-ph-ico ico-hint-mouse"), pvEl("span", "", "hintSwitchTab", "Click tab - News / Friends"))
      hint.append(chipSwap, chipTabs)

      card.append(frame, hint)
    })
    if (libHomeCard) {
      const topVal = (readFieldValue(content, "library home header") || "stats and filters").toLowerCase()
      const showStats = topVal.includes("stat")
      const showFilters = topVal.includes("filter")
      const heroVal = (readFieldValue(content, "last played game") || "big").toLowerCase()
      const heroRow = heroVal.includes("row")
      const rcRaw = (readFieldValue(content, "recent games cover") || "").toLowerCase()
      const rcMode = rcRaw
        ? (rcRaw.includes("game page") || rcRaw.includes("hero") || rcRaw.includes("баннер страницы") ? "hero"
          : (rcRaw === "steam" || rcRaw.includes("vertical") || rcRaw.includes("вертикаль")) ? "cover"
          : "header")
        : (hasStylesheet("Recent Hero.css") ? "hero" : hasStylesheet("Recent Cover.css") ? "cover" : "header")
      const hideShelf = readFieldValue(content, "hide add shelf") === "yes"
      const famVal = (readFieldValue(content, "family sharing copies badge") || "show").toLowerCase()
      const hideCopies = famVal.includes("hide")

      // Sync Game List Style & Not Installed Games (live DOM -> picked cache -> stylesheet fallback)
      const glVal = (readFieldValue(content, "game list style") || "").toLowerCase()
      const glStyle = glVal
        ? (glVal.includes("classic") || glVal.includes("compact") ? "classic" : glVal.includes("cover") || glVal.includes("icon") ? "covers" : "plaques")
        : (window.__nkPickedGlStyle || (hasStylesheet("Compact.css") ? "classic" : hasStylesheet("Icons.css") ? "covers" : "plaques"))
      const niVal = (readFieldValue(content, "not installed games") || "").toLowerCase()
      const isDim = niVal ? niVal.includes("dim") : (hasStylesheet("Dim Not Installed.css") || hasStylesheet("Dim and Hide Not Installed Label.css"))
      const isHideLbl = niVal ? niVal.includes("hide") : (hasStylesheet("Hide Not Installed Label.css") || hasStylesheet("Dim and Hide Not Installed Label.css"))

      // Sync Game List Controls, Button Order, and Library Side Panel
      const ctrlVal = (readFieldValue(content, "game list controls") || "").toLowerCase()
      const isCtrlBottom = ctrlVal ? ctrlVal.includes("bottom") : hasStylesheet("Controls Bottom.css")
      const ordVal = (readFieldValue(content, "game list button order") || "").toLowerCase()
      const isSearchLeft = ordVal ? ordVal.includes("search") : hasStylesheet("Controls Search Left.css")
      const sideVal = (readFieldValue(content, "library side panel") || "").toLowerCase()
      const sideMode = sideVal
        ? (sideVal.includes("none") ? "none" : sideVal.includes("news") ? "news" : sideVal.includes("friend") ? "friends" : "both")
        : (hasStylesheet("Side none.css") ? "none" : hasStylesheet("Side news.css") ? "news" : hasStylesheet("Side friends.css") ? "friends" : "both")
      const gpVal = (readFieldValue(content, "game page layout") || "").toLowerCase()
      const gpLayout = gpVal
        ? (gpVal.includes("bar") || gpVal.includes("полос") ? "bar" : (gpVal.includes("compact") || gpVal.includes("компакт")) ? "compact" : "center")
        : (hasStylesheet("Game%20Page/Options/Bar.css") || hasStylesheet("Game Page/Options/Bar.css") ? "bar"
          : (hasStylesheet("Game%20Page/Options/Compact.css") || hasStylesheet("Game Page/Options/Compact.css")) ? "compact"
          : "center")

      libHomeCard.classList.toggle("hide-stats", !showStats)
      libHomeCard.classList.toggle("hide-filters", !showFilters)
      libHomeCard.classList.toggle("hero-row", heroRow)
      libHomeCard.classList.toggle("gp-center", gpLayout === "center")
      libHomeCard.classList.toggle("gp-bar", gpLayout === "bar")
      libHomeCard.classList.toggle("gp-compact", gpLayout === "compact")
      libHomeCard.classList.toggle("rc-header", rcMode === "header")
      libHomeCard.classList.toggle("rc-hero", rcMode === "hero")
      libHomeCard.classList.toggle("rc-cover", rcMode === "cover")
      libHomeCard.classList.toggle("hide-shelf", hideShelf)
      libHomeCard.classList.toggle("hide-copies", hideCopies)
      libHomeCard.classList.toggle("gl-classic", glStyle === "classic")
      libHomeCard.classList.toggle("gl-plaques", glStyle === "plaques")
      libHomeCard.classList.toggle("gl-covers", glStyle === "covers")
      libHomeCard.classList.toggle("ni-dim", isDim)
      libHomeCard.classList.toggle("ni-hide-label", isHideLbl)
      libHomeCard.classList.toggle("ctrl-bottom", isCtrlBottom)
      libHomeCard.classList.toggle("search-left", isSearchLeft)
      libHomeCard.classList.toggle("side-none", sideMode === "none")
      libHomeCard.classList.toggle("side-news-only", sideMode === "news")
      libHomeCard.classList.toggle("side-friends-only", sideMode === "friends")

      for (const img of libHomeCard.querySelectorAll(".nk-lhp-lr-sq img")) {
        const want = glStyle === "covers" ? (img.dataset.cover || img.dataset.icon) : (img.dataset.icon || img.dataset.cover)
        if (want && img.getAttribute("src") !== want) img.src = want
      }
      for (const tile of libHomeCard.querySelectorAll(".nk-lhp-tile")) {
        const g = tile._nkGame
        const im = tile.querySelector("img")
        if (!g || !im || im.dataset.nkMode === rcMode) continue
        im.dataset.nkMode = rcMode
        const list = rcMode === "hero"
          ? [...(g.heroFallbacks || [g.header, g.cover, g.icon])]
          : rcMode === "cover"
            ? [g.cover, g.icon]
            : [...(g.headerFallbacks || [g.header, g.cover, g.icon])]
        const srcs = list.filter(Boolean)
        const tryNext = () => {
          srcs.shift()
          if (srcs.length) im.src = srcs[0]
        }
        im.onload = () => { if (im.naturalWidth <= 10 || im.naturalHeight <= 10) tryNext() }
        im.onerror = tryNext
        if (srcs.length) im.src = srcs[0]
      }
      const offSub = libHomeCard.querySelector(".nk-lhp-lr-row.off .nk-lhp-lr-sub")
      if (offSub) {
        offSub.textContent = isHideLbl ? (offSub.dataset.hrs || "") : pv("notInstalled", offSub.dataset.notInst || "Not installed")
      }

      // Sync right tab active state
      const activeTab = sideMode === "news" ? "news" : sideMode === "friends" ? "friends" : (libHomeCard.dataset.rtab || "friends")
      const rightRail = libHomeCard.querySelector(".nk-lhp-right")
      if (rightRail) {
        rightRail.classList.toggle("tab-news", activeTab === "news")
        rightRail.classList.toggle("tab-friends", activeTab === "friends")
        for (const b of rightRail.querySelectorAll(".nk-lhp-rtab")) b.classList.toggle("active", b.dataset.rtab === activeTab)
      }

      // Populate live online/in-game friends grouped like real Library Layout.css (.nk-lib-game + .nk-lib-friend + .nk-lib-chat)
      const fList = libHomeCard.querySelector(".nk-lhp-rflist")
      if (fList) {
        const friends = getOnlineFriendsSample(6)
        const sig = friends.map(f => `${f.name}:${f.inGame ? 1 : 0}:${f.game}`).join("|")
        if (fList.dataset.sig !== sig) {
          fList.dataset.sig = sig
          fList.innerHTML = ""
          const mkFriendRow = (f, inGroup) => {
            const row = el("div", "nk-lhp-rfrow" + (f.inGame ? " ingame" : " online") + (f.away ? " away" : "") + (inGroup ? " in-group" : ""))
            const av = el("div", "nk-lhp-rr-av")
            updateAvatarNode(av, { name: f.name, avatar: f.avatar, frame: f.frame })
            const meta = el("div", "nk-lhp-rfmeta")
            meta.append(el("div", "nk-lhp-rfname", f.name))
            meta.append(el("div", "nk-lhp-rfsub", f.inGame ? pv("inGame", "In-Game") : pv("online", "Online")))
            const chatBtn = el("span", "nk-lhp-chat-btn")
            chatBtn.append(el("span", "nk-lhp-ico ico-chat"))
            row.append(av, meta, chatBtn)
            return row
          }
          // Group in-game friends by game name
          const byGame = new Map()
          const onlineOnly = []
          for (const f of friends) {
            if (f.inGame && f.game) {
              if (!byGame.has(f.game)) byGame.set(f.game, [])
              byGame.get(f.game).push(f)
            } else {
              onlineOnly.push(f)
            }
          }
          for (const [gameName, list] of byGame.entries()) {
            const grp = el("div", "nk-lhp-fgame")
            const hd = el("div", "nk-lhp-fghead")
            const gIcon = list.find(x => x.gameIcon)?.gameIcon || ""
            if (gIcon) {
              const gi = el("img", "nk-lhp-fgico")
              gi.src = gIcon
              gi.draggable = false
              hd.append(gi)
            }
            hd.append(el("span", "nk-lhp-fgname", gameName), el("span", "nk-lhp-fgcnt", `· ${list.length}`))
            grp.append(hd)
            for (const f of list) grp.append(mkFriendRow(f, true))
            fList.append(grp)
          }
          for (const f of onlineOnly) fList.append(mkFriendRow(f, false))
        }
      }
    }

    const gpCard = ensureSectionPreview(content, isUI, ["game page", "страница игры"], "nk-prev-game-page", card => {
      const games = getLibrarySampleGames()
      const sh = window.NEVKO_SHARED || window.opener || window
      const store = sh?.appStore
      const shell = el("div", "nk-gpp-shell")

      // Guarantee banner, logo, title & playtime ALL come from the EXACT SAME appid!
      const findLiveImg = test => [...document.querySelectorAll("img")].find(img => !img.closest(".MillenniumDesktopSidebar") && test(img))
      const liveHeroEl = findLiveImg(i => i.src.includes("steamloopback.host/clientassets/libraryhero/"))
      const liveMatch = liveHeroEl?.src?.match(/libraryhero\/(\d+)\//)
      const liveAppId = liveMatch ? Number(liveMatch[1]) : 0
      const liveApp = liveAppId ? store?.GetAppOverviewByAppID?.(liveAppId) : null

      const appid = liveAppId || games[0]?.appid || 0
      card.dataset.nkEmpty = (!liveAppId && games[0]?.isEmpty) ? "1" : "0"
      const gameName = liveApp?.display_name || games[0]?.name || "Game"
      const gameHrs = liveApp ? formatLibHours(liveApp.minutes_playtime_forever || 0) : (games[0]?.hrs || "42 h")
      const heroSrc = liveHeroEl?.src || (appid ? `https://shared.steamstatic.com/store_item_assets/steam/apps/${appid}/library_hero.jpg` : (games[0]?.header || ""))
      const liveLogoEl = appid ? findLiveImg(i => (i.classList.contains("TitleLogo") || i.src.includes("/logo.png")) && i.src.includes(`/${appid}/`)) : null

      // Banner (mirrors real Game Page hero proportions & controls only)
      const banner = el("div", "nk-gpp-banner")
      const bImg = el("img", "nk-gpp-hero")
      bImg.draggable = false
      const fallbackHdr = games.find(g => g.appid === appid)?.header || (appid ? `https://shared.steamstatic.com/store_item_assets/steam/apps/${appid}/header.jpg` : "")
      if (fallbackHdr) {
        bImg.onerror = () => {
          bImg.onerror = null
          bImg.src = fallbackHdr
        }
      }
      bImg.src = heroSrc
      banner.append(bImg)

      const bLogo = el("div", "nk-gpp-logo")
      if (liveLogoEl?.src) {
        const li = el("img")
        li.src = liveLogoEl.src
        li.draggable = false
        bLogo.append(li)
        banner.append(bLogo)
      }

      // Stats plaque (1:1 match to Game Page.css: Last Played text-only -> Playtime with clock -> 1px divider -> Cloud icon only)
      const inPageStats = liveAppId ? document.querySelector(".Aq5NYlWgszU-.InPage .GameStatsSection") : null
      const lpLbl = inPageStats?.querySelector(".LastPlayed .PlayBarLabel")?.textContent?.trim() || pv("lastPlayed", "Last played")
      const lpVal = inPageStats?.querySelector(".LastPlayed .PlayBarDetailLabel")?.textContent?.trim() || pv("today", "Today")
      const ptLbl = inPageStats?.querySelector(".Playtime .PlayBarLabel")?.textContent?.trim() || pv("playtime", "Playtime")
      const ptVal = inPageStats?.querySelector(".Playtime .PlayBarDetailLabel")?.textContent?.trim() || gameHrs

      const stats = el("div", "nk-gpp-stats")
      const lpItem = el("div", "nk-gpp-stat")
      const lpTx = el("div", "nk-gpp-stext")
      lpTx.append(el("span", "nk-gpp-slbl", lpLbl), el("span", "nk-gpp-sval", lpVal))
      lpItem.append(lpTx)

      const ptItem = el("div", "nk-gpp-stat")
      const ptTx = el("div", "nk-gpp-stext")
      ptTx.append(el("span", "nk-gpp-slbl", ptLbl), el("span", "nk-gpp-sval", ptVal))
      ptItem.append(el("span", "nk-gpp-sico ico-stat-clock"), ptTx)

      const cloudItem = el("div", "nk-gpp-stat is-cloud")
      cloudItem.append(el("span", "nk-gpp-sico ico-stat-cloud"))

      stats.append(lpItem, ptItem, cloudItem)

      // Action buttons in exact order: Favorite -> Info -> Settings
      const rBtns = el("div", "nk-gpp-rbtns")
      for (const cls of ["ico-heart", "ico-info", "ico-gear"]) {
        const rb = el("span", "nk-gpp-rb")
        rb.append(el("span", "nk-gpp-ico " + cls))
        rBtns.append(rb)
      }

      // Play button row (exact Steam play label if open, else "Play")
      const playText = (() => {
        if (!liveAppId) return pv("play", "Play")
        const btn = [...document.querySelectorAll(".ActionSection button")].find(b => !b.closest(".MillenniumDesktopSidebar") && b.textContent?.trim())
        return btn?.textContent?.trim() || pv("play", "Play")
      })()
      const play = el("div", "nk-gpp-play")
      play.append(el("span", "nk-gpp-ico ico-play"), el("span", "", playText))

      const ctrlBar = el("div", "nk-gpp-ctrl")
      ctrlBar.append(play, stats, rBtns)

      // Links plaque (real Steam icons from Game Page.css)
      const liveLinks = liveAppId ? [...document.querySelectorAll("[data-nk-link]")].filter(e => !e.closest(".MillenniumDesktopSidebar") && e.getAttribute("data-nk-link") !== "more") : []
      const ICON_BY_KEY = {
        store: "ico-store",
        hub: "ico-hub",
        points: "ico-points",
        discussions: "ico-disc",
        guides: "ico-guides",
        support: "ico-sup",
        workshop: "ico-hub",
        dlc: "ico-points",
        news: "ico-disc",
        market: "ico-store",
      }
      const linkDefs = liveLinks.length
        ? liveLinks.slice(0, 6).map(e => [ICON_BY_KEY[e.getAttribute("data-nk-link")] || "ico-store", (e.textContent || "").trim()])
        : [["ico-store", pv("store", "Store")], ["ico-hub", pv("community", "Community")], ["ico-points", pv("pointsShop", "Points Shop")], ["ico-disc", pv("discussions", "Discussions")], ["ico-guides", pv("guides", "Guides")], ["ico-sup", pv("support", "Support")]]

      const links = el("div", "nk-gpp-links")
      linkDefs.forEach(([ico, lbl], idx) => {
        const l = el("span", "nk-gpp-link" + (idx >= 4 ? " extra-link" : ""))
        l.append(el("span", "nk-gpp-ico " + ico), el("span", "nk-gpp-ltxt", lbl))
        links.append(l)
      })

      const bottomRow = el("div", "nk-gpp-bottom")
      bottomRow.append(ctrlBar, links)

      banner.append(bottomRow)
      shell.append(banner)
      card.append(shell)
    })
    if (gpCard) {
      const layVal = (readFieldValue(content, "game page layout") || "").toLowerCase()
      const isBar = layVal ? layVal.includes("bar") : hasStylesheet("Bar.css")
      const isCompact = layVal ? layVal.includes("compact") : hasStylesheet("Game Page/Options/Compact.css")
      const banVal = (readFieldValue(content, "game page banner size") || "").toLowerCase()
      const banMode = banVal
        ? (banVal.includes("medium small") ? "ms"
          : banVal.includes("medium large") ? "ml"
          : banVal.includes("minimal") ? "min"
          : banVal.includes("large") ? "lg"
          : "std")
        : (hasStylesheet("Banner Medium Small.css") ? "ms"
          : hasStylesheet("Banner Medium Large.css") ? "ml"
          : hasStylesheet("Banner Minimal.css") ? "min"
          : hasStylesheet("Banner Large.css") ? "lg"
          : "std")
      const sideVal = (readFieldValue(content, "game page side") || "").toLowerCase()
      const isMirrored = sideVal ? sideVal.includes("right") : hasStylesheet("Game Page/Options/Mirrored.css")
      const lnkVal = (readFieldValue(content, "game page links") || "").toLowerCase()
      const lnkMode = lnkVal
        ? (lnkVal.includes("icon") && lnkVal.includes("text") ? "both" : lnkVal.includes("icon") ? "icons" : "text")
        : (hasStylesheet("Links Icons.css") ? "icons" : hasStylesheet("Links Text and Icons.css") ? "both" : "text")

      gpCard.classList.toggle("lay-bar", isBar)
      gpCard.classList.toggle("lay-compact", isCompact)
      gpCard.classList.toggle("lay-mirrored", isMirrored)
      gpCard.classList.toggle("ban-min", banMode === "min")
      gpCard.classList.toggle("ban-ms", banMode === "ms")
      gpCard.classList.toggle("ban-std", banMode === "std")
      gpCard.classList.toggle("ban-ml", banMode === "ml")
      gpCard.classList.toggle("ban-lg", banMode === "lg")
      gpCard.classList.toggle("links-icons", lnkMode === "icons")
      gpCard.classList.toggle("links-text", lnkMode === "text")
    }
    content.querySelector(".nk-prev-placeholder-cw")?.remove()

    // 6. Chats -> Emoticons, Stickers & GIFs: exact 1:1 replica of real NEVKO-UI Picker (measured via DevTools: 376px outer, 32px rail | 320px content, gap 8px)
    const EMOJI_SAMPLES = [
      ["😀", "1f600"], ["😎", "1f60e"], ["🔥", "1f525"], ["❤️", "2764-fe0f"], ["👍", "1f44d"], ["🎮", "1f3ae"],
      ["😂", "1f602"], ["🥳", "1f973"], ["💀", "1f480"], ["✨", "2728"], ["🤝", "1f91d"], ["🚀", "1f680"],
      ["👀", "1f440"], ["💯", "1f4af"], ["🎉", "1f389"], ["🫡", "1fae1"], ["😈", "1f608"], ["⭐", "2b50"],
      ["🥶", "1f976"], ["🤔", "1f914"], ["🥹", "1f979"], ["🫠", "1fae0"], ["😴", "1f634"], ["⚡", "26a1"],
      ["🍕", "1f355"], ["🎯", "1f3af"], ["🏆", "1f3c6"],
    ]
    const STEAM_EMO_URL = name => `https://community.steamstatic.com/economy/emoticon/${encodeURIComponent(name)}`
    const STEAM_STICKER_URL = name => `https://community.steamstatic.com/economy/sticker/${encodeURIComponent(name)}`
    const getSteamStickers = (limit = 12) => {
      try {
        const sh = window.NEVKO_SHARED || window.opener || window
        const em = sh?.g_FriendsUIApp?.ChatStore?.EmoticonStore || sh?.g_FriendsUIApp?.EmoticonStore
        const out = []
        const seen = new Set()
        for (const list of [em?.m_rgRecentStickers || [], em?.m_rgStickers || []]) {
          for (const s of list) {
            const n = s?.name
            if (!n || seen.has(n)) continue
            seen.add(n)
            out.push(n)
            if (out.length >= limit) return out
          }
        }
        return out
      } catch {
        return []
      }
    }
    const getSteamEmoticons = (limit = 27) => {
      try {
        const sh = window.NEVKO_SHARED || window.opener || window
        const em = sh?.g_FriendsUIApp?.ChatStore?.EmoticonStore || sh?.g_FriendsUIApp?.EmoticonStore
        const out = []
        const seen = new Set()
        for (const list of [em?.recent_emoticons || em?.m_rgRecentEmoticons || [], em?.emoticon_list || em?.m_rgEmoticons || []]) {
          for (const e of list) {
            const n = e?.name
            if (!n || seen.has(n)) continue
            seen.add(n)
            out.push(n)
            if (out.length >= limit) return out
          }
        }
        return out
      } catch {
        return []
      }
    }
    const EMO_ICO_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" fill="none"><path fill="currentColor" fill-rule="evenodd" clip-rule="evenodd" d="M18 3C15.0333 3 12.1332 3.87973 9.66645 5.52796C7.19972 7.17618 5.27713 9.51886 4.14181 12.2597C3.0065 15.0006 2.70945 18.0166 3.28823 20.9264C3.86701 23.8361 5.29562 26.5088 7.3934 28.6066C9.49119 30.7044 12.1639 32.133 15.0737 32.7118C17.9834 33.2906 20.9994 32.9935 23.7403 31.8582C26.4811 30.7229 28.8238 28.8003 30.472 26.3336C32.1203 23.8668 33 20.9667 33 18C33 16.0302 32.612 14.0796 31.8582 12.2597C31.1044 10.4399 29.9995 8.78628 28.6066 7.3934C27.2137 6.00052 25.5601 4.89563 23.7403 4.14181C21.9204 3.38799 19.9698 3 18 3ZM9.00001 15C9.00001 14.4067 9.17595 13.8266 9.5056 13.3333C9.83524 12.8399 10.3038 12.4554 10.852 12.2284C11.4001 12.0013 12.0033 11.9419 12.5853 12.0576C13.1672 12.1734 13.7018 12.4591 14.1213 12.8787C14.5409 13.2982 14.8266 13.8328 14.9424 14.4147C15.0581 14.9967 14.9987 15.5999 14.7716 16.1481C14.5446 16.6962 14.1601 17.1648 13.6667 17.4944C13.1734 17.8241 12.5934 18 12 18C11.2044 18 10.4413 17.6839 9.87869 17.1213C9.31608 16.5587 9.00001 15.7956 9.00001 15ZM24 18C23.4067 18 22.8266 17.8241 22.3333 17.4944C21.8399 17.1648 21.4554 16.6962 21.2284 16.1481C21.0013 15.5999 20.9419 14.9967 21.0576 14.4147C21.1734 13.8328 21.4591 13.2982 21.8787 12.8787C22.2982 12.4591 22.8328 12.1734 23.4147 12.0576C23.9967 11.9419 24.5999 12.0013 25.1481 12.2284C25.6962 12.4554 26.1648 12.8399 26.4944 13.3333C26.8241 13.8266 27 14.4067 27 15C27 15.7956 26.6839 16.5587 26.1213 17.1213C25.5587 17.6839 24.7957 18 24 18ZM26.3149 23.6788C26.7672 22.8295 27 21.9193 27 21H18H9C9 21.9193 9.23279 22.8295 9.68508 23.6788C10.1374 24.5281 10.8003 25.2997 11.636 25.9497C12.4718 26.5998 13.4639 27.1154 14.5558 27.4672C15.6478 27.8189 16.8181 28 18 28C19.1819 28 20.3522 27.8189 21.4442 27.4672C22.5361 27.1154 23.5282 26.5998 24.364 25.9497C25.1997 25.2997 25.8626 24.5281 26.3149 23.6788Z"></path></svg>'
    const STICKER_ICO_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" fill="none"><path fill="currentColor" d="M8 4C5.79086 4 4 5.79086 4 8V27C4 29.2091 5.79086 31 8 31H13V20C13 16.134 16.134 13 20 13H31V8C31 5.79086 29.2091 4 27 4H8Z"></path><path fill="currentColor" d="M16 20C16 17.7909 17.7909 16 20 16H31L16 31V20Z"></path><path fill="currentColor" d="M29 24.0625V25C29 25.2671 28.9738 25.5282 28.9239 25.7806L30.8858 26.1688C30.9609 25.7892 31 25.3982 31 25V24.0625H29Z"></path><path fill="currentColor" d="M28.3263 27.2225C28.0342 27.6587 27.6587 28.0342 27.2225 28.3263L28.3351 29.9882C28.9885 29.5507 29.5507 28.9885 29.9882 28.3351L28.3263 27.2225Z"></path><path fill="currentColor" d="M21 29H22.1875V31H19L21 29Z"></path><path fill="currentColor" d="M24.0625 29H25C25.2671 29 25.5282 28.9738 25.7806 28.9239L26.1688 30.8858C25.7892 30.9609 25.3982 31 25 31H24.0625V29Z"></path><path fill="currentColor" d="M29 22.1875V21L31 19V22.1875H29Z"></path></svg>'
    const SPARK_ICO_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" fill="none"><path fill="currentColor" d="M14.7163 7.6875L17.2476 15.5344C17.564 16.6102 18.4499 17.4328 19.5257 17.8125L27.3726 20.3438L19.5257 22.875C18.4499 23.1914 17.6273 24.0773 17.2476 25.1531L14.7163 33L12.1851 25.1531C11.8687 24.0773 10.9827 23.2547 9.90696 22.875L2.06009 20.3438L9.90696 17.8125C10.9827 17.4961 11.8054 16.6102 12.1851 15.5344L14.7163 7.6875Z"></path><path fill="currentColor" d="M24.488 3L25.7861 7.06499C25.9591 7.63321 26.3918 8.07031 26.9543 8.24514L30.9784 9.55643L26.9543 10.8677C26.3918 11.0426 25.9591 11.4796 25.7861 12.0479L24.488 16.1129L23.1899 12.0479C23.0168 11.4796 22.5841 11.0426 22.0216 10.8677L17.9976 9.55643L22.0216 8.24514C22.5841 8.07031 23.0168 7.63321 23.1899 7.06499L24.488 3Z"></path><path fill="currentColor" d="M8.11778 3.9375L8.76682 5.99185C8.85336 6.25411 9.0697 6.47265 9.32932 6.56007L11.363 7.21571L9.32932 7.87136C9.0697 7.95878 8.85336 8.17732 8.76682 8.43958L8.11778 10.4939L7.46874 8.43958C7.3822 8.17732 7.16586 7.95878 6.90624 7.87136L4.87259 7.21571L6.90624 6.56007C7.16586 6.47265 7.3822 6.25411 7.46874 5.99185L8.11778 3.9375Z"></path><path fill="currentColor" d="M30.6178 12.375L31.2668 14.4293C31.3534 14.6916 31.5697 14.9102 31.8293 14.9976L33.863 15.6532L31.8293 16.3089C31.5697 16.3963 31.3534 16.6148 31.2668 16.8771L30.6178 18.9314L29.9687 16.8771C29.8822 16.6148 29.6659 16.3963 29.4062 16.3089L27.3726 15.6532L29.4062 14.9976C29.6659 14.9102 29.8822 14.6916 29.9687 14.4293L30.6178 12.375Z"></path><path fill="currentColor" d="M25.9303 24.5625L26.5793 26.6168C26.6659 26.8791 26.8822 27.0977 27.1418 27.1851L29.1755 27.8407L27.1418 28.4964C26.8822 28.5838 26.6659 28.8023 26.5793 29.0646L25.9303 31.1189L25.2812 29.0646C25.1947 28.8023 24.9784 28.5838 24.7187 28.4964L22.6851 27.8407L24.7187 27.1851C24.9784 27.0977 25.1947 26.8791 25.2812 26.6168L25.9303 24.5625Z"></path></svg>'
    const EMOJI_CDN = (set, code) => `https://cdn.jsdelivr.net/npm/emoji-datasource-${set}@15.1.2/img/${set}/64/${code}.png`

    const fillEmoGrid = (grid, pack, setKey) => {
      const key = `${pack}:${setKey}`
      if (grid.dataset.nkGridKey === key && grid.children.length) return
      grid.dataset.nkGridKey = key
      grid.innerHTML = ""
      if (pack === "steam") {
        const names = getSteamEmoticons(27)
        if (names.length) {
          for (const n of names) {
            const cell = el("span", "nk-pe-emo")
            cell.title = `:${n}:`
            const img = el("img", "nk-pe-emo-img")
            img.src = STEAM_EMO_URL(n)
            img.draggable = false
            cell.append(img)
            grid.append(cell)
          }
          return
        }
      }
      for (const [ch, code] of EMOJI_SAMPLES) {
        const cell = el("span", "nk-pe-emo")
        if (setKey) {
          const img = el("img", "nk-pe-emo-img")
          img.src = EMOJI_CDN(setKey, code)
          img.draggable = false
          cell.append(img)
        } else {
          cell.textContent = ch
        }
        grid.append(cell)
      }
    }

    const emojiCard = ensureSectionPreview(content, isChats, ["emoticons, stickers & gifs", "emoticons", "смайлики, стикеры и gif", "смайлик", "эмодзи"], "nk-prev-emoji", card => {
      const shell = el("div", "nk-pe-shell")

      // Left vertical icon rail (in Side Panel mode flips to top horizontal row, matching Emoticon Panel.css)
      const rail = el("div", "nk-pe-rail")
      const mkRailBtn = (id, label, icoHtml, disabled = false) => {
        const b = el("button", "nk-pe-rail-btn" + (id === "emo" ? " act" : ""))
        b.type = "button"
        b.dataset.tab = id
        b.title = disabled ? pv("noEffectsSettings", "No settings for Effects") : label
        if (icoHtml) b.innerHTML = icoHtml
        else b.textContent = label
        if (disabled) {
          b.disabled = true
          return b
        }
        b.addEventListener("click", event => {
          event.stopPropagation()
          card.dataset.activeTab = id
          for (const t of rail.querySelectorAll(".nk-pe-rail-btn")) t.classList.toggle("act", t.dataset.tab === id)
          for (const p of main.querySelectorAll(".nk-pe-pane")) p.classList.toggle("act", p.dataset.pane === id)
          const showSearch = id === "emo" ? card.dataset.activePack !== "emoji" : true
          search.classList.toggle("is-hidden", !showSearch)
          packs.classList.toggle("is-hidden", id !== "emo")
          const srcName = (card.dataset.gifSrc || "GIPHY")
          searchTxt.textContent = id === "gif" ? pv("searchOn", "Search %s", srcName) : pv("searchDot", "Search...")
        })
        return b
      }
      rail.append(
        mkRailBtn("emo", pv("emoticons", "Emoticons"), EMO_ICO_SVG),
        mkRailBtn("stk", pv("stickers", "Stickers"), STICKER_ICO_SVG),
        mkRailBtn("gif", "GIF", ""),
        mkRailBtn("fx", pv("effects", "Effects"), SPARK_ICO_SVG, true),
      )

      // Right main panel: exact 320px width (flex-wrap items with 2px gap just like real .ItemList!)
      const main = el("div", "nk-pe-main")
      const search = el("div", "nk-pe-search")
      const searchTxt = el("span", "nk-pe-search-txt", pv("searchDot", "Search..."))
      search.append(searchTxt)

      // Pane: Emoticons / Emoji (flex-wrap: 9 / 7 / 6 per row automatically at 20 / 28 / 36px!)
      const emoPane = el("div", "nk-pe-pane act")
      emoPane.dataset.pane = "emo"
      const emoGrid = el("div", "nk-pe-emo-grid")
      emoPane.append(emoGrid)

      // Pane: Stickers (flex-wrap: 6 / 4 / 3 per row automatically at 40 / 64 / 92px!)
      const stkPane = el("div", "nk-pe-pane")
      stkPane.dataset.pane = "stk"
      const stkRow = el("div", "nk-pe-stk-row")
      const stickerNames = getSteamStickers(12)
      if (stickerNames.length) {
        for (const n of stickerNames) {
          const st = el("span", "nk-pe-stk")
          st.title = n
          const img = el("img", "nk-pe-stk-img")
          img.src = STEAM_STICKER_URL(n)
          img.draggable = false
          const freeze = () => {
            if (!img.complete || !img.naturalWidth) return
            try {
              let cv = img.previousElementSibling
              if (!cv?.classList?.contains("nk-pe-stk-still")) {
                cv = document.createElement("canvas")
                cv.className = "nk-pe-stk-still"
                img.before(cv)
              }
              if (cv.dataset.nkSource === img.src) return
              cv.dataset.nkSource = img.src
              cv.width = img.naturalWidth
              cv.height = img.naturalHeight
              cv.getContext("2d").drawImage(img, 0, 0)
              img.dataset.nkStill = "1"
            } catch {}
          }
          img.addEventListener("load", freeze, { once: true })
          st.append(img)
          if (img.complete && img.naturalWidth) freeze()
          stkRow.append(st)
        }
      } else {
        for (const glyph of ["👾", "🐱", "🚀", "🎮"]) stkRow.append(el("span", "nk-pe-stk", glyph))
      }
      stkPane.append(stkRow)

      // Pane: GIFs (exact Gif Picker.css layout: 3-col rows gap 4px + [GIPHY/KLIPY | Favorites | Sent])
      const gifPane = el("div", "nk-pe-pane")
      gifPane.dataset.pane = "gif"
      const gifGrid = el("div", "nk-pe-gif-grid")
      for (const txt of ["GG", "NICE", "WAIT", "LOL", "WP", "HYP"]) {
        const g = el("span", "nk-pe-gif")
        g.append(el("span", "nk-pe-gif-tag", "GIF"), el("span", "nk-pe-gif-lbl", txt))
        gifGrid.append(g)
      }
      const gifSecs = el("div", "nk-pe-gif-secs")
      for (const [i, pvKey, lbl] of [[0, "", "GIPHY"], [1, "favorites", "Favorites"], [2, "sent", "Sent"]]) {
        const gb = pvKey ? pvEl("button", "nk-pe-gif-sec", pvKey, lbl) : el("button", "nk-pe-gif-sec act", lbl)
        gb.type = "button"
        if (i === 0) gb.dataset.gifSrcBtn = "1"
        gifSecs.append(gb)
      }
      gifPane.append(gifGrid, gifSecs)

      // Pane: Effects
      const fxPane = el("div", "nk-pe-pane")
      fxPane.dataset.pane = "fx"
      fxPane.append(pvEl("span", "nk-pe-meta", "roomEffects", "Room effects: Fireworks · Snow · Confetti · Balloons"))

      // Bottom Steam / Emoji switch (pinned at bottom of 320px main column)
      const packs = el("div", "nk-pe-packs")
      const mkPack = (id, label) => {
        const b = el("button", "nk-pe-pack" + (id === "steam" ? " act" : ""), label)
        b.type = "button"
        b.dataset.pack = id
        b.addEventListener("click", event => {
          event.stopPropagation()
          card.dataset.activePack = id
          for (const x of packs.querySelectorAll(".nk-pe-pack")) x.classList.toggle("act", x.dataset.pack === id)
          search.classList.toggle("is-hidden", id === "emoji")
          fillEmoGrid(emoGrid, id, card.dataset.nkEmojiSet || "twitter")
        })
        return b
      }
      packs.append(mkPack("steam", "Steam"), (() => { const b = mkPack("emoji", pv("emoji", "Emoji")); b.dataset.nkPv = "emoji"; return b })())

      main.append(search, emoPane, stkPane, gifPane, fxPane, packs)
      shell.append(rail, main)

      card.dataset.activeTab = "emo"
      card.dataset.activePack = "steam"
      card.dataset.gifSrc = "GIPHY"
      card.append(shell)
    })
    if (emojiCard) {
      const eSizeRaw = (readFieldValue(content, "emoticon size") || "small").toLowerCase()
      const eSize = eSizeRaw.includes("large") ? "lg" : eSizeRaw.includes("medium") ? "md" : "sm"
      const sSizeRaw = (readFieldValue(content, "sticker size") || "small").toLowerCase()
      const sSize = sSizeRaw.includes("large") ? "lg" : sSizeRaw.includes("medium") ? "md" : "sm"
      const stkAnim = (readFieldValue(content, "sticker animation") || "").toLowerCase().includes("always")
      const gifAnim = (readFieldValue(content, "gif animation") || "").toLowerCase().includes("always")
      const sidePanel = readFieldValue(content, "emoticon side panel") === "yes"
      const gifSrcRaw = (readFieldValue(content, "gif source") || "giphy").toLowerCase()
      const gifSrc = gifSrcRaw.includes("klipy") ? "KLIPY" : "GIPHY"
      const styleRaw = (readFieldValue(content, "emoji style") || "twitter").toLowerCase()
      const setKey = ["apple", "google", "twitter", "facebook"].find(s => styleRaw.includes(s)) || ""
      const activePack = emojiCard.dataset.activePack || "steam"
      const activeTab = emojiCard.dataset.activeTab || "emo"

      emojiCard.dataset.emoSize = eSize
      emojiCard.dataset.stkSize = sSize
      emojiCard.dataset.nkEmojiSet = setKey
      emojiCard.dataset.gifSrc = gifSrc
      emojiCard.classList.toggle("stk-always", stkAnim)
      emojiCard.classList.toggle("gif-always", gifAnim)
      emojiCard.classList.toggle("is-side-panel", sidePanel)

      const srcBtn = emojiCard.querySelector('[data-gif-src-btn="1"]')
      if (srcBtn) srcBtn.textContent = gifSrc
      const searchTxt = emojiCard.querySelector(".nk-pe-search-txt")
      if (searchTxt) searchTxt.textContent = activeTab === "gif" ? pv("searchOn", "Search %s", gifSrc) : pv("searchDot", "Search...")

      const emoGrid = emojiCard.querySelector(".nk-pe-emo-grid")
      if (emoGrid) fillEmoGrid(emoGrid, activePack, setKey)

      // Ensure still canvases are drawn for any already-loaded sticker APNGs
      if (!stkAnim) {
        for (const img of emojiCard.querySelectorAll(".nk-pe-stk > img.nk-pe-stk-img")) {
          if (img.dataset.nkStill || !img.complete || !img.naturalWidth) continue
          try {
            let cv = img.previousElementSibling
            if (!cv?.classList?.contains("nk-pe-stk-still")) {
              cv = document.createElement("canvas")
              cv.className = "nk-pe-stk-still"
              img.before(cv)
            }
            cv.dataset.nkSource = img.src
            cv.width = img.naturalWidth
            cv.height = img.naturalHeight
            cv.getContext("2d").drawImage(img, 0, 0)
            img.dataset.nkStill = "1"
          } catch {}
        }
      }
    }
  }

  let activeSettingsDdLabels = null
  let activeSettingsDdTimer = 0
  const DD_ITEM_SEL = ".DialogMenuPosition .DialogDropDownMenu_Item, .DialogMenuPosition .contextMenuItem, .contextMenu.visible .contextMenuItem"
  function translateOpenDropdownPopup() {
    const ST = window.NEVKO_SETTINGS_TEXT
    if (!ST) return
    const enOpts = ST.all?.en?.options
    const hasEditor = !!document.querySelector(EDITOR)
    if (!activeSettingsDdLabels && !hasEditor) return
    const docs = [document]
    try {
      const popups = window.opener?.g_PopupManager?.GetPopups?.()
      if (popups) {
        for (const p of popups) {
          if (p?.window?.document) docs.push(p.window.document)
        }
      }
    } catch {}
    for (const d of docs) {
      for (const item of d.querySelectorAll(DD_ITEM_SEL)) {
        const isDdItem = item.classList?.contains?.("DialogDropDownMenu_Item")
        if (!activeSettingsDdLabels && !(isDdItem && hasEditor)) continue
        const tn = getLeafTextNode(item)
        const cur = tn ? tn.nodeValue.trim() : (item.textContent || "").trim()
        if (!cur) continue
        const orig = (item.dataset.nkOrigVal && cur === item.dataset.nkSetText) ? item.dataset.nkOrigVal : cur
        const allowed = (activeSettingsDdLabels && activeSettingsDdLabels.has(orig)) || (isDdItem && enOpts && Object.prototype.hasOwnProperty.call(enOpts, orig))
        if (!allowed) continue
        item.dataset.nkOrigVal = orig
        const next = ST.option(orig)
        if (next && next !== cur) {
          if (tn) tn.nodeValue = next
          else item.textContent = next
        }
        item.dataset.nkSetText = next || orig
      }
    }
  }

  function applySettingsTranslations(editor) {
    const ST = window.NEVKO_SETTINGS_TEXT
    if (!ST || !editor) return
    for (const btn of editor.querySelectorAll(".nk-set-nav-btn")) {
      const next = ST.tab(btn.dataset.tab)
      if (next && btn.textContent !== next) btn.textContent = next
    }
    const modal = editor.closest(".MillenniumDesktopSidebar")
    const reloadBtn = modal?.querySelector(":scope > .nk-set-reload-btn")
    if (reloadBtn) {
      const rt = pv("reloadUi", "Reload Steam UI")
      if (reloadBtn.title !== rt) { reloadBtn.title = rt; reloadBtn.setAttribute("aria-label", rt) }
    }
    const content = editor.querySelector(CONTENT)
    if (!content) return
    for (const h of content.querySelectorAll(".SettingsDialogSubHeader")) {
      const orig = getOrigHeader(h)
      if (!orig) continue
      const next = ST.section(orig)
      const rst = h.querySelector(":scope > .nk-prev-hdr-reset")
      if (rst) {
        let tn = [...h.childNodes].find(n => n.nodeType === 3 && n.nodeValue.trim())
        if (!tn) {
          tn = document.createTextNode(next)
          h.prepend(tn)
        } else if (tn.nodeValue.trim() !== next) {
          tn.nodeValue = next
        }
      } else if (next && h.textContent !== next) {
        h.textContent = next
      }
      h.dataset.nkSetText = next || orig
    }
    for (const pvNode of content.querySelectorAll("[data-nk-pv]")) {
      const next = ST.preview?.(pvNode.dataset.nkPv)
      if (next && pvNode.textContent !== next) pvNode.textContent = next
    }
    for (const pvNode of content.querySelectorAll("[data-nk-pv-opt]")) {
      const next = ST.option?.(pvNode.dataset.nkPvOpt)
      if (next && pvNode.textContent !== next) pvNode.textContent = next
    }
    for (const row of content.querySelectorAll(".Field, [class*='Field_'], .PanelSectionRow")) {
      const origKey = getOrigFieldKey(row)
      const entry = origKey ? ST.setting(origKey) : null
      if (entry) {
        const lbl = row.querySelector(".FieldLabel, [class*='FieldLabel_']")
        if (lbl) {
          const tn = getDirectTextNode(lbl)
          if (tn) {
            if (tn.nodeValue.trim() !== entry.name) tn.nodeValue = entry.name
          } else {
            lbl.prepend(document.createTextNode(entry.name))
          }
          row.dataset.nkSetLabel = entry.name
        }
        const desc = row.querySelector(".FieldDescription, [class*='FieldDescription_']")
        if (desc && entry.desc && desc.textContent !== entry.desc) {
          desc.textContent = entry.desc
        }
      }
      for (const segBtn of row.querySelectorAll(".nk-set-seg > button")) {
        const origVal = segBtn.dataset.nkOrigVal
        if (!origVal) continue
        const next = ST.option(origVal)
        if (next && segBtn.textContent !== next) segBtn.textContent = next
      }
      const disp = row.querySelector(".DialogDropDown_CurrentDisplay")
      if (disp) {
        const origVal = getOrigDisplay(disp)
        if (origVal) {
          const next = ST.option(origVal)
          if (next && disp.textContent !== next) disp.textContent = next
          disp.dataset.nkSetText = next || origVal
        }
      }
    }
    translateOpenDropdownPopup()
  }

  // =========================================================
  // Colors tab (Variant 3): Theme Base (Main Background + Millennium Override Accent Color)
  // + 5 live Friend Status plaques using real theme rounding & Legacy/Modern status indicator
  // =========================================================
  const CLR_VALVE_AVATARS = {
    online: { name: "Wheatley", url: "https://avatars.fastly.steamstatic.com/6f982210fe9a377fdb74d9a836e4d670f0fd68fc_full.jpg" }, // Portal 2
    afk: { name: "P-body", url: "https://avatars.fastly.steamstatic.com/b11b3505c0d20d0f4f0b726df7d994276b723941_full.jpg" }, // Portal 2
    offline: { name: "Chell", url: "https://avatars.fastly.steamstatic.com/26893ff7fe34a56b5d3181d683974ce4b38439e6_full.jpg" }, // Portal 2
    playing: { name: "Bill", url: "https://avatars.fastly.steamstatic.com/4c76064be169987500e4c7e228aabe3e33e1df47_full.jpg" }, // Left 4 Dead
    playingAfk: { name: "Zoey", url: "https://avatars.fastly.steamstatic.com/764e7f16c7b77bc188873549ec127479300cab8b_full.jpg" }, // Left 4 Dead
  }
  let clrAvatarsPreloaded = false
  const preloadColorAvatars = () => {
    if (clrAvatarsPreloaded) return
    clrAvatarsPreloaded = true
    for (const info of Object.values(CLR_VALVE_AVATARS)) {
      const img = new Image()
      img.decoding = "async"
      img.src = info.url
      img.decode?.().catch(() => {})
    }
  }
  const CLR_META = {
    "main background": { key: "mainBg", cssVar: "--main-background", order: 1, kind: "main" },
    "online": { key: "online", cssVar: "--status-online", order: 10, kind: "status", cls: "is-online" },
    "away": { key: "afk", cssVar: "--status-afk", order: 11, kind: "status", cls: "is-afk" },
    "offline": { key: "offline", cssVar: "--status-offline", order: 12, kind: "status", cls: "is-offline" },
    "in game": { key: "playing", cssVar: "--status-playing", order: 13, kind: "status", cls: "is-playing" },
    "in game (away)": { key: "playingAfk", cssVar: "--status-playing-afk", order: 14, kind: "status", cls: "is-playing-afk" },
  }
  const CLR_ALL_CLS = ["nk-clr-row", "nk-clr-main", "nk-clr-status", "is-online", "is-afk", "is-offline", "is-playing", "is-playing-afk"]
  const clrText = (key, fb) => {
    const v = window.NEVKO_SETTINGS_TEXT?.color?.(key)
    return v || fb
  }
  const normHex = raw => {
    let h = String(raw || "").trim().toLowerCase()
    if (!h.startsWith("#")) return "#000000"
    if (h.length === 4) h = "#" + h[1] + h[1] + h[2] + h[2] + h[3] + h[3]
    return /^#[0-9a-f]{6}$/.test(h) ? h : "#000000"
  }
  const hexToRgb = hex => {
    const n = parseInt(normHex(hex).slice(1), 16)
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  }
  const mixRgb = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t))
  const rgbToHex = rgb => "#" + rgb.map(v => Math.max(0, Math.min(255, v)).toString(16).padStart(2, "0")).join("")
  const ACCENT_VARS = [
    "--SystemAccentColor", "--SystemAccentColor-RGB",
    "--SystemAccentColorLight1", "--SystemAccentColorLight1-RGB",
    "--SystemAccentColorLight2", "--SystemAccentColorLight2-RGB",
    "--SystemAccentColorLight3", "--SystemAccentColorLight3-RGB",
    "--SystemAccentColorDark1", "--SystemAccentColorDark1-RGB",
    "--SystemAccentColorDark2", "--SystemAccentColorDark2-RGB",
    "--SystemAccentColorDark3", "--SystemAccentColorDark3-RGB",
  ]
  const calcAccentPalette = hex => {
    const base = hexToRgb(hex)
    const white = [255, 255, 255], black = [0, 0, 0]
    const l1 = mixRgb(base, white, 0.15), l2 = mixRgb(base, white, 0.3), l3 = mixRgb(base, white, 0.45)
    const d1 = mixRgb(base, black, 0.15), d2 = mixRgb(base, black, 0.3), d3 = mixRgb(base, black, 0.45)
    return [
      rgbToHex(base), base.join(", "),
      rgbToHex(l1), l1.join(", "),
      rgbToHex(l2), l2.join(", "),
      rgbToHex(l3), l3.join(", "),
      rgbToHex(d1), d1.join(", "),
      rgbToHex(d2), d2.join(", "),
      rgbToHex(d3), d3.join(", "),
    ]
  }
  const buildAccentCss = hex => {
    const vals = calcAccentPalette(hex)
    return `:root { ${ACCENT_VARS.map((k, i) => `${k}: ${vals[i]};`).join(" ")} }`
  }
  const applyAccentVarsInline = hex => {
    const vals = calcAccentPalette(hex)
    const st = document.documentElement.style
    for (let i = 0; i < ACCENT_VARS.length; i++) st.setProperty(ACCENT_VARS[i], vals[i])
  }
  const clearAccentVarsInline = () => {
    const st = document.documentElement.style
    for (const k of ACCENT_VARS) st.removeProperty(k)
  }
  let clrDragTimer = 0
  const setColorDragging = on => {
    clearTimeout(clrDragTimer)
    if (on) {
      document.documentElement.classList.add("nk-clr-dragging")
      clrDragTimer = setTimeout(() => document.documentElement.classList.remove("nk-clr-dragging"), 220)
    } else {
      document.documentElement.classList.remove("nk-clr-dragging")
    }
  }
  const buildSystemColorCss = (parsed, fallbackHex) => {
    if (parsed && parsed.accent && parsed.accentRgb) {
      return `\n    :root {\n        --SystemAccentColor: ${parsed.accent};\n        --SystemAccentColor-RGB: ${parsed.accentRgb};\n        --SystemAccentColorLight1: ${parsed.light1};\n        --SystemAccentColorLight1-RGB: ${parsed.light1Rgb};\n        --SystemAccentColorLight2: ${parsed.light2};\n        --SystemAccentColorLight2-RGB: ${parsed.light2Rgb};\n        --SystemAccentColorLight3: ${parsed.light3};\n        --SystemAccentColorLight3-RGB: ${parsed.light3Rgb};\n        --SystemAccentColorDark1: ${parsed.dark1};\n        --SystemAccentColorDark1-RGB: ${parsed.dark1Rgb};\n        --SystemAccentColorDark2: ${parsed.dark2};\n        --SystemAccentColorDark2-RGB: ${parsed.dark2Rgb};\n        --SystemAccentColorDark3: ${parsed.dark3};\n        --SystemAccentColorDark3-RGB: ${parsed.dark3Rgb};\n    }`
    }
    return buildAccentCss(fallbackHex)
  }
  function pushAccentCssToWindows(cssText) {
    const docs = new Set([document])
    try {
      const popups = window.opener?.g_PopupManager?.GetPopups?.()
      if (popups) for (const p of popups) if (p?.window?.document) docs.add(p.window.document)
    } catch {}
    for (const d of docs) {
      for (const s of d.querySelectorAll("#SystemAccentColorInject")) s.textContent = cssText
    }
  }
  let accentSaveTimer = 0
  let accentLiveTimer = 0
  let accentLastApply = 0
  let pendingAccentHex = ""
  let accentSaveSeq = 0
  let accentFfi = null
  function commitMillenniumAccent(norm, seq, sh, core) {
    const immediateCss = buildAccentCss(norm)
    if (core) core.systemColor = immediateCss
    clearAccentVarsInline()
    pushAccentCssToWindows(immediateCss)
    setColorDragging(false)
    ;(async () => {
      try {
        if (!accentFfi && typeof sh?.MILLENNIUM_API?.ffi === "function") {
          accentFfi = sh.MILLENNIUM_API.ffi("core", "Core_ChangeAccentColor")
        }
        if (accentFfi) {
          const res = await accentFfi(norm)
          if (seq !== accentSaveSeq) return
          if (res && core) {
            const parsed = typeof res === "string" ? (() => { try { return JSON.parse(res) } catch { return null } })() : res
            if (parsed?.accent) core.accentColor = parsed
            // Core_ChangeAccentColor does NOT update core.systemColor; rebuild it like Millennium's own re(e)
            const serverCss = buildSystemColorCss(parsed, norm)
            core.systemColor = serverCss
            clearAccentVarsInline()
            pushAccentCssToWindows(serverCss)
          }
        }
      } catch (e) {
        console.error("[NEVKO Colors] setAccentColor failed:", e)
      }
    })()
  }
  function saveMillenniumAccent(hex, resetBtn, hexNode, inp, isFinal = false) {
    const norm = normHex(hex)
    const seq = ++accentSaveSeq
    const sh = window.opener || window.NEVKO_SHARED || window
    const core = sh?.PLUGIN_LIST?.core
    const orig = normHex(core?.accentColor?.originalAccent || "#000000")
    if (core?.accentColor) core.accentColor.accent = norm
    if (hexNode && hexNode.textContent !== norm.toUpperCase()) hexNode.textContent = norm.toUpperCase()
    if (inp && document.activeElement !== inp && inp.value.toLowerCase() !== norm) inp.value = norm
    if (resetBtn) resetBtn.disabled = norm === orig
    pendingAccentHex = norm
    clearTimeout(accentSaveTimer)
    if (isFinal) {
      clearTimeout(accentLiveTimer)
      accentLiveTimer = 0
      commitMillenniumAccent(norm, seq, sh, core)
      return
    }
    // Fast throttled live update on the active window only (no 13-window stylesheet re-parse per pixel)
    setColorDragging(true)
    const runLive = () => {
      accentLiveTimer = 0
      accentLastApply = performance.now()
      if (pendingAccentHex) applyAccentVarsInline(pendingAccentHex)
    }
    const elapsed = performance.now() - accentLastApply
    if (!accentLiveTimer) {
      if (elapsed >= 48) requestAnimationFrame(runLive)
      else accentLiveTimer = setTimeout(() => requestAnimationFrame(runLive), 48 - elapsed)
    }
    accentSaveTimer = setTimeout(() => commitMillenniumAccent(pendingAccentHex || norm, accentSaveSeq, sh, core), 250)
  }
  function getStatusIndicatorMode() {
    const marker = getComputedStyle(document.documentElement).getPropertyValue("--nk-status-indicator").trim().toLowerCase()
    if (marker === "legacy" || marker === "modern") return marker
    if (hasStylesheet("Legacy Status Indicator.css")) return "legacy"
    return "modern"
  }
  const rootLivePending = new Map()
  const rootLiveTimers = new Map()
  const rootFlushTimers = new Map()
  let rootLastApply = 0
  let rootRafTimer = 0
  function flushRootColorToWindows(cssVar, hex) {
    const norm = normHex(hex).toUpperCase()
    const sh = window.opener || window.NEVKO_SHARED || window
    const docs = new Set([document])
    try {
      const popups = sh?.g_PopupManager?.GetPopups?.()
      if (popups) for (const p of popups) if (p?.window?.document) docs.add(p.window.document)
    } catch {}
    const esc = cssVar.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    const re = new RegExp(`(${esc}\\s*:\\s*)[^;\\}]+`, "g")
    if (typeof sh?.PLUGIN_LIST?.core?.RootColors === "string") {
      sh.PLUGIN_LIST.core.RootColors = sh.PLUGIN_LIST.core.RootColors.replace(re, `$1${norm}`)
    }
    for (const d of docs) {
      d.documentElement.style.removeProperty(cssVar)
      const rc = d.getElementById("RootColors")
      if (rc) {
        const next = rc.textContent.replace(re, `$1${norm}`)
        if (next !== rc.textContent) rc.textContent = next
      }
      if (cssVar === "--main-background") d.defaultView?.__nkSyncLightTheme?.(norm)
    }
  }
  function clearRootColorLive(cssVar) {
    rootLivePending.delete(cssVar)
    clearTimeout(rootFlushTimers.get(cssVar))
    rootFlushTimers.delete(cssVar)
    clearTimeout(rootLiveTimers.get(cssVar))
    rootLiveTimers.delete(cssVar)
    document.documentElement.style.removeProperty(cssVar)
    if (cssVar === "--main-background") window.__nkSyncLightTheme?.()
  }
  function setRootColorLive(cssVar, hex, isFinal = false) {
    const norm = normHex(hex).toUpperCase()
    if (isFinal) {
      clearRootColorLive(cssVar)
      flushRootColorToWindows(cssVar, norm)
      setColorDragging(false)
      return
    }
    // During drag: fast inline var on active window only, throttled to ~20fps with transitions paused
    setColorDragging(true)
    rootLivePending.set(cssVar, norm)
    const runLive = () => {
      rootRafTimer = 0
      rootLastApply = performance.now()
      const st = document.documentElement.style
      for (const [k, v] of rootLivePending.entries()) {
        st.setProperty(k, v)
        if (k === "--main-background") window.__nkSyncLightTheme?.(v)
      }
      rootLivePending.clear()
    }
    const elapsed = performance.now() - rootLastApply
    if (!rootRafTimer) {
      if (elapsed >= 48) requestAnimationFrame(runLive)
      else rootRafTimer = setTimeout(() => requestAnimationFrame(runLive), 48 - elapsed)
    }
    clearTimeout(rootFlushTimers.get(cssVar))
    rootFlushTimers.set(cssVar, setTimeout(() => {
      rootFlushTimers.delete(cssVar)
      rootLivePending.delete(cssVar)
      flushRootColorToWindows(cssVar, norm)
    }, 340))
  }
  function clearColorsTabDecor(content) {
    for (const n of content.querySelectorAll(".nk-clr-own")) n.remove()
    delete content.dataset.nkInd
    for (const row of content.querySelectorAll(".nk-clr-row")) {
      row.classList.remove(...CLR_ALL_CLS)
      row.style.order = ""
      delete row.dataset.nkClrKey
      row.querySelector(":scope > .nk-clr-av")?.remove()
      row.querySelector(".nk-clr-hex")?.remove()
    }
  }
  function syncColorsTab(editor) {
    const content = editor.querySelector(CONTENT)
    if (!content) return
    const cur = (activeTabName || editor.querySelector(HEADER_DD)?.textContent || "").trim().toLowerCase()
    const isColors = isColorsTabName(cur)
    if (!isColors) {
      if (content.dataset.nkInd || content.querySelector(".nk-clr-own, .nk-clr-row")) clearColorsTabDecor(content)
      return
    }
    const body = content.querySelector(":scope > .DialogBody") || content
    // Wait until Millennium mounts its native color pickers so headers/accent never appear alone on an empty tab
    if (!body.querySelector("input.MillenniumColorPicker:not(.nk-clr-accent-inp)")) return
    content.dataset.nkInd = getStatusIndicatorMode()

    // Section headers (Theme Base / Friend Statuses) - no header preview card above Theme Base
    let hBase = body.querySelector(":scope > .nk-clr-header-base")
    if (!hBase) {
      hBase = el("div", "SettingsDialogSubHeader nk-clr-own nk-clr-header-base")
      hBase.style.order = "0"
      body.prepend(hBase)
    }
    const baseTxt = clrText("baseHeader", "Theme Base")
    if (hBase.textContent !== baseTxt) hBase.textContent = baseTxt

    let hStatus = body.querySelector(":scope > .nk-clr-header-status")
    if (!hStatus) {
      hStatus = el("div", "SettingsDialogSubHeader nk-clr-own nk-clr-header-status")
      hStatus.style.order = "9"
      body.append(hStatus)
    }
    const statusTxt = clrText("statusHeader", "Friend Statuses")
    if (hStatus.textContent !== statusTxt) hStatus.textContent = statusTxt

    // Moved Millennium "Override Accent Color" row (native Core_ChangeAccentColor IPC + Reset)
    const sh = window.opener || window.NEVKO_SHARED || window
    const coreAccent = sh?.PLUGIN_LIST?.core?.accentColor
    const curAccent = normHex(coreAccent?.accent || getComputedStyle(document.documentElement).getPropertyValue("--SystemAccentColor") || "#0084ff")
    const origAccent = normHex(coreAccent?.originalAccent || "#000000")
    const accentMeta = clrText("accent", { name: "Accent Color", desc: "Overrides Steam's system accent color." })
    const resetTxt = clrText("reset", "Reset")
    let accRow = body.querySelector(":scope > .nk-clr-accent-row")
    if (!accRow) {
      accRow = el("div", "Field nk-clr-own nk-clr-accent-row")
      accRow.style.order = "2"
      const left = el("div", "FieldLeftColumn")
      const lblRow = el("div", "FieldLabelRow")
      lblRow.append(el("div", "FieldLabel nk-clr-acc-lbl", accentMeta.name))
      left.append(lblRow, el("div", "FieldDescription nk-clr-acc-desc", accentMeta.desc))
      const right = el("div", "nk-clr-right")
      const hexNode = el("span", "nk-clr-hex", curAccent.toUpperCase())
      const resetBtn = el("button", "nk-clr-reset-btn", resetTxt)
      resetBtn.type = "button"
      resetBtn.disabled = curAccent === origAccent
      const inp = el("input", "MillenniumColorPicker nk-clr-accent-inp")
      inp.type = "color"
      inp.value = curAccent
      inp.addEventListener("input", e => {
        e.stopPropagation()
        saveMillenniumAccent(e.target.value, resetBtn, hexNode, inp, false)
      })
      inp.addEventListener("change", e => {
        e.stopPropagation()
        saveMillenniumAccent(e.target.value, resetBtn, hexNode, inp, true)
      })
      resetBtn.addEventListener("click", e => {
        e.stopPropagation()
        const liveOrig = normHex((window.opener || window.NEVKO_SHARED || window)?.PLUGIN_LIST?.core?.accentColor?.originalAccent || "#000000")
        saveMillenniumAccent(liveOrig, resetBtn, hexNode, inp, true)
      })
      right.append(hexNode, resetBtn, inp)
      accRow.append(left, right)
      body.append(accRow)
    } else {
      const lbl = accRow.querySelector(".nk-clr-acc-lbl")
      const desc = accRow.querySelector(".nk-clr-acc-desc")
      const hexNode = accRow.querySelector(".nk-clr-hex")
      const resetBtn = accRow.querySelector(".nk-clr-reset-btn")
      const inp = accRow.querySelector(".nk-clr-accent-inp")
      if (lbl && lbl.textContent !== accentMeta.name) lbl.textContent = accentMeta.name
      if (desc && desc.textContent !== accentMeta.desc) desc.textContent = accentMeta.desc
      if (resetBtn) {
        if (resetBtn.textContent !== resetTxt) resetBtn.textContent = resetTxt
        resetBtn.disabled = curAccent === origAccent
      }
      if (hexNode && hexNode.textContent !== curAccent.toUpperCase()) hexNode.textContent = curAccent.toUpperCase()
      if (inp && document.activeElement !== inp && inp.value.toLowerCase() !== curAccent) inp.value = curAccent
    }

    // Official Valve Steam avatars (Portal 2 & Left 4 Dead) for the 5 status plaques
    // Style the 6 native Millennium color picker rows in place (preserves React onChange saving!)
    for (const row of body.children) {
      if (row.classList.contains("nk-clr-own")) continue
      const inp = row.querySelector("input.MillenniumColorPicker")
      if (!inp) continue
      const lblNode = row.querySelector(".FieldLabel, [class*='FieldLabel_']")
      const descNode = row.querySelector(".FieldDescription, [class*='FieldDescription_']")
      let rawKey = row.dataset.nkClrKey || ""
      if (!rawKey) {
        rawKey = (lblNode?.textContent || "").trim().toLowerCase()
        if (CLR_META[rawKey]) row.dataset.nkClrKey = rawKey
      }
      const meta = CLR_META[rawKey]
      if (!meta) continue

      const tr = clrText(meta.key, null)
      if (tr) {
        if (lblNode && lblNode.textContent !== tr.name) lblNode.textContent = tr.name
        if (descNode && descNode.textContent !== tr.desc) descNode.textContent = tr.desc
      }
      row.classList.add("nk-clr-row", meta.kind === "main" ? "nk-clr-main" : "nk-clr-status")
      if (meta.cls) row.classList.add(meta.cls)
      row.style.order = String(meta.order)

      // Live HEX label & instant CSS variable preview on drag
      const inner = inp.parentElement
      let hexNode = inner?.querySelector(":scope > .nk-clr-hex")
      if (!hexNode && inner) {
        hexNode = el("span", "nk-clr-hex", normHex(inp.value).toUpperCase())
        inp.before(hexNode)
      }
      if (hexNode && hexNode.textContent !== normHex(inp.value).toUpperCase()) {
        hexNode.textContent = normHex(inp.value).toUpperCase()
      }
      if (!inp.dataset.nkClrBind) {
        inp.dataset.nkClrBind = "1"
        const onInput = () => {
          const val = normHex(inp.value)
          const h = inp.parentElement?.querySelector(":scope > .nk-clr-hex")
          if (h && h.textContent !== val.toUpperCase()) h.textContent = val.toUpperCase()
          const m = CLR_META[row.dataset.nkClrKey]
          if (m?.cssVar) setRootColorLive(m.cssVar, val, false)
        }
        const onChange = () => {
          const val = normHex(inp.value)
          const h = inp.parentElement?.querySelector(":scope > .nk-clr-hex")
          if (h && h.textContent !== val.toUpperCase()) h.textContent = val.toUpperCase()
          const m = CLR_META[row.dataset.nkClrKey]
          if (m?.cssVar) setRootColorLive(m.cssVar, val, true)
        }
        inp.addEventListener("input", onInput)
        inp.addEventListener("change", onChange)
      }
      const nativeReset = inner?.querySelector(":scope > .DialogButton")
      if (nativeReset) {
        if (nativeReset.textContent.trim().toLowerCase() === "reset") nativeReset.textContent = resetTxt
        if (!nativeReset.dataset.nkClrResetBind) {
          nativeReset.dataset.nkClrResetBind = "1"
          nativeReset.addEventListener("click", () => {
            const m = CLR_META[row.dataset.nkClrKey]
            if (m?.cssVar) clearRootColorLive(m.cssVar)
            setColorDragging(false)
          })
        }
      }

      // Official Valve avatar + Legacy/Modern status indicator on the 5 status plaques
      if (meta.kind === "status") {
        let avBox = row.querySelector(":scope > .nk-clr-av")
        const avInfo = CLR_VALVE_AVATARS[meta.key] || CLR_VALVE_AVATARS.online
        if (!avBox) {
          avBox = el("div", "nk-clr-av")
          row.prepend(avBox)
        }
        let img = avBox.querySelector(":scope > img.nk-cp-av-img")
        if (!img) {
          img = el("img", "nk-cp-av-img")
          img.decoding = "sync"
          img.draggable = false
          avBox.prepend(img)
        }
        if (img.getAttribute("src") !== avInfo.url) {
          img.src = avInfo.url
          img.alt = avInfo.name
          avBox.dataset.nkSrc = avInfo.url
        }
        if (!avBox.querySelector(":scope > .nk-clr-dot")) avBox.append(el("span", "nk-clr-dot"))
      }
    }
  }

  function syncActive(editor) {
    const dd = editor.querySelector(HEADER_DD)
    const cur = (activeTabName || dd?.textContent || "").trim().toLowerCase()
    const curKey = normalizeTabKey(cur)
    const content = editor.querySelector(CONTENT)
    if (content) content.dataset.nkTab = cur
    for (const btn of editor.querySelectorAll(".nk-set-nav-btn")) {
      const t = btn.dataset.tab.toLowerCase()
      const active = tabsMatch(cur, t)
      btn.classList.toggle("active", active)
    }
    const preview = editor.querySelector(".nk-set-preview")
    if (preview) {
      const show = curKey === "UI Personalization" || curKey === "Colors"
      preview.classList.toggle("hidden", !show)
    }
    const isColorsTab = curKey === "Colors"
    if (isColorsTab) {
      if (content) {
        for (const stale of content.querySelectorAll(".nk-set-inline-prev")) {
          const key = [...stale.classList].find(c => c.startsWith("nk-prev-"))
          if (key) previewCache.set(key, stale)
          stale.remove()
        }
        for (const stale of content.querySelectorAll(".SettingsDialogSubHeader > .nk-prev-hdr-reset")) stale.remove()
      }
      syncColorsTab(editor)
    } else {
      enhanceDropdowns(editor)
      syncDependencies(editor)
      syncMessagesPreview(editor)
      syncOtherPreviews(editor)
      syncColorsTab(editor)
      applySettingsTranslations(editor)
    }
  }

  function makeDraggable(modal) {
    const title = modal.querySelector(".MillenniumDesktopSidebar_Title")
    if (!title || title.dataset.nkDrag) return
    title.dataset.nkDrag = "1"
    title.addEventListener("pointerdown", event => {
      if (event.button !== 0 || event.target.closest("button, input, a")) return
      event.preventDefault()
      const rect = modal.getBoundingClientRect()
      modal.style.setProperty("right", "auto", "important")
      modal.style.setProperty("bottom", "auto", "important")
      modal.style.setProperty("margin", "0", "important")
      modal.style.setProperty("left", `${Math.round(rect.left)}px`, "important")
      modal.style.setProperty("top", `${Math.round(rect.top)}px`, "important")
      const dx = event.clientX - rect.left
      const dy = event.clientY - rect.top
      const move = e => {
        const x = Math.max(0, Math.min(e.clientX - dx, innerWidth - rect.width))
        const y = Math.max(0, Math.min(e.clientY - dy, innerHeight - rect.height))
        modal.style.setProperty("left", `${Math.round(x)}px`, "important")
        modal.style.setProperty("top", `${Math.round(y)}px`, "important")
      }
      const up = () => {
        window.removeEventListener("pointermove", move, true)
        window.removeEventListener("pointerup", up, true)
        window.removeEventListener("pointercancel", up, true)
      }
      window.addEventListener("pointermove", move, true)
      window.addEventListener("pointerup", up, true)
      window.addEventListener("pointercancel", up, true)
    })
  }

  const CLOSE_SVG = '<svg viewBox="0 0 256 256" xmlns="http://www.w3.org/2000/svg"><line fill="none" stroke="currentColor" stroke-width="45" stroke-miterlimit="10" x1="212" y1="212" x2="44" y2="44"></line><line fill="none" stroke="currentColor" stroke-width="45" stroke-miterlimit="10" x1="44" y1="212" x2="212" y2="44"></line></svg>'

  function ensureHeaderClose(modal) {
    const title = modal.querySelector(".MillenniumDesktopSidebar_Title")
    if (!title) return
    let close = title.querySelector(".nk-set-close")
    if (close) {
      if (!close.querySelector("svg")) close.innerHTML = CLOSE_SVG
      return
    }
    close = el("button", "nk-set-close")
    close.type = "button"
    close.innerHTML = CLOSE_SVG
    close.addEventListener("click", event => {
      event.stopPropagation()
      // Hide modal immediately so Millennium resetting back to General happens invisibly
      modal.classList.add("nk-set-closing")
      activeTabName = ""
      pendingTabSwitch = false
      clearTabFreeze()
      const overlay = document.querySelector(".MillenniumDesktopSidebar_Overlay")
      if (overlay) overlay.click()
      else modal.style.display = "none"
      setTimeout(() => modal.classList.remove("nk-set-closing"), 500)
    })
    title.append(close)
  }

  function makeResizable(modal) {
    if (modal.querySelector(":scope > .nk-set-resize")) return
    const handle = el("div", "nk-set-resize")
    handle.addEventListener("pointerdown", event => {
      if (event.button !== 0) return
      event.preventDefault()
      event.stopPropagation()
      const rect = modal.getBoundingClientRect()
      modal.style.setProperty("right", "auto", "important")
      modal.style.setProperty("bottom", "auto", "important")
      modal.style.setProperty("margin", "0", "important")
      modal.style.setProperty("left", `${Math.round(rect.left)}px`, "important")
      modal.style.setProperty("top", `${Math.round(rect.top)}px`, "important")
      const startX = event.clientX
      const startY = event.clientY
      const startW = rect.width
      const startH = rect.height
      const move = e => {
        const w = Math.max(980, Math.min(startW + (e.clientX - startX), innerWidth - rect.left - 8))
        const h = Math.max(460, Math.min(startH + (e.clientY - startY), innerHeight - rect.top - 8))
        modal.style.setProperty("width", `${Math.round(w)}px`, "important")
        modal.style.setProperty("height", `${Math.round(h)}px`, "important")
        modal.style.setProperty("--sidebar-width", `${Math.round(w)}px`, "important")
      }
      const up = () => {
        window.removeEventListener("pointermove", move, true)
        window.removeEventListener("pointerup", up, true)
        window.removeEventListener("pointercancel", up, true)
      }
      window.addEventListener("pointermove", move, true)
      window.addEventListener("pointerup", up, true)
      window.addEventListener("pointercancel", up, true)
    })
    modal.append(handle)
  }

  function reloadSteamUI() {
    try {
      const sc = window.SteamClient || window.NEVKO_SHARED?.SteamClient || window.opener?.SteamClient
      if (sc?.Browser?.RestartJSContext) { sc.Browser.RestartJSContext(); return }
      if (sc?.User?.StartRestart) { sc.User.StartRestart(); return }
    } catch {}
    location.reload()
  }

  function ensureReloadButton(modal) {
    if (!modal) return null
    let btn = modal.querySelector(":scope > .nk-set-reload-btn")
    if (!btn) {
      btn = el("button", "nk-set-reload-btn")
      btn.type = "button"
      btn.title = pv("reloadUi", "Reload Steam UI")
      btn.setAttribute("aria-label", pv("reloadUi", "Reload Steam UI"))
      btn.addEventListener("click", event => {
        event.stopPropagation()
        reloadSteamUI(btn)
      })
      modal.append(btn)
    }
    btn.classList.toggle("is-visible", Boolean(window.__nkSettingsDirty))
    return btn
  }

  function markNeedsReload() {
    window.__nkSettingsDirty = true
    const modal = document.querySelector(".MillenniumDesktopSidebar")
    if (modal) ensureReloadButton(modal)
  }

  function mount() {
    const modal = document.querySelector(".MillenniumDesktopSidebar")
    if (modal) {
      if (modal.classList.contains("nk-set-closing") && getComputedStyle(modal).display === "none") {
        modal.classList.remove("nk-set-closing")
      }
      makeDraggable(modal)
      makeResizable(modal)
      ensureHeaderClose(modal)
      ensureReloadButton(modal)
    }
    const editor = document.querySelector(EDITOR)
    if (!editor) return
    if (!clrAvatarsPreloaded) setTimeout(preloadColorAvatars, 200)
    if (!editor.querySelector(":scope > .nk-set-side")) {
      activeTabName = ""
      pendingTabSwitch = false
      clearTabFreeze()
      editor.prepend(buildSidebar(editor))
    }
    const content = editor.querySelector(CONTENT)
    if (content && !content.dataset.nkPrevBind) {
      content.dataset.nkPrevBind = "1"
      const refresh = () => {
        const run = () => { if (pendingTabSwitch) return; enhanceDropdowns(editor); syncMessagesPreview(editor); syncOtherPreviews(editor); syncDependencies(editor); syncColorsTab(editor); applySettingsTranslations(editor) }
        requestAnimationFrame(run)
        setTimeout(run, 60)
      }
      content.addEventListener("change", event => {
        if (event.target?.matches?.("input.MillenniumColorPicker")) {
          requestAnimationFrame(() => { if (!pendingTabSwitch) syncColorsTab(editor) })
          return
        }
        markNeedsReload()
        refresh()
      }, true)
      content.addEventListener("click", event => {
        const locked = event.target?.closest?.(".nk-set-locked")
        if (locked) {
          event.preventDefault()
          event.stopPropagation()
          event.stopImmediatePropagation()
          showConflictToast(locked, locked.dataset.nkLockMsg || "This setting is unavailable")
          return
        }
        if (event.target?.closest?.('.DialogToggle_Field, .ToggleRail, .DialogToggle, [role="switch"], [role="checkbox"]')) {
          markNeedsReload()
        }
        refresh()
      }, true)
      content.addEventListener("pointerdown", event => {
        const locked = event.target?.closest?.(".nk-set-locked")
        if (locked) {
          event.preventDefault()
          event.stopPropagation()
          event.stopImmediatePropagation()
          showConflictToast(locked, locked.dataset.nkLockMsg || "This setting is unavailable")
        }
      }, true)
      content.addEventListener("input", event => {
        if (event.target?.matches?.("input.MillenniumColorPicker")) return
        markNeedsReload()
        refresh()
      }, true)
      // Re-apply custom dropdown classes immediately if Steam/React rewrites className on .DialogDropDown (e.g. on open/close/select)
      new MutationObserver(records => {
        for (const r of records) {
          const t = r.target
          if (t?.nodeType === 1 && t.matches?.(".DialogDropDown") && !t.classList.contains("nk-set-dd-accent") && !t.classList.contains("nk-set-dd-hidden")) {
            enhanceDropdowns(editor)
            break
          }
        }
      }).observe(content, { attributes: true, attributeFilter: ["class"], subtree: true })
    }
    if (pendingTabSwitch) return
    syncActive(editor)
  }

  let queued = false
  const queue = () => {
    if (queued) return
    queued = true
    requestAnimationFrame(() => { queued = false; mount() })
  }
  const hasSettingsNode = node => {
    if (!node || node.nodeType !== 1) return false
    return node.matches?.(".MillenniumDesktopSidebar, .MillenniumDesktopSidebar_Editor") || !!node.querySelector?.(".MillenniumDesktopSidebar, .MillenniumDesktopSidebar_Editor")
  }
  const hasDropdownMenuNode = node => {
    if (!node || node.nodeType !== 1) return false
    return node.matches?.(".DialogMenuPosition, .DialogDropDownMenu_Item") || !!node.querySelector?.(".DialogMenuPosition, .DialogDropDownMenu_Item")
  }
  document.addEventListener("pointerdown", event => {
    if (event.target?.classList?.contains?.("MillenniumDesktopSidebar_Overlay")) {
      const modal = document.querySelector(".MillenniumDesktopSidebar")
      if (modal && document.querySelector(EDITOR)) {
        modal.classList.add("nk-set-closing")
        activeTabName = ""
        pendingTabSwitch = false
        clearTabFreeze()
        setTimeout(() => modal.classList.remove("nk-set-closing"), 500)
      }
    }
  }, true)
  const OWN_UI = ".nk-set-inline-prev, .nk-hdr-drag-ghost, .nk-hdr-drag-ghost-wrap, .nk-lhp-drag-ghost, .nk-lhp-drag-ghost-wrap, .nk-clr-freeze, .nk-pl-grid, .nk-cw-grid, .nk-pm-grid, .nk-set-side, .nk-set-reload-btn, .nk-prev-lib-home, .nk-prev-game-page, .nk-clr-own, .nk-clr-av, .nk-clr-hex, .nk-sup-modal-bg, .nk-events-modal-bg"
  new MutationObserver(records => {
    const openEditor = document.querySelector(EDITOR)
    if (!openEditor) {
      const m = document.querySelector(".MillenniumDesktopSidebar.nk-set-closing")
      if (m && getComputedStyle(m).display === "none") m.classList.remove("nk-set-closing")
      if (activeTabName || pendingTabSwitch || activeTabFreeze) {
        activeTabName = ""
        pendingTabSwitch = false
        clearTabFreeze()
      }
      for (const r of records) {
        for (const n of r.addedNodes) {
          if (hasSettingsNode(n)) { queue(); return }
        }
      }
      return
    }
    const modal = openEditor.closest(".MillenniumDesktopSidebar") || openEditor
    let ddSeen = false
    for (const r of records) {
      const t = r.target
      if (t?.nodeType === 1 && t.closest?.(OWN_UI)) continue
      if (t && modal.contains(t)) { queue(); return }
      for (const n of r.addedNodes) {
        if (hasSettingsNode(n)) { queue(); return }
        if (!ddSeen && hasDropdownMenuNode(n)) ddSeen = true
      }
    }
    if (ddSeen) requestAnimationFrame(translateOpenDropdownPopup)
  }).observe(document.body, { childList: true, subtree: true })
  // Also catch opens & clicks on Steam dropdown popups rendered outside .MillenniumDesktopSidebar_EditorContent
  let lastOpenedDd = null
  const PASS_THROUGH_SEL = ".MillenniumDesktopSidebar_EditorContent .DialogDropDown:not(.nk-set-dd-hidden), .nk-set-seg > button, .nk-set-nav-btn, .nk-pl-opt, .nk-cw-opt, .nk-pm-opt, .nk-wb-btn, .MillenniumDesktopSidebar_EditorContent .DialogToggle_Field"
  const captureSettingsDd = event => {
    const clickedDd = event.target?.closest?.(".MillenniumDesktopSidebar_EditorContent .DialogDropDown")
    if (!clickedDd) return
    lastOpenedDd = clickedDd
    const props = getDropdownReact(clickedDd)
    if (props?.rgOptions?.length) {
      activeSettingsDdLabels = new Set(props.rgOptions.filter(o => o && o.label != null && typeof o.label !== "object" && !o.bIsHR).map(o => String(o.label).trim()))
      clearTimeout(activeSettingsDdTimer)
      requestAnimationFrame(translateOpenDropdownPopup)
      setTimeout(translateOpenDropdownPopup, 25)
      setTimeout(translateOpenDropdownPopup, 90)
      setTimeout(translateOpenDropdownPopup, 200)
      activeSettingsDdTimer = setTimeout(() => { activeSettingsDdLabels = null }, 15000)
    }
  }
  document.addEventListener("pointerdown", event => {
    const overlay = event.target?.closest?.(".ContextMenuMouseOverlay")
    const editor = document.querySelector(EDITOR)
    if (overlay && editor && document.querySelector(".DialogMenuPosition.visible")) {
      const prevPe = overlay.style.pointerEvents
      overlay.style.pointerEvents = "none"
      const under = document.elementFromPoint(event.clientX, event.clientY)
      overlay.style.pointerEvents = prevPe
      const hit = under?.closest?.(PASS_THROUGH_SEL)
      if (hit && hit !== lastOpenedDd && !hit.closest?.(".nk-set-locked")) {
        const isSameDd = lastOpenedDd && hit.contains(lastOpenedDd)
        if (!isSameDd) {
          lastOpenedDd = hit.matches?.(".DialogDropDown") ? hit : null
          setTimeout(() => {
            if (!document.querySelector(".DialogMenuPosition.visible")) hit.click()
          }, 16)
          return
        }
      }
      lastOpenedDd = null
      return
    }
    captureSettingsDd(event)
  }, true)
  document.addEventListener("click", event => {
    const editor = document.querySelector(EDITOR)
    if (!editor) return
    captureSettingsDd(event)
    if (!editor.contains(event.target) && !event.target?.closest?.(".contextMenu, .contextMenuItem, .DialogMenuPosition, .DialogDropDownMenu_Item")) {
      activeSettingsDdLabels = null
      lastOpenedDd = null
      return
    }
    if (event.target?.closest?.(".nk-set-nav-btn")) return
    if (!switching && event.target?.closest?.(".contextMenuItem, .DialogDropDownMenu_Item")) {
      markNeedsReload()
      activeSettingsDdLabels = null
      lastOpenedDd = null
    }
    const run = () => { if (pendingTabSwitch) return; enhanceDropdowns(editor); syncMessagesPreview(editor); syncOtherPreviews(editor); syncDependencies(editor); applySettingsTranslations(editor) }
    requestAnimationFrame(run)
    setTimeout(run, 80)
  }, true)
  window.addEventListener("nevko-settings-text", () => {
    const editor = document.querySelector(EDITOR)
    if (editor && !pendingTabSwitch) syncActive(editor)
  })
  // Re-sync live Steam settings (such as Dock chats to the friends list / bSingleWindowMode) when returning to Steam
  window.addEventListener("focus", () => {
    const editor = document.querySelector(EDITOR)
    if (editor) syncOtherPreviews(editor)
  })
  // Pre-warm FriendStore avatars, current user's miniProfileData, and sample library games during idle time
  try {
    const self = (window.NEVKO_SHARED || window.opener || window)?.g_FriendsUIApp?.FriendStore?.self
    self?.miniProfileData?.EnsureCommunityDataLoaded?.()
    getChatPreviewPeople()
    const warmLib = () => { try { getLibrarySampleGames() } catch {} }
    if (typeof requestIdleCallback === "function") requestIdleCallback(warmLib, { timeout: 2000 })
    else setTimeout(warmLib, 1200)
  } catch {}
  mount()
})()
