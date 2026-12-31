// Beta / Alpha / Untested / Plugin badges next to theme settings
// Add to BADGES: "Setting Name": { label: "Beta", color: "#FFA500", tooltip: "..." } (tooltip optional)

;(() => {
  "use strict"

  const UNSTABLE = "This feature is not yet stable and is still in development."
  const BETA = { label: "Beta", color: "var(--badge-beta-color)", tooltip: UNSTABLE }
  const ALPHA = { label: "Alpha", color: "var(--badge-alpha-color)", tooltip: UNSTABLE }
  const UNFINISHED = { label: "Unfinished", color: "var(--badge-unfinished-color)", tooltip: "This feature is not finished yet and may not work." }
  const PLACEHOLDER = { label: "Placeholder", color: "var(--badge-unfinished-color)", tooltip: "Placeholder only - this feature has no functionality yet." }
  const UNTESTED = { label: "Untested", color: "var(--badge-untested-color)", tooltip: "This feature has not been fully tested yet and may behave unexpectedly." }
  const PLUGIN = { label: "Plugin", color: "var(--badge-plugin-color)", tooltip: "Requires the Recent Chats plugin to work correctly." }
  const LINUX_ISSUE = { label: "Linux Issue", color: "var(--badge-linux-color)", tooltip: "On Linux, Popup Windows (Steam's standard menus) has visual issues. In Window is recommended, Popup Windows (Experimental) tries to fix them." }
  const IS_LINUX = /Linux/.test(navigator.userAgent)

  const BADGES = {
    "Hide Avatar Frames": BETA,
    "Default Friends Tab": PLUGIN,
    "Faded Deleted Messages": ALPHA,
    "Save Deleted Messages": ALPHA,
    "Menu Rendering": IS_LINUX ? LINUX_ISSUE : UNTESTED,
    "Button Press Animation": BETA,
    "Context Menu": ALPHA,
    "Emoticon Side Panel": ALPHA,
    "Emoticons in Message Field": ALPHA,
    "Compact Downloads Button": BETA,
    "Blur Account Name": UNFINISHED,
    "Streamer Mode": PLACEHOLDER,
    "Blur Friends List": PLACEHOLDER,
    "Blur SteamID & Friend Code": PLACEHOLDER,
    "Blur Chat Messages": PLACEHOLDER,
    "Blur Notifications & Market": PLACEHOLDER,
    "Blur Email & Phone": PLACEHOLDER,
    "Hide Recent Activity": PLACEHOLDER,
    "Tooltip Style": PLACEHOLDER,
    "Copy SteamID": BETA,
    "Skip Special Offers Popup": BETA,
    "Time Format": BETA,
    "UI Font": BETA,
    "Reduce Motion": BETA,
    "Scrollbars": BETA,
    "Mini-Profile Backgrounds": BETA,
    "Bypass Link Filter": BETA,
  }


  // Find Labels

  // Added text nodes only
  function findLabels(root) {
    if (root.nodeType === Node.TEXT_NODE) return checkTextNode(root)
    if (root.nodeType !== Node.ELEMENT_NODE) return

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) checkTextNode(node)
  }

  function resolveBadge(label, fallbackText) {
    if (!label.matches?.(".FieldLabel, [class*='FieldLabel_']")) return null
    if (BADGES[fallbackText]) return BADGES[fallbackText]
    const row = label.closest?.("[data-condition], [data-nk-orig-key]")
    const key = row?.getAttribute("data-nk-orig-key") || row?.getAttribute("data-condition") || label.dataset?.nkOrigKey
    return key ? (BADGES[key] || null) : null
  }

  function checkTextNode(node) {
    const label = node.parentElement
    if (!label || label.classList?.contains("nk-badge") || label.querySelector(":scope > .nk-badge")) return
    const text = node.textContent.trim()
    if (!text) return
    const badge = resolveBadge(label, text)
    if (!badge) return
    addBadge(label, badge)
  }


  // Badge & Tooltip

  const liveBadges = new Map() // badge -> { key, fallbackTooltip }
  let tooltip = null

  function localizeBadge(badgeObj) {
    const st = window.NEVKO_SETTINGS_TEXT
    if (st?.badge) {
      const tr = st.badge(badgeObj.label)
      if (tr) return tr
    }
    return badgeObj
  }

  function addBadge(label, badgeObj) {
    const tr = localizeBadge(badgeObj)
    const badge = document.createElement("span")
    badge.className = "nk-badge"
    badge.dataset.nkBadgeKey = badgeObj.label
    badge.textContent = tr.label
    badge.style.backgroundColor = badgeObj.color
    label.append(badge)

    if (badgeObj.tooltip) liveBadges.set(badge, badgeObj)
  }

  // Shared mousemove (mouseenter may not reach badge)
  let hovered = null
  let frameRequested = false

  function onMouseMove(event) {
    if (frameRequested || !liveBadges.size) return
    frameRequested = true
    requestAnimationFrame(() => {
      frameRequested = false
      updateHover(event.clientX, event.clientY)
    })
  }

  function updateHover(x, y) {
    let found = null
    for (const badge of liveBadges.keys()) {
      // Settings closed
      if (!badge.isConnected) {
        liveBadges.delete(badge)
        continue
      }
      const r = badge.getBoundingClientRect()
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) found = badge
    }

    if (found === hovered) return
    hovered = found
    found ? showTooltip(found) : hideTooltip()
  }

  function showTooltip(badge) {
    if (!tooltip) {
      tooltip = document.createElement("span")
      tooltip.className = "nk-tooltip"
      // In <html>, no clipping
      document.documentElement.append(tooltip)
    }
    const r = badge.getBoundingClientRect()
    const tr = localizeBadge(liveBadges.get(badge))
    tooltip.textContent = tr.tooltip || ""
    tooltip.style.left = `${r.left - 40}px`
    tooltip.style.top = `${r.bottom + 6}px`
    tooltip.style.opacity = "1"
  }

  function hideTooltip() {
    if (tooltip) tooltip.style.opacity = "0"
  }


  // Start

  function injectStyles() {
    const style = document.createElement("style")
    style.id = "nevko-badge-style"
    style.textContent = `
      .nk-badge {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        align-self: center;
        flex-shrink: 0;
        box-sizing: border-box;
        height: 16px;
        margin-left: 10px;
        padding: 0 6px;
        border-radius: 3px;
        color: var(--text-dark-color);
        font-size: 10px;
        font-weight: bold;
        line-height: 1;
        letter-spacing: .04em;
        text-transform: uppercase;
        user-select: none;
        cursor: default;
      }
      .nk-tooltip {
        position: fixed !important;
        z-index: 2147483647 !important;
        padding: 6px 8px !important;
        border-radius: 2px !important;
        background-color: var(--tooltip-background) !important;
        color: var(--tooltip-text) !important;
        font-family: "Motiva Sans", Arial, Helvetica, sans-serif !important;
        font-size: 13px !important;
        white-space: nowrap !important;
        box-shadow: 1px 1px 8px var(--tooltip-shadow), 2px 2px 16px 1px var(--tooltip-shadow) !important;
        pointer-events: none !important;
        user-select: none !important;
        opacity: 0;
        transition: opacity .25s !important;
      }
    `
    document.head.append(style)
  }

  function init() {
    injectStyles()
    findLabels(document.body)

    // Text changes too
    new MutationObserver(records => {
      for (const record of records) {
        if (record.type === "characterData") checkTextNode(record.target)
        else record.addedNodes.forEach(findLabels)
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true })

    document.addEventListener("mousemove", onMouseMove, { passive: true })
    window.addEventListener("nevko-settings-text", () => {
      for (const badge of liveBadges.keys()) {
        if (!badge.isConnected) continue
        const obj = liveBadges.get(badge)
        const tr = localizeBadge(obj)
        badge.textContent = tr.label
      }
    })
  }

  document.readyState === "loading"
    ? document.addEventListener("DOMContentLoaded", init, { once: true })
    : init()
})()
