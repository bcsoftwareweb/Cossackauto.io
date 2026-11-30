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
          <p>Choose a customer, or start from an appointment request. The invoice is ready to fill in. Email on the receipt opens your own mail.</p>
        </div>
        <span className="cms-review-pending-count">
          {loading ? 'Loading...' : `${invoices.length} ${invoices.length === 1 ? 'invoice' : 'invoices'}`}
        </span>
      </div>

      {loadError && <p className="account-message account-message--error" role="alert">{loadError}</p>}

      {loading ? (
        <p role="status">Loading invoices...</p>
      ) : loadError ? (
        <button type="button" className="btn-secondary" onClick={loadPage}>Try again</button>
      ) : (
        <>
          <InvoiceComposer template customers={customers} reservations={reservations} onCreated={loadInvoices} />
          {invoices.length > 0 && (
            <div className="garage-list">
              {invoices.map(invoice => (
                <article className="garage-car" key={invoice.id}>
                  <header className="garage-car-header">
                    <div>
                      <h3>Invoice {invoice.invoice_number}</h3>
                      <p>{invoice.customer_name} · {invoice.vehicle}</p>
                      <p className="garage-car-count">{formatMoney(invoice.total_amount, invoice.currency)} · {invoice.customer_email}</p>
                    </div>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => setOpenInvoiceId(current => current === invoice.id ? null : invoice.id)}
                    >
                      {openInvoiceId === invoice.id ? 'Hide receipt' : 'Open receipt'}
                    </button>
                  </header>
                  {openInvoiceId === invoice.id && <AppointmentReceipt invoice={invoiceDocument(invoice)} />}
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
