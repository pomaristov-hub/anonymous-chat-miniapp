<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { api, type ChatMessage, type Filters, type Gender, type RoomStatus } from './api'
import { ChatRealtime } from './centrifugo'

type Screen = 'filters' | 'waiting' | 'chat'

declare global {
  interface Window {
    Telegram?: {
      WebApp: {
        initData: string
        ready(): void
        expand(): void
        setHeaderColor?(color: string): void
        setBackgroundColor?(color: string): void
        HapticFeedback?: {
          impactOccurred(style: 'light' | 'medium' | 'heavy'): void
        }
      }
    }
  }
}

const screen = ref<Screen>('filters')
const gender = ref<Gender>('any')
const ageFrom = ref(18)
const ageTo = ref(35)
const room = ref<RoomStatus | null>(null)
const messages = ref<ChatMessage[]>([])
const draft = ref('')
const error = ref('')
const isSending = ref(false)
const realtime = new ChatRealtime()
const messagesElement = ref<HTMLElement | null>(null)
let statusTimer: number | undefined

const screenTitle = computed(() => {
  if (screen.value === 'chat') return 'Анонимный чат'
  if (screen.value === 'waiting') return 'Поиск собеседника'
  return 'Тет-а-тет'
})

function haptic(style: 'light' | 'medium' | 'heavy' = 'light') {
  window.Telegram?.WebApp?.HapticFeedback?.impactOccurred(style)
}

async function scrollToEnd() {
  await nextTick()
  if (messagesElement.value) {
    messagesElement.value.scrollTop = messagesElement.value.scrollHeight
  }
}

async function addMessage(message: ChatMessage) {
  if (!messages.value.some((item) => item.id === message.id)) {
    messages.value.push(message)
    await scrollToEnd()
  }
}

async function openRealtime(channel: string) {
  if (!import.meta.env.VITE_CENTRIFUGO_URL) return
  try {
    await realtime.connect(channel, addMessage)
  } catch (event) {
    console.warn('Centrifugo connection unavailable', event)
  }
}

async function pollRoom(roomId: string) {
  window.clearInterval(statusTimer)
  statusTimer = window.setInterval(async () => {
    try {
      const status = await api.getRoomStatus(roomId)
      room.value = status
      if (status.status === 'active') {
        window.clearInterval(statusTimer)
        screen.value = 'chat'
        await openRealtime(status.channel)
        haptic('medium')
      } else if (status.status === 'closed') {
        window.clearInterval(statusTimer)
        await resetToFilters('Поиск завершен')
      }
    } catch (event) {
      console.warn('Room status check failed', event)
    }
  }, 2500)
}

async function startSearch() {
  error.value = ''
  haptic('medium')
  const filters: Filters = {
    gender: gender.value,
    age_from: ageFrom.value,
    age_to: ageTo.value,
  }
  screen.value = 'waiting'

  try {
    const status = await api.startSearch(filters)
    room.value = status
    if (status.status === 'active') {
      screen.value = 'chat'
      await openRealtime(status.channel)
    } else {
      await pollRoom(status.room_id)
    }
  } catch (event) {
    screen.value = 'filters'
    error.value = 'Не удалось начать поиск. Проверьте подключение к серверу.'
    console.error(event)
  }
}

async function cancelSearch() {
  haptic()
  if (room.value) {
    try {
      await api.leaveRoom(room.value.room_id)
    } catch (event) {
      console.warn(event)
    }
  }
  await resetToFilters()
}

async function sendMessage() {
  const text = draft.value.trim()
  if (!text || !room.value || isSending.value) return
  isSending.value = true
  error.value = ''
  haptic()

  try {
    const sent = await api.sendMessage(room.value.room_id, text)
    await addMessage(sent)
    draft.value = ''
  } catch (event) {
    error.value = 'Сообщение не отправлено'
    console.error(event)
  } finally {
    isSending.value = false
  }
}

async function endChat() {
  haptic('medium')
  if (room.value) {
    try {
      await api.deleteRoom(room.value.room_id)
    } catch (event) {
      console.warn(event)
    }
  }
  await resetToFilters()
}

async function resetToFilters(message = '') {
  window.clearInterval(statusTimer)
  await realtime.disconnect()
  room.value = null
  messages.value = []
  draft.value = ''
  screen.value = 'filters'
  error.value = message
}

