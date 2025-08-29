import React, { useEffect, useMemo, useRef, useState } from 'react'
import { GalaxyView } from './GalaxyView'

type Status = 'backlog' | 'committed' | 'in_progress' | 'blocked' | 'done'
type ItemType = 'epic' | 'story' | 'task'

type User = { id: string; name: string; roles: string[] }
type Item = {
  id: string
  title: string
  status: Status
  type: ItemType
  estimatePoints?: number
  setupGroups?: string[]
  ownerId?: string
  dueAt?: string
  createdAt?: string
  updatedAt?: string
  definitionOfDone?: string
}
type Relation = { id: string; fromItemId: string; toItemId: string; type: string }

type Dataset = { users: User[]; items: Item[]; relations: Relation[]; todayIds?: string[]; wipLimit?: number; validSetupGroups?: string[] }

const STORAGE_KEY = 'personal-agile-todo:v1'

function normalizeDataset(raw: Dataset): Dataset {
  // migrate legacy setupGroup -> setupGroups
  const items = raw.items.map((i: any) => {
    const groups: string[] | undefined = Array.isArray(i.setupGroups)
      ? i.setupGroups
      : (typeof i.setupGroup === 'string' && i.setupGroup.trim())
        ? [i.setupGroup.trim()]
        : undefined
    const { setupGroup, ...rest } = i
    return groups ? { ...rest, setupGroups: groups } : rest
  })
  return { ...raw, items }
}

async function fetchInitial(): Promise<Dataset> {
  const local = localStorage.getItem(STORAGE_KEY)
  if (local) return normalizeDataset(JSON.parse(local))
  const res = await fetch('/data/sample-items.json')
  const data = (await res.json()) as Dataset
  const normalized = normalizeDataset(data)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized))
  return normalized
}

function useDataset() {
  const [data, setData] = useState<Dataset | null>(null)
  useEffect(() => {
    fetchInitial().then(setData)
  }, [])

  const update = (patch: Partial<Dataset>) => {
    if (!data) return
    const next = { ...data, ...patch }
    setData(next)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  }

  return { data, setData: update }
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section style={{ margin: '1rem 0' }}>
      <h2 style={{ marginBottom: '0.5rem' }}>{title}</h2>
      <div>{children}</div>
    </section>
  )
}

function ItemCard({ item }: { item: Item }) {
  return (
    <div style={{
      border: '1px solid #ddd', borderRadius: 8, padding: 12, marginBottom: 8,
      display: 'flex', flexDirection: 'column', gap: 6
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <strong>{item.title}</strong>
  <span style={{ fontSize: 12, color: '#666' }}>{(item.setupGroups && item.setupGroups.length > 0) ? item.setupGroups.join(', ') : '—'}</span>
      </div>
      <span style={{ fontSize: 12, color: '#555' }}>Type: {item.type}</span>
      {typeof item.estimatePoints === 'number' && (
        <span style={{ fontSize: 12, color: '#666' }}>{item.estimatePoints} pts</span>
      )}
      {item.definitionOfDone && (
        <div style={{ fontSize: 12, color: '#444', whiteSpace: 'pre-wrap', background: '#fafafa', border: '1px dashed #ddd', padding: 8, borderRadius: 6 }}>
          <strong style={{ fontWeight: 600 }}>DoD:</strong>
          <div>{item.definitionOfDone}</div>
        </div>
      )}
    </div>
  )
}

function SwipeableRow({
  leftActionLabel,
  onLeftAction,
  rightActionLabel,
  onRightAction,
  children
}: {
  leftActionLabel?: string
  onLeftAction?: () => void
  rightActionLabel?: string
  onRightAction?: () => void
  children: React.ReactNode
}) {
  const startX = useRef<number | null>(null)
  const dx = useRef(0)
  const [translate, setTranslate] = useState(0)
  const threshold = 72 // px to trigger
  const max = 120

  const reset = () => setTranslate(0)

  const onStart = (x: number) => {
    startX.current = x
    dx.current = 0
  }
  const onMove = (x: number) => {
    if (startX.current == null) return
    dx.current = x - startX.current
    const clamped = Math.max(-max, Math.min(max, dx.current))
    setTranslate(clamped)
  }
  const onEnd = () => {
    if (startX.current == null) return
    const dist = dx.current
    startX.current = null
    dx.current = 0
    if (dist > threshold && onLeftAction) {
      onLeftAction()
    } else if (dist < -threshold && onRightAction) {
      onRightAction()
    }
    reset()
  }

  return (
    <div
      style={{ position: 'relative', overflow: 'hidden', borderRadius: 8 }}
      onTouchStart={(e) => onStart(e.changedTouches[0].clientX)}
      onTouchMove={(e) => onMove(e.changedTouches[0].clientX)}
      onTouchEnd={onEnd}
      onMouseDown={(e) => onStart(e.clientX)}
      onMouseMove={(e) => { if (startX.current != null) onMove(e.clientX) }}
      onMouseUp={onEnd}
      onMouseLeave={onEnd}
    >
      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'stretch', pointerEvents: 'none' }}>
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', paddingLeft: 12, background: '#ecfdf5', color: '#065f46' }}>
          {leftActionLabel && <span style={{ fontWeight: 600 }}>{leftActionLabel}</span>}
        </div>
        <div style={{ flex: 1, display: 'flex', justifyContent: 'flex-end', alignItems: 'center', paddingRight: 12, background: '#fef2f2', color: '#991b1b' }}>
          {rightActionLabel && <span style={{ fontWeight: 600 }}>{rightActionLabel}</span>}
        </div>
      </div>
      <div style={{ position: 'relative', transform: `translateX(${translate}px)`, transition: startX.current == null ? 'transform 150ms ease-out' : undefined }}>
        {children}
      </div>
    </div>
  )
}

