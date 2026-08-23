'use client'

import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

type Snapshot = {
  snapshot_date: string
  stats: Record<string, number | null>
}

const METRICS: { key: string, label: string }[] = [
  { key: 'subscribers', label: 'Subscribers' },
  { key: 'videos', label: 'Videos' },
  { key: 'views', label: 'Views' },
]

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-US').format(value)
}

type TooltipPayloadItem = { value?: number, payload?: { dateLabel?: string } }

function ChartTooltip({ active, payload, label: metricLabel }: { active?: boolean, payload?: TooltipPayloadItem[], label?: string }) {
  if (!active || !payload?.length) return null
  const point = payload[0]
  if (point.value === undefined) return null

  return (
    <div className='bg-paper-raised border border-line rounded-md px-3 py-2 shadow-sm'>
      <div className='font-mono text-[0.625rem] tracking-wider uppercase text-ink-soft'>{point.payload?.dateLabel}</div>
      <div className='flex items-center gap-1.5 mt-0.5'>
        <span className='inline-block w-2.5 h-[2px] bg-chart-line' />
        <span className='font-mono tabular-nums text-sm font-semibold text-ink'>{formatNumber(point.value)}</span>
        <span className='text-xs text-ink-soft'>{metricLabel}</span>
      </div>
    </div>
  )
}

function MetricChart({ metricKey, label, history }: { metricKey: string, label: string, history: Snapshot[] }) {
  if (history.length === 0) {
    return (
      <div className='border border-line rounded-md bg-paper-raised px-4 py-6'>
        <div className='font-mono text-[0.6875rem] tracking-wider uppercase text-ink-soft mb-2'>{label}</div>
        <div className='text-sm text-ink-soft'>No history yet — check back after your next visit.</div>
      </div>
    )
  }

  if (history.length === 1) {
    const value = history[0].stats[metricKey]
    return (
      <div className='border border-line rounded-md bg-paper-raised px-4 py-6'>
        <div className='font-mono text-[0.6875rem] tracking-wider uppercase text-ink-soft mb-2'>{label}</div>
        <div className='font-mono tabular-nums text-2xl font-semibold text-ink'>{value != null ? formatNumber(value) : '—'}</div>
        <div className='text-xs text-ink-soft mt-1'>First snapshot — {formatDate(history[0].snapshot_date)}</div>
      </div>
    )
  }

  const data = history.map((snap) => ({
    date: snap.snapshot_date,
    dateLabel: formatDate(snap.snapshot_date),
    value: snap.stats[metricKey] ?? null,
  }))
  const lastValue = data[data.length - 1].value

  return (
    <div className='border border-line rounded-md bg-paper-raised px-4 py-4'>
      <div className='flex items-baseline justify-between mb-1'>
        <div className='font-mono text-[0.6875rem] tracking-wider uppercase text-ink-soft'>{label}</div>
        {lastValue != null && (
          <div className='font-mono tabular-nums text-sm font-semibold text-ink'>{formatNumber(lastValue)}</div>
        )}
      </div>
      <ResponsiveContainer width='100%' height={140}>
        <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <XAxis
            dataKey='dateLabel'
            tick={{ fontSize: 11, fill: 'var(--color-ink-soft)' }}
            axisLine={{ stroke: 'var(--color-line)' }}
            tickLine={false}
            interval='preserveStartEnd'
          />
          <YAxis
            tick={{ fontSize: 11, fill: 'var(--color-ink-soft)' }}
            axisLine={false}
            tickLine={false}
            tickFormatter={formatNumber}
            width={48}
          />
          <Tooltip content={<ChartTooltip label={label} />} cursor={{ stroke: 'var(--color-line)', strokeWidth: 1 }} />
          <Line
            type='monotone'
            dataKey='value'
            stroke='var(--color-chart-line)'
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4, stroke: 'var(--color-paper-raised)', strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

export default function ConnectionHistoryChart({ history }: { history: Snapshot[] }) {
  return (
    <div className='grid grid-cols-1 sm:grid-cols-3 gap-3'>
      {METRICS.map((metric) => (
        <MetricChart key={metric.key} metricKey={metric.key} label={metric.label} history={history} />
      ))}
    </div>
  )
}
