import express from 'express'
import { param, body, query } from 'express-validator'
import AdminController from '../controllers/adminController.js'
import { authenticateToken } from '../utils/jwt.js'
import { requireAdmin } from '../middlewares/auth.js'
import { adminLimiter } from '../middlewares/rateLimiter.js'
import { auditLog } from '../middlewares/auditLog.js'
import { createAnnouncementAdminRouter } from './announcements.js'

const router = express.Router()

router.use(authenticateToken, requireAdmin, adminLimiter)
router.use('/announcements', createAnnouncementAdminRouter({ audit: auditLog }))

/**
 * @openapi
 * /api/admin/overview:
 *   get:
 *     tags: [Admin]
 *     summary: Dashboard overview with aggregated metrics (cached 5 min)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Overview data
 */
router.get('/overview', AdminController.overview)

/**
 * @openapi
 * /api/admin/health:
 *   get:
 *     tags: [Admin]
 *     summary: System health check (cached 1 min)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Health data
 */
router.get('/health', AdminController.health)

/**
 * @openapi
 * /api/admin/logs:
 *   get:
 *     tags: [Admin]
 *     summary: Paginated audit logs
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer }
 *       - in: query
 *         name: limit
 *         schema: { type: integer }
 *       - in: query
 *         name: action
 *         schema: { type: string }
 *       - in: query
 *         name: adminId
 *         schema: { type: string }
 *       - in: query
 *         name: targetId
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Paginated log list
 */
router.get('/logs', AdminController.listLogs)

router.get('/support', AdminController.listSupportEmails)
router.get('/support/sent', AdminController.listSentEmails)
router.get('/support/thread/:emailId', [
  param('emailId').isUUID().withMessage('Invalid email ID'),
  query('source').optional().isIn(['received', 'sent']).withMessage('Invalid source')
], AdminController.getSupportThread)
router.get('/support/sent/:emailId', [param('emailId').isUUID().withMessage('Invalid email ID')], AdminController.getSentEmail)
router.post('/support/send', [
  body('sender').isIn(['support', 'welcome', 'receipts']).withMessage('Invalid sender'),
  body('to').isEmail().isLength({ max: 254 }).withMessage('Invalid recipient email'),
  body('subject').isString().trim().isLength({ min: 1, max: 200 }).withMessage('Subject is required'),
  body('mode').isIn(['text', 'html']).withMessage('Invalid message format'),
  body('message').isString().trim().isLength({ min: 1, max: 20000 }).withMessage('Message is required')
], AdminController.sendSupportEmail)
router.get('/support/:emailId', [param('emailId').isUUID().withMessage('Invalid email ID')], AdminController.getSupportEmail)
router.post('/support/:emailId/reply', [
  param('emailId').isUUID().withMessage('Invalid email ID'),
  body('source').optional().isIn(['received', 'sent']).withMessage('Invalid email source'),
  body('message').isString().trim().isLength({ min: 1, max: 10000 }).withMessage('Reply must be 1–10000 characters')
], AdminController.replyToSupportEmail)

router.get('/commerce/overview', AdminController.commerceOverview)
router.get('/payments', AdminController.listPayments)
router.get('/unlocks', AdminController.listPrintUnlocks)
router.get('/print-ready-account-access', AdminController.listPrintReadyAccountGrants)
router.post('/print-ready-account-access', [
  body('user').optional().isString().trim().isLength({ min: 1, max: 254 }).withMessage('User email, username, or ID is required'),
  body('userId').optional().isString().trim().isLength({ min: 1, max: 254 }).withMessage('User email, username, or ID is required'),
  body('reason').isString().trim().isLength({ min: 3, max: 500 }).withMessage('Reason is required')
], AdminController.grantPrintReadyAccountAccess)
router.patch('/print-ready-account-access/:id/revoke', [
  param('id').isMongoId().withMessage('Invalid grant ID'),
  body('reason').isString().trim().isLength({ min: 3, max: 500 }).withMessage('Reason is required')
], AdminController.revokePrintReadyAccountAccess)
router.patch('/print-ready-account-access/:id/restore', [
  param('id').isMongoId().withMessage('Invalid grant ID'),
  body('reason').isString().trim().isLength({ min: 3, max: 500 }).withMessage('Reason is required')
], AdminController.restorePrintReadyAccountAccess)
router.post('/unlocks', [
  body('user').optional().isString().trim().isLength({ min: 1, max: 254 }).withMessage('User email, username, or ID is required'),
  body('userId').optional().isString().trim().isLength({ min: 1, max: 254 }).withMessage('User email, username, or ID is required'),
  body('albumId').matches(/^[A-Za-z0-9]{22}$/).withMessage('Invalid album ID'),
  body('reason').isString().trim().isLength({ min: 3, max: 500 }).withMessage('Reason is required')
], AdminController.grantPrintUnlock)
router.patch('/unlocks/:id/revoke', [
  param('id').isMongoId().withMessage('Invalid unlock ID'),
  body('reason').isString().trim().isLength({ min: 3, max: 500 }).withMessage('Reason is required')
], AdminController.revokePrintUnlock)

