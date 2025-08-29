# Personal Agile To‑Do

A lightweight personal agile board between a full sprint board and a simple to‑do list.

- Tech: React + Vite + TypeScript
- Data: local JSON + localStorage
- Views: In Progress, Commitments, Backlog, Batch by Setup, Admin
- Features: multi-setup groups, epics/stories/tasks hierarchy, Today strip, WIP nudge, modal editing, Pico.css styling, swipe gestures.

## Develop

- Install deps
- Run dev server

```powershell
Set-Location -Path .\app
npm install
npm run dev
```

## Build & Preview

```powershell
Set-Location -Path .\app
npm run build
npm run preview
```

## Data

Initial data is loaded from `app/public/data/sample-items.json` then synced to `localStorage`.

## License

MIT
