# MEMORY.md — shared project context (read me first, update me last)

Shared notes for every agent/person working on **NihonGo – Study Lab**. Keep it short and factual; append a line to
"Change log" when you land something, and fix anything here that became wrong.

## What this is

Solo-built React 18 + Vite + Tailwind PWA for JLPT N5/N4 (and NAT) study. Bengali/English UI. Modules: Vocabulary,
Grammar, Kanji, Transform (conjugation). Also Mock Test (JLPT/NAT style papers). No backend: all user data lives in
`localStorage`.

## Hosting & build

- Hosted on **Vercel** (`vercel.json`: SPA rewrite, no-cache for `sw.js`/`version.json`). `npm run build` → `dist/` (git-ignored). Vite `base` is `"/"`.
- `docs/` is **not** build output any more: it is a hand-written redirect for the old GitHub Pages site
  (`index.html`, `404.html`, kill-switch `sw.js`, `version.json`, `redirect.js` holds the Vercel URL).
- Service worker `public/sw.js` (cache `nihongo-cache-v4`): network-first for the shell, fixed-name `assets/index.js|css`, `version.json`.

## Routing (react-router-dom v6, `src/App.jsx`)

`/` Home · `/study/:module/:level/(flashcards|quiz|list)` · `/progress/:module/:level` · `/mock-test` · `/profile`
(personal info) · `/settings`. modules: vocabulary|grammar|kanji|transform; levels: all|n5|n4.
URL helpers: `src/lib/routes.js`. Shared state comes from `AppContext` (`useApp()`); `go(tab, module?, level?)` navigates by tab name.
Navigation: mobile bottom dock (`BottomNav`) and desktop `Sidebar` share `components/navItems.jsx` (Home, Study, Mock Test, Progress, Profile).

## Key conventions

- Kanji lesson categories: `lessonN` keys plus `extra` (N5 only) and `jukugo`; in the combined "All" level they are prefixed `n5-`/`n4-`. New items added after the fact get explicit ids (e.g. `kanji-n5-e1`) so stored progress/favorites stay valid.
- UI is mobile-first; Tailwind theme tokens in `tailwind.config.js` (shu = brand red, ai, take = green, washi/paper/ink, night-\*).
- All UI strings go in `src/lib/i18n.js` as `{ bn, en }` (mock-test strings in `lib/mockI18n.js`).
- Flashcards use `components/FlipCard.jsx` (3D flip; both faces rendered, `cardKey` remounts per item).
- Storage keys: `nihongo-progress-v2`, `-activity-v1`, `-favorites-v1`, `-settings-v1`, `-profile-v1`, `-time-v1`, `-mock-v1` (history), `-mock-session-v1`. Backup export/import list: `DATA_KEYS` in `components/Settings.jsx`.
- Mock Test question pattern (v2.4.0): kanjiReading / orthography are real-exam style — a short sentence with the underlined target word (`q.target`), banks in `data/mock/kanjiBank.js` (`[ ]` marks the target); AI papers use format `nihongo-mock-paper/2` (`/1` still accepted). Listening "pause & replay" Player shows for any question with `q.audio || q.lis`.
- Mock certificate: `lib/mockTest/certificate.js` draws an A4-landscape PNG (2970×2100) on canvas; UI in `components/mock/Certificate.jsx`, shown on results for full exams only (name prefilled from Profile, download + share + social links with the app URL).
- Progress page: Study activity → Time spent → Mock Test progress → course/module selector → status + per-category.
- Bump `package.json` version for every release (semver); `__APP_VERSION__` is shown in Settings.

## Working agreement

- Pull/fetch origin before starting. Work on a branch when another agent may be active; don't push or merge to `main` without being asked.
- Never commit tokens/secrets. Never remove features without asking.

## Change log

- v2.0.0 — routes, mobile dock, animated flashcard flip, Vercel hosting + GH Pages redirect.
- v2.1.0 — desktop sidebar = dock items, trimmed top bars, personal-info Profile page, Settings moved to `/settings`.
- v2.2.0 (branch `feature-progress-page`) — Progress page reorder, removed overview stat cards, Mock Test progress section, redesigned level/module selector.
- v2.3.0 — Home: removed backup reminder; countdown card has a gear button + config panel (toggle exams, custom events, add event), JLPT shown by default (`eventsConfigured` setting); Kanji-of-the-day above hero text.
- v2.4.0 (branch `feature-mock-test`, agent: mock-test) — real-exam kanji reading/orthography questions (sentence + underlined target, curated N5/N4 banks), paper format /2 + updated demo JSON and AI prompt, fixed missing play button in listening pause mode, A4 PNG certificate with section scores/percentages + sharing. Touches only mock-test files, `mockI18n.js`, `package.json`, this file.
- v2.5.0 (agent: romaji) — romaji for all vocabulary: `lib/romaji.js` (kana→Hepburn, auto-generated from `reading` in `data/vocab/n5|n4.js`, field `romaji`), shown on flashcard back above the meaning (front in Reverse Recall), in List table/grid, and searchable (long-vowel/spacing tolerant). Touches Study.jsx, Reference.jsx, vocab data, package files, this file.
- v2.6.0 (agent: kanji-extra) — N5 Kanji gets an "Extra" lesson (key `extra`, after Lesson 11, before Jukugo; 19 kanji from `Extra_Kanji_for_N5_JLPT.xlsx` that JLPT/NAT papers use: 青赤黒 春夏秋冬 作使始止 近元英 町村同体好). Entries use ids `kanji-n5-e1…e19` (never shift existing ids); 白/気/語 from the sheet already exist in Lessons 7/10/11 so were not duplicated. Added matching radicals (禾 青 赤 黒) in `data/kanji-radicals.js`. Touches `data/kanji/n5.js`, `kanji-categories.js`, `kanji-radicals.js`, `package*.json`, this file.
-v2.6.3 (self: buttons) - Redesigns and repositions the card switcher btns. 