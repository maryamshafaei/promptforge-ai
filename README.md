# PromptForge AI — Build 02

## Contents
- `index.html`: responsive frontend; uses a single backend endpoint for all AI tools.
- `server.js`: Node/Express proxy to Gemini; keeps the API key on the server.
- `package.json`: backend dependencies and start command.
- `.env.example`: environment-variable template; contains no real key.

## Run the backend locally
1. Install Node.js 20 or newer.
2. In this folder run `npm install`.
3. Copy `.env.example` to `.env` and add your Gemini API key to `GEMINI_API_KEY`.
4. Run `npm start`.
5. Set the frontend Backend endpoint in Settings to `http://localhost:3000/api/ai`.

Health check: `http://localhost:3000/api/health`

## Deployment notes
Deploy the Node backend to a server host that supports environment variables. Set `GEMINI_API_KEY` and optionally `GEMINI_MODEL` in the host dashboard. Do not upload `.env` or expose the key in `index.html` or GitHub Pages.

When frontend and backend are deployed on different domains, set `ALLOWED_ORIGIN` to the exact frontend origin. For a GitHub Pages site this could be `https://maryamshafaei.github.io`.

GitHub Pages can host the frontend but cannot run `server.js`; the backend must be hosted separately.
