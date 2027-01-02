// Library: hide buttons for the game list and the right panel, right panel with tabs, sizes remembered

;(start => window.NEVKO_TEXT ? start() : addEventListener("nevko-text", start, { once: true }))(() => { // texts: Patches/Translations/Translations.js
  "use strict"

  const CONTAINER = ".vkanknXlxnc-"
  const LEFT = ".uht8-6ZJUF0-"
  const MAIN = ".OnJ8dHEJeWk-"
  const MIN_SIDE = 240
  const CLOSE_AT = 80 // px past the minimum width that fold a panel

  const load = (key, def) => {
    try { return localStorage.getItem("nk-lib-" + key) ?? def } catch { return def }
  }
  const save = (key, value) => {
    try { localStorage.setItem("nk-lib-" + key, value) } catch {}
  }

  const root = document.documentElement
  const setOff = (side, off) => {
    root.classList.toggle(`nk-lib-${side}-off`, off)
    save(side, off ? "off" : "on")
  }
  setOff("left", load("left", "on") === "off")
  setOff("right", load("right", "on") === "off")

  const toggle = (side, dir, title) => {
    const b = document.createElement("button")
    b.className = "nk-lib-toggle"
    b.dataset.dir = dir
    b.title = title
    b.addEventListener("click", event => {
      event.stopPropagation()
      setOff(side, !root.classList.contains(`nk-lib-${side}-off`))
      renderFriends()
    })
    return b
  }

  const rail = (side, dir, title) => {
    const r = document.createElement("div")
    r.className = "nk-lib-rail"
    r.append(toggle(side, dir, title))
    if (side !== "right") r.addEventListener("click", () => { setOff(side, false); renderFriends() })
    return r
  }

  // Game list: as narrow as the right panel (Steam stops the drag at 256px, a value of its CSS module)
  const LEFT_MIN = MIN_SIDE + "px"
  try {
    let req
    window.opener.webpackChunksteamui.push([[Symbol("nk")], {}, r => { req = r }])
    const id = Object.keys(req.m).find(id => /LeftListMinWidth:/.test(req.m[id].toString()))
    const exp = req(id)
    const styles = exp?.LeftListMinWidth ? exp : Object.values(exp ?? {}).find(v => v?.LeftListMinWidth)
    if (styles) styles.LeftListMinWidth = LEFT_MIN
  } catch {}

  // Game list width in pixels: Steam keeps it in percent of the window (GameListWidthPercentage), so the list grew and
  // shrank with the window. The width Steam ends up with after a drag (its limits applied) is kept in px here and set
  // as the list's width in CSS (Library Layout.css: --nk-lib-left-width) - a window resize does not touch it. During a
  // drag Steam's own width rules; Steam's percent is kept in step so a drag starts where the list is
  const RESIZING = "_2ZP8eOoQ1-pME4-pF91qSt" // Steam: IsResizingLeftList
  let library = null
  const libraryOf = container => {
    const key = Object.keys(container).find(k => k.startsWith("__reactFiber"))
    for (let f = container[key], i = 0; f && i < 8; f = f.return, i++) {
      if (typeof f.stateNode?.SetGameListWidth === "function") return f.stateNode
    }
    return null
  }
  const leftWidth = () => Number(load("left-width", "")) || 0
  const showLeftWidth = () => {
    const px = leftWidth()
    if (!px) return
    root.style.setProperty("--nk-lib-left-width", px + "px")
    root.classList.add("nk-lib-left-px") // only with a width: Library Layout.css
  }
  const keepLeftWidth = () => {
    const container = document.querySelector(CONTAINER)
    const inst = container && libraryOf(container)
    if (!inst || inst === library) return
    library = inst
    // The end of a drag of Steam's divider (its "resizing" class leaves the container): the width Steam shows then,
    // from its percent (its limits applied), is kept. Steam calls its width setter around any wrapper, so it is read
    // from its state
    new MutationObserver(() => {
      const resizing = container.classList.contains(RESIZING)
      if (resizing || !container.nkResizing) { container.nkResizing = resizing; return }
      container.nkResizing = false
      const percent = inst.state?.nListWidthPercentage
      if (percent) save("left-width", Math.round(percent * innerWidth / 100))
      showLeftWidth()
    }).observe(container, { attributes: true, attributeFilter: ["class"] })
    // First time, or a width saved past Steam's minimum before: the width Steam shows now
    const percent = inst.state?.nListWidthPercentage
    const min = parseInt(LEFT_MIN)
    if (percent && leftWidth() < min) save("left-width", Math.max(min, Math.round(percent * innerWidth / 100)))
    showLeftWidth()
    fitLeftWidth()
  }
  const fitLeftWidth = () => {
    const px = leftWidth()
    if (!library || !px || !innerWidth) return
    const percent = Math.min(px * 100 / innerWidth, 50) // Steam's limit: half the window
    if (library.state.nListWidthPercentage !== percent) library.setState({ nListWidthPercentage: percent })
  }
  addEventListener("resize", fitLeftWidth)

  // Game list divider:
  // - Normal mode: Steam's own divider resizes it; dragged well past min, it folds on release.
  // - Swapped mode (html.nk-lib-swapped, Game List on the right): intercept Steam's left-edge resizer and resize smoothly via --nk-lib-left-width.
  const LEFT_DIVIDER = ".O6-bj2KvXcU-"
  document.addEventListener("mousedown", event => {
    if (event.button === 0 && root.classList.contains("nk-lib-swapped") && event.target.closest?.(LEFT_DIVIDER)) {
      event.preventDefault()
      event.stopPropagation()
      event.stopImmediatePropagation()
    }
  }, true)
  document.addEventListener("pointerdown", event => {
    const div = event.button === 0 && event.target.closest?.(LEFT_DIVIDER)
    const left = div && document.querySelector(LEFT)
    if (!left) return

    if (root.classList.contains("nk-lib-swapped")) {
      event.preventDefault()
      event.stopPropagation()
      event.stopImmediatePropagation()
      try { div.setPointerCapture(event.pointerId) } catch {}
      root.classList.add("nk-lib-resizing")
      const startX = event.clientX
      const startW = left.getBoundingClientRect().width
      const minW = Math.max(parseInt(LEFT_MIN) || 200, 180)
      const maxW = () => Math.max(minW, Math.floor(innerWidth / 2))
      let width = startW
      let lastX = startX
      let rafId = 0
      let closing = false
      const applyFrame = () => {
        rafId = 0
        const raw = startW + (startX - lastX) // dragging left widens the right-side Game List
        closing = raw < minW - CLOSE_AT
        left.classList.toggle("nk-lib-closing", closing)
        width = Math.round(Math.min(maxW(), Math.max(minW, raw)))
        // Update ONLY the panel inline (not :root CSS var!) to avoid full-document style recalc
        left.style.setProperty("width", width + "px", "important")
        left.style.setProperty("flex", `0 0 ${width}px`, "important")
      }
      const move = e => {
        lastX = e.clientX
        if (!rafId) rafId = requestAnimationFrame(applyFrame)
      }
      const up = () => {
        if (rafId) { cancelAnimationFrame(rafId); rafId = 0 }
        window.removeEventListener("pointermove", move, true)
        root.classList.remove("nk-lib-resizing")
        left.classList.remove("nk-lib-closing")
        left.style.removeProperty("width")
        left.style.removeProperty("flex")
        if (closing) {
          root.style.setProperty("--nk-lib-left-width", Math.round(startW) + "px")
          setOff("left", true)
        } else {
          root.style.setProperty("--nk-lib-left-width", width + "px")
          root.classList.add("nk-lib-left-px")
          save("left-width", width)
          fitLeftWidth()
        }
      }
      window.addEventListener("pointermove", move, true)
      window.addEventListener("pointerup", up, { capture: true, once: true })
      window.addEventListener("pointercancel", up, { capture: true, once: true })
      return
    }

    fitLeftWidth() // Steam's percent where the list is: the drag starts without a jump
    let closing = false
    const move = e => {
      closing = e.clientX < left.getBoundingClientRect().right - CLOSE_AT
      left.classList.toggle("nk-lib-closing", closing)
    }
    const up = () => {
      window.removeEventListener("pointermove", move, true)
      left.classList.remove("nk-lib-closing")
      if (closing) setOff("left", true)
    }
    window.addEventListener("pointermove", move, true)
    window.addEventListener("pointerup", up, { capture: true, once: true })
  }, true)

  const T = key => NEVKO_TEXT.pick(NEVKO_TEXT.library[key])
  const TABS = [["news", T("news")], ["friends", T("friends")]]

  const buildSide = () => {
    const side = document.createElement("aside")
    side.className = "nk-lib-side"
    side.style.setProperty("--nk-lib-side-width", load("side-width", "320") + "px")

    const tabs = document.createElement("div")
    tabs.className = "nk-lib-tabs"
    const body = document.createElement("div")
    body.className = "nk-lib-body"
    for (const [id] of TABS) {
      const pane = document.createElement("div")
      pane.className = "nk-lib-pane"
      pane.dataset.pane = id
      if (id === "news") pane.dataset.empty = T("newsOnHome") // drawn by CSS while the block is not here
      body.append(pane)
    }

    const pick = id => {
      for (const t of tabs.querySelectorAll(".nk-lib-tab")) t.classList.toggle("active", t.dataset.tab === id)
      body.dataset.tab = id
      save("tab", id)
      renderFriends()
    }
    for (const [id, name] of TABS) {
      const t = document.createElement("button")
      t.className = "nk-lib-tab"
      t.dataset.tab = id
      t.textContent = name
      t.addEventListener("click", () => pick(id))
      tabs.append(t)
    }
    side.nkPick = pick
    pick(load("tab", "news"))

    const r = rail("right", "left", T("showPanel"))
    r.classList.add("nk-lib-rail-right")
    const expandBtn = r.querySelector(".nk-lib-toggle")
    bindTip(expandBtn, T("showPanel"))
    const sep1 = el("div", "nk-lib-rail-sep")
    const dock = el("div", "nk-lib-rail-friends")
    dock.addEventListener("scroll", hideSideTip, { passive: true })
    const bottom = el("div", "nk-lib-rail-bottom")
    const sep2 = el("div", "nk-lib-rail-sep")
    const newsBtn = el("button", "nk-lib-rail-news")
    newsBtn.type = "button"
    bindTip(newsBtn, T("news"))
    newsBtn.addEventListener("click", event => {
      event.stopPropagation()
      hideSideTip()
      setOff("right", false)
      pick("news")
      renderFriends()
    })
    bottom.append(sep2, expandBtn)
    r.replaceChildren(newsBtn, sep1, dock, bottom)
    side.append(r, tabs, body)
    return side
  }

  const buildSplit = side => {
    const split = document.createElement("div")
    split.className = "nk-lib-split"
    split.addEventListener("pointerdown", event => {
      if (event.button !== 0) return
      event.preventDefault()
      split.setPointerCapture(event.pointerId)
      root.classList.add("nk-lib-resizing")
      const startX = event.clientX
      const startW = side.getBoundingClientRect().width
      const max = () => Math.max(MIN_SIDE, side.parentElement.getBoundingClientRect().width / 2)
      let width = startW
      let lastX = startX
      let rafId = 0
      let closing = false
      const applyFrame = () => {
        rafId = 0
        const dir = root.classList.contains("nk-lib-swapped") ? 1 : -1
        const raw = startW + (lastX - startX) * dir
        // Dragged well past the minimum: the panel folds on release
        closing = raw < MIN_SIDE - CLOSE_AT
        side.classList.toggle("nk-lib-closing", closing)
        width = Math.round(Math.min(max(), Math.max(MIN_SIDE, raw)))
        side.style.setProperty("width", width + "px", "important")
        side.style.setProperty("flex", `0 0 ${width}px`, "important")
      }
      const move = e => {
        lastX = e.clientX
        if (!rafId) rafId = requestAnimationFrame(applyFrame)
      }
      const up = () => {
        if (rafId) { cancelAnimationFrame(rafId); rafId = 0 }
        split.removeEventListener("pointermove", move)
        root.classList.remove("nk-lib-resizing")
        side.classList.remove("nk-lib-closing")
        side.style.removeProperty("width")
        side.style.removeProperty("flex")
        if (closing) {
          side.style.setProperty("--nk-lib-side-width", startW + "px")
          setOff("right", true)
        } else {
          side.style.setProperty("--nk-lib-side-width", width + "px")
          save("side-width", width)
        }
      }
      split.addEventListener("pointermove", move)
      split.addEventListener("pointerup", up, { once: true })
      split.addEventListener("pointercancel", up, { once: true })
    })
    return split
  }

  // News: Steam's What's New block lives in the panel. React still owns it, so its old parent
  // gets removeChild/insertBefore that know about the move
  const NEWS = "._17uEBe5Ri8TMsnfELvs8-N"

  // News cards: date plaque ("Yesterday · October 21"), the whole card opens the event (even when React unmounted it)
  const DATE = new Intl.DateTimeFormat(document.documentElement.lang || navigator.language, { day: "numeric", month: "long" })
  const newsMeta = new WeakMap()
  const eventOf = cap => {
    const key = Object.keys(cap).find(k => k.startsWith("__reactFiber"))
    if (!key) return null
    for (let f = cap[key], i = 0; f && i < 8; f = f.return, i++) if (f.memoizedProps?.event) return f.memoizedProps.event
    return null
  }
  const appIdOf = cap => {
    const saved = newsMeta.get(cap)
    if (saved?.appid) return saved.appid
    const icon = cap.querySelector('img[src*="/assets/"]')
    return icon?.src?.match(/\/assets\/(\d+)\//)?.[1] || null
  }
  const decorateNews = pane => {
    const sb = pane.querySelector(".HeaderPageControls .SettingsButton")
    if (sb && !sb.dataset.nkLabel) sb.dataset.nkLabel = T("settings")
    for (const cap of pane.querySelectorAll(".PartnerEventRowCapsule")) {
      const ev = eventOf(cap)
      if (ev && !newsMeta.has(cap)) {
        const appid = ev.appid || ev.appID || cap.querySelector('img[src*="/assets/"]')?.src?.match(/\/assets\/(\d+)\//)?.[1]
        const gid = ev.GID || ev.gid || ev.AnnouncementGID || ""
        newsMeta.set(cap, { appid, gid, startTime: ev.startTime })
      }
      if (cap.querySelector(":scope > .nk-news-date")) continue
      const start = ev?.startTime
      const when = cap.querySelector(".EventTime")?.textContent.trim()
      // Today / yesterday: Steam's word is enough, no number
      const day = start && new Date(start * 1000).setHours(0, 0, 0, 0)
      const today = new Date().setHours(0, 0, 0, 0)
      const recent = day && day <= today && day >= today - 86400000
      const plaque = el("div", "nk-news-date", [when, start && !recent && DATE.format(start * 1000)].filter(Boolean).join(" · "))
      cap.prepend(plaque)
    }
  }
  const openNews = event => {
    if (event.target.closest(".elUsDdX4Q6k-, .tD7OLdyQtjY-, .SettingsButton")) return
    const cap = event.target.closest(".PartnerEventRowCapsule")
    if (!cap) return
    const hasFiber = Object.keys(cap).some(k => k.startsWith("__reactFiber"))
    if (hasFiber) {
      if (event.target.closest(".GameIconAndName, .PartnerEventRowCapsule_MainImageContainer")) return
      cap.querySelector(".PartnerEventRowCapsule_MainImageContainer")?.click()
      return
    }
    // React unmounted when navigating off Library Home: fall back to SteamUIStore.Navigate
    const appid = appIdOf(cap)
    if (!appid) return
    const nav = window.opener?.SteamUIStore?.Navigate || window.SteamUIStore?.Navigate
    if (event.target.closest(".GameIconAndName")) {
      if (nav) nav(`/library/app/${appid}`)
      return
    }
    const meta = newsMeta.get(cap)
    if (meta?.gid && window.opener?.SteamClient?.System?.OpenInSystemBrowser) {
      window.opener.SteamClient.System.OpenInSystemBrowser(`https://store.steampowered.com/news/app/${appid}/view/${meta.gid}`)
    } else if (nav) {
      nav(`/library/app/${appid}`)
    }
  }

  const adoptNews = () => {
    const pane = side?.querySelector('[data-pane="news"]')
    const news = document.querySelector(`${NEWS}:not(.nk-lib-pane > *)`)
    if (!pane || !news) return
    const home = news.parentElement
    if (!home.nkPatched) {
      home.nkPatched = true
      const remove = home.removeChild, insert = home.insertBefore
      home.removeChild = function (child) {
        if (child.nkMoved) { child.remove(); return child }
        return remove.call(this, child)
      }
      home.insertBefore = function (node, ref) {
        return insert.call(this, node, ref?.nkMoved ? null : ref)
      }
    }
    news.nkMoved = true
    pane.replaceChildren(news)
  }
  // Steam just started, no news cards yet: skeleton cards of their size (Skeleton.css), after Steam's block when it is
  // there. After a while a panel with no news shows its own text
  const STARTED = Date.now()
  const SKELETON_FOR = 8000 // ms
  const newsSkeleton = pane => {
    const want = !pane.querySelector(".PartnerEventRowCapsule") && Date.now() - STARTED < SKELETON_FOR
    let skeleton = pane.querySelector(":scope > .nk-news-skeleton")
    if (!want) { skeleton?.remove(); return }
    if (skeleton) { if (skeleton !== pane.lastElementChild) pane.append(skeleton); return }
    skeleton = el("div", "nk-news-skeleton")
    for (let i = 0; i < 3; i++) {
      const card = el("div", "nk-news-skeleton-card")
      card.append(el("div", "nk-news-skeleton-art nk-skeleton"), el("div", "nk-news-skeleton-line nk-skeleton"),
        el("div", "nk-news-skeleton-line nk-skeleton"), el("div", "nk-news-skeleton-line nk-news-skeleton-short nk-skeleton"))
      skeleton.append(card)
    }
    pane.append(skeleton)
  }
  setTimeout(() => queue(), SKELETON_FOR + 100) // the skeleton goes even if nothing else changes

  const watchNews = () => {
    const pane = side?.querySelector('[data-pane="news"]')
    if (!pane) return
    decorateNews(pane)
    newsSkeleton(pane)
    if (!pane.nkClick) { pane.nkClick = true; pane.addEventListener("click", openNews) }
  }

  // Friends: only friends in a game, grouped by game
  const friendStore = () => window.opener?.g_FriendsUIApp?.FriendStore

  let friendsKey = ""
  const collapsed = new Set((() => { try { return JSON.parse(load("collapsed", "[]")) } catch { return [] } })())
  const fold = id => {
    collapsed.has(id) ? collapsed.delete(id) : collapsed.add(id)
    save("collapsed", JSON.stringify([...collapsed]))
    friendsKey = ""
    renderFriends()
  }
  const el = (tag, cls, text) => {
    const e = document.createElement(tag)
    if (cls) e.className = cls
    if (text != null) e.textContent = text
    return e
  }
  const header = (cls, id, icon, name, count) => {
    const h = el("div", cls + (collapsed.has(id) ? " collapsed" : ""))
    if (icon) h.append(Object.assign(el("img"), { src: icon }))
    h.append(el("span", "nk-lib-group-name", name), el("span", "nk-lib-count", `· ${count}`))
    h.addEventListener("click", () => fold(id))
    return h
  }
  const rightRailMax = dock => {
    const r = dock.closest(".nk-lib-rail-right")
    if (!r || !r.clientHeight) return 8
    const gap = 8 // rail flex gap
    const topBtn = r.querySelector(".nk-lib-rail-news")?.offsetHeight || 32
    const seps = r.querySelectorAll(".nk-lib-rail-sep")
    const sep1 = seps[0]?.offsetHeight || 1
    const bottom = r.querySelector(".nk-lib-rail-bottom")?.offsetHeight || 41
    const available = r.clientHeight - 16 - (topBtn + gap + sep1 + gap) - (bottom + gap)
    if (available <= 0) return 1
    return Math.max(1, Math.floor((available + 4) / 36)) // 32px plaque + 4px gap
  }
  const renderRightRail = () => {
    const dock = side?.querySelector(".nk-lib-rail-friends")
    if (!dock) return
    const store = friendStore()
    const ids = store?.m_FriendGroupStore?.ingame_group?.m_setMembers
    if (!ids) return
    const inGame = [...ids].map(id => store.m_mapPlayerCache.get(id)).filter(f => f?.persona)
    const fitAll = rightRailMax(dock)
    // Reserve 28px (24px "+N" button + 4px gap) only when not all friends fit
    const MAX = inGame.length <= fitAll ? inGame.length : Math.max(1, fitAll - 1)
    const key = `${MAX}:${inGame.length}#` + inGame.map(f => `${f.accountid}:${f.persona?.avatar_url_full || f.persona?.avatar_url || ""}:${f.persona?.m_ePersonaState || ""}`).join("|")
    if (dock.dataset.nkKey === key) return
    dock.dataset.nkKey = key
    const shown = inGame.slice(0, MAX)
    const nodes = shown.map(f => {
      const btn = el("button", "nk-lib-rail-av")
      btn.type = "button"
      const url = f.persona?.avatar_url_full || f.persona?.avatar_url_medium || f.persona?.avatar_url
      if (url) {
        const img = el("img")
        img.src = url
        img.draggable = false
        btn.append(img)
      } else {
        btn.textContent = (f.display_name || "?")[0].toUpperCase()
      }
      const dot = el("span", "nk-lib-rail-dot")
      const state = f.persona?.m_ePersonaState
      if (state === 3 || state === 4 || f.persona?.is_awayOrSnooze) {
        btn.classList.add("afk")
        dot.classList.add("afk")
      }
      btn.append(dot)
      btn.addEventListener("mouseenter", event => {
        const h = hover(f)
        if (h) h.Show(event, HOVER_CONTEXT)
        else friendsListHover(f, event, "onMouseEnter")
      })
      btn.addEventListener("mouseleave", event => {
        const h = hover(f)
        if (h) h.Hide(event)
        else friendsListHover(f, event, "onMouseLeave")
      })
      btn.addEventListener("click", event => {
        event.stopPropagation()
        openChat(f)
      })
      btn.addEventListener("contextmenu", event => {
        event.preventDefault()
        event.stopPropagation()
        const h = hover(f)
        if (h) h.OnContextMenu(HOVER_CONTEXT, event)
        else friendsListHover(f, event, "onContextMenu")
        trimMenu()
      })
      return btn
    })
    if (inGame.length > MAX) {
      const more = el("button", "nk-lib-rail-more", `+${inGame.length - MAX}`)
      more.type = "button"
      bindTip(more, T("friends"))
      more.addEventListener("click", event => {
        event.stopPropagation()
        hideSideTip()
        setOff("right", false)
        side?.nkPick?.("friends")
        renderFriends()
      })
      nodes.push(more)
    }
    dock.replaceChildren(...nodes)
  }

  // Mini profile and right-click menu: Steam's own hover store (the one of the friends list)
  let hoverStore
  const hover = f => {
    if (hoverStore === undefined) {
      hoverStore = null
      try {
        let req
        window.opener.webpackChunksteamui.push([[Symbol("nk")], {}, r => { req = r }])
        const id = Object.keys(req.m).find(id => /FriendHoverStore=/.test(req.m[id].toString()))
        const ui = Object.values(req(id)).find(v => v && typeof v === "object" && "FriendHoverStore" in v)
        hoverStore = ui?.FriendHoverStore ?? null
      } catch {}
    }
    return hoverStore?.GetHover(f)
  }
  const HOVER_CONTEXT = { chatContext: "friendslist" }
  // Steam's own way, as the friends list does it (steam://friends/message did nothing)
  const openChat = f => f.OpenChatDialog?.({ m_unPID: 0, m_nBrowserID: -1, m_eUIMode: 7 })

  // Friend menu: no "Send Message" / voice chat (the row has its chat button)
  const MENU_SKIP = ["#Friend_Menu_SendMessage", "#Friend_Menu_StartVoiceChat", "#Friend_Menu_StopVoiceChat"]
  const localize = token => {
    for (const win of [window, window.opener]) {
      try {
        const text = win?.LocalizationManager?.LocalizeString(token)
        if (text && !text.startsWith("#")) return text
      } catch {}
    }
  }
  const trimMenu = () => {
    const skip = new Set(MENU_SKIP.map(localize).filter(Boolean))
    let tries = 0
    const run = () => {
      const menu = document.querySelector(".contextMenu.visible .contextMenuContents")
      if (!menu) return ++tries < 20 && requestAnimationFrame(run)
      for (const item of menu.children) if (skip.has(item.textContent.trim())) item.style.display = "none"
      // A divider left at the top goes too
      const first = [...menu.children].find(c => c.style.display !== "none")
      if (first && !first.textContent.trim()) first.style.display = "none"
    }
    requestAnimationFrame(run)
  }

  // Native Steam mini-profile via the open Friends List popup when webpackChunksteamui is unavailable (Vite build)
  const friendIdOf = row => {
    // Check .friend / .avatarHolder inside .favoriteElement first (closest fiber to friend prop)
    const anchors = [row.querySelector(".friend"), row.querySelector(".avatarHolder"), row].filter(Boolean)
    for (const anchor of anchors) {
      const fk = Object.keys(anchor).find(x => x.startsWith("__reactFiber"))
      if (!fk) continue
      for (let n = anchor[fk], i = 0; n && i < 16; n = n.return, i++) {
        if (n.memoizedProps?.friend?.accountid) return n.memoizedProps.friend.accountid
      }
    }
    return null
  }
  const friendsListHover = (f, event, handler) => {
    const accountid = f?.accountid
    if (!accountid) return false
    const fl = [...(window.opener?.g_PopupManager?.GetPopups?.() || [])]
      .find(p => /friendslist|Список друзей|Friends List/i.test(`${p.m_strName || ""} ${p.m_popup?.document?.title || ""}`))
    const doc = fl?.m_popup?.document
    if (!doc) return false
    for (const row of doc.querySelectorAll(".friend, .favoriteElement")) {
      const hoverEl = row.classList.contains("favoriteElement") ? row : (row.querySelector(".avatarHolder") || row)
      const pk = Object.keys(hoverEl).find(x => x.startsWith("__reactProps"))
      if (!pk || typeof hoverEl[pk]?.[handler] !== "function") continue
      if (friendIdOf(row) !== accountid) continue
      const target = event.currentTarget
      const win = target.ownerDocument?.defaultView || window
      const nativeEvent = {
        view: win,
        target,
        currentTarget: target,
        clientX: event.clientX,
        clientY: event.clientY,
      }
      try {
        hoverEl[pk][handler]({
          view: win,
          currentTarget: target,
          target,
          nativeEvent,
          clientX: event.clientX,
          clientY: event.clientY,
          preventDefault() {},
          stopPropagation() {},
        })
      } catch {}
      return true
    }
    return false
  }

  // Avatar in Steam's markup: Legacy / Modern status indicator options style it
  const avatarOf = f => {
    const state = [f.persona.is_ingame && "ingame", f.persona.is_online && "online", f.persona.is_awayOrSnooze && "awayOrSnooze"].filter(Boolean).join(" ")
    const holder = el("div", `nibodjvvrm86uCfnnAn4g avatarHolder no-drag Medium nk-lib-avatar ${state}`)
    holder.append(el("div", "_3xUpb5DWXPFNcHHIcv-9pe avatarStatus right"), Object.assign(el("img", "_3h-QRJGxnVOIExtHD1R0f2 avatar"), { src: f.persona.avatar_url_medium, draggable: false }))
    const attachFrame = (checkConnected) => {
      if ((checkConnected && !holder.isConnected) || holder.querySelector(":scope > .avatarFrame, :scope > .nk-lib-avatar-frame")) return
      const frameUrl = f.miniProfileData?.m_communityData?.avatar_frame
      if (!frameUrl) return
      const frame = el("div", "avatarFrame nk-lib-avatar-frame")
      frame.append(Object.assign(el("img", "avatarFrameImg"), { src: frameUrl, draggable: false }))
      holder.append(frame)
    }
    if (f.miniProfileData?.m_communityData?.avatar_frame) {
      attachFrame(false)
    } else if (typeof f.miniProfileData?.EnsureCommunityDataLoaded === "function") {
      try {
        const res = f.miniProfileData.EnsureCommunityDataLoaded()
        if (res?.then) res.then(() => requestAnimationFrame(() => attachFrame(true))).catch(() => {})
        else requestAnimationFrame(() => attachFrame(true))
      } catch {}
    }
    holder.addEventListener("mouseenter", event => {
      const h = hover(f)
      if (h) h.Show(event, HOVER_CONTEXT)
      else friendsListHover(f, event, "onMouseEnter")
    })
    holder.addEventListener("mouseleave", event => {
      const h = hover(f)
      if (h) h.Hide(event)
      else friendsListHover(f, event, "onMouseLeave")
    })
    holder.addEventListener("click", event => {
      event.stopPropagation()
      const url = f.GetCommunityProfileURL?.()
      if (url) window.opener?.SteamClient?.URL?.ExecuteSteamURL?.(`steam://openurl/${url}`)
    })
    return holder
  }

  // Same joinability check & URL logic as Friends List.js (Steam's is_in_joinable_game is true even with empty lobby id)
  const STEAM_ID64_BASE = 76561197960265728n
  const isJoinable = f => {
    const persona = f?.persona
    if (!persona?.is_ingame || !persona.m_unGamePlayedAppID) return false
    const lobby = persona.m_game_lobby_id
    return !!persona.has_joinable_game_flag || (!!lobby && lobby !== "0") || !!persona.has_server_ip
  }
  const joinUrl = f => {
    const persona = f?.persona
    const app = persona?.m_unGamePlayedAppID
    if (!app) return null
    const lobby = persona.m_game_lobby_id && persona.m_game_lobby_id !== "0" ? persona.m_game_lobby_id : null
    const connect = persona.connect_string
    const sid = f.steamid64 || f.m_steamid?.ConvertTo64BitString?.() || (f.accountid ? String(STEAM_ID64_BASE + BigInt(f.accountid)) : "")
    if (!sid) return null
    if (lobby) return `steam://joinlobby/${app}/${lobby}/${sid}`
    if (persona.has_joinable_game_flag && !connect?.length) return null
    return `steam://rungame/${app}/${sid}` + (connect !== undefined ? "/" + encodeURIComponent(connect) : "")
  }
  const joinGame = (f, event) => {
    const url = joinUrl(f)
    const sc = window.opener?.SteamClient || window.SteamClient
    if (url && sc?.URL?.ExecuteSteamURL) {
      sc.URL.ExecuteSteamURL(url)
      return
    }
    const h = hover(f)
    if (h) h.OnContextMenu(HOVER_CONTEXT, event)
    else friendsListHover(f, event, "onContextMenu")
  }
  const friendRow = f => {
    const row = el("div", "nk-lib-friend ingame" + (f.persona.is_awayOrSnooze ? " awayOrSnooze away" : ""))
    const text = el("div", "nk-lib-friend-text")
    text.append(el("div", "nk-lib-friend-name", f.display_name))
    if (f.current_game_rich_presence) text.append(el("div", "nk-lib-friend-status", f.current_game_rich_presence))
    const actions = el("div", "nk-lib-friend-actions")
    if (isJoinable(f)) {
      const join = el("button", "nk-lib-join")
      join.type = "button"
      join.title = localize("#Friend_Menu_JoinFriendGame") || "Join Game"
      join.addEventListener("click", event => { event.stopPropagation(); joinGame(f, event) })
      actions.append(join)
    }
    const chat = el("button", "nk-lib-chat")
    chat.type = "button"
    chat.title = T("chat")
    chat.addEventListener("click", event => { event.stopPropagation(); openChat(f) })
    actions.append(chat)
    row.append(avatarOf(f), text, actions)
    row.addEventListener("dblclick", () => openChat(f)) // as in the friends list
    row.addEventListener("contextmenu", event => {
      event.preventDefault()
      const h = hover(f)
      if (h) h.OnContextMenu(HOVER_CONTEXT, event)
      else friendsListHover(f, event, "onContextMenu")
      trimMenu()
    })
    return row
  }

  // Filters of the Friends tab: chips (one at a time, remembered) and a search by nickname or game
  const FRIEND_FILTERS = [
    ["all", () => true],
    ["myGames", f => {
      const ov = window.opener?.appStore?.GetAppOverviewByAppID(f.persona.m_unGamePlayedAppID)
      return !!ov && (typeof ov.BIsOwned === "function" ? ov.BIsOwned() : true)
    }],
    ["joinable", isJoinable],
  ]
  // Tooltip of the filter buttons, as the tooltips of Steam
  let sideTip
  const showSideTip = target => {
    if (!sideTip) {
      sideTip = el("div")
      sideTip.id = "nk-side-tip"
      document.body.append(sideTip)
    }
    sideTip.textContent = target.dataset.tip
    const box = target.getBoundingClientRect()
    const width = sideTip.offsetWidth
    const height = sideTip.offsetHeight
    if (target.closest?.(".nk-lib-rail-right")) {
      const onLeft = document.documentElement.classList.contains("nk-lib-swapped") || (box.left + box.width / 2 < innerWidth / 2)
      const left = onLeft
        ? Math.round(Math.min(box.right + 8, innerWidth - width - 8))
        : Math.round(Math.max(8, box.left - width - 8))
      sideTip.style.left = `${left}px`
      sideTip.style.top = `${Math.round(Math.max(8, Math.min(box.top + box.height / 2 - height / 2, innerHeight - height - 8)))}px`
    } else {
      sideTip.style.left = `${Math.round(Math.max(8, Math.min(box.left + box.width / 2 - width / 2, innerWidth - width - 8)))}px`
      sideTip.style.top = `${Math.round(box.bottom + 8)}px`
    }
    sideTip.setAttribute("data-shown", "")
  }
  const hideSideTip = () => sideTip?.removeAttribute("data-shown")
  const bindTip = (node, text) => {
    if (!node) return
    node.dataset.tip = text
    node.removeAttribute("title")
    node.addEventListener("mouseenter", () => showSideTip(node))
    node.addEventListener("mouseleave", hideSideTip)
    node.addEventListener("click", hideSideTip)
  }
  let friendFilter = load("friends-filter", "all")
  let friendQuery = ""
  const friendsBar = pane => {
    let bar = pane.querySelector(":scope > .nk-lib-friends-bar")
    if (bar) return pane.querySelector(":scope > .nk-lib-friends-list")
    bar = el("div", "nk-lib-friends-bar")
    const chips = el("div", "nk-lib-friends-chips")
    const names = { all: "friendsAll", myGames: "friendsMyGames", joinable: "friendsJoinable" }
    for (const [id] of FRIEND_FILTERS) {
      // An icon button, its name in the tooltip
      const c = el("button", "nk-lib-friends-chip")
      c.dataset.filter = id
      c.dataset.tip = T(names[id])
      c.addEventListener("mouseenter", () => showSideTip(c))
      c.addEventListener("mouseleave", hideSideTip)
      c.classList.toggle("active", id === friendFilter)
      c.addEventListener("click", () => {
        friendFilter = id
        save("friends-filter", id)
        for (const other of chips.children) other.classList.toggle("active", other === c)
        friendsKey = ""
        renderFriends()
      })
      chips.append(c)
    }
    const search = el("input", "nk-lib-friends-search")
    search.type = "text"
    search.placeholder = T("search")
    search.addEventListener("input", () => {
      friendQuery = search.value.trim().toLowerCase()
      friendsKey = ""
      renderFriends()
    })
    bar.append(chips, search)
    const listBox = el("div", "nk-lib-friends-list")
    pane.replaceChildren(bar, listBox)
    return listBox
  }

  function renderFriends() {
    renderRightRail()
    const tabPane = side?.querySelector('[data-pane="friends"]')
    if (!tabPane || root.classList.contains("nk-lib-right-off") || side.querySelector(".nk-lib-body").dataset.tab !== "friends") return
    const pane = friendsBar(tabPane)
    const store = friendStore()
    const ids = store?.m_FriendGroupStore?.ingame_group?.m_setMembers ?? []
    const test = FRIEND_FILTERS.find(([id]) => id === friendFilter)?.[1] ?? (() => true)
    const members = [...ids].map(id => store.m_mapPlayerCache.get(id)).filter(f => f?.persona)
      .filter(test)
      .filter(f => !friendQuery || `${f.display_name} ${f.current_game_name}`.toLowerCase().includes(friendQuery))
    const games = new Map()
    for (const f of members) {
      const id = String(f.persona.m_gameid || f.current_game_name)
      if (!games.has(id)) games.set(id, { id, name: f.current_game_name, icon: f.current_game_icon_url, friends: [] })
      games.get(id).friends.push(f)
    }
    const list = [...games.values()].sort((a, b) => b.friends.length - a.friends.length || String(a.name).localeCompare(b.name))
    const key = friendFilter + "#" + friendQuery + "#" + [...collapsed].join() + "#" + list.map(g => g.name + g.friends.map(f => f.accountid + f.display_name + f.current_game_rich_presence + f.persona.avatar_url_medium + f.persona.is_awayOrSnooze + (isJoinable(f) ? "J" : "")).join()).join("|")
    if (key === friendsKey) return
    friendsKey = key

    // Steam just started, the friends are not loaded yet: skeleton cards (Skeleton.css), looked at again soon
    if (!list.length && !store?.m_mapPlayerCache?.size && Date.now() - STARTED < SKELETON_FOR) {
      friendsKey = ""
      if (!pane.querySelector(".nk-friends-skeleton")) pane.replaceChildren(...[2, 1].map(count => {
        const card = el("div", "nk-lib-game nk-friends-skeleton")
        card.append(el("div", "nk-friends-skeleton-head nk-skeleton"))
        for (let i = 0; i < count; i++) {
          const row = el("div", "nk-friends-skeleton-row")
          row.append(el("div", "nk-friends-skeleton-avatar nk-skeleton"), el("div", "nk-friends-skeleton-line nk-skeleton"))
          card.append(row)
        }
        return card
      }))
      setTimeout(renderFriends, 500)
      return
    }
    if (!list.length) return pane.replaceChildren(el("div", "nk-lib-empty", T("noFriendsInGame")))
    // Every game on its own card, as the game groups of the friends list
    pane.replaceChildren(...list.map(game => {
      const card = el("div", "nk-lib-game")
      card.append(header("nk-lib-game-head", "game:" + game.id, game.icon, game.name, game.friends.length))
      if (!collapsed.has("game:" + game.id)) card.append(...game.friends.map(friendRow))
      return card
    }))
  }
  setInterval(renderFriends, 5000)
  addEventListener("resize", () => renderRightRail())

  // Tabs of the right panel by the option "Library Side Panel" (--nk-lib-side-tabs: both / news / friends / none)
  const sideTabs = () => NEVKO_OPTION("--nk-lib-side-tabs", "both")

  let side, split
  const mount = () => {
    const container = document.querySelector(CONTAINER)
    if (!container) return
    keepLeftWidth()

    const left = container.querySelector(`:scope > ${LEFT}`)
    if (left && !left.querySelector(":scope > .nk-lib-rail")) left.append(rail("left", "right", T("showGameList")))

    const tabsSetting = sideTabs()
    if (root.dataset.nkSideTabs !== tabsSetting) root.dataset.nkSideTabs = tabsSetting
    if (tabsSetting === "none") {
      split?.remove()
      side?.remove()
      return
    }

    const main = container.querySelector(`:scope > ${MAIN}`)
    if (!main) return
    if (!side) { side = buildSide(); queueMicrotask(renderFriends) }
    split ??= buildSplit(side)
    if (side.parentElement !== container || main.nextElementSibling !== split) main.after(split, side)
    // One tab left: it is the open one
    const body = side.querySelector(".nk-lib-body")
    if (tabsSetting !== "both" && body.dataset.tab !== tabsSetting) side.nkPick(tabsSetting)
    adoptNews()
    watchNews()
  }

  let queued = false
  const queue = () => {
    if (queued) return
    queued = true
    requestAnimationFrame(() => { queued = false; mount() })
  }
  // Sync Left <-> Right panel swap & active side tab with Library Home preview
  const applySwapped = () => {
    try { root.classList.toggle("nk-lib-swapped", localStorage.getItem("nk-lhp-swapped") === "1") } catch {}
  }
  applySwapped()
  window.addEventListener("nk-lib-swap-change", event => {
    root.classList.toggle("nk-lib-swapped", !!event.detail?.swapped)
  })
  window.addEventListener("nk-lib-tab-change", event => {
    const tab = event.detail?.tab
    if (side?.nkPick && (tab === "news" || tab === "friends")) side.nkPick(tab)
  })

  new MutationObserver(queue).observe(document.body, { childList: true, subtree: true })
  mount()
})
