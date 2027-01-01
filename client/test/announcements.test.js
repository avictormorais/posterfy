import test from 'node:test'
import assert from 'node:assert/strict'
import { oncePerLoad, chooseAnnouncement, recordSeen, readSeen, localizedContent, localizedActionLabel, safeAction, allowedAnnouncementLocation, emptyTranslations } from '../src/services/announcementState.js'

const item = { id: 'a', revision: 1, publishedAt: '2030-01-01', content: { en: { title: 'News' }, pt: { title: 'Novidade' } } }
test('button translations are selected independently of the translated title', () => {
  const announcement = { content: { en: { title: 'News', primaryLabel: 'Open' }, pt: { title: '', primaryLabel: 'Abrir' } }, primaryAction: { type: 'dismiss' } }
  assert.equal(localizedActionLabel(announcement, 'pt-BR', 'primary'), 'Abrir')
  assert.equal(localizedActionLabel(announcement, 'zh', 'primary'), 'Open')
  assert.equal(localizedActionLabel({ primaryAction: { label: 'Legacy' } }, 'pt', 'primary'), 'Legacy')
})
test('one shared request across simultaneous consumers, navigation and failures', async () => {
  let calls = 0
  const load = oncePerLoad(async () => { calls++; return { announcements: [item] } })
  const first = load()
  assert.equal(first, load())
  await Promise.all([first, load(), load()]); await load()
  assert.equal(calls, 1)
  let failures = 0
  const failing = oncePerLoad(() => { failures++; throw new Error('offline') })
  assert.deepEqual(await failing(), { announcements: [] }); await failing()
  assert.equal(failures, 1)
})
test('seen storage recovers invalid JSON, isolates projects and lets new revisions appear', () => {
  const values = new Map([['posterfy', '{broken']])
  const storage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) }
  assert.deepEqual(readSeen(storage, 'posterfy'), {})
  recordSeen(storage, 'posterfy', item)
  const seenAt = readSeen(storage, 'posterfy')['a:1'].seenAt
  recordSeen(storage, 'posterfy', item, 'dismissed')
  assert.deepEqual(readSeen(storage, 'posterfy')['a:1'], { seenAt, action: 'dismissed' })
  assert.equal(chooseAnnouncement([item], readSeen(storage, 'posterfy')), null)
  assert.equal(chooseAnnouncement([{ ...item, revision: 2 }], readSeen(storage, 'posterfy')).revision, 2)
  assert.equal(chooseAnnouncement([item], readSeen(storage, 'cinefy')), item)
  const blocked = { getItem() { throw new Error('blocked') }, setItem() { throw new Error('blocked') } }
  assert.doesNotThrow(() => recordSeen(blocked, 'posterfy', item))
})
test('only the server-selected announcement can display, with translation fallback and safe navigation', () => {
  const newer = { ...item, id: 'b', publishedAt: '2030-02-01' }
  assert.equal(chooseAnnouncement([item, newer], {}).id, 'a')
  assert.equal(chooseAnnouncement([item, newer], { 'a:1': {} }), null)
  assert.equal(localizedContent(item, 'pt-BR').title, 'Novidade')
  assert.equal(localizedContent(item, 'fr').title, 'News')
  assert.equal(localizedContent({ content: { en: { title: '' }, pt: { title: 'Novidade' } } }, 'en').title, 'Novidade')
  assert.equal(localizedContent({ content: { pt: { title: 'Novidade' } } }, 'en').title, 'Novidade')
  assert.equal(safeAction({ type: 'route', value: '/?feature=cover-editor' }), true)
  assert.equal(safeAction({ type: 'url', value: 'https://example.com' }), true)
  for (const value of ['//evil.example', '/\\evil.example', 'javascript:alert(1)']) assert.equal(safeAction({ type: 'route', value }), false)
  assert.equal(safeAction({ type: 'url', value: 'javascript:alert(1)' }), false)
  for (const pathname of ['/admin', '/admin/logs', '/login', '/auth/callback', '/checkout', '/print-ready']) assert.equal(allowedAnnouncementLocation({ pathname, search: '' }), false)
  assert.equal(allowedAnnouncementLocation({ pathname: '/', search: '?session_id=checkout' }), false)
  assert.equal(allowedAnnouncementLocation({ pathname: '/', search: '' }), true)
})

test('new announcements initialize every provided i18n language independently', () => {
  const languages = ['pt', 'en', 'es', 'zh']
  const content = emptyTranslations(languages)
  assert.deepEqual(Object.keys(content), languages)
  content.pt.title = 'Novidade'
  assert.equal(content.en.title, '')
  delete content.en
  assert.equal(localizedContent({ content }, 'en').title, 'Novidade')
})
