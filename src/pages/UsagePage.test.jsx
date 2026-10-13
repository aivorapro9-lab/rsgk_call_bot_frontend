import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchUsage, fetchWhatsAppUsage } from '../api'
import UsagePage from './UsagePage'

vi.mock('../api', () => ({
  fetchUsage: vi.fn(),
  fetchWhatsAppUsage: vi.fn(),
}))

const summary = (overrides = {}) => ({
  generated_at: '2026-10-13T12:00:00Z',
  period: { from: '2026-10-01', to: '2026-10-13', timezone: 'Asia/Kolkata' },
  messages: {
    total: 12,
    inbound: 7,
    outbound: 5,
    statuses: { sent: 5, delivered: 4, read: 2, failed: 1, unknown: 0 },
  },
  contacts: {
    total: 8,
    created_in_period: 3,
    recorded_message_count: 6,
    active_conversations_last_24_hours: 2,
  },
  broadcasts: {
    total: 2,
    statuses: { draft: 0, sending: 0, completed: 2, failed: 0 },
    recipients: 10,
    recipient_statuses: { pending: 0, sent: 2, delivered: 5, read: 3, failed: 0 },
  },
  developer_api: {
    requests: 4,
    statuses: { pending: 0, sent: 4, failed: 0 },
  },
  ...overrides,
})

const emptySummary = () => summary({
  messages: {
    total: 0,
    inbound: 0,
    outbound: 0,
    statuses: {},
  },
  contacts: {
    total: 0,
    created_in_period: 0,
    recorded_message_count: 0,
    active_conversations_last_24_hours: 0,
  },
  broadcasts: {
    total: 0,
    statuses: {},
    recipients: 0,
    recipient_statuses: {},
  },
  developer_api: { requests: 0, statuses: {} },
})

const renderUsage = () => render(<UsagePage auth={{ role: 'admin' }} />)

beforeEach(() => {
  vi.clearAllMocks()
  fetchUsage.mockResolvedValue([])
})

afterEach(cleanup)

describe('WhatsApp usage dashboard', () => {
  it('does not request platform-wide WhatsApp usage for customer accounts', () => {
    render(<UsagePage auth={{ role: 'customer' }} />)

    expect(screen.queryByText('WhatsApp Usage')).toBeNull()
    expect(fetchWhatsAppUsage).not.toHaveBeenCalled()
    expect(screen.getByText('Voice Agent Usage')).toBeTruthy()
  })

  it('shows a loading state while the report is pending', () => {
    fetchWhatsAppUsage.mockReturnValue(new Promise(() => {}))

    renderUsage()

    expect(screen.getByRole('status').textContent).toContain('Loading WhatsApp usage')
  })

  it('displays every returned summary metric and status group', async () => {
    fetchWhatsAppUsage.mockResolvedValue(summary())

    renderUsage()

    const totalMessages = await screen.findByLabelText('Total messages')
    expect(within(totalMessages).getByText('12')).toBeTruthy()
    expect(within(screen.getByLabelText('Inbound messages')).getByText('7')).toBeTruthy()
    expect(within(screen.getByLabelText('Outbound messages')).getByText('5')).toBeTruthy()
    expect(within(screen.getByLabelText('Total contacts')).getByText('8')).toBeTruthy()
    expect(within(screen.getByLabelText('New contacts')).getByText('3')).toBeTruthy()
    expect(within(screen.getByLabelText('Contacts with recorded messages')).getByText('6')).toBeTruthy()
    expect(within(screen.getByLabelText('Active conversations')).getByText('2')).toBeTruthy()
    expect(within(screen.getByLabelText('Broadcasts')).getByText('2')).toBeTruthy()
    expect(within(screen.getByLabelText('Broadcast recipients')).getByText('10')).toBeTruthy()
    expect(within(screen.getByLabelText('Developer API requests')).getByText('4')).toBeTruthy()
    expect(within(screen.getByLabelText('Message statuses')).getByText('Unknown')).toBeTruthy()
    expect(within(screen.getByLabelText('Broadcast statuses')).getByText('Completed')).toBeTruthy()
    expect(within(screen.getByLabelText('Broadcast recipient statuses')).getByText('Delivered')).toBeTruthy()
    expect(within(screen.getByLabelText('Developer API statuses')).getByText('Sent')).toBeTruthy()
    expect(screen.getByText(/operational usage statistics/i)).toBeTruthy()
  })

  it('shows a clear empty state and zero for omitted optional statuses', async () => {
    fetchWhatsAppUsage.mockResolvedValue(emptySummary())

    renderUsage()

    expect(await screen.findByText('No WhatsApp activity was recorded for this period.')).toBeTruthy()
    const messageStatuses = within(screen.getByLabelText('Message statuses'))
    expect(messageStatuses.getByText('Unknown')).toBeTruthy()
    expect(messageStatuses.getAllByText('0')).toHaveLength(5)
  })

  it('reloads the report when the date range changes', async () => {
    fetchWhatsAppUsage.mockResolvedValue(summary())
    renderUsage()
    await screen.findByLabelText('Total messages')
    const toInput = screen.getByLabelText('To')

    fireEvent.change(screen.getByLabelText('From'), { target: { value: toInput.value } })

    await waitFor(() => {
      expect(fetchWhatsAppUsage).toHaveBeenLastCalledWith(toInput.value, toInput.value)
    })
  })

  it('shows validation errors without sending an invalid range', async () => {
    fetchWhatsAppUsage.mockResolvedValue(summary())
    renderUsage()
    await screen.findByLabelText('Total messages')
    const callsBeforeChange = fetchWhatsAppUsage.mock.calls.length

    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-10-14' } })
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-10-13' } })

    expect(await screen.findByText('The end date must be on or after the start date.')).toBeTruthy()
    expect(fetchWhatsAppUsage).toHaveBeenCalledTimes(callsBeforeChange)
  })

  it('explains authentication failure', async () => {
    const error = new Error('Authentication required')
    error.status = 401
    fetchWhatsAppUsage.mockRejectedValue(error)

    renderUsage()

    expect(await screen.findByText(/session expired/i)).toBeTruthy()
  })

  it('shows backend unavailability and retries successfully', async () => {
    const error = new Error('Service unavailable')
    error.status = 503
    fetchWhatsAppUsage
      .mockRejectedValueOnce(error)
      .mockResolvedValueOnce(summary())

    renderUsage()
    expect(await screen.findByText(/temporarily unavailable/i)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))

    expect(await screen.findByLabelText('Total messages')).toBeTruthy()
    expect(fetchWhatsAppUsage).toHaveBeenCalledTimes(2)
  })
})
