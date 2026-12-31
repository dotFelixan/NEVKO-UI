// Keep theme scripts working when Steam changes CSS-module hashes.
// Class Names.js provides the current hash-to-readable-name table.

;(() => {
  "use strict"
  if (window.__nkSelectorCompatibility) return
  window.__nkSelectorCompatibility = true

  const hash = /\.([A-Za-z0-9_-]{10,})(?![A-Za-z0-9_-])/g
  let fallback
  let cachedNames = null
  let aliasCounts = null
  const table = () => {
    const shared = window.NEVKO_SHARED || window.opener || window
    const names = shared.__nkClassTable?.names
    if (names && typeof names.get === "function") return names

    // Class Names.js may still be waiting for webpack. Static names are
    // available earlier and keep first-run selectors working.
    const staticNames = shared.__nkStaticClassNames || window.__nkStaticClassNames
    if (!staticNames) return null
    if (!fallback) {
      fallback = new Map()
      for (const [value, aliases] of Object.entries(staticNames)) {
        if (!Array.isArray(aliases)) continue
        const valid = aliases.filter(name => /^[A-Za-z_][A-Za-z0-9_-]*$/.test(name))
        if (valid.length) fallback.set(value, valid)
      }
    }
    return fallback
  }
  const countsFor = names => {
    if (names === cachedNames && aliasCounts) return aliasCounts
    const counts = new Map()
    for (const [, aliases] of names.entries()) {
      for (const name of aliases) counts.set(name, (counts.get(name) || 0) + 1)
    }
    cachedNames = names
    aliasCounts = counts
    return counts
  }
  const rewrite = selector => {
    if (typeof selector !== "string" || selector.indexOf(".") === -1) return selector
    hash.lastIndex = 0
    if (!hash.test(selector)) return selector
    hash.lastIndex = 0
    const names = table()
    if (!names) return selector
    const counts = countsFor(names)
    return selector.replace(hash, (full, value) => {
      const aliases = names.get(value)
      if (!aliases?.length) return full
      // Only fall back to unique readable names so generic names like
      // .Container or .Header cannot hijack unrelated elements.
      const valid = aliases.filter(name => /^[A-Za-z_][A-Za-z0-9_-]*$/.test(name) && counts.get(name) === 1).slice(0, 8)
      return valid.length ? `:is(${full},${valid.map(name => `.${name}`).join(",")})` : full
    })
  }
  const patch = (prototype, method) => {
    const original = prototype[method]
    if (!original || original.__nkSelectorCompatibility) return
    const wrapped = function(selector, ...args) {
      let result
      try { result = original.call(this, selector, ...args) }
      catch (err) {
        const rewritten = rewrite(selector)
        if (rewritten !== selector) return original.call(this, rewritten, ...args)
        throw err
      }
      const empty = method === "querySelectorAll" ? result.length === 0 : !result
      if (!empty) return result
      const rewritten = rewrite(selector)
      if (rewritten === selector) return result
      try { return original.call(this, rewritten, ...args) }
      catch { return result }
    }
    wrapped.__nkSelectorCompatibility = true
    prototype[method] = wrapped
  }
  for (const method of ["querySelector", "querySelectorAll", "matches", "closest"])
    patch(Element.prototype, method)
  for (const prototype of [Document.prototype,
    typeof DocumentFragment !== "undefined" && DocumentFragment.prototype].filter(Boolean))
    for (const method of ["querySelector", "querySelectorAll"])
      patch(prototype, method)
})()
