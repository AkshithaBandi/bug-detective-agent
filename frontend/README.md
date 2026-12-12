# Bug Detective – Frontend

React + Vite dashboard for the **Bug Detective – Autonomous Python Debugging Agent**.
It sends your Python code to the FastAPI backend and renders the real response.

## Run

1. Start your FastAPI backend on `http://127.0.0.1:8000` (e.g. `uvicorn main:app --reload`).
2. In this folder:

```bash
npm install
npm run dev
```

3. Open http://localhost:5173

## How it connects to the backend

- Endpoint: `POST /debug` with body `{"code": "<python code>"}`.
- In development the app calls `/api/debug`; `vite.config.js` proxies that to
  `http://127.0.0.1:8000/debug`, so **no CORS configuration is needed** and the
  Python backend is untouched.
- To call the backend directly instead, copy `.env.example` to `.env`, set
  `VITE_API_URL=http://127.0.0.1:8000`, and make sure FastAPI allows CORS for
  `http://localhost:5173`.

## Response fields used

`success`, `report`, `corrected_code`, `explanation`, `test_results`,
`verification_status`, `original_execution`, `final_execution`.

These may arrive as strings, arrays or objects; `src/lib/normalize.js` adapts
each one defensively (and falls back to "not provided" rather than inventing
data). The **Raw API response** panel at the bottom of the results shows the
exact JSON received, which is handy if you want to tighten the mapping.

## Project layout

```
index.html
vite.config.js
src/
  main.jsx
  App.jsx               page layout, request state (loading / error / success)
  api.js                fetch call + error handling
  styles.css            light theme
  lib/normalize.js      maps backend JSON -> UI view
  lib/highlight.js      Python syntax highlighting
  lib/diff.js           highlights lines changed by the agent
  lib/samples.js        sample buggy programs for the editor
  components/           CodeEditor, CodeBlock, Results, Icons, Buttons
```
