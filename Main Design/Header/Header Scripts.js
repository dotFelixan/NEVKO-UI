// Whole main header button is clickable (not only text) + applies custom main button order & visibility from Theme Settings

;(() => {
  "use strict"

  const MAIN_BUTTON = "._7AlhCx3XGzBeIrQaCneUD"
  const BUTTON_TEXT = "._19axKcqYRuaJ8vdYKYmtTQ"
  const ORDER_KEY = "nk-header-main-order"
  const HIDDEN_KEY = "nk-header-main-hidden"
  const RIGHT_ORDER_KEY = "nk-header-right-order"
  const RIGHT_HIDDEN_KEY = "nk-header-right-hidden"
  const BASE_IDS = ["store", "library", "community", "profile"]
  const DEFAULT_ORDER = ["arrL", "library", "store", "community", "profile", "arrR"]
  const DEFAULT_HIDDEN = ["profile"]
  const RIGHT_IDS = ["add", "modes", "downloads", "friends", "news", "notif", "acc"]
  const DEFAULT_RIGHT_ORDER = ["add", "modes", "downloads", "friends", "news", "notif", "acc"]
  const DEFAULT_RIGHT_HIDDEN = ["modes", "news"]

  const normalizeRightOrder = raw => {
    const order = raw.filter(id => RIGHT_IDS.includes(id))
    for (const id of RIGHT_IDS) {
      if (order.includes(id)) continue
      if (id === "news") {
        const notifIdx = order.indexOf("notif")
        if (notifIdx !== -1) { order.splice(notifIdx, 0, id); continue }
      }
      order.push(id)
    }
    return order
  }

  const readJson = (key, fallback) => {
    try {
      const raw = localStorage.getItem(key)
      if (!raw) return fallback
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? parsed : fallback
    } catch {
      return fallback
    }
  }

  function applyLayout() {
    const savedOrder = readJson(ORDER_KEY, DEFAULT_ORDER).filter(id => DEFAULT_ORDER.includes(id))
    for (const id of DEFAULT_ORDER) if (!savedOrder.includes(id)) savedOrder.push(id)
    const hidden = new Set(readJson(HIDDEN_KEY, DEFAULT_HIDDEN).filter(id => DEFAULT_ORDER.includes(id)))

    const buttons = document.querySelectorAll(MAIN_BUTTON)
    const arrows = document.querySelectorAll("._25lBLzuVeYAUG279up4xP8")
    const arrowFallback = arrows.length >= 2 ? arrows : document.querySelectorAll(".SuperNav > svg")
    const leftMap = {
      arrL: arrowFallback[0],
      arrR: arrowFallback[1],
      store: buttons[0],
      library: buttons[1],
      community: buttons[2],
      profile: buttons[3],
    }
    for (const id of DEFAULT_ORDER) {
      const el = leftMap[id]
      if (!el) continue
      el.style.setProperty("order", String(savedOrder.indexOf(id) + 1), "important")
      if (hidden.has(id)) el.style.setProperty("display", "none", "important")
      else el.style.removeProperty("display")
    }

    const rightOrder = normalizeRightOrder(readJson(RIGHT_ORDER_KEY, DEFAULT_RIGHT_ORDER))
    const rightHidden = new Set(readJson(RIGHT_HIDDEN_KEY, DEFAULT_RIGHT_HIDDEN))

    // Cross-container reordering via GPU `translate` (React-safe: no DOM reparenting between .BottomBar and .TitleBarControls)
    const newsBtn = document.querySelector(".AnnouncementsButton, ._5wILZhsLODVwGfcJ0hKmJ")
    const notifBtn = document.querySelector(".NotificationsButton, ._3LKQ3S_yqrebeNLF6aeiog")
    const accBtn = document.querySelector(".AccountMenu, ._3yD46y5pd3zOGR7CzKs0mC")
    const rightSlots = {
      add: {
        move: document.querySelector(".BottomBar > .AddGameButton"),
        box: document.querySelector(".BottomBar > .AddGameButton"),
      },
      modes: {
        move: document.getElementById("nk-custom-btn"),
        box: document.getElementById("nk-custom-btn"),
      },
      downloads: {
        move: document.querySelector(".BottomBar > .DownloadStatus"),
        box: document.querySelector(".BottomBar > .DownloadStatus"),
      },
      friends: {
        move: document.querySelector(".BottomBar > .FriendsButton"),
        box: document.querySelector(".BottomBar > .FriendsButton"),
      },
      news: {
        move: newsBtn?.closest(".TitleBarControls > *") || newsBtn,
        box: newsBtn,
      },
      notif: {
        move: notifBtn?.closest(".TitleBarControls > *") || notifBtn,
        box: notifBtn,
      },
      acc: {
        move: accBtn?.closest(".TitleBarControls > *") || accBtn,
        box: accBtn,
      },
    }

    // Apply visibility first so hidden buttons don't reserve space
    for (const id of RIGHT_IDS) {
      const slot = rightSlots[id]
      if (!slot?.move) continue
      slot.move.style.removeProperty("order")
      if (slot.box && slot.box !== slot.move) slot.box.style.removeProperty("order")
      if ((id === "modes" || id === "add" || id === "news") && rightHidden.has(id)) {
        slot.move.style.setProperty("display", "none", "important")
        if (slot.move.dataset.nkTx !== "0" || slot.move.style.getPropertyValue("translate")) {
          slot.move.dataset.nkTx = "0"
          slot.move.style.removeProperty("translate")
          slot.move.style.removeProperty("position")
          slot.move.style.removeProperty("z-index")
          slot.move.style.removeProperty("pointer-events")
        }
      } else if (id === "modes" || id === "add" || id === "news") {
        slot.move.style.removeProperty("display")
      }
    }

    // Reposition .BottomBarContainer immediately after toggling .TitleBarControls children (e.g. News)
    // so layoutLeft() never reads stale pre-reflow coordinates.
    window.__nkPlaceHeaderRow?.()

    // Measure natural (un-transformed, un-translated) layout coordinates so Button Press scale animations
    // cannot shift swapped header controls (e.g. AccountMenu drifting left while pressed/animating).
    const layoutLeft = el => {
      let x = 0
      let cur = el
      while (cur && cur !== document.body && cur !== document.documentElement) {
        x += cur.offsetLeft
        const p = cur.offsetParent
        if (p && p !== document.body && p !== document.documentElement) {
          x += p.clientLeft - p.scrollLeft
        }
        cur = p
      }
      return x
    }
    const visible = []
    for (const id of RIGHT_IDS) {
      const slot = rightSlots[id]
      if (!slot?.move || !slot?.box) continue
      const cs = getComputedStyle(slot.move)
      if (cs.display === "none") continue
      const width = slot.box.offsetWidth
      const height = slot.box.offsetHeight
      if (width <= 0 || height <= 0) continue
      const prevTx = parseFloat(slot.move.dataset.nkTx || "0") || 0
      visible.push({
        id,
        move: slot.move,
        natLeft: layoutLeft(slot.box),
        width,
        prevTx,
      })
    }
    if (visible.length >= 2) {
      const byNat = [...visible].sort((a, b) => a.natLeft - b.natLeft)
      const natIds = byNat.map(v => v.id)
      const targetIds = rightOrder.filter(id => natIds.includes(id))
      const isNatural = targetIds.every((id, i) => id === natIds[i])
      const containers = [
        document.querySelector(".BottomBar"),
        document.querySelector(".BottomBarContainer"),
        document.querySelector(".TitleBarControls"),
      ].filter(Boolean)
      if (isNatural) {
        for (const c of containers) {
          c.style.removeProperty("background")
          c.style.removeProperty("overflow")
          c.style.removeProperty("z-index")
          c.style.removeProperty("pointer-events")
        }
        for (const item of visible) {
          if (item.prevTx !== 0 || item.move.style.getPropertyValue("translate")) {
            item.move.dataset.nkTx = "0"
            item.move.style.removeProperty("translate")
            item.move.style.removeProperty("position")
            item.move.style.removeProperty("z-index")
            item.move.style.removeProperty("pointer-events")
          }
        }
      } else {
        // Prevent opaque .BottomBar / .TitleBarControls slabs from clipping cross-container buttons,
        // while keeping both containers ABOVE .SuperNavBar (which sits later in DOM with a transform stacking context).
        for (const c of containers) {
          c.style.setProperty("background", "transparent", "important")
          c.style.setProperty("overflow", "visible", "important")
          c.style.setProperty("z-index", "5", "important")
        }
        const tbc = document.querySelector(".TitleBarControls")
        if (tbc) {
          tbc.style.setProperty("position", "relative", "important")
          tbc.style.setProperty("pointer-events", "none", "important")
        }
        const GAP = 8
        const byId = new Map(visible.map(v => [v.id, v]))
        let cursor = byNat[0].natLeft
        for (const id of targetIds) {
          const item = byId.get(id)
          if (!item) continue
          const dx = Math.round(cursor - item.natLeft)
          if (dx !== item.prevTx) {
            item.move.dataset.nkTx = String(dx)
            if (dx === 0) item.move.style.removeProperty("translate")
            else item.move.style.setProperty("translate", `${dx}px 0px`, "important")
          }
          item.move.style.setProperty("position", "relative", "important")
          item.move.style.setProperty("z-index", "3", "important")
          item.move.style.setProperty("pointer-events", "auto", "important")
          cursor += item.width + GAP
        }
      }
    }
  }

  let queued = false
  const schedule = () => {
    if (queued) return
    queued = true
    requestAnimationFrame(() => { queued = false; applyLayout() })
  }
  window.__nkScheduleHeaderLayout = schedule

  document.addEventListener("click", event => {
    // Text click handled by Steam
    if (event.target.closest(BUTTON_TEXT)) return

    const button = event.target.closest(MAIN_BUTTON)
    button?.querySelector(BUTTON_TEXT)?.click()
  })

  window.addEventListener("nk-header-layout-change", applyLayout)
  window.addEventListener("resize", schedule)
  window.addEventListener("storage", event => {
    if (event.key === ORDER_KEY || event.key === HIDDEN_KEY || event.key === RIGHT_ORDER_KEY || event.key === RIGHT_HIDDEN_KEY) applyLayout()
  })
  const watchResize = () => {
    if (typeof ResizeObserver !== "function") return
    const ro = new ResizeObserver(schedule)
    for (const sel of [".BottomBar", ".TitleBarControls"]) {
      const el = document.querySelector(sel)
      if (el) ro.observe(el)
    }
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      applyLayout()
      watchResize()
      new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true })
    }, { once: true })
  } else {
    applyLayout()
    watchResize()
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true })
  }
})()
