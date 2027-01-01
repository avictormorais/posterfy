import test from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import mongoose from 'mongoose'
import { existsSync } from 'node:fs'
import Announcement from '../src/models/announcement.js'
import AnnouncementSchedule from '../src/models/announcementSchedule.js'
import publicRouter, { createAnnouncementAdminRouter } from '../src/routes/announcements.js'
import { activeFilter, activeSort, overlapFilter, publicAnnouncement, validateAnnouncement, mutateAnnouncement } from '../src/services/announcementService.js'

const id = '507f1f77bcf86cd799439011'
const content = { en: { title: 'News', body: 'Hello' }, pt: { title: 'Novidade', body: 'Olá' } }
const now = new Date('2030-01-01T12:00:00Z')
const mockSchedule = t => {
  t.mock.method(mongoose.connection, 'transaction', work => work({ transaction: true }))
  t.mock.method(AnnouncementSchedule, 'updateOne', async (_filter, _update, options) => { assert.ok(options.session) })
  t.mock.method(Announcement, 'exists', () => ({ session: async () => null }))
}

test('active query excludes unpublished, future and expired records without priority', () => {
  const filter = activeFilter(now)
  const matches = item => filter.status.$in.includes(item.status)
    && (item.startsAt == null || item.startsAt <= filter.$and[0].$or[1].startsAt.$lte)
    && (item.endsAt == null || item.endsAt > filter.$and[1].$or[1].endsAt.$gt)
  for (const status of ['draft', 'paused', 'archived']) assert.equal(matches({ status }), false)
  for (const status of ['published', 'scheduled']) {
    assert.equal(matches({ status, startsAt: now }), true)
    assert.equal(matches({ status, startsAt: new Date(+now + 1) }), false)
    assert.equal(matches({ status, endsAt: now }), false)
  }
  assert.equal('priority' in activeSort, false)
})
test('public serialization omits administrative fields', () => {
  const data = publicAnnouncement({ _id: id, content, revision: 1, priority: 99, createdBy: 'secret', updatedBy: 'secret', status: 'published', __v: 9 })
  assert.equal(data.id, id)
  for (const key of ['createdBy', 'updatedBy', 'status', '__v', 'priority']) assert.equal(key in data, false)
})
test('validation accepts public image hosts and rejects unsafe URLs, malformed content and dates', () => {
  assert.equal(validateAnnouncement({ content, imageUrl: 'https://any-public-host.example/image.png' }).imageUrl, 'https://any-public-host.example/image.png')
  for (const input of [
    { content: {} }, { status: 'published', content: { en: { title: '' }, pt: { title: '' } } },
    { startsAt: 'invalid' }, { startsAt: '2030-02-01', endsAt: '2030-01-01' },
    { status: 'scheduled' }, { status: 'published', endsAt: '2020-01-01' }, { status: 'archived' },
    { imageUrl: 'javascript:alert(1)' }, { imageUrl: 'data:image/png;base64,x' },
    { primaryAction: { type: 'route', label: 'Go', value: '//evil.example' } },
    { primaryAction: { type: 'route', label: 'Go', value: '/\\evil.example' } },
    { primaryAction: { type: 'url', label: 'Go', value: 'javascript:alert(1)' } },
    { status: 'published', dismissible: false }, { reannounce: 'yes' },
  ]) assert.throws(() => validateAnnouncement({ content, ...input }, {}, now), { statusCode: 400 })
  assert.equal(validateAnnouncement({ content, dismissible: false, primaryAction: { type: 'dismiss', label: 'OK' } }).dismissible, false)
  assert.equal(validateAnnouncement({ status: 'published', content: { pt: { title: 'Só português' }, es: { title: '' } } }).content.pt.title, 'Só português')
  assert.equal(validateAnnouncement({ content: { en: { title: '' }, pt: { title: '' } } }).content.en.title, '')
  assert.equal(validateAnnouncement({ content, primaryAction: null, secondaryAction: null }).primaryAction, null)
})
test('buttons use translation labels without a default; incomplete configurations can be drafted', () => {
  const draft = { content: { pt: { title: '', primaryLabel: '' } }, dismissible: false, primaryAction: { type: 'url', value: '' } }
  assert.doesNotThrow(() => validateAnnouncement(draft))
  assert.doesNotThrow(() => validateAnnouncement({ content, dismissible: false }))
  assert.throws(() => validateAnnouncement({ ...draft, status: 'published' }))
  const translated = { pt: { title: 'Novo', primaryLabel: 'Abrir' }, en: { title: 'New', primaryLabel: 'Open' } }
  const input = { status: 'published', content: translated, primaryAction: { type: 'url', value: 'https://example.com' } }
  assert.deepEqual(validateAnnouncement(input).primaryAction, input.primaryAction)
  assert.throws(() => validateAnnouncement({ ...input, content: { ...translated, en: { title: 'New' } } }), /button translation/)
  assert.throws(() => validateAnnouncement({ status: 'published', content: translated }, draft), /HTTP/)
  const model = new Announcement({ ...input, createdBy: id, updatedBy: id })
  assert.equal(model.validateSync(), undefined)
})
test('revisions change only on explicit request; archive restore is safe; delete requires confirmation', async t => {
  mockSchedule(t)
  const doc = new Announcement({ _id: id, content, createdBy: id, updatedBy: id })
  t.mock.method(Announcement, 'findById', () => ({ session: async () => doc }))
  t.mock.method(doc, 'save', async () => doc)
  await mutateAnnouncement({ id, action: 'publish', adminId: id })
  assert.equal(doc.status, 'published'); assert.equal(doc.revision, 1)
  await mutateAnnouncement({ id, action: 'update', input: { content }, adminId: id })
  assert.equal(doc.revision, 1)
  await mutateAnnouncement({ id, action: 'update', input: { reannounce: true }, adminId: id })
  assert.equal(doc.revision, 2)
  await assert.rejects(mutateAnnouncement({ id, action: 'delete', input: { confirm: true }, adminId: id }), { statusCode: 409 })
  await mutateAnnouncement({ id, action: 'archive', adminId: id })
  await assert.rejects(mutateAnnouncement({ id, action: 'update', input: { status: 'published' }, adminId: id }), { statusCode: 409 })
  await assert.rejects(mutateAnnouncement({ id, action: 'delete', adminId: id }), { statusCode: 400 })
  await mutateAnnouncement({ id, action: 'restore', adminId: id })
  assert.equal(doc.status, 'draft')
  assert.equal(doc.revision, 2)
})
test('public endpoint is anonymous and independent; failures are controlled; admin IDs are validated', async t => {
  let fail = false
  t.mock.method(Announcement, 'find', () => ({ select() { return this }, sort(order) { assert.deepEqual(order, activeSort); return this }, limit(limit) { assert.equal(limit, 1); return this }, maxTimeMS() { return this }, async lean() { if (fail) throw new Error('database secret'); return [{ _id: id, content, createdBy: 'secret' }] } }))
  const app = express()
  app.use('/api/announcements', publicRouter)
  app.use('/admin', createAnnouncementAdminRouter())
  const server = app.listen(0, '127.0.0.1')
  await new Promise(resolve => server.once('listening', resolve))
  t.after(() => new Promise(resolve => server.close(resolve)))
  const base = `http://127.0.0.1:${server.address().port}`
  let response = await fetch(base + '/api/announcements/active')
  assert.equal(response.status, 200)
  assert.equal((await response.json()).announcements[0].createdBy, undefined)
  assert.match(response.headers.get('cache-control'), /s-maxage=30/)
  fail = true
  response = await fetch(base + '/api/announcements/active')
  assert.equal(response.status, 503)
  assert.doesNotMatch(await response.text(), /database secret/)
  assert.equal((await fetch(base + '/admin/invalid')).status, 400)
})