/**
 * @openapi
 * /api/admin/users:
 *   get:
 *     tags: [Admin]
 *     summary: Search and list all users
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer }
 *       - in: query
 *         name: limit
 *         schema: { type: integer }
 *       - in: query
 *         name: status
 *         schema: { type: string, enum: [active, suspended] }
 *       - in: query
 *         name: search
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Paginated user list
 */
router.get('/users', AdminController.listUsers)

router.put('/users/bulk', auditLog('bulk_user_action', 'user'), AdminController.bulkUsersAction)

/**
 * @openapi
 * /api/admin/users/{id}:
 *   get:
 *     tags: [Admin]
 *     summary: Get full user details
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: User details
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
router.get('/users/:id', [param('id').isMongoId()], AdminController.getUser)

/**
 * @openapi
 * /api/admin/users/{id}/edit:
 *   put:
 *     tags: [Admin]
 *     summary: Edit user name, bio, or username (moderation)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name: { type: string }
 *               bio: { type: string }
 *               username: { type: string }
 *     responses:
 *       200:
 *         description: User updated
 *       400:
 *         description: Validation error
 *       409:
 *         description: Username taken
 */
router.put('/users/:id/edit', [param('id').isMongoId()], auditLog('edit_user', 'user'), AdminController.editUser)

/**
 * @openapi
 * /api/admin/users/{id}/promote:
 *   put:
 *     tags: [Admin]
 *     summary: Promote user to admin
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: User promoted
 */
router.put('/users/:id/promote', [param('id').isMongoId()], auditLog('promote_admin', 'user'), AdminController.promoteUser)

/**
 * @openapi
 * /api/admin/users/{id}/demote:
 *   put:
 *     tags: [Admin]
 *     summary: Remove admin permission
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Admin removed
 */
router.put('/users/:id/demote', [param('id').isMongoId()], auditLog('demote_admin', 'user'), AdminController.demoteUser)

/**
 * @openapi
 * /api/admin/users/{id}/ban:
 *   put:
 *     tags: [Admin]
 *     summary: Suspend a user account
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: User suspended
 */
router.put('/users/:id/ban', [param('id').isMongoId()], auditLog('ban_user', 'user'), AdminController.banUser)

/**
 * @openapi
 * /api/admin/users/{id}/unban:
 *   put:
 *     tags: [Admin]
 *     summary: Reactivate a suspended user
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: User reactivated
 */
router.put('/users/:id/unban', [param('id').isMongoId()], auditLog('unban_user', 'user'), AdminController.unbanUser)

/**
 * @openapi
 * /api/admin/users/{id}/purge:
 *   delete:
 *     tags: [Admin]
 *     summary: Permanently delete a suspended user and all their data
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: User permanently deleted
 *       404:
 *         description: User not found or not suspended
 */
router.delete('/users/:id/purge', [param('id').isMongoId()], auditLog('purge_user', 'user'), AdminController.purgeUser)

/**
 * @openapi
 * /api/admin/users/{id}/force-logout:
 *   post:
 *     tags: [Admin]
 *     summary: Revoke all sessions of a user
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Sessions revoked
 */
