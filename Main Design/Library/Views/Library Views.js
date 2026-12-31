// Library: view switcher for game shelves (normal / list / tiles), each shelf remembers its own view

;(start => window.NEVKO_TEXT ? start() : addEventListener("nevko-text", start, { once: true }))(() => { // texts: Patches/Translations/Translations.js
  "use strict"

  const SHOWCASE = ".UFY-KpUxpp8-"
  const HEADER = ".MhmN-N-2kUI-"
  const GRID = ".ShowcaseGrid"
  const CELL = ".E6FHi-jyiIw-"
  const CDN = "https://shared.steamstatic.com/store_item_assets/steam/apps"
  const T = key => NEVKO_TEXT.pick(NEVKO_TEXT.library[key])
  const VIEWS = [["normal", T("viewNormal")], ["list", T("viewList")], ["tiles", T("viewTiles")]]

  // View per shelf (collection), remembered: { favorite: "tiles", ... }
  const views = (() => {
    try { return JSON.parse(localStorage.getItem("nk-lib-views")) || {} } catch { return {} }
  })()
  const shelfName = grid => gridProps(grid)?.name || "default"
  const legacy = (() => { try { return localStorage.getItem("nk-lib-view") } catch {} })() // one view for all, before
  const viewOf = name => views[name] || legacy || "normal"
  const setView = (name, view) => {
    views[name] = view
    try { localStorage.setItem("nk-lib-views", JSON.stringify(views)) } catch {}
    relayout(name)
    queue()
  }

  // Tiles: Steam lays its grid out by a portrait cell (154x231) - the square covers left a big gap under every row.
  // The grid component of Steam (a class) reads its size from this.props: for a shelf in tiles its props are read
  // with a square cell - as tall as a column really is wide (the columns are stretched by Library Views.css) - and
  // a row gap equal to the column gap. Steam itself then places and scrolls the square rows
  const gridComponent = grid => {
    const key = Object.keys(grid).find(k => k.startsWith("__reactFiber"))
    let f = grid[key]
    while (f && !f.memoizedProps?.childElements) f = f.return
    return f?.stateNode?.forceUpdate ? f.stateNode : null
  }
  function squareProps(raw, gridWidth) {
    const width = gridWidth - (raw.paddingLeft || 0) - (raw.paddingRight || 0)
    const gap = raw.gridColumnGap ?? 16
    const cols = Math.max(1, Math.floor((width + gap) / (raw.childWidth + gap)))
    const column = width > 0 ? Math.floor((width - gap * (cols - 1)) / cols) : raw.childWidth
    return { ...raw, childHeight: column, gridRowGap: gap }
  }
  // Shelf folded by Steam's fold button: the props of its header
  const FOLDED_ROWS = 5
  const folded = header => {
    if (!header) return false
    const key = Object.keys(header).find(k => k.startsWith("__reactFiber"))
    for (let f = header[key], i = 0; f && i < 8; f = f.return, i++) {
      if (typeof f.memoizedProps?.collapsed === "boolean") return f.memoizedProps.collapsed
    }
    return false
  }

  // Filter chips of the home (Library Home.js): the games of a shelf are read without those that do not pass
  let filterVersion = 0
  const appOf = element => Number(/(\d+)$/.exec(element?.key ?? "")?.[1])
  // The shelf draws the content of its first N games, N reported by the grid: the count of the filtered list is turned
  // back into a count of the full one (up to the last game shown), or the games past the first N stay empty cells
  const filteredProps = raw => {
    const pass = window.NEVKO_HOME_FILTER?.()
    if (!pass) return raw
    const kept = []
    raw.childElements.forEach((element, index) => { if (pass(appOf(element))) kept.push(index) })
    const report = raw.onItemsDisplayedCountChanged
    return {
      ...raw,
      childElements: kept.map(index => raw.childElements[index]),
      onItemsDisplayedCountChanged: report && (count => report(count > 0 ? kept[Math.min(count, kept.length) - 1] + 1 : 0)),
    }
  }
  // The props are read many times a frame while scrolling: the grid's width comes from a ResizeObserver, not from
  // clientWidth (each read of it laid the page out again)
  const squareGrid = grid => {
    const inst = gridComponent(grid)
    if (!inst || Object.getOwnPropertyDescriptor(inst, "props")?.get) return
    let raw = inst.props, last, lastWidth, lastVersion, lastView, lastOut
    let width = grid.clientWidth
    new ResizeObserver(() => {
      const now = grid.clientWidth // laid out already in a ResizeObserver: no extra layout
      if (now === width) return
      width = now
      inst.forceUpdate()
    }).observe(grid)
    Object.defineProperty(inst, "props", {
      configurable: true,
      get() {
        if (!raw) return raw
        const view = viewOf(raw.name || "default")
        if (raw !== last || width !== lastWidth || filterVersion !== lastVersion || view !== lastView) {
          last = raw
          lastWidth = width
          lastVersion = filterVersion
          lastView = view
          lastOut = filteredProps(raw)
          if (view === "tiles") lastOut = squareProps(lastOut, width)
        }
        return lastOut
      },
      set(value) { raw = value },
    })
    inst.forceUpdate()
  }
  // A view chosen: the grid of that shelf is drawn again now, with its new cell
  const relayout = name => {
    for (const grid of document.querySelectorAll(GRID)) {
      const inst = gridComponent(grid)
      if (inst && (name == null || (inst.props?.name || "default") === name)) inst.forceUpdate()
    }
  }
  addEventListener("nk-home-filter", () => {
    filterVersion++
    relayout()
    queue()
  })

  // View menu: one button (vertical dots), the views in a menu built from Steam's context menu classes (as the chat's
  // "more" menu: Chat.js), the current one in the accent color
  const MENU_ID = "nk-lib-view-menu"
  const MENU_GAP = 8
  const MENU_EDGE = 8
  const closeMenu = () => {
    document.getElementById(MENU_ID)?.remove()
    document.querySelector(".nk-lib-views.nk-open")?.classList.remove("nk-open")
  }
  const openMenu = (button, showcase) => {
    const grid = showcase.querySelector(GRID)
    if (!grid) return
    const current = viewOf(shelfName(grid))
    const menu = document.createElement("div")
    menu.id = MENU_ID
    menu.className = "PP7LM0Ow1K5qkR8WElLpt visible ready"
    const list = document.createElement("div")
    list.className = "_2EstNjFIIZm_WUSKm5Wt7n contextMenuContents"
    for (const [id, name] of VIEWS) {
      const row = document.createElement("div")
      row.className = "_1n7Wloe5jZ6fSuvV18NNWI contextMenuItem" + (id === current ? " nk-current" : "")
      row.setAttribute("role", "menuitem")
      row.textContent = name
      row.addEventListener("click", () => {
        closeMenu()
        setView(shelfName(grid), id)
      })
      list.append(row)
    }
    menu.append(list)
    document.body.append(menu)
    button.classList.add("nk-open")
    // Under the button, right edges in line; kept inside the window
    const at = button.getBoundingClientRect()
    menu.style.left = `${Math.max(MENU_EDGE, Math.min(at.right - menu.offsetWidth, innerWidth - MENU_EDGE - menu.offsetWidth))}px`
    menu.style.top = `${Math.min(at.bottom + MENU_GAP, innerHeight - MENU_EDGE - menu.offsetHeight)}px`
  }
  addEventListener("mousedown", event => {
    if (!event.target.closest?.(`#${MENU_ID}, .nk-lib-views`)) closeMenu()
  }, true)
  addEventListener("wheel", closeMenu, { passive: true })

  const switcher = showcase => {
    const b = document.createElement("button")
    b.className = "nk-lib-views"
    b.title = T("view")
    b.addEventListener("click", event => {
      event.stopPropagation()
      const open = b.classList.contains("nk-open")
      closeMenu()
      if (!open) openMenu(b, showcase)
    })
    return b
  }

  // Steam's grid is virtualized; the full list of the shelf is in the props of its React component
  const shelfApps = grid => {
    const key = Object.keys(grid).find(k => k.startsWith("__reactFiber"))
    let f = grid[key]
    while (f && !f.memoizedProps?.childElements) f = f.return
    const apps = (f?.memoizedProps.childElements ?? []).map(el => Number(/(\d+)$/.exec(el?.key ?? "")?.[1])).filter(Boolean)
    const pass = window.NEVKO_HOME_FILTER?.() // filter chips of the home
    return pass ? apps.filter(pass) : apps
  }

  const store = () => window.opener?.appStore
  // Play time in the language of Steam: cached Intl.NumberFormat ("6,4 ч", "6.4 hr", "6,4 Std.")
  let hourFmt, minFmt, fmtLang = ""
  const hoursCache = new Map()
  const ensureFormats = () => {
    const lang = NEVKO_TEXT.language()
    if (lang === fmtLang) return
    fmtLang = lang
    hoursCache.clear()
    try {
      hourFmt = new Intl.NumberFormat(lang, { style: "unit", unit: "hour", unitDisplay: "short", maximumFractionDigits: 1 })
      minFmt = new Intl.NumberFormat(lang, { style: "unit", unit: "minute", unitDisplay: "short", maximumFractionDigits: 0 })
    } catch {
      hourFmt = minFmt = null
    }
  }
  const hours = min => {
    if (!min) return ""
    ensureFormats()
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

  // Friends in game, by app
  const playing = () => {
    const fs = window.opener?.g_FriendsUIApp?.FriendStore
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

  const item = (appid, friends) => {
    const ov = store()?.GetAppOverviewByAppID(appid)
    if (!ov) return null
    const row = document.createElement("div")
    row.className = "nk-lib-item"
    const img = document.createElement("img")
    img.className = "nk-lib-cover"
    img.loading = "lazy"
    img.decoding = "async"
    img.src = store().GetVerticalCapsuleURLForApp?.(ov) || store().GetIconURLForApp?.(ov) || ""
    const info = document.createElement("div")
    info.className = "nk-lib-info"
    const name = document.createElement("div")
    name.className = "nk-lib-name"
    name.textContent = ov.display_name
    const meta = document.createElement("div")
    meta.className = "nk-lib-meta"
    meta.textContent = [hours(ov.minutes_playtime_forever), ov.installed ? T("installed") : ""].filter(Boolean).join(" · ")
    info.append(name, meta)
    row.append(img, info)
    if (friends?.length) {
      const bar = document.createElement("div")
      bar.className = "nk-lib-playing"
      bar.title = friends.map(f => f.display_name).join(", ")
      for (const f of friends.slice(0, 3)) bar.append(Object.assign(document.createElement("img"), { src: f.persona.avatar_url_medium }))
      if (friends.length > 3) bar.append(Object.assign(document.createElement("span"), { textContent: `+${friends.length - 3}` }))
      row.append(bar)
    }
    row.title = ov.display_name
    row.addEventListener("click", () => window.opener?.SteamUIStore?.Navigate(`/library/app/${appid}`))
    row.addEventListener("contextmenu", event => window.NEVKO_GAME_MENU?.(event, ov, row.closest("[data-nk-shelf]")?.dataset.nkShelf)) // Steam's game menu (Game List.js)
    return row
  }

  // Tiles: Steam's own grid (menu, drag, play button stay), cells made square, name under the cover
  const gridProps = grid => {
    const key = Object.keys(grid).find(k => k.startsWith("__reactFiber"))
    let f = grid[key]
    while (f && !f.memoizedProps?.childElements) f = f.return
    return f?.memoizedProps
  }
  const cellApp = cell => {
    const key = Object.keys(cell).find(k => k.startsWith("__reactFiber"))
    for (let f = cell[key]; f; f = f.return) {
      const id = /^app_list_(\d+)$/.exec(f.key ?? "")?.[1]
      if (id) return Number(id)
    }
  }
  const tiles = grid => {
    const props = gridProps(grid)
    if (props) {
      // One row (few games): Steam makes as many columns as games and centers them; normal width here, from the left
      const oneRow = (props.childElements?.length ?? 0) <= props.iItemsPerRow
      grid.style.setProperty("--nk-cols", oneRow ? "auto-fill" : props.iItemsPerRow)
      grid.style.setProperty("--nk-cw", oneRow ? props.childWidth + "px" : "0px")
      grid.style.setProperty("--nk-row", props.childHeight + "px")
    }
    for (const cell of grid.querySelectorAll(CELL)) {
      // Steam may redraw a cell: check what is there, not a mark
      const box = cell.querySelector(".LibraryItemBox img")?.parentElement
      const needArt = box && !box.querySelector(":scope > .nk-tile-art") && !cell.dataset.nkNoArt
      if (cell.querySelector(":scope > .nk-tile-name") && !needArt) continue
      const appid = cellApp(cell)
      const ov = store()?.GetAppOverviewByAppID(appid)
      if (!ov) continue
      if (!cell.querySelector(":scope > .nk-tile-name")) {
        const name = document.createElement("div")
        name.className = "nk-tile-name"
        name.textContent = ov.display_name
        cell.append(name)
      }
      if (!needArt) continue

      // Square art: the vertical cover in full size (600x900 2x), its top part; a custom cover of the user or no such
      // image -> Steam's own cover stays (cut the same way by CSS)
      if (store()?.GetCustomVerticalCapsuleURLs?.(ov)?.length) { cell.dataset.nkNoArt = "1"; continue }
      const art = document.createElement("div")
      art.className = "nk-tile-art"
      const cover = document.createElement("img")
      cover.className = "nk-tile-hero"
      cover.loading = "lazy"
      cover.decoding = "async"
      cover.onerror = () => { cell.dataset.nkNoArt = "1"; art.remove() }
      cover.src = `${CDN}/${appid}/library_600x900_2x.jpg`
      art.append(cover)
      box.querySelector("img").after(art)
    }
  }

  const update = () => {
    for (const showcase of document.querySelectorAll(SHOWCASE)) {
      const grid = showcase.querySelector(GRID)
      if (!grid) continue
      squareGrid(grid)
      const header = showcase.querySelector(HEADER)
      if (header && !header.querySelector(".nk-lib-views")) header.append(switcher(showcase))

      const view = viewOf(shelfName(grid))
      if (showcase.dataset.nkView !== view) showcase.dataset.nkView = view

      const wrap = grid.parentElement
      // Steam's re-render can move our list away from the grid: one list, right after the grid
      const lists = [...wrap.parentElement.querySelectorAll(":scope > .nk-lib-grid")]
      let own = lists.shift() ?? null
      lists.forEach(extra => extra.remove())
      if (own && wrap.nextElementSibling !== own) wrap.after(own)
      if (view === "tiles") showcase.querySelectorAll(GRID).forEach(tiles)
      if (view !== "list") continue
      if (!own) {
        own = document.createElement("div")
        own.className = "nk-lib-grid"
        own.dataset.nkShelf = shelfName(grid)
        wrap.after(own)
      }
      // Folded by Steam's fold button (Steam remembers it): one row, as Steam's own grid shows it
      const all = shelfApps(grid)
      const apps = folded(header) ? all.slice(0, FOLDED_ROWS) : all
      const play = playing()
      const key = apps.map(a => a + ":" + (play.get(a) ?? []).map(f => f.accountid).join("+")).join()
      if (own.dataset.key === key) continue
      own.dataset.key = key
      own.replaceChildren(...apps.map(a => item(a, play.get(a))).filter(Boolean))
    }
  }

  let queued = false
  function queue() {
    if (queued) return
    queued = true
    requestAnimationFrame(() => { queued = false; update() })
  }

  new MutationObserver(queue).observe(document.body, { childList: true, subtree: true })
  setInterval(queue, 10000) // friends in game change without the page changing
  queue()
})
