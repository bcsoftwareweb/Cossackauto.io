import { useEffect, useState } from 'react'
import { DEFAULT_SITE_SETTINGS, SITE_HEADER_UPDATED_EVENT } from '../config/siteSettings'
import { supabase } from '../utils/supabase'

export default function useSiteSettings() {
  const [settings, setSettings] = useState({ ...DEFAULT_SITE_SETTINGS })

  useEffect(() => {
    let active = true

    async function loadSettings() {
      try {
        const core = 'site_name, logo_path, header_background_color, header_text_color, header_accent_color'
        const business = `${core}, phone, sms, email, address, hours, tagline, book_label`
        const design = `${business}, page_background_color, surface_color, text_color, footer_background_color, footer_text_color, button_text_color, font_choice, corner_style`
        let result = await supabase.from('site_settings').select(design).eq('id', 1).maybeSingle()
        if (result.error) result = await supabase.from('site_settings').select(business).eq('id', 1).maybeSingle()
        if (result.error) result = await supabase.from('site_settings').select(core).eq('id', 1).maybeSingle()
        if (result.error) throw result.error
        if (active && result.data) setSettings({ ...DEFAULT_SITE_SETTINGS, ...result.data })
      } catch (error) {
        if (active) console.error('Loading site settings failed:', error)
      }
    }

    loadSettings()
    window.addEventListener(SITE_HEADER_UPDATED_EVENT, loadSettings)
    return () => {
      active = false
      window.removeEventListener(SITE_HEADER_UPDATED_EVENT, loadSettings)
    }
  }, [])

  return settings
}
