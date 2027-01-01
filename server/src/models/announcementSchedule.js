import mongoose from 'mongoose'

// Every administrative write touches this singleton inside its transaction.
// Competing publications therefore cannot both pass the overlap check.
const schema = new mongoose.Schema({
  _id: { type: String },
  revision: { type: Number, default: 0 },
}, { versionKey: false, bufferCommands: false })
export default mongoose.models.AnnouncementSchedule || mongoose.model('AnnouncementSchedule', schema)
