import { Router } from 'express'
import { active, list, detail, mutate } from '../controllers/announcementController.js'

const router = Router()
router.get('/active', active)
export default router

// Mount only AFTER the host project's authentication, admin guard and limiter.
export function createAnnouncementAdminRouter({ audit, runMutation } = {}) {
  const admin = Router()
  admin.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next() })
  admin.param('id', (req, res, next, id) => /^[a-f\d]{24}$/i.test(id) ? next() : res.status(400).json({ error: 'Invalid announcement ID' }))
  admin.get('/', list)
  admin.get('/:id', detail)
  const write = action => [...(audit ? [audit(`${action}_announcement`, 'announcement')] : []), mutate(action, runMutation)]
  admin.post('/', ...write('create'))
  admin.patch('/:id', ...write('update'))
  for (const action of ['publish', 'pause', 'archive', 'restore']) admin.post(`/:id/${action}`, ...write(action))
  admin.delete('/:id', ...write('delete'))
  return admin
}
