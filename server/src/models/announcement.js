import mongoose from 'mongoose'

const translation = new mongoose.Schema({
  title: { type: String, default: '', maxlength: 180 },
  body: { type: String, maxlength: 5000, default: '' },
  primaryLabel: { type: String, maxlength: 80, default: '' },
  secondaryLabel: { type: String, maxlength: 80, default: '' },
}, { _id: false })
const action = new mongoose.Schema({
  type: { type: String, enum: ['route', 'url', 'dismiss'], required: true },
  value: { type: String, maxlength: 2048, default: '' },
  label: { type: String, maxlength: 80 },
}, { _id: false })
const schema = new mongoose.Schema({
  status: { type: String, enum: ['draft', 'scheduled', 'published', 'paused', 'archived'], default: 'draft' },
  startsAt: { type: Date, default: null },
  endsAt: { type: Date, default: null },
  imageUrl: { type: String, default: '' },
  content: { type: Map, of: translation, required: true },
  primaryAction: { type: action, default: null },
  secondaryAction: { type: action, default: null },
  dismissible: { type: Boolean, default: true },
  revision: { type: Number, default: 1, min: 1 },
  publishedAt: { type: Date, default: null },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true, optimisticConcurrency: true, bufferCommands: false })
schema.index({ status: 1, startsAt: 1, endsAt: 1, publishedAt: -1 })
export default mongoose.models.Announcement || mongoose.model('Announcement', schema)
