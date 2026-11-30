export const DEFAULT_SITE_SETTINGS = {
  id: 1,
  site_name: 'Cossack Auto Solutions',
  logo_path: null,
  header_background_color: '#0f1113',
  header_text_color: '#efe7dd',
  header_accent_color: '#8e0f18',
  phone: '+13477994281',
  sms: '+13477994281',
  email: '',
  address: '',
  hours: 'Mon – Fri|8:00 AM – 6:00 PM\nSaturday|9:00 AM – 2:00 PM\nSunday|10:00 AM – 4:00 PM',
  tagline: 'Honest neighborhood auto repair — fair prices, quality work, and service you can trust.',
  book_label: 'Book now',
  page_background_color: '#efe7dd',
  surface_color: '#faf7f2',
  text_color: '#0f1113',
  footer_background_color: '#0f1113',
  footer_text_color: '#efe7dd',
  button_text_color: '#efe7dd',
  font_choice: 'modern',
  corner_style: 'soft',
}

export const FONT_STACKS = {
  modern: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
  classic: "Georgia, 'Iowan Old Style', 'Palatino Linotype', Palatino, serif",
  simple: 'Arial, Helvetica, sans-serif',
}

export const CORNER_SIZES = {
  sharp: '2px',
  soft: '10px',
  round: '18px',
}

export const COLOR_PRESETS = [
  {
    label: 'Current',
    page_background_color: '#efe7dd',
    surface_color: '#faf7f2',
    text_color: '#0f1113',
    header_background_color: '#0f1113',
    header_text_color: '#efe7dd',
    header_accent_color: '#8e0f18',
    footer_background_color: '#0f1113',
    footer_text_color: '#efe7dd',
    button_text_color: '#efe7dd',
  },
  {
    label: 'Clean',
    page_background_color: '#ffffff',
    surface_color: '#f4f4f5',
    text_color: '#18181b',
    header_background_color: '#18181b',
    header_text_color: '#ffffff',
    header_accent_color: '#b91c1c',
    footer_background_color: '#18181b',
    footer_text_color: '#ffffff',
    button_text_color: '#ffffff',
  },
  {
    label: 'Dark',
    page_background_color: '#121212',
    surface_color: '#1c1c1c',
    text_color: '#f5f5f4',
    header_background_color: '#0a0a0a',
    header_text_color: '#f5f5f4',
    header_accent_color: '#e11d48',
    footer_background_color: '#0a0a0a',
    footer_text_color: '#f5f5f4',
    button_text_color: '#ffffff',
  },
  {
    label: 'Navy',
    page_background_color: '#f3f6fb',
    surface_color: '#ffffff',
    text_color: '#0f172a',
    header_background_color: '#0f2744',
    header_text_color: '#f8fafc',
    header_accent_color: '#c2410c',
    footer_background_color: '#0f2744',
    footer_text_color: '#f8fafc',
    button_text_color: '#ffffff',
  },
]

export const SITE_HEADER_UPDATED_EVENT = 'site-header-settings-updated'
