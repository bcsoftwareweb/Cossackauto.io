import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { SITE_PAGES } from '../components/SiteContent'
import { SITE_HEADER_UPDATED_EVENT } from '../config/siteSettings'
import { supabase } from '../utils/supabase'

const EMPTY_PAGE = {
  title: '',
  is_published: false,
  in_menu: true,
}

function slugFromTitle(value) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function announceHeaderUpdate() {
  window.dispatchEvent(new Event(SITE_HEADER_UPDATED_EVENT))
}

export default function SitePagesManager() {
  const [pages, setPages] = useState([])
  const [navigation, setNavigation] = useState([])
  const [form, setForm] = useState({ ...EMPTY_PAGE })
  const [editingSlug, setEditingSlug] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [working, setWorking] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [formError, setFormError] = useState('')
  const [message, setMessage] = useState('')

  async function loadPages() {
    setLoading(true)
    setLoadError('')
    try {
      const [pagesResult, navigationResult] = await Promise.all([
        supabase
          .from('site_pages')
          .select('slug, title, is_system, is_published')
          .order('title', { ascending: true }),
        supabase
          .from('site_navigation')
          .select('id, label, page_slug, href, sort_order, is_published')
          .order('sort_order', { ascending: true }),
      ])

      if (pagesResult.error) throw pagesResult.error
      if (navigationResult.error) throw navigationResult.error
      setPages(pagesResult.data ?? [])
      setNavigation(navigationResult.data ?? [])
    } catch (error) {
      console.error('Loading site pages failed:', error)
      setLoadError(error.message || 'Website pages could not be loaded.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadPages() }, [])

  const menuItems = navigation
    .filter(item => item.page_slug && item.is_published)
    .sort((a, b) => a.sort_order - b.sort_order)
  const menuOrder = new Map(menuItems.map(item => [item.page_slug, item.sort_order]))
  const outsideLinks = navigation.filter(item => !item.page_slug)
  const orderedPages = [...pages].sort((a, b) => {
    const aInMenu = menuOrder.has(a.slug)
    const bInMenu = menuOrder.has(b.slug)
    if (aInMenu && bInMenu) return menuOrder.get(a.slug) - menuOrder.get(b.slug)
    if (aInMenu) return -1
    if (bInMenu) return 1
    return a.title.localeCompare(b.title)
  })

  function startNewPage() {
    setEditingSlug(null)
    setForm({ ...EMPTY_PAGE })
    setFormError('')
    setMessage('')
  }

  function startEditingPage(page) {
    setEditingSlug(page.slug)
    setForm({
      title: page.title,
      is_published: page.is_published,
      in_menu: menuOrder.has(page.slug),
    })
    setFormError('')
    setMessage('')
  }

  async function syncMenu(slug, title, inMenu) {
    const existing = navigation.find(item => item.page_slug === slug)
    if (inMenu) {
      if (existing) {
        if (existing.label === title && existing.href == null && existing.is_published) return
        const { error } = await supabase
          .from('site_navigation')
          .update({ label: title, href: null, is_published: true })
          .eq('id', existing.id)
        if (error) throw error
        return
      }
      const maxOrder = navigation.reduce((max, item) => Math.max(max, Number(item.sort_order) || 0), 0)
      const { error } = await supabase.from('site_navigation').insert({
        label: title,
        page_slug: slug,
        href: null,
        sort_order: maxOrder + 10,
        is_published: true,
      })
      if (error) throw error
      return
    }
    if (!existing) return
    const { error } = await supabase.from('site_navigation').delete().eq('id', existing.id)
    if (error) throw error
  }

  async function savePage(event) {
    event.preventDefault()
    setSaving(true)
    setFormError('')
    setMessage('')

    const title = form.title.trim()
    const slug = editingSlug || slugFromTitle(title)
    if (!slug || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
      setFormError('Use a page name with letters or numbers.')
      setSaving(false)
      return
    }
    if (!editingSlug && (SITE_PAGES.some(page => page.value === slug) || pages.some(page => page.slug === slug))) {
      setFormError('A page with that name already exists. Choose a different name.')
      setSaving(false)
      return
    }

    try {
      const payload = {
        title,
        slug,
        is_published: Boolean(form.is_published),
      }
      const result = editingSlug
        ? await supabase.from('site_pages').update({ title, is_published: payload.is_published }).eq('slug', editingSlug).select().single()
        : await supabase.from('site_pages').insert(payload).select().single()

      if (result.error) throw result.error
      await syncMenu(result.data.slug, result.data.title, form.in_menu)
      setEditingSlug(result.data.slug)
      setForm({
        title: result.data.title,
        is_published: result.data.is_published,
        in_menu: form.in_menu,
      })
      setMessage('Page saved.')
      await loadPages()
      announceHeaderUpdate()
    } catch (error) {
      console.error('Saving site page failed:', error)
      setFormError(error.message || 'The page could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  async function setInMenu(page, inMenu) {
    setWorking(true)
    setFormError('')
    setMessage('')
    try {
      await syncMenu(page.slug, page.title, inMenu)
      if (editingSlug === page.slug) {
        setForm(current => ({ ...current, in_menu: inMenu }))
      }
      setMessage(inMenu ? `${page.title} is in the menu.` : `${page.title} is hidden from the menu.`)
      await loadPages()
      announceHeaderUpdate()
    } catch (error) {
      console.error('Updating the menu failed:', error)
      setFormError(error.message || 'The menu could not be updated.')
    } finally {
      setWorking(false)
    }
  }

  async function movePage(slug, direction) {
    const index = menuItems.findIndex(item => item.page_slug === slug)
    const target = index + direction
    if (index < 0 || target < 0 || target >= menuItems.length) return

    const next = [...menuItems]
    const [moved] = next.splice(index, 1)
    next.splice(target, 0, moved)

    setWorking(true)
    setFormError('')
    setMessage('')
    try {
      const results = await Promise.all(next.map((item, itemIndex) => (
        supabase.from('site_navigation').update({ sort_order: itemIndex * 10 }).eq('id', item.id)
      )))
      const failed = results.find(result => result.error)
      if (failed?.error) throw failed.error
      setMessage('Menu order saved.')
      await loadPages()
      announceHeaderUpdate()
    } catch (error) {
      console.error('Reordering the menu failed:', error)
      setFormError(error.message || 'The menu order could not be saved.')
    } finally {
      setWorking(false)
    }
  }

  async function deletePage(page) {
    if (!window.confirm(`Delete "${page.title}"? It will also leave the menu.`)) return

    setFormError('')
    setMessage('')
    try {
      const { error } = await supabase.from('site_pages').delete().eq('slug', page.slug)
      if (error) throw error
      if (editingSlug === page.slug) startNewPage()
      setMessage('Page deleted.')
      await loadPages()
      announceHeaderUpdate()
    } catch (error) {
      console.error('Deleting site page failed:', error)
      setFormError(error.message || 'The page could not be deleted.')
    }
  }

  async function removeOutsideLink(item) {
    if (!window.confirm(`Remove "${item.label}" from the menu?`)) return

    setWorking(true)
    setFormError('')
    setMessage('')
    try {
      const { error } = await supabase.from('site_navigation').delete().eq('id', item.id)
      if (error) throw error
      setMessage('Menu link removed.')
      await loadPages()
      announceHeaderUpdate()
    } catch (error) {
      console.error('Removing a menu link failed:', error)
      setFormError(error.message || 'The menu link could not be removed.')
    } finally {
      setWorking(false)
    }
  }

  return (
    <div className="cms-manager">
      <div className="cms-manager-heading">
        <div>
          <h2>Pages</h2>
          <p>The menu is this list. Check In the menu to show a page, then use Up and Down to arrange it. Words and photos are edited under Website.</p>
        </div>
        <button type="button" className="btn-primary" onClick={startNewPage}>Add page</button>
      </div>

      {loadError && <p className="account-message account-message--error" role="alert">{loadError}</p>}
      {formError && <p className="account-message account-message--error" role="alert">{formError}</p>}
      {message && <p className="account-message" role="status">{message}</p>}

      <div className="cms-manager-layout">
        <div className="cms-item-list" aria-label="Website pages">
          {loading ? (
            <p role="status">Loading pages...</p>
          ) : orderedPages.length ? orderedPages.map(page => {
            const inMenu = menuOrder.has(page.slug)
            const menuIndex = menuItems.findIndex(item => item.page_slug === page.slug)
            return (
              <article className={`cms-item ${editingSlug === page.slug ? 'is-selected' : ''}`} key={page.slug}>
                {page.is_system ? (
                  <div className="cms-item-select">
                    <span className="cms-item-title">{page.title}</span>
                    <span className="cms-item-meta">{inMenu ? 'In the menu' : 'Not in the menu'} · Built-in page</span>
                  </div>
                ) : (
                  <button type="button" className="cms-item-select" onClick={() => startEditingPage(page)}>
                    <span className="cms-item-title">{page.title}</span>
                    <span className="cms-item-meta">
                      {inMenu ? 'In the menu' : 'Not in the menu'}
                      {' · '}
                      {page.is_published ? 'On the site' : 'Not on the site yet'}
                    </span>
                  </button>
                )}
                <div className="cms-page-actions">
                  <label className="cms-checkbox-field">
                    <input
                      type="checkbox"
                      checked={inMenu}
                      disabled={working}
                      onChange={event => setInMenu(page, event.target.checked)}
                    />
                    <span>In the menu</span>
                  </label>
                  {inMenu && (
                    <>
                      <button type="button" className="cms-item-action" disabled={working || menuIndex === 0} onClick={() => movePage(page.slug, -1)}>Up</button>
                      <button type="button" className="cms-item-action" disabled={working || menuIndex === menuItems.length - 1} onClick={() => movePage(page.slug, 1)}>Down</button>
                    </>
                  )}
                  {!page.is_system && page.is_published && <Link to={`/pages/${page.slug}`}>Preview</Link>}
                  {!page.is_system && (
                    <button type="button" className="cms-item-delete" onClick={() => deletePage(page)}>Delete</button>
                  )}
                </div>
              </article>
            )
          }) : (
            <p>No website pages exist yet.</p>
          )}
          {outsideLinks.map(item => (
            <article className="cms-item" key={item.id}>
              <div className="cms-item-select">
                <span className="cms-item-title">{item.label}</span>
                <span className="cms-item-meta">This link does not go to a page. Remove it.</span>
              </div>
              <button type="button" className="cms-item-delete" disabled={working} onClick={() => removeOutsideLink(item)}>Remove</button>
            </article>
          ))}
        </div>

        <form className="cms-editor-card" onSubmit={savePage}>
          <h3>{editingSlug ? 'Edit page' : 'Create a page'}</h3>
          <label className="cms-field">
            <span>Page name</span>
            <input
              value={form.title}
              onChange={event => setForm(current => ({ ...current, title: event.target.value }))}
              maxLength={120}
              required
            />
            <span className="cms-field-hint">This name is also the menu link.</span>
          </label>
          <label className="cms-checkbox-field">
            <input
              type="checkbox"
              checked={form.in_menu}
              onChange={event => setForm(current => ({ ...current, in_menu: event.target.checked }))}
            />
            <span>Show this page in the menu</span>
          </label>
          <label className="cms-checkbox-field">
            <input
              type="checkbox"
              checked={form.is_published}
              onChange={event => setForm(current => ({ ...current, is_published: event.target.checked }))}
            />
            <span>Show this page on the website</span>
          </label>
          <p className="cms-field-hint">A menu link appears after the page is on the website.</p>
          <div className="cms-form-actions">
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save page'}
            </button>
            {editingSlug && (
              <button type="button" className="btn-secondary" onClick={startNewPage}>Cancel edit</button>
            )}
          </div>
        </form>
      </div>
    </div>
  )
}
