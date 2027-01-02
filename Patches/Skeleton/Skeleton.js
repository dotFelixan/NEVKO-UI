// Skeletons for pictures: a picture still loading gets the shine behind it (Skeleton.css), then fades in

;(() => {
  "use strict"

  // Pictures that take their time: covers, arts, avatars, pictures of news and chats
  const PICTURES = [
    ".LibraryItemBox img",
    ".nk-tile-hero",
    ".nk-home-hero-art",
    ".nk-lib-cover",
    ".nk-lib-pane img",
    ".nk-gl-icon",
    "img.avatar",
    "._3h-QRJGxnVOIExtHD1R0f2",
    ".chatImage img",
    ".chatImageContainer img",
    ".nk-gif > img",
    ".ChatMessageOpenGraph img",
    ".ChatMessageImage img",
    ".PartnerEventMediumImage_Image",
    ".PartnerEventRowCapsule_MainImage",
    ".PartnerEventLargeImage_Contents > img",
    ".PartnerEventLargeImage_Contents > a > img",
    ".ActivityPublishedScreenshot .ImageWrapper img",
  ].join(", ")
  const WAIT = 80 // ms: a picture from the cache is there by then, no shine for a blink
  const SMALL = 12 // px: icons are left alone
  const SWEEP = 1000 // ms

  // Loaded or failed: the shine off (a load just now: decode off-thread first, then fade in without hitching)
  const done = (img, loaded) => {
    const finish = () => {
      if (!img.isConnected) return
      img.dataset.nkReady = ""
      if (img.dataset.nkLoading === undefined) return
      delete img.dataset.nkLoading
      if (!loaded) return
      img.dataset.nkLoaded = ""
      setTimeout(() => delete img.dataset.nkLoaded, 420)
    }
    if (loaded && typeof img.decode === "function") {
      const src = img.currentSrc || img.src
      img.decode().catch(() => {}).then(() => {
        if ((img.currentSrc || img.src) === src) finish()
      })
      return
    }
    finish()
  }
  // Events of the picture itself: in the windows of the friends list Steam draws from another window, its load
  // events did not always come to this window's listener
  const mark = img => {
    if (img.decoding !== "async") img.decoding = "async"
    if (img.complete) { img.dataset.nkReady = ""; return }
    if (img.dataset.nkLoading !== undefined) return
    delete img.dataset.nkReady
    setTimeout(() => {
      if (img.complete) { img.dataset.nkReady = ""; return }
      if (!img.isConnected) return
      if (img.offsetWidth && img.offsetWidth < SMALL) return
      img.dataset.nkLoading = ""
      img.addEventListener("load", () => done(img, true), { once: true })
      img.addEventListener("error", () => done(img, false), { once: true })
    }, WAIT)
  }
  // Safety net: a picture that is there by now loses the shine even if no event came
  setInterval(() => {
    if (document.hidden) return
    for (const img of document.querySelectorAll("img[data-nk-loading]")) if (img.complete) done(img, false)
  }, SWEEP)

  const scan = root => {
    if (root.matches?.(PICTURES)) mark(root)
    for (const img of root.querySelectorAll?.(PICTURES) ?? []) mark(img)
  }

  const start = () => {
    scan(document)
    new MutationObserver(records => {
      for (const record of records) {
        if (record.type === "attributes") { if (record.target.matches?.(PICTURES)) mark(record.target); continue }
        for (const node of record.addedNodes) if (node.nodeType === 1) scan(node)
      }
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["src"] })
  }

  document.body ? start() : addEventListener("DOMContentLoaded", start, { once: true })
})()
