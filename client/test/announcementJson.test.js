import test from 'node:test'
import assert from 'node:assert/strict'
import { announcementJsonData, parseAnnouncementJson } from '../src/services/announcementJson.js'

const languages = ['en', 'pt', 'es', 'zh']
const form = { content: { en: { title: 'Title', body: 'Body', primaryLabel: 'Open', secondaryLabel: '' }, pt: { title: '', body: '', primaryLabel: '', secondaryLabel: '' } }, imageUrl: '', dismissible: true, primaryAction: { type: 'url', value: 'https://example.com' }, secondaryAction: null, startsAt: '', endsAt: '' }

test('announcement JSON exports every language and keeps empty translations empty', () => {
  const data = announcementJsonData(form, languages)
  assert.deepEqual(Object.keys(data.content), languages)
  assert.deepEqual(data.content.pt, { title: '', body: '', primaryLabel: '', secondaryLabel: '' })
  assert.equal(data.content.es.title, '')
  assert.equal('label' in data.primaryAction, false)
})

test('announcement JSON imports translated fields and preserves missing configuration', () => {
  const imported = parseAnnouncementJson(JSON.stringify({ content: { en: { title: 'Title' }, pt: { title: 'Título', primaryLabel: 'Abrir' } } }), form, languages)
  assert.equal(imported.content.pt.title, 'Título')
  assert.equal(imported.content.pt.primaryLabel, 'Abrir')
  assert.equal(imported.content.es.body, '')
  assert.deepEqual(imported.primaryAction, form.primaryAction)
  assert.throws(() => parseAnnouncementJson('{broken', form, languages), /not valid/)
})
