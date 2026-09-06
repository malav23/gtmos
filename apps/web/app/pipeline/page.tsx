'use client'
import * as React from 'react'
import { KanbanSquare, ChevronLeft, ChevronRight } from 'lucide-react'
import { PageHeader, ErrorState } from '@/components/shell/page'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Empty, Skeleton } from '@/components/ui/table'
import { AccountLink } from '@/components/accounts/bits'
import { req } from '@/lib/api'
import { useGet, qk, useAction } from '@/lib/queries'
import { fmt, cn } from '@/lib/utils'
import type { Opportunity } from '@/lib/types'

const STAGES = ['qualified', 'discovery', 'solution', 'proposal', 'negotiation', 'won', 'lost']

export default function PipelinePage() {
  const { data, isLoading, error, refetch } = useGet<Opportunity[]>(qk.opportunities, '/v1/opportunities')
  const move = useAction((v: { id: string; stage: string }) => req(`/v1/opportunities/${v.id}`, { method: 'PATCH', json: { stage: v.stage } }), { invalidate: [qk.opportunities, qk.home, qk.accounts()] })
  const [drag, setDrag] = React.useState<string | null>(null)
  const openPipe = (data ?? []).filter((o) => !['won', 'lost'].includes(o.stage))
  const total = openPipe.reduce((n, o) => n + Number(o.value), 0)
  const weighted = openPipe.reduce((n, o) => n + (Number(o.value) * o.probability) / 100, 0)
  return (
    <>
      <PageHeader title="Pipeline" description="Opportunities created from qualified meetings. Drag cards between stages." actions={<div className="flex gap-4 text-xs"><span><span className="text-fg-subtle">Open</span> <b className="tnum">{fmt.money(total)}</b></span><span><span className="text-fg-subtle">Weighted</span> <b className="tnum">{fmt.money(weighted)}</b></span><span><span className="text-fg-subtle">Won</span> <b className="tnum text-success">{fmt.money((data ?? []).filter((o) => o.stage === 'won').reduce((n, o) => n + Number(o.value), 0))}</b></span></div>} />
      {error ? <ErrorState error={error as Error} retry={refetch} /> : null}
      {isLoading ? <Skeleton className="h-96" /> : !data?.length ? <Empty icon={<KanbanSquare />} title="No opportunities yet" description="Qualify a meeting to create the first opportunity. Pipeline attribution flows back to campaign, signal and angle analytics." /> : (
        <div className="flex gap-3 overflow-x-auto pb-3">
          {STAGES.map((stage) => {
            const items = data.filter((o) => o.stage === stage)
            const sum = items.reduce((n, o) => n + Number(o.value), 0)
            return (
              <div key={stage} onDragOver={(e) => e.preventDefault()} onDrop={() => { if (drag) move.mutate({ id: drag, stage }); setDrag(null) }} className={cn('flex w-[240px] shrink-0 flex-col rounded-lg border border-border bg-surface-2/50', stage === 'won' && 'border-success/40', stage === 'lost' && 'border-danger/30')}>
                <div className="flex items-center justify-between px-3 py-2"><span className="text-xs font-semibold capitalize">{stage}</span><span className="text-[11px] text-fg-subtle tnum">{items.length} · {fmt.money(sum)}</span></div>
                <div className="flex-1 space-y-2 px-2 pb-2">
                  {items.map((o) => (
                    <div key={o.id} draggable onDragStart={() => setDrag(o.id)} className="card cursor-grab p-2.5 active:cursor-grabbing">
                      <div className="text-[13px] font-medium leading-tight">{o.name}</div>
                      {o.account ? <div className="mt-1"><AccountLink account={o.account} showDomain={false} className="text-xs [&_span]:text-xs" /></div> : null}
                      <div className="mt-2 flex items-center justify-between"><span className="text-sm font-semibold tnum">{fmt.money(Number(o.value))}</span><span className="text-[11px] text-fg-subtle tnum">{o.probability}%</span></div>
                      <div className="mt-1.5 flex flex-wrap gap-1">{o.campaign ? <Badge tone="outline">{o.campaign.name}</Badge> : null}{o.sourceSignalType ? <Badge tone="info">{o.sourceSignalType.replace(/_/g, ' ')}</Badge> : null}</div>
                      <div className="mt-2 flex justify-between">
                        <Button size="icon-sm" variant="ghost" disabled={STAGES.indexOf(stage) === 0} onClick={() => move.mutate({ id: o.id, stage: STAGES[STAGES.indexOf(stage) - 1]! })}><ChevronLeft /></Button>
                        <Button size="icon-sm" variant="ghost" disabled={stage === 'lost'} onClick={() => move.mutate({ id: o.id, stage: stage === 'won' ? 'lost' : STAGES[STAGES.indexOf(stage) + 1]! })}><ChevronRight /></Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </>
  )
}
