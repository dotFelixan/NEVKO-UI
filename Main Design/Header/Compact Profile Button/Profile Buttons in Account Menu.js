// Profile items in account menu + "Change Status" submenu | Pair with Hide Profile Button.css
// Pure CSS view switching (no DOM node parking, no spacer hacks) so external menu items stay intact.

;(start => window.NEVKO_TEXT ? start() : addEventListener("nevko-text", start, { once: true }))(() => { // texts: Patches/Translations/Translations.js
  "use strict"

  const LINKS = {
    profile:    "steam://url/SteamIDMyProfile",
    friends:    "steam://openurl/https://steamcommunity.com/friends",
    activities: "steam://url/SteamIDFriendsPage",
    inventory:  "steam://url/CommunityInventory",
  }

  const STATUSES = {
    online:    { url: "steam://friends/status/online",    state: 1 },
    away:      { url: "steam://friends/status/away",      state: 3 },
    invisible: { url: "steam://friends/status/invisible", state: 7 },
    offline:   { url: "steam://friends/status/offline",   state: 0 },
  }

  const CHECK_PATH = "M 3 8.5 L 6.5 12 L 13 4.5"
  const MENU = ".AccountMenuPopup.contextMenuContents, .HoGkIKTQnkTEFGjqO-GMl"
  const ITEM = ".contextMenuItem"
  const SEP = "hr.Separator"
  const STRIP_CLS = /\b(nk-group-first|nk-group-last|nk-menu-item|nk-main-item|nk-status-item|nk-arrow-item|nk-status-option|nk-current|SubMenu|active|hover|focused|Selected|gpfocus)\b/g
  const TEXTS = NEVKO_TEXT.accountMenu
  const PENDING_TIME = 3000

  let pendingStatus = null
  let observer = null
  const shared = () => window.NEVKO_SHARED || window.opener || window

  function localized(tokens) {
    const out = new Set()
    try {
      const lm = shared()?.LocalizationManager
      for (const tok of tokens) {
        const v = lm?.LocalizeString?.(tok)
        if (v && v !== tok) out.add(v.trim().toLowerCase())
      }
    } catch {}
    return out
  }

  const NATIVE_PROFILE_ITEMS = new Set([
    "открыть мой профиль", "view my profile", "ver mi perfil", "mein profil anzeigen",
    "afficher mon profil", "visualizza profilo", "ver meu perfil", "wyświetl mój profil",
    "profilimi görüntüle", "переглянути мій профіль", "プロフィールを表示する", "내 프로필 보기",
    "查看我的个人资料", "查看我的個人資料", "ดูโปรไฟล์ของฉัน", "zobrazit můj profil",
    "se min profil", "bekijk mijn profiel", "näytä profiilini", "visa min profil",
    "profilom megtekintése", "vezi profilul meu", "виж профила ми", "προβολή προφίλ",
    ...Object.values(TEXTS).map(t => t.profile.toLowerCase()),
    ...localized(["#Menu_ViewMyProfile"]),
  ])

  const STORE_SETTINGS_ITEMS = new Set([
    "store preferences", "preferencias de la tienda", "paramètres du magasin",
    "store-einstellungen", "preferenze dello store", "preferências da loja",
    "ustawienia sklepu", "mağaza tercihleri", "налаштування магазину",
    "настройки магазина", "ストア設定", "스토어 환경설정", "商店偏好设置", "商店偏好設定",
    "การตั้งค่าร้านค้า", "nastavení obchodu", "butiksindstillinger", "winkelvoorkeuren",
    "kaupan asetukset", "butikkinnstillinger", "butiksinställningar",
    "áruházi beállítások", "preferințe magazin", "ρυθμίσεις καταστήματος",
    ...localized(["#Menu_StorePreferences"]),
  ])

  function getTexts() {
    const lang = (document.documentElement.lang || navigator.language || "en").toLowerCase()
    return TEXTS[lang] || TEXTS[lang.split("-")[0]] || TEXTS.en
  }

  function findMenuInstance(menu) {
    const fk = menu && Object.keys(menu).find(k => k.startsWith("__reactFiber"))
    for (let f = fk && menu[fk], i = 0; f && i < 20; f = f.return, i++) {
      const inst = f.memoizedProps?.instance
      if (inst && (typeof inst.ForceHide === "function" || typeof inst.Hide === "function")) return inst
    }
    return null
  }

  function closeMenu(menu) {
    try {
      const inst = findMenuInstance(menu)
      if (typeof inst?.ForceHide === "function") { inst.ForceHide(); return }
      if (typeof inst?.Hide === "function") { inst.Hide(); return }
    } catch {}
    try {
      const ev = new KeyboardEvent("keydown", { key: "Escape", code: "Escape", keyCode: 27, bubbles: true })
      ;(document.activeElement || document.body || document).dispatchEvent(ev)
    } catch {}
  }

  function steamStatus() {
    const s = shared()
    for (const win of [window, s, s?.opener]) {
      try {
        const fs = win?.g_FriendsUIApp?.FriendStore
        if (typeof fs?.m_eUserPersonaState === "number") return fs.m_eUserPersonaState
        const pState = fs?.self?.m_ePersonaState ?? fs?.self?.m_persona?.m_ePersonaState
        if (typeof pState === "number") return pState
      } catch {}
    }
    return null
  }

  function currentStatus() {
    const state = steamStatus()
    if (pendingStatus && Date.now() < pendingStatus.until && state !== pendingStatus.state) {
      return pendingStatus.state
    }
    pendingStatus = null
    return state
  }

  function markCurrentStatus(menu) {
    const state = currentStatus()
    for (const item of menu.querySelectorAll(":scope > .nk-status-option")) {
      item.classList.toggle("nk-current", state !== null && Number(item.dataset.nkPersona) === state)
    }
  }

  function cleanClass(el) {
    return (el?.className || "contextMenuItem MenuItem").replace(STRIP_CLS, "").replace(/\s+/g, " ").trim()
  }

  function makeItem(templateCls, text, extraCls, onClick) {
    const item = document.createElement("div")
    item.setAttribute("role", "menuitem")
    item.className = `${templateCls} nk-menu-item ${extraCls}`.trim()
    if (text) item.textContent = text
    item.addEventListener("click", event => {
      event.preventDefault()
      event.stopPropagation()
      onClick(item)
    })
    return item
  }

  function makeLinkItem(menu, templateCls, text, url) {
    return makeItem(templateCls, text, "nk-main-item", () => {
      location.href = url
      closeMenu(menu)
    })
  }

  function makeArrowItem(templateCls, text, arrow, arrowFirst, extraCls, onClick) {
    const item = makeItem(templateCls, "", `nk-arrow-item ${extraCls}`, onClick)
    const label = document.createElement("span")
    label.textContent = text
    const icon = document.createElement("span")
    icon.textContent = arrow
    icon.className = arrowFirst ? "nk-arrow-left" : "nk-arrow-right"
    item.append(...(arrowFirst ? [icon, label] : [label, icon]))
    return item
  }

  function makeStatusItem(templateCls, text, status) {
    const item = makeItem(templateCls, "", "nk-status-item nk-status-option", el => {
      const menu = el.parentElement
      pendingStatus = { state: status.state, until: Date.now() + PENDING_TIME }
      if (menu) markCurrentStatus(menu)
      location.href = status.url
      if (menu) setTimeout(() => markCurrentStatus(menu), PENDING_TIME + 100)
    })
    item.dataset.nkPersona = status.state
    const check = document.createElementNS("http://www.w3.org/2000/svg", "svg")
    check.setAttribute("viewBox", "0 0 16 16")
    check.setAttribute("class", "nk-status-check")
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path")
    path.setAttribute("d", CHECK_PATH)
    check.append(path)
    const label = document.createElement("span")
    label.textContent = text
    item.append(check, label)
    return item
  }

  function separatorClass(sampleSep) {
    const base = sampleSep?.className || "Separator MenuItem"
    return base.split(/\s+/).filter(c => c && !/^nk-/.test(c)).join(" ")
  }

  function makeSeparator(sampleSep, extraCls) {
    const sep = document.createElement("hr")
    sep.className = `${separatorClass(sampleSep)} nk-menu-item ${extraCls}`.trim()
    if (!sep.classList.contains("Separator")) sep.classList.add("Separator")
    return sep
  }

  // Upgrade our separators if Steam mounted the native <hr> after buildMenu() ran
  function syncSeparatorClasses(menu) {
    const sampleSep = menu.querySelector(`:scope > ${SEP}:not(.nk-menu-item)`)
    if (!sampleSep) return
    const nativeClasses = separatorClass(sampleSep).split(/\s+/).filter(Boolean)
    for (const sep of menu.querySelectorAll(`:scope > hr.nk-menu-item`)) {
      for (const cls of nativeClasses) sep.classList.add(cls)
    }
  }

  function isVisible(el) {
    return el.style.display !== "none" && getComputedStyle(el).display !== "none"
  }

  function markGroups(menu) {
    const first = new Set()
    const lastOnes = new Set()
    let last = null
    for (const el of menu.children) {
      if (el.nodeType !== 1) continue
      const isSep = el.matches(SEP)
      const isItem = el.matches(ITEM)
      if ((!isSep && !isItem) || !isVisible(el)) continue
      if (isSep) {
        if (last) lastOnes.add(last)
        last = null
        continue
      }
      if (!last) first.add(el)
      last = el
    }
    if (last) lastOnes.add(last)
    for (const el of menu.children) {
      if (el.nodeType !== 1) continue
      el.classList.toggle("nk-group-first", first.has(el))
      el.classList.toggle("nk-group-last", lastOnes.has(el))
    }
  }

  function setStatusView(menu, on) {
    if (menu.classList.contains("nk-status-view") === on) return
    if (on) markCurrentStatus(menu)
    menu.classList.toggle("nk-status-view", on)
    markGroups(menu)
  }

  function isOfflineMode() {
    const s = shared()
    for (const win of [window, s, s?.opener, window.opener, window.opener?.opener]) {
      try {
        const app = win?.App
        const offline = app?.BIsOfflineMode?.() ?? app?.m_CurrentUser?.bIsOfflineMode
        if (typeof offline === "boolean") return offline
      } catch {}
    }
    return false
  }

  function syncOfflineMode(menu) {
    const offline = isOfflineMode()
    if (menu.classList.contains("nk-offline-mode") !== offline) {
      menu.classList.toggle("nk-offline-mode", offline)
    }
    if (offline && menu.classList.contains("nk-status-view")) {
      setStatusView(menu, false)
    }
  }

  function buildMenu(menu) {
    const nativeItems = [...menu.querySelectorAll(`:scope > ${ITEM}:not(.nk-menu-item)`)]
    if (!nativeItems.length) return false

    const t = getTexts()
    const templateCls = cleanClass(nativeItems[0])
    const sampleSep = menu.querySelector(`:scope > ${SEP}:not(.nk-menu-item)`)

    for (const item of nativeItems) {
      const text = item.textContent.trim().toLowerCase()
      if (NATIVE_PROFILE_ITEMS.has(text)) item.remove()
      else if (STORE_SETTINGS_ITEMS.has(text)) item.style.setProperty("display", "none", "important")
    }

    const main = [
      makeLinkItem(menu, templateCls, t.profile, LINKS.profile),
      makeLinkItem(menu, templateCls, t.friends, LINKS.friends),
      makeLinkItem(menu, templateCls, t.activities, LINKS.activities),
      makeLinkItem(menu, templateCls, t.inventory, LINKS.inventory),
      makeSeparator(sampleSep, "nk-main-item"),
      makeArrowItem(templateCls, t.changeStatus, ">", false, "nk-main-item nk-change-status-item", () => setStatusView(menu, true)),
      makeSeparator(sampleSep, "nk-main-item nk-change-status-sep"),
    ]
    const status = [
      makeArrowItem(templateCls, t.back, "<", true, "nk-status-item", () => setStatusView(menu, false)),
      makeSeparator(sampleSep, "nk-status-item"),
      ...Object.entries(STATUSES).map(([key, cfg]) => makeStatusItem(templateCls, t[key], cfg)),
    ]

    menu.prepend(...main, ...status)
    syncOfflineMode(menu)
    menu.dataset.nkProfileItems = t.profile
    return true
  }

  function removeOurItems(menu) {
    setStatusView(menu, false)
    menu.querySelectorAll(":scope > .nk-menu-item").forEach(el => el.remove())
    delete menu.dataset.nkProfileItems
  }

  let busy = false
  function update() {
    if (busy) return
    busy = true
    try {
      const menu = document.querySelector(MENU)
      if (!menu) return
      if (menu.classList.contains("nk-status-view") && !menu.closest(".visible")) {
        setStatusView(menu, false)
      }
      const built = menu.dataset.nkProfileItems
      if (built && built === getTexts().profile && menu.querySelector(":scope > .nk-menu-item")) {
        syncSeparatorClasses(menu)
        if (menu.closest(".visible")) {
          syncOfflineMode(menu)
          markGroups(menu)
          markCurrentStatus(menu)
        }
        return
      }
      if (built) removeOurItems(menu)
      if (buildMenu(menu)) {
        syncSeparatorClasses(menu)
        markGroups(menu)
      }
    } finally {
      observer?.takeRecords()
      busy = false
    }
  }

  function injectStyles() {
    if (document.getElementById("nk-profile-menu-style")) return
    const style = document.createElement("style")
    style.id = "nk-profile-menu-style"
    style.textContent = `
      .AccountMenuPopup:not(.nk-status-view) > .nk-status-item,
      .HoGkIKTQnkTEFGjqO-GMl:not(.nk-status-view) > .nk-status-item,
      .AccountMenuPopup.nk-status-view > :not(.nk-status-item),
      .HoGkIKTQnkTEFGjqO-GMl.nk-status-view > :not(.nk-status-item),
      .AccountMenuPopup.nk-offline-mode > .nk-change-status-item,
      .HoGkIKTQnkTEFGjqO-GMl.nk-offline-mode > .nk-change-status-item,
      .AccountMenuPopup.nk-offline-mode > .nk-change-status-sep,
      .HoGkIKTQnkTEFGjqO-GMl.nk-offline-mode > .nk-change-status-sep {
        display: none !important;
      }
      /* Prevent browser-default <hr> dot if Steam mounts native separator after our items */
      .AccountMenuPopup > hr.nk-menu-item,
      .HoGkIKTQnkTEFGjqO-GMl > hr.nk-menu-item {
        height: 6px !important;
        width: auto !important;
        margin: 0 !important;
        padding: 0 !important;
        border: none !important;
        background: transparent !important;
        box-shadow: none !important;
      }
      .AccountMenuPopup > .nk-arrow-item,
      .HoGkIKTQnkTEFGjqO-GMl > .nk-arrow-item {
        display: flex;
        align-items: center;
      }
      .AccountMenuPopup > .nk-arrow-item > :not([class^="nk-arrow"]),
      .HoGkIKTQnkTEFGjqO-GMl > .nk-arrow-item > :not([class^="nk-arrow"]) {
        flex: 1;
      }
      .AccountMenuPopup .nk-arrow-right,
      .HoGkIKTQnkTEFGjqO-GMl .nk-arrow-right {
        padding-left: 8px;
      }
      .AccountMenuPopup .nk-arrow-left,
      .HoGkIKTQnkTEFGjqO-GMl .nk-arrow-left {
        margin-right: 8px;
      }
      .AccountMenuPopup > .nk-status-option,
      .HoGkIKTQnkTEFGjqO-GMl > .nk-status-option {
        display: flex;
        align-items: center;
      }
      .AccountMenuPopup .nk-status-check,
      .HoGkIKTQnkTEFGjqO-GMl .nk-status-check {
        flex-shrink: 0;
        width: 14px;
        height: 14px;
        margin-right: 8px;
        fill: none;
        stroke: currentColor;
        stroke-width: 2;
        stroke-linecap: round;
        stroke-linejoin: round;
        opacity: 0;
      }
      .AccountMenuPopup > .nk-current .nk-status-check,
      .HoGkIKTQnkTEFGjqO-GMl > .nk-current .nk-status-check {
        opacity: 1;
      }
    `
    document.head.append(style)
  }

  function init() {
    injectStyles()
    update()
    observer = new MutationObserver(update)
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["lang", "class"],
    })
    addEventListener("blur", () => {
      const menu = document.querySelector(MENU)
      if (menu) setStatusView(menu, false)
    })
  }

  document.readyState === "loading"
    ? document.addEventListener("DOMContentLoaded", init, { once: true })
    : init()
})
