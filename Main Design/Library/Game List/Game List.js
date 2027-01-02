// Library: own game list on the left (plaques / compact / icons), drawn over Steam's rows.
// Steam's list stays mounted but hidden: its rows (search, filters, folded collections) are read from it

;(start => window.NEVKO_TEXT ? start() : addEventListener("nevko-text", start, { once: true }))(() => { // texts: Patches/Translations/Translations.js
  "use strict"

  const LEFT = ".jsz9DAW75D8-"
  const STEAM_LIST = ".lg6-cwV02aQ-"
  const MOUNT_OVERSCAN = 560 // px mounted ahead of the viewport (stops blank rows on fast flings)
  const KEEP_OVERSCAN = 1100 // px kept mounted before unmounting (hysteresis stops flicker)
  const FAST_SPEED = 2.6     // px/ms threshold for deferring uncached images
  const SETTLE_MS = 45       // ms after fast scroll before flushing image queue
  const FLUSH_PER_FRAME = 12 // max cold images started per rAF for fast catch-up

  // EDisplayStatus: shown after the name (ready to launch / install say nothing)
  const STATUS = {
    1: "Launching", 2: "Uninstalling", 3: "Installing", 4: "Running", 5: "Validating", 6: "Updating",
    7: "Downloading", 8: "Synchronizing", 10: "ReadyToPreload", 16: "PreloadComplete", 18: "UpdatePaused",
    19: "UpdateQueued", 20: "UpdateRequired", 22: "DownloadPaused", 23: "DownloadQueued", 36: "Terminating",
  }
  const PROGRESS = new Set([3, 6, 7])
  const RUNNING = new Set([1, 4])

  const shared = window.opener
  const root = document.documentElement
  const style = () => { const s = NEVKO_OPTION("--nk-gamelist"); return SIZES[s] ? s : "plaques" }

  const localizeCache = new Map()
  const localize = token => {
    if (localizeCache.has(token)) return localizeCache.get(token)
    for (const win of [window, shared]) {
      try {
        const text = win?.LocalizationManager?.LocalizeString(token)
        if (text && !text.startsWith("#")) {
          localizeCache.set(token, text)
          return text
        }
      } catch {}
    }
    return null
  }
  // Play time in the language of Steam: cached Intl.NumberFormat (creating one per row kills scroll FPS)
  let hourFmt, minFmt, fmtLang = ""
  const hoursCache = new Map()
  const getFormats = () => {
    const lang = NEVKO_TEXT.language()
    if (lang !== fmtLang) {
      fmtLang = lang
      hoursCache.clear()
      try {
        hourFmt = new Intl.NumberFormat(lang, { style: "unit", unit: "hour", unitDisplay: "short", maximumFractionDigits: 1 })
        minFmt = new Intl.NumberFormat(lang, { style: "unit", unit: "minute", unitDisplay: "short", maximumFractionDigits: 0 })
      } catch {
        hourFmt = minFmt = null
      }
    }
  }
  const hours = min => {
    if (!min) return ""
    getFormats()
    const key = min >= 60 ? Math.round(min / 6) : -min
    const cached = hoursCache.get(key)
    if (cached !== undefined) return cached
    const val = min >= 60
      ? (hourFmt ? hourFmt.format(Math.round(min / 6) / 10) : `${Math.round(min / 6) / 10} h`)
      : (minFmt ? minFmt.format(min) : `${min} min`)
    if (hoursCache.size > 2000) hoursCache.clear()
    hoursCache.set(key, val)
    return val
  }

  // Steam's game list component: rows, selection, navigation
  // Also checks .fPHPpjNTiGQ- (Steam's empty-search message) because Steam unmounts STEAM_LIST when visibleRows is empty
  const EMPTY_SEARCH = ".fPHPpjNTiGQ-"
  const steamList = () => {
    for (const box of document.querySelectorAll(`${LEFT} ${STEAM_LIST}, ${LEFT} ${EMPTY_SEARCH}`)) {
      const key = Object.keys(box).find(k => k.startsWith("__reactFiber"))
      if (!key) continue
      for (let f = box[key]; f; f = f.return) if (f.stateNode && "visibleRows" in f.stateNode) return f.stateNode
    }
    return null
  }

  // Steam's game menu (right click): its parts are found once in the module of the list
  let menuParts
  const gameMenu = () => {
    if (menuParts !== undefined) return menuParts
    menuParts = null
    try {
      let req
      shared.webpackChunksteamui.push([[Symbol("nk")], {}, r => { req = r }])
      const id = Object.keys(req.m).find(id => {
        const s = req.m[id].toString()
        return s.includes("includeMultiSelect:!0") && s.includes("fnSelectAppsInRange")
      })
      const src = req.m[id].toString()
      const m = /\(0,(\w+)\.(\w+)\)\(\(0,(\w+)\.jsx\)\((\w+)\.(\w+),\{overview:\w+,client:"mostavailable",launchSource:(\w+)\.(\w+),/.exec(src)
      const o = /\}\),\w+,\(0,(\w+)\.(\w+)\)\(\)\)/.exec(src.slice(m.index))
      const mod = v => req(new RegExp(`[,\\s]${v}=\\w+\\((\\d+)\\)`).exec(src)[1])
      menuParts = { show: mod(m[1])[m[2]], jsx: mod(m[3]).jsx, Menu: mod(m[4])[m[5]], source: mod(m[6])[m[7]], options: mod(o[1])[o[2]] }
    } catch {}
    return menuParts
  }
  const findNativeRow = (gl, row) => {
    const appid = row?.appOverview?.appid
    const name = row?.appOverview?.display_name
    for (const el of gl.querySelectorAll(".ReactVirtualized__Grid__innerScrollContainer > div")) {
      let match = false
      const k = Object.keys(el).find(x => x.startsWith("__reactFiber"))
      if (k) {
        const inner = el.querySelector("div")
        const ik = inner && Object.keys(inner).find(x => x.startsWith("__reactFiber"))
        for (let f = (ik && inner[ik]) || el[k], i = 0; f && i < 16; f = f.return, i++) {
          const p = f.memoizedProps
          if (p?.item?.appOverview?.appid === appid || p?.overview?.appid === appid || p?.app?.appid === appid) {
            match = true
            break
          }
        }
      }
      if (!match && name && el.textContent?.trim() === name) match = true
      if (!match) continue
      for (const d of el.querySelectorAll("*")) {
        const pk = Object.keys(d).find(x => x.startsWith("__reactProps"))
        if (pk && typeof d[pk]?.onContextMenu === "function") return d
      }
      return el.firstElementChild || el
    }
    return null
  }
  let menuBusy = false
  const showNativeMenu = (event, row) => {
    const leftEl = document.querySelector(LEFT)
    const gl = document.querySelector(`${LEFT} ${STEAM_LIST}`)
    const appid = row?.appOverview?.appid
    if (!gl || !appid || menuBusy) return
    event.preventDefault()
    event.stopPropagation()
    menuBusy = true
    const { clientX, clientY } = event
    const leftHidden = leftEl && getComputedStyle(leftEl).display === "none"
    const prevLeft = leftEl ? leftEl.getAttribute("style") : null
    const prevGl = gl.getAttribute("style")
    const cleanGl = prevGl && prevGl.includes("-9999px") ? null : prevGl
    if (leftHidden && leftEl) {
      leftEl.style.cssText = "display:flex!important;position:fixed!important;left:-9999px!important;top:0!important;width:260px!important;height:600px!important;visibility:hidden!important;pointer-events:none!important;"
    }
    gl.style.cssText = "display:block!important;position:fixed!important;left:-9999px!important;top:0!important;width:260px!important;height:600px!important;visibility:hidden!important;pointer-events:none!important;"
    const index = row._nkSteamIndex ?? (rawRows ? rawRows.indexOf(row) : (rows ? rows.indexOf(row) : -1))
    if (index >= 0) {
      try { steam?.m_listRef?.scrollToRow?.(index) } catch {}
    }
    const restore = () => {
      if (cleanGl === null) gl.removeAttribute("style")
      else gl.setAttribute("style", cleanGl)
      if (leftHidden && leftEl) {
        if (prevLeft === null) leftEl.removeAttribute("style")
        else leftEl.setAttribute("style", prevLeft)
      }
      menuBusy = false
    }
    let tries = 0
    const fire = () => {
      const target = findNativeRow(gl, row)
      if (!target && ++tries < 8) return setTimeout(fire, 40)
      if (target) {
        target.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, clientX, clientY }))
      }
      restore()
    }
    setTimeout(fire, 60)
  }
  const showMenu = (event, row) => {
    const p = gameMenu()
    if (!p) return showNativeMenu(event, row)
    event.preventDefault()
    p.show(p.jsx(p.Menu, {
      overview: row.appOverview, client: "mostavailable", launchSource: p.source, bInGamepadUI: false,
      includeMultiSelect: true, strCollectionId: row.strCollectionId, ownerWindow: window,
    }), event, p.options())
  }
  window.NEVKO_GAME_MENU = (event, overview, strCollectionId) => showMenu(event, { appOverview: overview, strCollectionId }) // also for Library Views.js

  // Friends in game, by app
  const playing = () => {
    const fs = shared?.g_FriendsUIApp?.FriendStore
    const map = new Map()
    for (const id of fs?.m_FriendGroupStore?.ingame_group?.m_setMembers ?? []) {
      const f = fs.m_mapPlayerCache.get(id)
      const app = f?.persona?.m_unGamePlayedAppID
      if (!app) continue
      if (!map.has(app)) map.set(app, [])
      map.get(app).push(f)
    }
    return map
  }

  const el = (tag, cls, text) => {
    const e = document.createElement(tag)
    if (cls) e.className = cls
    if (text != null) e.textContent = text
    return e
  }

  // Layout: rows -> items with their place (headers, games or rows of icons)
  const SIZES = {
    plaques: { header: 32, game: 48 },
    compact: { header: 28, game: 26 },
    // Narrow list: 2 square covers in a row; wide (from 300px): 3 covers in full (2:3)
    icons: { header: 32, gap: 6, wide: 300 },
  }

  const layout = (rows, kind, width) => {
    const size = SIZES[kind]
    const items = []
    let top = 0
    const push = (item, h) => { item.top = top; item.h = h; items.push(item); top += h }
    if (kind !== "icons") {
      rows.forEach((row, index) => push({ row, index, header: row.bIsCollection }, row.bIsCollection ? size.header : size.game))
      return { items, height: top }
    }
    const wide = width >= size.wide
    const cols = wide ? 3 : 2
    const ratio = wide ? 1.5 : 1
    const cell = (width - size.gap * (cols - 1)) / cols
    let chunk = null
    rows.forEach((row, index) => {
      if (row.bIsCollection) {
        chunk = null
        return push({ row, index, header: true }, size.header)
      }
      if (!chunk || chunk.games.length === cols) {
        chunk = { games: [] }
        push(chunk, cell * ratio + size.gap)
      }
      chunk.games.push({ row, index })
    })
    return { items, height: top, cell, cols, ratio }
  }

  // State of a game for its row: what may change while the list stands still
  const gameState = (row, play) => {
    const ov = row.appOverview
    const status = STATUS[ov.display_status]
    return {
      ov,
      installed: !!ov.installed,
      running: RUNNING.has(ov.display_status),
      status: status && localize(`#DisplayStatus_${status}`),
      progress: PROGRESS.has(ov.display_status) ? ov.status_percentage ?? 0 : null,
      friends: play.get(ov.appid) ?? [],
    }
  }
  // Selected row: only while its game page is open (Steam keeps the selection after going Home)
  // A click selects at once: the page address changes a moment later, till then the clicked game counts as open
  let clicked = { appid: 0, until: 0 }
  const selectNow = index => {
    const row = rows?.[index]
    clicked = { appid: row?.appOverview?.appid ?? 0, until: Date.now() + 1500 }
    steam?.SelectIndex(row?._nkSteamIndex ?? index)
  }
  const selectedIndex = () => {
    const appid = (Date.now() < clicked.until && clicked.appid)
      || /\/library\/app\/(\d+)/.exec(steam?.props?.location?.pathname ?? "")?.[1]
    if (!appid) return -1
    const numId = Number(appid)
    if (onlyUninstalled) {
      return rows ? rows.findIndex(r => !r.bIsCollection && r.appOverview?.appid === numId) : -1
    }
    const index = steam?.GetCurrentSelectedIndex?.() ?? -1
    return rows?.[index]?.appOverview?.appid === numId ? index : -1
  }
  const launchGame = ov => {
    const gameid = ov?.gameid ?? ov?.GetGameID?.() ?? ov?.appid
    if (!gameid) return
    const sc = shared?.SteamClient || window.SteamClient
    if (typeof sc?.URL?.ExecuteSteamURL === "function") {
      sc.URL.ExecuteSteamURL(`steam://rungameid/${gameid}`)
    } else if (typeof sc?.Apps?.RunGame === "function") {
      sc.Apps.RunGame(String(gameid), "", -1, 100)
    }
  }

  const signature = (s, hideOff) => [s.ov.display_name, s.installed, s.running, s.status, s.progress, s.friends.map(f => f.accountid).join("+"), s.ov.minutes_playtime_forever, hideOff ? 1 : 0].join("|")

  // Status icons: kind of a status -> icon of Steam Export (text of Steam in its tooltip)
  const STATUS_KIND = {
    6: "update", 18: "update", 19: "update", 20: "update", 16: "update",
    3: "download", 7: "download", 10: "download", 22: "download", 23: "download",
    2: "sync", 5: "sync", 8: "sync",
  }
  const T = key => NEVKO_TEXT.pick(NEVKO_TEXT.library[key])

  const badge = (kind, tip) => {
    const b = el("span", `nk-gl-badge ${kind}`)
    b.nkTip = tip
    return b
  }

  // Tooltip of a badge: a line, or friends with avatars and statuses (as the party tooltip of the friends list)
  let tip
  const showTip = target => {
    if (!tip) {
      tip = el("div")
      tip.id = "nk-gl-tip"
      document.body.append(tip)
    }
    const data = target.nkTip
    tip.classList.toggle("simple", typeof data === "string")
    if (typeof data === "string") tip.replaceChildren(el("div", "nk-gl-tip-title", data))
    else tip.replaceChildren(el("div", "nk-gl-tip-title", data.title), ...data.friends.map(f => {
      const line = el("div", "nk-gl-tip-row")
      const text = el("div")
      text.append(el("div", "nk-gl-tip-name", f.display_name), el("div", "nk-gl-tip-status", f.current_game_rich_presence || ""))
      line.append(Object.assign(el("img"), { src: f.persona.avatar_url_medium, draggable: false }), text)
      return line
    }))
    tip.style.left = "0px"
    tip.style.top = "0px"
    const box = target.getBoundingClientRect()
    const { offsetWidth: width, offsetHeight: height } = tip
    if (target.closest?.(".nk-gl-rail")) {
      const onRight = document.documentElement.classList.contains("nk-lib-swapped") || (box.left + box.width / 2 > innerWidth / 2)
      const left = onRight
        ? Math.round(Math.max(8, box.left - width - 8))
        : Math.round(Math.min(box.right + 8, innerWidth - width - 8))
      const top = Math.round(Math.max(8, Math.min(box.top + box.height / 2 - height / 2, innerHeight - height - 8)))
      tip.style.left = `${left}px`
      tip.style.top = `${top}px`
    } else {
      let top = box.bottom + 6
      if (top + height > innerHeight - 8) top = Math.max(8, box.top - height - 6)
      tip.style.left = `${Math.round(Math.max(8, Math.min(box.left + box.width / 2 - width / 2, innerWidth - width - 8)))}px`
      tip.style.top = `${Math.round(top)}px`
    }
    tip.setAttribute("data-shown", "")
  }
  const hideTip = () => tip?.removeAttribute("data-shown")

  // Option "Not Installed Games": Hide Label
  const hideOffLabel = () => NEVKO_OPTION("--nk-gl-off-label") === "hide"

  // Track decoded image URLs so cached icons ALWAYS render instantly without gray flash
  const decodedSrcs = new Set()
  let fastScrolling = false
  let lastScrollTop = 0
  let lastScrollAt = 0
  let settleTimer = 0
  let flushRaf = 0

  const iconUrlFor = (ov, curKind) => {
    const store = shared?.appStore
    return curKind === "icons"
      ? store?.GetCachedVerticalCapsuleURL?.(ov)?.[0] || store?.GetIconURLForApp?.(ov) || ""
      : store?.GetIconURLForApp?.(ov) || ""
  }

  const revealIcon = (img, src) => {
    if (!src) return
    if (decodedSrcs.has(src)) {
      img.decoding = "sync"
      img.src = src
      img.classList.add("is-ready", "is-cached")
      return
    }
    img.decoding = "async"
    img.dataset.nkSrc = src
    if (!fastScrolling) startIconLoad(img, src)
  }

  const startIconLoad = (img, src) => {
    if (!img || !src || img.getAttribute("src") === src) return
    delete img.dataset.nkSrc
    const done = () => {
      if (decodedSrcs.size > 3000) decodedSrcs.clear()
      decodedSrcs.add(src)
      img.classList.add("is-ready")
    }
    img.src = src
    if (img.complete && img.naturalWidth > 0) {
      done()
      return
    }
    if (typeof img.decode === "function") {
      img.decode().then(done).catch(() => img.classList.add("is-ready"))
    } else {
      img.addEventListener("load", done, { once: true })
      img.addEventListener("error", () => img.classList.add("is-ready"), { once: true })
    }
  }

  const flushIconQueue = () => {
    flushRaf = 0
    if (!scroller || fastScrolling) return
    const pending = [...scroller.querySelectorAll("img.nk-gl-icon[data-nk-src]")]
    if (!pending.length) return
    // Load visible icons first (top -> bottom)
    const batch = pending.slice(0, FLUSH_PER_FRAME)
    for (const img of batch) {
      const src = img.dataset.nkSrc
      if (src) startIconLoad(img, src)
    }
    if (pending.length > FLUSH_PER_FRAME) {
      flushRaf = requestAnimationFrame(flushIconQueue)
    }
  }

  const scheduleFlush = () => {
    if (!flushRaf) flushRaf = requestAnimationFrame(flushIconQueue)
  }

  const fillGame = (node, s, kind, hideOff = hideOffLabel()) => {
    const icon = el("img", "nk-gl-icon")
    icon.draggable = false
    revealIcon(icon, iconUrlFor(s.ov, kind))
    const parts = [icon]
    const statusKind = STATUS_KIND[s.ov.display_status]
    if (kind === "icons") {
      // Name in our tooltip; status and friends playing: the same round icons as in the other styles, in the corner
      node.nkTip = [s.ov.display_name, s.status].filter(Boolean).join(" · ")
      node.removeAttribute("title")
      const corner = el("div", "nk-gl-badges")
      if (statusKind) corner.append(badge(statusKind, [s.status, s.progress != null && `${Math.round(s.progress)}%`].filter(Boolean).join(" · ")))
      if (s.friends.length) corner.append(badge("friends", { title: T("friendsPlaying"), friends: s.friends }))
      if (corner.children.length) parts.push(corner)
      else if (s.running) parts.push(el("span", "nk-gl-dot"))
    } else {
      const text = el("div", "nk-gl-text")
      text.append(el("div", "nk-gl-name", s.ov.display_name))
      // Running / installing etc.: Steam's word.
      // Plaques: installed -> playtime; not installed -> "Not installed", or playtime when "Not installed" label is hidden.
      // Classic: no playtime; not installed -> "Not installed" unless hidden.
      const sub = !statusKind && s.status
        ? s.status
        : kind === "plaques"
          ? (!s.installed && !hideOff ? T("notInstalled") : hours(s.ov.minutes_playtime_forever))
          : (!s.installed && !hideOff ? T("notInstalled") : "")
      if (sub) text.append(el("div", "nk-gl-sub", sub))
      parts.push(text)
      if (statusKind) parts.push(badge(statusKind, [s.status, s.progress != null && `${Math.round(s.progress)}%`].filter(Boolean).join(" · ")))
      if (s.friends.length) parts.push(badge("friends", { title: T("friendsPlaying"), friends: s.friends }))
    }
    if (s.progress != null) {
      const bar = el("div", "nk-gl-progress")
      bar.style.setProperty("--p", `${s.progress}%`)
      parts.push(bar)
    }
    node.replaceChildren(...parts)
    node.classList.toggle("off", !s.installed)
    node.classList.toggle("running", s.running)
    node.classList.toggle("busy", !!s.status && !s.running && !statusKind)
  }

  const fillHeader = (node, row) => {
    const name = el("span", "nk-gl-header-name", row.rgStrNames?.[0] ?? "")
    name.dataset.collection = row.strCollectionId
    const count = el("span", "nk-gl-count", `· ${row.nFilteredSize ?? ""}`)
    node.replaceChildren(name, count)
    node.classList.toggle("collapsed", !!row.bIsCollapsed)
  }

  // The list
  let view, scroller, spacer, chevBtn, topWrap, drawer, steam, rawRows, rows, kind, lastKind = "", built = { items: [] }, drawn = new Map(), lastWidth = 0, play = new Map()
  let onlyUninstalled = false
  let lastFilterMode = false
  let suppressReadyResetUntil = 0
  const DRAWER_KEY = "nk-gl-quick-open"
  const NEVKO_LOGO_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" fill="none"><path d="M6.5 7.3C6.9 6 8.6 5.2 9.9 6.3L12.8 8.8C13.9 9.7 15.2 10.2 16.5 10.2H19.8C21.2 10.2 22.5 9.6 23.5 8.4L25.8 6.2C27 5.2 28.5 5.9 28.9 7.3C30.9 12.6 32 18.1 32 23.6C32 27.4 29.1 30.4 25.6 30.4H10.8C6.9 30.4 4 27.4 4 23.6C4 18.1 4.9 12.6 6.5 7.3Z" fill="currentColor"/></svg>'
  let drawerOpen = false
  try { drawerOpen = localStorage.getItem(DRAWER_KEY) === "1" } catch {}

  // Native quick filters in Steam's hidden .ViewFiltersBar
  const nativeFilterBtn = iconCls => document.querySelector(`${LEFT} .ViewFiltersBar .${iconCls}`)?.closest("[role='button']") || null
  const isNativeFilterOn = btn => !!btn && /RQcpt2-HN6o-|Active|Selected/i.test(btn.className)
  const applyUninstalledFilter = srcRows => {
    if (!onlyUninstalled || !Array.isArray(srcRows)) return srcRows
    const out = []
    let pendingHeader = null
    let pendingGames = []
    const flush = () => {
      if (!pendingHeader) {
        for (const g of pendingGames) out.push(g)
      } else if (pendingHeader.bIsCollapsed || pendingGames.length) {
        out.push({ ...pendingHeader, nFilteredSize: pendingHeader.bIsCollapsed ? pendingHeader.nFilteredSize : pendingGames.length })
        for (const g of pendingGames) out.push(g)
      }
      pendingHeader = null
      pendingGames = []
    }
    for (let i = 0; i < srcRows.length; i++) {
      const r = srcRows[i]
      if (r.bIsCollection) {
        flush()
        pendingHeader = { ...r, _nkSteamIndex: i }
      } else if (!r.appOverview?.installed) {
        pendingGames.push({ ...r, _nkSteamIndex: i })
      }
    }
    flush()
    return out
  }
  const syncDrawer = () => {
    if (!drawer) return
    const readyBtn = nativeFilterBtn("SVGIcon_ReadyToPlay")
    const linuxBtn = nativeFilterBtn("SVGIcon_LinuxLogo2")
    const instEl = drawer.querySelector(".nk-gl-fbtn.installed")
    const uninstEl = drawer.querySelector(".nk-gl-fbtn.uninstalled")
    const linuxEl = drawer.querySelector(".nk-gl-fbtn.linux")
    const nevkoEl = drawer.querySelector(".nk-gl-fbtn.nevko")
    const readyOn = isNativeFilterOn(readyBtn)
    if (readyOn && onlyUninstalled && Date.now() > suppressReadyResetUntil) onlyUninstalled = false
    const instActive = readyOn && Date.now() > suppressReadyResetUntil
    const linuxActive = isNativeFilterOn(linuxBtn)
    if (instEl) instEl.classList.toggle("active", instActive)
    if (uninstEl) uninstEl.classList.toggle("active", onlyUninstalled)
    if (linuxEl) {
      linuxEl.hidden = !linuxBtn
      linuxEl.classList.toggle("active", linuxActive)
    }
    if (nevkoEl) nevkoEl.hidden = !!linuxBtn
    drawer.classList.toggle("open", drawerOpen)
    if (chevBtn) {
      chevBtn.classList.toggle("open", drawerOpen)
      chevBtn.classList.toggle("has-filter", instActive || onlyUninstalled || linuxActive)
    }
  }
  const mountQuickFilters = left => {
    chevBtn?.remove()
    topWrap?.remove()
    chevBtn = el("button", "nk-gl-chev")
    chevBtn.type = "button"
    chevBtn.title = "Quick filters"
    chevBtn.setAttribute("aria-label", chevBtn.title)
    chevBtn.append(el("span", "nk-gl-chev-dot"))
    chevBtn.addEventListener("click", e => {
      e.preventDefault()
      e.stopPropagation()
      drawerOpen = !drawerOpen
      try { localStorage.setItem(DRAWER_KEY, drawerOpen ? "1" : "0") } catch {}
      syncDrawer()
    })

    topWrap = el("div", "nk-gl-top-wrap")
    drawer = el("div", "nk-gl-drawer")

    const instBtn = el("button", "nk-gl-fbtn installed")
    instBtn.type = "button"
    instBtn.title = T("installed") || "Installed"
    instBtn.append(el("span", "", T("glInstalled") || T("installed") || "Installed"))
    instBtn.addEventListener("click", () => {
      const readyBtn = nativeFilterBtn("SVGIcon_ReadyToPlay")
      if (onlyUninstalled) onlyUninstalled = false
      readyBtn?.click()
      refreshRowsNow(true)
      requestAnimationFrame(() => { refreshRowsNow(); syncDrawer() })
      setTimeout(syncDrawer, 80)
    })

    const uninstBtn = el("button", "nk-gl-fbtn uninstalled")
    uninstBtn.type = "button"
    uninstBtn.title = T("notInstalled") || "Not installed"
    uninstBtn.append(el("span", "", T("glNotInstalled") || T("notInstalled") || "Uninstalled"))
    uninstBtn.addEventListener("click", () => {
      const readyBtn = nativeFilterBtn("SVGIcon_ReadyToPlay")
      onlyUninstalled = !onlyUninstalled
      if (onlyUninstalled && isNativeFilterOn(readyBtn)) {
        suppressReadyResetUntil = Date.now() + 250
        readyBtn.click()
      }
      refreshRowsNow(true)
      requestAnimationFrame(() => { refreshRowsNow(); syncDrawer() })
      setTimeout(syncDrawer, 80)
    })

    const linuxBtn = el("button", "nk-gl-fbtn icon-only linux")
    linuxBtn.type = "button"
    linuxBtn.title = T("glLinux") || "Show only games that run on Linux"
    linuxBtn.setAttribute("aria-label", linuxBtn.title)
    linuxBtn.addEventListener("click", () => {
      const nativeLinux = nativeFilterBtn("SVGIcon_LinuxLogo2")
      nativeLinux?.click()
      refreshRowsNow(true)
      requestAnimationFrame(() => { refreshRowsNow(); syncDrawer() })
      setTimeout(syncDrawer, 80)
    })

    const nevkoBtn = el("button", "nk-gl-fbtn icon-only nevko")
    nevkoBtn.type = "button"
    nevkoBtn.innerHTML = NEVKO_LOGO_SVG
    nevkoBtn.nkTip = "мяу"
    nevkoBtn.setAttribute("aria-label", "мяу")
    nevkoBtn.addEventListener("mouseover", () => showTip(nevkoBtn))
    nevkoBtn.addEventListener("mouseout", hideTip)

    drawer.append(instBtn, uninstBtn, linuxBtn, nevkoBtn)
    topWrap.append(drawer, el("div", "nk-gl-top-divider"))
    left.append(chevBtn, topWrap)
    syncDrawer()
  }
  const freeNodes = { h: [], g: [], c: [] }
  const itemKey = item => item.header
    ? `h:${item.row.strCollectionId ?? item.index}`
    : item.games
      ? `c:${item.games[0].row.strCollectionId ?? ""}:${item.games.map(g => g.row.appOverview.appid).join("_")}`
      : `g:${item.row.strCollectionId ?? ""}:${item.row.appOverview.appid}`
  const takeNode = (type, cls) => {
    const recycled = freeNodes[type].pop()
    if (recycled) {
      recycled.className = cls
      return recycled
    }
    return el("div", cls)
  }
  const dropNode = (key, node) => {
    node.remove()
    delete node.dataset.sig
    delete node._nkCell
    delete node._nkTop
    delete node._nkH
    const type = key[0]
    if (freeNodes[type] && freeNodes[type].length < 80) {
      freeNodes[type].push(node)
    }
  }

  const build = () => {
    // Folded list: no width to lay out by (the grid of icons got negative cells and stayed so after unfolding).
    // lastWidth 0: the list is laid out again as soon as it has its width
    if (!scroller.clientWidth) { lastWidth = 0; return }
    const width = scroller.clientWidth - 16 // padding 8 + 8
    built = layout(rows, kind, width)
    lastWidth = scroller.clientWidth
    spacer.style.height = `${built.height}px`
    if (lastKind !== kind) {
      lastKind = kind
      for (const [key, node] of drawn) dropNode(key, node)
      drawn.clear()
    } else {
      const isPlaques = kind === "plaques"
      const posByKey = new Map()
      for (const item of built.items) posByKey.set(itemKey(item), item)
      for (const [key, node] of drawn) {
        const item = posByKey.get(key)
        if (!item) {
          dropNode(key, node)
          drawn.delete(key)
        } else if (node._nkTop !== item.top || node._nkH !== item.h) {
          node._nkTop = item.top
          node._nkH = item.h
          node.style.translate = `0 ${item.top}px`
          node.style.height = `${isPlaques && !item.header ? item.h - 4 : item.h}px`
        }
      }
    }
    draw()
  }

  // Binary search: first item whose bottom is >= from (O(log N) instead of scanning all rows every frame)
  const firstVisibleIndex = (items, from) => {
    let lo = 0, hi = items.length
    while (lo < hi) {
      const mid = (lo + hi) >>> 1
      if (items[mid].top + items[mid].h < from) lo = mid + 1
      else hi = mid
    }
    return lo
  }

  const draw = (hideOff = hideOffLabel()) => {
    if (!scroller) return
    const items = built.items
    const scrollTop = scroller.scrollTop
    const viewH = scroller.clientHeight
    const from = scrollTop - MOUNT_OVERSCAN
    const to = scrollTop + viewH + MOUNT_OVERSCAN
    const keepFrom = scrollTop - KEEP_OVERSCAN
    const keepTo = scrollTop + viewH + KEEP_OVERSCAN
    const selected = selectedIndex()
    const frag = document.createDocumentFragment()
    const isPlaques = kind === "plaques"
    for (let i = firstVisibleIndex(items, from); i < items.length; i++) {
      const item = items[i]
      if (item.top > to) break
      const key = itemKey(item)
      let node = drawn.get(key)
      if (!node) {
        const type = item.header ? "h" : item.games ? "c" : "g"
        node = takeNode(type, item.header ? "nk-gl-header" : item.games ? "nk-gl-iconrow" : "nk-gl-game")
        node.style.translate = `0 ${item.top}px`
        node.style.height = `${isPlaques && !item.header ? item.h - 4 : item.h}px`
        node._nkTop = item.top
        node._nkH = item.h
        frag.append(node)
        drawn.set(key, node)
      } else {
        if (node._nkTop !== item.top) {
          node.style.translate = `0 ${item.top}px`
          node._nkTop = item.top
        }
        if (node._nkH !== item.h) {
          node.style.height = `${isPlaques && !item.header ? item.h - 4 : item.h}px`
          node._nkH = item.h
        }
      }
      if (item.header) {
        const sig = `${item.row.rgStrNames?.[0]}|${item.row.nFilteredSize}|${item.row.bIsCollapsed}`
        if (node.dataset.sig !== sig) { node.dataset.sig = sig; fillHeader(node, item.row) }
        node.dataset.index = item.index
      } else if (item.games) {
        if (node._nkCell !== built.cell) {
          node._nkCell = built.cell
          node.style.setProperty("--cell", `${built.cell}px`)
          node.style.setProperty("--ratio", built.ratio)
          node.style.setProperty("--cols", built.cols)
        }
        const sig = item.games.map(g => signature(gameState(g.row, play), hideOff)).join("/")
        if (node.dataset.sig === sig && node.children.length === item.games.length) {
          for (let j = 0; j < item.games.length; j++) {
            const cell = node.children[j]
            const idx = item.games[j].index
            cell.dataset.index = idx
            cell.classList.toggle("selected", idx === selected)
          }
          continue
        }
        node.dataset.sig = sig
        node.replaceChildren(...item.games.map(g => {
          const cell = el("div", "nk-gl-game")
          cell.dataset.index = g.index
          cell.classList.toggle("selected", g.index === selected)
          fillGame(cell, gameState(g.row, play), kind, hideOff)
          return cell
        }))
      } else {
        const s = gameState(item.row, play)
        const sig = signature(s, hideOff)
        node.dataset.index = item.index
        node.classList.toggle("selected", item.index === selected)
        if (node.dataset.sig === sig) continue
        node.dataset.sig = sig
        fillGame(node, s, kind, hideOff)
      }
    }
    if (frag.childNodes.length) spacer.append(frag)
    // Hysteresis unmount: keep already-mounted rows up to KEEP_OVERSCAN so back-and-forth scrolling never flickers
    for (const [key, node] of drawn) {
      if (node._nkTop + node._nkH < keepFrom || node._nkTop > keepTo) {
        dropNode(key, node)
        drawn.delete(key)
      }
    }
    if (!fastScrolling) scheduleFlush()
  }

  const rowAt = target => {
    const node = target.closest?.("[data-index]")
    return node && { node, index: Number(node.dataset.index), row: rows?.[Number(node.dataset.index)] }
  }

  // Steam just started, no rows yet: skeleton rows of the current style (Skeleton.css) where the games will be.
  // After a while an empty list (a search with no games) is just empty
  const STARTED = Date.now()
  const SKELETON_FOR = 8000 // ms
  const skeletonRows = () => {
    const box = el("div", "nk-gl-skeleton")
    for (let i = 0; i < 18; i++) {
      const row = el("div", "nk-gl-skeleton-row")
      row.append(el("div", "nk-gl-skeleton-icon nk-skeleton"), el("div", "nk-gl-skeleton-line nk-skeleton"))
      box.append(row)
    }
    return box
  }

  const mountEmpty = () => {
    const box = el("div", "nk-gl-empty")
    const pill = el("div", "nk-gl-empty-pill")
    pill.append(el("div", "nk-gl-empty-icon"))
    const title = el("div", "nk-gl-empty-title", NEVKO_TEXT.pick(NEVKO_TEXT.gifTexts)?.[8] || "Nothing found")
    const sub = el("div", "nk-gl-empty-sub")
    const actions = el("div", "nk-gl-empty-actions")
    const storeBtn = el("button", "nk-gl-empty-btn primary")
    storeBtn.type = "button"
    storeBtn.append(el("span", "nk-gl-empty-store-ico"), el("span", "nk-gl-empty-store-lbl"))
    storeBtn.addEventListener("click", () => {
      document.querySelector(`${LEFT} ${EMPTY_SEARCH} .mRuNeL7s8go-`)?.click()
    })
    const clearBtn = el("button", "nk-gl-empty-btn")
    clearBtn.type = "button"
    clearBtn.textContent = NEVKO_TEXT.pick(NEVKO_TEXT.library.clearSearch) || localize("#Library_ClearSearch") || localize("#Button_Clear") || "Clear"
    clearBtn.addEventListener("click", () => {
      document.querySelector(`${LEFT} ._12vo5L1hsNGdao6_ssuirS .DialogInput_ClearAction`)?.click()
    })
    actions.append(storeBtn, clearBtn)
    box.append(pill, title, sub, actions)
    return box
  }
  const syncEmpty = () => {
    const box = view?.querySelector(".nk-gl-empty")
    if (!box) return
    const native = document.querySelector(`${LEFT} ${EMPTY_SEARCH}`)
    const subText = native?.children[0]?.textContent?.trim() || "Can't find what you're looking for?"
    const btnText = native?.children[1]?.textContent?.trim() || "Search the Steam store"
    const subEl = box.querySelector(".nk-gl-empty-sub")
    const storeLbl = box.querySelector(".nk-gl-empty-store-lbl")
    const clearBtn = box.querySelector(".nk-gl-empty-btn:not(.primary)")
    if (subEl && subEl.textContent !== subText) subEl.textContent = subText
    if (storeLbl && storeLbl.textContent !== btnText) storeLbl.textContent = btnText
    if (clearBtn) clearBtn.hidden = !document.querySelector(`${LEFT} ._12vo5L1hsNGdao6_ssuirS .DialogInput_ClearAction`)
  }

  const mountList = left => {
    view = el("div", "nk-gl")
    scroller = el("div", "nk-gl-scroll")
    spacer = el("div", "nk-gl-spacer")
    scroller.append(spacer, skeletonRows(), mountEmpty())
    view.append(scroller)
    view.dataset.style = style()
    left.append(view)
    mountQuickFilters(left)

    let frame = 0
    scroller.addEventListener("scroll", () => {
      const now = performance.now()
      const st = scroller.scrollTop
      const dt = now - lastScrollAt
      if (dt > 0 && dt < 120) {
        const speed = Math.abs(st - lastScrollTop) / dt
        if (speed > FAST_SPEED) {
          fastScrolling = true
        } else if (fastScrolling && speed < FAST_SPEED * 0.6) {
          fastScrolling = false
          scheduleFlush()
        }
      }
      lastScrollTop = st
      lastScrollAt = now
      clearTimeout(settleTimer)
      settleTimer = setTimeout(() => {
        fastScrolling = false
        scheduleFlush()
      }, SETTLE_MS)
      if (!frame) frame = requestAnimationFrame(() => { frame = 0; draw() })
    }, { passive: true })

    view.addEventListener("click", event => {
      const hit = rowAt(event.target)
      if (!hit?.row) return
      if (hit.row.bIsCollection && !event.target.closest(".nk-gl-header-name")) {
        const prev = rawRows
        shared?.uiStore?.toggleCollapsed(hit.row.strCollectionId)
        refreshRowsNow()
        if (rawRows === prev) requestAnimationFrame(refreshRowsNow)
        return
      }
      if (hit.row.bIsCollection) steam?.SelectIndex(hit.row._nkSteamIndex ?? hit.index) // collection page
      else selectNow(hit.index) // game page
      draw()
    })
    // Tooltips: round icons; in the Icons style also the cover itself (the name)
    const TIPPED = '.nk-gl-badge, .nk-gl[data-style="icons"] .nk-gl-game'
    view.addEventListener("mouseover", event => {
      const b = event.target.closest?.(TIPPED)
      if (b?.nkTip) showTip(b)
    })
    view.addEventListener("mouseout", event => {
      const from = event.target.closest?.(TIPPED)
      const to = event.relatedTarget?.closest?.(TIPPED)
      if (from && from !== to) to?.nkTip ? showTip(to) : hideTip()
    })
    scroller.addEventListener("scroll", hideTip, { passive: true })
    view.addEventListener("dblclick", event => {
      const hit = rowAt(event.target)
      if (hit?.row && !hit.row.bIsCollection) launchGame(hit.row.appOverview)
    })
    view.addEventListener("contextmenu", event => {
      const hit = rowAt(event.target)
      if (hit?.row && !hit.row.bIsCollection) showMenu(event, hit.row)
    })
  }

  // Search: always "Search" in the language of Steam (Steam writes "Search by Name" only while it is hovered)
  const SEARCH = `${LEFT} ._12vo5L1hsNGdao6_ssuirS input`
  let searchInput
  const fixSearch = () => {
    const input = document.querySelector(SEARCH)
    if (!input || input === searchInput) return
    searchInput = input
    const text = NEVKO_TEXT.pick(NEVKO_TEXT.library.search)
    const set = () => { if (input.placeholder !== text) input.placeholder = text }
    set()
    new MutationObserver(set).observe(input, { attributes: true, attributeFilter: ["placeholder"] })
  }

  // Folded list (Library Layout.js: html.nk-lib-left-off): a rail of 48px - Home, collections, filters, search,
  // then the list itself as icons (collections: short lines). Steam's own buttons do the work
  const CARD = ".uht8-6ZJUF0-"
  const unfold = () => document.querySelector(`${CARD} > .nk-lib-rail`)?.click()
  const press = selector => document.querySelector(`${LEFT} ${selector}`)?.click()
  const setRailActive = id => {
    rail?.querySelector(".nk-gl-rail-button.home")?.classList.toggle("selected", id === "home")
    rail?.querySelector(".nk-gl-rail-button.collections")?.classList.toggle("selected", id === "collections")
    if (id) for (const g of rail?.querySelectorAll(".nk-gl-rail-game.selected") ?? []) g.classList.remove("selected")
  }
  let railClicked = { id: "", until: 0 }
  const RAIL_BUTTONS = [
    ["home", () => { railClicked = { id: "home", until: Date.now() + 1000 }; setRailActive("home"); press(".HomeBox .Bar, ._3AhYljPF4e4E8LaBt-FoY0 .Bar") }],
    ["collections", () => { railClicked = { id: "collections", until: Date.now() + 1000 }; setRailActive("collections"); press(".CollectionsButton .CollectionButton, ._2CEKFex6JMsAse2lqMMjUp .CollectionButton") }],
    ["filters", () => { unfold(); setTimeout(() => press(".vCCmYvn9yQ_V8CpKupllU .AdvancedSearchButton"), 50) }],
    ["search", () => { unfold(); setTimeout(() => document.querySelector(`${LEFT} ._12vo5L1hsNGdao6_ssuirS input`)?.focus(), 50) }],
  ]
  let rail, railGames, railKey = ""
  const mountRail = card => {
    rail = el("div", "nk-gl-rail")
    for (const [id, act] of RAIL_BUTTONS) {
      const b = el("button", `nk-gl-rail-button ${id}`)
      b.nkTip = T(id)
      b.addEventListener("click", act)
      rail.append(b)
    }
    rail.append(el("div", "nk-gl-rail-line"))
    railGames = el("div", "nk-gl-rail-games")
    railGames.addEventListener("scroll", hideTip, { passive: true })
    const expand = el("button", "nk-gl-rail-button expand")
    expand.nkTip = T("showGameList")
    expand.addEventListener("click", () => { hideTip(); unfold() })
    rail.append(railGames, el("div", "nk-gl-rail-line"), expand)
    rail.addEventListener("mouseover", event => { const t = event.target.closest?.("[data-tip], .nk-gl-rail-button, .nk-gl-rail-game"); if (t?.nkTip) showTip(t) })
    rail.addEventListener("mouseout", event => { if (!event.relatedTarget?.closest?.(".nk-gl-rail")) hideTip() })
    rail.addEventListener("click", event => { hideTip(); event.stopPropagation() }) // not the unfold of the whole card
    card.append(rail)
    railKey = ""
  }
  const drawRail = () => {
    if (!root.classList.contains("nk-lib-left-off")) return
    const path = steam?.props?.location?.pathname ?? ""
    const forced = Date.now() < railClicked.until ? railClicked.id : ""
    const homeActive = forced ? forced === "home" : (path === "/library/home" || !!document.querySelector('.HomeBox .Bar[aria-current="page"]'))
    const colActive = forced ? forced === "collections" : (/^\/library\/collections/.test(path) || !!document.querySelector('.CollectionsButton .CollectionButton[aria-current="page"]'))
    rail?.querySelector(".nk-gl-rail-button.home")?.classList.toggle("selected", homeActive)
    rail?.querySelector(".nk-gl-rail-button.collections")?.classList.toggle("selected", colActive)
    // The same rows as the list: collections (a short line, its name in the tooltip, click folds it) and their games
    const selected = forced ? -1 : selectedIndex()
    const key = `${homeActive ? 1 : 0}:${colActive ? 1 : 0}:${selected}#` + (rows ?? []).map(r => r.bIsCollection
      ? `c${r.strCollectionId}${r.bIsCollapsed ? "-" : ""}`
      : `${r.appOverview.appid}:${r.appOverview.display_status}:${play.get(r.appOverview.appid)?.length || 0}`).join()
    if (key === railKey) return
    railKey = key
    railGames.replaceChildren(...(rows ?? []).map((r, index) => {
      if (r.bIsCollection) {
        const c = el("div", "nk-gl-rail-collection" + (r.bIsCollapsed ? " collapsed" : ""))
        c.nkTip = `${r.rgStrNames?.[0] ?? ""} · ${r.nFilteredSize ?? ""}`
        c.addEventListener("click", () => {
          const prev = rawRows
          shared?.uiStore?.toggleCollapsed(r.strCollectionId)
          refreshRowsNow()
          if (rawRows === prev) requestAnimationFrame(refreshRowsNow)
        })
        return c
      }
      const ov = r.appOverview
      const g = el("div", "nk-gl-rail-game" + (index === selected ? " selected" : "") + (ov.installed ? "" : " off"))
      g.append(Object.assign(el("img"), { src: shared?.appStore?.GetIconURLForApp?.(ov) || "", draggable: false, loading: "lazy" }))
      if (RUNNING.has(ov.display_status) || play.get(ov.appid)?.length) g.append(el("span", "nk-gl-dot"))
      g.nkTip = ov.display_name
      g.addEventListener("click", () => { railClicked.until = 0; selectNow(index); railKey = ""; drawRail() })
      g.addEventListener("dblclick", () => launchGame(ov))
      g.addEventListener("contextmenu", event => showMenu(event, r))
      return g
    }))
  }

  // Immediate row rebuild after category toggle (visibleRows updates synchronously in Steam)
  const refreshRowsNow = (force = false) => {
    const nextSteam = steam || steamList()
    if (!nextSteam || !view || !scroller) return
    steam = nextSteam
    const nowRaw = steam.visibleRows
    if (!Array.isArray(nowRaw)) return
    if (!force && nowRaw === rawRows && lastFilterMode === onlyUninstalled) return
    rawRows = nowRaw
    lastFilterMode = onlyUninstalled
    rows = applyUninstalledFilter(nowRaw)
    kind = style()
    lastHideOff = hideOffLabel()
    view.dataset.style = kind
    play = playing()
    const empty = rows.length === 0
    view.classList.toggle("nk-gl-is-empty", empty)
    if (empty) {
      built = { items: [], height: 0 }
      spacer.style.height = "0px"
      for (const [key, node] of drawn) dropNode(key, node)
      drawn.clear()
      syncEmpty()
    } else {
      build()
    }
    drawRail()
    syncDrawer()
  }

  // Keep up with Steam: rows (search, filters, folding), width, style; states every second
  let tick = 0, lastHideOff = false
  const sync = () => {
    if (document.hidden) return
    const wanted = style()
    const hideOff = hideOffLabel()
    root.classList.add("nk-gl-on")
    fixSearch()
    const card = document.querySelector(CARD)
    if (card && (!rail || !card.contains(rail))) mountRail(card)
    const left = document.querySelector(LEFT)
    if (!left) return
    if (!view || !left.contains(view)) {
      drawn = new Map()
      mountList(left)
      rawRows = null
      rows = null
    } else if (!chevBtn || !left.contains(chevBtn) || !topWrap || !left.contains(topWrap)) {
      mountQuickFilters(left)
    }
    steam = steamList()
    syncDrawer()
    const nowRaw = steam?.visibleRows
    const loading = !nowRaw?.length && Date.now() - STARTED < SKELETON_FOR
    view.classList.toggle("nk-gl-loading", loading)
    if (!nowRaw) {
      const empty = !loading && Array.isArray(nowRaw) && nowRaw.length === 0
      view.classList.toggle("nk-gl-is-empty", empty)
      return
    }
    const needFilterUpdate = nowRaw !== rawRows || lastFilterMode !== onlyUninstalled
    const nextRows = needFilterUpdate ? applyUninstalledFilter(nowRaw) : rows
    const empty = !loading && Array.isArray(nextRows) && nextRows.length === 0
    view.classList.toggle("nk-gl-is-empty", empty)
    if (empty) {
      if (needFilterUpdate || drawn.size) {
        rawRows = nowRaw
        lastFilterMode = onlyUninstalled
        rows = nextRows
        built = { items: [], height: 0 }
        spacer.style.height = "0px"
        for (const [key, node] of drawn) dropNode(key, node)
        drawn.clear()
        drawRail()
      }
      syncEmpty()
      return
    }
    if (needFilterUpdate || wanted !== kind || scroller.clientWidth !== lastWidth) {
      rawRows = nowRaw
      lastFilterMode = onlyUninstalled
      rows = nextRows
      kind = wanted
      lastHideOff = hideOff
      view.dataset.style = kind
      play = playing()
      build()
      drawRail()
    } else if (hideOff !== lastHideOff || ++tick % 2 === 0) {
      lastHideOff = hideOff
      play = playing()
      draw(hideOff)
      drawRail()
    } else {
      drawRail()
    }
  }
  setInterval(sync, 500)
  sync()
})