test('host admin guards protect every announcement endpoint and successful mutations are audited', async t => {
  mockSchedule(t)
  const cinefy = existsSync(new URL('../src/models/UserSession.js', import.meta.url))
  process.env.JWT_SECRET ||= 'announcement-tests-only-not-a-production-secret'
  const routes = await import('../src/routes/admin.js')
  let administrator = false
  let headers
  let Log
  if (cinefy) {
    const { UserSession } = await import('../src/models/UserSession.js')
    Log = (await import('../src/models/AdminLog.js')).AdminLog
    t.mock.method(UserSession, 'findOne', () => ({ populate: async () => ({ user: { id, role: administrator ? 'admin' : 'user', status: 'active', tokenVersion: 0 }, tokenVersion: 0 }) }))
    headers = { Cookie: 'cinefy_session=test-session', 'Content-Type': 'application/json' }
  } else {
    const User = (await import('../src/models/user.js')).default
    Log = (await import('../src/models/adminLog.js')).default
    const { generateToken } = await import('../src/utils/jwt.js')
    t.mock.method(User, 'findById', () => ({ select: () => ({ lean: async () => ({ _id: id, status: 'active', permissions: administrator ? ['admin'] : [], tokenVersion: 0 }) }) }))
    headers = { Authorization: `Bearer ${generateToken({ _id: id })}`, 'Content-Type': 'application/json' }
  }
  const logs = []
  t.mock.method(Log, 'create', async value => { logs.push(Array.isArray(value) ? value[0] : value) })
  const app = express()
  app.use(express.json(), (req, _res, next) => { req.requestId = 'announcement-test'; next() })
  app.use('/api/admin', cinefy ? routes.createAdminRouter() : routes.default)
  const server = app.listen(0, '127.0.0.1')
  await new Promise(resolve => server.once('listening', resolve))
  t.after(() => new Promise(resolve => server.close(resolve)))
  const base = `http://127.0.0.1:${server.address().port}/api/admin/announcements`
  for (const [method, path] of [['GET', ''], ['POST', ''], ['GET', `/${id}`], ['PATCH', `/${id}`], ['DELETE', `/${id}`], ...['publish', 'pause', 'archive', 'restore'].map(action => ['POST', `/${id}/${action}`])]) {
    assert.equal((await fetch(base + path, { method })).status, 401)
    assert.equal((await fetch(base + path, { method, headers })).status, 403)
  }
  administrator = true
  t.mock.method(Announcement.prototype, 'save', async function () { return this })
  let response = await fetch(base, { method: 'POST', headers, body: JSON.stringify({ content }) })
  assert.equal(response.status, 201)
  const created = (await response.json()).announcement
  assert.equal(logs[0].action, 'create_announcement')
  assert.equal(String(logs[0].targetId), created._id)
  assert.equal(String(logs[0].adminId), id)
  assert.equal(logs[0].targetType, 'announcement')
  assert.equal(new Log(logs[0]).validateSync(), undefined)
  const doc = new Announcement({ ...created, _id: created._id })
  t.mock.method(Announcement, 'findById', () => ({ session: async () => doc }))
  for (const action of ['publish', 'pause', 'archive', 'restore']) {
    response = await fetch(base + `/${created._id}/${action}`, { method: 'POST', headers, body: '{}' })
    assert.equal(response.status, 200, action)
    assert.equal(logs.at(-1).action, `${action}_announcement`)
  }
  response = await fetch(base + `/${created._id}`, { method: 'PATCH', headers, body: JSON.stringify({ imageUrl: 'https://example.com/banner.png' }) })
  assert.equal(response.status, 200)
  assert.equal((await response.json()).announcement.imageUrl, 'https://example.com/banner.png')
  assert.equal(logs.at(-1).action, 'update_announcement')
  await fetch(base + `/${created._id}/archive`, { method: 'POST', headers, body: '{}' })
  t.mock.method(Announcement, 'deleteOne', () => ({ session: async () => ({ deletedCount: 1 }) }))
  response = await fetch(base + `/${created._id}`, { method: 'DELETE', headers, body: JSON.stringify({ confirm: true }) })
  assert.equal(response.status, 200)
  assert.equal(logs.at(-1).action, 'delete_announcement')
  for (const log of logs) await new Log(log).validate()
})

