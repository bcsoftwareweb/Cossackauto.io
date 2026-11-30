import React from 'react'
import { NavLink, Outlet } from 'react-router-dom'

export default function CustomerDashboard({
  user,
  profile,
  profileError,
  sessionMessage,
  sessionError,
  submitting,
  onSignOut,
}) {
  const displayName = profile?.full_name?.trim()

  return (
    <section className="customer-dashboard">
      <header className="cms-admin-header">
        <div>
          <p className="page-eyebrow">Your dashboard</p>
          <h1>{displayName || 'Your account'}</h1>
          <p>{user.email}</p>
        </div>
        <button type="button" className="btn-secondary" onClick={onSignOut} disabled={submitting}>
          {submitting ? 'Signing out...' : 'Sign out'}
        </button>
      </header>

      {profileError && <p className="account-message account-message--error" role="alert">{profileError}</p>}
      {sessionMessage && <p className="account-message" role="status">{sessionMessage}</p>}
      {sessionError && <p className="account-message account-message--error" role="alert">{sessionError}</p>}

      <div className="cms-dashboard-layout">
        <nav className="cms-sidebar" aria-label="Account">
          <NavLink to="/account/garage" className={({ isActive }) => (isActive ? 'is-active' : undefined)}>
            Garage
          </NavLink>
          <NavLink to="/account/invoices" className={({ isActive }) => (isActive ? 'is-active' : undefined)}>
            Invoices
          </NavLink>
        </nav>
        <div className="cms-dashboard-main">
          <Outlet context={{ user, profile }} />
        </div>
      </div>
    </section>
  )
}
