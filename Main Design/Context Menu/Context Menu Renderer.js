// Context menus inside the page instead of separate popup windows | Patches Steam in SharedJSContext ((window.NEVKO_SHARED || window.opener || window))

;(() => {
  "use strict"

  const MIN_WINDOW_WIDTH = 400 // same limit Steam uses for in-page menus
  const IS_LINUX = /Linux/.test(navigator.userAgent)

  const shared = (window.NEVKO_SHARED || window.opener || window)
  if (!shared || shared.__nkInlineMenus) return

  // Zero-webpack fallback: grab Manager and Instance directly from any live menu popup fiber
  function findClassesFromPopup() {
    const popups = shared.g_PopupManager?.GetPopups?.()
    if (!popups) return null
    for (const p of popups) {
      const el = p?.window?.document?.querySelector?.(".contextMenuContents")
      if (!el) continue
      const key = Object.keys(el).find(k => k.startsWith("__reactFiber"))
      for (let f = key && el[key], i = 0; f && i < 18; f = f.return, i++) {
        const inst = f.memoizedProps?.instance
        const mgr = inst?.m_ContextMenuManager
        if (!inst || !mgr) continue
        const Instance = Object.getPrototypeOf(inst).constructor
        const Manager = Object.getPrototypeOf(mgr).constructor
        if (Manager && Instance) return { Manager, Instance }
      }
    }
    return null
  }

  // Webpack require of SharedJSContext
  function getRequire() {
    let req
    try { shared.webpackChunksteamui.push([[Symbol("nk-menus")], {}, r => { req = r }]) } catch {}
    return req
  }

  // Find a class by module source + own prototype methods (module ids change with updates)
  function findClass(req, needle, methods) {
    for (const [id, factory] of Object.entries(req.m)) {
      if (!factory.toString().includes(needle)) continue
      let exports
      try { exports = req(id) } catch { continue }
      for (const value of Object.values(exports || {})) {
        if (typeof value !== "function" || !value.prototype) continue
        const names = Object.getOwnPropertyNames(value.prototype)
        if (methods.every(name => names.includes(name))) return value
      }
    }
    return null
  }

  // Class names of all BrowserViewHost elements (hashed, differ per module) -> one selector
  function browserHostSelector(req) {
    const classes = new Set()
    const map = window.__nkStaticClassNames || shared.__nkStaticClassNames
    if (map && typeof map === "object") {
      for (const [hash, names] of Object.entries(map)) {
        if (Array.isArray(names) && names.includes("BrowserViewHost")) classes.add(hash)
      }
    }
    for (const [id, factory] of Object.entries(req?.m || {})) {
      if (!factory.toString().includes("BrowserViewHost:")) continue
      try {
        const name = req(id)?.BrowserViewHost
        if (typeof name === "string") name.split(" ").forEach(c => c && classes.add(c))
      } catch {}
    }
    // + main window store / community page: div.Browser inside div.BrowserWrapper
    return [".BrowserWrapper .Browser", ".Browser", ".BrowserViewHost", ...[...classes].map(c => "." + CSS.escape(c))].join(",")
  }

  function ownerWindow(instance) {
    return instance.m_position?.element?.ownerDocument?.defaultView
  }

  // Main window only (friends / chat windows are small: in-page menus get cut and flip), not standalone.
  // Another window may ask for one menu of its own in its page (the chat's "more" menu, Chat.js): a window of
  // its own takes Steam about half a second to make. Asked for by shared.__nkInlineNext = that window, while it shows the menu
  const asked = instance => !!(instance.__nkInlineAsked || instance.m_parentInstance?.__nkInlineAsked)
  // Option "Menu Rendering: Popup Windows" (Popup Menus.css): Steam's own windows. Read on every show: the setting may change
  const popupsChosen = () => (window.NEVKO_OPTION?.("--nk-menus-popup") ?? getComputedStyle(document.documentElement).getPropertyValue("--nk-menus-popup").trim()) === "on"
  // Option "Menu Rendering: Popup Windows (Experimental)", Linux only: menu windows are opaque there (black corners)
  const compositedChosen = () => IS_LINUX && (window.NEVKO_OPTION?.("--nk-menus-composited") ?? getComputedStyle(document.documentElement).getPropertyValue("--nk-menus-composited").trim()) === "on"
  function canInline(instance) {
    if (popupsChosen()) return false
    const options = instance.m_options
    if (!options?.bForcePopup || options.bStandalone || options.bScreenCoordinates) return false
    // Header menus ("Steam Root Menu" ...): plugins wait for their windows by title and add items there
    // On Linux these windows get black corners, so they go in the page too
    if (!IS_LINUX && /Root Menu$/.test(options.title || "")) return false
    const win = ownerWindow(instance)
    return !!win && (win === window || asked(instance)) && win.innerWidth >= MIN_WINDOW_WIDTH
  }

  function patch() {
    const req = shared.webpackChunksteamui ? getRequire() : null
    const found = req?.m
      ? {
          Manager: findClass(req, "CreateContextMenuInstance", ["CreateContextMenuInstance", "ShowMenu", "ReleaseHiddenMenu"]),
          Instance: findClass(req, "ShowSubMenu", ["Show", "BIsSubMenu"]),
        }
      : findClassesFromPopup()
    const Manager = found?.Manager
    const Instance = found?.Instance
    const Base = Instance && Object.getPrototypeOf(Instance.prototype)
    const getOptions = Base && Object.getOwnPropertyDescriptor(Base, "options")?.get
    if (!Manager || !getOptions) return false

    // options.bForcePopup -> false for menus we render in the page
    // No retain: in-page menu takes focus only on mount, and closes on blur (outside click)
    // Mouse overlay stays as Steam set it: over the header tabs it closes hover menus at once
    const copies = new WeakMap()
    Object.defineProperty(Base, "options", {
      configurable: true,
      get() {
        const options = getOptions.call(this)
        if (!this.__nkInline || !canInline(this)) return options
        let copy = copies.get(options)
        if (!copy) {
          copy = { ...options, bForcePopup: false, bRetainOnHide: false }
          copies.set(options, copy)
        }
        return copy
      },
    })

    // Composited (256) makes a window transparent. Steam has no option for it: the flag goes into the url of the window
    const composited = new Set()
    const open = shared.open
    shared.open = function (url, name, features) {
      if (/^contextmenu_/.test(name || "") && compositedChosen()) {
        composited.add(name)
        url = String(url).replace(/createflags=(\d+)/, (_, flags) => "createflags=" + (flags | 256))
      }
      return open.call(this, url, name, features)
    }

    // Store / community pages are a native browser view drawn above the page: menus under it are hidden
    const browserHosts = browserHostSelector(req)
    const webViewVisible = win => !!browserHosts && [...win.document.querySelectorAll(browserHosts)]
      .some(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 })

    // Decided on every real show: in the page, or popup while a web page is open
    // (Steam never hides pre-created bCreateHidden menus in the page, so not before the first show)
    // Mode changed -> new key, React remounts the menu
    const showMenu = Manager.prototype.ShowMenu
    Manager.prototype.ShowMenu = function (instance) {
      try {
        const sub = instance.BIsSubMenu()
        if (!sub && shared.__nkInlineNext && shared.__nkInlineNext === ownerWindow(instance)) instance.__nkInlineAsked = true
        const inline = canInline(instance)
          && (sub ? !!instance.m_parentInstance?.__nkInline : !webViewVisible(ownerWindow(instance)))
        if (!!instance.__nkInline !== inline) {
          instance.__nkInline = inline
          if (!sub) instance.m_nKey = null
        }
        // Window made before this script (header menus are created hidden at start): new key -> a new window with the flag
        const made = instance.m_popupContextMenu?.window
        if (!inline && !sub && made && compositedChosen() && !composited.has(made.name)) instance.m_nKey = null
        if (inline && !sub) watchWebView(instance)
        // Do not pause/restart open animation for submenus (avoids first-hover lag/flicker on Linux popups)
        // and not for a menu that is on screen already (Steam shows it again when its size changes): that would blink
        if (!inline && !sub && !instance.__nkTooltip && !instance.visible) replayPopupAnimation(instance)
      } catch {}
      return showMenu.call(this, instance)
    }

    // Popup window: content is rendered (and animated) while the window is still hidden,
    // retained windows are just shown again -> restart the open animation
    // Reset to the start frame before the window shows (restarting a menu already on screen = blink),
    // play on the window's first frame (no frames while it is hidden)
    function replayPopupAnimation(instance) {
      let tries = 0
      const run = first => {
        if ((!first && !instance.visible) || ++tries > 40) return
        const popup = instance.m_popupContextMenu
        const doc = popup?.root_element?.ownerDocument || popup?.window?.document || instance.m_element?.ownerDocument
        const el = doc?.querySelector("._2EstNjFIIZm_WUSKm5Wt7n")
        const win = doc?.defaultView
        if (!el || !win) return setTimeout(run, 16)
        const animation = el.getAnimations?.().find(a => a.animationName === "nk-menu-in")
        if (!animation) return
        if (animation.playState === "running" && animation.currentTime < 40) return // just started on screen
        animation.pause()
        animation.currentTime = 0
        win.requestAnimationFrame(() => animation.play())
        setTimeout(() => { if (animation.playState === "paused") animation.play() }, 300) // never stay invisible
      }
      run(true) // still hidden here: ShowMenu runs after
    }

    // Menu item opened a store / profile page: the in-page menu stays open under it -> close it
    function watchWebView(instance) {
      clearInterval(instance.__nkWebWatch)
      instance.__nkWebWatch = setInterval(() => {
        if (!instance.visible || !instance.__nkInline) return clearInterval(instance.__nkWebWatch)
        if (!webViewVisible(ownerWindow(instance))) return
        clearInterval(instance.__nkWebWatch)
        try { instance.Hide() } catch {}
      }, 200)
    }

    if (req?.m) patchPopupPosition(req)

    // Fast moves over submenu items or tab switches inside pickers: the menu loses focus for a moment and Steam closes it
    // (overlay windows lose focus even more often). Cursor over the menu -> keep it
    const menuHovered = instance => {
      const el = instance.m_element || instance.m_popupContextMenu?.root_element
      return !!el?.ownerDocument?.querySelector(".PP7LM0Ow1K5qkR8WElLpt:hover, .ContextMenuPosition:hover, .contextMenu:hover, .contextMenuContents:hover")
    }
    const isPickerMenu = instance => {
      const el = instance.m_element || instance.m_popupContextMenu?.root_element
      return !!el?.querySelector?.(".Picker, .EmoticonPicker, [data-nk-emoticons]") || !!el?.hasAttribute?.("data-nk-emoticons")
    }

    const hideIfNotInFocus = Base.HideIfNotInFocus
    if (hideIfNotInFocus) {
      Base.HideIfNotInFocus = function () {
        if (menuHovered(this)) return
        return hideIfNotInFocus.call(this)
      }
    }

    // Submenu opened / closed: remember when (the focus flicker comes right after it)
    for (const name of ["ShowSubMenu", "InternalHideSubMenu"]) {
      const original = Base[name]
      if (!original) continue
      Base[name] = function (...args) {
        this.__nkSubmenuAt = performance.now()
        return original.apply(this, args)
      }
    }

    // OnCancel from a blur (focusout) right after a submenu change or picker tab switch, cursor over the menu -> skip
    // A click that navigates (focus leaves for real) still closes it, Escape too. Refocus so an outside click closes it later
    const onCancel = Base.OnCancel
    if (onCancel) {
      Base.OnCancel = function (...args) {
        try {
          const type = (shared.event || window.event)?.type
          const submenuJustChanged = performance.now() - (this.__nkSubmenuAt || 0) < 400
          if ((type === "focusout" || type === "blur") && menuHovered(this) && (submenuJustChanged || isPickerMenu(this))) {
            setTimeout(() => { if (this.visible) this.TakeFocus() }, 0)
            return
          }
        } catch {}
        return onCancel.apply(this, args)
      }
    }

    shared.__nkInlineMenus = true
    return true
  }

  // Popup menu with no room below: Steam puts it fully above the cursor -> center it on the cursor instead
  function centerVertically(menu, state) {
    const options = menu.props?.options
    const win = menu.parentWin
    let y = menu.props?.clientY
    if (!menu.props?.popup || !options || options.bOverlapVertical || !win || y === undefined) return
    if (state.menuTop === undefined || state.menuHeight === undefined) return
    if (!options.bScreenCoordinates) y += win.screenTop
    const height = state.menuHeight
    if (Math.abs(state.menuTop + height - y) > 2) return // opened below, keep
    const top = options.targetMonitor?.nScreenTop ?? win.screen.availTop ?? 0
    const screenHeight = options.targetMonitor?.nScreenHeight ?? win.screen.availHeight
    state.menuTop = Math.round(Math.max(top + 4, Math.min(y - height / 2, top + screenHeight - height - 4)))
  }

  function patchPopupPosition(req) {
    const Menu = findClass(req, "PositionPopupWindow", ["PositionMenu", "PositionPopupWindow"])
    if (!Menu) return
    const position = Menu.prototype.PositionMenu
    Menu.prototype.PositionMenu = function (...args) {
      const setState = this.setState
      this.setState = state => {
        try { centerVertically(this, state) } catch {}
        // Steam compares with its own numbers: same position after centering -> no update (no render loop)
        const current = this.state || {}
        if (Object.keys(state).every(key => state[key] === current[key])) return
        return setState.call(this, state)
      }
      try { return position.apply(this, args) }
      finally { delete this.setState }
    }
  }

  let tries = 0
  function boot() {
    try { if (patch()) return } catch {}
    if (tries++ < 40) setTimeout(boot, 500)
  }
  boot()
})()
