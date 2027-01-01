export function oncePerLoad(load) {
  let promise
  return () => (promise ??= Promise.resolve().then(load).catch(() => ({ announcements: [] })))
}
export function readSeen(storage, key) {
  try {
    const data = JSON.parse(storage.getItem(key))
    return data?.schemaVersion === 1 && data.seen && typeof data.seen === 'object' && !Array.isArray(data.seen) ? data.seen : {}
  } catch { return {} }
}
export const announcementKey = item => `${item.id}:${item.revision}`
export function recordSeen(storage, key, item, action = 'viewed') {
  try {
    const seen = readSeen(storage, key)
    const id = announcementKey(item)
    seen[id] = { seenAt: seen[id]?.seenAt || new Date().toISOString(), action }
    storage.setItem(key, JSON.stringify({ schemaVersion: 1, seen }))
  } catch { /* Storage may be unavailable or full; never block the app. */ }
}
export function chooseAnnouncement(items, seen) {
  const item = items[0]
  return item?.id && localizedContent(item).title && !seen[announcementKey(item)] ? item : null
}
export function localizedContent(item, language = 'en') {
  return [item.content?.[language], item.content?.[language.split('-')[0]], item.content?.en, ...Object.values(item.content || {})].find(value => value?.title?.trim()) || {}
}
export const emptyTranslations = languages => Object.fromEntries(languages.map(language => [language, { title: '', body: '', primaryLabel: '', secondaryLabel: '' }]))
export function localizedActionLabel(item, language = 'en', kind) {
  return [item.content?.[language], item.content?.[language.split('-')[0]], item.content?.en, ...Object.values(item.content || {})]
    .map(value => value?.[`${kind}Label`]).find(value => value?.trim()) || item[`${kind}Action`]?.label || ''
}
export function safeAction(action) {
  if (action?.type === 'dismiss') return true
  if (action?.type === 'route') return typeof action.value === 'string' && /^\/(?!\/)/.test(action.value) && !/[\\\s]/.test(action.value) && ![...action.value].some(char => char.charCodeAt(0) < 32)
  try { const url = new URL(action?.value); return action?.type === 'url' && ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password } catch { return false }
}
export const allowedAnnouncementLocation = location => !/^\/(admin|login|auth|checkout|payment|print-ready|error)(\/|$)/i.test(location.pathname)
  && !/(^|[?&])(session_id|payment_intent|checkout|print_ready|printReady|payment|code|token|resume|flow)=/i.test(location.search)
