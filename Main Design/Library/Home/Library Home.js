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
  const CDN = "https://shared.steamstatic.com/store_item_assets/steam/apps"
  // Steam's own wide picture of a game (its header, the one of the client's language; new games keep it under a hash
  // in the address, the plain CDN address of them is missing): served by Steam itself
  const steamHeader = appid => {
    const name = shared?.appStore?.GetAppOverviewByAppID(appid)?.header_filename
    return name ? `https://steamloopback.host/assets/${appid}/${name}` : null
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

  // Recent games, hover: play on the left, on the right the game's page, its properties and Steam's menu of the game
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
    bar.append(
      button("nk-home-hero-play", null, app => {
        const ov = shared?.appStore?.GetAppOverviewByAppID(app.appid)
        if (ov?.gameid) SteamClient.URL.ExecuteSteamURL(`steam://rungameid/${ov.gameid}`)
      }),
      el("span", "nk-recent-actions-space"),
      button("nk-recent-action nk-recent-page", T("gamePage"), app => shared?.SteamUIStore?.Navigate(`/library/app/${app.appid}`)),
      button("nk-recent-action nk-recent-properties", localize("#GameAction_GameProperties"), app => navigator(media)?.AppProperties(app.appid)),
      button("nk-recent-action nk-recent-menu", null, (app, b) => {
        // Steam's own menu of the game: a right click on its card, under the button
        const at = b.getBoundingClientRect()
        media.querySelector(".LibraryItemBox")?.dispatchEvent(new MouseEvent("contextmenu", {
          bubbles: true, cancelable: true, button: 2, clientX: at.left, clientY: at.bottom,
        }))
      }),
    )
    bar.firstChild.textContent = localize("#GameAction_Play") || "Play"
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
      if (media && !media.querySelector(":scope > .nk-recent-actions")) recentActions(media, item)
      // nkNoArt: neither picture exists (a non-Steam game...) - Steam's cover whole on its blur (noArt), no new tries
      if (media?.dataset.nkNoArt) { noArt(media); return }
      if (!media || media.querySelector(":scope > .nk-recent-art")) return
      if (!app) return
      const art = el("img", "nk-recent-art")
      // Not lazy: the cards out of the carousel's view never loaded, their skeleton ran forever
      art.decoding = "async"
      art.draggable = false
      art.onload = () => art.classList.add("loaded") // shown only once it has loaded: no broken picture icon
      // Steam's header first (language, new games), then the wide capsule of the store, then its header
      const sources = [steamHeader(app.appid), `${CDN}/${app.appid}/capsule_616x353.jpg`, `${CDN}/${app.appid}/header.jpg`].filter(Boolean)
      art.onerror = () => {
        sources.shift()
        if (sources.length) art.src = sources[0]
        else { media.dataset.nkNoArt = "1"; art.remove(); noArt(media) }
      }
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

  // The big card of the last game: its hero picture, play and the time played in the middle, friends playing it
  const heroCard = (ov, friends) => {
    const card = el("div", "nk-home-hero")
    const pic = el("img", "nk-home-hero-art")
    pic.src = `${CDN}/${ov.appid}/library_hero.jpg`
    pic.onerror = () => { pic.onerror = null; pic.src = `${CDN}/${ov.appid}/header.jpg` }
    const info = el("div", "nk-home-hero-info")
    const play = el("button", "nk-home-hero-play", localize("#GameAction_Play") || "Play")
    play.title = play.textContent
    play.addEventListener("click", event => {
      event.stopPropagation()
      if (ov.gameid) SteamClient.URL.ExecuteSteamURL(`steam://rungameid/${ov.gameid}`)
    })
    const time = el("div", "nk-home-hero-time")
    time.append(
      el("div", "nk-home-hero-label", localize("#AppDetails_SectionTitle_PlayTime") || ""),
      el("div", null, [
        T("playedTotal").replace("%s", playTime(ov.minutes_playtime_forever)),
        ov.minutes_playtime_last_two_weeks && T("playedTwoWeeks").replace("%s", playTime(ov.minutes_playtime_last_two_weeks)),
      ].filter(Boolean).join(" · ")),
    )
    info.append(play, time)
    if (friends.length) {
      const bar = el("div", "nk-home-hero-friends")
      bar.title = friends.map(f => f.display_name).join(", ")
      for (const f of friends.slice(0, 4)) bar.append(Object.assign(el("img"), { src: f.persona.avatar_url_medium }))
      card.append(bar)
    }
    card.prepend(pic, info)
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
    const key = [loading, mode, active, list.length, installed.length, twoWeeks, disk, [...friendsNow].join(),
      last?.appid, last?.minutes_playtime_forever, lastFriends.map(f => f.accountid).join()].join("|")
    if (!force && key === lastKey) return
    lastKey = key

    if (loading) {
      box.replaceChildren(...skeletonTop(mode, big))
      box.hidden = false
      return
    }
    // The last game first, then the stats and the filters
    const parts = last ? [heroCard(last, lastFriends)] : []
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
