import { API_CONFIG } from '../config/api.js'

const API_BASE_URL = API_CONFIG.BASE_URL

class ApiService {
  constructor(baseURL = API_BASE_URL) {
    this.baseURL = baseURL
    this.authToken = null
  }

  setAuthToken(token) {
    this.authToken = token
  }

  async request(endpoint, options = {}) {
    const url = `${this.baseURL}${endpoint}`
    const config = {
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      },
      ...options
    }

    if (this.authToken) {
      config.headers.Authorization = `Bearer ${this.authToken}`
    }

    const response = await fetch(url, config)

    if (!response.ok) {
      const body = await response.json().catch(() => ({}))
      const err = new Error(body.error || `HTTP error ${response.status}`)
      err.status = response.status
      err.code = body.code || null
      throw err
    }

    return response.json()
  }

  async getCurrentUser() {
    return this.request('/auth/user')
  }

  async logout() {
    return this.request('/auth/logout', { method: 'POST' })
  }

  async getUserProfile() {
    return this.request('/api/user/profile')
  }

  async updateUserProfile(data) {
    return this.request('/api/user/profile', {
      method: 'PUT',
      body: JSON.stringify(data)
    })
  }

  getGoogleAuthUrl(redirectUrl = `${window.location.origin}/login`) {
    const redirect = encodeURIComponent(redirectUrl)
    return `${this.baseURL}/auth/google?redirect=${redirect}`
  }

  getSpotifyAuthUrl(redirectUrl = `${window.location.origin}/login`) {
    const redirect = encodeURIComponent(redirectUrl)
    return `${this.baseURL}/auth/spotify?redirect=${redirect}`
  }

  async publishPoster({ spotifyAlbumId, albumName, artistsName, releaseDate, posterJson, visibility = 'public', albumNameOriginal, artistsNameOriginal, albumMetadata }) {
    return this.request('/api/posters', {
      method: 'POST',
      body: JSON.stringify({
        spotifyAlbumId,
        albumName,
        artistsName,
        releaseDate,
        posterJson,
        visibility,
        albumNameOriginal,
        artistsNameOriginal,
        ...(albumMetadata == null ? {} : { albumMetadata })
      })
    })
  }

  async getPrintReadyOffer() {
    return this.request('/api/print-ready/offer', { cache: 'no-store' })
  }

  async authorizePrintReadyExport({ albumId, format, scale }) {
    return this.request('/api/print-ready/export-access', {
      method: 'POST',
      cache: 'no-store',
      body: JSON.stringify({ albumId, format, scale })
    })
  }

  async getPrintUnlock(albumId) {
    return this.request(`/api/print-ready/albums/${encodeURIComponent(albumId)}`)
  }

  async getPrintReadyPurchases() {
    return this.request('/api/print-ready/purchases', { cache: 'no-store' })
  }

  async createPrintReadyCheckout(data) {
    return this.request('/api/print-ready/checkout', {
      method: 'POST',
      body: JSON.stringify(data)
    })
  }

  async getPrintReadyCheckout(sessionId) {
    return this.request(`/api/print-ready/checkouts/${encodeURIComponent(sessionId)}`)
  }

  async getPoster(id) {
    return this.request(`/api/posters/${id}`)
  }

  async updatePosterVisibility(id, visibility) {
    return this.request(`/api/posters/${id}/visibility`, {
      method: 'PUT',
      body: JSON.stringify({ visibility })
    })
  }

  async updatePosterJson(id, posterJson, albumName, artistsName) {
    return this.request(`/api/posters/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ posterJson, albumName, artistsName })
    })
  }

  async deletePoster(id) {
    return this.request(`/api/posters/${id}`, { method: 'DELETE' })
  }

  async registerView(id) {
    return this.request(`/api/posters/${id}/view`, { method: 'POST' })
  }

  async registerDownload(id) {
    return this.request(`/api/posters/${id}/download`, { method: 'POST' })
  }

  async registerEdit(id) {
    return this.request(`/api/posters/${id}/edit`, { method: 'POST' })
  }

  async toggleFavorite(id) {
    return this.request(`/api/posters/${id}/favorite`, { method: 'POST' })
  }

  async setPinnedPoster(posterId) {
    if (!posterId) {
      return this.request('/api/user/pinned', { method: 'DELETE' })
    }
    return this.request('/api/user/pinned', {
      method: 'PUT',
      body: JSON.stringify({ posterId })
    })
  }

  async getUserPosters({ page = 1, limit = 20, q = '', visibility = 'all' } = {}) {
    const params = new URLSearchParams({ page, limit, q, visibility })
    return this.request(`/api/user/posters?${params}`)
  }

  async getUserFavorites({ page = 1, limit = 20 } = {}) {
    return this.request(`/api/user/favorites?page=${page}&limit=${limit}`)
  }

  async getUserStats() {
    return this.request('/api/user/stats')
  }

  async getCommunityPosters({ sort = 'popular', page = 1, limit = 20, period } = {}) {
    const params = new URLSearchParams({ sort, page, limit })
    if (period) params.set('period', period)
    return this.request(`/api/community?${params}`)
  }

  async searchCommunity({ q, page = 1, limit = 20 } = {}) {
    const params = new URLSearchParams({ q, page, limit })
    return this.request(`/api/community/search?${params}`)
  }

  async getTrendingAlbums(limit = 10) {
    return this.request(`/api/community/trending-albums?limit=${limit}`)
  }

  async getTopUsers({ sort = 'posters', limit = 10 } = {}) {
    return this.request(`/api/community/top-users?sort=${sort}&limit=${limit}`)
  }

  async getTopPosters(limit = 5) {
    return this.request(`/api/community?sort=popular&period=month&limit=${limit}`)
  }

  async searchUsers({ q = '', page = 1, limit = 12 } = {}) {
    const params = new URLSearchParams({ q, page, limit })
    return this.request(`/api/community/search-users?${params}`)
  }

  async getAlbumPosters(spotifyAlbumId, { page = 1, limit = 20 } = {}) {
    return this.request(`/api/community/albums/${spotifyAlbumId}?page=${page}&limit=${limit}`)
  }

  async getUserPublicProfile(username, { page = 1, limit = 20, q = '' } = {}) {
    const params = new URLSearchParams({ page, limit, q })
    return this.request(`/api/community/users/${encodeURIComponent(username)}?${params}`)
  }

  async getUserPublicStats(username) {
    return this.request(`/api/community/users/${username}/stats`)
  }
}

export default new ApiService()
