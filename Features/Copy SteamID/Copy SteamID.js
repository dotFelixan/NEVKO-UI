// Copy SteamID: adds "Copy SteamID" at the bottom of the friend Manage submenu and on Steam profile pages.
// Runs independently in every window (no cross-realm coordinator) and shares only the last right-clicked SteamID64 via `shared`.

;(() => {
  "use strict"

  const IS_WEB = /(^|\.)(steampowered|steamcommunity)\.com$/i.test(location.hostname)
  const STEAMID64_BASE = BigInt("76561197960265728")
  const STEAMID64_RE = /^7656119\d{10}$/
  const PROFILE_URL_RE = /\/profiles\/(\d{17})(?:[/?#]|$)/
  const SKIP_MENU_TITLES = new Set([
    "Account Menu",
    "Steam Root Menu",
    "View Root Menu",
    "Friends Root Menu",
    "Games Root Menu",
    "Help Root Menu",
    "Notifications Menu",
    "Store Supernav",
    "Library Supernav",
    "Community Supernav",
    "Profile Supernav",
  ])
  const SKIP_MENU_SEL = [
    ".nk-status-view",
    ".nk-lib-view-menu",
    ".DialogMenuPosition",
    ".DialogDropDown_Menu",
    "[role='listbox']",
    "[data-nk-emoticons]",
    ".Picker",
    ".EmoticonPicker",
  ].join(",")
  const USER_ROW_SEL = [
    ".friend",
    ".rcp-row",
    ".quickAccessFriend",
    ".chatMessage",
    ".ChatMessageEntry",
    ".speakerName",
    ".chatTab",
    ".chatHeader",
    ".miniprofile_container",
    ".FriendActivity",
    ".currentUserContainer",
    ".CurrentUserContainer",
  ].join(",")
  const SELF_ROW_SEL = ".currentUserContainer, .CurrentUserContainer"
  const FIBER_KEYS = [
    "friend",
    "currentUser",
    "persona",
    "player",
    "member",
    "user",
    "account",
    "steamid",
    "steamid64",
    "strSteamID",
    "ulSteamID",
    "m_steamid",
    "m_unAccountID",
    "accountid",
    "unAccountID",
    "nAccountID",
    "ownerAccountID",
  ]
  const CTX_MAX_AGE_MS = 120000
  const ITEM_CLS = "nk-copy-steamid"
  const PROFILE_BTN_CLS = "nk-copy-steamid-btn"

  function getLabel() {
    const t = window.NEVKO_TEXT
    return t?.pick ? (t.pick(t.copySteamId) || "Copy SteamID") : "Copy SteamID"
  }

  function accountIdTo64(val) {
    if (val == null || val === "") return null
    const str = String(val).trim()
    if (!/^\d{1,10}$/.test(str)) return null
    try {
      const n = BigInt(str)
      if (n <= 0n || n > 4294967295n) return null
      return (STEAMID64_BASE + n).toString()
    } catch {
      return null
    }
  }

  function toSteamID64(val, allowAccountId = false) {
    if (val == null) return null
    if (typeof val === "string" || typeof val === "number" || typeof val === "bigint") {
      const str = String(val).trim()
      if (STEAMID64_RE.test(str)) return str
      if (allowAccountId) return accountIdTo64(str)
      return null
    }
    if (typeof val !== "object") return null
    if (typeof val.ConvertTo64BitString === "function") {
      try {
        const s = String(val.ConvertTo64BitString()).trim()
        if (STEAMID64_RE.test(s)) return s
      } catch {}
    }
    if (typeof val.GetAccountID === "function") {
      try {
        const s = accountIdTo64(val.GetAccountID())
        if (s) return s
      } catch {}
    }
    if (val.allFriends || val.all_friends || val.m_FriendGroupStore || val.m_mapPlayerCache) return null
    return (
      toSteamID64(val.steamid64) ||
      toSteamID64(val.m_steamid) ||
      toSteamID64(val.strSteamID) ||
      toSteamID64(val.ulSteamID) ||
      toSteamID64(val.steamid) ||
      toSteamID64(val.m_persona?.m_steamid) ||
      toSteamID64(val.persona?.m_steamid) ||
      accountIdTo64(val.m_unAccountID) ||
      accountIdTo64(val.accountid) ||
      accountIdTo64(val.unAccountID) ||
      accountIdTo64(val.nAccountID) ||
      accountIdTo64(val.m_persona?.m_unAccountID) ||
      accountIdTo64(val.persona?.m_unAccountID) ||
      null
    )
  }

  function copyText(text) {
    if (!text) return false
    let ok = false
    try {
      const ta = document.createElement("textarea")
      ta.value = text
      ta.setAttribute("readonly", "")
      ta.style.cssText = "position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none;"
      ;(document.body || document.documentElement).append(ta)
      ta.focus({ preventScroll: true })
      ta.select()
      ta.setSelectionRange(0, text.length)
      ok = document.execCommand?.("copy") === true
      ta.remove()
    } catch {}
    if (!ok) {
      try {
        if (navigator.clipboard?.writeText) {
          navigator.clipboard.writeText(text).catch(() => {})
          ok = true
        }
      } catch {}
    }
    return ok
  }

  // ===== Steam Community Profile Pages (web) =====
  if (IS_WEB) {
    if (!/^\/(profiles|id)\/[^/]+/.test(location.pathname)) return

    const getProfileSteamID = () => {
      const fromData = toSteamID64(window.g_rgProfileData?.steamid)
      if (fromData) return fromData
      const fromUrl = location.pathname.match(/^\/profiles\/(\d{17})(?:\/|$)/)?.[1]
      if (fromUrl && STEAMID64_RE.test(fromUrl)) return fromUrl
      for (const s of document.scripts) {
        const m = s.textContent?.match(/"steamid"\s*:\s*"(7656119\d{10})"/)
        if (m) return m[1]
      }
      return null
    }

    const mountProfileBtn = () => {
      const actions = document.querySelector(".profile_header_actions")
      if (!actions || actions.querySelector(`.${PROFILE_BTN_CLS}`)) return
      const sid = getProfileSteamID()
      if (!sid) return
      const btn = document.createElement("a")
      btn.className = `btn_profile_action btn_medium ${PROFILE_BTN_CLS}`
      btn.setAttribute("role", "button")
      btn.href = "#"
      btn.title = sid
      const span = document.createElement("span")
      span.textContent = getLabel()
      btn.append(span)
      btn.addEventListener("click", event => {
        event.preventDefault()
        event.stopPropagation()
        copyText(sid)
      })
      actions.append(btn)
    }

    const startWeb = () => {
      mountProfileBtn()
      new MutationObserver(mountProfileBtn).observe(document.documentElement, { childList: true, subtree: true })
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", startWeb, { once: true })
    else startWeb()
    return
  }

  // ===== Steam Desktop Client (self-contained per window) =====
  if (document.__nkCopySidBound) return
  document.__nkCopySidBound = true

  function getShared() {
    if (window.NEVKO_SHARED) return window.NEVKO_SHARED
    let cur = window
    for (let i = 0; i < 4; i++) {
      try {
        if (!cur.opener || cur.opener === cur) break
        cur = cur.opener
      } catch {
        break
      }
    }
    return cur
  }

  function getLastUserCtx() {
    const now = Date.now()
    const candidates = [window.NEVKO_SHARED, window.opener, getShared(), window]
    for (const c of candidates) {
      try {
        const ctx = c?.__nkLastUserCtx
        if (ctx?.steamid64 && now - ctx.at < CTX_MAX_AGE_MS) return ctx.steamid64
      } catch {}
    }
    return null
  }

  function setLastUserCtx(sid) {
    const payload = sid ? { steamid64: sid, at: Date.now() } : null
    const candidates = [getShared(), window.opener]
    for (const c of candidates) {
      try {
        if (c) c.__nkLastUserCtx = payload
      } catch {}
    }
  }

  function fiberOf(el) {
    if (!el) return null
    const key = Object.keys(el).find(k => k.startsWith("__reactFiber"))
    return key ? el[key] : null
  }

  function findMenuInstance(contents) {
    for (let f = fiberOf(contents), i = 0; f && i < 20; f = f.return, i++) {
      const inst = f.memoizedProps?.instance
      if (inst && (typeof inst.ForceHide === "function" || typeof inst.Hide === "function")) return inst
    }
    return null
  }

  function getSelfSteamID64() {
    const s = getShared()
    try {
      return (
        toSteamID64(s?.g_FriendsUIApp?.FriendStore?.self) ||
        toSteamID64(s?.friendStore?.self) ||
        toSteamID64(s?.App?.m_CurrentUser?.strSteamID) ||
        toSteamID64(window.g_FriendsUIApp?.FriendStore?.self) ||
        toSteamID64(window.friendStore?.self) ||
        null
      )
    } catch {
      return null
    }
  }

  let avatarMap = new Map()
  let avatarMapAt = 0
  function getAvatarMap() {
    if (Date.now() - avatarMapAt < 2500 && avatarMap.size) return avatarMap
    avatarMapAt = Date.now()
    avatarMap = new Map()
    const addEntry = (hash, sid) => {
      if (hash && sid) avatarMap.set(String(hash).toLowerCase(), sid)
    }
    const s = getShared()
    try {
      for (const st of [s?.g_FriendsUIApp?.FriendStore, s?.friendStore]) {
        if (!st) continue
        if (st.self) {
          addEntry(
            st.self.m_strAvatarHash || st.self.m_persona?.m_strAvatarHash || st.self.persona?.m_strAvatarHash,
            toSteamID64(st.self)
          )
        }
        const entries = st.all_friends || st.allFriends || st.online_friends || []
        for (const entry of entries) {
          const p = entry?.m_persona || entry?.persona || entry
          addEntry(p?.m_strAvatarHash || p?.avatarHash, toSteamID64(entry))
        }
      }
    } catch {}
    return avatarMap
  }

  function findUniqueAvatarHash(target) {
    for (let node = target, depth = 0; node && depth < 6; node = node.parentElement, depth++) {
      const hashes = new Set()
      for (const img of node.querySelectorAll?.("img[src*='avatar']") || []) {
        const m = img.src?.match(/[a-f0-9]{40}/i)
        if (m) hashes.add(m[0].toLowerCase())
      }
      if (hashes.size === 1) return [...hashes][0]
      if (hashes.size > 1) return null
    }
    return null
  }

  function extractSteamIDFromTarget(rawTarget) {
    const target = rawTarget?.nodeType === 1 ? rawTarget : rawTarget?.parentElement
    if (!target) return null
    try {
      const dataEl = target.closest?.("[data-steamid]")
      if (dataEl) {
        const s = toSteamID64(dataEl.getAttribute("data-steamid"))
        if (s) return s
      }
      const mpEl = target.closest?.("[data-miniprofile]")
      if (mpEl) {
        const s = accountIdTo64(mpEl.getAttribute("data-miniprofile"))
        if (s) return s
      }
      const link = target.closest?.('a[href*="/profiles/"]')
      const urlMatch = link?.getAttribute("href")?.match(PROFILE_URL_RE)
      if (urlMatch && STEAMID64_RE.test(urlMatch[1])) return urlMatch[1]

      for (let f = fiberOf(target), i = 0; f && i < 18; f = f.return, i++) {
        const sn = f.stateNode
        if (sn && sn.nodeType === 1 && sn.querySelectorAll?.(".friend").length > 1) break
        const props = f.memoizedProps
        if (!props || typeof props !== "object") continue
        for (const k of FIBER_KEYS) {
          if (!(k in props)) continue
          const s = toSteamID64(props[k], /account/i.test(k))
          if (s) return s
        }
      }

      if (target.closest?.(SELF_ROW_SEL)) return getSelfSteamID64()
      if (target.closest?.(USER_ROW_SEL)) {
        const hash = findUniqueAvatarHash(target)
        if (hash) return getAvatarMap().get(hash) || null
      }
    } catch (err) {
      console.error("[NEVKO Copy SteamID] extract:", err)
    }
    return null
  }

  function isContextMenuDoc() {
    const title = document.title || ""
    return (
      title === "Account Menu" ||
      SKIP_MENU_TITLES.has(title) ||
      !!document.documentElement?.classList?.contains("ContextMenuPopup")
    )
  }

  function getLocalizedSet(keys, fallbacks) {
    const out = new Set(fallbacks.map(s => s.toLowerCase()))
    try {
      const lm = getShared()?.LocalizationManager
      if (lm?.LocalizeString) {
        for (const k of keys) {
          const v = lm.LocalizeString(k)
          if (v && v !== k) out.add(v.trim().toLowerCase())
        }
      }
    } catch {}
    return out
  }

  let cachedLabels = null
  let labelsLocalized = false
  function getMenuLabels() {
    if (cachedLabels && labelsLocalized) return cachedLabels
    const lm = getShared()?.LocalizationManager
    const hasLoc = typeof lm?.LocalizeString === "function"
    cachedLabels = {
      manageParent: getLocalizedSet(
        ["#Friend_Menu_Manage"],
        ["manage", "управление"]
      ),
      manageConfirm: getLocalizedSet(
        [
          "#Friend_Menu_AddNickname",
          "#Friend_Menu_RemoveFriend",
          "#Friend_Menu_BlockAllCommunication",
          "#Friend_Menu_Notifications",
        ],
        [
          "add nickname",
          "edit nickname",
          "block all communication",
          "remove friend",
          "add to favorites",
          "remove from favorites",
          "view aliases",
          "добавить ник",
          "изменить ник",
          "заблокировать",
          "удалить из друзей",
          "добавить в избранное",
          "убрать из избранных",
          "уведомления",
          "предыдущие имена",
        ]
      ),
    }
    labelsLocalized = hasLoc && cachedLabels.manageParent.size > 2
    return cachedLabels
  }

  function extractSteamIDFromMenu(contents) {
    try {
      const inst = findMenuInstance(contents)
      const roots = [contents, inst?.m_parentInstance?.m_elSubmenuItem, inst?.m_parentInstance?.m_elMenu]
      for (const el of roots) {
        if (!el) continue
        for (let f = fiberOf(el), i = 0; f && i < 20; f = f.return, i++) {
          const props = f.memoizedProps
          if (!props || typeof props !== "object") continue
          for (const k of FIBER_KEYS) {
            if (!(k in props)) continue
            const s = toSteamID64(props[k], /account/i.test(k))
            if (s) return s
          }
        }
      }
    } catch {}
    return null
  }

  function isFriendManageSubmenu(contents, lowerTexts) {
    const inst = findMenuInstance(contents)
    if (!inst?.BIsSubMenu?.()) return false
    const labels = getMenuLabels()
    let confirmHits = 0
    for (let i = 0; i < lowerTexts.length; i++) {
      if (labels.manageConfirm.has(lowerTexts[i])) confirmHits++
    }
    if (confirmHits === 0) return false
    const parentText = (inst.m_parentInstance?.m_elSubmenuItem?.textContent || "").trim().toLowerCase()
    if (parentText && labels.manageParent.has(parentText)) return true
    // Submenu item label may not be bound yet on first open; require >=2 friend-manage actions to avoid false positives.
    return confirmHits >= 2
  }

  function makeMenuItemClass(sampleItem) {
    return (sampleItem?.className || "contextMenuItem MenuItem")
      .split(/\s+/)
      .filter(c => c && !/^(nk-|SubMenu$|active$|hover$|focused$|Selected$|gpfocus$)/.test(c))
      .join(" ")
  }

  function closeContextMenu(contents) {
    try {
      const inst = findMenuInstance(contents)
      if (typeof inst?.ForceHide === "function") { inst.ForceHide(); return }
      if (typeof inst?.Hide === "function") { inst.Hide(); return }
    } catch {}
    try {
      const ev = new KeyboardEvent("keydown", { key: "Escape", code: "Escape", keyCode: 27, bubbles: true })
      ;(document.activeElement || document.body || document).dispatchEvent(ev)
    } catch {}
  }

  function isVisibleMenuItem(el) {
    if (!el?.classList?.contains("contextMenuItem")) return false
    if (el.classList.contains(ITEM_CLS) || el.classList.contains("nk-status-item")) return false
    return el.style?.display !== "none" && getComputedStyle(el).display !== "none"
  }

  function placeAtBottom(contents, row, items) {
    const visible = items.filter(isVisibleMenuItem)
    const lastItem = visible[visible.length - 1] || items[items.length - 1]
    if (!lastItem) return
    if (row.parentElement === contents && lastItem.nextElementSibling === row) return
    lastItem.after(row)
    if (lastItem.classList.contains("nk-group-last")) {
      lastItem.classList.remove("nk-group-last")
      row.classList.add("nk-group-last")
    }
  }

  function createMenuItem(contents, sampleItem, steamid64, isAccountMenu) {
    const row = document.createElement("div")
    row.setAttribute("role", "menuitem")
    row.className = `${makeMenuItemClass(sampleItem)} ${ITEM_CLS}${isAccountMenu ? " nk-main-item" : ""}`
    row.dataset.nkSteamid = steamid64
    row.textContent = getLabel()
    row.addEventListener("click", event => {
      event.preventDefault()
      event.stopPropagation()
      copyText(row.dataset.nkSteamid)
      closeContextMenu(contents)
    })
    return row
  }

  function removeRow(row) {
    if (!row) return
    if (row.classList.contains("nk-group-last")) {
      for (let prev = row.previousElementSibling; prev; prev = prev.previousElementSibling) {
        if (prev.tagName === "HR") break
        if (prev.classList?.contains("contextMenuItem") && getComputedStyle(prev).display !== "none") {
          prev.classList.add("nk-group-last")
          break
        }
      }
    }
    row.remove()
  }

  function syncMenu(contents) {
    if (!contents) return
    try {
      const title = document.title || ""
      const allExisting = [...contents.querySelectorAll(`:scope > .${ITEM_CLS}`)]
      if (allExisting.length > 1) allExisting.slice(1).forEach(removeRow)
      const existing = allExisting[0] || null

      if (
        SKIP_MENU_TITLES.has(title) ||
        contents.classList.contains("AccountMenuPopup") ||
        contents.matches(SKIP_MENU_SEL) ||
        contents.closest(SKIP_MENU_SEL) ||
        contents.querySelector(".nk-steam-submenu")
      ) {
        if (existing) removeRow(existing)
        return
      }

      const items = [...contents.children].filter(
        el => el.classList?.contains("contextMenuItem") && !el.classList.contains(ITEM_CLS) && !el.classList.contains("nk-status-item")
      )
      if (!items.length) {
        if (existing) removeRow(existing)
        return
      }

      const lowerTexts = items.map(el => el.textContent.trim().toLowerCase())
      if (!isFriendManageSubmenu(contents, lowerTexts)) {
        if (existing) removeRow(existing)
        return
      }
      const sid = getLastUserCtx() || extractSteamIDFromMenu(contents)

      if (!sid) {
        if (existing) removeRow(existing)
        return
      }

      const sampleItem = items.find(isVisibleMenuItem) || items[0]
      if (existing) {
        if (existing.dataset.nkSteamid !== sid) existing.dataset.nkSteamid = sid
        const lbl = getLabel()
        if (existing.textContent !== lbl) existing.textContent = lbl
        placeAtBottom(contents, existing, items)
        return
      }

      const row = createMenuItem(contents, sampleItem, sid, false)
      placeAtBottom(contents, row, items)
    } catch (err) {
      console.error("[NEVKO Copy SteamID] syncMenu:", err)
    }
  }

  function scanMenus() {
    if (!document.body) return
    if (document.title === "Account Menu" || document.documentElement?.classList?.contains("ContextMenuPopup")) {
      for (const contents of document.querySelectorAll(".contextMenuContents")) {
        syncMenu(contents)
      }
      return
    }
    for (const contents of document.querySelectorAll(".contextMenu.visible .contextMenuContents")) {
      syncMenu(contents)
    }
  }

  function start() {
    if (!document.body) return
    if (!isContextMenuDoc()) {
      const record = event => {
        if (event.target?.closest?.(".contextMenu, .contextMenuContents")) return
        const sid = extractSteamIDFromTarget(event.target)
        setLastUserCtx(sid)
      }
      document.addEventListener("contextmenu", record, true)
      document.addEventListener("mousedown", event => { if (event.button === 2) record(event) }, true)
    }

    let queued = false
    let busy = false
    let followTimer = 0
    const runScan = () => {
      if (busy) return
      busy = true
      try {
        scanMenus()
      } finally {
        busy = false
      }
    }
    const scheduleScan = (withFollowup = false) => {
      if (!queued) {
        queued = true
        queueMicrotask(() => {
          queued = false
          runScan()
        })
      }
      if (withFollowup) {
        clearTimeout(followTimer)
        followTimer = setTimeout(runScan, 60)
      }
    }

    const observer = new MutationObserver(records => {
      if (busy) return
      // Ignore our own single-node insertions when nothing else changed
      let relevant = false
      for (let i = 0; i < records.length; i++) {
        const r = records[i]
        if (r.type === "attributes") {
          relevant = true
          break
        }
        const added = r.addedNodes
        for (let j = 0; j < added.length; j++) {
          const n = added[j]
          if (n.nodeType === 1 && !n.classList?.contains(ITEM_CLS)) {
            relevant = true
            break
          }
        }
        if (relevant) break
      }
      if (relevant) scheduleScan(true)
    })
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class"],
    })
    // Re-scan when hovering submenu triggers in case Steam reuses a cached submenu without DOM mutations
    document.addEventListener("pointerover", event => {
      if (event.target?.closest?.(".contextMenuItem")) scheduleScan(true)
    }, true)
    runScan()
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true })
  else start()
})()
