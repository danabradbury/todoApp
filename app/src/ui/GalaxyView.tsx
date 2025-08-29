import React, { useMemo, useRef, useEffect } from 'react'
import ForceGraph2D from 'react-force-graph-2d'

type Status = 'backlog' | 'committed' | 'in_progress' | 'blocked' | 'done'
type ItemType = 'epic' | 'story' | 'task'

export type GalaxyItem = {
  id: string
  title: string
  status: Status
  type: ItemType
  estimatePoints?: number
}

export type GalaxyRelation = { id: string; fromItemId: string; toItemId: string; type: string }

export function GalaxyView({
  items,
  relations,
  onSelect
}: {
  items: GalaxyItem[]
  relations: GalaxyRelation[]
  onSelect?: (id: string) => void
}) {
  const fgRef = useRef<any>(null)

  const graph = useMemo(() => {
    const nodes = items.map(i => ({ id: i.id, item: i }))
    const links = relations
      .filter(r => r.type === 'child_of')
      .map(r => ({ source: r.fromItemId, target: r.toItemId }))
    return { nodes, links }
  }, [items, relations])

  useEffect(() => {
    const fg = fgRef.current
    if (!fg) return
    // center and zoom to fit on first render
    setTimeout(() => {
      try { fg.zoomToFit(400, 50) } catch {}
    }, 0)
  }, [])

  const colorByStatus = (s: Status) => ({
    backlog: '#64748b', // slate
    committed: '#0ea5e9', // sky
    in_progress: '#22c55e', // green
    blocked: '#ef4444', // red
    done: '#a3a3a3' // neutral
  } as Record<Status, string>)[s]

  const radiusFor = (t: ItemType, pts?: number) => {
    const base = t === 'epic' ? 12 : t === 'story' ? 8 : 5
    const scale = Math.min(16, Math.max(0, pts ?? 0))
    return base + Math.sqrt(scale)
  }

  return (
    <div style={{ height: '70vh', border: '1px solid #eee', borderRadius: 8 }}>
      <ForceGraph2D
        ref={fgRef}
        graphData={graph}
        nodeRelSize={4}
        cooldownTime={800}
        linkColor={() => 'rgba(0,0,0,0.2)'}
        nodeLabel={(n: any) => `${n.item.title}\n${n.item.type} • ${n.item.status}${typeof n.item.estimatePoints==='number' ? ` • ${n.item.estimatePoints} pts` : ''}`}
        nodeCanvasObject={(n: any, ctx: CanvasRenderingContext2D, globalScale: number) => {
          const i = n.item as GalaxyItem
          const r = radiusFor(i.type, i.estimatePoints)
          ctx.beginPath()
          ctx.arc(n.x!, n.y!, r, 0, 2*Math.PI)
          ctx.fillStyle = colorByStatus(i.status)
          ctx.fill()
          // outline
          ctx.lineWidth = 1
          ctx.strokeStyle = 'rgba(0,0,0,0.4)'
          ctx.stroke()
          // label (scale-aware)
          const label = i.title
          const fontSize = Math.max(8, 12 / globalScale)
          ctx.font = `${fontSize}px system-ui, sans-serif`
          ctx.fillStyle = '#111'
          ctx.textAlign = 'center'
          ctx.textBaseline = 'top'
          ctx.fillText(label, n.x!, n.y! + r + 2)
        }}
        onNodeClick={(n: any) => onSelect?.(n.id)}
      />
    </div>
  )
}
