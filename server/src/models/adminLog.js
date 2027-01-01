import mongoose from 'mongoose'

const AdminLogSchema = new mongoose.Schema({
  adminId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  action: {
    type: String,
    required: true,
    enum: [
      'create_announcement', 'update_announcement', 'publish_announcement',
      'pause_announcement', 'archive_announcement', 'restore_announcement', 'delete_announcement',
      'ban_user', 'unban_user',
      'delete_poster', 'restore_poster', 'change_visibility', 'edit_poster',
      'promote_admin', 'demote_admin', 'force_logout',
      'edit_user', 'purge_user', 'purge_poster',
      'bulk_user_action',
      'grant_print_unlock', 'revoke_print_unlock',
      'grant_print_ready_account_access',
      'revoke_print_ready_account_access',
      'restore_print_ready_account_access'
    ],
    index: true
  },
  targetType: {
    type: String,
    required: true,
    enum: ['user', 'poster', 'print_unlock', 'print_ready_account_grant', 'announcement']
  },
  targetId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    index: true
  },
  details: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  ip: {
    type: String,
    default: ''
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
})

AdminLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 })
AdminLogSchema.index({ createdAt: -1 })

export default mongoose.model('AdminLog', AdminLogSchema)
