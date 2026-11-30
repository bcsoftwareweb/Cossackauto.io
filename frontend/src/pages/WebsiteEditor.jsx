import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import CmsImageField from '../components/CmsImageField'
import { getSafeContentUrl, SITE_PAGES } from '../components/SiteContent'
import { DEFAULT_SITE_SETTINGS, SITE_HEADER_UPDATED_EVENT } from '../config/siteSettings'
import { supabase } from '../utils/supabase'

const PAGE_ORDER = ['home', 'about', 'services', 'reviews', 'reservation']
const PAGE_PATHS = {
  home: '/',
  about: '/about',
  services: '/services',
  reviews: '/reviews',
  reservation: '/reservation',
}
const PROTECTED_KEYS = new Set(['home-secondary-link', 'services-note'])

const EMPTY_SECTION = {
  page_slug: 'home',
  section_type: 'content',
  eyebrow: '',
  title: '',
  body: '',
  image_path: '',
  price: '',
  button_label: '',
  button_url: '',
  sort_order: 100,
  is_published: false,
}

function pagePath(slug) {
  return PAGE_PATHS[slug] ?? `/pages/${encodeURIComponent(slug)}`
}

function orderedPages(pages) {
  return [...pages].sort((a, b) => {
    const aIndex = PAGE_ORDER.indexOf(a.slug)
    const bIndex = PAGE_ORDER.indexOf(b.slug)
    if (aIndex === -1 && bIndex === -1) return a.title.localeCompare(b.title)
    if (aIndex === -1) return 1
    if (bIndex === -1) return -1
    return aIndex - bIndex
  })
}

function blockName(section) {
  if (section.section_key === 'home-secondary-link') return 'Second button'
  if (section.section_key === 'services-note') return 'Notice'
  if (section.section_type === 'hero') return 'Top banner'
  if (section.section_type === 'intro') return 'Page heading'
  if (section.section_type === 'profile') return 'Owner profile'
  if (section.section_type === 'service') return 'Service'
  return 'Text block'
}

function canDelete(section) {
  if (PROTECTED_KEYS.has(section.section_key)) return false
  return !(PAGE_ORDER.includes(section.page_slug) && ['hero', 'intro', 'profile'].includes(section.section_type))
}

function fieldSet(section) {
  if (section.section_key === 'home-secondary-link') return ['title', 'button_url']
  if (section.section_key === 'services-note') return ['body']
  if (section.section_type === 'service') return ['title', 'price', 'body', 'image', 'button_label']
  if (section.section_type === 'profile') return ['eyebrow', 'title', 'body', 'image', 'button_label', 'button_url']
  return ['eyebrow', 'title', 'body', 'image', 'button_label', 'button_url']
}

function fieldLabel(section, field) {
  if (field === 'eyebrow') return section.section_type === 'profile' ? 'Role' : 'Small label'
  if (field === 'title') {
    if (section.section_key === 'home-secondary-link') return 'Button text'
    if (section.section_type === 'profile') return 'Name'
    if (section.section_type === 'service') return 'Service name'
    return 'Headline'
  }
  if (field === 'body') {
    if (section.section_key === 'services-note') return 'Notice'
    if (section.section_type === 'service') return 'Description'
    if (section.section_type === 'profile') return 'About the owner'
    return 'Text'
  }
  if (field === 'price') return 'Price'
  if (field === 'button_label') return section.section_type === 'service' ? 'Booking button text' : 'Button text'
  return 'Button link'
}

function blockHint(section) {
  if (section.section_key === 'home-secondary-link') return 'The text link under the main home button. Clear the button text to hide it.'
  if (section.section_key === 'services-note') return 'Shown under the service list. Clear the notice to hide it.'
  if (section.section_type === 'hero') return 'The first thing visitors see on the home page.'
  if (section.section_type === 'intro') return 'The heading at the top of this page.'
  if (section.section_type === 'profile') return 'The owner photo and story on the About page.'
  if (section.section_type === 'service') return 'One card on the Services page. The price is shown on the card. Leave it blank to hide it. Booking opens the appointment form with this service filled in.'
  return 'A text and photo block on this page.'
}

