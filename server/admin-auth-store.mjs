const windowMs = 15 * 60 * 1000

// Authentication shares the catalog database, but never its public collection.
export function mongoAdminAuth(db, ready = async () => {}) {
  const users = db.collection('admin_users')
  const sessions = db.collection('admin_sessions')
  const attempts = db.collection('admin_login_attempts')
  let initialization
  return {
    initialize() {
      // Complete the shared connection before parallel index operations. Otherwise
      // sibling operations can mask a failed connection with a closed-topology error.
      initialization ??= Promise.resolve().then(ready).then(() => Promise.all([
        sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
        sessions.createIndex({ userId: 1 }),
        attempts.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      ])).catch(error => { initialization = undefined; throw error })
      return initialization
    },
    getUser: email => users.findOne({ _id: email }),
    async insertUser(user) {
      const result = await users.updateOne({ _id: user._id }, { $setOnInsert: user }, { upsert: true })
      return result.upsertedCount === 1
    },
    createSession: session => sessions.insertOne(session),
    getSession: hash => sessions.findOne({ _id: hash }),
    deleteSession: hash => sessions.deleteOne({ _id: hash }),
    deleteUserSessions: email => sessions.deleteMany({ userId: email }),
    async changePassword(email, version, passwordHash) {
      const result = await users.updateOne(
        { _id: email, passwordVersion: version, active: true, role: 'admin' },
        { $set: { passwordHash, mustChangePassword: false, updatedAt: new Date() }, $inc: { passwordVersion: 1 } },
      )
      return result.modifiedCount === 1
    },
    async consumeAttempt(key, limit, nowMs) {
      // Shared atomic counters also limit parallel requests across function instances.
      const bucket = Math.floor(nowMs / windowMs)
      const id = `${key}:${bucket}`
      const update = {
        $inc: { count: 1 },
        $setOnInsert: { expiresAt: new Date((bucket + 2) * windowMs) },
      }
      let result
      try {
        result = await attempts.findOneAndUpdate({ _id: id }, update, { upsert: true, returnDocument: 'after' })
      } catch (error) {
        if (error.code !== 11000) throw error
        result = await attempts.findOneAndUpdate({ _id: id }, update, { returnDocument: 'after' })
      }
      return Boolean(result && result.count <= limit)
    },
  }
}
