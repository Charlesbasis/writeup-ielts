# WriteUp IELTS (V1)

A Duolingo-inspired interactive IELTS Writing learning web app (V1) built to help learners overcome low word counts by developing ideas naturally (Why, How, Consequences, Examples) rather than repeating words.

## Tech Stack

- **Runtime & Workspaces**: [Bun](https://bun.sh/)
- **Frontend (`/apps/web`)**: Next.js (App Router), TypeScript, Tailwind CSS, Lucide React
- **Backend (`/apps/api`)**: Hono, TypeScript, Zod, `@google/genai` (Gemini 2.5 Flash) with deterministic fallback

## Project Structure

```text
writeup-ielts/
├── apps/
│   ├── api/          # Hono API (/health, /api/evaluate, /api/lessons/generate)
│   └── web/          # Next.js App Router frontend
├── package.json      # Bun workspace root
└── tsconfig.base.json
```

## Getting Started

1. **Install dependencies**:
   ```bash
   bun install
   ```

2. **Configure environment** (optional—deterministic fallback works without an API key):
   Create `apps/api/.env`:
   ```env
   GEMINI_API_KEY=your_gemini_api_key
   ```

3. **Run development servers**:
   ```bash
   # Terminal 1: Backend API (http://localhost:3001)
   bun run dev:api

   # Terminal 2: Frontend Web (http://localhost:3000)
   bun run dev:web
   ```

4. **Typecheck & Build**:
   ```bash
   bun run typecheck
   bun run build:web
   ```

## Engineering Standards (V1)

- **Strict TypeScript**: `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitAny: true` across all workspaces.
- **Schema Validation**: All API request and AI response payloads are validated at runtime with Zod.
- **Security**: `GEMINI_API_KEY` is kept strictly server-side in `/apps/api` and never exposed to `/apps/web`.
- **Resilience**: Deterministic fallback mode in `/apps/api` when `GEMINI_API_KEY` is missing or rate-limited.
- **Persistence**: Client-side `localStorage` for XP, daily streaks, hearts, and lesson progress.

## Author

Built by [CVHowlader](https://cvhowlader.com).