function needsSchema(error) {
  const text = `${error?.message || ''} ${error?.code || ''}`.toLowerCase()
  return text.includes('column') || text.includes('schema cache') || error?.code === '42703' || error?.code === 'PGRST204'
}

export default function WebsiteEditor({ user }) {
  const [sections, setSections] = useState([])
  const [pages, setPages] = useState(SITE_PAGES.map(page => ({ slug: page.value, title: page.label, is_published: true })))
  const [pageSlug, setPageSlug] = useState('home')
  const [shop, setShop] = useState({ ...DEFAULT_SITE_SETTINGS })
  const [shopReady, setShopReady] = useState(true)
  const [form, setForm] = useState(EMPTY_SECTION)
  const [editingId, setEditingId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [formError, setFormError] = useState('')
  const [message, setMessage] = useState('')

  async function loadWebsite() {
    setLoading(true)
    setLoadError('')
    try {
      const sectionColumns = 'id, page_slug, section_key, section_type, eyebrow, title, body, image_path, button_label, button_url, sort_order, is_published'
      let sectionsResult = await supabase
        .from('site_sections')
        .select(`${sectionColumns}, price`)
        .order('page_slug', { ascending: true })
        .order('sort_order', { ascending: true })
      if (sectionsResult.error && /price|column|schema cache/i.test(sectionsResult.error.message || '')) {
        sectionsResult = await supabase
          .from('site_sections')
          .select(sectionColumns)
          .order('page_slug', { ascending: true })
          .order('sort_order', { ascending: true })
      }
      const [pagesResult, settingsResult] = await Promise.all([
        supabase
          .from('site_pages')
          .select('slug, title, is_published')
          .order('title', { ascending: true }),
        supabase
          .from('site_settings')
          .select('phone, sms, email, address, hours, tagline, book_label')
          .eq('id', 1)
          .maybeSingle(),
      ])

      if (sectionsResult.error) throw sectionsResult.error
      if (pagesResult.error) throw pagesResult.error
      setSections(sectionsResult.data ?? [])
      if (pagesResult.data?.length) setPages(pagesResult.data)
      if (settingsResult.error) {
        setShopReady(false)
      } else {
        setShopReady(true)
        setShop(current => ({ ...current, ...settingsResult.data }))
      }
    } catch (error) {
      console.error('Loading website content failed:', error)
      setLoadError(error.message || 'Website content could not be loaded.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadWebsite() }, [])

  const pageSections = sections
    .filter(section => section.page_slug === pageSlug)
    .sort((a, b) => a.sort_order - b.sort_order || a.title.localeCompare(b.title))
  const editing = sections.find(section => section.id === editingId) ?? null

  function choosePage(slug) {
    setPageSlug(slug)
    setEditingId(null)
    setForm(EMPTY_SECTION)
    setFormError('')
    setMessage('')
  }

  function startEditing(section) {
    setEditingId(section.id)
    setForm({
      ...EMPTY_SECTION,
      ...section,
      image_path: section.image_path ?? '',
      price: section.price ?? '',
      button_label: section.button_label ?? '',
      button_url: section.button_url ?? '',
    })
    setFormError('')
    setMessage('')
  }

  function updateForm(field, value) {
    setForm(current => ({ ...current, [field]: value }))
  }

  async function saveShop(event) {
    event.preventDefault()
    setSaving(true)
    setFormError('')
    setMessage('')
    try {
      const payload = {
        phone: shop.phone.trim(),
        sms: shop.sms.trim(),
        email: shop.email.trim(),
        address: shop.address.trim(),
        hours: shop.hours.trim(),
        tagline: shop.tagline.trim(),
        book_label: shop.book_label.trim(),
      }
      const { data, error } = await supabase
        .from('site_settings')
        .update(payload)
        .eq('id', 1)
        .select('phone, sms, email, address, hours, tagline, book_label')
        .single()
      if (error) throw error
      setShop(current => ({ ...current, ...data }))
      window.dispatchEvent(new Event(SITE_HEADER_UPDATED_EVENT))
      setMessage('Shop details saved. They show in the header, footer, and contact buttons.')
    } catch (error) {
      console.error('Saving shop details failed:', error)
      setFormError(needsSchema(error)
        ? 'Shop details need the latest database schema. Open the Supabase SQL Editor, run schema.sql, then try again.'
        : (error.message || 'Shop details could not be saved.'))
    } finally {
      setSaving(false)
    }
  }

  async function saveSection(event) {
    event.preventDefault()
    if (!editing) return
    const fields = fieldSet(editing)
    const title = form.title.trim()
    const body = form.body.trim()
    if (fields.includes('title') && editing.section_type !== 'content' && !title) {
      setFormError('Add a headline before saving.')
      return
    }
    if (editing.section_type === 'service' && !title) {
      setFormError('Add a service name before saving.')
      return
    }
    const buttonUrl = form.button_url.trim()
    const safeUrl = buttonUrl ? getSafeContentUrl(buttonUrl) : null
    if (buttonUrl && !safeUrl) {
      setFormError('Use a site path such as /reservation, or a full http or https link.')
      return
    }

    setSaving(true)
    setFormError('')
    setMessage('')
    try {
      const payload = {
        eyebrow: form.eyebrow.trim(),
        title,
        body,
        image_path: form.image_path || null,
        price: form.price.trim(),
        button_label: form.button_label.trim() || null,
        button_url: safeUrl,
        is_published: PROTECTED_KEYS.has(editing.section_key) ? true : Boolean(form.is_published),
      }
      const { data, error } = await supabase
        .from('site_sections')
        .update(payload)
        .eq('id', editing.id)
        .select()
        .single()
      if (error) throw error
      setSections(current => current.map(section => (section.id === data.id ? data : section)))
      setForm(current => ({ ...current, ...data, image_path: data.image_path ?? '', price: data.price ?? '', button_label: data.button_label ?? '', button_url: data.button_url ?? '' }))
      setMessage('Saved. Refresh the page on the site to see it.')
    } catch (error) {
      console.error('Saving website block failed:', error)
      setFormError(/price/i.test(error.message || '') && needsSchema(error)
        ? 'Prices need the latest database schema. Open the Supabase SQL Editor, run schema.sql, then try again.'
        : (error.message || 'This block could not be saved.'))
    } finally {
      setSaving(false)
    }
  }

  async function addBlock(sectionType) {
    setSaving(true)
    setFormError('')
    setMessage('')
    const sortOrder = (pageSections.at(-1)?.sort_order ?? 0) + 10
    try {
      const { data, error } = await supabase
        .from('site_sections')
        .insert({
          page_slug: pageSlug,
          section_type: sectionType,
          eyebrow: '',
          title: sectionType === 'service' ? 'New service' : 'New section',
          body: '',
          sort_order: sortOrder,
          is_published: false,
        })
        .select()
        .single()
      if (error) throw error
      setSections(current => [...current, data])
      startEditing(data)
      setMessage('Added as a draft. Turn on Show on the website when it is ready.')
    } catch (error) {
      console.error('Adding a website block failed:', error)
      setFormError(error.message || 'The block could not be added.')
    } finally {
      setSaving(false)
    }
  }

  async function moveBlock(section, direction) {
    const index = pageSections.findIndex(item => item.id === section.id)
    const nextIndex = index + direction
    if (index < 0 || nextIndex < 0 || nextIndex >= pageSections.length) return
    const ordered = [...pageSections]
    const [item] = ordered.splice(index, 1)
    ordered.splice(nextIndex, 0, item)
    setFormError('')
    setMessage('')
    try {
      const updates = ordered.map((item, itemIndex) =>
        supabase.from('site_sections').update({ sort_order: (itemIndex + 1) * 10 }).eq('id', item.id)
      )
      const results = await Promise.all(updates)
      const failed = results.find(result => result.error)
      if (failed?.error) throw failed.error
      const orderById = new Map(ordered.map((item, itemIndex) => [item.id, (itemIndex + 1) * 10]))
      setSections(current => current.map(item => (
        orderById.has(item.id) ? { ...item, sort_order: orderById.get(item.id) } : item
      )))
    } catch (error) {
      console.error('Reordering website blocks failed:', error)
      setFormError(error.message || 'The blocks could not be reordered.')
    }
  }

  async function deleteBlock(section) {
    if (!window.confirm(`Delete "${section.title || blockName(section)}"?`)) return
    setFormError('')
    setMessage('')
    try {
      const { error } = await supabase.from('site_sections').delete().eq('id', section.id)
      if (error) throw error
      setSections(current => current.filter(item => item.id !== section.id))
      if (editingId === section.id) {
        setEditingId(null)
        setForm(EMPTY_SECTION)
      }
      setMessage('Deleted.')
    } catch (error) {
      console.error('Deleting a website block failed:', error)
      setFormError(error.message || 'This block could not be deleted.')
    }
  }

  if (loading) return <p role="status">Loading your website...</p>

  const visiblePages = orderedPages(pages)

  return (
    <div className="cms-manager">
      <div className="cms-manager-heading">
        <div>
          <h2>Website</h2>
          <p>Choose a page and edit the words, photos, and buttons visitors see. Shop details cover the phone, hours, and footer.</p>
        </div>
      </div>

      {loadError && <p className="account-message account-message--error" role="alert">{loadError}</p>}
      {formError && <p className="account-message account-message--error" role="alert">{formError}</p>}
      {message && <p className="account-message" role="status">{message}</p>}

      <div className="cms-page-switcher" role="tablist" aria-label="Website pages">
        <button type="button" className={pageSlug === 'shop' ? 'is-active' : ''} onClick={() => choosePage('shop')}>
          Shop details
        </button>
        {visiblePages.map(page => (
          <button
            type="button"
            key={page.slug}
            className={pageSlug === page.slug ? 'is-active' : ''}
            onClick={() => choosePage(page.slug)}
          >
            {page.title || SITE_PAGES.find(item => item.value === page.slug)?.label || page.slug}
          </button>
        ))}
      </div>

      {pageSlug === 'shop' ? (
        <form className="cms-editor-card" onSubmit={saveShop}>
          <h3>Shop details</h3>
          <p className="cms-field-hint">These details appear in the header button, the footer, the contact buttons, and on receipts.</p>
          {!shopReady && (
            <p className="account-message account-message--error" role="alert">
              Run the latest schema.sql in the Supabase SQL Editor before saving shop details.
            </p>
          )}
          <label className="cms-field">
            <span>Header button</span>
            <input value={shop.book_label} onChange={event => setShop(current => ({ ...current, book_label: event.target.value }))} maxLength={40} placeholder="Book now" />
          </label>
          <label className="cms-field">
            <span>Phone</span>
            <input value={shop.phone} onChange={event => setShop(current => ({ ...current, phone: event.target.value }))} maxLength={40} placeholder="+13477994281" />
          </label>
          <label className="cms-field">
            <span>Text message number</span>
            <input value={shop.sms} onChange={event => setShop(current => ({ ...current, sms: event.target.value }))} maxLength={40} placeholder="+13477994281" />
          </label>
          <label className="cms-field">
            <span>Email</span>
            <input type="email" value={shop.email} onChange={event => setShop(current => ({ ...current, email: event.target.value }))} maxLength={120} placeholder="shop@example.com" />
          </label>
          <label className="cms-field">
            <span>Address</span>
            <input value={shop.address} onChange={event => setShop(current => ({ ...current, address: event.target.value }))} maxLength={200} />
          </label>
          <label className="cms-field">
            <span>Hours</span>
            <textarea value={shop.hours} onChange={event => setShop(current => ({ ...current, hours: event.target.value }))} rows={4} maxLength={800} />
            <span className="cms-field-hint">One day per line. Put a | between the day and the hours, such as Mon – Fri | 8:00 AM – 6:00 PM</span>
          </label>
          <label className="cms-field">
            <span>Footer description</span>
            <textarea value={shop.tagline} onChange={event => setShop(current => ({ ...current, tagline: event.target.value }))} rows={3} maxLength={300} />
          </label>
          <button type="submit" className="btn-primary" disabled={saving || !shopReady}>
            {saving ? 'Saving...' : 'Save shop details'}
          </button>
        </form>
      ) : (
        <div className="cms-manager-layout">
          <div className="cms-item-list" aria-label="Blocks on this page">
            <div className="cms-editor-toolbar">
              <Link to={pagePath(pageSlug)}>View page</Link>
              <button type="button" className="btn-secondary" onClick={() => addBlock('content')} disabled={saving}>Add text</button>
              {pageSlug === 'services' && (
                <button type="button" className="btn-primary" onClick={() => addBlock('service')} disabled={saving}>Add service</button>
              )}
            </div>
            {pageSections.length ? pageSections.map((section, index) => (
              <article className={`cms-item ${editingId === section.id ? 'is-selected' : ''}`} key={section.id}>
                <button type="button" className="cms-item-select" onClick={() => startEditing(section)}>
                  <span className="cms-item-title">{section.title || blockName(section)}</span>
                  <span className="cms-item-meta">
                    {blockName(section)}
                    {' · '}{section.is_published ? 'On the site' : 'Hidden'}
                  </span>
                </button>
                <div className="cms-item-actions">
                  <button type="button" className="cms-item-move" onClick={() => moveBlock(section, -1)} disabled={index === 0} aria-label="Move up">Up</button>
                  <button type="button" className="cms-item-move" onClick={() => moveBlock(section, 1)} disabled={index === pageSections.length - 1} aria-label="Move down">Down</button>
                  {canDelete(section) && (
                    <button type="button" className="cms-item-delete" onClick={() => deleteBlock(section)}>Delete</button>
                  )}
                </div>
              </article>
            )) : (
              <p>Nothing is on this page yet. Add a text block to start.</p>
            )}
          </div>

          {editing ? (
            <form className="cms-editor-card" onSubmit={saveSection}>
              <h3>{blockName(editing)}</h3>
              <p className="cms-field-hint">{blockHint(editing)}</p>
              {fieldSet(editing).includes('eyebrow') && (
                <label className="cms-field">
                  <span>{fieldLabel(editing, 'eyebrow')}</span>
                  <input value={form.eyebrow} onChange={event => updateForm('eyebrow', event.target.value)} maxLength={120} />
                </label>
              )}
              {fieldSet(editing).includes('title') && (
                <label className="cms-field">
                  <span>{fieldLabel(editing, 'title')}</span>
                  <input value={form.title} onChange={event => updateForm('title', event.target.value)} maxLength={180} />
                </label>
              )}
              {fieldSet(editing).includes('price') && (
                <label className="cms-field">
                  <span>{fieldLabel(editing, 'price')}</span>
                  <input value={form.price} onChange={event => updateForm('price', event.target.value)} maxLength={40} placeholder="$80 or From $120" />
                </label>
              )}
              {fieldSet(editing).includes('body') && (
                <label className="cms-field">
                  <span>{fieldLabel(editing, 'body')}</span>
                  <textarea value={form.body} onChange={event => updateForm('body', event.target.value)} rows={6} maxLength={10000} />
                </label>
              )}
              {fieldSet(editing).includes('image') && (
                <CmsImageField
                  userId={user.id}
                  value={form.image_path}
                  onChange={imagePath => updateForm('image_path', imagePath)}
                  label="Photo"
                />
              )}
              {fieldSet(editing).includes('button_label') && (
                <label className="cms-field">
                  <span>{fieldLabel(editing, 'button_label')}</span>
                  <input value={form.button_label} onChange={event => updateForm('button_label', event.target.value)} maxLength={80} />
                </label>
              )}
              {fieldSet(editing).includes('button_url') && (
                <label className="cms-field">
                  <span>{fieldLabel(editing, 'button_url')}</span>
                  <input value={form.button_url} onChange={event => updateForm('button_url', event.target.value)} maxLength={500} placeholder="/reservation or https://example.com" />
                </label>
              )}
              {!PROTECTED_KEYS.has(editing.section_key) && (
                <label className="cms-checkbox-field">
                  <input type="checkbox" checked={form.is_published} onChange={event => updateForm('is_published', event.target.checked)} />
                  <span>Show on the website</span>
                </label>
              )}
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save'}
              </button>
            </form>
          ) : (
            <div className="cms-editor-card">
              <h3>Select a block</h3>
              <p className="cms-field-hint">Choose a block on the left to change its words, photo, or button. Page headings stay on the page. Extra text blocks and services can be deleted.</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
