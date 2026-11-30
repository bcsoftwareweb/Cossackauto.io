import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { logo, logoFallback } from '../config/brand'
import { SITE_HEADER_UPDATED_EVENT } from '../config/siteSettings'
import { getSafeContentUrl, getSiteImageUrl } from './SiteContent'
import useSiteSettings from '../hooks/useSiteSettings'
import CONTACT from '../config/contact'
import { supabase } from '../utils/supabase'

const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/about', label: 'About' },
  { to: '/services', label: 'Services' },
  { to: '/reviews', label: 'Reviews' },
  { to: '/reservation', label: 'Reservation' },
]

const BUILTIN_PAGE_PATHS = {
  home: '/',
  about: '/about',
  services: '/services',
  reviews: '/reviews',
  reservation: '/reservation',
}

function footerTarget(item) {
  if (item.page_slug) return BUILTIN_PAGE_PATHS[item.page_slug] ?? `/pages/${encodeURIComponent(item.page_slug)}`
  return getSafeContentUrl(item.href)
}

function parseHours(value) {
  return String(value || '')
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean)
    .map(line => {
      const parts = line.split('|')
      if (parts.length < 2) return { day: line, time: '' }
      return { day: parts[0].trim(), time: parts.slice(1).join('|').trim() }
    })
}

function formatPhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '')
  if (digits.length === 11 && digits.startsWith('1')) {
    return `(${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`
  }
  if (digits.length === 10) {
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`
  }
  return raw
}

export default function Footer() {
  const siteSettings = useSiteSettings()
  const [navLinks, setNavLinks] = useState(NAV_LINKS)
  const logoUrl = getSiteImageUrl(siteSettings.logo_path) || logo
  const phone = siteSettings.phone ?? CONTACT.phone
  const email = siteSettings.email ?? CONTACT.email
  const phoneDisplay = phone ? formatPhone(phone) : null
  const phoneHref = phone ? `tel:${phone}` : '/reservation'
  const emailHref = email ? `mailto:${email}` : '/reservation'
  const hours = parseHours(siteSettings.hours)

  useEffect(() => {
    let active = true

    async function loadNavigation() {
      try {
        const { data, error } = await supabase
          .from('site_navigation')
          .select('id, label, page_slug, href')
          .eq('is_published', true)
          .order('sort_order', { ascending: true })
        if (error) throw error
        if (!active) return
        const links = (data ?? [])
          .map(item => ({ to: footerTarget(item), label: item.label, external: Boolean(item.href) }))
          .filter(item => item.to)
        if (links.length) setNavLinks(links)
      } catch (error) {
        if (active) console.error('Loading footer navigation failed:', error)
      }
    }

    loadNavigation()
    window.addEventListener(SITE_HEADER_UPDATED_EVENT, loadNavigation)
    return () => {
      active = false
      window.removeEventListener(SITE_HEADER_UPDATED_EVENT, loadNavigation)
    }
  }, [])

  return (
    <footer className="site-footer w-full">
      <div className="footer-inner max-w-6xl mx-auto px-5 sm:px-8">
        <div className="footer-grid">
          <div className="footer-brand">
            <Link to="/" className="footer-logo">
              <img
                src={logoUrl}
                alt={siteSettings.site_name}
                onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = logoFallback }}
              />
              <span>{siteSettings.site_name}</span>
            </Link>
            {siteSettings.tagline && <p className="footer-tagline">{siteSettings.tagline}</p>}
          </div>

          <div className="footer-col">
            <h2 className="footer-heading">Quick links</h2>
            <ul className="footer-links">
              {navLinks.map((item) => (
                <li key={`${item.label}-${item.to}`}>
                  {item.external
                    ? <a href={item.to} target="_blank" rel="noreferrer">{item.label}</a>
                    : <Link to={item.to}>{item.label}</Link>}
                </li>
              ))}
            </ul>
          </div>

          <div className="footer-col">
            <h2 className="footer-heading">Contact</h2>
            <ul className="footer-contact">
              {phoneDisplay && (
                <li>
                  <span className="footer-contact-label">Phone</span>
                  {phoneHref.startsWith('tel:')
                    ? <a href={phoneHref}>{phoneDisplay}</a>
                    : <Link to={phoneHref}>{phoneDisplay}</Link>}
                </li>
              )}
              {siteSettings.address && (
                <li>
                  <span className="footer-contact-label">Address</span>
                  <span>{siteSettings.address}</span>
                </li>
              )}
              {email ? (
                <li>
                  <span className="footer-contact-label">Email</span>
                  <a href={emailHref}>{email}</a>
                </li>
              ) : (
                <li>
                  <span className="footer-contact-label">Email</span>
                  <Link to="/reservation">Request via reservation form</Link>
                </li>
              )}
              <li>
                <span className="footer-contact-label">Appointments</span>
                <Link to="/reservation" className="footer-cta-link">Book online</Link>
              </li>
            </ul>
          </div>

          <div className="footer-col footer-hours-col">
            <h2 className="footer-heading">Hours</h2>
            <ul className="footer-hours">
              {hours.map(row => (
                <li key={`${row.day}-${row.time}`}>
                  <span>{row.day}</span>
                  {row.time && <span>{row.time}</span>}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="footer-bottom">
          <p className="footer-copy">© {new Date().getFullYear()} {siteSettings.site_name}. All rights reserved.</p>
        </div>
      </div>
    </footer>
  )
}
