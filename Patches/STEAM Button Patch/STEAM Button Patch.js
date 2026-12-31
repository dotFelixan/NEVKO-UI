// STEAM menu: View, Friends, Games, Help as native submenus (works without webpackChunksteamui)
// Hooks ContextMenuManager.ShowMenu/HideMenu, handles lazily titled & recreated popup windows
// (e.g. when Menu Rendering switches or Context Menu Renderer resets m_nKey) and in-page menus,
// and injects before first paint with zero artificial delay.

;(() => {
  "use strict"

  const ROOT_BUTTONS = "._2UyOBeiSdBayaFdRa39N2O, .RootMenuButton"
  const STEAM_MENU = "Steam Root Menu"
  const SUBMENU_DEFS = [
    { title: "View Root Menu",    token: "#Menu_View",    fallback: "View" },
    { title: "Friends Root Menu", token: "#Menu_Friends", fallback: "Friends" },
    { title: "Games Root Menu",   token: "#Menu_Games",   fallback: "Games" },
    { title: "Help Root Menu",    token: "#Menu_Help",    fallback: "Help" },
  ]
  const SUBMENU_TITLES = new Set(SUBMENU_DEFS.map(d => d.title))

  const shared = window.NEVKO_SHARED || window.opener || window
  if (!shared) return

  function fiberOf(el) {
    if (!el) return null
    const key = Object.keys(el).find(k => k.startsWith("__reactFiber"))
    return key ? el[key] : null
  }

  function findMenuContext(contents) {
    let instance = null
    let styles = null
    for (let f = fiberOf(contents), i = 0; f && i < 20; f = f.return, i++) {
      if (!instance && f.memoizedProps?.instance?.ShowSubMenu && f.memoizedProps.instance.m_ContextMenuManager) {
        instance = f.memoizedProps.instance
      }
      if (!styles && f.memoizedProps?.value?.styles?.contextMenuItem) {
        styles = f.memoizedProps.value.styles
      }
      if (instance && styles) break
    }
    return { instance, styles }
  }

  const cachedLabels = new Map()
  function resolveLabel(def, mainDoc) {
    if (cachedLabels.has(def.title)) return cachedLabels.get(def.title)
    try {
      const loc = shared.LocalizationManager?.LocalizeString?.(def.token)
      if (loc && !loc.startsWith("#")) {
        const text = loc.trim()
        cachedLabels.set(def.title, text)
        return text
      }
    } catch {}
    if (mainDoc) {
      for (const el of mainDoc.querySelectorAll(ROOT_BUTTONS)) {
        for (let f = fiberOf(el), i = 0; f && i < 6; f = f.return, i++) {
          const p = f.memoizedProps
          if (p?.title === def.title) {
            const text = (typeof p.children === "string" ? p.children : el.textContent || "").trim()
            if (text) {
              cachedLabels.set(def.title, text)
              return text
            }
            break
          }
        }
      }
    }
    return def.fallback
  }

  function getPopups() {
    try {
      const pops = shared.g_PopupManager?.GetPopups?.()
      return pops ? Array.from(pops) : []
    } catch {
      return []
    }
  }

  function findSteamPopup() {
    for (const p of getPopups()) {
      if (p?.window?.document?.title === STEAM_MENU) return p
    }
    return null
  }

  function findSteamContents() {
    const out = []
    const popup = findSteamPopup()
    const popContents = popup?.window?.document?.querySelector?.(".contextMenuContents")
    if (popContents) out.push(popContents)
    for (const el of document.querySelectorAll(".contextMenuContents")) {
      const ctx = findMenuContext(el)
      if (ctx.instance?.m_options?.title === STEAM_MENU && !out.includes(el)) out.push(el)
    }
    return out
  }

  function settingsLabel() {
    try {
      const text = shared.LocalizationManager?.LocalizeString?.("#Menu_Settings")
      if (text && !text.startsWith("#")) return text.trim().toLowerCase()
    } catch {}
    return "settings"
  }

  function makeChevron(doc) {
    const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg")
    svg.setAttribute("viewBox", "0 0 16 16")
    svg.style.cssText = "width:14px;height:14px;flex:none;opacity:.7;fill:currentColor;display:block;"
    const path = doc.createElementNS("http://www.w3.org/2000/svg", "path")
    path.setAttribute("d", "M6 3.5L10.5 8 6 12.5 5 11.5 8.5 8 5 4.5z")
    svg.append(path)
    return svg
  }

  // Clone the root menu's React element so it behaves like a true submenu:
  // - reports visible=true via refContextMenu (never tied to the hidden standalone root menu)
  // - keeps the parent submenu timer alive on mouseenter
  // - drops the header bar's hover onMouseLeave
  function makeSubmenuElement(subInst, parentInst) {
    const rct = subInst?.m_rctElement
    if (!rct || !rct.props) return rct
    return {
      ...rct,
      ref: null,
      props: {
        ...rct.props,
        refContextMenu: { current: { visible: true } },
        onMouseEnter: () => { try { parentInst.CancelHideSubMenuTimer?.() } catch {} },
        onMouseLeave: undefined,
      },
    }
  }

  const STALE_ACTIVE_CLASSES = ["active", "hover", "focused", "gpfocus", "Selected", "_18z-3vkWndCBO5WJgFldRK"]

  function stripActiveFrom(el, activeCls) {
    if (!el) return
    if (activeCls) el.classList.remove(activeCls)
    for (const c of STALE_ACTIVE_CLASSES) el.classList.remove(c)
  }

  function clearActiveRows(contents, activeCls, exceptRow = null) {
    if (!contents) return
    for (const el of contents.querySelectorAll(":scope > .contextMenuItem")) {
      if (el === exceptRow) continue
      if (el.classList.contains("nk-steam-submenu") || !el.matches(":hover")) {
        stripActiveFrom(el, activeCls)
      }
    }
  }

  function clearStaleSubmenuActive(sub, activeCls) {
    const subDoc = sub?.m_popupContextMenu?.window?.document || sub?.m_element?.ownerDocument
    if (!subDoc) return
    const scrub = checkHover => {
      try {
        const root = sub?.m_element || subDoc
        if (checkHover && root.querySelector(".contextMenuItem:hover")) return
        for (const el of root.querySelectorAll(".contextMenuItem")) {
          stripActiveFrom(el, activeCls)
        }
      } catch {}
    }
    // Right after openSub() the cursor is physically on the parent row, NOT inside the submenu
    scrub(false)
    queueMicrotask(() => scrub(false))
    requestAnimationFrame(() => scrub(false))
    setTimeout(() => scrub(true), 60)
    setTimeout(() => scrub(true), 140)
  }

  function injectContents(contents, mainDoc) {
    if (!contents) return false
    const menuDoc = contents.ownerDocument
    if (!menuDoc) return false

    const { instance: inst, styles } = findMenuContext(contents)
    const mgr = inst?.m_ContextMenuManager
    if (!inst || !mgr?.GetAllMenus) return false
    hookManager(mgr)

    const allMenus = mgr.GetAllMenus()
    const subs = SUBMENU_DEFS
      .map(def => ({
        title: def.title,
        label: resolveLabel(def, mainDoc),
        subInst: allMenus.find(m => m?.m_options?.title === def.title),
      }))
      .filter(s => s.label && s.subInst?.m_rctElement)
    if (!subs.length) return false

    const activeCls = styles?.active || ""
    const subMenuCls = styles?.SubMenu || ""
    const labelCls = styles?.Label || ""
    const arrowCls = styles?.Arrow || ""

    const allItems = [...contents.querySelectorAll(":scope > .contextMenuItem")]
    const sampleSep = contents.querySelector(":scope > hr.Separator:not(.nk-steam-submenu-sep)")
    const sepCls = sampleSep?.className || "Separator MenuItem"

    const existingRows = [...contents.querySelectorAll(":scope > .nk-steam-submenu")]
    const existingSep = contents.querySelector(":scope > .nk-steam-submenu-sep")
    const hasAll = existingRows.length === subs.length && subs.every(s => {
      const r = existingRows.find(el => el.dataset.nkSubmenu === s.title)
      return !!r && r.dataset.nkLabel === s.label
    })
    const sepReady = !!existingSep && (!sampleSep || existingSep.dataset.nkSepCls === sepCls)
    if (hasAll && sepReady) return subs.length === SUBMENU_DEFS.length

    contents.querySelectorAll(":scope > .nk-steam-submenu, :scope > .nk-steam-submenu-sep").forEach(el => el.remove())

    const sampleItem = allItems.find(el => getComputedStyle(el).display !== "none") || allItems[0]
    const dropClasses = new Set([
      "nk-group-first", "nk-group-last", "SubMenu", "active", "hover",
      "focused", "Selected", "gpfocus", activeCls, subMenuCls,
    ].filter(Boolean))
    const itemCls = (sampleItem?.className || "contextMenuItem MenuItem")
      .split(/\s+/)
      .filter(c => c && !dropClasses.has(c))
      .join(" ")

    const targetName = settingsLabel()
    const settingsEl = allItems.find(el => {
      if (el.classList.contains("nk-steam-submenu")) return false
      const t = el.textContent.trim().toLowerCase()
      return t === targetName || t === "settings" || t === "настройки"
    })

    const frag = menuDoc.createDocumentFragment()
    for (const s of subs) {
      const row = menuDoc.createElement("div")
      row.setAttribute("role", "menuitem")
      row.className = `${itemCls}${subMenuCls ? " " + subMenuCls : ""} nk-steam-submenu`
      row.dataset.nkSubmenu = s.title
      row.dataset.nkLabel = s.label
      row.style.cssText = "display:flex;align-items:center;gap:8px;"

      const lbl = menuDoc.createElement("div")
      if (labelCls) lbl.className = labelCls
      lbl.style.flex = "1 1 auto"
      lbl.textContent = s.label

      const arr = menuDoc.createElement("div")
      if (arrowCls) arr.className = arrowCls
      arr.style.cssText = "display:flex;align-items:center;justify-content:center;flex:none;margin-left:auto;"
      arr.append(makeChevron(menuDoc))

      row.append(lbl, arr)

      const openSub = () => {
        try {
          inst.CancelHideSubMenuTimer?.()
          if (inst.m_elSubmenuItem === row && inst.m_submenu?.visible) return
          clearActiveRows(contents, activeCls, row)
          const sub = inst.ShowSubMenu(row, () => makeSubmenuElement(s.subInst, inst))
          if (sub) {
            if (activeCls) row.classList.add(activeCls)
            const currentRow = row
            sub.SetOnHideCallback?.(() => {
              // Only clear the row that owned this submenu (switching View -> Friends must not clear Friends)
              if (inst.m_elSubmenuItem !== currentRow || !inst.m_submenu?.visible) {
                stripActiveFrom(currentRow, activeCls)
              }
            })
            clearStaleSubmenuActive(sub, activeCls)
          }
        } catch {}
      }

      row.addEventListener("mouseenter", openSub)
      row.addEventListener("click", event => {
        event.preventDefault()
        event.stopPropagation()
        openSub()
      })
      frag.append(row)
    }

    const sep = menuDoc.createElement("hr")
    sep.className = `${sepCls} nk-steam-submenu-sep`
    sep.dataset.nkSepCls = sepCls
    sep.style.cssText = "height:6px;margin:0;padding:0;border:none;background:transparent;"
    frag.append(sep)

    if (!contents.dataset.nkSubmenuBound) {
      contents.dataset.nkSubmenuBound = "1"
      contents.addEventListener("mouseover", event => {
        const item = event.target?.closest?.(".contextMenuItem")
        if (item && !item.classList.contains("nk-steam-submenu")) {
          clearActiveRows(contents, activeCls, item)
          try { inst.InternalHideSubMenu?.() } catch {}
        }
      })
      menuDoc.defaultView?.addEventListener("blur", () => {
        if (!inst.m_submenu?.visible) clearActiveRows(contents, activeCls)
      })
    }

    if (settingsEl && settingsEl.parentNode === contents) contents.insertBefore(frag, settingsEl)
    else contents.append(frag)

    return subs.length === SUBMENU_DEFS.length && !!sampleSep
  }

  const observedDocs = new WeakSet()

  function attachPopup(popup) {
    const menuDoc = popup?.window?.document
    if (!menuDoc || menuDoc.title !== STEAM_MENU) return false
    let busy = false
    let observer = null
    const run = () => {
      if (busy) return false
      busy = true
      try {
        const contents = menuDoc.querySelector(".contextMenuContents")
        const ok = contents ? injectContents(contents, document) : false
        observer?.takeRecords()
        return ok
      } catch {
        return false
      } finally {
        busy = false
      }
    }
    const ok = run()
    const root = menuDoc.documentElement || menuDoc.body
    if (!observedDocs.has(menuDoc) && root) {
      observedDocs.add(menuDoc)
      observer = new MutationObserver(() => {
        if (busy) return
        queueMicrotask(run)
      })
      observer.observe(root, { childList: true, subtree: true })
    }
    return ok
  }

  function syncAll(mainDoc = document) {
    let allOk = false
    const popup = findSteamPopup()
    if (popup) allOk = attachPopup(popup) || allOk
    for (const el of findSteamContents()) {
      try { allOk = injectContents(el, mainDoc) || allOk } catch {}
    }
    return allOk
  }

  function scheduleSync(instance) {
    const tryNow = () => {
      const targetDoc = instance?.m_popupContextMenu?.window?.document
      if (targetDoc?.title === STEAM_MENU) attachPopup(instance.m_popupContextMenu)
      const contents = instance?.m_element?.matches?.(".contextMenuContents")
        ? instance.m_element
        : instance?.m_element?.querySelector?.(".contextMenuContents")
      if (contents) {
        try { injectContents(contents, document) } catch {}
      }
      syncAll()
    }
    tryNow()
    queueMicrotask(tryNow)
    setTimeout(tryNow, 0)
    setTimeout(tryNow, 25)
    setTimeout(tryNow, 80)
  }

  function hookManager(mgr) {
    const proto = mgr && Object.getPrototypeOf(mgr)
    if (!proto || proto.__nkSteamSubmenusHooked) return
    proto.__nkSteamSubmenusHooked = true

    const origShowMenu = proto.ShowMenu
    if (typeof origShowMenu === "function") {
      proto.ShowMenu = function (instance) {
        const title = instance?.m_options?.title
        if (title === STEAM_MENU) {
          const el = instance?.m_element || instance?.m_popupContextMenu?.window?.document
          const c = el?.querySelector?.(".contextMenuContents") || el
          clearActiveRows(c, findMenuContext(c)?.styles?.active || "")
        }
        const res = origShowMenu.apply(this, arguments)
        if (title === STEAM_MENU || SUBMENU_TITLES.has(title)) {
          try { scheduleSync(instance) } catch {}
        }
        return res
      }
    }

    const origHideMenu = proto.HideMenu
    if (typeof origHideMenu === "function") {
      proto.HideMenu = function (instance) {
        if (instance?.m_options?.title === STEAM_MENU) {
          const doc = instance?.m_popupContextMenu?.window?.document
          const contents = doc?.querySelector?.(".contextMenuContents") || instance?.m_element?.querySelector?.(".contextMenuContents")
          if (contents) {
            const { styles } = findMenuContext(contents)
            clearActiveRows(contents, styles?.active || "")
          }
        }
        return origHideMenu.apply(this, arguments)
      }
    }
  }

  function tryHookAnyManager() {
    for (const p of getPopups()) {
      const c = p?.window?.document?.querySelector?.(".contextMenuContents")
      if (!c) continue
      const { instance } = findMenuContext(c)
      if (instance?.m_ContextMenuManager) {
        hookManager(instance.m_ContextMenuManager)
        return true
      }
    }
    for (const c of document.querySelectorAll(".contextMenuContents")) {
      const { instance } = findMenuContext(c)
      if (instance?.m_ContextMenuManager) {
        hookManager(instance.m_ContextMenuManager)
        return true
      }
    }
    return false
  }

  function handlePopupCreated(popup) {
    let attempts = 0
    const check = () => {
      const doc = popup?.window?.document
      if (!doc) return
      const title = (doc.title || "").trim()
      if (title === STEAM_MENU || SUBMENU_TITLES.has(title)) {
        tryHookAnyManager()
        if (title === STEAM_MENU) attachPopup(popup)
        const sp = findSteamPopup()
        if (sp) attachPopup(sp)
        queueMicrotask(() => {
          const sp2 = findSteamPopup()
          if (sp2) attachPopup(sp2)
        })
        return
      }
      // Popup window titles are often empty / about:blank when AddPopupCreatedCallback fires
      if (!title || title === "about:blank") {
        if (++attempts < 8) {
          const delay = attempts === 1 ? 0 : attempts < 4 ? 25 : attempts < 6 ? 80 : 200
          setTimeout(check, delay)
        }
        return
      }
      // Still hook ContextMenuManager from any newly created contextmenu popup
      if (popup?.m_strName?.startsWith?.("contextmenu_")) {
        queueMicrotask(tryHookAnyManager)
      }
    }
    check()
    queueMicrotask(check)
  }

  // Bind warm listener per document (survives Steam window reloads)
  if (!document.__nkSteamWarmBound) {
    document.__nkSteamWarmBound = true
    const warm = event => {
      if (event.target?.closest?.(ROOT_BUTTONS)) {
        tryHookAnyManager()
        syncAll(document)
        queueMicrotask(() => syncAll(document))
      }
    }
    document.addEventListener("pointerenter", warm, true)
    document.addEventListener("mouseenter", warm, true)
    document.addEventListener("pointerdown", warm, true)
  }

  if (!shared.__nkSteamSubmenusVite) {
    shared.__nkSteamSubmenusVite = true
    try {
      shared.g_PopupManager?.AddPopupCreatedCallback?.(handlePopupCreated)
    } catch {}
  }

  let tries = 0
  function boot() {
    const hooked = tryHookAnyManager()
    const ok = syncAll(document)
    if (hooked && ok) return
    if (tries++ < 120) setTimeout(boot, tries < 40 ? 50 : 250)
  }

  boot()
})()
