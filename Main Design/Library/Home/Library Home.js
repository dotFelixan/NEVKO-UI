// Library home, top: stats of the library and filter chips for the shelves (the shelves filter: Library Views.js)

;(start => window.NEVKO_TEXT ? start() : addEventListener("nevko-text", start, { once: true }))(() => { // texts: Patches/Translations/Translations.js
  "use strict"

  const HOME = ".-Jz-lDb1AVM-"
  const UPDATE = new Set([6, 16, 18, 19, 20])
  const shared = window.opener
  const root = document.documentElement
  const T = key => NEVKO_TEXT.pick(NEVKO_TEXT.library[key])
  const el = (tag, cls, text) => {
    const e = document.createElement(tag)
    if (cls) e.className = cls
    if (text != null) e.textContent = text
    return e
  }
  // Option "Library Home Top": --nk-home-top: both / stats / filters / none
  const shown = () => NEVKO_OPTION("--nk-home-top", "both")
  // Option "Last Played Game": --nk-home-hero: big (the default) / row
  const bigHero = () => NEVKO_OPTION("--nk-home-hero", "big") === "big"
  // Option "Recent Games Cover": --nk-recent-cover: header (the default) / hero / cover
  const recentCoverMode = () => {
    const m = NEVKO_OPTION("--nk-recent-cover", "header")
    return m === "hero" || m === "cover" ? m : "header"
  }
  const CDN = "https://shared.steamstatic.com/store_item_assets/steam/apps"
  // Steam's own wide picture of a game (its header, the one of the client's language; new games keep it under a hash
  // in the address, the plain CDN address of them is missing): served by Steam itself
  const steamHeader = appid => {
    const name = shared?.appStore?.GetAppOverviewByAppID(appid)?.header_filename
    return name ? `https://steamloopback.host/assets/${appid}/${name}` : null
  }
  const localSourcesFor = (app, mode) => {
    const ov = shared?.appStore?.GetAppOverviewByAppID(app.appid) || app
    const header = steamHeader(app.appid)
    const plainHeader = `https://steamloopback.host/assets/${app.appid}/header.jpg`
    if (mode === "hero") {
      const customHero = shared?.appStore?.GetCustomHeroImageURLs?.(ov) || []
      return [
        ...(Array.isArray(customHero) ? customHero : []),
        `https://steamloopback.host/clientassets/libraryhero/${app.appid}/library_hero.jpg`,
        `https://steamloopback.host/assets/${app.appid}/library_hero.jpg`,
        header,
        plainHeader,
      ].filter(Boolean)
    }
    return [header, plainHeader].filter(Boolean)
  }
  const localize = token => {
    for (const win of [window, shared]) {
      try {
        const text = win?.LocalizationManager?.LocalizeString(token)
        if (text && !text.startsWith("#")) return text
      } catch {}
    }
    return null
  }
  let hourFmt, minFmt, fmtLang = ""
  const playTimeCache = new Map()
  const unitFmts = new Map()
  const ensureFormats = () => {
    const lang = NEVKO_TEXT.language()
    if (lang === fmtLang) return
    fmtLang = lang
    playTimeCache.clear()
    unitFmts.clear()
    try {
      hourFmt = new Intl.NumberFormat(lang, { style: "unit", unit: "hour", unitDisplay: "short", maximumFractionDigits: 1 })
      minFmt = new Intl.NumberFormat(lang, { style: "unit", unit: "minute", unitDisplay: "short", maximumFractionDigits: 0 })
    } catch {
      hourFmt = minFmt = null
    }
  }
  const unit = (n, name, digits = 1) => {
    ensureFormats()
    const key = `${name}|${digits}`
    let fmt = unitFmts.get(key)
    if (fmt === undefined) {
      try {
        fmt = new Intl.NumberFormat(fmtLang, { style: "unit", unit: name, unitDisplay: "short", maximumFractionDigits: digits })
      } catch {
        fmt = null
      }
      unitFmts.set(key, fmt)
    }
    return fmt ? fmt.format(n) : `${n} ${name}`
  }
  const playTime = min => {
    const m = min || 0
    ensureFormats()
    const key = m >= 60 ? Math.round(m / 6) : -m
    const cached = playTimeCache.get(key)
    if (cached !== undefined) return cached
    const val = m >= 60
      ? (hourFmt ? hourFmt.format(Math.round(m / 6) / 10) : `${Math.round(m / 6) / 10} hour`)
      : (minFmt ? minFmt.format(m) : `${m} minute`)
    if (playTimeCache.size > 2000) playTimeCache.clear()
    playTimeCache.set(key, val)
    return val
  }
  const games = () => shared?.collectionStore?.myGamesCollection?.allApps ?? []

  // Friends in game, by app
  const playing = () => {
    const fs = shared?.g_FriendsUIApp?.FriendStore
    const apps = new Set()
    for (const id of fs?.m_FriendGroupStore?.ingame_group?.m_setMembers ?? []) {
      const app = fs.m_mapPlayerCache.get(id)?.persona?.m_unGamePlayedAppID
      if (app) apps.add(app)
    }
    return apps
  }

  // Filters: one at a time, remembered
  const FILTERS = [
    ["installed", ov => !!ov.installed],
    ["notPlayed", ov => !ov.minutes_playtime_forever],
    ["updates", ov => UPDATE.has(ov.display_status)],
    ["friends", (ov, friends) => friends.has(ov.appid)],
  ]
  let active = (() => { try { return localStorage.getItem("nk-home-filter") || "" } catch { return "" } })()
  let friendsNow = new Set()
  // For Library Views.js: does a shelf show this app (null - no filter)
  window.NEVKO_HOME_FILTER = () => {
    if (!active || !["both", "filters"].includes(shown())) return null
    const test = FILTERS.find(([id]) => id === active)?.[1]
    if (!test) return null
    const store = shared?.appStore
    return appid => {
      const ov = store?.GetAppOverviewByAppID(appid)
      return !!ov && test(ov, friendsNow)
    }
  }
  const setFilter = id => {
    active = active === id ? "" : id
    try { localStorage.setItem("nk-home-filter", active) } catch {}
    draw(true)
    dispatchEvent(new Event("nk-home-filter"))
  }

  // Recent games shelf: wide cards with the capsule of the game over Steam's cover (Steam's card stays under it:
  // its click, menu, drag); the last game - the big card on top (option), or the first of the row
  const RECENT_ITEM = ".BoxCarousel .Ga0gQQGsqjc-"
  const appOfItem = item => {
    const key = Object.keys(item).find(k => k.startsWith("__reactFiber"))
    for (let f = item[key], i = 0; f && i < 4; f = f.return, i++) if (f.memoizedProps?.app?.appid) return f.memoizedProps.app
    return null
  }
  // Steam's navigator of the library (the context its pages use: App, AppProperties...), found from the root fiber
  const navigator = node => {
    const key = node && Object.keys(node).find(k => k.startsWith("__reactFiber"))
    let f = node?.[key]
    while (f?.return) f = f.return
    const stack = f ? [f] : []
    for (let n = 0; stack.length && n < 5000; n++) {
      const x = stack.pop()
      for (let c = x.dependencies?.firstContext; c; c = c.next) {
        if (typeof c.memoizedValue?.AppProperties === "function") return c.memoizedValue
      }
      if (x.sibling) stack.push(x.sibling)
      if (x.child) stack.push(x.child)
    }
    return null
  }

  const STEAM_CLIENT = () => shared?.SteamClient || window.SteamClient
  // Steam EAppDisplayStatus -> adaptive hero/recent action button state
  const appAction = ov => {
    const s = ov?.display_status
    const installed = ov?.installed !== false
    if (s === 4) {
      return {
        state: "running", cls: "is-stop", icon: "stop",
        label: localize("#GameAction_Stop") || "Stop",
        run: () => {
          const sc = STEAM_CLIENT()
          const gid = ov?.gameid || String(ov?.appid || "")
          if (sc?.Apps?.TerminateApp && gid) sc.Apps.TerminateApp(gid, false)
        },
      }
    }
    if (s === 12) {
      return { state: "stopping", cls: "is-busy", icon: "stop", disabled: true, label: localize("#DisplayStatus_Stopping") || "Stopping", run: () => {} }
    }
    if (s === 1) {
      return {
        state: "launching", cls: "is-busy", icon: "play",
        label: localize("#DisplayStatus_Launching") || "Launching",
        run: () => {
          const sc = STEAM_CLIENT()
          const gid = ov?.gameid || String(ov?.appid || "")
          if (sc?.Apps?.CancelLaunch && gid) sc.Apps.CancelLaunch(gid)
        },
      }
    }
    if (s === 8) {
      return { state: "uninstalling", cls: "is-busy", icon: "install", disabled: true, label: localize("#DisplayStatus_Uninstalling") || "Uninstalling", run: () => {} }
    }
    if (s === 10) {
      return { state: "validating", cls: "is-busy", icon: "update", disabled: true, label: localize("#DisplayStatus_Validating") || "Validating", run: () => {} }
    }
    if (s === 2 || s === 6 || s === 20 || s === 21 || s === 22) {
      return {
        state: "downloading", cls: "is-install is-pause", icon: "pause",
        label: localize("#GameAction_Pause") || "Pause",
        run: () => STEAM_CLIENT()?.Downloads?.PauseAppUpdate?.(ov.appid),
      }
    }
    if (s === 19) {
      return {
        state: "paused", cls: "is-install", icon: "install",
        label: localize("#GameAction_Resume") || "Resume",
        run: () => STEAM_CLIENT()?.Downloads?.ResumeAppUpdate?.(ov.appid),
      }
    }
    if (installed && (s === 13 || s === 14 || s === 16 || s === 18)) {
      return {
        state: "update", cls: "is-install is-update", icon: "update",
        label: localize("#GameAction_Update") || "Update",
        run: () => {
          const sc = STEAM_CLIENT()
          if (sc?.Downloads?.QueueAppUpdate) sc.Downloads.QueueAppUpdate(ov.appid)
          else sc?.URL?.ExecuteSteamURL?.(`steam://install/${ov.appid}`)
        },
      }
    }
    if (!installed || s === 9) {
      return {
        state: "install", cls: "is-install", icon: "install",
        label: localize("#GameAction_Install") || "Install",
        run: () => STEAM_CLIENT()?.URL?.ExecuteSteamURL?.(`steam://install/${ov.appid}`),
      }
    }
    return {
      state: "play", cls: "", icon: "play",
      label: localize("#GameAction_Play") || "Play",
      run: () => {
        const sc = STEAM_CLIENT()
        const gid = ov?.gameid || (typeof ov?.GetGameID === "function" ? ov.GetGameID() : String(ov?.appid || ""))
        if (gid) sc?.URL?.ExecuteSteamURL?.(`steam://rungameid/${gid}`)
      },
    }
  }
  const applyActionBtn = (btn, ov) => {
    const act = appAction(ov)
    const sig = `${act.state}|${act.label}`
    if (btn.dataset.nkAct === sig) return
    btn.dataset.nkAct = sig
    btn.className = "nk-home-hero-play" + (act.cls ? " " + act.cls : "")
    btn.textContent = act.label
    btn.title = act.label
    btn.disabled = !!act.disabled
  }
  const playTimeLong = min => {
    const m = min || 0
    ensureFormats()
    if (m >= 60) return unit(Math.round(m / 6) / 10, "hour", 1).replace(/\bhr\b/i, "hours")
    return unit(m, "minute", 0)
  }
  const lastPlayedText = ts => {
    if (!ts) return ""
    ensureFormats()
    const d = new Date(ts * 1000)
    const now = new Date()
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
    const startOfDay = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
    const diffDays = Math.round((startOfDay - startOfToday) / 86400000)
    if (diffDays === 0 || diffDays === -1) {
      try {
        const s = new Intl.RelativeTimeFormat(fmtLang, { numeric: "auto" }).format(diffDays, "day")
        return s.charAt(0).toUpperCase() + s.slice(1)
      } catch {}
    }
    const opts = d.getFullYear() === now.getFullYear()
      ? { month: "short", day: "numeric" }
      : { month: "short", day: "numeric", year: "numeric" }
    try { return new Intl.DateTimeFormat(fmtLang, opts).format(d) } catch { return d.toLocaleDateString() }
  }
  const requestedDetails = new Set()
  const detailsOf = appid => {
    const store = shared?.appDetailsStore
    if (!store || !appid) return null
    const det = store.GetAppDetails?.(appid) || null
    if (!det && !requestedDetails.has(appid) && typeof store.RequestAppDetails === "function") {
      requestedDetails.add(appid)
      try {
        Promise.resolve(store.RequestAppDetails(appid)).finally(() => queue())
      } catch {}
    }
    return det
  }

  const favCol = () => shared?.collectionStore?.favoriteGamesCollection || shared?.collectionStore?.GetCollection?.("favorite")
  const isFavApp = appid => {
    const col = favCol()
    return !!(col?.allApps?.some?.(a => a.appid === appid) || col?.apps?.has?.(appid))
  }
  const favLabel = fav => fav
    ? (localize("#GameAction_RemoveFromFavorites") || "Remove from Favorites")
    : (localize("#GameAction_AddToFavorites") || "Add to Favorites")
  const syncFavBtn = (btn, appid) => {
    const fav = isFavApp(appid)
    btn.classList.toggle("is-fav", fav)
    btn.title = favLabel(fav)
    btn.setAttribute("aria-pressed", fav ? "true" : "false")
  }
  const toggleFav = (ov, btn) => {
    const cs = shared?.collectionStore
    const col = favCol()
    const full = cs && (shared?.appStore?.GetAppOverviewByAppID(ov.appid) || ov)
    if (!full) return
    const next = !isFavApp(ov.appid)
    if (typeof cs?.SetAppsAsFavorite === "function") cs.SetAppsAsFavorite([full], next)
    else if (col) {
      if (next) col.AddApps?.([full])
      else col.RemoveApps?.([full])
      col.Save?.()
    }
    if (btn) {
      btn.classList.toggle("is-fav", next)
      btn.title = favLabel(next)
      btn.setAttribute("aria-pressed", next ? "true" : "false")
    }
    queue()
  }

  // Recent games, hover: play on the left, on the right favorite, properties and Steam's menu of the game
  const recentActions = (media, item) => {
    const bar = el("div", "nk-recent-actions")
    const button = (cls, title, run) => {
      const b = el("button", cls)
      if (title) b.title = title
      b.addEventListener("click", event => {
        event.stopPropagation()
        const app = appOfItem(item)
        if (app) run(app, b)
      })
      return b
    }
    const favBtn = button("nk-recent-action nk-recent-fav", null, (app, b) => toggleFav(app, b))
    bar.append(
      button("nk-home-hero-play", null, app => {
        appAction(shared?.appStore?.GetAppOverviewByAppID(app.appid) || app).run()
      }),
      el("span", "nk-recent-actions-space"),
      favBtn,
      button("nk-recent-action nk-recent-properties", localize("#GameAction_GameProperties"), app => navigator(media)?.AppProperties(app.appid)),
      button("nk-recent-action nk-recent-menu", null, (app, b) => {
        // Steam's own menu of the game: a right click on its card, under the button
        const at = b.getBoundingClientRect()
        media.querySelector(".LibraryItemBox")?.dispatchEvent(new MouseEvent("contextmenu", {
          bubbles: true, cancelable: true, button: 2, clientX: at.left, clientY: at.bottom,
        }))
      }),
    )
    const initApp = appOfItem(item)
    if (initApp) {
      applyActionBtn(bar.firstChild, shared?.appStore?.GetAppOverviewByAppID(initApp.appid) || initApp)
      syncFavBtn(favBtn, initApp.appid)
    } else bar.firstChild.textContent = localize("#GameAction_Play") || "Play"
    media.append(bar)
  }
  // No wide art (a new or non-Steam game): Steam's portrait cover whole in the middle, the same cover blurred behind it
  const noArt = media => {
    const src = media.querySelector(".LibraryItemBox img")?.src
    if (!src || media.querySelector(":scope > .nk-recent-noart")) return
    const box = el("div", "nk-recent-noart")
    for (const cls of ["nk-recent-noart-back", "nk-recent-noart-cover"]) {
      const img = el("img", cls)
      img.src = src
      img.draggable = false
      box.append(img)
    }
    media.append(box)
  }
  const isRuntimeTool = app => {
    const name = String(app?.display_name || "")
    return /^(Proton\b|Steam Linux Runtime\b)/i.test(name)
  }
  // Keep Recent games carousel arrows accurate after hiding runtime items
  const syncRecentArrows = () => {
    const sc = document.querySelector(".Showcase:has(.RecentGame) .BoxCarouselContents")
    const btns = document.querySelectorAll(".Showcase:has(.RecentGame) .PageButtons > div")
    if (!sc || btns.length < 2) return
    const atStart = sc.scrollLeft <= 2
    const atEnd = sc.scrollLeft + sc.clientWidth >= sc.scrollWidth - 2
    btns[0].classList.toggle("Disabled", atStart)
    btns[btns.length - 1].classList.toggle("Disabled", atEnd)
    if (!sc.dataset.nkScrollBound) {
      sc.dataset.nkScrollBound = "1"
      sc.addEventListener("scroll", syncRecentArrows, { passive: true })
      const bindBtn = (btn, dir) => {
        btn.addEventListener("click", event => {
          event.preventDefault()
          event.stopPropagation()
          sc.scrollBy({ left: dir * Math.max(240, Math.round(sc.clientWidth * 0.8)), behavior: "smooth" })
        }, true)
      }
      bindBtn(btns[0], -1)
      bindBtn(btns[btns.length - 1], 1)
    }
  }
  const dressRecent = () => {
    const mode = recentCoverMode()
    if (document.documentElement.dataset.nkRecentCover !== mode) {
      document.documentElement.dataset.nkRecentCover = mode
    }
    const items = [...document.querySelectorAll(RECENT_ITEM)]
    const visible = []
    items.forEach(item => {
      const app = appOfItem(item)
      if (isRuntimeTool(app)) {
        item.classList.remove("nk-recent-first")
        item.style.display = "none"
        return
      }
      item.style.display = ""
      visible.push(item)
      item.classList.toggle("nk-recent-first", visible.length === 1)
      const media = item.querySelector(".otbD9L-pqbo-")
      if (media) {
        if (!media.querySelector(":scope > .nk-recent-actions")) recentActions(media, item)
        const rPlay = media.querySelector(":scope > .nk-recent-actions > .nk-home-hero-play")
        if (rPlay && app) applyActionBtn(rPlay, shared?.appStore?.GetAppOverviewByAppID(app.appid) || app)
        const rFav = media.querySelector(":scope > .nk-recent-actions > .nk-recent-fav")
        if (rFav && app) syncFavBtn(rFav, app.appid)
      }
      if (!media || !app) return
      // Steam Default mode: leave Steam's own cover completely untouched
      if (mode === "cover") {
        media.querySelector(":scope > .nk-recent-art")?.remove()
        media.querySelector(":scope > .nk-recent-noart")?.remove()
        delete media.dataset.nkNoArtMode
        return
      }
      const existing = media.querySelector(":scope > .nk-recent-art")
      if (existing && existing.dataset.nkMode === mode) return
      if (media.dataset.nkNoArtMode === mode) { noArt(media); return }
      // Mode switched live: clear previous overlay art and load the newly selected local Steam asset
      existing?.remove()
      media.querySelector(":scope > .nk-recent-noart")?.remove()
      delete media.dataset.nkNoArtMode
      const sources = localSourcesFor(app, mode)
      if (!sources.length) { media.dataset.nkNoArtMode = mode; noArt(media); return }
      const art = el("img", "nk-recent-art")
      art.dataset.nkMode = mode
      art.decoding = "async"
      art.draggable = false
      const tryNext = () => {
        sources.shift()
        if (sources.length) art.src = sources[0]
        else { media.dataset.nkNoArtMode = mode; art.remove(); noArt(media) }
      }
      // Steam loopback returns a tiny 40-byte placeholder (naturalWidth <= 10) for missing hashed header.jpg
      art.onload = () => {
        if (art.naturalWidth <= 10 || art.naturalHeight <= 10) tryNext()
        else art.classList.add("loaded")
      }
      art.onerror = tryNext
      art.src = sources[0]
      media.append(art)
    })
    requestAnimationFrame(syncRecentArrows)
    return visible
  }

  // Reorder of the shelves: only from our button. Steam starts it on a long press of a shelf header (setState with
  // bReorderMode) - dropped unless the mode is on already (dragging a shelf) or our button asked for it
  const SORTABLE = ".UFY-KpUxpp8-"
  let letReorder = false
  const shelves = () => {
    const node = document.querySelector(SORTABLE)
    const key = node && Object.keys(node).find(k => k.startsWith("__reactFiber"))
    for (let f = node?.[key], i = 0; f && i < 15; f = f.return, i++) {
      const s = f.stateNode
      if (s && typeof s.OnDoneReordering === "function") return s
    }
    return null
  }
  const guardReorder = home => {
    if (!home || Object.hasOwn(home, "setState")) return
    home.setState = function (next, done) {
      if (next?.bReorderMode === true && !this.state.bReorderMode && !letReorder) return
      return Object.getPrototypeOf(this).setState.call(this, next, done)
    }
  }
  const reordering = () => !!shelves()?.state.bReorderMode
  const toggleReorder = () => {
    const home = shelves()
    if (!home) return
    if (home.state.bReorderMode) { home.OnDoneReordering(); return }
    letReorder = true
    home.setState({ bReorderMode: true })
    letReorder = false
  }

  // The big card of the last game: styled after our Game Page (hero art, centered logo, top-right stats infoblock,
  // Play/Install button, and bottom-right quick controls)
  const heroCard = (ov, friends, sourceItem) => {
    const fullOv = shared?.appStore?.GetAppOverviewByAppID(ov.appid) || ov
    const det = detailsOf(ov.appid)
    const installed = fullOv.installed !== false
    const card = el("div", "nk-home-hero")

    const pic = el("img", "nk-home-hero-art")
    pic.draggable = false
    const heroSources = [
      `https://steamloopback.host/clientassets/libraryhero/${ov.appid}/library_hero.jpg`,
      `${CDN}/${ov.appid}/library_hero.jpg`,
      steamHeader(ov.appid),
      `${CDN}/${ov.appid}/header.jpg`,
    ].filter(Boolean)
    pic.onerror = () => {
      heroSources.shift()
      if (heroSources.length) pic.src = heroSources[0]
      else pic.remove()
    }
    pic.src = heroSources[0]

    // Top-right infoblock matching Game Page's StatusAndStats / GameStatsSection
    const stats = el("div", "nk-home-hero-stats")
    const addStat = (id, label, value, extra) => {
      const s = el("div", "nk-home-hero-stat")
      s.dataset.stat = id
      const ico = el("span", "nk-home-hero-stat-ico")
      const txt = el("div", "nk-home-hero-stat-txt")
      txt.append(el("div", "nk-home-hero-label", label))
      const valRow = el("div", "nk-home-hero-stat-val")
      valRow.append(el("span", null, value))
      if (extra) valRow.append(extra)
      txt.append(valRow)
      s.append(ico, txt)
      stats.append(s)
      return s
    }
    const sizeBytes = Number(fullOv.size_on_disk || det?.lDiskUsageBytes || 0)
    if (!installed && sizeBytes > 0) {
      const sz = sizeBytes >= 1e12
        ? unit(Math.round(sizeBytes / 1e10) / 100, "terabyte", 2)
        : unit(Math.round(sizeBytes / 1e8) / 10, "gigabyte", 1)
      addStat("disk", localize("#AppDetails_SectionTitle_SpaceRequired") || "Space Required", sz)
    }
    const lastTs = fullOv.rt_last_time_played || det?.rtLastTimePlayed || 0
    if (lastTs > 0) {
      addStat("last", localize("#AppDetails_SectionTitle_LastPlayed") || "Last Played", lastPlayedText(lastTs))
    }
    const ptMins = fullOv.minutes_playtime_forever || 0
    const ptStat = addStat("time", localize("#AppDetails_SectionTitle_PlayTime") || "Play Time", (() => {
      ensureFormats()
      const hrs = Math.round(ptMins / 6) / 10
      try {
        return ptMins >= 60
          ? new Intl.NumberFormat(fmtLang, { style: "unit", unit: "hour", unitDisplay: "long", maximumFractionDigits: 1 }).format(hrs)
          : new Intl.NumberFormat(fmtLang, { style: "unit", unit: "minute", unitDisplay: "long", maximumFractionDigits: 0 }).format(ptMins)
      } catch {
        return playTimeLong(ptMins)
      }
    })())
    if (fullOv.minutes_playtime_last_two_weeks > 0) {
      ptStat.title = T("playedTwoWeeks").replace("%s", playTime(fullOv.minutes_playtime_last_two_weeks))
    }
    const ach = det?.achievements
    if (ach?.nTotal > 0) {
      const bar = el("div", "nk-home-hero-ach-bar")
      const fill = el("div", "nk-home-hero-ach-fill")
      fill.style.width = `${Math.max(0, Math.min(100, (ach.nAchieved / ach.nTotal) * 100))}%`
      bar.append(fill)
      const s = el("div", "nk-home-hero-stat")
      s.dataset.stat = "ach"
      const ico = el("span", "nk-home-hero-stat-ico")
      const txt = el("div", "nk-home-hero-stat-txt")
      txt.append(el("div", "nk-home-hero-label", localize("#AppDetails_SectionTitle_Achievements") || "Achievements"))
      const valRow = el("div", "nk-home-hero-stat-val")
      valRow.append(el("span", null, `${ach.nAchieved}/${ach.nTotal}`), bar)
      txt.append(valRow)
      s.append(ico, txt)
      stats.append(s)
    }
    if (det?.bCloudEnabledForApp && det?.eCloudStatus) {
      const cloud = el("div", "nk-home-hero-cloud")
      cloud.title = localize("#AppDetails_SectionTitle_Cloud") || "Steam Cloud"
      stats.append(cloud)
    }

    // Center logo (falls back to game title) + Play / Install button
    const info = el("div", "nk-home-hero-info")
    const logoWrap = el("div", "nk-home-hero-logo-wrap")
    const logo = el("img", "nk-home-hero-logo")
    logo.draggable = false
    logo.alt = fullOv.display_name || ""
    const logoSources = [
      `https://steamloopback.host/assets/${ov.appid}/logo.png`,
      `${CDN}/${ov.appid}/logo.png`,
    ]
    logo.onerror = () => {
      logoSources.shift()
      if (logoSources.length) logo.src = logoSources[0]
      else {
        logo.remove()
        logoWrap.append(el("div", "nk-home-hero-title", fullOv.display_name || ""))
      }
    }
    logo.src = logoSources[0]
    logoWrap.append(logo)

    const play = el("button", "nk-home-hero-play")
    play.type = "button"
    applyActionBtn(play, fullOv)
    play.addEventListener("click", event => {
      event.stopPropagation()
      const liveOv = shared?.appStore?.GetAppOverviewByAppID(ov.appid) || fullOv
      appAction(liveOv).run()
    })
    info.append(logoWrap, play)

    // Bottom-right quick controls matching Game Page's RightControls
    const liveItem = () => {
      if (sourceItem?.isConnected && appOfItem(sourceItem)?.appid === ov.appid) return sourceItem
      const all = document.querySelectorAll(RECENT_ITEM)
      for (const item of all) if (appOfItem(item)?.appid === ov.appid) return item
      return document.querySelector(".BoxCarousel .RecentGame.nk-recent-first")
    }
    const actions = el("div", "nk-home-hero-actions")
    const actionBtn = (cls, title, run) => {
      const b = el("button", "nk-recent-action " + cls)
      b.type = "button"
      if (title) b.title = title
      b.addEventListener("click", event => {
        event.stopPropagation()
        run(b)
      })
      return b
    }
    const favBtn = actionBtn("nk-recent-fav", null, b => toggleFav(fullOv, b))
    syncFavBtn(favBtn, ov.appid)
    actions.append(
      favBtn,
      actionBtn("nk-recent-properties", localize("#GameAction_GameProperties"), () => {
        const anchor = document.querySelector(HOME) || liveItem()
        navigator(anchor)?.AppProperties(ov.appid)
      }),
      actionBtn("nk-recent-menu", null, b => {
        const at = b.getBoundingClientRect()
        const target = liveItem()?.querySelector(".LibraryItemBox")
        target?.dispatchEvent(new MouseEvent("contextmenu", {
          bubbles: true, cancelable: true, view: window, button: 2, clientX: at.left, clientY: at.bottom,
        }))
      }),
    )

    if (friends.length) {
      const bar = el("div", "nk-home-hero-friends")
      bar.title = friends.map(f => f.display_name).join(", ")
      for (const f of friends.slice(0, 4)) bar.append(Object.assign(el("img"), { src: f.persona.avatar_url_medium }))
      card.append(bar)
    }
    card.prepend(pic, stats, info, actions)
    card.addEventListener("click", () => shared?.SteamUIStore?.Navigate(`/library/app/${ov.appid}`))
    return card
  }
  const friendsIn = appid => {
    const fs = shared?.g_FriendsUIApp?.FriendStore
    return [...(fs?.m_FriendGroupStore?.ingame_group?.m_setMembers ?? [])]
      .map(id => fs.m_mapPlayerCache.get(id))
      .filter(f => f?.persona?.m_unGamePlayedAppID === appid)
  }

  // Steam just started: the store or the recent games are not there yet - the top is drawn as skeletons of its own
  // size (Skeleton.css), nothing jumps when the data comes. After a while an empty library is just empty
  const STARTED = Date.now()
  const SKELETON_FOR = 8000 // ms
  const skeletonTop = (mode, big) => {
    const parts = []
    if (big) parts.push(el("div", "nk-home-hero nk-skeleton"))
    if (["both", "stats"].includes(mode)) {
      const stats = el("div", "nk-home-stats")
      for (let i = 0; i < 4; i++) stats.append(el("div", "nk-home-stat nk-skeleton"))
      parts.push(stats)
    }
    const chips = el("div", "nk-home-chips")
    if (["both", "filters"].includes(mode)) for (let i = 0; i < 4; i++) chips.append(el("div", "nk-home-chip nk-skeleton"))
    chips.append(el("div", "nk-home-reorder nk-skeleton"))
    parts.push(chips)
    return parts
  }

  let box, lastKey = ""
  const draw = force => {
    const home = document.querySelector(HOME)
    const mode = shown()
    const items = dressRecent()
    const big = bigHero()
    root.classList.toggle("nk-home-big-hero", big && !!items.length)
    if (!home) { box?.remove(); return }
    if (!box) box = el("div", "nk-home-top")
    if (box.nextElementSibling !== home) home.before(box)
    guardReorder(shelves())
    box.querySelector(".nk-home-reorder")?.classList.toggle("active", reordering())

    const list = games()
    const installed = list.filter(ov => ov.installed)
    const twoWeeks = list.reduce((s, ov) => s + (ov.minutes_playtime_last_two_weeks || 0), 0)
    const disk = installed.reduce((s, ov) => s + Number(ov.size_on_disk || 0), 0)
    friendsNow = playing()
    const last = big && items.length ? appOfItem(items[0]) : null
    const loading = !list.length || (big && !items.length && Date.now() - STARTED < SKELETON_FOR)
    const lastFriends = last ? friendsIn(last.appid) : []
    const lastLive = last ? (shared?.appStore?.GetAppOverviewByAppID(last.appid) || last) : null
    const lastDet = last ? detailsOf(last.appid) : null
    const key = [loading, mode, active, list.length, installed.length, twoWeeks, disk, [...friendsNow].join(),
      last?.appid, lastLive?.installed, lastLive?.display_status, lastLive?.rt_last_time_played, lastLive?.minutes_playtime_forever,
      last ? isFavApp(last.appid) : false,
      lastDet?.achievements?.nAchieved, lastDet?.achievements?.nTotal, lastDet?.eCloudStatus,
      lastFriends.map(f => f.accountid).join()].join("|")
    if (!force && key === lastKey) return
    lastKey = key

    if (loading) {
      box.replaceChildren(...skeletonTop(mode, big))
      box.hidden = false
      return
    }
    // The last game first, then the stats and the filters
    const parts = last ? [heroCard(last, lastFriends, items[0])] : []
    if (["both", "stats"].includes(mode)) {
      const stats = el("div", "nk-home-stats")
      const stat = (id, value, label) => {
        const s = el("div", "nk-home-stat")
        s.dataset.stat = id
        const text = el("div", "nk-home-stat-text")
        text.append(el("div", "nk-home-stat-value", value), el("div", "nk-home-stat-label", label))
        s.append(el("span", "nk-home-stat-icon"), text)
        return s
      }
      stats.append(
        stat("games", String(list.length), T("statGames")),
        stat("twoWeeks", twoWeeks >= 60 ? unit(Math.round(twoWeeks / 6) / 10, "hour", 1) : unit(twoWeeks, "minute", 0), T("statTwoWeeks")),
        stat("installed", String(installed.length), T("statInstalled")),
        stat("disk", disk >= 1e12 ? unit(Math.round(disk / 1e10) / 100, "terabyte", 2) : unit(Math.round(disk / 1e8) / 10, "gigabyte", 1), T("statDisk")),
      )
      parts.push(stats)
    }
    // Filters and, right of them, the reorder button
    const chips = el("div", "nk-home-chips")
    if (["both", "filters"].includes(mode)) {
      const names = { installed: "filterInstalled", notPlayed: "filterNotPlayed", updates: "filterUpdates", friends: "filterFriends" }
      for (const [id] of FILTERS) {
        const c = el("button", "nk-home-chip" + (active === id ? " active" : ""), T(names[id]))
        c.dataset.filter = id
        c.addEventListener("click", () => setFilter(id))
        chips.append(c)
      }
    }
    const reorder = el("button", "nk-home-reorder" + (reordering() ? " active" : ""))
    reorder.title = T("reorder")
    reorder.addEventListener("click", () => { toggleReorder(); queue() })
    chips.append(reorder)
    parts.push(chips)
    box.replaceChildren(...parts)
    box.hidden = !parts.length
  }

  // Move .FriendsBar.IconsView inside .LibraryItemBox so it tilts & lifts in 3D 1-to-1 with the cover (like .NumberOfCopies)
  const pinFriendsBars = () => {
    for (const fb of document.querySelectorAll(".Draggable > .FriendsBar.IconsView")) {
      const drag = fb.parentElement
      const box = drag?.querySelector(":scope > .LibraryItemBox")
      if (!box) continue
      if (!drag.nkFbPatched) {
        drag.nkFbPatched = true
        const remove = drag.removeChild, insert = drag.insertBefore
        drag.removeChild = function (child) {
          if (child?.nkMoved) { child.remove(); return child }
          return remove.call(this, child)
        }
        drag.insertBefore = function (node, ref) {
          return insert.call(this, node, ref?.nkMoved ? null : ref)
        }
      }
      fb.nkMoved = true
      box.append(fb)
    }
  }

  let queued = false
  const queue = () => {
    if (queued) return
    queued = true
    requestAnimationFrame(() => { queued = false; draw(); pinFriendsBars() })
  }
  new MutationObserver(queue).observe(document.body, { childList: true, subtree: true })
  setInterval(() => {
    if (document.hidden) return
    const before = [...friendsNow].join()
    draw()
    pinFriendsBars()
    // Friends playing changed: the shelves are filtered again
    if (active === "friends" && [...friendsNow].join() !== before) dispatchEvent(new Event("nk-home-filter"))
  }, 5000)
  draw()
  pinFriendsBars()
})
