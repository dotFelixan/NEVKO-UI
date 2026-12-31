// Freeze animated avatars and animated avatar frames onto a sibling <canvas> overlay.
// Uses ctx.drawImage() without toDataURL() so cross-origin Steam CDN images never hit CORS taint errors.
// Pair with Off.css (always frozen) or On Hover.css (animate while hovered).

;(() => {
  "use strict"
  if (window.__nkFreezeAvatars) return
  window.__nkFreezeAvatars = true

  const AVATAR_SCOPE = [
    ".avatarHolder",
    ".avatarFrame",
    ".nk-fl-avatar-frame",
    ".nk-cp-av-frame",
    ".playerAvatar",
    ".playerAvatarAutoSizeInner",
    ".profile_avatar_frame",
    ".miniProfile",
    ".friendavatar",
    ".friendsListAvatar",
    ".chatHeaderAvatar",
    ".nk-party-avatars",
    "[class*='ChatRoomGroupAvatar']",
    "[class*='MultiFriendAvatar']",
  ].join(",")

  // Mini-profiles cannot be hovered directly, so keep their avatars/frames animated in both On Hover and Off.
  // Theme Settings Users preview (.nk-prev-users) manages its own live preview canvases.
  const EXCLUDED_SCOPE = [
    ".miniProfile",
    ".miniProfileContent",
    ".miniprofile_container",
    ".miniprofile_hover",
    "[class*='miniProfile']",
    "[class*='miniprofile_']",
    ".nk-mp-card",
    ".nk-prev-users",
  ].join(",")

  const ANIM_SRC = /\.(gif|apng|webp)(\?|$)|\/community_assets\/images\/items\/.+\.png(\?|$)/i
  const MAX_CANVAS = 256

  const stills = new WeakMap() // img -> { canvas, src }
  const tracked = new Set()    // img elements that currently have a canvas
  const pending = new Set()    // img elements waiting for load

  function isTargetImg(img) {
    if (!img || img.tagName !== "IMG") return false
    const src = img.currentSrc || img.getAttribute("src") || ""
    if (!ANIM_SRC.test(src)) return false
    if (img.closest(EXCLUDED_SCOPE)) return false
    if (img.classList.contains("avatar") || img.classList.contains("avatarFrameImg")) return true
    return !!img.closest(AVATAR_SCOPE)
  }

  function removeStill(img) {
    const entry = stills.get(img)
    if (entry) {
      entry.canvas.remove()
      stills.delete(img)
    }
    tracked.delete(img)
    img.classList.remove("nk-aa-img")
  }

  function drawStill(img) {
    if (!img.isConnected) {
      removeStill(img)
      return
    }
    const src = img.currentSrc || img.getAttribute("src") || ""
    if (!isTargetImg(img)) {
      removeStill(img)
      return
    }
    if (!img.complete || !img.naturalWidth || !img.naturalHeight) {
      if (!pending.has(img)) {
        pending.add(img)
        const done = () => {
          pending.delete(img)
          drawStill(img)
        }
        img.addEventListener("load", done, { once: true })
        img.addEventListener("error", () => pending.delete(img), { once: true })
      }
      return
    }

    const parent = img.parentElement
    if (!parent) return

    let entry = stills.get(img)
    if (entry && entry.src === src && entry.canvas.parentElement === parent) return

    if (getComputedStyle(parent).position === "static") {
      parent.style.position = "relative"
    }

    const canvas = entry?.canvas || document.createElement("canvas")
    if (!entry) {
      canvas.className = "nk-aa-still"
      canvas.setAttribute("aria-hidden", "true")
    }

    const scale = Math.min(1, MAX_CANVAS / Math.max(img.naturalWidth, img.naturalHeight))
    const w = Math.max(1, Math.round(img.naturalWidth * scale))
    const h = Math.max(1, Math.round(img.naturalHeight * scale))
    if (canvas.width !== w) canvas.width = w
    if (canvas.height !== h) canvas.height = h

    const ctx = canvas.getContext("2d")
    if (!ctx) return
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = "high"
    try {
      ctx.clearRect(0, 0, w, h)
      ctx.drawImage(img, 0, 0, w, h)
    } catch {
      return
    }

    const cs = getComputedStyle(img)
    canvas.style.objectFit = cs.objectFit || ""
    canvas.style.borderRadius = cs.borderRadius || ""
    canvas.style.transform = cs.transform && cs.transform !== "none" ? cs.transform : ""

    // Match explicit inset if img does not fill its parent box
    const pw = parent.offsetWidth
    const ph = parent.offsetHeight
    const iw = img.offsetWidth
    const ih = img.offsetHeight
    if (iw > 0 && ih > 0 && pw > 0 && ph > 0 && (Math.abs(iw - pw) > 2 || Math.abs(ih - ph) > 2)) {
      canvas.style.inset = "auto"
      canvas.style.left = img.offsetLeft + "px"
      canvas.style.top = img.offsetTop + "px"
      canvas.style.width = iw + "px"
      canvas.style.height = ih + "px"
    } else {
      canvas.style.inset = ""
      canvas.style.left = ""
      canvas.style.top = ""
      canvas.style.width = ""
      canvas.style.height = ""
    }

    if (canvas.previousSibling !== img || canvas.parentElement !== parent) {
      img.after(canvas)
    }
    img.classList.add("nk-aa-img")
    stills.set(img, { canvas, src })
    tracked.add(img)
  }

  function scanNode(root) {
    if (!root || root.nodeType !== 1) return
    if (root.tagName === "IMG") {
      if (isTargetImg(root)) drawStill(root)
      else if (stills.has(root)) removeStill(root)
      return
    }
    const imgs = root.getElementsByTagName("img")
    for (let i = 0; i < imgs.length; i++) {
      const img = imgs[i]
      if (isTargetImg(img)) drawStill(img)
    }
  }

  function pruneDisconnected() {
    for (const img of tracked) {
      if (!img.isConnected) removeStill(img)
    }
  }

  const dirtyNodes = new Set()
  const dirtyImgs = new Set()
  let raf = 0

  function flush() {
    raf = 0
    for (const img of dirtyImgs) {
      if (isTargetImg(img)) drawStill(img)
      else if (stills.has(img)) removeStill(img)
    }
    dirtyImgs.clear()
    for (const node of dirtyNodes) scanNode(node)
    dirtyNodes.clear()
    pruneDisconnected()
  }

  function schedule() {
    if (!raf) raf = requestAnimationFrame(flush)
  }

  function init() {
    scanNode(document.body)
    new MutationObserver(records => {
      for (let i = 0; i < records.length; i++) {
        const rec = records[i]
        if (rec.type === "attributes") {
          if (rec.target.tagName === "IMG") dirtyImgs.add(rec.target)
        } else {
          const added = rec.addedNodes
          for (let j = 0; j < added.length; j++) {
            const node = added[j]
            if (node.nodeType === 1) dirtyNodes.add(node)
          }
          if (rec.removedNodes.length) schedule()
        }
      }
      if (dirtyNodes.size || dirtyImgs.size) schedule()
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["src"] })
  }

  document.readyState === "loading"
    ? document.addEventListener("DOMContentLoaded", init, { once: true })
    : init()
})()
