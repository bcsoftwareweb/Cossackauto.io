export async function sendReservationToFormspree(fields, file) {
  const formId = (import.meta.env.VITE_FORMSPREE_FORM_ID ?? '').trim()
  if (!formId || formId === 'your-formspree-form-id') {
    console.error('Formspree is not configured. Set VITE_FORMSPREE_FORM_ID.')
    return 'unconfigured'
  }

  const endpoint = `https://formspree.io/f/${encodeURIComponent(formId)}`
  let response = file
    ? await postForm(endpoint, fields, file)
    : await postJson(endpoint, fields)

  if (!response.ok && file) {
    response = await postJson(endpoint, fields)
  }

  if (!response.ok) {
    console.error('Formspree rejected the reservation.', response.status)
    return 'failed'
  }

  return 'sent'
}

function postJson(endpoint, fields) {
  return fetch(endpoint, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(fields),
  })
}

function postForm(endpoint, fields, file) {
  const body = new FormData()
  Object.entries(fields).forEach(([key, value]) => body.append(key, value ?? ''))
  body.append('photo', file, file.name)
  return fetch(endpoint, {
    method: 'POST',
    headers: { Accept: 'application/json' },
    body,
  })
}
