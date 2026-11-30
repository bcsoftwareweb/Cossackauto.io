import { useEffect, useState } from 'react'
import CmsImageField from '../components/CmsImageField'
import { COLOR_PRESETS, DEFAULT_SITE_SETTINGS, SITE_HEADER_UPDATED_EVENT } from '../config/siteSettings'
import { supabase } from '../utils/supabase'

function announceHeaderUpdate() {
  window.dispatchEvent(new Event(SITE_HEADER_UPDATED_EVENT))
}

export default function SiteDesignManager({ user }) {
  const [settings, setSettings] = useState({ ...DEFAULT_SITE_SETTINGS })
  const [loading, setLoading] = useState(true)
  const [savingSettings, setSavingSettings] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [formError, setFormError] = useState('')
  const [message, setMessage] = useState('')

  async function loadSiteDesign() {
    setLoading(true)
    setLoadError('')
    try {
      const settingsResult = await supabase
        .from('site_settings')
        .select('id, site_name, logo_path, header_background_color, header_text_color, header_accent_color, page_background_color, surface_color, text_color, footer_background_color, footer_text_color, button_text_color, font_choice, corner_style')
        .eq('id', 1)
        .maybeSingle()

      if (settingsResult.error && /column|schema cache/i.test(settingsResult.error.message || '')) {
        const fallback = await supabase
          .from('site_settings')
          .select('id, site_name, logo_path, header_background_color, header_text_color, header_accent_color')
          .eq('id', 1)
          .maybeSingle()
        if (fallback.error) throw fallback.error
        settingsResult.data = fallback.data
        settingsResult.error = null
      }
      if (settingsResult.error) throw settingsResult.error

      setSettings({ ...DEFAULT_SITE_SETTINGS, ...settingsResult.data })
    } catch (error) {
      console.error('Loading site design settings failed:', error)
      setLoadError(error.message || 'Site design settings could not be loaded.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadSiteDesign() }, [])

  async function saveSettings(event) {
    event.preventDefault()
    setSavingSettings(true)
    setFormError('')
    setMessage('')

    try {
      const payload = {
        site_name: settings.site_name.trim(),
        logo_path: settings.logo_path || null,
        header_background_color: settings.header_background_color,
        header_text_color: settings.header_text_color,
        header_accent_color: settings.header_accent_color,
        page_background_color: settings.page_background_color,
        surface_color: settings.surface_color,
        text_color: settings.text_color,
        footer_background_color: settings.footer_background_color,
        footer_text_color: settings.footer_text_color,
        button_text_color: settings.button_text_color,
        font_choice: settings.font_choice,
        corner_style: settings.corner_style,
      }
      const { data, error } = await supabase
        .from('site_settings')
        .update(payload)
        .eq('id', 1)
        .select()
        .single()

      if (error) throw error
      setSettings({ ...DEFAULT_SITE_SETTINGS, ...data })
      announceHeaderUpdate()
      setMessage('Site identity and header design saved.')
    } catch (error) {
      console.error('Saving site design settings failed:', error)
      setFormError(/column|schema cache/i.test(error.message || '')
        ? 'The color scheme needs the latest database schema. Open the Supabase SQL Editor, run schema.sql, then try again.'
        : (error.message || 'Site design settings could not be saved.'))
    } finally {
      setSavingSettings(false)
    }
  }

  if (loading) return <p role="status">Loading site design...</p>

  return (
    <div className="cms-manager">
      <div className="cms-manager-heading">
        <div>
          <h2>Look</h2>
          <p>Set the colors, type, and corners for the whole site. The menu is edited under Pages. Words, photos, and prices are edited under Website.</p>
        </div>
      </div>

      {loadError && <p className="account-message account-message--error" role="alert">{loadError}</p>}
      {formError && <p className="account-message account-message--error" role="alert">{formError}</p>}
      {message && <p className="account-message" role="status">{message}</p>}
      {loadError && <button type="button" className="btn-secondary" onClick={loadSiteDesign}>Try again</button>}

      {!loadError && (
          <form className="cms-editor-card cms-design-settings" onSubmit={saveSettings}>
            <h3>Color scheme</h3>
            <p className="cms-field-hint">Pick a starting look, then adjust any color. Saving applies it across the header, pages, buttons, and footer.</p>
            <div className="cms-page-switcher">
              {COLOR_PRESETS.map(preset => (
                <button
                  type="button"
                  key={preset.label}
                  onClick={() => {
                    const { label, ...colors } = preset
                    setSettings(current => ({ ...current, ...colors }))
                  }}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <label className="cms-field">
              <span>Site name</span>
              <input
                value={settings.site_name}
                onChange={event => setSettings(current => ({ ...current, site_name: event.target.value }))}
                maxLength={100}
                required
              />
            </label>
            <CmsImageField
              userId={user.id}
              value={settings.logo_path ?? ''}
              onChange={logoPath => setSettings(current => ({ ...current, logo_path: logoPath }))}
              label="Site logo"
            />
            <div className="cms-design-colors">
              {[
                ['page_background_color', 'Page background'],
                ['surface_color', 'Cards'],
                ['text_color', 'Text'],
                ['header_accent_color', 'Accent'],
                ['button_text_color', 'Button text'],
                ['header_background_color', 'Header background'],
                ['header_text_color', 'Header text'],
                ['footer_background_color', 'Footer background'],
                ['footer_text_color', 'Footer text'],
              ].map(([field, label]) => (
                <label className="cms-field" key={field}>
                  <span>{label}</span>
                  <input
                    type="color"
                    value={settings[field]}
                    onChange={event => setSettings(current => ({ ...current, [field]: event.target.value }))}
                  />
                </label>
              ))}
            </div>
            <label className="cms-field">
              <span>Type</span>
              <select value={settings.font_choice} onChange={event => setSettings(current => ({ ...current, font_choice: event.target.value }))}>
                <option value="modern">Modern</option>
                <option value="classic">Classic</option>
                <option value="simple">Simple</option>
              </select>
            </label>
            <label className="cms-field">
              <span>Corners</span>
              <select value={settings.corner_style} onChange={event => setSettings(current => ({ ...current, corner_style: event.target.value }))}>
                <option value="sharp">Sharp</option>
                <option value="soft">Soft</option>
                <option value="round">Round</option>
              </select>
            </label>
            <button type="submit" className="btn-primary" disabled={savingSettings}>
              {savingSettings ? 'Saving...' : 'Save look'}
            </button>
          </form>
      )}
    </div>
  )
}
