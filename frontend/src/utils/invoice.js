export const INVOICE_COLUMNS = [
  'id',
  'invoice_number',
  'owner_id',
  'reservation_id',
  'customer_name',
  'customer_email',
  'customer_phone',
  'vehicle',
  'service',
  'notes',
  'description',
  'total_amount',
  'currency',
  'paid_at',
  'transaction_id',
  'payment_method',
  'transaction_type',
  'created_at',
].join(', ')

const TRANSACTION_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function newTransactionId(date = new Date()) {
  const pad = value => String(value).padStart(2, '0')
  const day = `${pad(date.getFullYear() % 100)}${pad(date.getMonth() + 1)}${pad(date.getDate())}`
  const bytes = new Uint8Array(4)
  crypto.getRandomValues(bytes)
  const code = Array.from(bytes, byte => TRANSACTION_ALPHABET[byte % TRANSACTION_ALPHABET.length]).join('')
  return `CAS-${day}-${code}`
}

export function formatPhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '')
  if (digits.length === 11 && digits.startsWith('1')) {
    return `(${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`
  }
  if (digits.length === 10) {
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`
  }
  return String(raw || '').trim()
}

export function formatMoney(amount, currency = 'USD') {
  const value = Number(amount)
  const formatted = Number.isFinite(value) ? value.toFixed(2) : '0.00'
  return `$${formatted} (${currency || 'USD'})`
}

export function formatInvoiceDate(value) {
  const date = value ? new Date(value) : new Date()
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString('en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZoneName: 'short',
  })
}

export function invoiceDocument(row) {
  if (!row) return null
  return {
    id: row.id,
    invoiceNumber: row.invoice_number,
    createdAt: row.created_at,
    description: row.description || '',
    customerName: row.customer_name || '',
    customerEmail: row.customer_email || '',
    customerPhone: row.customer_phone || '',
    vehicle: row.vehicle || '',
    service: row.service || '',
    notes: row.notes || '',
    total: row.total_amount,
    currency: row.currency || 'USD',
    paidAt: row.paid_at,
    transactionId: row.transaction_id || '',
    paymentMethod: row.payment_method || '',
    transactionType: row.transaction_type || '',
  }
}

export function matchingAccount(customers, reservation) {
  const list = customers ?? []
  if (reservation?.owner_id) {
    const byId = list.find(customer => customer.id === reservation.owner_id)
    return {
      id: reservation.owner_id,
      name: byId?.full_name?.trim() || reservation.name || '',
      email: byId?.email || reservation.email || '',
    }
  }
  const email = (reservation?.email || '').trim().toLowerCase()
  const byEmail = list.find(customer => (customer.email || '').trim().toLowerCase() === email)
  if (!byEmail) return null
  return {
    id: byEmail.id,
    name: byEmail.full_name?.trim() || reservation?.name || '',
    email: byEmail.email,
  }
}

function filled(value) {
  return String(value ?? '').trim()
}

export function invoiceBlocks(invoice, shop) {
  const customerLines = [
    filled(invoice.customerName),
    filled(invoice.customerEmail),
    formatPhone(invoice.customerPhone),
  ].filter(Boolean)

  const vehicleLines = [
    filled(invoice.vehicle),
    filled(invoice.service),
    filled(invoice.notes),
  ].filter(Boolean)

  const paymentRows = [
    ['Date/Time:', formatInvoiceDate(invoice.paidAt || invoice.createdAt)],
    ['Transaction ID:', filled(invoice.transactionId)],
    ['Payment Method:', filled(invoice.paymentMethod)],
    ['Transaction Type:', filled(invoice.transactionType)],
  ].filter(([, value]) => value)

  const shopLines = [
    filled(shop?.name) || 'Cossack Auto Solutions',
    formatPhone(shop?.phone),
    filled(shop?.email),
  ].filter(Boolean)

  return {
    number: invoice.invoiceNumber || '',
    description: filled(invoice.description),
    customerLines,
    vehicleLines,
    total: formatMoney(invoice.total, invoice.currency),
    paymentRows,
    shopLines,
  }
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function htmlBlock(value) {
  return escapeHtml(value).replace(/\n/g, '<br>')
}

export function receiptMailto(invoice, shop) {
  const blocks = invoiceBlocks(invoice, shop)
  const shopName = shop?.name || 'Cossack Auto Solutions'
  const lines = [
    shopName,
    `Receipt ${blocks.number}`,
    '',
    `Description: ${blocks.description}`,
    `Invoice number: ${blocks.number}`,
    '',
    'Customer',
    ...blocks.customerLines,
    '',
    'Vehicle',
    ...blocks.vehicleLines,
    '',
    `Total: ${blocks.total}`,
    '',
    ...blocks.paymentRows.map(([label, value]) => `${label} ${value}`),
    '',
    ...blocks.shopLines,
  ]
  const subject = `Receipt ${blocks.number} from ${shopName}`
  const email = String(invoice.customerEmail || '').trim()
  return `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`
}

export function invoiceEmailHtml(invoice, shop) {
  const blocks = invoiceBlocks(invoice, shop)
  const row = (label, value) => `<tr>
    <td style="padding:8px 12px 8px 0;color:#5c5c5c;vertical-align:top;width:150px;">${escapeHtml(label)}</td>
    <td style="padding:8px 0;vertical-align:top;">${htmlBlock(value)}</td>
  </tr>`
  const lines = values => values.map(value => `<p style="margin:0 0 4px;">${htmlBlock(value)}</p>`).join('')
  const section = title => `<div style="background:#eceae6;padding:6px 10px;font-size:13px;font-weight:700;">${escapeHtml(title)}</div>`

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Transaction Receipt ${escapeHtml(blocks.number)}</title>
</head>
<body style="margin:0;padding:24px;background:#f5f5f5;color:#1a1a1a;font-family:ui-sans-serif,system-ui,sans-serif;">
  <div style="max-width:640px;margin:0 auto;background:#fff;padding:24px;border:1px solid #e4e4e4;">
    <p style="margin:0 0 4px;font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:#8e0f18;">${escapeHtml(shop?.name || 'Cossack Auto Solutions')}</p>
    <h1 style="margin:0 0 20px;font-size:22px;">Transaction Receipt</h1>
    ${section('Order Information')}
    <table style="width:100%;border-collapse:collapse;font-size:14px;">
      ${row('Description:', blocks.description)}
      ${row('Invoice Number', blocks.number)}
    </table>
    <table style="width:100%;border-collapse:collapse;margin-top:16px;">
      <tr>
        <td style="width:50%;vertical-align:top;padding-right:12px;">
          ${section('Customer Information')}
          <div style="padding:10px;font-size:14px;">${lines(blocks.customerLines)}</div>
        </td>
        <td style="width:50%;vertical-align:top;padding-left:12px;">
          ${section('Vehicle Information')}
          <div style="padding:10px;font-size:14px;">${lines(blocks.vehicleLines)}</div>
        </td>
      </tr>
    </table>
    <p style="margin:16px 0;padding-top:12px;border-top:2px solid #1a1a1a;font-size:18px;"><strong>Total: ${escapeHtml(blocks.total)}</strong></p>
    ${section('Payment Information')}
    <table style="width:100%;border-collapse:collapse;font-size:14px;">
      ${blocks.paymentRows.map(([label, value]) => row(label, value)).join('')}
    </table>
    <div style="margin-top:16px;">
      ${section('Shop Contact Information')}
      <div style="padding:10px;font-size:14px;">${lines(blocks.shopLines)}</div>
    </div>
  </div>
</body>
</html>`
}

export function invoiceFileHtml(invoice, shop) {
  const html = invoiceEmailHtml(invoice, shop)
  return html.replace(
    '</body>',
    '<div style="max-width:640px;margin:16px auto 0;"><button type="button" onclick="window.print()">Print</button></div></body>'
  )
}

export function invoiceSchemaMessage(error, fallback) {
  const message = error?.message || ''
  if (/invoices|schema cache|does not exist/i.test(message)) {
    return 'Invoices are not available yet. Apply the latest schema.sql in the Supabase SQL Editor.'
  }
  return message || fallback
}