export function App() {
  const { data, setData } = useDataset()
  const STATUS_OPTIONS: Status[] = ['backlog', 'committed', 'in_progress', 'blocked', 'done']

  // Quick Add state (declare before early returns to keep hook order stable)
  const [newTitle, setNewTitle] = useState('')
  const [newSetupGroups, setNewSetupGroups] = useState<string[]>([])
  const [newStatus, setNewStatus] = useState<Status>('backlog')
  const [newType, setNewType] = useState<ItemType>('task')
  const [newPoints, setNewPoints] = useState<number | ''>('')
  const [activeTab, setActiveTab] = useState<'in_progress' | 'committed' | 'backlog' | 'batch' | 'map' | 'admin'>('in_progress')
  const [editingId, setEditingId] = useState<string | null>(null)

  // No next-step computation; DoD is a simple string on items now

  // must be declared before any early return to keep hook order stable
  const setupGroups = useMemo(() => {
    const fromDataset = data?.validSetupGroups
    if (fromDataset && fromDataset.length) return [...fromDataset]
    const s = new Set<string>()
    const items = data?.items ?? []
    items.forEach(i => { (i.setupGroups ?? []).forEach(g => s.add(g)) })
    return Array.from(s).sort()
  }, [data?.items, data?.validSetupGroups])

  // also keep this hook before early return
  const oldestInProgress = useMemo(() => {
    const items = data?.items ?? []
    const inProg = items.filter(i => i.status === 'in_progress')
    if (!inProg.length) return undefined
    const parse = (s?: string) => (s ? Date.parse(s) : 0)
    return [...inProg].sort((a, b) => (parse(a.updatedAt) || parse(a.createdAt)) - (parse(b.updatedAt) || parse(b.createdAt)))[0]
  }, [data?.items])

  // relations maps for parent/children (child_of: from=parent, to=child)
  const { parentOf, childrenOf } = useMemo(() => {
    const p = new Map<string, string>()
    const c = new Map<string, string[]>()
    const rels = data?.relations ?? []
    rels.forEach(r => {
      if (r.type === 'child_of') {
        const parent = r.fromItemId
        const child = r.toItemId
        p.set(child, parent)
        if (!c.has(parent)) c.set(parent, [])
        c.get(parent)!.push(child)
      }
    })
    return { parentOf: p, childrenOf: c }
  }, [data?.relations])

  if (!data) return <div style={{ padding: 16 }}>Loading…</div>

  const inProgress = data.items.filter(i => i.status === 'in_progress')
  const committed = data.items.filter(i => i.status === 'committed')
  const backlog = data.items.filter(i => i.status === 'backlog')

  const getRootsForStatus = (status: Status) => {
    const items = data.items.filter(i => i.status === status)
    return items.filter(i => {
      const pid = parentOf.get(i.id)
      if (!pid) return true
      const p = data.items.find(x => x.id === pid)
      return !p || p.status !== status
    })
  }

  const wipLimit = data.wipLimit ?? 3


  const bySetup = (items: Item[]) => {
    const groups = new Map<string, Item[]>()
    items.forEach(i => {
      const keys = (i.setupGroups && i.setupGroups.length ? i.setupGroups : ['unspecified'])
      keys.forEach(key => {
        if (!groups.has(key)) groups.set(key, [])
        groups.get(key)!.push(i)
      })
    })
    // seed with canonical groups so empty groups still show
    setupGroups.forEach(g => { if (!groups.has(g)) groups.set(g, []) })
    return Array.from(groups.entries()).sort((a, b) => a[0].localeCompare(b[0]))
  }

  // Removed: step-wise DoD completion

  const startItem = (itemId: string) => {
    if (inProgress.length >= wipLimit) {
      const proceed = window.confirm(`You're over your WIP limit (${wipLimit}). Start anyway?`)
      if (!proceed) return
    }
    const updated = data.items.map(i => i.id === itemId ? { ...i, status: 'in_progress' as Status, updatedAt: new Date().toISOString() } : i)
    setData({ items: updated })
  }

  const markDone = (itemId: string) => {
    const updated = data.items.map(i => i.id === itemId ? { ...i, status: 'done' as Status } : i)
    setData({ items: updated })
  }

  const updateItem = (itemId: string, patch: Partial<Item>) => {
    const updated = data.items.map(i => i.id === itemId ? { ...i, ...patch, updatedAt: new Date().toISOString() } : i)
    setData({ items: updated })
  }

  const isDescendant = (candidateId: string, ancestorId: string): boolean => {
    if (candidateId === ancestorId) return true
    const kids = childrenOf.get(ancestorId) ?? []
    for (const k of kids) {
      if (k === candidateId) return true
      if (isDescendant(candidateId, k)) return true
    }
    return false
  }

  const setParent = (itemId: string, newParentId?: string) => {
    const existing = (data.relations ?? []).filter(r => !(r.type === 'child_of' && r.toItemId === itemId))
    if (!newParentId) {
      setData({ relations: existing })
      return
    }
    // prevent cycles
    if (isDescendant(newParentId, itemId)) {
      alert('Cannot set parent: would create a cycle.')
      return
    }
    const rel: Relation = {
      id: `r-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,6)}`,
      fromItemId: newParentId,
      toItemId: itemId,
      type: 'child_of'
    }
    setData({ relations: [...existing, rel] })
  }

  const allowedParentTypes = (t: ItemType): ItemType[] => {
    if (t === 'epic') return []
    if (t === 'story') return ['epic']
    return ['epic', 'story'] // task
  }

  const parentWarning = (item: Item): string | undefined => {
    const pid = parentOf.get(item.id)
    if (!pid) return undefined
    const p = data.items.find(x => x.id === pid)
    if (!p) return undefined
    if (item.type === 'epic') return 'Epics cannot have a parent.'
    if (item.type === 'story' && p.type !== 'epic') return 'Stories must be under an epic.'
    if (item.type === 'task' && !['epic','story'].includes(p.type)) return 'Tasks must be under an epic or story.'
    return undefined
  }

  const todayIds = data.todayIds ?? []
  const pinToday = (itemId: string) => {
    if (todayIds.includes(itemId)) return
    const limit = 3
    if (todayIds.length >= limit) {
      alert(`Today strip is limited to ${limit} items.`)
      return
    }
    setData({ todayIds: [...todayIds, itemId] })
  }
  const unpinToday = (itemId: string) => {
    if (!todayIds.includes(itemId)) return
    setData({ todayIds: todayIds.filter(id => id !== itemId) })
  }

  const addNewItem = () => {
    if (!data || !newTitle.trim()) return
    const now = new Date().toISOString()
    const owner = data.users.find(u => u.id === 'u-me')?.id ?? data.users[0]?.id
    const slug = newTitle.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    const id = `i-${slug}-${Date.now().toString(36)}`
    const item: Item = {
      id,
      title: newTitle.trim(),
      status: newStatus as Status,
  type: newType,
  setupGroups: newSetupGroups.length ? [...newSetupGroups] : undefined,
      estimatePoints: newPoints === '' ? undefined : Math.max(0, Math.floor(Number(newPoints))),
      ownerId: owner,
      createdAt: now,
      updatedAt: now
    }
    setData({ items: [item, ...data.items] })
    setNewTitle('')
  setNewSetupGroups([])
    setNewStatus('backlog')
  setNewPoints('')
  setNewType('task')
  }

  // parent candidate helper
  const parentCandidates = (item: Item) => {
    const allowed = new Set(allowedParentTypes(item.type))
    return data.items
      .filter(p => p.id !== item.id && allowed.has(p.type) && !isDescendant(p.id, item.id))
      .sort((a, b) => {
        const rank = (t: ItemType) => (t === 'epic' ? 0 : t === 'story' ? 1 : 2)
        const r = rank(a.type) - rank(b.type)
        return r !== 0 ? r : a.title.localeCompare(b.title)
      })
  }

  // Inline editors removed in favor of modal

  const renderTree = (i: Item, depth: number, status: Status) => {
    const childIds = childrenOf.get(i.id) ?? []
    const kids = childIds
      .map(id => data.items.find(x => x.id === id))
      .filter((x): x is Item => !!x && x.status === status)
    const right = status === 'in_progress'
      ? { label: 'Done', action: () => markDone(i.id) }
      : status === 'committed'
        ? { label: 'Start', action: () => startItem(i.id) }
        : { label: 'Edit', action: () => setEditingId(i.id) }
    return (
      <div key={i.id} style={{ display: 'flex', flexDirection: 'column', gap: 6, marginLeft: depth * 16 }}>
        <SwipeableRow
          leftActionLabel="Pin"
          onLeftAction={() => pinToday(i.id)}
          rightActionLabel={right.label}
          onRightAction={right.action}
        >
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <ItemCard item={i} />
            <div style={{ display: 'flex', gap: 8 }}>
              {status === 'in_progress' && (
                <button onClick={() => markDone(i.id)}>Mark done</button>
              )}
              {status === 'committed' && (
                <button onClick={() => startItem(i.id)}>Start</button>
              )}
              {status !== 'in_progress' && status !== 'committed' && null}
              <button onClick={() => pinToday(i.id)} disabled={todayIds.includes(i.id)}>Pin to Today</button>
              <button onClick={() => setEditingId(i.id)}>Edit</button>
            </div>
          </div>
        </SwipeableRow>
        {kids.map(k => renderTree(k, depth + 1, status))}
      </div>
    )
  }

  return (
    <div className="container">
      <header className="row" style={{ justifyContent: 'space-between' }}>
        <h1 style={{ fontSize: 22 }}>Personal Agile To‑Do</h1>
        <nav className="row" style={{ gap: 8, fontSize: 14 }}>
          <button onClick={() => { localStorage.removeItem(STORAGE_KEY); location.reload(); }}>Reset data</button>
        </nav>
      </header>

      {/* Top banner: Today strip + Nudge */}
      <div className="sticky" style={{ padding: '8px 0' }}>
        <div className="row" style={{ gap: 12 }}>
          <strong>Today:</strong>
          {todayIds.length === 0 && <span style={{ color: '#888' }}>Pin 1–3 items to focus today.</span>}
          {todayIds.map(id => {
            const it = data.items.find(x => x.id === id)
            if (!it) return null
            return (
      <span key={id} className="card" style={{ padding: '4px 8px', borderRadius: 999 }}>
                {it.title}
                <button style={{ marginLeft: 6 }} onClick={() => unpinToday(id)}>×</button>
              </span>
            )
          })}
        </div>
    {/* Quick Add pinned */}
    <div className="row" style={{ gap: 8, alignItems: 'center', marginTop: 8 }}>
          <strong>Quick Add:</strong>
          <input
            style={{ minWidth: 240 }}
            placeholder="Title"
            value={newTitle}
            onChange={e => setNewTitle(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') addNewItem() }}
          />
          <label style={{ fontSize: 12 }}>Type{' '}
            <select value={newType} onChange={e => setNewType(e.target.value as ItemType)}>
              {(['epic','story','task'] as ItemType[]).map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </label>
          <label style={{ fontSize: 12 }}>Status{' '}
            <select value={newStatus} onChange={e => setNewStatus(e.target.value as Status)}>
              {(['backlog','committed','in_progress','blocked','done'] as Status[]).map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
          <label style={{ fontSize: 12 }}>Setup groups{' '}
            <select
              multiple
              size={Math.min(6, Math.max(2, setupGroups.length))}
              value={newSetupGroups}
              onChange={e => {
                const opts = Array.from(e.currentTarget.selectedOptions).map(o => o.value)
                setNewSetupGroups(opts)
              }}
            >
              {setupGroups.map(g => <option key={g} value={g}>{g}</option>)}
            </select>
          </label>
          <label style={{ fontSize: 12 }}>Points{' '}
            <input
              type="number"
              min={0}
              step={1}
              value={newPoints}
              onChange={e => setNewPoints(e.target.value === '' ? '' : Number(e.target.value))}
              onKeyDown={e => { if (e.key === 'Enter') addNewItem() }}
              style={{ width: 80 }}
            />
          </label>
          <button onClick={addNewItem} disabled={!newTitle.trim()}>Add</button>
        </div>
        {inProgress.length >= wipLimit && (
          <div style={{ marginTop: 6, color: '#b45309', background: '#fffbeb', border: '1px solid #f59e0b', padding: 8, borderRadius: 6 }}>
            Heads up: You have {inProgress.length} items in progress (limit {wipLimit}). Oldest started: {oldestInProgress?.title ?? '—'}.
          </div>
        )}
      </div>

      {/* global datalist for setup groups */}
      <datalist id="setup-groups">
        {setupGroups.map(g => <option key={g} value={g} />)}
      </datalist>

      {/* Tabs */}
  <div className="row" style={{ gap: 8, marginTop: 12, marginBottom: 8 }}>
        {([ 
          ['in_progress', 'In Progress'],
          ['committed', 'Commitments'],
          ['backlog', 'Backlog / Wish List'],
          ['batch', 'Batch by Setup'],
          ['map', 'Map'],
          ['admin', 'Admin']
        ] as const).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setActiveTab(key)}
            style={{
              padding: '6px 10px',
              borderRadius: 6,
              border: '1px solid #ddd',
              background: activeTab === key ? '#eef2ff' : '#fff'
            }}
          >{label}</button>
        ))}
      </div>

  {activeTab === 'in_progress' && (
  <Section title="In Progress">
    {inProgress.length === 0 && <div>No items in progress yet.</div>}
    {getRootsForStatus('in_progress').map(i => renderTree(i, 0, 'in_progress'))}
  </Section>
  )}

  {activeTab === 'map' && (
    <Section title="Map">
      <div style={{ marginBottom: 8, color: '#666' }}>Size = points; color = status; epic/story/task vary in base size.</div>
      <GalaxyView
        items={data.items.map(i => ({ id: i.id, title: i.title, status: i.status, type: i.type, estimatePoints: i.estimatePoints }))}
        relations={data.relations}
        onSelect={(id) => setEditingId(id)}
      />
    </Section>
  )}

  {activeTab === 'committed' && (
  <Section title="Commitments">
    {committed.length === 0 && <div>No commitments right now.</div>}
    {getRootsForStatus('committed').map(i => renderTree(i, 0, 'committed'))}
  </Section>
  )}

      {activeTab === 'backlog' && (
      <Section title="Backlog / Wish List">
        {backlog.length === 0 && <div>No backlog items.</div>}
        {bySetup(backlog).map(([group, items]) => (
          <div key={group} style={{ marginBottom: 8 }}>
            <div style={{ fontWeight: 600, marginBottom: 4 }}>{group}</div>
            {items.map(i => (
              <div key={i.id} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <SwipeableRow
                  leftActionLabel="Pin"
                  onLeftAction={() => pinToday(i.id)}
                  rightActionLabel="Start"
                  onRightAction={() => startItem(i.id)}
                >
                  <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                    <ItemCard item={i} />
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button onClick={() => startItem(i.id)}>Commit & Start</button>
                      <button onClick={() => pinToday(i.id)} disabled={todayIds.includes(i.id)}>Pin to Today</button>
                      <button onClick={() => setEditingId(i.id)}>Edit</button>
                    </div>
                  </div>
                </SwipeableRow>
        {/* Editors moved to modal */}
              </div>
            ))}
          </div>
        ))}
      </Section>
      )}

  {activeTab === 'batch' && (
    <Section title="Batch by Setup">
      {bySetup([...inProgress, ...committed, ...backlog]).map(([group, items]) => (
        <div key={group} style={{ marginBottom: 8 }}>
          <div style={{ fontWeight: 600, marginBottom: 4 }}>{group}</div>
          {items.map(i => {
            const right = i.status === 'in_progress'
              ? { label: 'Done', action: () => markDone(i.id) }
              : i.status === 'committed' || i.status === 'backlog'
                ? { label: 'Start', action: () => startItem(i.id) }
                : { label: 'Edit', action: () => setEditingId(i.id) }
            return (
              <div key={i.id} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <SwipeableRow
                  leftActionLabel="Pin"
                  onLeftAction={() => pinToday(i.id)}
                  rightActionLabel={right.label}
                  onRightAction={right.action}
                >
                  <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                    <ItemCard item={i} />
                    <div style={{ display: 'flex', gap: 8 }}>
                      {(i.status === 'backlog' || i.status === 'committed') && (
                        <button onClick={() => startItem(i.id)}>{i.status === 'backlog' ? 'Commit & Start' : 'Start'}</button>
                      )}
                      {i.status === 'in_progress' && (
                        <button onClick={() => markDone(i.id)}>Mark done</button>
                      )}
                      <button onClick={() => pinToday(i.id)} disabled={todayIds.includes(i.id)}>Pin to Today</button>
                      <button onClick={() => setEditingId(i.id)}>Edit</button>
                    </div>
                  </div>
                </SwipeableRow>
              </div>
            )
          })}
        </div>
      ))}
    </Section>
  )}

  {/* Modal overlay for editing */}
  {editingId && (() => {
    const item = data.items.find(x => x.id === editingId)
    if (!item) return null
    return (
      <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 50 }}>
        <div style={{ position: 'absolute', top: '10%', left: '50%', transform: 'translateX(-50%)', background: '#fff', padding: 16, borderRadius: 8, width: 'min(96vw, 780px)', boxShadow: '0 10px 30px rgba(0,0,0,0.2)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ margin: 0 }}>Edit: {item.title}</h3>
            <button onClick={() => setEditingId(null)}>Close</button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
            <label style={{ fontSize: 12 }}>Title
              <input value={item.title} onChange={e => updateItem(item.id, { title: e.target.value })} />
            </label>
            <label style={{ fontSize: 12 }}>Status
              <select value={item.status} onChange={e => updateItem(item.id, { status: e.target.value as Status })}>
                {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
            <label style={{ fontSize: 12 }}>Type
              <select value={item.type} onChange={e => updateItem(item.id, { type: e.target.value as ItemType })}>
                {(['epic','story','task'] as ItemType[]).map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </label>
            <label style={{ fontSize: 12 }}>Parent
              <select
                value={parentOf.get(item.id) ?? ''}
                onChange={e => {
                  const v = e.target.value
                  setParent(item.id, v ? v : undefined)
                }}>
                <option value="">(none)</option>
                {parentCandidates(item).map(p => (
                  <option key={p.id} value={p.id}>{p.title} [{p.type}]</option>
                ))}
              </select>
            </label>
            {parentWarning(item) && (
              <div style={{ fontSize: 12, color: '#b45309' }}>{parentWarning(item)}</div>
            )}
            <label style={{ fontSize: 12 }}>Setup groups
              <select
                multiple
                size={Math.min(8, Math.max(3, setupGroups.length))}
                value={item.setupGroups ?? []}
                onChange={e => {
                  const opts = Array.from(e.currentTarget.selectedOptions).map(o => o.value)
                  updateItem(item.id, { setupGroups: opts.length ? opts : undefined })
                }}
              >
                {setupGroups.map(g => <option key={g} value={g}>{g}</option>)}
              </select>
            </label>
            <label style={{ fontSize: 12 }}>Points
              <input type="number" min={0} step={1} value={typeof item.estimatePoints === 'number' ? item.estimatePoints : ''}
                onChange={e => {
                  const v = e.target.value
                  updateItem(item.id, { estimatePoints: v === '' ? undefined : Math.max(0, Math.floor(Number(v))) })
                }} />
            </label>
            <label style={{ fontSize: 12, gridColumn: '1 / -1' }}>Definition of Done
              <textarea
                placeholder="What does done look like? Use new lines for bullets."
                value={item.definitionOfDone ?? ''}
                onChange={e => updateItem(item.id, { definitionOfDone: e.target.value })}
                rows={5}
                style={{ width: '100%' }}
              />
            </label>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
            {item.status !== 'done' && <button onClick={() => updateItem(item.id, { status: 'done' })}>Mark done</button>}
            <button onClick={() => setEditingId(null)}>Done</button>
          </div>
        </div>
      </div>
    )
  })()}

  {activeTab === 'admin' && (
    <Section title="Admin Settings">
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 8 }}>
        <strong>Valid Setup Groups</strong>
      </div>
      <AdminSetupGroups
        groups={setupGroups}
        onAdd={(name) => {
          const trimmed = name.trim()
          if (!trimmed) return
          const existing = new Set((data.validSetupGroups && data.validSetupGroups.length ? data.validSetupGroups : setupGroups))
          if (existing.has(trimmed)) return
          const next = [...existing, trimmed]
          setData({ validSetupGroups: next })
        }}
        onDelete={(name) => {
          const next = setupGroups.filter(g => g !== name)
          const updatedItems = data.items.map(it => {
            const groups = (it.setupGroups ?? []).filter(g => g !== name)
            return { ...it, setupGroups: groups.length ? groups : undefined }
          })
          setData({ validSetupGroups: next, items: updatedItems })
        }}
        onRename={(oldName, newName) => {
          const trimmed = newName.trim()
          if (!trimmed || oldName === trimmed) return
          if (setupGroups.includes(trimmed)) return
          const next = setupGroups.map(g => g === oldName ? trimmed : g)
          const updatedItems = data.items.map(it => {
            const groups = (it.setupGroups ?? []).map(g => g === oldName ? trimmed : g)
            return { ...it, setupGroups: groups.length ? groups : undefined }
          })
          setData({ validSetupGroups: next, items: updatedItems })
        }}
      />
    </Section>
  )}
    </div>
  )
}

function AdminSetupGroups({
  groups,
  onAdd,
  onDelete,
  onRename
}: {
  groups: string[]
  onAdd: (name: string) => void
  onDelete: (name: string) => void
  onRename: (oldName: string, newName: string) => void
}) {
  const [newGroup, setNewGroup] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const [editValue, setEditValue] = useState('')
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <input
          placeholder="Add new group"
          value={newGroup}
          onChange={e => setNewGroup(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') { onAdd(newGroup); setNewGroup('') } }}
        />
        <button onClick={() => { onAdd(newGroup); setNewGroup('') }} disabled={!newGroup.trim()}>Add Group</button>
      </div>
      <div>
        {groups.length === 0 && <div style={{ color: '#666' }}>No groups yet.</div>}
        {groups.map(g => (
          <div key={g} style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6 }}>
            {editing === g ? (
              <>
                <input value={editValue} onChange={e => setEditValue(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { onRename(g, editValue); setEditing(null); setEditValue('') } }} />
                <button onClick={() => { onRename(g, editValue); setEditing(null); setEditValue('') }}>Save</button>
                <button onClick={() => { setEditing(null); setEditValue('') }}>Cancel</button>
              </>
            ) : (
              <>
                <span>{g}</span>
                <button onClick={() => { setEditing(g); setEditValue(g) }}>Rename</button>
                <button onClick={() => onDelete(g)}>Delete</button>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
