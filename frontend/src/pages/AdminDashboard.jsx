import React, { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import CmsImageField from '../components/CmsImageField'
import WebsiteEditor from './WebsiteEditor'
import AdminInvoices from './AdminInvoices'
import GarageManager from './GarageManager'
import ReservationManager from './ReservationManager'
import SiteDesignManager from './SiteDesignManager'
import SitePagesManager from './SitePagesManager'
import { supabase } from '../utils/supabase'


const EMPTY_UPDATE = {
  title: '',
  body: '',
  image_path: '',
  is_published: false,
}


function CustomerUpdateManager({ user }) {
  const [updates, setUpdates] = useState([])
  const [form, setForm] = useState({ ...EMPTY_UPDATE })
  const [editingId, setEditingId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [formError, setFormError] = useState('')
  const [message, setMessage] = useState('')

  async function loadUpdates() {
    setLoading(true)
    setLoadError('')
    try {
      const { data, error } = await supabase
        .from('customer_updates')
        .select('id, title, body, image_path, is_published, created_at, updated_at')
        .order('created_at', { ascending: false })

      if (error) throw error
      setUpdates(data ?? [])
    } catch (error) {
      console.error('Loading customer updates failed:', error)
      setLoadError(error.message || 'Customer updates could not be loaded.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadUpdates() }, [])

  function startNewUpdate() {
    setEditingId(null)
    setForm({ ...EMPTY_UPDATE })
    setFormError('')
    setMessage('')
  }

  function startEditing(update) {
    setEditingId(update.id)
    setForm({ ...EMPTY_UPDATE, ...update, image_path: update.image_path ?? '' })
    setFormError('')
    setMessage('')
  }

  function updateForm(field, value) {
    setForm(current => ({ ...current, [field]: value }))
  }

  async function saveUpdate(event) {
    event.preventDefault()
    setSaving(true)
    setFormError('')
    setMessage('')

    const payload = {
      title: form.title.trim(),
      body: form.body.trim(),
      image_path: form.image_path || null,
      is_published: Boolean(form.is_published),
    }

    try {
      let result
      if (editingId) {
        result = await supabase.from('customer_updates').update(payload).eq('id', editingId).select().single()
      } else {
        result = await supabase.from('customer_updates').insert(payload).select().single()
      }
      if (result.error) throw result.error

      setEditingId(result.data.id)
      setForm({ ...EMPTY_UPDATE, ...result.data, image_path: result.data.image_path ?? '' })
      setMessage('Update saved.')
      await loadUpdates()
    } catch (error) {
      console.error('Saving customer update failed:', error)
      setFormError(error.message || 'The update could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  async function deleteUpdate(update) {
    if (!window.confirm(`Delete "${update.title}"?`)) return

    setFormError('')
    setMessage('')
    try {
      const { error } = await supabase.from('customer_updates').delete().eq('id', update.id)
      if (error) throw error
      if (editingId === update.id) startNewUpdate()
      setMessage('Update deleted.')
      await loadUpdates()
    } catch (error) {
      console.error('Deleting customer update failed:', error)
      setFormError(error.message || 'The update could not be deleted.')
    }
  }

  return (
    <div className="cms-manager">
      <div className="cms-manager-heading">
        <div>
          <h2>Customer updates</h2>
          <p>Published updates are visible only to signed-in customers.</p>
        </div>
        <button type="button" className="btn-primary" onClick={startNewUpdate}>Write an update</button>
      </div>

      {loadError && <p className="account-message account-message--error" role="alert">{loadError}</p>}
      {formError && <p className="account-message account-message--error" role="alert">{formError}</p>}
      {message && <p className="account-message" role="status">{message}</p>}

      <div className="cms-manager-layout">
        <div className="cms-item-list" aria-label="Existing customer updates">
          {loading ? (
            <p role="status">Loading updates...</p>
          ) : updates.length ? updates.map(update => (
            <article className={`cms-item ${editingId === update.id ? 'is-selected' : ''}`} key={update.id}>
              <button type="button" className="cms-item-select" onClick={() => startEditing(update)}>
                <span className="cms-item-title">{update.title}</span>
                <span className="cms-item-meta">{update.is_published ? 'Published' : 'Draft'}</span>
              </button>
              <button type="button" className="cms-item-delete" onClick={() => deleteUpdate(update)}>Delete</button>
            </article>
          )) : (
            <p>No customer updates yet.</p>
          )}
        </div>

        <form className="cms-editor-card" onSubmit={saveUpdate}>
          <h3>{editingId ? 'Edit update' : 'Write an update'}</h3>
          <label className="cms-field">
            <span>Title</span>
            <input value={form.title} onChange={event => updateForm('title', event.target.value)} maxLength={180} required />
          </label>
          <label className="cms-field">
            <span>Message</span>
            <textarea value={form.body} onChange={event => updateForm('body', event.target.value)} rows={8} maxLength={10000} required />
          </label>
          <CmsImageField
            userId={user.id}
            value={form.image_path}
            onChange={imagePath => updateForm('image_path', imagePath)}
            label="Optional image"
          />
          <label className="cms-checkbox-field">
            <input type="checkbox" checked={form.is_published} onChange={event => updateForm('is_published', event.target.checked)} />
            <span>Publish for signed-in customers</span>
          </label>
          <div className="cms-form-actions">
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save update'}
            </button>
            {editingId && <button type="button" className="btn-secondary" onClick={startNewUpdate}>Cancel edit</button>}
          </div>
        </form>
      </div>
    </div>
  )
}

function ReviewManager() {
  const [reviews, setReviews] = useState([])
  const [visibleReviewCount, setVisibleReviewCount] = useState(3)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [message, setMessage] = useState('')
  const [moderatingId, setModeratingId] = useState(null)

  async function loadReviews() {
    setLoading(true)
    setLoadError('')
    try {
      const { data, error } = await supabase
        .from('reviews')
        .select('id, name, business, rating, review, is_published, created_at')
        .order('is_published', { ascending: true })
        .order('created_at', { ascending: false })

      if (error) throw error
      setReviews(data ?? [])
    } catch (error) {
      console.error('Loading reviews for moderation failed:', error)
      setLoadError(error.message || 'Reviews could not be loaded.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadReviews() }, [])

  async function setReviewPublished(review, isPublished) {
    setModeratingId(review.id)
    setActionError('')
    setMessage('')

    try {
      const { error } = await supabase
        .from('reviews')
        .update({ is_published: isPublished })
        .eq('id', review.id)

      if (error) throw error
      setReviews(current => current.map(item =>
        item.id === review.id ? { ...item, is_published: isPublished } : item
      ))
      setMessage(isPublished ? 'Review approved and published.' : 'Review removed from the website.')
    } catch (error) {
      console.error('Updating review approval failed:', error)
      setActionError(error.message || 'The review approval status could not be changed.')
    } finally {
      setModeratingId(null)
    }
  }

  const pendingCount = reviews.filter(review => !review.is_published).length

  return (
    <div className="cms-review-manager">
      <div className="cms-manager-heading">
        <div>
          <h2>Review approvals</h2>
          <p>Approve customer reviews before they appear on the website.</p>
        </div>
        <span className="cms-review-pending-count">
          {loading
            ? 'Loading review count...'
            : loadError
              ? 'Review count unavailable'
              : `${pendingCount} ${pendingCount === 1 ? 'review' : 'reviews'} awaiting approval`}
        </span>
      </div>

      {loadError && <p className="account-message account-message--error" role="alert">{loadError}</p>}
      {actionError && <p className="account-message account-message--error" role="alert">{actionError}</p>}
      {message && <p className="account-message" role="status">{message}</p>}

      {loading ? (
        <p role="status">Loading reviews...</p>
      ) : loadError ? (
        <button type="button" className="btn-secondary" onClick={loadReviews}>Try again</button>
      ) : reviews.length ? (
        <>
          <div className="cms-review-list">
            {reviews.slice(0, visibleReviewCount).map(review => (
              <article className="cms-review-card" key={review.id}>
                <div className="cms-review-card-header">
                  <div>
                    <p className="cms-review-rating" aria-label={`${review.rating} out of 5 stars`}>
                      {'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}
                    </p>
                    <p className="cms-item-meta">
                      {review.name}{review.business ? ` · ${review.business}` : ''}
                    </p>
                  </div>
                  <span className={`cms-review-status ${review.is_published ? 'is-published' : 'is-pending'}`}>
                    {review.is_published ? 'Published' : 'Needs approval'}
                  </span>
                </div>
                <blockquote>{review.review}</blockquote>
                <div className="cms-review-card-footer">
                  <time dateTime={review.created_at}>{new Date(review.created_at).toLocaleDateString()}</time>
                  <button
                    type="button"
                    className={review.is_published ? 'btn-secondary' : 'btn-primary'}
                    onClick={() => setReviewPublished(review, !review.is_published)}
                    disabled={moderatingId !== null}
                  >
                    {moderatingId === review.id
                      ? 'Saving...'
                      : review.is_published ? 'Remove from site' : 'Approve review'}
                  </button>
                </div>
              </article>
            ))}
          </div>
          {reviews.length > visibleReviewCount && (
            <button
              type="button"
              className="btn-secondary cms-review-view-more"
              onClick={() => setVisibleReviewCount(count => count + 3)}
            >
              View More
            </button>
          )}
        </>
      ) : (
        <div className="cms-empty-state">
          <p>No reviews have been submitted yet.</p>
        </div>
      )}
    </div>
  )
}

function CustomerManager() {
  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  async function loadCustomers() {
    setLoading(true)
    setLoadError('')
    try {
      const { data, error } = await supabase.rpc('admin_list_customers')
      if (error) throw error
      setCustomers(data ?? [])
    } catch (error) {
      console.error('Loading registered customers failed:', error)
      setLoadError(error.message || 'The customer list could not be loaded.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadCustomers() }, [])

  return (
    <div className="cms-customer-manager">
      <div className="cms-manager-heading">
        <div>
          <h2>Registered customers</h2>
          <p>People who have created an account on your website.</p>
        </div>
        <span className="cms-review-pending-count">
          {loading
            ? 'Loading customer list...'
            : loadError
              ? 'Customer count unavailable'
              : `${customers.length} ${customers.length === 1 ? 'customer' : 'customers'}`}
        </span>
      </div>

      {loadError && <p className="account-message account-message--error" role="alert">{loadError}</p>}

      {loading ? (
        <p role="status">Loading customers...</p>
      ) : loadError ? (
        <button type="button" className="btn-secondary" onClick={loadCustomers}>Try again</button>
      ) : customers.length ? (
        <div className="cms-customer-list">
          {customers.map(customer => (
            <article className="cms-customer-card" key={customer.id}>
              <div>
                <p className="cms-customer-name">{customer.full_name || 'Name not provided'}</p>
                {customer.email ? (
                  <a className="cms-customer-email" href={`mailto:${customer.email}`}>{customer.email}</a>
                ) : (
                  <p className="cms-customer-email">Email unavailable</p>
                )}
              </div>
              <p className="cms-customer-joined">
                Joined {new Date(customer.created_at).toLocaleDateString()}
              </p>
            </article>
          ))}
        </div>
      ) : (
        <div className="cms-empty-state">
          <p>No customer accounts have been created yet.</p>
        </div>
      )}
    </div>
  )
}

const WORK_TABS = [
  ['updates', 'Customer Updates'],
  ['reviews', 'Review Approvals'],
  ['reservations', 'Reservations'],
  ['invoices', 'Invoices'],
  ['customers', 'Customers'],
  ['garages', 'Garages'],
]

const CONTENT_TABS = [
  ['content', 'Website'],
  ['design', 'Look'],
  ['pages', 'Pages'],
]

const WORK_SECTION_KEY = 'admin-work-section'
const CONTENT_SECTION_KEY = 'admin-content-section'

function storedSection(key, tabs, fallback) {
  const stored = sessionStorage.getItem(key)
  return tabs.some(([id]) => id === stored) ? stored : fallback
}

export default function AdminDashboard({ user, mode = 'work', onBack }) {
  const tabs = mode === 'content' ? CONTENT_TABS : WORK_TABS
  const { section } = useParams()
  const navigate = useNavigate()
  const [contentTab, setContentTab] = useState(() => storedSection(CONTENT_SECTION_KEY, CONTENT_TABS, 'content'))
  const rememberedWorkTab = storedSection(WORK_SECTION_KEY, WORK_TABS, 'updates')
  const workTab = WORK_TABS.some(([id]) => id === section) ? section : rememberedWorkTab
  const tab = mode === 'content' ? contentTab : workTab

  useEffect(() => {
    if (mode !== 'work' || section === workTab) return
    navigate(`/admin/${workTab}`, { replace: true })
  }, [mode, navigate, section, workTab])

  function selectTab(id) {
    if (mode === 'content') {
      sessionStorage.setItem(CONTENT_SECTION_KEY, id)
      setContentTab(id)
      return
    }
    sessionStorage.setItem(WORK_SECTION_KEY, id)
    navigate(`/admin/${id}`)
  }

  return (
    <section className="cms-admin-section">
      {onBack && (
        <button type="button" className="btn-secondary account-settings-back" onClick={onBack}>
          Back to settings
        </button>
      )}
      <header className="cms-admin-header">
        <div>
          <p className="page-eyebrow">{mode === 'content' ? 'Settings' : 'Admin dashboard'}</p>
          <h1>{mode === 'content' ? 'Content Management' : 'Dashboard'}</h1>
          <p>{user.email}</p>
        </div>
      </header>

      <div className="cms-dashboard-layout">
        <nav className="cms-sidebar" aria-label={mode === 'content' ? 'Content management' : 'Dashboard navigation'}>
          {tabs.map(([id, label]) => (
            <button
              type="button"
              key={id}
              aria-current={tab === id ? 'page' : undefined}
              className={tab === id ? 'is-active' : ''}
              onClick={() => selectTab(id)}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="cms-dashboard-main">
          {tab === 'content'
            ? <WebsiteEditor user={user} />
            : tab === 'design'
              ? <SiteDesignManager user={user} />
              : tab === 'pages'
                ? <SitePagesManager />
                : tab === 'updates'
                  ? <CustomerUpdateManager user={user} />
                  : tab === 'reviews'
                    ? <ReviewManager />
                    : tab === 'reservations'
                      ? <ReservationManager />
                      : tab === 'invoices'
                        ? <AdminInvoices />
                      : tab === 'garages'
                      ? <GarageManager />
                      : <CustomerManager />}
        </div>
      </div>
    </section>
  )
}
