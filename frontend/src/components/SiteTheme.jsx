import { useEffect } from 'react'
import { CORNER_SIZES, FONT_STACKS } from '../config/siteSettings'
import useSiteSettings from '../hooks/useSiteSettings'

export default function SiteTheme() {
  const settings = useSiteSettings()

  useEffect(() => {
    const root = document.documentElement
    const text = settings.text_color
    root.style.setProperty('--color-offwhite', settings.page_background_color)
    root.style.setProperty('--color-surface', settings.surface_color)
    root.style.setProperty('--color-charcoal', text)
    root.style.setProperty('--color-red', settings.header_accent_color)
    root.style.setProperty('--color-muted', `color-mix(in srgb, ${text} 62%, transparent)`)
    root.style.setProperty('--color-border', `color-mix(in srgb, ${text} 14%, transparent)`)
    root.style.setProperty('--color-border-hover', `color-mix(in srgb, ${text} 24%, transparent)`)
    root.style.setProperty('--footer-background', settings.footer_background_color)
    root.style.setProperty('--footer-text', settings.footer_text_color)
    root.style.setProperty('--button-text', settings.button_text_color)
    root.style.setProperty('--radius', CORNER_SIZES[settings.corner_style] || CORNER_SIZES.soft)
    root.style.setProperty('--site-font', FONT_STACKS[settings.font_choice] || FONT_STACKS.modern)
  }, [settings])

  return null
}
