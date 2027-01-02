// Game page: the banner's height for Game Page.css (--nk-gp-banner) - the stats and the logo are placed by it

;(() => {
  "use strict"

  const BANNER = ".tBc3IiNaaho-"
  const root = document.documentElement
  let watched = null
  const resize = new ResizeObserver(([entry]) => {
    const height = Math.round(entry.contentRect.height)
    if (height) root.style.setProperty("--nk-gp-banner", height + "px")
    fitLinks()
    placeScrollTop()
    placeCopy()
  })

  // Links under the banner: each one marked by what it opens (data-nk-link), for its icon in Game Page.css - by Steam's
  // own link name or address, so in any language. Its name also goes to the tooltip (option Game Page Links: Icons)
  const LINK = ".DgVQapkBmhAW6oPY5rPZo ._7k4qmaN8SUMvv6u-L81uk"
  const LINK_KINDS = {
    GameHub: "hub", GameHubDiscussions: "discussions", GameHubGuides: "guides", SteamWorkshopPage: "workshop",
    CommunityMarketApp: "market", HelpAppPage: "support",
  }
  const linkKind = ({ link, url }) => {
    if (LINK_KINDS[link]) return LINK_KINDS[link]
    if (/\/dlc\//.test(url)) return "dlc"
    if (/points/i.test(url)) return "points"
    if (/\/news\b|\/announcements?\b/.test(url)) return "news"
    if (/store\.steampowered\.com\/app\//.test(url)) return "store"
    return ""
  }
  const markLinks = () => {
    for (const item of document.querySelectorAll(LINK)) {
      const key = Object.keys(item).find(k => k.startsWith("__reactFiber"))
      let props = null
      for (let f = item[key], i = 0; f && i < 4 && !props; f = f.return, i++) {
        if (f.memoizedProps?.label) props = f.memoizedProps
      }
      if (!props) continue
      // Steam may give an item another link on the next game: checked every time
      const kind = linkKind(props)
      if (item.dataset.nkLink !== kind) item.dataset.nkLink = kind
      if (item.title !== props.label) item.title = props.label
    }
  }

  // Too many links for one line: the second one fell out of the plaque under the page. The last ones go into a menu of
  // a button "More" (Game Page.css: .nk-gp-more): Steam's own, so it is the theme's menu and follows Menu Rendering.
  // Each of its items clicks its hidden link. The check is in one frame: nothing blinks
  const LINKS_SECTION = "._3-V8vjmrwuJM6Ws3tsjFJj"
  const LINK_BUTTON = "_1b6LYWVijW-9E4YV0keDWZ"
  let menuParts
  const steamMenu = () => {
    if (menuParts) return menuParts
    const shared = window.opener
    let req
    try { shared.webpackChunksteamui.push([[Symbol("nk-gp-more")], {}, r => { req = r }]) } catch {}
    if (!req?.m) return null
    const parts = {}
    for (const [id, factory] of Object.entries(req.m)) {
      const source = factory.toString()
      const hasShow = source.includes("GetContextMenuManagerFromWindow"), hasMenu = source.includes("contextMenuItem")
      if (!hasShow && !hasMenu) continue
      let exports
      try { exports = req(id) } catch { continue }
      for (const value of Object.values(exports || {})) {
        if (typeof value !== "function") continue
        const text = value.toString()
        if (text.includes("GetContextMenuManagerFromWindow") && text.includes("preventDefault")) parts.show = value
        else if (["OnClick", "OnOKButton", "OnMouseEnter"].every(name => Object.hasOwn(value.prototype || {}, name))) parts.Item = value
        else if (text.includes("labelId:")) parts.Menu = value
      }
    }
    if (parts.show && parts.Item && parts.Menu) menuParts = { ...parts, React: shared.SP_REACT }
    return menuParts
  }
  const MORE_MENU_ID = "nk-gp-more-menu"
  const closeMoreMenu = () => {
    document.getElementById(MORE_MENU_ID)?.remove()
    document.querySelector(".nk-gp-more.nk-open")?.classList.remove("nk-open")
  }
  addEventListener("mousedown", event => {
    if (!event.target.closest?.(`#${MORE_MENU_ID}, .nk-gp-more`)) closeMoreMenu()
  }, true)
  addEventListener("wheel", closeMoreMenu, { passive: true })

  const openMoreFallback = (more, button, links) => {
    const wasOpen = more.classList.contains("nk-open")
    closeMoreMenu()
    if (wasOpen || !links.length) return
    const menu = document.createElement("div")
    menu.id = MORE_MENU_ID
    menu.className = "PP7LM0Ow1K5qkR8WElLpt visible ready nk-gp-more-menu"
    const contents = document.createElement("div")
    contents.className = "_2EstNjFIIZm_WUSKm5Wt7n contextMenuContents"
    for (const link of links) {
      const label = link.title || link.textContent.trim()
      const row = document.createElement("div")
      row.className = "_1n7Wloe5jZ6fSuvV18NNWI contextMenuItem"
      row.setAttribute("role", "menuitem")
      const innerBtn = link.querySelector("." + LINK_BUTTON)
      if (innerBtn) {
        const before = getComputedStyle(innerBtn, "::before")
        if (before.display !== "none" && before.webkitMaskImage !== "none") {
          const icon = document.createElement("span")
          icon.style.cssText = `flex:none;width:16px;height:16px;background:currentColor;-webkit-mask:${before.webkitMaskImage} center / contain no-repeat;`
          row.append(icon)
        }
      }
      row.append(document.createTextNode(label))
      row.addEventListener("click", () => {
        closeMoreMenu()
        innerBtn?.click()
      })
      contents.append(row)
    }
    menu.append(contents)
    document.body.append(menu)
    more.classList.add("nk-open")
    const at = button.getBoundingClientRect()
    const mw = menu.offsetWidth || 180
    const mh = menu.offsetHeight || 120
    const left = Math.max(8, Math.min(at.right - mw, innerWidth - mw - 8))
    const top = at.top > mh + 12 ? at.top - mh - 6 : Math.min(at.bottom + 6, innerHeight - mh - 8)
    menu.style.left = `${Math.round(left)}px`
    menu.style.top = `${Math.round(top)}px`
  }

  const openMore = (more, button, list) => {
    const links = [...list.children].filter(link => link.dataset.nkHidden !== undefined)
    const parts = steamMenu()
    if (!parts) return openMoreFallback(more, button, links)
    const { show, Menu, Item, React } = parts
    const instance = show(React.createElement(Menu, { className: "nk-gp-more-menu" }, ...links.map(link => {
      const label = link.title || link.textContent.trim()
      // The icon of the link (none with the option Text). By its full address: a popup menu is another page
      const before = getComputedStyle(link.querySelector("." + LINK_BUTTON), "::before")
      const icon = before.display !== "none" && before.webkitMaskImage !== "none" && React.createElement("span", { style: {
        flex: "none", width: 16, height: 16, background: "currentColor", WebkitMask: before.webkitMaskImage + " center / contain no-repeat",
      } })
      return React.createElement(Item, { key: label, onSelected: () => link.querySelector("." + LINK_BUTTON)?.click() },
        React.createElement("span", { style: { display: "flex", alignItems: "center", gap: 8 } }, icon, label))
    })), button, { bPreferPopTop: true, bOverlapHorizontal: true, bPreferPopLeft: true })
    more.classList.add("nk-open")
    instance?.SetOnHideCallback(() => more.classList.remove("nk-open"))
  }
  const moreOf = list => {
    let more = list.querySelector(":scope > .nk-gp-more")
    if (more) return more
    const label = window.NEVKO_TEXT?.pick(NEVKO_TEXT.gamePageMore) || "More"
    more = document.createElement("div")
    more.className = "_7k4qmaN8SUMvv6u-L81uk nk-gp-more"
    more.dataset.nkLink = "more"
    more.title = label
    const button = document.createElement("div")
    button.className = LINK_BUTTON
    button.append(Object.assign(document.createElement("span"), { textContent: label }))
    button.addEventListener("click", () => openMore(more, button, list))
    more.append(button)
    list.append(more)
    return more
  }

  // Which copy of the game (Steam's line under play, Game Page.css): one button left of the settings, info and favorite
  // buttons, its text in a tooltip. Placed by them: they are elsewhere in each layout
  const COPY_LINE = "._1U7LKpx70kEsz3jJwAFOi- .z8GYwNt_nbBZrf7OVjs-s"
  const placeCopy = () => {
    if (root.classList.contains("nk-gp-scrolled")) return
    const line = document.querySelector(COPY_LINE)
    const host = line?.parentElement
    const buttons = line?.closest("._1U7LKpx70kEsz3jJwAFOi-").querySelector("._1EAxK56o5a9Nieu5HYkJ4k")
    if (!buttons?.offsetWidth || !host.offsetParent) return
    const place = buttons.getBoundingClientRect(), from = host.offsetParent.getBoundingClientRect()
    host.style.setProperty("--nk-gp-copy-left", Math.round(place.left - from.left - 40) + "px")
    host.style.setProperty("--nk-gp-copy-top", Math.round(place.top - from.top) + "px")
    const change = line.querySelector(".ChooseButton")
    if (!change) return
    const text = window.NEVKO_TEXT
    const owner = line.querySelector(".playerName")?.firstChild?.textContent
    const tip = (owner ? (text?.pick(text.gamePageCopyOwner) || "Copy: %s").replace("%s", owner) + "\n" : "")
      + (text?.pick(text.gamePageCopyChange) || "Change copy")
    if (change.dataset.nkTip !== tip) change.dataset.nkTip = tip
  }
  addEventListener("resize", placeCopy)

  let fitted = ""
  const fitLinks = () => {
    const list = document.querySelector(LINKS_SECTION + " .DgVQapkBmhAW6oPY5rPZo")
    if (!list) return
    const items = [...list.children].filter(item => !item.classList.contains("nk-gp-more"))
    if (!items.length) return
    // Measuring forces a layout: only when the links or the width have changed
    const state = list.closest(LINKS_SECTION).offsetWidth + "|" + !!document.querySelector(COPY_LINE) + "|" + items.map(i => i.textContent + i.dataset.nkLink).join()
    if (state === fitted && list.nkFitted) return // a new list on the next game, even with the same links
    fitted = state
    list.nkFitted = true
    const more = moreOf(list)
    more.classList.remove("nk-on")
    for (const item of items) delete item.dataset.nkHidden
    const top = items[0].offsetTop
    if (items.every(item => item.offsetTop === top)) return

    more.classList.add("nk-on")
    const fits = () => more.offsetTop === top && items.every(item => item.dataset.nkHidden !== undefined || item.offsetTop === top)
    for (let i = items.length - 1; i > 0 && !fits(); i--) items[i].dataset.nkHidden = ""
  }

  // Sections under the banner (tiles of Game Page.css): each one marked by what it is (data-nk-section), for the icon
  // of its title - by Steam's own readable class, else by its title in Steam's words
  const SECTION = ".OhSdLYuggDtBcWjYP0j_9 .vzLedtsu3TtTlKLEKzIhH > ._2r4TK4BAuU-J4FuF_O7v_5"
  const SECTION_CLASSES = [
    ["FriendsSection", "friends"], ["DLCSection", "dlc"], ["ScreenshotsSection", "screenshots"],
    ["ActivityFeedContainer", "activity"], ["CommunityContentContainer", "community"],
  ]
  const SECTION_TITLES = [
    ["#AppDetails_SectionTitle_Friends", "friends"],
    ["#AppDetails_SectionTitle_Achievements", "achievements"], ["#AppDetails_SectionTitle_GameNotes", "notes"],
    ["#AppDetails_SectionTitle_TradingCards", "cards"], ["#AppDetails_SectionTitle_Workshop", "workshop"],
    ["#AppDetails_SectionTitle_Media", "screenshots"], ["#AppDetails_SectionTitle_Screenshots", "screenshots"],
    ["#AppDetails_Review_YourReview", "review"],
  ]
  const steamText = token => {
    for (const win of [window, window.opener]) {
      try {
        const text = win?.LocalizationManager?.LocalizeString(token)
        if (text && !text.startsWith("#")) return text
      } catch {}
    }
    return null
  }
  let titles = null
  const sectionKind = section => {
    for (const [cls, kind] of SECTION_CLASSES) if (section.classList.contains(cls)) return kind
    const title = section.querySelector("._3A_c3YHYd4YIjA8Y-olnPl")?.textContent.trim().toLowerCase()
    if (!title) return ""
    // Steam's words may not be loaded yet (a new language): kept only once all of them are here
    const known = titles ?? SECTION_TITLES.map(([token, kind]) => [steamText(token)?.toLowerCase(), kind]).filter(([text]) => text)
    if (known.length === SECTION_TITLES.length) titles = known
    return known.find(([text]) => title.startsWith(text))?.[1] ?? ""
  }
  // Steam builds the last played, the disk space and Steam Cloud alike (.LastPlayed): the first two by their titles in
  // Steam's words, for their icons in Game Page.css
  let statKinds = null
  const markStats = () => {
    const kinds = statKinds ?? new Map([
      [steamText("#AppDetails_SectionTitle_LastLaunched"), "last"],
      [steamText("#AppDetails_SectionTitle_LastPlayed"), "last"], // the same words in Russian, not in English
      [steamText("#AppDetails_SectionTitle_DiskSpaceRequired"), "disk"],
    ])
    if (!kinds.has(null)) statKinds = kinds
    for (const stat of document.querySelectorAll("._1U7LKpx70kEsz3jJwAFOi- .LastPlayed")) {
      const kind = kinds.get(stat.querySelector(".PlayBarLabel")?.textContent) ?? ""
      if ((stat.dataset.nkStat ?? "") !== kind) stat.dataset.nkStat = kind
    }
  }
  // Trading cards in the activity (Game Page.css): each one's name beside its picture, 5 cards at most, then "and N more"
  const CARDS_SHOWN = 5
  const listCards = () => {
    for (const section of document.querySelectorAll(".NEMXhMlqXOCJwfgWlHXhT ._2IS7ZQo16varVLcyuFh4sY")) {
      const cards = [...section.children].filter(card => !card.classList.contains("nk-gp-card-more"))
      for (const card of cards) {
        const title = card.querySelector(".Title")?.textContent.trim() ?? ""
        const name = card.querySelector(":scope > .nk-gp-card-name") ?? card.appendChild(Object.assign(document.createElement("div"), { className: "nk-gp-card-name" }))
        if (name.textContent !== title) name.textContent = title
      }
      let more = section.querySelector(":scope > .nk-gp-card-more")
      if (cards.length <= CARDS_SHOWN) { more?.remove(); continue }
      more ??= section.appendChild(Object.assign(document.createElement("div"), { className: "nk-gp-card-more" }))
      const text = window.NEVKO_TEXT
      const label = (text?.pick(text.gamePageCardsMore) || "and %s more").replace("%s", cards.length - CARDS_SHOWN)
      if (more.textContent !== label) more.textContent = label
    }
  }
  // Groups of the friends (Game Page.css): a short name and the number apart, as data - Steam's own text stays in the tree
  const friendsKind = (group, title) => {
    if (group.classList.contains("InGame")) return "gamePageFriendsNow"
    if (group.classList.contains("Recent")) return "gamePageFriendsRecent"
    const wishlist = ["#AppDetails_FriendsWishlisted", "#AppDetails_FriendsWishlisted_Plural"].some(token => {
      const words = steamText(token)?.split(/%\d\$s/).map(part => part.trim()).sort((a, b) => b.length - a.length)[0]
      return words && title.includes(words)
    })
    return wishlist ? "gamePageFriendsWishlist" : "gamePageFriendsPlayed"
  }
  const markFriends = () => {
    const text = window.NEVKO_TEXT
    if (!text) return
    for (const group of document.querySelectorAll('[data-nk-section="friends"] .Subsection')) {
      const header = group.querySelector(":scope > .SubsectionHeader")
      const title = header?.textContent.trim()
      if (!title) continue
      const label = text.pick(text[friendsKind(group, title)])
      if (!label) continue
      // The number of a group: first or last in Steam's sentence, the game's name may have its own
      const numbers = title.match(/\d+/g) ?? []
      const count = (/^\d/.test(title) ? numbers[0] : numbers.at(-1)) ?? ""
      if (header.dataset.nkLabel !== label) header.dataset.nkLabel = label
      if (header.dataset.nkCount !== count) header.dataset.nkCount = count
    }
  }
  const FRIENDS_MENU_ID = "nk-gp-fmenu"
  const closeFriendsMenu = () => {
    document.getElementById(FRIENDS_MENU_ID)?.remove()
    document.querySelector(".nk-gp-ffilter.nk-open")?.classList.remove("nk-open")
  }
  addEventListener("mousedown", event => {
    if (!event.target.closest?.(`#${FRIENDS_MENU_ID}, .nk-gp-ffilter`)) closeFriendsMenu()
  }, true)
  addEventListener("wheel", closeFriendsMenu, { passive: true })

  const friendsTabs = () => {
    const section = [...document.querySelectorAll('.Ts7QPz3pNsA- [class*="AppDetailsSection"]')]
      .find(s => s.dataset.nkSection === "friends" || s.querySelector(".Subsection .Friends"))
    if (!section) return
    const subs = [...section.querySelectorAll(".Subsection")]
    const header = section.querySelector(".SectionHeader")
    if (!subs.length || !header) {
      section.querySelector(".nk-gp-ffilter")?.remove()
      section.querySelector(".nk-gp-fall-btn")?.remove()
      subs.forEach(s => s.removeAttribute("data-nk-ftab-hidden"))
      return
    }
    const text = window.NEVKO_TEXT
    const FRIEND_KIND_ATTR = {
      gamePageFriendsNow: "now",
      gamePageFriendsRecent: "recent",
      gamePageFriendsPlayed: "played",
      gamePageFriendsWishlist: "wishlist",
    }
    const meta = subs.map((sub, i) => {
      const h = sub.querySelector(":scope > .SubsectionHeader")
      const raw = h?.textContent?.trim() || ""
      const kind = friendsKind(sub, raw)
      const label = h?.dataset.nkLabel || (text && text.pick(text[kind])) || raw.replace(/:\s*\d+\s*$/, "")
      const numbers = raw.match(/\d+/g) ?? []
      const count = h?.dataset.nkCount || (/^\d/.test(raw) ? numbers[0] : numbers.at(-1)) || ""
      const key = `${kind}-${i}`
      const fkind = FRIEND_KIND_ATTR[kind] || "played"
      if (sub.dataset.nkFkind !== fkind) sub.dataset.nkFkind = fkind
      return { sub, label, count, key }
    })

    // Single subsection (e.g. only "Played"): apply redesign + move "All playing friends" into header
    if (subs.length === 1) {
      section.querySelector(".nk-gp-ffilter")?.remove()
      subs[0].removeAttribute("data-nk-ftab-hidden")
      section.setAttribute("data-nk-ftabs", "")
      const allBtn = section.querySelector(".AppDetailsButton")
      if (allBtn) {
        let topBtn = header.querySelector(":scope > .nk-gp-fall-btn")
        if (!topBtn) {
          topBtn = document.createElement("button")
          topBtn.type = "button"
          topBtn.className = "nk-gp-fall-btn"
          topBtn.addEventListener("click", event => {
            event.stopPropagation()
            section.querySelector(".AppDetailsButton")?.click()
          })
          header.append(topBtn)
        }
        const label = allBtn.textContent.trim()
        if (topBtn.textContent !== label) topBtn.textContent = label
      } else {
        header.querySelector(":scope > .nk-gp-fall-btn")?.remove()
      }
      return
    }
    header.querySelector(":scope > .nk-gp-fall-btn")?.remove()
    const activeKey = meta.some(m => m.key === section.dataset.nkFtab) ? section.dataset.nkFtab : meta[0].key
    if (section.dataset.nkFtab !== activeKey) section.dataset.nkFtab = activeKey
    const active = meta.find(m => m.key === activeKey) || meta[0]

    let btn = header.querySelector(":scope > .nk-gp-ffilter")
    if (!btn) {
      btn = document.createElement("button")
      btn.className = "nk-gp-ffilter"
      header.append(btn)
      btn.addEventListener("click", event => {
        event.stopPropagation()
        const wasOpen = btn.classList.contains("nk-open")
        closeFriendsMenu()
        if (wasOpen) return
        const menu = document.createElement("div")
        menu.id = FRIENDS_MENU_ID
        menu.className = "PP7LM0Ow1K5qkR8WElLpt visible ready"
        const contents = document.createElement("div")
        contents.className = "_2EstNjFIIZm_WUSKm5Wt7n contextMenuContents"
        for (const item of meta) {
          const row = document.createElement("div")
          row.className = "_1n7Wloe5jZ6fSuvV18NNWI contextMenuItem" + (item.key === section.dataset.nkFtab ? " nk-current" : "")
          row.setAttribute("role", "menuitem")
          row.textContent = item.count ? `${item.label} · ${item.count}` : item.label
          row.addEventListener("click", () => {
            section.dataset.nkFtab = item.key
            closeFriendsMenu()
            friendsTabs()
          })
          contents.append(row)
        }
        const allBtn = section.querySelector(".AppDetailsButton")
        if (allBtn) {
          const allRow = document.createElement("div")
          allRow.className = "_1n7Wloe5jZ6fSuvV18NNWI contextMenuItem nk-gp-fall"
          allRow.setAttribute("role", "menuitem")
          allRow.textContent = allBtn.textContent.trim()
          allRow.addEventListener("click", () => {
            closeFriendsMenu()
            allBtn.click()
          })
          contents.append(allRow)
        }
        menu.append(contents)
        document.body.append(menu)
        btn.classList.add("nk-open")
        const at = btn.getBoundingClientRect()
        const mw = menu.offsetWidth || 160
        menu.style.left = `${Math.round(Math.max(8, Math.min(at.right - mw, innerWidth - mw - 8)))}px`
        menu.style.top = `${Math.round(Math.min(at.bottom + 6, innerHeight - (menu.offsetHeight || 120) - 8))}px`
      })
    }
    const btnText = active.count ? `${active.label} · ${active.count}` : active.label
    if (btn.textContent !== btnText) btn.textContent = btnText
    meta.forEach(m => {
      m.sub.toggleAttribute("data-nk-ftab-hidden", m.key !== activeKey)
    })
    section.setAttribute("data-nk-ftabs", "")
  }
  // Forward right-click on card background (Played / Wishlist) to its avatarHolder so Steam's native menu opens
  let forwardingFriendMenu = false
  document.addEventListener("contextmenu", event => {
    if (forwardingFriendMenu) return
    const target = event.target instanceof Element ? event.target : null
    if (!target || target.closest(".avatarHolder")) return
    const card = target.closest('[data-nk-ftabs] .Subsection:is([data-nk-fkind="played"], [data-nk-fkind="wishlist"]) .OverflowBoxContent > *')
    const holder = card?.querySelector(".avatarHolder")
    if (!holder) return
    event.preventDefault()
    event.stopPropagation()
    forwardingFriendMenu = true
    try {
      holder.dispatchEvent(new MouseEvent("contextmenu", {
        bubbles: true,
        cancelable: true,
        button: 2,
        buttons: 2,
        clientX: event.clientX,
        clientY: event.clientY,
        screenX: event.screenX,
        screenY: event.screenY,
        view: window,
      }))
    } finally {
      forwardingFriendMenu = false
    }
  }, true)

  const formatPlaytime = minutes => {
    if (!Number.isFinite(minutes) || minutes <= 0) return ""
    const isRu = /^ru/i.test(navigator.language || "") || document.documentElement.lang?.startsWith("ru")
    if (minutes < 60) return `${Math.round(minutes)} ${isRu ? "мин." : "min"}`
    const hrs = Math.round(minutes / 6) / 10
    const num = Number.isInteger(hrs) ? String(hrs) : String(hrs).replace(".", isRu ? "," : ".")
    return `${num} ${isRu ? "ч." : "hrs"}`
  }
  const enrichPlayedFriends = () => {
    for (const item of document.querySelectorAll('[data-nk-ftabs] .Subsection[data-nk-fkind="played"] .OverflowBoxContent > *')) {
      if (item.querySelector(":scope > .nk-gp-flabel")) continue
      if (item.classList.contains("AvatarAndLabel")) continue
      let fp = null
      const fk = Object.keys(item).find(k => k.startsWith("__reactFiber"))
      for (let n = fk && item[fk], i = 0; n && i < 10; n = n.return, i++) {
        if (n.memoizedProps?.friendAndPlaytime) { fp = n.memoizedProps.friendAndPlaytime; break }
      }
      const name = fp?.friend?.m_persona?.m_strPlayerName || item.getAttribute("aria-label") || ""
      const mins = fp?.playtime?.minutes_played_forever
      const time = formatPlaytime(mins)
      if (!name) continue
      item.classList.add("nk-gp-fcard")
      const label = document.createElement("div")
      label.className = "nk-gp-flabel"
      const nameEl = document.createElement("div")
      nameEl.className = "nk-gp-fname"
      nameEl.textContent = name
      label.append(nameEl)
      if (time) {
        const timeEl = document.createElement("div")
        timeEl.className = "nk-gp-ftime"
        timeEl.textContent = time
        label.append(timeEl)
      }
      item.append(label)
    }
  }
  const FRIENDS_COLLAPSE_LIMIT = 10
  const syncFriendsCollapse = () => {
    const isRu = /^ru/i.test(navigator.language || "") || document.documentElement.lang?.startsWith("ru")
    for (const sub of document.querySelectorAll('[data-nk-ftabs] .Subsection:is([data-nk-fkind="recent"], [data-nk-fkind="played"])')) {
      const box = sub.querySelector(".OverflowBoxContent")
      const total = box?.children.length || 0
      let btn = sub.querySelector(":scope > .nk-gp-ftoggle")
      if (total <= FRIENDS_COLLAPSE_LIMIT) {
        sub.removeAttribute("data-nk-fcollapsible")
        sub.removeAttribute("data-nk-fexpanded")
        btn?.remove()
        continue
      }
      sub.setAttribute("data-nk-fcollapsible", "")
      if (!btn) {
        btn = document.createElement("button")
        btn.type = "button"
        btn.className = "nk-gp-ftoggle"
        btn.addEventListener("click", () => {
          sub.toggleAttribute("data-nk-fexpanded")
          syncFriendsCollapse()
        })
        sub.append(btn)
      }
      const expanded = sub.hasAttribute("data-nk-fexpanded")
      const label = expanded
        ? (isRu ? "Свернуть" : "Show less")
        : (isRu ? `Показать ещё (${total - FRIENDS_COLLAPSE_LIMIT})` : `Show more (${total - FRIENDS_COLLAPSE_LIMIT})`)
      if (btn.textContent !== label) btn.textContent = label
    }
  }
  const friendFrames = () => {
    const store = window.opener?.g_FriendsUIApp?.FriendStore?.m_mapPlayerCache
    if (!store) return
    const byAvatar = new Map()
    for (const [, p] of store.entries()) {
      const url = p?.persona?.avatar_url_medium
      if (url) byAvatar.set(url.split("?")[0], p)
    }
    for (const holder of document.querySelectorAll("[data-nk-ftabs] .Subsection .avatarHolder")) {
      if (holder.querySelector(":scope > .avatarFrame, :scope > .nk-gp-avatar-frame")) continue
      let f = null
      const fk = Object.keys(holder).find(x => x.startsWith("__reactFiber"))
      for (let n = fk && holder[fk], i = 0; n && i < 12; n = n.return, i++) {
        const p = n.memoizedProps
        if (p?.friend?.accountid) { f = store.get(p.friend.accountid) || p.friend; break }
        if (p?.persona?.m_unAccountID) { f = store.get(p.persona.m_unAccountID); break }
      }
      if (!f) {
        const img = holder.querySelector("img.avatar, img")
        const key = img?.src?.split("?")[0]
        if (key) f = byAvatar.get(key)
      }
      if (!f) continue
      const attachFrame = () => {
        if (!holder.isConnected || holder.querySelector(":scope > .avatarFrame, :scope > .nk-gp-avatar-frame")) return
        const frameUrl = f.miniProfileData?.m_communityData?.avatar_frame
        if (!frameUrl) return
        const frame = document.createElement("div")
        frame.className = "avatarFrame nk-gp-avatar-frame"
        frame.append(Object.assign(document.createElement("img"), { className: "avatarFrameImg", src: frameUrl, draggable: false }))
        holder.append(frame)
      }
      if (f.miniProfileData?.m_communityData?.avatar_frame) {
        attachFrame()
      } else if (!holder.dataset.nkFramePending && typeof f.miniProfileData?.EnsureCommunityDataLoaded === "function") {
        holder.dataset.nkFramePending = "1"
        try {
          const res = f.miniProfileData.EnsureCommunityDataLoaded()
          if (res?.then) {
            res.then(() => { delete holder.dataset.nkFramePending; attachFrame() })
               .catch(() => { delete holder.dataset.nkFramePending })
          } else {
            delete holder.dataset.nkFramePending
            attachFrame()
          }
        } catch { delete holder.dataset.nkFramePending }
      }
    }
  }
  const styleAchievements = () => {
    const section = document.querySelector('[data-nk-section="achievements"]')
    if (!section) return
    section.setAttribute("data-nk-ach", "")

    // Header button: mirror "Мои достижения" into top-right (same style as .nk-gp-ffilter)
    const header = section.querySelector(".SectionHeader")
    const nativeBtn = section.querySelector(".Body .AppDetailsButton")
    if (header && nativeBtn) {
      let btn = header.querySelector(":scope > .nk-gp-abtn")
      if (!btn) {
        btn = document.createElement("button")
        btn.type = "button"
        btn.className = "nk-gp-abtn"
        btn.addEventListener("click", event => {
          event.stopPropagation()
          section.querySelector(".Body .AppDetailsButton")?.click()
        })
        header.append(btn)
      }
      const label = nativeBtn.textContent.trim()
      if (btn.textContent !== label) btn.textContent = label
    }

    // Progress ring with Steam's native CompletionAward trophy inside
    const row = section.querySelector(".ProgressRow")
    if (!row) return
    const barGrid = row.querySelector('[style*="--grid-columns"]')
    const cols = barGrid?.style?.getPropertyValue("--grid-columns") || ""
    const nums = cols.match(/[\d.]+/g)?.map(Number) || []
    let pct = 0
    let unlocked = null
    let dlcUnlocked = 0
    let total = null
    if (nums.length >= 3) {
      const baseUnlocked = Math.round(nums[0])
      dlcUnlocked = Math.round(nums[1])
      const locked = Math.round(nums[2])
      unlocked = baseUnlocked + dlcUnlocked
      total = unlocked + locked
      pct = total > 0 ? Math.round((unlocked / total) * 100) : 0
    } else if (nums.length === 2) {
      unlocked = Math.round(nums[0])
      total = Math.round(nums[0] + nums[1])
      pct = total > 0 ? Math.round((nums[0] / (nums[0] + nums[1])) * 100) : 0
    } else if (nums.length === 1) {
      pct = Math.max(0, Math.min(100, Math.round(nums[0])))
    }
    const award = row.querySelector(".CompletionAwardStack")
    const awardHtml = award ? award.outerHTML : ""
    const highlightText = section.querySelector(".HighlightDiv > :not(.ProgressRow)")?.textContent?.trim()?.replace(/\s*\([\d.,]+%\)\s*$/, "") || ""
    const sig = `${pct}|${unlocked}|${dlcUnlocked}|${total}|${awardHtml.length}|${highlightText}`
    let wrap = row.querySelector(":scope > .nk-gp-ach-ring-wrap")
    if (wrap && wrap.dataset.nkSig === sig) return
    if (!wrap) {
      wrap = document.createElement("div")
      wrap.className = "nk-gp-ach-ring-wrap"
      row.prepend(wrap)
    }
    wrap.dataset.nkSig = sig
    const R = 22
    const C = 2 * Math.PI * R
    const baseLen = total > 0 && unlocked != null ? C * ((unlocked - dlcUnlocked) / total) : C * (pct / 100)
    const dlcLen = total > 0 && dlcUnlocked > 0 ? C * (dlcUnlocked / total) : 0
    const countText = unlocked != null && total != null && total > unlocked
      ? `${unlocked} / ${total}`
      : `${pct}%`
    const subText = highlightText || (unlocked != null && total != null && total > unlocked ? `${pct}%` : "")
    const dlcArc = dlcLen > 0
      ? `<circle class="nk-gp-ach-fill nk-gp-ach-dlc" cx="26" cy="26" r="${R}" stroke-dasharray="${dlcLen.toFixed(1)} ${(C - dlcLen).toFixed(1)}" stroke-dashoffset="${(-baseLen).toFixed(1)}"/>`
      : ""
    wrap.innerHTML = `<div class="nk-gp-ach-ring"><svg viewBox="0 0 52 52" width="52" height="52"><circle class="nk-gp-ach-track" cx="26" cy="26" r="${R}"/><circle class="nk-gp-ach-fill" cx="26" cy="26" r="${R}" stroke-dasharray="${baseLen.toFixed(1)} ${(C - baseLen).toFixed(1)}" stroke-dashoffset="0"/>${dlcArc}</svg><div class="nk-gp-ach-award">${awardHtml}</div></div><div class="nk-gp-ach-meta"><div class="nk-gp-ach-main">${countText}</div>${subText ? `<div class="nk-gp-ach-sub"></div>` : ""}</div>`
    const subEl = wrap.querySelector(".nk-gp-ach-sub")
    if (subEl) subEl.textContent = subText
  }

  const styleCards = () => {
    const section = document.querySelector('[data-nk-section="cards"]')
    if (!section) return
    section.setAttribute("data-nk-cards", "")
    const header = section.querySelector(".SectionHeader")
    const nativeBtn = section.querySelector(".Body .AppDetailsButton")
    if (header && nativeBtn) {
      let btn = header.querySelector(":scope > .nk-gp-cbtn")
      if (!btn) {
        btn = document.createElement("button")
        btn.type = "button"
        btn.className = "nk-gp-cbtn"
        btn.addEventListener("click", event => {
          event.stopPropagation()
          section.querySelector(".Body .AppDetailsButton")?.click()
        })
        header.append(btn)
      }
      const text = window.NEVKO_TEXT
      const label = (text?.gamePageMyCards && text.pick(text.gamePageMyCards)) || nativeBtn.textContent.trim()
      if (btn.textContent !== label) btn.textContent = label
    }

    // Variant B badge card: clean row with icon, title, XP, and level pill on the right
    const badgeSection = section.querySelector(".BadgeSection.Highlight")
    if (badgeSection) {
      const bImg = badgeSection.querySelector("img.Badge, img:not(.nk-gp-badge-img)")?.src || ""
      const bName = badgeSection.querySelector(".BadgeName")?.textContent?.trim() || ""
      const bSub = badgeSection.querySelector(".BadgeLevel")?.textContent?.trim() || ""
      const lvlMatch = bSub.match(/(?:уровень|level|рівень|lvl|ур\.?)\s*(\d+)/i)
      const lvl = lvlMatch ? lvlMatch[1] : ""
      const xpText = bSub.replace(/(?:уровень|level|рівень|lvl|ур\.?)\s*\d+\s*[,·•-]?\s*/i, "").trim()
      const isRu = /^ru/i.test(navigator.language || "") || document.documentElement.lang?.startsWith("ru")
      const bSig = `${bImg}|${bName}|${lvl}|${xpText}`
      let bWrap = badgeSection.querySelector(":scope > .nk-gp-badge")
      if (!bWrap || bWrap.dataset.nkSig !== bSig) {
        if (!bWrap) {
          bWrap = document.createElement("div")
          bWrap.className = "nk-gp-badge"
          badgeSection.prepend(bWrap)
        }
        bWrap.dataset.nkSig = bSig
        bWrap.replaceChildren()
        const left = document.createElement("div")
        left.className = "nk-gp-badge-left"
        if (bImg) {
          const imgEl = document.createElement("img")
          imgEl.className = "nk-gp-badge-img"
          imgEl.src = bImg
          imgEl.draggable = false
          left.append(imgEl)
        } else {
          const empty = document.createElement("div")
          empty.className = "nk-gp-badge-empty"
          left.append(empty)
        }
        const meta = document.createElement("div")
        meta.className = "nk-gp-badge-meta"
        if (bName) {
          const nameEl = document.createElement("div")
          nameEl.className = "nk-gp-badge-name"
          nameEl.textContent = bName
          meta.append(nameEl)
        }
        if (xpText) {
          const xpEl = document.createElement("div")
          xpEl.className = "nk-gp-badge-xp"
          xpEl.textContent = xpText
          meta.append(xpEl)
        }
        left.append(meta)
        bWrap.append(left)
        if (lvl) {
          const pill = document.createElement("span")
          pill.className = "nk-gp-badge-lvl"
          pill.textContent = `${isRu ? "Ур." : "Lv."} ${lvl}`
          bWrap.append(pill)
        }
      }
    }

    // Variant 2: clean 3-column mini-plaque grid replacing Steam's scaled .CardWrapper cards
    const nativeGrid = section.querySelector(".CardsSection")
    const body = section.querySelector(".Body")
    if (!nativeGrid || !body) return
    const wrappers = [...nativeGrid.querySelectorAll(".CardWrapper")]
    if (!wrappers.length) return
    const cards = wrappers.map(cw => {
      const img = cw.querySelector("img.CardImage")?.src || ""
      const owned = cw.classList.contains("Owned")
      const labelId = cw.querySelector("[aria-labelledby]")?.getAttribute("aria-labelledby")
      const name = (labelId && document.getElementById(labelId)?.textContent?.trim())
        || cw.querySelector(".CardName, .Name")?.textContent?.trim()
        || cw.textContent?.trim()
        || ""
      return { cw, img, owned, name }
    })
    const sig = cards.map(c => `${c.img}|${c.owned}|${c.name}`).join(";;")
    let grid = body.querySelector(":scope > .nk-gp-cards-grid")
    if (grid && grid.dataset.nkSig === sig) return
    if (!grid) {
      grid = document.createElement("div")
      grid.className = "nk-gp-cards-grid"
      nativeGrid.after(grid)
    }
    grid.dataset.nkSig = sig
    grid.replaceChildren(...cards.map(c => {
      const tile = document.createElement("button")
      tile.type = "button"
      tile.className = "nk-gp-card" + (c.owned ? " nk-owned" : "")
      tile.title = c.name
      if (c.img) {
        const imgEl = document.createElement("img")
        imgEl.className = "nk-gp-card-img"
        imgEl.src = c.img
        imgEl.draggable = false
        tile.append(imgEl)
      }
      if (c.name) {
        const titleEl = document.createElement("div")
        titleEl.className = "nk-gp-card-name"
        titleEl.textContent = c.name
        tile.append(titleEl)
      }
      tile.addEventListener("click", () => {
        c.cw.querySelector('.Card, [role="button"]')?.click()
      })
      return tile
    }))

    // Collapse/expand toggle when more than 6 cards (3 full rows of 2 columns)
    const CARDS_LIMIT = 6
    const isRuCards = /^ru/i.test(navigator.language || "") || document.documentElement.lang?.startsWith("ru")
    let cBtn = body.querySelector(":scope > .nk-gp-ctoggle")
    if (cards.length <= CARDS_LIMIT) {
      section.removeAttribute("data-nk-ccollapsible")
      section.removeAttribute("data-nk-cexpanded")
      cBtn?.remove()
    } else {
      section.setAttribute("data-nk-ccollapsible", "")
      if (!cBtn) {
        cBtn = document.createElement("button")
        cBtn.type = "button"
        cBtn.className = "nk-gp-ctoggle"
        cBtn.addEventListener("click", () => {
          section.toggleAttribute("data-nk-cexpanded")
          const exp = section.hasAttribute("data-nk-cexpanded")
          cBtn.textContent = exp
            ? (isRuCards ? "Свернуть" : "Show less")
            : (isRuCards ? `Показать ещё (${cards.length - CARDS_LIMIT})` : `Show more (${cards.length - CARDS_LIMIT})`)
        })
        grid.after(cBtn)
      }
      const exp = section.hasAttribute("data-nk-cexpanded")
      const lbl = exp
        ? (isRuCards ? "Свернуть" : "Show less")
        : (isRuCards ? `Показать ещё (${cards.length - CARDS_LIMIT})` : `Show more (${cards.length - CARDS_LIMIT})`)
      if (cBtn.textContent !== lbl) cBtn.textContent = lbl
    }
  }

  // Variant B DLC block: 2-column cover grid with title + status dot, Store & Manage buttons in header
  const getDlcMeta = el => {
    const key = Object.keys(el).find(k => k.startsWith("__reactFiber"))
    let f = key ? el[key] : null
    for (let i = 0; i < 12 && f; i++) {
      const it = f.memoizedProps?.item || f.memoizedProps?.dlc
      if (it && typeof it === "object" && ("strName" in it || "unAppID" in it || "bEnabled" in it || "bInstalled" in it)) return it
      f = f.return
    }
    return null
  }
  const styleDlc = () => {
    const section = document.querySelector('[data-nk-section="dlc"]')
    if (!section) return
    section.setAttribute("data-nk-dlc", "")
    const isRu = /^ru/i.test(navigator.language || "") || document.documentElement.lang?.startsWith("ru")
    const header = section.querySelector(".SectionHeader")
    const nativeStore = section.querySelector(".ButtonContainer .Left.AppDetailsButton")
    const nativeManage = section.querySelector(".ButtonContainer .BottomRight.AppDetailsButton")
    if (header && (nativeStore || nativeManage)) {
      let actions = header.querySelector(":scope > .nk-gp-dactions")
      if (!actions) {
        actions = document.createElement("div")
        actions.className = "nk-gp-dactions"
        header.append(actions)
      }
      if (nativeStore) {
        let sBtn = actions.querySelector(":scope > .nk-gp-dstore")
        if (!sBtn) {
          sBtn = document.createElement("button")
          sBtn.type = "button"
          sBtn.className = "nk-gp-dbtn nk-gp-dstore"
          sBtn.addEventListener("click", event => {
            event.stopPropagation()
            section.querySelector(".ButtonContainer .Left.AppDetailsButton")?.click()
          })
          actions.append(sBtn)
        }
        const sLbl = isRu ? "Магазин" : "Store"
        if (sBtn.textContent !== sLbl) sBtn.textContent = sLbl
      }
      if (nativeManage) {
        let mBtn = actions.querySelector(":scope > .nk-gp-dmanage")
        if (!mBtn) {
          mBtn = document.createElement("button")
          mBtn.type = "button"
          mBtn.className = "nk-gp-dbtn nk-gp-dmanage"
          mBtn.addEventListener("click", event => {
            event.stopPropagation()
            section.querySelector(".ButtonContainer .BottomRight.AppDetailsButton")?.click()
          })
          actions.append(mBtn)
        }
        const countMatch = nativeManage.textContent.match(/\((\d+)/)
        const mLbl = (isRu ? "Управление" : "Manage") + (countMatch ? ` (${countMatch[1]})` : "")
        if (mBtn.textContent !== mLbl) mBtn.textContent = mLbl
      }
    }

    const nativeList = section.querySelector(".DLC")
    const body = section.querySelector(".Body")
    if (!nativeList || !body) return
    const items = [...nativeList.querySelectorAll(":scope > .Item")]
    if (!items.length) return
    const data = items.map(el => {
      const meta = getDlcMeta(el)
      const img = el.querySelector("img.Image")?.src || ""
      const fullName = meta?.strName || el.querySelector("img.Image")?.alt || ""
      const enabled = meta?.bEnabled === true || (meta?.bEnabled == null && meta?.bInstalled === true)
      return { el, img, fullName, enabled }
    })
    // Strip shared "Game Title: " prefix so cards stay compact
    const firstColon = data[0].fullName.indexOf(": ")
    let prefix = ""
    if (firstColon > 0 && data.length > 1) {
      const cand = data[0].fullName.slice(0, firstColon + 2)
      if (data.every(d => d.fullName.startsWith(cand))) prefix = cand
    }
    const sig = data.map(d => `${d.img}|${d.fullName}|${d.enabled}`).join(";;")
    let grid = body.querySelector(":scope > .nk-gp-dlc-grid")
    if (grid && grid.dataset.nkSig === sig) return
    if (!grid) {
      grid = document.createElement("div")
      grid.className = "nk-gp-dlc-grid"
      nativeList.after(grid)
    }
    grid.dataset.nkSig = sig
    grid.replaceChildren(...data.map(d => {
      const card = document.createElement("button")
      card.type = "button"
      card.className = "nk-gp-dlc-card" + (d.enabled ? " nk-on" : "")
      card.title = d.fullName
      if (d.img) {
        const imgEl = document.createElement("img")
        imgEl.className = "nk-gp-dlc-img"
        imgEl.src = d.img
        imgEl.draggable = false
        card.append(imgEl)
      }
      const row = document.createElement("div")
      row.className = "nk-gp-dlc-meta"
      const nameEl = document.createElement("div")
      nameEl.className = "nk-gp-dlc-name"
      nameEl.textContent = prefix ? d.fullName.slice(prefix.length) : d.fullName
      const dot = document.createElement("span")
      dot.className = "nk-gp-dlc-dot"
      row.append(nameEl, dot)
      card.append(row)
      card.addEventListener("click", event => {
        event.stopPropagation()
        ;(d.el.querySelector(".DLCArt") || d.el).click()
      })
      return card
    }))
  }

  // Community Content (Variant B): compact 4-preview card that opens native Steam feed in a themed modal
  const COM_MODAL_ID = "nk-com-modal"
  let comState = null
  const closeComModal = () => {
    const st = comState
    comState = null
    if (!st) return
    if (st.container && st.section?.isConnected) {
      st.section.append(st.container)
    }
    st.modal.remove()
    document.removeEventListener("keydown", onComKey, true)
  }
  const onComKey = event => {
    if (event.key === "Escape") {
      event.stopPropagation()
      closeComModal()
    }
  }
  const openComModal = section => {
    const container = section.querySelector(":scope > .AppDetailsSectionContainer")
    if (!container) return
    if (comState) closeComModal()
    const isRu = /^ru/i.test(navigator.language || "") || document.documentElement.lang?.startsWith("ru")
    const titleText = section.querySelector(".SectionHeader .LabelText")?.textContent?.trim()
      || (isRu ? "Контент сообщества" : "Community Content")
    const modal = document.createElement("div")
    modal.id = COM_MODAL_ID
    const dialog = document.createElement("div")
    dialog.className = "nk-com-dialog"
    const head = document.createElement("div")
    head.className = "nk-com-head"
    const titleWrap = document.createElement("div")
    titleWrap.className = "nk-com-title"
    titleWrap.textContent = titleText
    const closeBtn = document.createElement("button")
    closeBtn.type = "button"
    closeBtn.className = "nk-com-close"
    closeBtn.textContent = "✕"
    closeBtn.title = isRu ? "Закрыть" : "Close"
    closeBtn.addEventListener("click", closeComModal)
    head.append(titleWrap, closeBtn)
    const body = document.createElement("div")
    body.className = "nk-com-body"
    body.append(container)
    dialog.append(head, body)
    modal.append(dialog)
    modal.addEventListener("click", event => {
      if (event.target === modal) closeComModal()
    })
    document.body.append(modal)
    document.addEventListener("keydown", onComKey, true)
    comState = { section, container, modal }
  }
  const styleCommunity = () => {
    if (comState && !comState.section.isConnected) closeComModal()
    const section = document.querySelector('[data-nk-section="community"]')
    if (!section) return
    section.setAttribute("data-nk-community", "")
    const isRu = /^ru/i.test(navigator.language || "") || document.documentElement.lang?.startsWith("ru")
    const header = section.querySelector(".SectionHeader")
    if (header) {
      let btn = header.querySelector(":scope > .nk-gp-com-btn")
      if (!btn) {
        btn = document.createElement("button")
        btn.type = "button"
        btn.className = "nk-gp-com-btn"
        btn.addEventListener("click", event => {
          event.stopPropagation()
          openComModal(section)
        })
        header.append(btn)
      }
      const lbl = isRu ? "Открыть" : "Open"
      if (btn.textContent !== lbl) btn.textContent = lbl
    }
    const source = comState?.section === section ? comState.container : section.querySelector(":scope > .AppDetailsSectionContainer")
    if (!source) return
    const urls = [...source.querySelectorAll("img.Preview")]
      .map(i => i.src)
      .filter(Boolean)
      .slice(0, 4)
    if (!urls.length) return
    const sig = urls.join("|")
    let grid = section.querySelector(":scope > .nk-gp-com-grid")
    if (grid && grid.dataset.nkSig === sig) return
    if (!grid) {
      grid = document.createElement("div")
      grid.className = "nk-gp-com-grid"
      grid.addEventListener("click", event => {
        event.stopPropagation()
        openComModal(section)
      })
      header ? header.after(grid) : section.append(grid)
    }
    grid.dataset.nkSig = sig
    grid.replaceChildren(...urls.map((src, idx) => {
      const tile = document.createElement("div")
      tile.className = "nk-gp-com-thumb"
      const img = document.createElement("img")
      img.src = src
      img.draggable = false
      tile.append(img)
      if (idx === urls.length - 1 && urls.length >= 4) {
        const more = document.createElement("div")
        more.className = "nk-gp-com-more"
        more.textContent = isRu ? "Ещё…" : "More…"
        tile.append(more)
      }
      return tile
    }))
  }

  // Your Review block (Variant A): Edit (pencil icon), My reviews & persistent collapse toggle in header
  const REVIEW_FOLD_KEY = "nk-review-collapsed"
  const isReviewCollapsed = () => {
    try { return localStorage.getItem(REVIEW_FOLD_KEY) === "1" } catch { return false }
  }
  const setReviewCollapsed = val => {
    try { localStorage.setItem(REVIEW_FOLD_KEY, val ? "1" : "0") } catch {}
    document.querySelectorAll("[data-nk-review]").forEach(el => {
      el.toggleAttribute("data-nk-rcollapsed", val)
    })
  }
  const styleReview = () => {
    const section = document.querySelector('[data-nk-section="review"]')
    if (!section) return
    section.setAttribute("data-nk-review", "")
    const hasReview = !!section.querySelector(".ReviewPresentGroup")
    section.toggleAttribute("data-nk-rhas", hasReview)
    section.toggleAttribute("data-nk-rcollapsed", isReviewCollapsed())
    const isRu = /^ru/i.test(navigator.language || "") || document.documentElement.lang?.startsWith("ru")
    const header = section.querySelector(".SectionHeader")
    if (!header) return
    const nativeEdit = hasReview ? section.querySelector(".ButtonsGroup .Left") : null
    const nativeAll = section.querySelector(".ButtonsGroup .BottomRight") || section.querySelector(".AppDetailsButton.BottomRight")
    if (!nativeEdit && !nativeAll && !hasReview) return
    let actions = header.querySelector(":scope > .nk-gp-ractions")
    if (!actions) {
      actions = document.createElement("div")
      actions.className = "nk-gp-ractions"
      header.append(actions)
    }
    let editBtn = actions.querySelector(":scope > .nk-gp-redit")
    if (nativeEdit) {
      if (!editBtn) {
        editBtn = document.createElement("button")
        editBtn.type = "button"
        editBtn.className = "nk-gp-rbtn nk-gp-redit"
        editBtn.addEventListener("click", event => {
          event.stopPropagation()
          section.querySelector(".ButtonsGroup .Left")?.click()
        })
        actions.prepend(editBtn)
      }
      const et = isRu ? "Редактировать обзор" : "Edit review"
      if (editBtn.title !== et) editBtn.title = et
    } else {
      editBtn?.remove()
    }
    let allBtn = actions.querySelector(":scope > .nk-gp-rall")
    if (nativeAll) {
      if (!allBtn) {
        allBtn = document.createElement("button")
        allBtn.type = "button"
        allBtn.className = "nk-gp-rbtn nk-gp-rall"
        allBtn.addEventListener("click", event => {
          event.stopPropagation()
          ;(section.querySelector(".ButtonsGroup .BottomRight") || section.querySelector(".AppDetailsButton.BottomRight"))?.click()
        })
        const foldExisting = actions.querySelector(":scope > .nk-gp-rfold")
        foldExisting ? foldExisting.before(allBtn) : actions.append(allBtn)
      }
      const al = isRu ? "Мои обзоры" : "My reviews"
      if (allBtn.textContent !== al) allBtn.textContent = al
    } else {
      allBtn?.remove()
    }
    let foldBtn = actions.querySelector(":scope > .nk-gp-rfold")
    if (!foldBtn) {
      foldBtn = document.createElement("button")
      foldBtn.type = "button"
      foldBtn.className = "nk-gp-rbtn nk-gp-rfold"
      foldBtn.addEventListener("click", event => {
        event.stopPropagation()
        setReviewCollapsed(!isReviewCollapsed())
        const collapsed = isReviewCollapsed()
        foldBtn.title = collapsed
          ? (isRu ? "Раскрыть обзор" : "Expand review")
          : (isRu ? "Свернуть обзор" : "Collapse review")
      })
      actions.append(foldBtn)
    }
    const collapsed = isReviewCollapsed()
    const ft = collapsed
      ? (isRu ? "Раскрыть обзор" : "Expand review")
      : (isRu ? "Свернуть обзор" : "Collapse review")
    if (foldBtn.title !== ft) foldBtn.title = ft
    if (!hasReview) {
      const writeBtn = section.querySelector(".VoteUpDownContainer > button")
      const shortLbl = isRu ? "Написать обзор" : "Write a review"
      if (writeBtn && writeBtn.textContent.trim() !== shortLbl) writeBtn.textContent = shortLbl
    }
  }

  // Activity block: move "View latest news" (.ViewLastNews) into SectionHeader right side
  const styleActivity = () => {
    const section = [...document.querySelectorAll('[data-nk-section="activity"]')].find(s => s.querySelector(".SectionHeader"))
    if (!section) return
    const header = section.querySelector(".SectionHeader")
    const nativeBtn = section.querySelector(".ViewLastNews")
    if (!header) return
    let btn = header.querySelector(":scope > .nk-gp-actbtn")
    if (!nativeBtn) {
      btn?.remove()
      return
    }
    if (!btn) {
      btn = document.createElement("button")
      btn.type = "button"
      btn.className = "nk-gp-actbtn"
      btn.addEventListener("click", event => {
        event.stopPropagation()
        const target = section.querySelector(".ViewLastNews")
        ;(target?.querySelector("span") || target)?.click()
      })
      header.append(btn)
    }
    const label = nativeBtn.textContent.trim()
    if (label && btn.textContent !== label) btn.textContent = label
  }

  // ScreenshotUploaded posts (Variant A): mirror upload timestamp into top-right of .EventHeadline
  const styleScreenshotPosts = () => {
    for (const post of document.querySelectorAll(".ScreenshotUploaded.Event")) {
      const head = post.querySelector(":scope > .EventHeadline")
      const ts = post.querySelector(".TimeStamp")
      if (!head || !ts) continue
      const raw = ts.textContent.trim().replace(/^(?:загружено|uploaded)\s*:\s*/i, "")
      if (!raw) continue
      let el = head.querySelector(":scope > .nk-gp-shot-time")
      if (!el) {
        el = document.createElement("span")
        el.className = "nk-gp-shot-time"
        head.append(el)
      }
      if (el.textContent !== raw) el.textContent = raw
    }
  }

  const markSections = () => {
    for (const section of document.querySelectorAll(SECTION)) {
      const kind = sectionKind(section)
      if (section.dataset.nkSection !== kind) section.dataset.nkSection = kind
    }
  }

  // The banner on the whole screen, standing still behind the page (Game Page.css hides Steam's own banner picture):
  // the game's hero picture in a layer of the page's frame, under its scroll area. The page goes over it
  const MAIN = ".Ts7QPz3pNsA-"
  const SCROLL = ".Ts7QPz3pNsA- .ScrollContainer"
  const HERO = "img.oAbYPcN6xMk-:not(.ImgBlur)" // the hero picture, not its blurred copies
  const backdrop = banner => {
    const main = banner.closest(MAIN)
    const hero = banner.querySelector(HERO)
    if (!main || !hero?.src) return
    let layer = main.querySelector(":scope > .nk-gp-backdrop")
    if (!layer) {
      layer = document.createElement("div")
      layer.className = "nk-gp-backdrop"
      layer.append(document.createElement("img"))
      main.prepend(layer)
    }
    const img = layer.firstChild
    if (img.src !== hero.src) img.src = hero.src
  }
  // The area of the page under the window's header: the banner is as tall as it, minus a peek of the page
  let viewHeight = 0
  const fitView = () => {
    const height = document.querySelector(SCROLL)?.clientHeight
    // Only a change: every write to <html> restyles the page, and this runs on any change in it (each key in the post field)
    if (height && height !== viewHeight) root.style.setProperty("--nk-gp-view", (viewHeight = height) + "px")
  }
  addEventListener("resize", fitView)

  // Button "scroll to top" (Game Page.css): at the right of the page, not of the whole window; its name in the tooltip
  let upRight = null
  const placeScrollTop = () => {
    const main = document.querySelector(MAIN)
    if (main?.offsetWidth) {
      const right = Math.round(innerWidth - main.getBoundingClientRect().right)
      if (right !== upRight) root.style.setProperty("--nk-gp-up-right", (upRight = right) + "px")
    }
    const up = document.querySelector("._1J21tLst5SEhBPkVRT53UV > div")
    if (up && up.title !== up.textContent) up.title = up.textContent
    // Marks for Game Page.css instead of :has() on the frames of the page: with it each key in the post field restyled the page
    const upHost = up?.parentElement.parentElement
    if (upHost && !upHost.hasAttribute("data-nk-up")) upHost.setAttribute("data-nk-up", "")
    const glassy = document.querySelector("._2OOzYVWIHaKXm6_7sscT9i")
    if (glassy) {
      glassy.toggleAttribute("data-nk-ready", !!glassy.querySelector(":scope > .OhSdLYuggDtBcWjYP0j_9"))
      glassy.toggleAttribute("data-nk-copy", !!glassy.querySelector(".z8GYwNt_nbBZrf7OVjs-s"))
    }
    main?.toggleAttribute("data-nk-backdrop", !!main.querySelector(":scope > .nk-gp-backdrop"))
  }
  addEventListener("resize", placeScrollTop)

  // A game page is open (html.nk-gp-on, for options as Side hide on game page.css): Steam's AppDetailsMain without the
  // library home in it. Not the play bar - it is gone for a moment while the next game loads
  const HOME = ".-Jz-lDb1AVM-"
  const markGamePage = () => {
    const main = document.querySelector(MAIN)
    root.classList.toggle("nk-gp-on", !!main && !main.querySelector(HOME))
  }

  // Switching games: skeleton tiles in the place of the page till Steam draws it (Game Page.css: .nk-gp-wait)
  const GLASSY = "._2OOzYVWIHaKXm6_7sscT9i"
  const waitTiles = () => {
    const glassy = document.querySelector(GLASSY)
    if (!glassy || glassy.querySelector(":scope > .nk-gp-wait")) return
    const box = document.createElement("div")
    box.className = "nk-gp-wait"
    for (const heights of [[260, 400], [360, 300]]) {
      const column = document.createElement("div")
      for (const height of heights) {
        const tile = document.createElement("div")
        tile.className = "nk-skeleton"
        tile.style.height = height + "px"
        column.append(tile)
      }
      box.append(column)
    }
    glassy.append(box)
  }

  // Collection tags on the banner (e.g. "Testing"): hide Steam's floating top-right box and mirror clickable tags
  // into the GameStatsSection infoblock (Variant 1: 2nd row + 1px horizontal divider in Center/Compact;
  // Variant 3: inline row + 1px vertical divider in Bar).
  const findTagsContainer = () => {
    const capsule = document.querySelector(".TopCapsule")
    if (!capsule) return null
    const known = capsule.querySelector(".YK98R-ezaSU-, [data-nk-tags-src]")
    if (known) return known
    for (const child of capsule.children) {
      const btn = child.querySelector?.('[role="button"]')
      if (!btn) continue
      const fk = Object.keys(btn).find(k => k.startsWith("__reactFiber"))
      if (!fk) continue
      for (let f = btn[fk], i = 0; f && i < 6; f = f.return, i++) {
        if (f.memoizedProps?.collection) return child
      }
    }
    return null
  }
  const syncTags = () => {
    const host = document.querySelector(".Aq5NYlWgszU-.InPage .StatusNameContainer")
    const srcWrap = findTagsContainer()
    if (srcWrap && !srcWrap.hasAttribute("data-nk-tags-src")) srcWrap.setAttribute("data-nk-tags-src", "")
    const buttons = srcWrap ? [...srcWrap.querySelectorAll('[role="button"]')].filter(b => b.textContent?.trim()) : []
    if (!host || !buttons.length) {
      document.querySelectorAll(".nk-gp-tags-row").forEach(el => el.remove())
      return
    }
    const sig = buttons.map(b => b.textContent.trim()).join("\0")
    let row = host.querySelector(":scope > .nk-gp-tags-row")
    if (row && row.dataset.nkSig === sig) {
      row._nkBtns = buttons
      return
    }
    if (!row) {
      row = document.createElement("div")
      row.className = "nk-gp-tags-row"
      host.append(row)
    }
    row.dataset.nkSig = sig
    row._nkBtns = buttons
    row.replaceChildren()
    const dot = document.createElement("span")
    dot.className = "nk-gp-tags-dot"
    row.append(dot)
    buttons.forEach((realBtn, idx) => {
      if (idx > 0) {
        const sep = document.createElement("span")
        sep.className = "nk-gp-tags-sep"
        sep.textContent = "·"
        row.append(sep)
      }
      const btn = document.createElement("button")
      btn.type = "button"
      btn.className = "nk-gp-tag-btn"
      btn.textContent = realBtn.textContent.trim()
      btn.addEventListener("click", e => {
        e.preventDefault()
        e.stopPropagation()
        row._nkBtns?.[idx]?.click()
      })
      btn.addEventListener("contextmenu", e => {
        e.preventDefault()
        e.stopPropagation()
        const target = row._nkBtns?.[idx]
        if (target) target.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: e.clientX, clientY: e.clientY }))
      })
      row.append(btn)
    })
  }

  // Logo editor Done button: dock next to the top stats infoblock (Center/Compact) with a 10px gap and matching height,
  // or cleanly in the top corner (Bar). Preserve the original button text as title/aria-label.
  let logoStatsWatched = null
  const logoStatsResize = new ResizeObserver(() => syncLogoEditor())
  const clearLogoVars = el => {
    for (const k of ["--nk-gp-done-top", "--nk-gp-done-left", "--nk-gp-done-right", "--nk-gp-done-w", "--nk-gp-done-h"]) {
      el.style.removeProperty(k)
    }
  }
  const syncLogoEditor = () => {
    const tc = document.querySelector(".Header > .TopCapsule")
    const doneWrap = tc?.querySelector(".jwmOqyEZJ3c-")
    if (!doneWrap) {
      if (logoStatsWatched) { logoStatsResize.unobserve(logoStatsWatched); logoStatsWatched = null }
      return
    }
    const btn = doneWrap.querySelector(".Features > button.DialogButton")
    if (btn) {
      const label = btn.textContent?.trim()
      if (label && btn.getAttribute("aria-label") !== label) {
        btn.setAttribute("aria-label", label)
        btn.title = label
      }
    }
    const header = tc.parentElement
    const stats = document.querySelector(".Ts7QPz3pNsA- .Aq5NYlWgszU-.InPage .StatusAndStats")
    if (!header || !stats) {
      clearLogoVars(doneWrap)
      return
    }
    if (stats !== logoStatsWatched) {
      if (logoStatsWatched) logoStatsResize.unobserve(logoStatsWatched)
      logoStatsWatched = stats
      logoStatsResize.observe(stats)
    }
    const hr = header.getBoundingClientRect()
    const sr = stats.getBoundingClientRect()
    const atTop = sr.width > 0 && sr.height > 0 && Math.abs(sr.top - hr.top) < 40
    if (!atTop) {
      clearLogoVars(doneWrap)
      return
    }
    const h = Math.round(sr.height)
    const w = Math.min(h, 46)
    const top = Math.round(sr.top - hr.top)
    const distLeft = sr.left - hr.left
    const distRight = hr.right - sr.right
    doneWrap.style.setProperty("--nk-gp-done-top", `${top}px`)
    doneWrap.style.setProperty("--nk-gp-done-h", `${h}px`)
    doneWrap.style.setProperty("--nk-gp-done-w", `${w}px`)
    if (distRight <= distLeft) {
      doneWrap.style.setProperty("--nk-gp-done-left", "auto")
      doneWrap.style.setProperty("--nk-gp-done-right", `${Math.round(hr.right - sr.left) + 10}px`)
    } else {
      doneWrap.style.setProperty("--nk-gp-done-right", "auto")
      doneWrap.style.setProperty("--nk-gp-done-left", `${Math.round(sr.right - hr.left) + 10}px`)
    }
  }

  // New Content Released rollup (Variant A + Variant 2): append DLC title and price bar below each cover
  const getNcrItem = el => {
    const fk = Object.keys(el).find(k => k.startsWith("__reactFiber$"))
    let f = fk ? el[fk] : null
    for (let i = 0; i < 8 && f; i++) {
      const item = f.memoizedProps?.item
      if (item && typeof item.m_strName === "string") return item
      f = f.return
    }
    return null
  }
  const styleNewContentReleased = () => {
    const rollups = document.querySelectorAll(".r4eyiEKMBTI-.Rollup")
    if (!rollups.length) return
    rollups.forEach(rollup => {
      const links = [...rollup.querySelectorAll("a.aW5RPcdvDc8-")]
      if (!links.length) return
      const data = links.map(el => {
        const item = getNcrItem(el)
        const opt = item?.m_BestPurchaseOption || item?.GetBestPurchaseOption?.()
        const fullName = item?.m_strName || el.querySelector("img")?.alt || ""
        const price = opt?.formatted_final_price || (item?.m_bIsFree ? "Free" : "")
        return { el, fullName, price }
      })
      let prefix = ""
      const sepMatch = data[0].fullName.match(/^(.{2,}?(?::\s+|-\s+|\u2013\s+|\u2014\s+))/)
      if (sepMatch && data.length > 1) {
        const base = sepMatch[1].replace(/\s+$/, "")
        if (data.every(d => d.fullName.startsWith(base))) prefix = base
      }
      data.forEach(d => {
        if (!d.fullName && !d.price) return
        const name = prefix ? d.fullName.slice(prefix.length).trim() : d.fullName
        const sig = `${name}|${d.price}`
        const existing = d.el.querySelector(":scope > .nk-ncr-meta")
        if (existing && d.el.dataset.nkNcrSig === sig) return
        d.el.dataset.nkNcrSig = sig
        if (d.fullName) d.el.title = d.fullName
        const meta = existing || document.createElement("div")
        meta.className = "nk-ncr-meta"
        const nameEl = document.createElement("span")
        nameEl.className = "nk-ncr-name"
        nameEl.textContent = name
        meta.replaceChildren(nameEl)
        if (d.price) {
          const priceEl = document.createElement("span")
          priceEl.className = "nk-ncr-price"
          priceEl.textContent = d.price
          meta.append(priceEl)
        }
        if (!existing) d.el.append(meta)
      })
    })
  }

  // Eagerly fetch likes and comments for Activity PartnerEvents without requiring mouse hover
  // Uses IntersectionObserver + WeakSet/WeakMap cache so there is zero layout thrashing in watch()
  const eagerObserved = new WeakSet()
  const eagerQueued = new WeakSet()
  const eagerTriggered = new WeakSet()
  const eagerQueue = []
  let eagerTimer = 0
  let eagerIO = null
  const getEventHoverProps = el => {
    const fk = Object.keys(el).find(k => k.startsWith("__reactFiber$"))
    let f = fk ? el[fk] : null
    for (let i = 0; i < 6 && f; i++) {
      const p = f.memoizedProps
      if (p?.onMouseEnter && p.onMouseEnter.toString().includes("GetEvent")) return p
      f = f.return
    }
    return null
  }
  const watchRatingFade = rb => {
    if (!rb || rb.hasAttribute("data-nk-rb-loading")) return
    rb.setAttribute("data-nk-rb-loading", "")
    const startText = rb.textContent.trim().replace(/\s+/g, "")
    let done = false
    const finish = () => {
      if (done) return
      done = true
      obs.disconnect()
      clearTimeout(timer)
      rb.removeAttribute("data-nk-rb-loading")
    }
    const obs = new MutationObserver(() => {
      const cur = rb.textContent.trim().replace(/\s+/g, "")
      if (cur && cur !== startText) finish()
    })
    obs.observe(rb, { childList: true, characterData: true, subtree: true })
    const timer = setTimeout(finish, 1500)
  }
  const pumpEagerQueue = () => {
    eagerTimer = 0
    while (eagerQueue.length) {
      const el = eagerQueue.shift()
      if (!el.isConnected) continue
      const props = getEventHoverProps(el)
      if (!props) continue
      eagerTriggered.add(el)
      const rb = el.querySelector(".RatingBar")
      const digits = rb ? rb.textContent.trim().replace(/\s+/g, "") : ""
      if (rb && digits === "00") watchRatingFade(rb)
      try {
        props.onMouseEnter()
        props.onMouseLeave?.()
      } catch {}
      break
    }
    if (eagerQueue.length) eagerTimer = setTimeout(pumpEagerQueue, 55)
  }
  const enqueueEagerEvent = el => {
    if (eagerTriggered.has(el) || eagerQueued.has(el)) return
    const props = getEventHoverProps(el)
    if (!props) return
    eagerQueued.add(el)
    eagerQueue.push(el)
    if (!eagerTimer) eagerTimer = setTimeout(pumpEagerQueue, 20)
  }
  const getEagerIO = () => {
    if (eagerIO) return eagerIO
    eagerIO = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        const el = entry.target
        eagerIO.unobserve(el)
        enqueueEagerEvent(el)
      }
    }, { rootMargin: "800px 0px" })
    return eagerIO
  }
  const eagerLoadActivityRatings = () => {
    const events = document.querySelectorAll(".ActivityFeedContainer .Panel.Event")
    if (!events.length) return
    const io = getEagerIO()
    for (const el of events) {
      if (eagerTriggered.has(el)) continue
      // Only mark observed once React fiber actually has GetEvent (fixes skipping posts before mount finishes)
      if (eagerObserved.has(el)) {
        const rb = el.querySelector(".RatingBar")
        if (rb && rb.textContent.trim().replace(/\s+/g, "") === "00") enqueueEagerEvent(el)
        continue
      }
      const props = getEventHoverProps(el)
      if (!props) continue
      eagerObserved.add(el)
      io.observe(el)
    }
  }

  // Gently preload Steam's JustLoad Activity wrappers (capped at 20 per page) so posts don't pop in while scrolling
  const preloadedVO = new WeakSet()
  const preloadQueue = []
  let preloadTimer = 0
  let preloadBanner = null
  let preloadCount = 0
  const PRELOAD_CAP = 20
  const pumpPreloadQueue = () => {
    preloadTimer = 0
    const curBanner = document.querySelector(BANNER)
    if (curBanner !== preloadBanner) {
      preloadQueue.length = 0
      preloadBanner = curBanner
      preloadCount = 0
    }
    while (preloadQueue.length && preloadCount < PRELOAD_CAP) {
      const fn = preloadQueue.shift()
      preloadCount++
      try { fn(true) } catch {}
      break
    }
    if (preloadQueue.length && preloadCount < PRELOAD_CAP) {
      preloadTimer = setTimeout(pumpPreloadQueue, 120)
    }
  }
  const preloadActivityDays = () => {
    const curBanner = document.querySelector(BANNER)
    if (curBanner !== preloadBanner) {
      preloadQueue.length = 0
      preloadBanner = curBanner
      preloadCount = 0
    }
    if (preloadCount >= PRELOAD_CAP) return
    const feed = document.querySelector(".ActivityFeedContainer")
    if (!feed) return
    for (const el of feed.querySelectorAll(".AppActivityDay > div > div, .Panel.Event")) {
      const fk = Object.keys(el).find(k => k.startsWith("__reactFiber$"))
      let f = fk ? el[fk] : null
      for (let i = 0; i < 6 && f; i++) {
        const p = f.memoizedProps
        if (p?.trigger === "once" && typeof p.onVisibilityChange === "function" && !preloadedVO.has(f)) {
          preloadedVO.add(f)
          preloadQueue.push(p.onVisibilityChange)
        }
        f = f.return
      }
    }
    if (preloadQueue.length && !preloadTimer) preloadTimer = setTimeout(pumpPreloadQueue, 180)
  }

  // Fast pass runs on navigation/critical changes; heavy DOM scans are throttled to cut Game Page lag
  let heavyTimer = 0
  let heavyLast = 0
  const HEAVY_INTERVAL = 140
  const runHeavyWatch = () => {
    heavyTimer = 0
    heavyLast = performance.now()
    placeScrollTop()
    markLinks()
    markStats()
    listCards()
    placeCopy()
    fitLinks()
    markSections()
    styleAchievements()
    styleCards()
    styleDlc()
    styleNewContentReleased()
    styleCommunity()
    styleReview()
    styleActivity()
    styleScreenshotPosts()
    eagerLoadActivityRatings()
    preloadActivityDays()
    markFriends()
    friendsTabs()
    enrichPlayedFriends()
    syncFriendsCollapse()
    friendFrames()
  }
  const scheduleHeavyWatch = () => {
    if (heavyTimer) return
    const wait = HEAVY_INTERVAL - (performance.now() - heavyLast)
    if (wait <= 0) runHeavyWatch()
    else heavyTimer = setTimeout(runHeavyWatch, wait)
  }

  // The banner is made anew for every game page
  const watch = (immediate = false) => {
    markGamePage()
    waitTiles()
    syncTags()
    syncLogoEditor()
    eagerLoadActivityRatings()
    const banner = document.querySelector(BANNER)
    if (banner) { fitView(); backdrop(banner) }
    else document.querySelector(".nk-gp-backdrop")?.remove() // home, collections: no banner behind them
    if (banner !== watched) {
      if (watched) resize.unobserve(watched)
      watched = banner
      if (banner) resize.observe(banner)
      immediate = true
    }
    if (immediate) {
      if (heavyTimer) { clearTimeout(heavyTimer); heavyTimer = 0 }
      runHeavyWatch()
    } else {
      scheduleHeavyWatch()
    }
  }

  // Threshold fade on scroll: rAF-throttled + cached boolean so scroll stays smooth
  let boundScroll = null
  let scrollRaf = 0
  let lastScrolled = false
  const applyScrolled = () => {
    scrollRaf = 0
    const next = !!boundScroll && boundScroll.scrollTop >= 360
    if (next !== lastScrolled) {
      lastScrolled = next
      root.classList.toggle("nk-gp-scrolled", next)
    }
  }
  const onScroll = () => {
    if (!scrollRaf) scrollRaf = requestAnimationFrame(applyScrolled)
  }
  const bindScroll = () => {
    const sc = document.querySelector(SCROLL)
    if (sc === boundScroll) return applyScrolled()
    if (boundScroll) boundScroll.removeEventListener("scroll", onScroll)
    boundScroll = sc
    if (boundScroll) boundScroll.addEventListener("scroll", onScroll, { passive: true })
    applyScrolled()
  }

  const isOwnNode = node => {
    if (!node || node.nodeType !== 1) return false
    const c = node.className
    return typeof c === "string" && (c.includes("nk-ncr-") || c.includes("nk-gp-ach-ring") || c.includes("nk-ny-snow"))
  }
  let queued = false
  new MutationObserver(records => {
    let relevant = false
    for (const r of records) {
      if (r.type !== "childList") continue
      if (isOwnNode(r.target)) continue
      let hasForeign = false
      for (const n of r.addedNodes) if (!isOwnNode(n)) { hasForeign = true; break }
      if (!hasForeign) for (const n of r.removedNodes) if (!isOwnNode(n)) { hasForeign = true; break }
      if (hasForeign) { relevant = true; break }
    }
    if (!relevant || queued) return
    queued = true
    requestAnimationFrame(() => { queued = false; watch(false); bindScroll() })
  }).observe(document.body, { childList: true, subtree: true })
  watch(true)
  bindScroll()
})()
