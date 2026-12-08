# Behzad's AI Tools — Live Gemini version

This is a single Node.js web service: it serves `index.html` and handles `/api/chat` on the same origin. Do not publish the HTML alone to a static-site host if you want AI replies.

## Deploy on Render

1. Put the entire folder in a GitHub repository (all four project files: `index.html`, `server.js`, `package.json`, `render.yaml`).
2. In Render, create **New → Web Service** and connect that repository. Do not create a Static Site.
3. Render should detect `render.yaml`. If configuring manually, use:
   - Runtime: Node
   - Build command: `npm install`
   - Start command: `npm start`
4. In the service's Environment settings, add `GEMINI_API_KEY` with your Google AI Studio API key. Keep it private; never put it in `index.html`, GitHub, or chat.
5. Deploy. Open `https://YOUR-SERVICE.onrender.com/api/health`. Expected: `{ "ok": true, "provider": "Google Gemini", "configured": true, ... }`.
6. Open the root `https://YOUR-SERVICE.onrender.com` to use the chat. If using Google Sites, embed the **Render service URL**, not the static HTML URL.

## Notes

- The app uses `gemini-3.8-flash` by default. You can change `GEMINI_MODEL` in Render environment settings if Google changes model availability.
- The backend rate-limits chat requests and keeps the API key on the server.
- API usage may incur charges or have quotas. Have a parent/guardian manage the Google account, key, and billing settings.
