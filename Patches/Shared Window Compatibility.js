// Linux Vite library keeps Steam stores in the main window instead of window.opener.
// Existing theme scripts use window.opener as the shared Steam context.

;(() => {
  "use strict"

  const candidates = []
  for (const candidate of [window, window.opener, window.parent, window.top]) {
    if (!candidate || candidates.includes(candidate)) continue
    candidates.push(candidate)
  }

  const shared = candidates.find(candidate => {
    try {
      return candidate.appStore || candidate.collectionStore ||
        candidate.g_FriendsUIApp || candidate.SteamUIStore || candidate.webpackChunksteamui
    } catch {
      return false
    }
  }) || window

  window.NEVKO_SHARED = shared
  try {
    console.error("[NEVKO Shared]", JSON.stringify({
      sameWindow: shared === window,
      opener: !!window.opener,
      appStore: !!shared.appStore,
      collectionStore: !!shared.collectionStore,
      friends: !!shared.g_FriendsUIApp,
      steamUIStore: !!shared.SteamUIStore,
      webpack: !!shared.webpackChunksteamui
    }))
  } catch {}
})()
