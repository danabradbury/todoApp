## Personal Agile To‑Do — Vision & MVP Spec

### Problem statement
You juggle many personal tasks, forget small but critical steps, and lose momentum when started work lingers unfinished. Traditional Scrum boards feel heavy for solo/home life, and basic to‑do apps become long, noisy lists.

### Goals (what “good” looks like)
- Keep commitments visible and prioritized so nothing slips.
- Nudge unfinished work to closure; make the “next smallest step” obvious.
- Batch related tasks that share setup/tools to gain economies of scale.
- Sequence work across horizons: In Progress, Committed, Backlog/Wish List.
- Support multiple people with simple roles (Product Owner, Scrum Master, Contributor) without ceremony.

### Core concepts
- Item: A unit of work. Can be an Epic (big), Task/Story (small), or Checklist item.
- Definition of Done (DoD): Bullet list of acceptance criteria per item.
- Estimate: “Points” ≈ half‑day units (4h). Optional for quick capture.
- Status lanes: backlog | committed | in_progress | blocked | done.
- Relations:
  - depends_on: sequencing/precedence.
  - same_setup_as: batch work that shares the same setup/tools.
  - related: soft link for context.
- Setup Group: A tag describing shared setup (e.g., woodworking-shop, outdoors, admin).
- People & Roles: owner, product_owner, scrum_master, contributor; minimal permissions.

### MVP features
- Capture items with title, status, DoD, estimate, tags, setupGroup.
- Three main views:
  1) In Progress (default focus) — shows started items and their next step.
  2) Commitments — work you promised to others; prevents new starts if many are open.
  3) Backlog/Wish List — ideas not yet committed.
- Hierarchy: Epic → child tasks (optional). DoD always available on any item.
- Relations: add depends_on, same_setup_as, related. Batch view groups by setupGroup.
- Quick add: 5‑second capture; can refine later.
- Lightweight cadence:
  - Today strip: 1–3 items max; pull from In Progress/Commitments.
  - Gentle nudge to close oldest started item before starting new.
- Multi‑user editing:
  - Share with spouse/partner as PO/SM. Others as Contributors.
  - Simple permissions: who can edit priority/status and who can comment.
- Import from CSV (use the structure in this repo) to bootstrap.

### Stretch (post‑MVP)
- Sequencer timeline (Gantt‑lite) and dependency graph.
- Auto‑suggest batching by setupGroup/related tools.
- Reminders/digests (email/push) with “next smallest step”.
- Offline‑first PWA with local cache and background sync.

### Non‑goals (for now)
- Full Scrum (sprints/velocity/burndown). Keep it light.
- Complex role‑based access control beyond simple roles.

### Success signals
- Fewer “started” items lingering > 2 weeks.
- Higher completion rate of small steps week‑over‑week.
- Fewer context/setup switches per weekend day (measured via batches).

### Initial Views (MVP wireframe notes)
- In Progress: cards with title, next step (from DoD), and a 1‑tap “complete step”.
- Commitments: cards sorted by due/age; limit on new starts when >N open.
- Backlog/Wish List: fast add, tags, convert to Commitment.
- Batch by Setup: grouped sections (woodworking, outdoors, admin) with suggestions to pull next 1–3 tasks.