onMounted(() => {
  const webApp = window.Telegram?.WebApp
  webApp?.ready()
  webApp?.expand()
  webApp?.setHeaderColor?.('#f7f8fc')
  webApp?.setBackgroundColor?.('#f7f8fc')
})

onBeforeUnmount(() => {
  window.clearInterval(statusTimer)
  void realtime.disconnect()
})
</script>

<template>
  <main class="app-shell">
    <header class="topbar">
      <button v-if="screen === 'chat'" class="icon-button back-button" type="button" aria-label="Закрыть чат" @click="endChat">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <h1>{{ screenTitle }}</h1>
      <button v-if="screen === 'chat'" class="icon-button menu-button" type="button" aria-label="Завершить чат" @click="endChat">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="12" cy="19" r="1.5" /></svg>
      </button>
    </header>

    <section v-if="screen === 'filters'" class="screen filters-screen">
      <div class="brand">
        <div class="brand-mark" aria-hidden="true">
          <span class="bubble bubble-left"></span>
          <span class="bubble bubble-right"></span>
        </div>
        <p>Найдите собеседника без профиля</p>
      </div>

      <div class="card filter-card">
        <label class="field-label">Кого ищете?</label>
        <div class="segmented" role="radiogroup" aria-label="Пол собеседника">
          <button :class="{ active: gender === 'any' }" type="button" role="radio" :aria-checked="gender === 'any'" @click="gender = 'any'">Неважно</button>
          <button :class="{ active: gender === 'male' }" type="button" role="radio" :aria-checked="gender === 'male'" @click="gender = 'male'">Парень</button>
          <button :class="{ active: gender === 'female' }" type="button" role="radio" :aria-checked="gender === 'female'" @click="gender = 'female'">Девушка</button>
        </div>

        <div class="age-heading">
          <label class="field-label">Возраст собеседника</label>
          <span>{{ ageFrom }}–{{ ageTo }}</span>
        </div>

        <div class="range-row">
          <input v-model.number="ageFrom" type="range" :min="18" :max="ageTo" aria-label="Минимальный возраст">
          <input v-model.number="ageTo" type="range" :min="ageFrom" :max="65" aria-label="Максимальный возраст">
        </div>
      </div>

      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button class="primary-button" type="button" @click="startSearch">
        Начать поиск
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18l6-6-6-6" /></svg>
      </button>
    </section>

    <section v-else-if="screen === 'waiting'" class="screen waiting-screen">
      <div class="search-visual" aria-label="Поиск собеседника">
        <span class="orbit orbit-one"></span>
        <span class="orbit orbit-two"></span>
        <div class="search-avatar">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5" /><path d="M5 20c.5-4 2.8-6 7-6s6.5 2 7 6" /></svg>
        </div>
      </div>
      <h2>Ищем собеседника</h2>
      <p>Подбираем человека по вашим фильтрам</p>
      <button class="secondary-button" type="button" @click="cancelSearch">Отменить</button>
    </section>

    <section v-else class="screen chat-screen">
      <div class="partner-bar">
        <div class="partner-avatar">А</div>
        <div>
          <strong>Аноним</strong>
          <span>{{ room?.partner_age ? `${room.partner_age} лет` : 'Собеседник найден' }}</span>
        </div>
        <span class="online-dot" aria-label="В сети"></span>
      </div>

      <div ref="messagesElement" class="messages">
        <div class="system-message">Собеседник найден. Начните общение!</div>
        <div
          v-for="message in messages"
          :key="message.id"
          class="message"
          :class="{ outgoing: message.sender_id !== room?.partner_id }"
        >
          {{ message.text }}
          <time>{{ new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }}</time>
        </div>
      </div>

      <p v-if="error" class="chat-error" role="alert">{{ error }}</p>
      <form class="composer" @submit.prevent="sendMessage">
        <input v-model="draft" type="text" maxlength="1000" placeholder="Сообщение..." autocomplete="off">
        <button type="submit" aria-label="Отправить" :disabled="!draft.trim() || isSending">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 3L10 14" /><path d="M21 3l-7 18-4-7-7-4 18-7z" /></svg>
        </button>
      </form>
    </section>
  </main>
</template>
