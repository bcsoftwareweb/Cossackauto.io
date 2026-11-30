import React, { useState } from 'react'
import CONTACT from '../config/contact'
import useSiteSettings from '../hooks/useSiteSettings'
import AppointmentReceipt from './AppointmentReceipt'
import { supabase } from '../utils/supabase'
import {
  INVOICE_COLUMNS,
  invoiceDocument,
  invoiceSchemaMessage,
  matchingAccount,
  receiptMailto,
} from '../utils/invoice'

function localDateTimeValue(date = new Date()) {
  const pad = value => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function emptyDraft() {
  return {
    customer_name: '',
    customer_email: '',
    customer_phone: '',
    customer_address: '',
    vehicle: '',
    service: '',
    notes: '',
    description: '',
    total_amount: '',
    paid_at: localDateTimeValue(),
    transaction_id: '',
    payment_method: '',
    transaction_type: 'Invoice',
    auth_code: '',
  }
}

function draftFromReservation(reservation) {
  const vehicle = reservation.vehicle || ''
  const service = reservation.service || ''
  const written = (reservation.notes || '').trim()
  return {
    ...emptyDraft(),
    customer_name: reservation.name || '',
    customer_email: reservation.email || '',
    customer_phone: reservation.phone || '',
    vehicle,
    service,
    description: written || (service ? `${service} for ${vehicle || 'vehicle'}` : (vehicle ? `Service for ${vehicle}` : '')),
  }
}

function latestReservationForCustomer(customer, reservations) {
  if (!customer) return null
  const email = (customer.email || '').trim().toLowerCase()
  return reservations.find(item =>
    item.owner_id === customer.id
    || (email && (item.email || '').trim().toLowerCase() === email)
  ) || null
}

function parseTotal(value) {
  const trimmed = String(value ?? '').trim()
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null
  return Number(trimmed)
}

function shopFromSettings(siteSettings) {
  return {
    name: siteSettings.site_name || 'Cossack Auto Solutions',
    phone: siteSettings.phone ?? CONTACT.phone,
    email: siteSettings.email ?? CONTACT.email,
  }
}

function openCustomerMail(invoice, shop) {
  const link = document.createElement('a')
  link.href = receiptMailto(invoice, shop)
  link.click()
}

export default function InvoiceComposer({ reservation, customers = [], reservations = [], template = false, onCreated }) {
  const siteSettings = useSiteSettings()
  const [open, setOpen] = useState(template)
  const [selectedCustomerId, setSelectedCustomerId] = useState('')
  const [selectedReservationId, setSelectedReservationId] = useState(reservation?.id || '')
  const [draft, setDraft] = useState(() => reservation ? draftFromReservation(reservation) : emptyDraft())
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [preview, setPreview] = useState(null)
  const [mailHref, setMailHref] = useState('')

  function updateField(field, value) {
    setDraft(current => ({ ...current, [field]: value }))
  }

  function accountMatch() {
    if (selectedCustomerId) {
      const customer = customers.find(item => item.id === selectedCustomerId)
      return {
        id: selectedCustomerId,
        name: customer?.full_name?.trim() || draft.customer_name,
        email: customer?.email || draft.customer_email,
      }
    }
    const source = reservation || reservations.find(item => item.id === selectedReservationId)
    const typedEmail = draft.customer_email.trim().toLowerCase()
    const sourceEmail = (source?.email || '').trim().toLowerCase()
    return matchingAccount(customers, {
      name: draft.customer_name,
      email: draft.customer_email,
      owner_id: source && typedEmail && typedEmail === sourceEmail ? source.owner_id : null,
    })
  }

  function chooseCustomer(customerId) {
    setSelectedCustomerId(customerId)
    const customer = customers.find(item => item.id === customerId)
    if (!customer) return
    const booking = latestReservationForCustomer(customer, reservations)
    if (booking) {
      setSelectedReservationId(booking.id)
      setDraft(draftFromReservation(booking))
      return
    }
    setDraft(current => ({
      ...current,
      customer_name: customer.full_name?.trim() || current.customer_name,
      customer_email: customer.email || current.customer_email,
    }))
  }

  function chooseReservation(reservationId) {
    setSelectedReservationId(reservationId)
    const chosen = reservations.find(item => item.id === reservationId)
    if (!chosen) return
    setDraft(draftFromReservation(chosen))
    const byOwner = customers.find(item => item.id === chosen.owner_id)
    const byEmail = customers.find(item => (item.email || '').trim().toLowerCase() === (chosen.email || '').trim().toLowerCase())
    setSelectedCustomerId(byOwner?.id || byEmail?.id || '')
  }

  async function onSubmit(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    setMailHref('')

    const total = parseTotal(draft.total_amount)
    const email = draft.customer_email.trim()
    const name = draft.customer_name.trim()
    const vehicle = draft.vehicle.trim()
    const description = draft.description.trim()
    if (!name || !email || !vehicle || !description) {
      setError('Name, email, vehicle, and description are required.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Enter the customer email from the reservation.')
      return
    }
    if (total == null) {
      setError('Enter a total in dollars, such as 80 or 80.00.')
      return
    }
    const paidAt = draft.paid_at ? new Date(draft.paid_at) : null
    if (draft.paid_at && Number.isNaN(paidAt?.getTime())) {
      setError('Enter a valid payment date.')
      return
    }

    const send = event.nativeEvent.submitter?.value === 'send'
    setSaving(send ? 'send' : 'save')
    try {
      const account = accountMatch()
      const payload = {
        owner_id: account?.id ?? null,
        reservation_id: (template ? selectedReservationId : reservation?.id) || null,
        customer_name: name,
        customer_email: email,
        customer_phone: draft.customer_phone.trim(),
        customer_address: draft.customer_address.trim(),
        vehicle,
        service: draft.service.trim(),
        notes: draft.notes.trim(),
        description,
        total_amount: total,
        currency: 'USD',
        paid_at: paidAt ? paidAt.toISOString() : null,
        transaction_id: draft.transaction_id.trim(),
        payment_method: draft.payment_method.trim(),
        transaction_type: draft.transaction_type.trim(),
        auth_code: draft.auth_code.trim(),
      }
      const inserted = await supabase.from('invoices').insert(payload).select(INVOICE_COLUMNS).single()
      if (inserted.error) throw inserted.error

      const saved = invoiceDocument(inserted.data)
      setPreview(saved)
      if (send) {
        const href = receiptMailto(saved, shopFromSettings(siteSettings))
        setMailHref(href)
        openCustomerMail(saved, shopFromSettings(siteSettings))
      }
      const who = account?.name || name
      setNotice(send
        ? (account
          ? `Invoice ${saved.invoiceNumber} is on ${who}'s account. Your mail is open to ${email}.`
          : `Invoice ${saved.invoiceNumber} is saved. Your mail is open to ${email}.`)
        : (account
          ? `Invoice ${saved.invoiceNumber} is saved on ${who}'s account.`
          : `Invoice ${saved.invoiceNumber} is saved.`))
      onCreated?.()
    } catch (submitError) {
      console.error('Creating the invoice failed:', submitError)
      setError(invoiceSchemaMessage(submitError, 'The invoice could not be created.'))
    } finally {
      setSaving(false)
    }
  }

  const account = accountMatch()
  const fieldId = suffix => `invoice-${suffix}-${reservation?.id || 'new'}`
  const form = (
        <form onSubmit={onSubmit}>
          <h3>{template ? 'Invoice' : 'Invoice for this appointment'}</h3>
          <p className="garage-car-count">
            {account
              ? `Send puts this receipt on ${account.name || 'the customer'}'s account and opens your mail to ${account.email || 'their email'}.`
              : 'Send saves this receipt and opens your mail to the email on the form.'}
          </p>
          {template && (
            <div className="invoice-form-grid">
              <label className="cms-field" htmlFor={fieldId('customer')}>
                <span>Customer</span>
                <select id={fieldId('customer')} value={selectedCustomerId} onChange={event => chooseCustomer(event.target.value)}>
                  <option value="">No account — type the name and email</option>
                  {customers.map(customer => (
                    <option key={customer.id} value={customer.id}>
                      {(customer.full_name || '').trim() || customer.email} — {customer.email}
                    </option>
                  ))}
                </select>
              </label>
              <label className="cms-field" htmlFor={fieldId('booking')}>
                <span>Appointment request</span>
                <select id={fieldId('booking')} value={selectedReservationId} onChange={event => chooseReservation(event.target.value)}>
                  <option value="">None</option>
                  {reservations.map(item => (
                    <option key={item.id} value={item.id}>
                      {item.name || 'Customer'} · {item.vehicle || 'Vehicle'} · {new Date(item.created_at).toLocaleDateString()}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
          <div className="invoice-form-grid">
            <label className="cms-field is-wide" htmlFor={fieldId('description')}>
              <span>Description</span>
              <input id={fieldId('description')} value={draft.description} onChange={event => updateField('description', event.target.value)} maxLength={500} required />
            </label>
            <label className="cms-field" htmlFor={fieldId('name')}>
              <span>Customer name</span>
              <input id={fieldId('name')} value={draft.customer_name} onChange={event => updateField('customer_name', event.target.value)} maxLength={160} required />
            </label>
            <label className="cms-field" htmlFor={fieldId('email')}>
              <span>Email</span>
              <input id={fieldId('email')} type="email" value={draft.customer_email} onChange={event => updateField('customer_email', event.target.value)} maxLength={320} required />
            </label>
            <label className="cms-field" htmlFor={fieldId('phone')}>
              <span>Phone</span>
              <input id={fieldId('phone')} value={draft.customer_phone} onChange={event => updateField('customer_phone', event.target.value)} maxLength={40} />
            </label>
            <label className="cms-field" htmlFor={fieldId('total')}>
              <span>Total (USD)</span>
              <input id={fieldId('total')} inputMode="decimal" value={draft.total_amount} onChange={event => updateField('total_amount', event.target.value)} placeholder="80.00" required />
            </label>
            <label className="cms-field is-wide" htmlFor={fieldId('address')}>
              <span>Address</span>
              <textarea id={fieldId('address')} value={draft.customer_address} onChange={event => updateField('customer_address', event.target.value)} maxLength={500} rows={3} />
            </label>
            <label className="cms-field" htmlFor={fieldId('vehicle')}>
              <span>Vehicle</span>
              <input id={fieldId('vehicle')} value={draft.vehicle} onChange={event => updateField('vehicle', event.target.value)} maxLength={160} required />
            </label>
            <label className="cms-field" htmlFor={fieldId('service')}>
              <span>Service</span>
              <input id={fieldId('service')} value={draft.service} onChange={event => updateField('service', event.target.value)} maxLength={200} />
            </label>
            <label className="cms-field is-wide" htmlFor={fieldId('notes')}>
              <span>Vehicle details</span>
              <textarea id={fieldId('notes')} value={draft.notes} onChange={event => updateField('notes', event.target.value)} maxLength={2000} rows={3} />
            </label>
            <label className="cms-field" htmlFor={fieldId('paid')}>
              <span>Payment date</span>
              <input id={fieldId('paid')} type="datetime-local" value={draft.paid_at} onChange={event => updateField('paid_at', event.target.value)} />
            </label>
            <label className="cms-field" htmlFor={fieldId('method')}>
              <span>Payment method</span>
              <input id={fieldId('method')} value={draft.payment_method} onChange={event => updateField('payment_method', event.target.value)} maxLength={80} />
            </label>
            <label className="cms-field" htmlFor={fieldId('txn')}>
              <span>Transaction ID</span>
              <input id={fieldId('txn')} value={draft.transaction_id} onChange={event => updateField('transaction_id', event.target.value)} maxLength={80} />
            </label>
            <label className="cms-field" htmlFor={fieldId('type')}>
              <span>Transaction type</span>
              <input id={fieldId('type')} value={draft.transaction_type} onChange={event => updateField('transaction_type', event.target.value)} maxLength={80} />
            </label>
            <label className="cms-field" htmlFor={fieldId('auth')}>
              <span>Auth code</span>
              <input id={fieldId('auth')} value={draft.auth_code} onChange={event => updateField('auth_code', event.target.value)} maxLength={40} />
            </label>
          </div>
          {error && <p className="account-message account-message--error" role="alert">{error}</p>}
          {notice && (
            <p className="account-message" role="status">
              {notice}
              {mailHref && <> <a href={mailHref}>Open the email</a></>}
            </p>
          )}
          <div className="cms-form-actions">
            <button type="submit" className="btn-primary" value="send" disabled={Boolean(saving)}>
              {saving === 'send' ? 'Sending...' : 'Send'}
            </button>
            <button type="submit" className="btn-secondary" value="save" disabled={Boolean(saving)}>
              {saving === 'save' ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
  )

  return (
    <div className="garage-admin-form">
      {template ? form : (
        <>
          <button type="button" className="btn-secondary" onClick={() => setOpen(current => !current)}>
            {open ? 'Hide invoice' : 'Create invoice'}
          </button>
          {open && form}
        </>
      )}
      {preview && <AppointmentReceipt invoice={preview} />}
    </div>
  )
}
