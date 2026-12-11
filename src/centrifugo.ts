import { Centrifuge } from 'centrifuge'
import { api, type ChatMessage } from './api'

export class ChatRealtime {
  private client: Centrifuge | null = null
  private subscription: ReturnType<Centrifuge['newSubscription']> | null = null

  async connect(channel: string, onMessage: (message: ChatMessage) => void): Promise<void> {
    await this.disconnect()
    const { token } = await api.getCentrifugoToken()

    this.client = new Centrifuge(
      import.meta.env.VITE_CENTRIFUGO_URL || 'ws://localhost:8000/connection/websocket',
      { token },
    )

    this.subscription = this.client.newSubscription(channel)
    this.subscription.on('publication', ({ data }) => {
      if (data?.message) onMessage(data.message as ChatMessage)
    })
    this.subscription.subscribe()
    this.client.connect()
  }

  async disconnect(): Promise<void> {
    this.subscription?.unsubscribe()
    this.subscription = null
    this.client?.disconnect()
    this.client = null
  }
}
