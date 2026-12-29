import session from 'express-session'
import mongoose from 'mongoose'

const SESSION_COLLECTION = 'express_sessions'

export default class MongoSessionStore extends session.Store {
  constructor(options = {}) {
    super(options)
    this.ttl = options.ttl || 24 * 60 * 60
    this.collection = null
  }

  getCollection() {
    if (!this.collection) {
      this.collection = mongoose.connection.db.collection(SESSION_COLLECTION)
      this.collection.createIndex({ expires: 1 }, { expireAfterSeconds: 0 }).catch(() => {})
    }
    return this.collection
  }

  get(sid, callback) {
    this.getCollection().findOne({ _id: sid })
      .then(record => {
        if (!record || record.expires <= new Date()) return callback(null, null)
        callback(null, record.session)
      })
      .catch(callback)
  }

  set(sid, sessionData, callback) {
    const maxAge = Number(sessionData.cookie?.maxAge) || this.ttl * 1000
    const expires = new Date(Date.now() + maxAge)
    this.getCollection().updateOne(
      { _id: sid },
      { $set: { session: sessionData, expires } },
      { upsert: true }
    ).then(() => callback?.()).catch(error => callback?.(error))
  }

  destroy(sid, callback) {
    this.getCollection().deleteOne({ _id: sid })
      .then(() => callback?.()).catch(error => callback?.(error))
  }

  touch(sid, sessionData, callback) {
    const maxAge = Number(sessionData.cookie?.maxAge) || this.ttl * 1000
    this.getCollection().updateOne(
      { _id: sid },
      { $set: { expires: new Date(Date.now() + maxAge) } }
    ).then(() => callback?.()).catch(error => callback?.(error))
  }
}
