import User from '../models/user.js'
import emailService from './emailService.js'

const requestWelcomeEmail = async (user) => {
  if (!user.email || user.email.endsWith('@spotify.temp')) return
  try {
    await emailService.sendWelcomeEmail(user)
  } catch (error) {
    console.error('Welcome email failed', { userId: String(user._id), error: error.message })
  }
}

class UserService {
  async revokeAllTokens(userId) {
    return User.updateOne({ _id: userId }, { $inc: { tokenVersion: 1 } })
  }
  async generateUsername(name) {
    const base = name.toLowerCase().replace(/[^a-z0-9]/g, '').substring(0, 20)
    let username = base
    let counter = 1
    
    while (await User.findOne({ username })) {
      username = base + counter
      counter++
    }
    
    return username
  }

  async findByGoogleId(googleId) {
    return await User.findOne({ googleId })
  }

  async findBySpotifyId(spotifyId) {
    return await User.findOne({ spotifyId })
  }

  async findByEmail(email) {
    return await User.findOne({ email })
  }

  async handleGoogleLogin(profile) {
    const { id: googleId, emails, displayName, photos } = profile
    const email = emails[0].value
    const avatar = photos[0]?.value

    let user = await this.findByGoogleId(googleId)
    if (user) return user

    user = await this.findByEmail(email)
    if (user) {
      user.googleId = googleId
      if (!user.avatar && avatar) user.avatar = avatar
      await user.save()
      return user
    }

    const username = await this.generateUsername(displayName)
    user = new User({
      name: displayName,
      username,
      email,
      avatar,
      googleId
    })

    await user.save()
    await requestWelcomeEmail(user)
    return user
  }

  async handleSpotifyLogin(profile) {
    const { id: spotifyId, emails, displayName, photos } = profile
    const email = emails[0]?.value
    const avatar = photos[0]?.value

    let user = await this.findBySpotifyId(spotifyId)
    if (user) return user

    if (email) {
      user = await this.findByEmail(email)
      if (user) {
        user.spotifyId = spotifyId
        if (!user.avatar && avatar) user.avatar = avatar
        if (!user.showSpotifyProfile) user.showSpotifyProfile = true
        await user.save()
        return user
      }
    }

    const username = await this.generateUsername(displayName)
    user = new User({
      name: displayName,
      username,
      email: email || `${username}@spotify.temp`,
      avatar,
      spotifyId
    })

    await user.save()
    await requestWelcomeEmail(user)
    return user
  }

  async findById(id) {
    return await User.findById(id)
  }

  async setPinnedPoster(userId, posterId) {
    const user = await User.findById(userId)
    if (!user) throw new Error('User not found')
    if (posterId === null) {
      user.pinnedPosterId = null
    } else {
      // Toggle: unpin if already pinned, else pin
      user.pinnedPosterId = user.pinnedPosterId?.toString() === posterId ? null : posterId
    }
    await user.save()
    return user
  }

  async updateProfile(userId, profileData) {
    const { name, username, bio, showSpotifyProfile } = profileData

    const user = await User.findById(userId)
    if (!user) {
      throw new Error('User not found')
    }

    if (name && name.trim()) {
      user.name = name.trim()
    }

    if (typeof bio === 'string') {
      const sanitized = bio
        .split('\n')
        .slice(0, 4)
        .filter(line => line.trim() !== '')
        .join('\n')
        .substring(0, 160)
      user.bio = sanitized
    }

    if (username && username.trim() && username.trim().toLowerCase() !== user.username) {
      const trimmedUsername = username.trim().toLowerCase()

      if (!/^[a-z0-9]+$/.test(trimmedUsername)) {
        throw new Error('Username can only contain letters and numbers')
      }

      if (trimmedUsername.length < 3) {
        throw new Error('Username must be at least 3 characters')
      }

      const existingUser = await User.findOne({ 
        username: trimmedUsername,
        _id: { $ne: userId }
      })

      if (existingUser) {
        const error = new Error('Username already taken')
        error.statusCode = 409
        throw error
      }

      user.username = trimmedUsername
    }

    if (typeof showSpotifyProfile === 'boolean') {
      user.showSpotifyProfile = showSpotifyProfile
    }

    await user.save()
    return user
  }

  async changeUsername(userId, newUsername) {
    // Validate username format
    if (!newUsername || typeof newUsername !== 'string') {
      throw new Error('Username is required')
    }

    const trimmedUsername = newUsername.trim().toLowerCase()

    // Check format (only letters and numbers)
    if (!/^[a-z0-9]+$/.test(trimmedUsername)) {
      throw new Error('Username can only contain letters and numbers')
    }

    // Check length
    if (trimmedUsername.length < 3) {
      throw new Error('Username must be at least 3 characters')
    }

    // Check if username is already taken by another user
    const existingUser = await User.findOne({ 
      username: trimmedUsername,
      _id: { $ne: userId } // Exclude current user
    })

    if (existingUser) {
      const error = new Error('Username already taken')
      error.statusCode = 409
      throw error
    }

    // Update the username
    const user = await User.findByIdAndUpdate(
      userId,
      { username: trimmedUsername },
      { new: true }
    )

    if (!user) {
      throw new Error('User not found')
    }

    return user
  }
}

export default new UserService()
