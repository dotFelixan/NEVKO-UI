// Forced Steam settings, written straight to Steam on launch (no Settings window)
// Their rows are hidden in the Settings window by Force Disable Settings.js. Both always run (skin.json, Patches)

;(() => {
  "use strict"

  // Friends & Chat
  const FRIENDS = {
    bCompactFriendsList: false,
    bCompactQuickAccess: false,
    bAlwaysNewChatWindow: false, // chats stay in the docked window
  }

  // Library, Accessibility
  const CLIENT = {
    library_display_icon_in_game_list: true,
    ready_to_play_includes_streaming:  false,
    accessibility_high_contrast_mode:  false,
    accessibility_reduce_motion:       false,
  }

  const RETRY_EVERY = 500 // ms, settings load after login
  const MAX_TRIES = 120

  const shared = (window.NEVKO_SHARED || window.opener || window)
  if (!shared) return

  const loaded = object => !!object && Object.keys(object).length > 0

  function apply() {
    const store = shared.settingsStore
    const friends = store?.friendSettings
    if (!loaded(friends) || !loaded(store.clientSettings)) return false

    const changed = Object.entries(FRIENDS).filter(([name, value]) => name in friends && friends[name] !== value)
    if (changed.length) store.UpdateFriendSettings({ ...friends, ...Object.fromEntries(changed) })

    for (const [name, value] of Object.entries(CLIENT)) {
      const [current, set] = store.GetClientSetting(name)
      if (current !== undefined && current !== value) set(value)
    }
    return true
  }

  // __nk_drs_ready: set by Force Disable Settings.js in this window
  let tries = 0
  function run() {
    try { if (window.__nk_drs_ready && apply()) return } catch {}
    if (++tries < MAX_TRIES) setTimeout(run, RETRY_EVERY)
  }

  run()
})()
