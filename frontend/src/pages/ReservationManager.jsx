import React, { useEffect, useState } from 'react'
import AppointmentReceipt from '../components/AppointmentReceipt'
import InvoiceComposer from '../components/InvoiceComposer'
import { supabase } from '../utils/supabase'
import { garageSchemaMessage } from '../utils/garage'
import { INVOICE_COLUMNS, formatMoney, invoiceDocument } from '../utils/invoice'

const EMPTY_UPDATE = { title: '', body: '', is_published: true }

export default function ReservationManager() {
  const [reservations, setReservations] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [message, setMessage] = useState('')
  const [savingId, setSavingId] = useState(null)
  const [drafts, setDrafts] = useState({})
  const [customers, setCustomers] = useState([])
  const [invoices, setInvoices] = useState([])
  const [openInvoiceId, setOpenInvoiceId] = useState(null)

  async function loadInvoices() {
    const { data, error } = await supabase
      .from('invoices')
      .select(INVOICE_COLUMNS)
      .order('created_at', { ascending: false })
    if (error) {
      console.error('Loading invoices failed:', error)
      return
    }
    setInvoices(data ?? [])
  }

  async function loadReservations() {
    setLoading(true)
    setLoadError('')
    try {
      const { data, error } = await supabase
        .from('reservations')
        .select('id, name, email, phone, vehicle, service, notes, owner_id, vehicle_id, created_at')
        .order('created_at', { ascending: false })
      if (error) throw error
      setReservations(data ?? [])
      const customersResult = await supabase.rpc('admin_list_customers')
      if (customersResult.error) console.error('Loading customers failed:', customersResult.error)
      else setCustomers(customersResult.data ?? [])
      await loadInvoices()
    } catch (error) {
      console.error('Loading reservations failed:', error)
      setLoadError(garageSchemaMessage(error, 'Reservations could not be loaded. Apply the latest schema.sql in the Supabase SQL Editor.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadReservations() }, [])

  function updateDraft(reservationId, field, value) {
    setDrafts(current => ({
      ...current,
      [reservationId]: { ...EMPTY_UPDATE, ...current[reservationId], [field]: value },
    }))
  }

  async function postUpdate(event, reservation) {
    event.preventDefault()
    const draft = { ...EMPTY_UPDATE, ...drafts[reservation.id] }
    setSavingId(reservation.id)
    setActionError('')
    setMessage('')
    try {
      const { error } = await supabase.from('vehicle_updates').insert({
        vehicle_id: reservation.vehicle_id,
        title: draft.title.trim(),
        body: draft.body.trim(),
        is_published: Boolean(draft.is_published),
      })
      if (error) throw error
      setDrafts(current => ({ ...current, [reservation.id]: EMPTY_UPDATE }))
      setMessage(`Update posted for ${reservation.vehicle}.`)
    } catch (error) {
      console.error('Posting a reservation update failed:', error)
      setActionError(garageSchemaMessage(error, 'The update could not be posted.'))
    } finally {
      setSavingId(null)
    }
  }

  return (
    <div className="cms-manager">
      <div className="cms-manager-heading">
        <div>
          <h2>Reservations</h2>
          <p>Every booking arrives here, including guests. Create the invoice, then email it from your own mail. If the address matches an account, the receipt is saved there too.</p>
        </div>
        <span className="cms-review-pending-count">
          {loading ? 'Loading...' : `${reservations.length} ${reservations.length === 1 ? 'request' : 'requests'}`}
        </span>
      </div>

      {loadError && <p className="account-message account-message--error" role="alert">{loadError}</p>}
      {actionError && <p className="account-message account-message--error" role="alert">{actionError}</p>}
      {message && <p className="account-message" role="status">{message}</p>}

      {loading ? (
        <p role="status">Loading reservations...</p>
      ) : loadError ? (
        <button type="button" className="btn-secondary" onClick={loadReservations}>Try again</button>
      ) : reservations.length ? (
        <div className="garage-list">
          {reservations.map(reservation => {
            const draft = { ...EMPTY_UPDATE, ...drafts[reservation.id] }
            const hasAccount = Boolean(reservation.owner_id && reservation.vehicle_id)
            const reservationInvoices = invoices.filter(invoice => invoice.reservation_id === reservation.id)
            return (
              <article className="garage-car" key={reservation.id}>
                <header className="garage-car-header">
                  <div>
                    <h3>{reservation.vehicle || 'Vehicle not listed'}</h3>
                    <p>{reservation.service || 'Service not listed'}</p>
                    <p className="garage-car-count">{hasAccount ? 'Account · in their garage' : 'Guest'}</p>
                  </div>
                  <p className="customer-update-date">{new Date(reservation.created_at).toLocaleDateString()}</p>
                </header>
                <div className="reservation-admin-details">
                  <p><strong>{reservation.name}</strong></p>
                  <p><a href={`mailto:${reservation.email}`}>{reservation.email}</a></p>
                  {reservation.phone && <p><a href={`tel:${reservation.phone}`}>{reservation.phone}</a></p>}
                  {reservation.notes && <p>{reservation.notes}</p>}
                </div>
                {reservationInvoices.length > 0 && (
                  <div className="garage-updates">
                    {reservationInvoices.map(invoice => (
                      <div key={invoice.id}>
                        <p className="garage-car-count">
                          Invoice {invoice.invoice_number} · {formatMoney(invoice.total_amount, invoice.currency)}
                        </p>
                        <button
                          type="button"
                          className="btn-secondary receipt-open"
                          onClick={() => setOpenInvoiceId(current => current === invoice.id ? null : invoice.id)}
                        >
                          {openInvoiceId === invoice.id ? 'Hide receipt' : 'Receipt'}
                        </button>
                        {openInvoiceId === invoice.id && <AppointmentReceipt invoice={invoiceDocument(invoice)} />}
                      </div>
                    ))}
                  </div>
                )}
                <InvoiceComposer reservation={reservation} customers={customers} onCreated={loadInvoices} />
                {hasAccount ? (
                  <form className="garage-admin-form" onSubmit={event => postUpdate(event, reservation)}>
                    <h3>Update for this car</h3>
                    <label className="cms-field">
                      <span>Title</span>
                      <input value={draft.title} onChange={event => updateDraft(reservation.id, 'title', event.target.value)} maxLength={140} required />
                    </label>
                    <label className="cms-field">
                      <span>Update</span>
                      <textarea value={draft.body} onChange={event => updateDraft(reservation.id, 'body', event.target.value)} maxLength={4000} rows={4} required />
                    </label>
                    <label className="cms-checkbox-field">
                      <input
                        type="checkbox"
                        checked={draft.is_published}
                        onChange={event => updateDraft(reservation.id, 'is_published', event.target.checked)}
                      />
                      <span>Show in the customer garage</span>
                    </label>
                    <button type="submit" className="btn-primary" disabled={savingId === reservation.id}>
                      {savingId === reservation.id ? 'Posting...' : 'Post update'}
                    </button>
                  </form>
                ) : (
                  <p className="garage-empty-updates">This guest did not use an account, so there is no garage history to update.</p>
                )}
              </article>
            )
          })}
        </div>
      ) : (
        <div className="cms-empty-state">
          <p>No appointment requests yet.</p>
        </div>
      )}
    </div>
  )
}
