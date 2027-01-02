// Contributor badges (site + client) | Data in Users/Badges/badges-data.js

;(() => {
  "use strict"

  const DATA_FILE = "Users/Badges/badges-data.js"
  const FALLBACK_BASE = "https://millennium.host/v1/themes/NEVKO-UI-REWRITE/Credits/"
  const REMOTE_BASE = "https://raw.githubusercontent.com/dotFelixan/NEVKO-UI/badges/"
  const REMOTE_CDN_BASE = "https://cdn.jsdelivr.net/gh/dotFelixan/NEVKO-UI@badges/"
  const REMOTE_JSON_URL = REMOTE_BASE + "users/badges.json"
  const REMOTE_CACHE_KEY = "nevko-badges-remote-v2"
  const REMOTE_TTL_MS = 60 * 1000 // revalidate quietly after 1 min
  const HASH_SALT = "nevko-badge-v1:"
  const STEAM_ID64_BASE = 76561197960265728n

  const ACCOUNT_BUTTON = ".AccountMenu, ._3yD46y5pd3zOGR7CzKs0mC"
  const NATIVE_TOOLTIP = "._2FxbHJzYoH024ko7zqcJOf"

  // Legacy plaintext id -> user, v2 sha256 hash -> user
  let plainUsers = new Map()
  let hashedUsers = new Map()
  let icons = {}
  let hasHashedUsers = false
  const hashCache = new Map() // steamId64 -> sha256 hex
  const pendingHashes = new Set()
  let hashRefreshQueued = false
  let dataLoaded = false


  // Data

  // currentScript is empty in Millennium modules, find own <script> by name
  function getOwnFolder() {
    const script = document.querySelector('script[src*="Badges"][src*="Contributors.js"]')
    if (!script) return FALLBACK_BASE
    return script.src.replace(/[^/]*$/, "")
  }

  function resolveIconUrl(icon) {
    const val = String(icon || "").trim()
    if (!val) return ""
    if (val.startsWith("<svg") || val.startsWith("data:") || /^https?:\/\//i.test(val)) return val
    return REMOTE_BASE + val.replace(/^\/+/, "")
  }

  function readRemoteCache() {
    try {
      const parsed = JSON.parse(localStorage.getItem(REMOTE_CACHE_KEY) || "null")
      if (!parsed || typeof parsed !== "object" || !parsed.data) return null
      return parsed
    } catch { return null }
  }

  function writeRemoteCache(data) {
    try {
      localStorage.setItem(REMOTE_CACHE_KEY, JSON.stringify({ at: Date.now(), data }))
    } catch { /* no storage */ }
  }

  function isV2Data(data) {
    return !!(data && (data.version >= 2 || data.developers || data.custom_animated || data.custom || data.nevko))
  }

  function loadFallbackScript(onReady) {
    if (window.__nevkoBadgesData && !isV2Data(window.__nevkoBadgesData)) return onReady(window.__nevkoBadgesData)
    const script = document.createElement("script")
    script.src = getOwnFolder() + DATA_FILE
    script.onload = () => onReady(window.__nevkoBadgesData)
    script.onerror = () => onReady(null)
    document.head.appendChild(script)
  }

  const isClientHost = () => /(^|\.)steamloopback\.host$/i.test(location.hostname)

  async function fetchRemoteBadges(bust = false, revalidate = false) {
    const controller = typeof AbortController === "function" ? new AbortController() : null
    const timer = controller ? setTimeout(() => controller.abort(), 6000) : 0
    try {
      const url = bust ? `${REMOTE_JSON_URL}?t=${Date.now()}` : REMOTE_JSON_URL
      const res = await fetch(url, {
        cache: bust ? "no-store" : (revalidate ? "no-cache" : "default"),
        signal: controller?.signal
      })
      if (!res.ok) return null
      const json = await res.json()
      if (!isV2Data(json)) return null
      writeRemoteCache(json)
      return json
    } catch {
      return null
    } finally {
      if (timer) clearTimeout(timer)
    }
  }

  function loadData(onReady) {
    const cached = readRemoteCache()
    if (cached) {
      let prevRaw = ""
      try { prevRaw = JSON.stringify(cached.data) } catch {}
      onReady(cached.data)
      if (Date.now() - (cached.at || 0) < REMOTE_TTL_MS) return
      fetchRemoteBadges(false, true).then(fresh => {
        if (!fresh) return
        let nextRaw = ""
        try { nextRaw = JSON.stringify(fresh) } catch {}
        if (!prevRaw || !nextRaw || prevRaw !== nextRaw) onReady(fresh)
      })
      return
    }
    fetchRemoteBadges().then(fresh => {
      if (fresh) return onReady(fresh)
      loadFallbackScript(onReady)
    })
  }

  // Cached ids -> skeleton while fallback loads
  const CACHE_KEY = "nevko-badges-known-ids"

  function readCache() {
    try {
      const ids = JSON.parse(localStorage.getItem(CACHE_KEY))
      return Array.isArray(ids) ? ids.filter(id => typeof id === "string") : []
    } catch { return [] }
  }

  function writeCache() {
    try {
      if (plainUsers.size) localStorage.setItem(CACHE_KEY, JSON.stringify([...plainUsers.keys()]))
    } catch { /* no storage */ }
  }

  function queueHashRefresh() {
    if (hashRefreshQueued) return
    hashRefreshQueued = true
    requestAnimationFrame(() => {
      hashRefreshQueued = false
      if (!dataLoaded) return
      checkedNames = new WeakMap()
      myself = findMyself()
      refresh()
    })
  }

  function requestHash(id) {
    if (pendingHashes.has(id) || hashCache.has(id) || !globalThis.crypto?.subtle) return
    pendingHashes.add(id)
    const bytes = new TextEncoder().encode(HASH_SALT + id)
    crypto.subtle.digest("SHA-256", bytes).then(buf => {
      const hex = [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("")
      hashCache.set(id, hex)
      pendingHashes.delete(id)
      if (hashedUsers.has(hex)) queueHashRefresh()
    }).catch(() => {
      pendingHashes.delete(id)
    })
  }

  function lookupUsers(id) {
    if (!id) return []
    const key = String(id)
    const plain = plainUsers.get(key) || []
    if (!hasHashedUsers) return plain
    const hex = hashCache.get(key)
    if (hex) {
      const hashed = hashedUsers.get(hex) || []
      return plain.length ? (hashed.length ? [...plain, ...hashed] : plain) : hashed
    }
    requestHash(key)
    return plain
  }

  function lookupUser(id) {
    return lookupUsers(id)[0] || null
  }

  const pushEntry = (map, key, entry) => {
    const list = map.get(key)
    if (list) list.push(entry)
    else map.set(key, [entry])
  }

  function applyData(data) {
    if (!data) return false
    const nextPlain = new Map()
    const nextHashed = new Map()
    const nextIcons = data.icons ? { ...data.icons } : {}

    if (isV2Data(data)) {
      const nevkoDef = data.defaults?.nevko || { icon: "standard/nevko-chan.svg", description: "NEVKO-UI Supporter" }
      // Highest -> lowest priority so the primary badge appears first; duplicates append additional badges
      const order = ["developers", "custom_animated", "custom", "nevko"]
      const customExampleSet = new Set()
      for (const cat of order) {
        const list = Array.isArray(data[cat]) ? data[cat] : []
        for (const raw of list) {
          if (!raw) continue
          const def = cat === "nevko" ? nevkoDef : null
          const icon = resolveIconUrl(raw.icon || def?.icon || "")
          const entry = {
            id: raw.id ? String(raw.id) : (raw.hash ? String(raw.hash) : ""),
            hash: raw.hash ? String(raw.hash).toLowerCase() : "",
            badge: raw.badge || icon,
            icon,
            category: cat,
            description: raw.description || def?.description || "",
            tooltip: raw.tooltip || ""
          }
          if (cat === "custom" && icon) customExampleSet.add(icon)
          if (raw.id) pushEntry(nextPlain, String(raw.id), entry)
          if (entry.hash) pushEntry(nextHashed, entry.hash, entry)
        }
      }
      data.customIcons = [...customExampleSet]
      window.__nevkoBadgesData = data
    } else {
      // Legacy format: regular entries first, then legacy
      for (const user of [...(data.users || []), ...(data.users_legacy || [])]) {
        if (user?.id) pushEntry(nextPlain, String(user.id), user)
      }
      window.__nevkoBadgesData = data
    }

    plainUsers = nextPlain
    hashedUsers = nextHashed
    hasHashedUsers = nextHashed.size > 0
    icons = nextIcons
    dataLoaded = true
    return true
  }


  // SteamID

  // accountId -> SteamID64, null on garbage
  function toSteamId64(accountId) {
    if (!/^\d+$/.test(String(accountId ?? ""))) return null
    return String(STEAM_ID64_BASE + BigInt(accountId))
  }

  function idFromProfileLink(href) {
    return href?.match(/\/profiles\/(\d+)/)?.[1] ?? null
  }

  // SteamID from React props (persona / friend)
  function idFromReact(el) {
    const fiberKey = Object.keys(el).find(key => key.startsWith("__reactFiber"))
    let fiber = fiberKey && el[fiberKey]

    for (let depth = 0; fiber && depth < 5; depth++) {
      const props = fiber.memoizedProps
      const long = props?.persona?.m_steamid?.m_ulSteamID
      if (long) return String((BigInt(long.high >>> 0) << 32n) + BigInt(long.low >>> 0))
      if (props?.friend?.m_unAccountID) return toSteamId64(props.friend.m_unAccountID)
      fiber = fiber.return
    }
    return null
  }

  function idFromReactAncestors(el, stopAt) {
    for (let node = el; node && node !== stopAt; node = node.parentElement) {
      const id = idFromReact(node)
      if (id) return id
    }
    return null
  }

  // Own account: live Steam session first, fallback to newest PopupSavedDimensions_<accountId>
  function findMyself() {
    const shared = window.opener || window
    const liveId = shared?.App?.GetCurrentUser?.()?.strSteamID
    if (liveId && /^\d+$/.test(String(liveId))) return lookupUsers(String(liveId))

    let bestAccount = null
    let bestTime = -1

    for (const key of Object.keys(localStorage)) {
      const accountId = key.match(/^PopupSavedDimensions_(\d+)$/)?.[1]
      if (!accountId) continue
      try {
        for (const [, popup] of JSON.parse(localStorage.getItem(key)) || []) {
          if ((popup?.last_used || 0) > bestTime) {
            bestTime = popup.last_used
            bestAccount = accountId
          }
        }
      } catch { /* broken entry */ }
    }

    return bestAccount ? lookupUsers(toSteamId64(bestAccount)) : []
  }


  // Tooltip

  let tooltip = null

  function showTooltip(badge, user, direction) {
    if (!tooltip) {
      tooltip = document.createElement("div")
      tooltip.id = "nevko-tooltip"
    }
    // Always last in body
    if (document.body.lastElementChild !== tooltip) document.body.appendChild(tooltip)

    tooltip.replaceChildren(textSpan("nevko-tooltip-title", user.description))
    if (user.tooltip) tooltip.append(textSpan("nevko-tooltip-sub", user.tooltip))

    const rect = badge.getBoundingClientRect()
    const below = direction === "down"
    const gap = direction === "up-near" ? 4 : 8

    tooltip.style.left = rect.left + rect.width / 2 + "px"
    tooltip.style.top = (below ? rect.bottom + 15 : rect.top - gap) + "px"
    tooltip.style.transform = below ? "translate(-50%, 0)" : "translate(-50%, -100%)"
    tooltip.classList.add("visible")

    // Hide other tooltips while hovering badge
    document.documentElement.classList.add("nevko-badge-hover")
    // Over web page -> popup window (Tooltip Popups.js)
    document.dispatchEvent(new CustomEvent("nevko-badge-tooltip", { detail: { visible: true } }))
  }

  function hideTooltip() {
    tooltip?.classList.remove("visible")
    document.documentElement.classList.remove("nevko-badge-hover")
    document.dispatchEvent(new CustomEvent("nevko-badge-tooltip", { detail: { visible: false } }))
  }

  function textSpan(className, text) {
    const span = document.createElement("span")
    span.className = className
    span.textContent = text
    return span
  }


  // Badge

  // One SVG is inserted many times (list, Quick Access, chat tab): with equal ids every url(#id) points at the first copy,
  // and the badge loses its mask / gradient once that copy is hidden
  let svgCopies = 0
  function withUniqueIds(svg) {
    const ids = [...svg.matchAll(/\sid="([^"]+)"/g)].map(match => match[1])
    if (!ids.length) return svg
    const suffix = `-nk${++svgCopies}`
    for (const id of ids) {
      svg = svg.split(` id="${id}"`).join(` id="${id}${suffix}"`)
        .split(`url(#${id})`).join(`url(#${id}${suffix})`)
        .split(`href="#${id}"`).join(`href="#${id}${suffix}"`)
    }
    return svg
  }

  // Steam recolors everything inside an inactive chat tab (".ChatTab:not(.active) * { fill; stroke }"),
  // CSS beats the fill="" attributes, so the colors are repeated as inline styles
  function pinPaint(svg) {
    if (!svg) return
    const elements = [svg]
    elements.push.apply(elements, svg.querySelectorAll("*"))
    for (const el of elements) {
      const fallback = el === svg ? "initial" : "inherit";
      const fill = el.getAttribute("fill");
      const stroke = el.getAttribute("stroke");
      el.style["fill"] = fill || fallback;
      el.style["stroke"] = stroke || fallback;
    }
  }

  // size: "full" (profile), "mini" (after name), "modern" (client lists)
  // pending = from cache, skeleton only
  function createBadge(user, { size = "mini", tooltipDirection = "up" } = {}) {
    const badge = document.createElement("span")
    badge.className = size === "full" ? "nevko-badge" : `nevko-badge-${size}`
    badge.dataset.steamid = user.id

    if (user.pending) {
      badge.classList.add(SKELETON)
      return badge
    }

    const icon = user.icon || icons[user.badge] || ""
    badge.dataset.nkIcon = icon
    if (icon.trimStart().startsWith("<svg")) {
      badge.innerHTML = withUniqueIds(icon)
      pinPaint(badge.querySelector("svg"))
    } else if (icon) {
      const img = document.createElement("img")
      img.alt = ""
      img.draggable = false
      const tryFallback = () => {
        if (img.dataset.nkFallback) return
        img.dataset.nkFallback = "1"
        if (icon.startsWith(REMOTE_BASE)) {
          img.src = REMOTE_CDN_BASE + icon.slice(REMOTE_BASE.length)
        } else if (/^https?:\/\//i.test(icon)) {
          img.src = icon + (icon.includes("?") ? "&" : "?") + "nk=1"
        }
      }
      img.addEventListener("error", tryFallback, { once: true })
      img.src = icon
      // Skeleton until image is ready; if cached as broken (0x0), swap to CDN fallback immediately
      if (img.complete && img.naturalWidth === 0) {
        tryFallback()
      } else if (!img.complete) {
        badge.classList.add(SKELETON)
        img.decode().catch(() => {}).finally(() => {
          if (img.complete && img.naturalWidth === 0) tryFallback()
          badge.classList.remove(SKELETON)
          reveal(badge)
        })
      }
      badge.append(img)
    }

    if (revealIds.has(user.id)) reveal(badge)

    badge.addEventListener("mouseenter", () => showTooltip(badge, user, tooltipDirection))
    badge.addEventListener("mouseleave", hideTooltip)
    return badge
  }

  const BADGE_SELECTOR = ".nevko-badge, .nevko-badge-mini, .nevko-badge-modern"
  const SKELETON = "nevko-badge-skeleton"
  // Reveal once, then drop the class (otherwise replays on Quick Access paging)
  const REVEAL = "nevko-badge-reveal"
  const revealIds = new Set() // had skeleton

  function reveal(badge) {
    badge.classList.add(REVEAL)
    badge.addEventListener("animationend", () => badge.classList.remove(REVEAL), { once: true })
  }
  const findBadges = el => [...el.querySelectorAll(BADGE_SELECTOR)]
  const removeBadges = el => { for (const b of el.querySelectorAll(BADGE_SELECTOR)) b.remove() }
  const createBadges = (users, opts) => users.map(u => createBadge(u, opts))


  // Places

  // Site Profile
  function profilePage() {
    const id = window.g_rgProfileData?.steamid || idFromProfileLink(location.pathname)
    const users = id ? lookupUsers(id) : []
    const name = document.querySelector(".actual_persona_name")
    if (!name) return
    const existing = findBadges(name)
    if (existing.length && badgesMatch(existing, users)) return
    removeBadges(name)
    if (!users.length) return
    name.append(...createBadges(users, { size: "full" }))
  }

  // Comment Authors (name link, not avatar link)
  function comments() {
    for (const link of document.querySelectorAll(".commentthread_comment_author a[data-miniprofile]")) {
      if (link.querySelector("img")) continue
      const users = lookupUsers(toSteamId64(link.dataset.miniprofile))
      const existing = findBadges(link)
      if (existing.length && badgesMatch(existing, users)) continue
      removeBadges(link)
      if (users.length) link.append(...createBadges(users))
    }
  }

  // Site Friend Blocks (two layouts)
  const FRIEND_BLOCKS = [
    { block: ".friendBlock", content: ".friendBlockContent", link: ".friendBlockLinkOverlay" },
    { block: ".friend_block_v2", content: ".friend_block_content", link: ".selectable_overlay" },
  ]

  function friendBlocks() {
    for (const layout of FRIEND_BLOCKS) {
      for (const block of document.querySelectorAll(layout.block)) {
        const content = block.querySelector(layout.content)
        if (!content) continue

        const link = block.querySelector(layout.link)
        const miniprofile = block.dataset.miniprofile || link?.dataset.miniprofile
        const id = block.dataset.steamid
          || (miniprofile && toSteamId64(miniprofile))
          || idFromProfileLink(link?.getAttribute("href"))
        const users = id ? lookupUsers(id) : []
        const existing = findBadges(content)
        if (existing.length && badgesMatch(existing, users)) continue
        removeBadges(content)
        if (users.length) appendAfterName(content, createBadges(users))
      }
    }
  }

  // Wrap name text node so badges go right after it
  function appendAfterName(content, badges) {
    const first = content.firstChild
    if (first?.nodeType === Node.TEXT_NODE) {
      const wrapper = document.createElement("span")
      wrapper.textContent = first.textContent
      wrapper.append(...badges)
      first.replaceWith(wrapper)
    } else if (first?.nodeType === Node.ELEMENT_NODE) {
      first.append(...badges)
    } else {
      content.append(...badges)
    }
  }

  const badgeMatches = (badge, user) => {
    if (!badge || !user) return false
    const icon = user.icon || icons[user.badge] || ""
    return badge.dataset.steamid === user.id && badge.dataset.nkIcon === icon
  }

  const badgesMatch = (els, users) => {
    if (!Array.isArray(els) || !Array.isArray(users)) return false
    if (els.length !== users.length) return false
    for (let i = 0; i < els.length; i++) {
      if (!badgeMatches(els[i], users[i])) return false
    }
    return true
  }

  // Account Button
  function accountButton(myself) {
    const button = document.querySelector(ACCOUNT_BUTTON)
    if (!button) return
    const users = Array.isArray(myself) ? myself : (myself ? [myself] : [])
    const existing = findBadges(button)
    if (existing.length && badgesMatch(existing, users)) return
    removeBadges(button)
    if (!users.length) return
    const nameDiv = [...button.children].find(el => el.tagName === "DIV" && !el.className)
    nameDiv?.after(...createBadges(users, { tooltipDirection: "down" }))
  }

  // Own Name in Friends Header (no React props)
  function myNameInFriends(myself) {
    const name = document.querySelector(".currentUserContainer .playerName, .currentUserContainer [class*='playerName']")
    if (!name) return
    const users = Array.isArray(myself) ? myself : (myself ? [myself] : [])
    const existing = findBadges(name)
    if (existing.length && badgesMatch(existing, users)) return
    removeBadges(name)
    if (!users.length) return
    const badges = createBadges(users, { size: "modern", tooltipDirection: "down" })
    for (const badge of badges) badge.classList.add("nevko-badge-current-user")
    name.append(...badges)
  }

  // Client Names | Steam reuses nodes, cache by text
  let checkedNames = new WeakMap() // element -> { text, users }

  function clientNames(doc) {
    // .speakerName: name above the messages in a chat
    for (const name of doc.querySelectorAll(".playerName, [class*='playerName'], .rcp-name, .speakerName")) {
      // Skip Quick Access container
      if (name.matches("[class*='playerNameQuickAccessContainer']")) continue

      // Recent Chats plugin rows: no persona in React, id is put on the row by Friends Tabs.js
      const chatRow = name.matches(".rcp-name") ? name.closest(".rcp-row-wrapper") : null
      if (chatRow && !chatRow.dataset.nkAccountid) continue // not set yet, check again later

      const text = name.textContent
      let checked = checkedNames.get(name)

      if (checked?.text !== text) {
        const id = chatRow ? toSteamId64(chatRow.dataset.nkAccountid) : idFromReactAncestors(name, doc.body)
        checked = { text, users: lookupUsers(id) }
        checkedNames.set(name, checked)
      }

      const existing = findBadges(name)
      // Handled by myNameInFriends
      if (existing.some(b => b.classList.contains("nevko-badge-current-user"))) continue
      if (existing.length && badgesMatch(existing, checked.users)) continue
      removeBadges(name)
      if (checked.users.length) {
        name.append(...createBadges(checked.users, { size: "modern", tooltipDirection: "up-near" }))
      }
    }
  }

  // Mini Profile | Site reuses one popup and loads late, compare avatar / name
  let hovered = null // { id, avatar, name }

  const AVATAR_IMG = "img[src*='avatars']"
  const avatarHashIn = el => el?.querySelector(AVATAR_IMG)?.src.match(/[0-9a-f]{40}/i)?.[0].toLowerCase() ?? null

  // Text without our badge
  function ownText(el) {
    let text = ""
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.parentElement.closest(BADGE_SELECTOR)) text += node.nodeValue + " "
    }
    return text.replace(/\s+/g, " ").trim()
  }

  // First line = name
  function firstLine(el) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.nodeValue.replace(/\s+/g, " ").trim()
      if (text) return text
    }
    return null
  }

  function rememberHoveredUser(event) {
    const el = event.target instanceof Element && event.target.closest("[data-miniprofile], [data-steamid]")
    if (!el) return
    const id = el.dataset.steamid || toSteamId64(el.dataset.miniprofile)
    if (!id || id === hovered?.id) return

    // Avatar / name may be in a sibling with the same SteamID
    const attr = el.dataset.steamid ? "data-steamid" : "data-miniprofile"
    const peers = [el, ...document.querySelectorAll(`[${attr}="${el.getAttribute(attr)}"]`)]
    const avatar = peers.map(avatarHashIn).find(Boolean) ?? null
    const name = peers.map(peer => firstLine(peer.querySelector(".friend_block_content, .friendBlockContent") || peer)).find(Boolean) ?? null

    hovered = { id, avatar, name }
    scheduleRefresh()
  }

  // Popup shows hovered user?
  function popupShowsHovered(popup, nameEl) {
    if (!hovered) return false
    const popupAvatar = avatarHashIn(popup)
    if (popupAvatar && hovered.avatar) return popupAvatar === hovered.avatar

    const popupName = ownText(nameEl)
    if (popupName && hovered.name) return popupName.includes(hovered.name) || hovered.name.includes(popupName)
    return true // nothing to compare
  }

  function miniProfile() {
    const popup = document.querySelector(
      ".miniprofile_container, " +
      ":is([class*='HoverPosition'], [class*='HoverPopup']) [class*='miniProfile'], " +
      "[class*='HoverPosition'][class*='miniProfile'], " +
      ".client_chat_frame [class*='miniProfile']"
    )
    if (!popup) return

    const label = popup.querySelector("[class*='personaNameLabel']")
    const webName = popup.querySelector(".persona")
    const name = label || popup.querySelector("[class*='personaName']") || webName
    if (!name) return

    // Popup fingerprint: avatar or name
    const shownKey = avatarHashIn(popup) || ownText(name)

    // Client: SteamID from React | Site: check last hover
    const id = idFromReactAncestors(name, popup)
      || (popupShowsHovered(popup, name) ? hovered.id : null)
    const users = id ? lookupUsers(id) : []

    // Same user & same badges already set
    const existing = findBadges(popup)
    if (existing.length && existing[0].dataset.shownKey === shownKey && badgesMatch(existing, users)) return

    // Other user or updated badge list
    removeBadges(popup)
    if (!users.length) return

    const newBadges = createBadges(users, { tooltipDirection: "up-near" })
    for (const b of newBadges) b.dataset.shownKey = shownKey
    if (label) {
      label.append(...newBadges)
    } else if (name === webName) {
      Object.assign(webName.style, { display: "inline-flex", alignItems: "center", gap: "4px" })
      webName.append(...newBadges)
    } else {
      name.after(...newBadges)
    }
  }


  // Start

  // Friends list in iframe
  function getDocuments() {
    const docs = [document]
    for (let i = 0; i < window.frames.length; i++) {
      try {
        const doc = window.frames[i].document
        if (doc?.body) docs.push(doc)
      } catch { /* cross-origin */ }
    }
    return docs
  }

  let myself = null

  function refresh() {
    profilePage()
    comments()
    friendBlocks()
    accountButton(myself)
    myNameInFriends(myself)
    getDocuments().forEach(clientNames)
    miniProfile()
  }

  // Batch mutations, update once per frame
  let refreshQueued = false
  function scheduleRefresh() {
    if (refreshQueued) return
    refreshQueued = true
    requestAnimationFrame(() => {
      refreshQueued = false
      refresh()
    })
  }

  // Text changes: names only
  function onMutations(records) {
    const relevant = records.some(record => record.type === "childList"
      || record.target.parentElement?.closest(".playerName, [class*='playerName'], .speakerName"))
    if (relevant) scheduleRefresh()
  }

  const watched = new WeakSet()
  function watchDocuments() {
    for (const doc of getDocuments()) {
      if (watched.has(doc)) continue
      watched.add(doc)
      new MutationObserver(onMutations).observe(doc.body, { childList: true, subtree: true, characterData: true })
    }
  }

  function injectStyles() {
    const style = document.createElement("style")
    style.id = "nevko-badges-style"
    style.textContent = STYLES
    document.head.append(style)
  }

  let started = false
  function startWatching() {
    if (started) return
    started = true
    injectStyles()
    document.addEventListener("mouseenter", rememberHoveredUser, true)
    window.addEventListener("load", watchDocuments, true) // new iframes
    watchDocuments()
  }

  // Clear skeletons and checked names
  function dropSkeletons() {
    for (const doc of getDocuments()) {
      for (const el of doc.querySelectorAll("." + SKELETON + ":not(:has(img))")) {
        revealIds.add(el.dataset.steamid)
        el.remove()
      }
    }
    checkedNames = new WeakMap()
  }

  // Skeletons from cache first (only when no remote v2 cache exists yet)
  function startFromCache() {
    if (readRemoteCache()) return
    const ids = readCache()
    if (!ids.length) return
    plainUsers = new Map(ids.map(id => [id, [{ id, pending: true }]]))
    myself = findMyself()
    startWatching()
    refresh()
  }

  function start(data) {
    const ok = applyData(data)
    if (started) dropSkeletons()
    if (!ok) {
      plainUsers = new Map()
      hashedUsers = new Map()
      hasHashedUsers = false
      return
    }
    writeCache()
    myself = findMyself()
    startWatching()
    refresh()
    revealIds.clear() // no animation after this
  }

  const STYLES = `
    .nevko-badge,
    .nevko-badge-mini,
    .nevko-badge-modern {
      display: inline-flex;
      align-items: center;
      vertical-align: middle;
      flex-shrink: 0;
    }

    /* Skeleton + Reveal */
    .nevko-badge-skeleton {
      min-width: 16px;
      min-height: 16px;
      border-radius: 3px;
      background: linear-gradient(90deg,
        var(--skeleton-color, rgba(255,255,255,.06)) 0%,
        var(--skeleton-shine, rgba(255,255,255,.16)) 50%,
        var(--skeleton-color, rgba(255,255,255,.06)) 100%) 0 0 / 200% 100%;
      animation: nevko-skeleton 1.4s linear infinite;
    }
    .nevko-badge.nevko-badge-skeleton { min-width: 20px; min-height: 20px; }
    .nevko-badge-skeleton > img { opacity: 0; }
    .nevko-badge-reveal > :is(svg, img) {
      animation: nevko-badge-in .15s ease-out;
    }
    @keyframes nevko-skeleton {
      from { background-position: 100% 0; }
      to { background-position: -100% 0; }
    }
    @keyframes nevko-badge-in {
      from { opacity: 0; }
    }
    /* One gap before the badge everywhere: places of the theme do not set their own */
    :root { --nk-badge-gap: 5px; }
    .nevko-badge,
    .nevko-badge-mini { margin: -4px 0 0 var(--nk-badge-gap); }
    .nevko-badge-modern { margin: 0 0 0 var(--nk-badge-gap); }
    :is(.nevko-badge, .nevko-badge-mini, .nevko-badge-modern) + :is(.nevko-badge, .nevko-badge-mini, .nevko-badge-modern) {
      margin-left: 3px !important;
    }

    .nevko-badge svg,
    .nevko-badge img { width: 20px; height: 20px; filter: drop-shadow(0 1px 2px var(--shadow-soft, rgba(0,0,0,.3))); }
    .nevko-badge-mini :is(svg, img),
    .nevko-badge-modern :is(svg, img) { width: 16px; height: 16px; filter: drop-shadow(0 1px 1px var(--shadow-soft, rgba(0,0,0,.3))); }

    /* Account Button */
    :is(${ACCOUNT_BUTTON}) .nevko-badge-mini { margin: 0 2px; }

    /* Own Name in Friends Header */
    .nevko-badge-current-user {
      position: relative;
      top: -1px;
      z-index: 10;
    }

    /* Ellipsis, badge stays */
    [class*='statusAndName'],
    [class*='playerNameQuickAccessContainer'] { min-width: 0; overflow: hidden; }
    .playerName,
    [class*='playerName'] { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

    /* Site friend blocks clip content */
    .friendBlockContent,
    .friend_block_content { overflow: visible !important; }
    :is(.friendBlockContent, .friend_block_content) .nevko-badge-mini {
      position: relative;
      z-index: 3;
      cursor: default;
      margin-top: -4px !important;
    }
    :is(.miniprofile_container, .miniprofile_playersection) .player_content .nevko-badge-mini {
      position: relative;
      z-index: 3;
      margin-top: 0;
    }

    /* Hide other tooltips on hover */
    .nevko-badge-hover ${NATIVE_TOOLTIP},
    .nevko-badge-hover #nk-anchor-tooltip,
    .nevko-badge-hover #nk-rich-presence-tooltip { visibility: hidden !important; }

    #nevko-tooltip {
      position: fixed;
      z-index: 999999;
      display: flex;
      flex-direction: column;
      padding: 6px 10px;
      border-radius: 2px;
      background: var(--tooltip-background, #696773);
      color: var(--tooltip-text, #E0E1E6);
      font-size: 13px;
      white-space: nowrap;
      pointer-events: none;
      user-select: none;
      box-shadow: 1px 1px 8px var(--shadow-soft, rgba(0,0,0,.3)), 2px 2px 16px 1px var(--shadow-soft, rgba(0,0,0,.3));
      opacity: 0;
      transition: opacity .2s;
    }
    #nevko-tooltip.visible { opacity: 1; }
    #nevko-tooltip .nevko-tooltip-sub { font-size: 11px; color: var(--tooltip-subtext, #9c9aa6); }
  `

  const begin = () => {
    startFromCache()
    loadData(start)
  }
  window.addEventListener("storage", event => {
    if (event.key !== REMOTE_CACHE_KEY || !event.newValue) return
    try {
      const parsed = JSON.parse(event.newValue)
      if (parsed && typeof parsed === "object" && isV2Data(parsed.data)) start(parsed.data)
    } catch { /* ignore invalid cache */ }
  })
  window.__nkRefreshBadges = async () => {
    try { localStorage.removeItem(REMOTE_CACHE_KEY) } catch {}
    const fresh = await fetchRemoteBadges(true)
    if (fresh) {
      start(fresh)
      return true
    }
    return false
  }
  document.readyState === "loading"
    ? document.addEventListener("DOMContentLoaded", begin, { once: true })
    : begin()
})()
