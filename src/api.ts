import axios from 'axios'

export type Gender = 'male' | 'female' | 'any'

export interface RoomStatus {
  room_id: string
  channel: string
  status: 'waiting' | 'active' | 'closed'
  partner_id?: string
  partner_age?: number
  partner_gender?: Exclude<Gender, 'any'>
}

export interface Filters {
  gender: Gender
  age_from: number
  age_to: number
}

export interface ChatMessage {
  id: string
  text: string
  sender_id: string
  created_at: string
}

const client = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '',
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
})

client.interceptors.request.use((config) => {
  const telegramInitData = window.Telegram?.WebApp?.initData
  if (telegramInitData) {
    config.headers['X-Telegram-Init-Data'] = telegramInitData
  }
  return config
})

export const api = {
  async startSearch(filters: Filters): Promise<RoomStatus> {
    const { data } = await client.post('/api/search/start', filters)
    return data
  },

  async getRoomStatus(roomId: string): Promise<RoomStatus> {
    const { data } = await client.get(`/api/rooms/${roomId}`)
    return data
  },

  async leaveRoom(roomId: string): Promise<void> {
    await client.post(`/api/rooms/${roomId}/leave`)
  },

  async deleteRoom(roomId: string): Promise<void> {
    await client.delete(`/api/rooms/${roomId}`)
  },

  async sendMessage(roomId: string, text: string): Promise<ChatMessage> {
    const { data } = await client.post(`/api/rooms/${roomId}/messages`, { text })
    return data
  },

  async getCentrifugoToken(): Promise<{ token: string }> {
    const { data } = await client.post(import.meta.env.VITE_CENTRIFUGO_TOKEN_ENDPOINT || '/api/centrifugo/token')
    return data
  },
}
