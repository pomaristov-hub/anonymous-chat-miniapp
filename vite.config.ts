import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  base: '/anonymous-chat-miniapp/',
  plugins: [vue()],
})
