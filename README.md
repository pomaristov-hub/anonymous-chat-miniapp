# Telegram Anonymous Chat MiniApp

Vue 3 + TypeScript frontend for a Telegram anonymous chat with realtime messaging through Centrifugo.

## Run locally

```bash
npm ci
cp .env.example .env
npm run dev
```

## Deployment

The `main` branch is deployed to GitHub Pages by `.github/workflows/deploy.yml`.
After the first successful workflow, the site is available at:

`https://pomaristov-hub.github.io/anonymous-chat-miniapp/`

Configure these repository Actions variables under **Settings → Secrets and variables → Actions → Variables**:

- `VITE_API_BASE_URL`: public HTTPS URL of the FastAPI backend
- `VITE_CENTRIFUGO_URL`: secure WebSocket URL of Centrifugo, typically `wss://.../connection/websocket`

The frontend is a static site; chat/search functionality requires the backend and Centrifugo to be deployed and reachable from the browser. The backend must allow the Pages origin in its CORS configuration.

## API contract

The frontend sends Telegram Mini App `initData` in the `X-Telegram-Init-Data` header.

- `POST /api/search/start` — accepts `{ gender, age_from, age_to }`
- `GET /api/rooms/:roomId` — returns room status
- `POST /api/rooms/:roomId/leave` — cancels search
- `DELETE /api/rooms/:roomId` — ends the chat
- `POST /api/rooms/:roomId/messages` — accepts `{ text }`
- `POST /api/centrifugo/token` — returns `{ token }`

Room status response:

```json
{
  "room_id": "room-id",
  "channel": "chat:room-id",
  "status": "waiting",
  "partner_id": "optional-user-id",
  "partner_age": 24,
  "partner_gender": "female"
}
```