test('publication windows permit adjacent schedules but reject overlapping or open-ended campaigns', () => {
  const filter = overlapFilter(id, { startsAt: '2030-02-01', endsAt: '2030-03-01' }, now)
  const overlaps = item => item.id !== id && filter.status.$in.includes(item.status)
    && (!item.endsAt || new Date(item.endsAt) > filter.$and[0].$or[1].endsAt.$gt)
    && (!item.startsAt || new Date(item.startsAt) < filter.$and[1].$or[1].startsAt.$lt)
  assert.equal(overlaps({ status: 'published' }), true)
  assert.equal(overlaps({ status: 'scheduled', startsAt: '2030-02-15', endsAt: '2030-03-15' }), true)
  assert.equal(overlaps({ status: 'scheduled', startsAt: '2030-03-01' }), false)
  assert.equal(overlaps({ status: 'published', endsAt: '2030-02-01' }), false)
  assert.equal(overlaps({ status: 'paused' }), false)
  assert.equal(overlaps({ id, status: 'published' }), false)
})

test('overlap validation happens under the transaction lock and never saves a conflicting publication', async t => {
  mockSchedule(t)
  const order = []
  t.mock.method(AnnouncementSchedule, 'updateOne', async (_filter, _update, options) => { assert.ok(options.session); order.push('lock') })
  t.mock.method(Announcement, 'exists', () => ({ session: async session => { assert.ok(session); order.push('check'); return { _id: 'another' } } }))
  t.mock.method(Announcement.prototype, 'save', async () => { order.push('save') })
  await assert.rejects(mutateAnnouncement({ id, action: 'create', input: { content, status: 'published' }, adminId: id }), { statusCode: 409 })
  assert.deepEqual(order, ['lock', 'check'])
})

test('competing publication transactions can commit only one active announcement', async t => {
  let queue = Promise.resolve(), occupied = false
  t.mock.method(mongoose.connection, 'transaction', work => {
    const result = queue.then(() => work({}))
    queue = result.catch(() => {})
    return result
  })
  t.mock.method(AnnouncementSchedule, 'updateOne', async (_filter, _update, options) => { assert.ok(options.session) })
  t.mock.method(Announcement, 'exists', () => ({ session: async () => occupied ? { _id: 'occupied' } : null }))
  t.mock.method(Announcement.prototype, 'save', async function () { occupied = true; return this })
  const results = await Promise.allSettled([id, '507f1f77bcf86cd799439012'].map(target => mutateAnnouncement({ id: target, action: 'create', input: { content, status: 'published' }, adminId: id })))
  assert.equal(results.filter(result => result.status === 'fulfilled').length, 1)
  assert.equal(results.find(result => result.status === 'rejected').reason.statusCode, 409)
})