router.post('/users/:id/force-logout', [param('id').isMongoId()], auditLog('force_logout', 'user'), AdminController.forceLogout)

/**
 * @openapi
 * /api/admin/posters:
 *   get:
 *     tags: [Admin]
 *     summary: Search and list all posters
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer }
 *       - in: query
 *         name: limit
 *         schema: { type: integer }
 *       - in: query
 *         name: visibility
 *         schema: { type: string, enum: [public, private] }
 *       - in: query
 *         name: isDeleted
 *         schema: { type: string, enum: ['true', 'false', 'all'] }
 *       - in: query
 *         name: authorId
 *         schema: { type: string }
 *       - in: query
 *         name: search
 *         schema: { type: string }
 *       - in: query
 *         name: sort
 *         schema: { type: string, enum: [recent, popular, views, downloads] }
 *     responses:
 *       200:
 *         description: Paginated poster list
 */
router.get('/posters', AdminController.listPosters)

/**
 * @openapi
 * /api/admin/posters/{id}:
 *   get:
 *     tags: [Admin]
 *     summary: Get full poster details (including deleted)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Poster details
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
router.get('/posters/:id', [param('id').isMongoId()], AdminController.getPoster)

/**
 * @openapi
 * /api/admin/posters/{id}:
 *   delete:
 *     tags: [Admin]
 *     summary: Soft-delete a poster
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Poster deleted
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
router.delete('/posters/:id', [param('id').isMongoId()], auditLog('delete_poster', 'poster'), AdminController.deletePoster)

/**
 * @openapi
 * /api/admin/posters/{id}/restore:
 *   put:
 *     tags: [Admin]
 *     summary: Restore a soft-deleted poster
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Poster restored
 */
router.put('/posters/:id/restore', [param('id').isMongoId()], auditLog('restore_poster', 'poster'), AdminController.restorePoster)
router.delete('/posters/:id/purge', [param('id').isMongoId()], auditLog('purge_poster', 'poster'), AdminController.purgePoster)

/**
 * @openapi
 * /api/admin/posters/{id}/visibility:
 *   put:
 *     tags: [Admin]
 *     summary: Change poster visibility
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [visibility]
 *             properties:
 *               visibility: { type: string, enum: [public, private] }
 *     responses:
 *       200:
 *         description: Visibility updated
 */
router.put('/posters/:id/visibility', [param('id').isMongoId(), body('visibility').isIn(['public', 'private'])], auditLog('change_visibility', 'poster'), AdminController.changePosterVisibility)

/**
 * @openapi
 * /api/admin/posters/{id}/edit:
 *   put:
 *     tags: [Admin]
 *     summary: Edit poster metrics (views, downloads, favorites)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               views: { type: integer }
 *               downloads: { type: integer }
 *               favoritesCount: { type: integer }
 *     responses:
 *       200:
 *         description: Poster updated
 */
/**
 * @openapi
 * /api/admin/top-posters:
 *   get:
 *     tags: [Admin]
 *     summary: Get ranked top posters with customizable limit
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 50, minimum: 5, maximum: 100 }
 *     responses:
 *       200:
 *         description: Top posters list
 */
router.get('/top-posters', AdminController.topPosters)

/**
 * @openapi
 * /api/admin/top-users:
 *   get:
 *     tags: [Admin]
 *     summary: Get ranked top users with customizable limit
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 50, minimum: 5, maximum: 100 }
 *     responses:
 *       200:
 *         description: Top users list
 */
router.get('/top-users', AdminController.topUsers)

/**
 * @openapi
 * /api/admin/top-artists:
 *   get:
 *     tags: [Admin]
 *     summary: Get ranked artists by created posters with customizable limit
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 50, minimum: 5, maximum: 100 }
 *     responses:
 *       200:
 *         description: Top artists list
 */
router.get('/top-artists', AdminController.topArtists)

/**
 * @openapi
 * /api/admin/top-albums:
 *   get:
 *     tags: [Admin]
 *     summary: Get ranked albums by created posters with customizable limit
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 50, minimum: 5, maximum: 100 }
 *     responses:
 *       200:
 *         description: Top albums list
 */
router.get('/top-albums', AdminController.topAlbums)

export default router
