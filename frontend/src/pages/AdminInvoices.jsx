import React, { useEffect, useState } from 'react'
import AppointmentReceipt from '../components/AppointmentReceipt'
import InvoiceComposer from '../components/InvoiceComposer'
import { supabase } from '../utils/supabase'
import { garageSchemaMessage } from '../utils/garage'
import { INVOICE_COLUMNS, formatMoney, invoiceDocument } from '../utils/invoice'

export default function AdminInvoices() {
  const [reservations, setReservations] = useState([])
  const [customers, setCustomers] = useState([])
  const [invoices, setInvoices] = useState([])
  const [openInvoiceId, setOpenInvoiceId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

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

  async function loadPage() {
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
      console.error('Loading invoices failed:', error)
      setLoadError(garageSchemaMessage(error, 'Invoices could not be loaded. Apply the latest schema.sql in the Supabase SQL Editor.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadPage() }, [])

  return (
    <div className="cms-manager">
      <div className="cms-manager-heading">
        <div>
          <h2>Invoices</h2>
          <p>Create an invoice from a booking, then use Email on the receipt. That opens your own mail with the receipt ready to send. If the address matches an account, the receipt is saved there too.</p>
        </div>
        <span className="cms-review-pending-count">
          {loading ? 'Loading...' : `${invoices.length} ${invoices.length === 1 ? 'invoice' : 'invoices'}`}
        </span>
      </div>

      {loadError && <p className="account-message account-message--error" role="alert">{loadError}</p>}

      {loading ? (
        <p role="status">Loading bookings...</p>
      ) : loadError ? (
        <button type="button" className="btn-secondary" onClick={loadPage}>Try again</button>
      ) : reservations.length ? (
        <div className="garage-list">
          {reservations.map(reservation => {
            const reservationInvoices = invoices.filter(invoice => invoice.reservation_id === reservation.id)
            return (
              <article className="garage-car" key={reservation.id}>
                <header className="garage-car-header">
                  <div>
                    <h3>{reservation.name || 'Customer'}</h3>
                    <p>{reservation.vehicle || 'Vehicle not listed'}</p>
                    <p className="garage-car-count">{reservation.email}</p>
                  </div>
                  <p className="customer-update-date">{new Date(reservation.created_at).toLocaleDateString()}</p>
                </header>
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
                      {openInvoiceId === invoice.id ? 'Hide receipt' : 'Open receipt'}
                    </button>
                    {openInvoiceId === invoice.id && <AppointmentReceipt invoice={invoiceDocument(invoice)} />}
                  </div>
                ))}
                <InvoiceComposer reservation={reservation} customers={customers} onCreated={loadInvoices} />
              </article>
            )
          })}
        </div>
      ) : (
        <div className="cms-empty-state">
          <p>No bookings yet. An invoice is created from an appointment request.</p>
        </div>
      )}
    </div>
  )
}
