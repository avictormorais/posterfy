import Announcement from '../models/announcement.js'
import mongoose from 'mongoose'
import AnnouncementSchedule from '../models/announcementSchedule.js'

export const statuses = ['draft', 'scheduled', 'published', 'paused', 'archived']
const fail = (message, statusCode = 400) => { throw Object.assign(new Error(message), { statusCode }) }
const text = (value, max, required = false) => {
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) fail('Invalid announcement text')
  return value.trim()
}
export function validWebUrl(value) {
  try { const url = new URL(value); return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password } catch { return false }
}
export function validRoute(value) {
  return typeof value === 'string' && /^\/(?!\/)/.test(value) && !/[\\\s]/.test(value) && ![...value].some(char => char.charCodeAt(0) < 32)
}
function cleanAction(value, draft = false) {
  if (value == null) return null
  if (!value || typeof value !== 'object' || !['route', 'url', 'dismiss'].includes(value.type)) fail('Invalid action')
  const result = { type: value.type, value: text(value.value ?? '', 2048) }
  if (value.label) result.label = text(value.label, 80)
  if (!(draft && !result.value)) {
    if (result.type === 'route' && !validRoute(result.value)) fail('Use a local path starting with /')
    if (result.type === 'url' && !validWebUrl(result.value)) fail('Use an HTTP or HTTPS link')
  }
  return result
}
export function validateAnnouncement(input, previous = {}, now = new Date()) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail('Invalid announcement')
  const result = {}
  if ('content' in input) {
    if (!input.content || typeof input.content !== 'object' || Array.isArray(input.content)) fail('Invalid translations')
    const entries = Object.entries(input.content)
    if (!entries.length || entries.length > 30) fail('Provide 1–30 translations')
    result.content = {}
    for (const [locale, value] of entries) {
      if (!/^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(locale) || !value || typeof value !== 'object') fail('Invalid translation')
      result.content[locale] = { title: text(value.title ?? '', 180), body: text(value.body ?? '', 5000), primaryLabel: text(value.primaryLabel ?? '', 80), secondaryLabel: text(value.secondaryLabel ?? '', 80) }
    }
  }
  for (const key of ['startsAt', 'endsAt']) if (key in input) {
    const value = input[key]
    if (value !== null && value !== '' && (typeof value !== 'string' || !Number.isFinite(Date.parse(value)))) fail('Invalid date')
    result[key] = value ? new Date(value) : null
  }
  if ('status' in input) {
    if (!statuses.includes(input.status) || input.status === 'archived') fail('Use the archive action to archive announcements')
    result.status = input.status
  }
  if ('imageUrl' in input) {
    result.imageUrl = text(input.imageUrl, 2048)
    if (result.imageUrl && !validWebUrl(result.imageUrl)) fail('Invalid image URL (HTTP or HTTPS required)')
  }
  for (const key of ['primaryAction', 'secondaryAction']) if (key in input) result[key] = cleanAction(input[key], (input.status || previous.status || 'draft') === 'draft')
  if ('dismissible' in input) {
    if (typeof input.dismissible !== 'boolean') fail('Invalid dismissible option')
    result.dismissible = input.dismissible
  }
  if ('reannounce' in input && typeof input.reannounce !== 'boolean') fail('Invalid revision option')
  const merged = { status: 'draft', dismissible: true, ...previous, ...result }
  if (!merged.content || !Object.keys(merged.content).length) fail('Keep at least one language')
  if (['published', 'scheduled'].includes(merged.status) && !Object.values(merged.content).some(value => value.title?.trim())) fail('Fill in a title in at least one language before publishing')
  if (['published', 'scheduled'].includes(merged.status)) {
    for (const kind of ['primary', 'secondary']) {
      const action = merged[`${kind}Action`]
      if (!action) continue
      cleanAction(action)
      if (!action.label && Object.values(merged.content).some(value => !value[`${kind}Label`]?.trim())) fail('Fill in each button translation in every enabled language')
    }
  }
  if (merged.startsAt && merged.endsAt && new Date(merged.endsAt) <= new Date(merged.startsAt)) fail('End must be after start')
  if (merged.status === 'scheduled' && !merged.startsAt) fail('Scheduled announcements require a start date')
  if (merged.status === 'scheduled' && previous.status !== 'scheduled' && new Date(merged.startsAt) <= now) fail('Choose a future start date')
  if (['scheduled', 'published'].includes(merged.status) && merged.endsAt && new Date(merged.endsAt) <= now) fail('Publication end must be in the future')
  if (merged.status !== 'draft' && !merged.dismissible && !merged.primaryAction && !merged.secondaryAction) fail('A non-dismissible announcement needs an action')
  return result
}
export function activeFilter(now = new Date()) {
  return { status: { $in: ['published', 'scheduled'] }, $and: [
    { $or: [{ startsAt: null }, { startsAt: { $lte: now } }] },
    { $or: [{ endsAt: null }, { endsAt: { $gt: now } }] },
  ] }
}
// Stable fallback for legacy overlapping records; only one can reach the client.
export const activeSort = { publishedAt: -1, createdAt: -1, _id: -1 }
export function publicAnnouncement(doc) {
  const { revision, content, imageUrl, primaryAction, secondaryAction, dismissible, publishedAt } = doc
  return { id: String(doc._id), revision, content, imageUrl, primaryAction, secondaryAction, dismissible, publishedAt }
}
export async function activeAnnouncements() {
  const docs = await Announcement.find(activeFilter()).select('revision content imageUrl primaryAction secondaryAction dismissible publishedAt').sort(activeSort).limit(1).maxTimeMS(3000).lean()
  return docs.map(publicAnnouncement)
}
export async function listAnnouncements({ status, page = '1' } = {}) {
  if (status && !statuses.includes(status)) fail('Invalid status')
  if (!/^\d+$/.test(String(page)) || +page < 1 || +page > 10000) fail('Invalid page')
  const filter = status ? { status } : {}
  const announcements = await Announcement.find(filter).select('-priority').sort({ updatedAt: -1, _id: -1 }).skip((+page - 1) * 30).limit(31).populate('createdBy updatedBy', 'name username').lean()
  return { announcements: announcements.slice(0, 30), hasMore: announcements.length > 30 }
}
export async function getAnnouncement(id, session = null) {
  const doc = await Announcement.findById(id).session(session)
  if (!doc) fail('Announcement not found', 404)
  return doc
}
export function overlapFilter(id, announcement, now = new Date()) {
  const start = announcement.startsAt && new Date(announcement.startsAt) > now ? new Date(announcement.startsAt) : now
  return { _id: { $ne: id }, status: { $in: ['published', 'scheduled'] }, $and: [
    { $or: [{ endsAt: null }, { endsAt: { $gt: start } }] },
    ...(announcement.endsAt ? [{ $or: [{ startsAt: null }, { startsAt: { $lt: new Date(announcement.endsAt) } }] }] : []),
  ] }
}
async function ensureAvailable(doc, session) {
  if (!['published', 'scheduled'].includes(doc.status)) return
  if (await Announcement.exists(overlapFilter(doc._id, doc)).session(session)) {
    fail('Another announcement is active or scheduled for this period. Pause it or choose non-overlapping dates.', 409)
  }
}
export async function mutateAnnouncement({ id, action, input = {}, adminId, session = null }) {
  if (!session) return mongoose.connection.transaction(transaction => mutateAnnouncement({ id, action, input, adminId, session: transaction }))
  try {
    await AnnouncementSchedule.updateOne({ _id: 'publication' }, { $inc: { revision: 1 } }, { upsert: true, session })
  } catch (error) {
    if (error.code === 11000) fail('Another announcement is being updated. Please try again.', 409)
    throw error
  }
  if (action === 'create') {
    const fields = validateAnnouncement(input)
    const doc = new Announcement({ ...fields, _id: id, createdBy: adminId, updatedBy: adminId,
      publishedAt: ['published', 'scheduled'].includes(fields.status) ? new Date() : null })
    await ensureAvailable(doc, session)
    await doc.save({ session })
    return { announcement: doc.toObject({ flattenMaps: true }) }
  }
  const doc = await getAnnouncement(id, session)
  if (action === 'delete') {
    if (doc.status !== 'archived') fail('Archive the announcement before deleting it', 409)
    if (input.confirm !== true) fail('Explicit deletion confirmation is required')
    await Announcement.deleteOne({ _id: id, status: 'archived', __v: doc.__v }).session(session).then(result => {
      if (!result.deletedCount) fail('Announcement changed; reload before deleting', 409)
    })
    return { message: 'Announcement deleted' }
  }
  if (doc.status === 'archived' && action !== 'restore') fail('Restore the archived announcement first', 409)
  if (action === 'restore' && doc.status !== 'archived') fail('Only archived announcements can be restored', 409)
  const before = doc.toObject({ flattenMaps: true })
  if (action === 'update' || action === 'publish') {
    const fields = validateAnnouncement(action === 'publish' ? { ...input, status: 'published', startsAt: null } : input, before)
    doc.set(fields)
    if (input.reannounce === true) doc.revision += 1
    if (['published', 'scheduled'].includes(doc.status) && (!doc.publishedAt || !['published', 'scheduled'].includes(before.status) || input.reannounce)) doc.publishedAt = new Date()
  } else if (action === 'pause') doc.status = 'paused'
  else if (action === 'archive') doc.status = 'archived'
  else if (action === 'restore') doc.status = 'draft'
  else fail('Invalid announcement action')
  doc.updatedBy = adminId
  await ensureAvailable(doc, session)
  await doc.save({ session })
  return { announcement: doc.toObject({ flattenMaps: true }) }
}
