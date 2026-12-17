# LuckyCard

LuckyCard is a personal tarot reflection app. You write a question, choose a one-card or three-card spread, and pick cards from a shuffled 78-card deck where each card can land upright or reversed. Claude then writes an interpretation of those exact cards for your question. You can save readings to a journal, revisit them, add reflections, and delete them.

## Features

| User story | What the app does |
| --- | --- |
| US1: Complete a reading | A question is required. The full 78-card deck is shuffled with secure randomness, and each card gets an upright or reversed orientation. You pick from a fan of 22 face-down cards; reversed cards are revealed upside down. The server asks Claude for an interpretation and checks that it matches the drawn cards. |
| US2: Save a reading | Readings save to the browser's `localStorage`. Saving the same reading twice updates one entry, and success is shown only after the write is verified. |
| US3: Revisit readings | The journal lists readings newest first. Reopening a reading shows the stored cards and interpretation without generating them again. |
| US4: Reflections | You can add and edit a reflection on any saved reading without changing the original reading. |
| US5: Delete | Deleting asks for confirmation and removes the reading and its reflection from storage. |

## Architecture

```
Browser (public/index.html)                     LuckyCard server (server/)                  Claude API
- React UI, card art, shuffle                   - Express app                               
- Journal in localStorage      POST /api/interpret  - Validates the request        messages.create
                               ─────────────────►   - Rebuilds cards from IDs     ─────────────────►
                               ◄─────────────────   - Builds the prompt           ◄─────────────────
                                 interpretation     - Validates Claude's reply       JSON reading
                                                    - Rate limits by IP
```

- **The API key stays on the server.** The browser never sees it and never calls Claude directly.
- **The server trusts only card IDs and orientations from the browser.** Card names and positions come from the server's own deck, so a modified browser can't change which cards Claude interprets.
- **Replies are checked.** If Claude's reply renames, reorders, or re-orients a card, or isn't valid JSON, the server retries once, then returns an error the UI explains.
- **Journal data stays in the browser.** The server stores nothing, so readings don't sync across devices.

## Project structure

```
luckycard/
├── public/
│   └── index.html          Frontend: React 18 + htm, styles, card art, journal
├── server/
│   ├── index.js            Entry point: reads env vars, starts the server
│   ├── app.js              Express routes, rate limiting, error handling
│   ├── interpreter.js      Calls Claude, retries, maps API errors
│   ├── prompt.js           Prompt text and reply validation
│   ├── request.js          Request validation
│   ├── deck.js             The 78-card deck (same order as the frontend)
│   └── errors.js           Error type with codes for the frontend
├── test/                   Tests (node:test), using a fake Claude client
├── .env.example            Settings template
└── package.json
```

## Getting started

You need [Node.js](https://nodejs.org) 20 or later and an Anthropic API key from the [Claude Console](https://console.anthropic.com).

```bash
git clone https://github.com/<your-username>/luckycard.git
cd luckycard
npm install
cp .env.example .env      # then put your key in ANTHROPIC_API_KEY
npm start
```

Open http://localhost:3000. Use `npm run dev` to restart automatically when server files change.

Without an API key, the app still runs and the draw works, but the first screen explains that interpretations aren't set up.

### Settings (`.env`)

| Variable | Default | Purpose |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | none | Required for interpretations |
| `CLAUDE_MODEL` | `claude-sonnet-5-5` | Claude model used for readings |
| `PORT` | `3000` | Port the server listens on |
| `RATE_LIMIT_MAX` | `20` | Interpretation requests allowed per IP address per 15 minutes |
| `TRUST_PROXY` | `0` | Set to `1` behind a hosting proxy so rate limiting sees real client IPs |

## Tests

```bash
npm test
```

The tests use a fake Claude client, so they need no API key and make no network calls. They cover the deck, request validation, prompt contents, reply validation, retries, error mapping, rate limiting, and the API routes.

## API

### `GET /api/health`

Returns `{ "status": "ok", "ai": true }`. `ai` is `false` when no API key is configured.

### `POST /api/interpret`

Request:

```json
{
  "question": "Should I accept the job offer in Seattle?",
  "spread": "three",
  "cards": [
    { "cardId": 0, "reversed": false },
    { "cardId": 18, "reversed": true },
    { "cardId": 45, "reversed": false }
  ]
}
```

Card IDs run from 0 to 77: 0–21 are the Major Arcana, then Wands, Cups, Swords, and Pentacles, Ace through King.

A successful response is `{ "interpretation": { answer, overview, cards, outlook, reflectionQuestions, closing } }`. Errors look like `{ "error": { "code": "rate_limited", "message": "…" } }`.

| Code | Status | Meaning |
| --- | --- | --- |
| `invalid_request` | 400 | Blank or too-long question, wrong card count, duplicate or invalid cards |
| `refused` | 422 | Claude declined to interpret the question |
| `rate_limited` | 429 | Too many requests from this IP, or Claude's rate limit was reached |
| `mismatch`, `invalid_json`, `empty_completion` | 502 | Claude's reply didn't match the cards, even after a retry |
| `upstream_error` | 502 | Claude couldn't be reached |
| `unavailable`, `config_error`, `overloaded` | 503 | No API key, an invalid key, or Claude is busy |

## Deploying

GitHub stores the code, but GitHub Pages can only host static files, so it can't run this server. To put LuckyCard online, connect the GitHub repository to a Node.js host such as Render, Railway, or Fly.io:

- **Build command:** `npm install`
- **Start command:** `npm start`
- **Environment variables:** set `ANTHROPIC_API_KEY` in the host's dashboard, and `TRUST_PROXY=1`

The host provides `PORT` automatically.

## Security notes

- `.env` is listed in `.gitignore`. Never commit your API key. If one is ever pushed, revoke it in the Claude Console and create a new one.
- Every request to `/api/interpret` costs API usage, so keep rate limiting on for public deployments.
- Requests are limited to 16 KB, and questions to 300 characters.

## Limitations

- Readings are stored only in the browser where they were made, and clearing browser data removes them.
- Readings are for reflection and guidance and aren't certain predictions. For medical, legal, or financial decisions, the app points people to a qualified professional.

## License

MIT
