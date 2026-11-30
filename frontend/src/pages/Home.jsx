import React from 'react'
import Hero from '../components/Hero'
import { SiteContentSections, useSiteSections } from '../components/SiteContent'

export default function Home() {
  const { sections, error } = useSiteSections('home')
  const hero = sections.find(section => section.section_type === 'hero')
  const secondary = sections.find(section => section.section_key === 'home-secondary-link')

  return (
    <>
      <Hero content={hero} secondary={secondary} error={error} />
      <SiteContentSections sections={sections} excludeKeys={['home-secondary-link']} />
    </>
  )
}
