## Data Model (MVP)

### Entities
- Item
  - id: string (uuid)
  - name: string
  - email?: string
  - type: 'epic' | 'story' | 'task'

- Item
  - id: string (uuid)
  - title: string
  - status: 'backlog' | 'committed' | 'in_progress' | 'blocked' | 'done'
  - type: 'epic' | 'task' | 'check'
  - estimatePoints?: number // 1pt ≈ 4h
  - setupGroup?: string // legacy single value, will be migrated to setupGroups
  - setupGroups?: string[] // e.g., ['woodworking', 'electrical']; can be multiple
  - ownerId?: string // primary responsible user
  - productOwnerId?: string
  - scrumMasterId?: string
  - dueAt?: ISODate
  - createdAt: ISODate
  - updatedAt: ISODate
  - notes?: string

- DefinitionOfDoneItem
  - id: string (uuid)
  - itemId: string (FK Item)
  - text: string // acceptance criterion
  - done: boolean
  - order: number

- Relation
  - id: string (uuid)
  - fromItemId: string (FK Item)
  - toItemId: string (FK Item)
  - type: 'depends_on' | 'same_setup_as' | 'related' | 'child_of'

### Global Enumerations
- validSetupGroups: string[] // canonical list of allowed setup groups (e.g., ['woodworking', 'outdoors', 'organization']). UI should use this list for multi-selects. If absent, derive from items.

### Derived Fields / Indices
- Item.nextStep: first DefinitionOfDoneItem where done=false.
- Item.canStart: true if all depends_on are done.
- Batch candidates: items grouped by setupGroups (items may appear in multiple groups) and status in {'committed','in_progress','backlog'}.

### Permissions (MVP)
- product_owner: can set status/priority, edit DoD.
- scrum_master: can change status and nudge policies (e.g., limit WIP).
- contributor: can complete DoD items, add comments, suggest relations.
- viewer: read‑only.

### API Shapes (for later)
- Hierarchy rules (MVP)
  - epic can have children of type story or task
  - story can have children of type task
  - task cannot have children
  - Enforced softly in UI with warnings; hard enforcement can come later in the backend

- GET /items?status=in_progress
- POST /items { title, type, estimatePoints, setupGroup, status }
- PATCH /items/:id { status, notes, dueAt, ownerId }
- POST /items/:id/dod { text }
- POST /relations { fromItemId, toItemId, type }
