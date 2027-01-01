import mongoose from 'mongoose'
import { activeAnnouncements, listAnnouncements, getAnnouncement, mutateAnnouncement } from '../services/announcementService.js'

const handle = fn => async (req, res) => {
  try { await fn(req, res) } catch (error) {
    const status = error.statusCode || (error.name === 'VersionError' ? 409 : ['ValidationError', 'CastError'].includes(error.name) ? 400 : 503)
    res.set('Cache-Control', 'no-store').status(status).json({ error: status === 503 ? 'Announcements are temporarily unavailable' : error.message })
  }
}
export const active = handle(async (_req, res) => {
  const announcements = await activeAnnouncements()
  res.set('Cache-Control', 'public, max-age=0, s-maxage=30').json({ announcements })
})
export const list = handle(async (req, res) => res.json(await listAnnouncements(req.query)))
export const detail = handle(async (req, res) => res.json({ announcement: (await getAnnouncement(req.params.id)).toObject({ flattenMaps: true }) }))
export const mutate = (action, runMutation = (_req, _action, work) => work(null)) => handle(async (req, res) => {
  if (action === 'create') req.params.id = new mongoose.Types.ObjectId().toString()
  const result = await runMutation(req, `${action}_announcement`, session => mutateAnnouncement({ id: req.params.id, action, input: req.body, adminId: req.user.id, session }))
  res.status(action === 'create' ? 201 : 200).json(result)
})
