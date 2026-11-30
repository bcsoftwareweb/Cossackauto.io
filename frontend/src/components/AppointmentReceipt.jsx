import React, { useState } from 'react'
import CONTACT from '../config/contact'
import useSiteSettings from '../hooks/useSiteSettings'
import { invoiceBlocks, invoiceFileHtml, receiptMailto } from '../utils/invoice'

function shopFromSettings(siteSettings) {
  return {
    name: siteSettings.site_name || 'Cossack Auto Solutions',
    phone: siteSettings.phone ?? CONTACT.phone,
    email: siteSettings.email ?? CONTACT.email,
  }
}

export default function AppointmentReceipt({ invoice }) {
  const siteSettings = useSiteSettings()
  const [saveError, setSaveError] = useState('')
  if (!invoice) return null

  const shop = shopFromSettings(siteSettings)
  const blocks = invoiceBlocks(invoice, shop)
  const number = blocks.number || 'invoice'
  const emailHref = invoice.customerEmail ? receiptMailto(invoice, shop) : ''

  function printReceipt() {
    document.body.classList.add('printing-receipt')
    const sheet = document.getElementById(`receipt-${number}`)
    sheet?.classList.add('is-printing')
    const cleanup = () => {
      document.body.classList.remove('printing-receipt')
      sheet?.classList.remove('is-printing')
      window.removeEventListener('afterprint', cleanup)
    }
    window.addEventListener('afterprint', cleanup)
    window.print()
  }

  function saveReceipt() {
    setSaveError('')
    try {
      const html = invoiceFileHtml(invoice, shop)
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `${shop.name.replace(/[^\w]+/g, '-')}-receipt-${number}.html`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } catch (error) {
      console.error('Saving the receipt failed:', error)
      setSaveError('The receipt could not be saved. Use Print and choose Save as PDF.')
    }
  }

  return (
    <article className="receipt-sheet" id={`receipt-${number}`}>
      <header className="receipt-header">
        <p className="receipt-shop">{shop.name}</p>
        <h3>Transaction Receipt</h3>
      </header>

      <h4 className="invoice-section-title">Order Information</h4>
      <div className="invoice-row">
        <span>Description:</span>
        <strong>{blocks.description}</strong>
      </div>
      <div className="invoice-row">
        <span>Invoice Number</span>
        <strong>{blocks.number}</strong>
      </div>

      <div className="invoice-split">
        <section>
          <h4 className="invoice-section-title">Customer Information</h4>
          <div className="invoice-block">
            {blocks.customerLines.map((line, index) => <p key={`customer-${index}`}>{line}</p>)}
          </div>
        </section>
        <section>
          <h4 className="invoice-section-title">Vehicle Information</h4>
          <div className="invoice-block">
            {blocks.vehicleLines.map((line, index) => <p key={`vehicle-${index}`}>{line}</p>)}
          </div>
        </section>
      </div>

      <p className="invoice-total">Total: {blocks.total}</p>

      <h4 className="invoice-section-title">Payment Information</h4>
      {blocks.paymentRows.map(([label, value]) => (
        <div className="invoice-row" key={label}>
          <span>{label}</span>
          <strong>{value}</strong>
        </div>
      ))}

      <h4 className="invoice-section-title">Shop Contact Information</h4>
      <div className="invoice-block">
        {blocks.shopLines.map((line, index) => <p key={`shop-${index}`}>{line}</p>)}
      </div>

      <div className="receipt-actions">
        <button type="button" className="btn-primary" onClick={printReceipt}>Print</button>
        <button type="button" className="btn-secondary" onClick={saveReceipt}>Save</button>
        {emailHref && <a className="btn-secondary" href={emailHref}>Email</a>}
      </div>
      {saveError && <p className="account-message account-message--error" role="alert">{saveError}</p>}
    </article>
  )
}
