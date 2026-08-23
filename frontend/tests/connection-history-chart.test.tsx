import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import ConnectionHistoryChart from '@/app/components/ConnectionHistoryChart'

describe('ConnectionHistoryChart', () => {
  it('shows the empty state for each metric when there is no history', () => {
    render(<ConnectionHistoryChart history={[]} />)
    expect(screen.getAllByText(/no history yet/i)).toHaveLength(3)
  })

  it('renders a single labeled stat (not a line chart) for exactly one snapshot', () => {
    const { container } = render(
      <ConnectionHistoryChart history={[{ snapshot_date: '2026-08-20', stats: { subscribers: 100, videos: 5, views: 5000 } }]} />
    )

    expect(screen.getByText('100')).toBeInTheDocument()
    expect(screen.getByText('5')).toBeInTheDocument()
    expect(screen.getByText('5,000')).toBeInTheDocument()
    expect(screen.getAllByText(/first snapshot/i)).toHaveLength(3)
    expect(container.querySelectorAll('svg').length).toBe(0)
  })

  it('renders real chart SVGs for two or more snapshots', () => {
    const { container } = render(
      <ConnectionHistoryChart
        history={[
          { snapshot_date: '2026-08-20', stats: { subscribers: 100, videos: 5, views: 5000 } },
          { snapshot_date: '2026-08-21', stats: { subscribers: 110, videos: 6, views: 5500 } },
        ]}
      />
    )

    expect(container.querySelectorAll('svg').length).toBe(3)
    expect(screen.queryByText(/no history yet/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/first snapshot/i)).not.toBeInTheDocument()
  })
})
