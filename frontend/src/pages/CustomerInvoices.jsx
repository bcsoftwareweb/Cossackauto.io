import React, { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { supabase } from '../utils/supabase'
import AppointmentReceipt from '../components/AppointmentReceipt'
import AdminInvoices from './AdminInvoices'
import { INVOICE_COLUMNS, formatMoney, invoiceDocument, invoiceSchemaMessage } from '../utils/invoice'

export default function CustomerInvoices() {
  const { profile } = useOutletContext()
  if (!profile) return <p role="status">Loading...</p>
  if (profile.role === 'admin') return <AdminInvoices />
  return <CustomerInvoiceList />
}

function CustomerInvoiceList() {
  const [invoices, setInvoices] = useState([])
  const [openId, setOpenId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  async function loadInvoices() {
    setLoading(true)
    setLoadError('')
    try {
      const { data, error } = await supabase
        .from('invoices')
        .select(INVOICE_COLUMNS)
        .order('created_at', { ascending: false })
      if (error) throw error
      setInvoices(data ?? [])
    } catch (error) {
      console.error('Loading invoices failed:', error)
      setLoadError(invoiceSchemaMessage(error, 'Your invoices could not be loaded.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadInvoices()
  }, [])

  return (
    <div className="garage-page">
      <div className="cms-manager-heading">
        <div>
          <h2>Invoices</h2>
          <p>Invoices added to this account are kept here. You can print or save each one.</p>
        </div>
        {!loading && !loadError && (
          <span className="cms-review-pending-count">
            {invoices.length} {invoices.length === 1 ? 'invoice' : 'invoices'}
          </span>
        )}
      </div>

      {loadError && <p className="account-message account-message--error" role="alert">{loadError}</p>}

      {loading ? (
        <p role="status">Loading your invoices...</p>
      ) : loadError ? (
        <button type="button" className="btn-secondary" onClick={loadInvoices}>Try again</button>
      ) : invoices.length ? (
        <div className="garage-list">
          {invoices.map(invoice => {
            const document = invoiceDocument(invoice)
            const open = openId === invoice.id
            return (
              <article className="garage-car" key={invoice.id}>
                <header className="garage-car-header">
                  <div>
                    <h3>Invoice {document.invoiceNumber}</h3>
                    <p>{document.vehicle}</p>
                    <p className="garage-car-count">
                      {formatMoney(document.total, document.currency)}
                      {document.createdAt ? ` · ${new Date(document.createdAt).toLocaleDateString()}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setOpenId(current => current === invoice.id ? null : invoice.id)}
                  >
                    {open ? 'Hide receipt' : 'View receipt'}
                  </button>
                </header>
                {open && <AppointmentReceipt invoice={document} />}
              </article>
            )
          })}
        </div>
      ) : (
        <div className="cms-empty-state">
          <p>No invoice has been added yet.</p>
        </div>
      )}
    </div>
  )
}
