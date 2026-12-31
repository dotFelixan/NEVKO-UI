// New Year Event (Variant 1): butter-smooth falling snow for Steam header + Library top + Theme Settings.
// Performance: pre-rendered offscreen sprite, clamped delta-time (no stutter jumps), single shared rAF loop,
// GPU-isolated canvas, pauses automatically when hidden or when Theme Settings is closed.

;(() => {
  "use strict"
  if (window.__nkNewYearSnowV2) return
  window.__nkNewYearSnowV2 = true
  window.__nkNewYearSnow = true

  const reduceMotion = () => {
    try {
      return window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
    } catch {
      return false
    }
  }

  // Pre-render one soft glowing snowflake sprite once (5-10x faster than arc()+fill() per flake)
  const sprite = document.createElement("canvas")
  sprite.width = 12
  sprite.height = 12
  const sCtx = sprite.getContext("2d")
  if (sCtx) {
    const grad = sCtx.createRadialGradient(6, 6, 0.5, 6, 6, 5.5)
    grad.addColorStop(0, "rgba(255, 255, 255, 1)")
    grad.addColorStop(0.5, "rgba(236, 246, 255, 0.85)")
    grad.addColorStop(1, "rgba(236, 246, 255, 0)")
    sCtx.fillStyle = grad
    sCtx.fillRect(0, 0, 12, 12)
  }

  function createSnowLayer(id, hostFinder, count, fadeStartRatio, heightPx) {
    const layer = {
      id,
      hostFinder,
      count,
      fadeStartRatio,
      heightPx,
      host: null,
      canvas: null,
      ctx: null,
      ro: null,
      w: 0,
      h: 0,
      flakes: [],
      resize() {
        if (!layer.host || !layer.canvas) return
        const w = Math.round(layer.host.clientWidth)
        const h = Math.round(Math.min(layer.heightPx, layer.canvas.clientHeight || layer.heightPx))
        if (w <= 0 || h <= 0) {
          layer.w = 0
          layer.h = 0
          return
        }
        if (w === layer.w && h === layer.h) return
        layer.w = w
        layer.h = h
        layer.canvas.width = w
        layer.canvas.height = h
        if (!layer.flakes.length) {
          layer.flakes = Array.from({ length: layer.count }, () => layer.makeFlake(true))
        } else {
          for (const f of layer.flakes) {
            if (f.x > w) f.x = Math.random() * w
            if (f.y > h) f.y = Math.random() * h
          }
        }
      },
      makeFlake(randomY) {
        const w = layer.w || 1280
        const h = layer.h || layer.heightPx
        return {
          x: Math.random() * w,
          y: randomY ? Math.random() * h : -6 - Math.random() * 14,
          size: 4 + Math.random() * 5,
          vy: 0.34 + Math.random() * 0.48,
          drift: 0.08 + Math.random() * 0.08,
          sway: 0.16 + Math.random() * 0.22,
          phase: Math.random() * Math.PI * 2,
          freq: 0.018 + Math.random() * 0.018,
          a: 0.28 + Math.random() * 0.56,
        }
      },
      mount() {
        const next = layer.hostFinder()
        if (!next) return
        if (layer.host === next && layer.canvas?.isConnected) {
          layer.resize()
          return
        }
        // Remove any legacy canvas inside .TopBar before mounting into parent host
        if (id === "nk-ny-snow") {
          const old = document.querySelector(".TopBar > #nk-ny-snow")
          if (old && old.parentElement !== next) old.remove()
        }
        layer.host = next
        if (getComputedStyle(next).position === "static") {
          next.classList.add("nk-ny-host")
        }
        let c = next.querySelector(":scope > #" + id)
        if (!c) {
          c = document.createElement("canvas")
          c.id = id
          c.setAttribute("aria-hidden", "true")
          next.appendChild(c)
        }
        layer.canvas = c
        layer.ctx = c.getContext("2d", { alpha: true })
        if (layer.ro) layer.ro.disconnect()
        if (typeof ResizeObserver === "function") {
          layer.ro = new ResizeObserver(() => layer.resize())
          layer.ro.observe(next)
        }
        layer.resize()
      },
      tick(dt) {
        if (!layer.ctx || !layer.canvas?.isConnected || layer.w <= 0 || layer.h <= 0) return false
        const { ctx, w, h, flakes, fadeStartRatio } = layer
        const fadeStart = h * fadeStartRatio
        const fadeSpan = Math.max(1, h - fadeStart)
        ctx.clearRect(0, 0, w, h)
        for (let i = 0; i < flakes.length; i++) {
          const f = flakes[i]
          f.phase += f.freq * dt
          f.y += f.vy * dt
          f.x += (Math.sin(f.phase) * f.sway + f.drift) * dt
          if (f.y > h + 6) {
            f.y = -6
            f.x = Math.random() * w
          }
          if (f.x > w + 6) f.x = -6
          if (f.x < -6) f.x = w + 6
          // Soft fade-out toward bottom edge so snow dissolves smoothly into Library / Settings
          const alpha = f.y > fadeStart ? f.a * Math.max(0, 1 - (f.y - fadeStart) / fadeSpan) : f.a
          if (alpha <= 0.02) continue
          ctx.globalAlpha = alpha
          const hs = f.size * 0.5
          ctx.drawImage(sprite, f.x - hs, f.y - hs, f.size, f.size)
        }
        ctx.globalAlpha = 1
        return true
      },
    }
    return layer
  }

  const mainLayer = createSnowLayer(
    "nk-ny-snow",
    () => {
      const tb = document.querySelector(".TopBar")
      return tb?.parentElement || tb || null
    },
    32,
    0.25,
    260
  )

  const settingsLayer = createSnowLayer(
    "nk-ny-snow-set",
    () => document.querySelector(".MillenniumDesktopSidebar"),
    16,
    0.3,
    140
  )

  const layers = [mainLayer, settingsLayer]
  let rafId = 0
  let lastTime = 0

  function frame(now) {
    rafId = 0
    if (document.hidden || reduceMotion()) return
    // Smooth clamped dt normalized to 60fps: avoids stutter jumps after brief Steam/GC pauses
    const dt = lastTime ? Math.min(2.2, Math.max(0.25, (now - lastTime) / 16.6667)) : 1
    lastTime = now
    let active = false
    for (const l of layers) {
      if (l.tick(dt)) active = true
    }
    if (active) rafId = requestAnimationFrame(frame)
  }

  function start() {
    if (rafId || document.hidden || reduceMotion()) return
    lastTime = 0
    rafId = requestAnimationFrame(frame)
  }

  function stop() {
    if (rafId) {
      cancelAnimationFrame(rafId)
      rafId = 0
    }
    lastTime = 0
  }

  let arrowObs = null
  const observedArrowEls = new WeakSet()

  function syncArrowCaps() {
    const tb = document.querySelector(".TopBar")
    if (!tb) return
    const tbRect = tb.getBoundingClientRect()
    const arrows = [...document.querySelectorAll(".SuperNav > svg.Arrow, ._25lBLzuVeYAUG279up4xP8")]
      .filter(el => {
        const r = el.getBoundingClientRect()
        return r.width > 0 && r.height > 0 && getComputedStyle(el).display !== "none"
      })
    const existing = [...tb.querySelectorAll(":scope > .nk-ny-arrow-cap")]
    while (existing.length > arrows.length) existing.pop().remove()
    if (!arrowObs) {
      arrowObs = new MutationObserver(() => requestAnimationFrame(syncArrowCaps))
    }
    arrows.forEach((arrow, i) => {
      let cap = existing[i]
      if (!cap) {
        cap = document.createElement("span")
        cap.className = "nk-ny-arrow-cap"
        cap.setAttribute("aria-hidden", "true")
        tb.appendChild(cap)
      }
      const r = arrow.getBoundingClientRect()
      cap.style.left = `${Math.round(r.left - tbRect.left + 2)}px`
      cap.style.top = `${Math.round(r.top - tbRect.top - 3)}px`
      cap.style.width = `${Math.max(0, Math.round(r.width - 4))}px`
      const isDisabled =
        arrow.classList.contains("Disabled") ||
        arrow.classList.contains("bCgE577BMXA-") ||
        arrow.classList.contains("_2cO0HdvLEGAdhosLekWsmo") ||
        parseFloat(getComputedStyle(arrow).opacity) < 0.9
      cap.classList.toggle("is-disabled", isDisabled)
      if (!observedArrowEls.has(arrow)) {
        observedArrowEls.add(arrow)
        arrowObs.observe(arrow, { attributes: true, attributeFilter: ["class", "style"] })
      }
    })
  }

  function mountAll() {
    for (const l of layers) l.mount()
    syncArrowCaps()
    start()
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop()
    else start()
  })
  window.addEventListener("nk-header-layout-change", () => requestAnimationFrame(syncArrowCaps))
  window.addEventListener("resize", () => {
    for (const l of layers) l.resize()
    syncArrowCaps()
    start()
  })

  // Lightweight re-mount check only when DOM adds/removes our hosts
  let moTimer = 0
  const scheduleMount = () => {
    if (moTimer) return
    moTimer = setTimeout(() => {
      moTimer = 0
      mountAll()
    }, 150)
  }

  const init = () => {
    mountAll()
    new MutationObserver(scheduleMount).observe(document.body, { childList: true, subtree: true })
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true })
  } else {
    init()
  }
})()
