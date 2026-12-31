// Readable class names for every Steam build. Some builds render only hashed classes
// (_113iuw_HlE_qSgt9cGWCSv), the theme asks for the readable ones (chatTextarea).
// Steam's CSS modules hold the pairs: the names are added next to the hashes, an element that has them stays as is

;(() => {
  "use strict"

  // Steam's Vite build also emits shorter mixed-case hashes such as
  // "vkanknXlxnc-". Readable names are excluded by the required separator.
  const HASH = /^(?=.*[0-9_-])[A-Za-z0-9_-]{10,}$/
  // CSS modules are exported as tables. Linux and Windows stringify their factories differently.
  const EXPORTS = /\.exports\s*=\s*\{([\s\S]*)\}/
  const PAIR = /(?:"([^"]+)"|([A-Za-z_$][\w$]*))\s*:\s*"([^"]*)"/g

  let shared = window
  // Steam creates the webpack runtime asynchronously on Linux. Check every accessible window.
  function findShared() {
    const candidates = [window, window.opener, window.parent, window.top]
    for (const candidate of candidates) {
      try {
        if (candidate?.webpackChunksteamui) return candidate
      } catch {}
    }
    return null
  }
  function findStaticHost() {
    const visited = new Set([window])
    let best = window
    let fallback = null
    const queue = [window.opener, window.parent, window.top]
    while (queue.length) {
      const candidate = queue.shift()
      if (!candidate) continue
      try {
        if (visited.has(candidate)) continue
        visited.add(candidate)
        if (candidate.__nkClassTable?.names?.size && typeof candidate.__nkClassTable.names.get === "function") {
          return candidate
        }
        if (typeof candidate.Map === "function" && typeof candidate.Array?.of === "function") {
          fallback = candidate
          if (candidate.opener) queue.push(candidate.opener)
        }
      } catch {}
    }
    return fallback || best
  }
  if (window.__nkClassNames) return
  window.__nkClassNames = true

  // One table for all windows, it lives in SharedJSContext (or root opener on Vite)
  function table() {
    const chunks = shared.webpackChunksteamui
    const state = shared.__nkClassTable ||= { names: new shared.Map(), seen: new shared.Set(), chunks: -1 }
    const staticNames = shared.__nkStaticClassNames || window.__nkStaticClassNames
    let updated = false
    if (staticNames && !state.staticNames) {
      for (const [hash, names] of Object.entries(staticNames)) {
        if (!HASH.test(hash) || !Array.isArray(names)) continue
        for (const name of names) {
          if (!name || /\s/.test(name)) continue
          const list = state.names.get(hash)
          if (!list) state.names.set(hash, shared.Array.of(name))
          else if (!list.includes(name)) list.push(name)
        }
      }
      state.staticNames = true
      state.size = state.names.size
      updated = true
    }
    if (!chunks || state.chunks === chunks.length) {
      if (updated || !shared.__nkClassDebug) {
        shared.__nkClassDebug = {
          runtime: chunks ? "webpack+static" : "static",
          chunks: chunks ? chunks.length : 0,
          modules: state.seen.size,
          names: state.size || state.names.size
        }
      }
      return state
    }

    let req = null
    try { chunks.push([[Symbol("nk-class-names")], {}, r => { req = r }]) } catch {}
    if (!req?.m) return state
    state.chunks = chunks.length

    for (const id of Object.keys(req.m)) {
      if (state.seen.has(id)) continue
      state.seen.add(id)
      const body = EXPORTS.exec(Function.prototype.toString.call(req.m[id]))?.[1]
      if (!body) continue
      for (const [, quoted, plain, value] of body.matchAll(PAIR)) {
        const name = quoted || plain
        if (!name || /\s/.test(name)) continue
        for (const hash of value.split(" ")) {
          if (!HASH.test(hash) || hash === name) continue
          const list = state.names.get(hash)
          // Array of SharedJSContext: this window may close, the table stays
          if (!list) state.names.set(hash, shared.Array.of(name))
          else if (!list.includes(name)) list.push(name)
        }
      }
    }
    state.size = state.names.size
    shared.__nkClassDebug = {
      runtime: chunks ? "webpack+static" : "static",
      chunks: chunks ? chunks.length : 0,
      modules: state.seen.size,
      names: state.size
    }
    console.error("[NEVKO Class Names]", JSON.stringify(shared.__nkClassDebug))
    return state
  }

  function mark(element, names) {
    const list = element.classList
    if (!list?.length) return
    let added = 0
    for (let i = list.length - 1; i >= 0; i--) {
      const cls = list[i]
      if (cls.length < 10) continue
      const readable = names.get(cls)
      if (!readable) continue
      for (let j = 0; j < readable.length; j++) {
        const name = readable[j]
        if (list.contains(name)) continue
        list.add(name)
        added++
      }
    }
    if (added) window.__nkClassDebugElements = (window.__nkClassDebugElements || 0) + added
  }

  function scan(root, names) {
    mark(root, names)
    if (!root.firstElementChild) return
    const elements = root.querySelectorAll("[class]")
    for (let i = 0; i < elements.length; i++) mark(elements[i], names)
  }

  let attempts = 0
  function start() {
    shared = findShared()
    if (!shared && window.__nkStaticClassNames) shared = findStaticHost()
    if (!shared) {
      if (++attempts < 200) setTimeout(start, 100)
      return
    }

    let state = null
    try { state = table() } catch {
      shared = window
      state = table()
    }
    if (!state?.names.size) {
      if (++attempts < 200) setTimeout(start, 100)
      return
    }

    try { console.error("[NEVKO Class Names]", JSON.stringify({ runtime: state.chunks >= 0 ? "webpack+static" : "static", names: state.names.size })) } catch {}

    let size = state.size || state.names.size
    scan(document.documentElement, state.names)

    new MutationObserver(records => {
      const chunks = shared.webpackChunksteamui
      if (chunks && state.chunks !== chunks.length) {
        state = table()
        // Steam loaded a new chunk: its classes may already be in the window
        if (state.size !== size) {
          size = state.size
          scan(document.documentElement, state.names)
          return
        }
      }
      const names = state.names
      for (let i = 0; i < records.length; i++) {
        const record = records[i]
        if (record.type === "attributes") mark(record.target, names)
        else {
          const added = record.addedNodes
          for (let j = 0; j < added.length; j++) {
            const node = added[j]
            if (node.nodeType === 1) scan(node, names)
          }
        }
      }
    }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] })
  }

  // Web pages have no webpack of Steam. SharedJSContext draws nothing, but it fills the table early
  start()
})()
