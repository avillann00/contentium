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

type ForecastPoint = {
  snapshot_date: string
  value: number
  tier: 'naive' | 'model'
  confidence: number | null
}

type MetricForecast = {
  metric: string
  points: ForecastPoint[]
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

type ChartRow = {
  dateLabel: string
  value: number | null
  forecastValue: number | null
  tier?: 'naive' | 'model'
  confidence?: number | null
}

type TooltipPayloadItem = { payload?: ChartRow }

function ChartTooltip({ active, payload, label: metricLabel }: { active?: boolean, payload?: TooltipPayloadItem[], label?: string }) {
  if (!active || !payload?.length) return null
  const row = payload[0]?.payload
  if (!row) return null

  const isForecast = row.forecastValue != null
  const value = isForecast ? row.forecastValue : row.value
  if (value == null) return null

  const tierLabel = row.tier === 'model' ? 'Model forecast' : 'Estimated from this channel’s recent trend'
  const confidenceLabel = row.confidence != null ? ` · ${Math.round(row.confidence * 100)}% confidence` : ''

  return (
    <div className='bg-paper-raised border border-line rounded-md px-3 py-2 shadow-sm max-w-52'>
      <div className='font-mono text-[0.625rem] tracking-wider uppercase text-ink-soft'>{row.dateLabel}</div>
      <div className='flex items-center gap-1.5 mt-0.5'>
        {isForecast ? (
          <span className='inline-block w-2.5 border-t-2 border-dashed border-chart-line' />
        ) : (
          <span className='inline-block w-2.5 h-[2px] bg-chart-line' />
        )}
        <span className='font-mono tabular-nums text-sm font-semibold text-ink'>{formatNumber(value)}</span>
        <span className='text-xs text-ink-soft'>{metricLabel}</span>
      </div>
      {isForecast && (
        <div className='text-[0.625rem] text-ink-soft mt-1 leading-snug'>
          {tierLabel}{confidenceLabel} — not confirmed data.
        </div>
      )}
    </div>
  )
}

function MetricChart({ metricKey, label, history, forecastPoints }: { metricKey: string, label: string, history: Snapshot[], forecastPoints?: ForecastPoint[] }) {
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

  const realRows: ChartRow[] = history.map((snap) => ({
    dateLabel: formatDate(snap.snapshot_date),
    value: snap.stats[metricKey] ?? null,
    forecastValue: null,
  }))

  const hasForecast = !!forecastPoints?.length
  if (hasForecast) {
    // Duplicate the last real value onto the forecast series at the same x
    // position, so the dashed line visually connects to where the solid line
    // ends instead of starting from a gap.
    realRows[realRows.length - 1] = { ...realRows[realRows.length - 1], forecastValue: realRows[realRows.length - 1].value }
  }

  const forecastRows: ChartRow[] = (forecastPoints ?? []).map((point) => ({
    dateLabel: formatDate(point.snapshot_date),
    value: null,
    forecastValue: point.value,
    tier: point.tier,
    confidence: point.confidence,
  }))

  const data = [...realRows, ...forecastRows]
  const lastValue = realRows[realRows.length - 1].value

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
          {hasForecast && (
            <Line
              type='monotone'
              dataKey='forecastValue'
              stroke='var(--color-chart-line)'
              strokeWidth={2}
              strokeOpacity={0.55}
              strokeDasharray='5 4'
              dot={{ r: 3, fill: 'var(--color-paper-raised)', stroke: 'var(--color-chart-line)', strokeWidth: 1.5, strokeOpacity: 0.7 }}
              activeDot={{ r: 4, stroke: 'var(--color-paper-raised)', strokeWidth: 2 }}
              isAnimationActive={false}
            />
          )}
        </LineChart>
      </ResponsiveContainer>
      {hasForecast && (
        <div className='text-[0.625rem] text-ink-soft mt-2'>
          Dashed points are a forecast, not confirmed data.
        </div>
      )}
    </div>
  )
}

export default function ConnectionHistoryChart({ history, forecasts }: { history: Snapshot[], forecasts?: MetricForecast[] | null }) {
  return (
    <div className='grid grid-cols-1 sm:grid-cols-3 gap-3'>
      {METRICS.map((metric) => (
        <MetricChart
          key={metric.key}
          metricKey={metric.key}
          label={metric.label}
          history={history}
          forecastPoints={forecasts?.find((f) => f.metric === metric.key)?.points}
        />
      ))}
    </div>
  )
}
