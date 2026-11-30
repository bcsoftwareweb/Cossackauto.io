import React, { useEffect, useState } from 'react'
import AdminDashboard from './AdminDashboard'
import CustomerDashboard from './CustomerDashboard'
import { supabase } from '../utils/supabase'

const initialForm = { fullName: '', email: '', password: '', confirmPassword: '' }

export default function Account() {
  const [mode, setMode] = useState('signin')
  const [form, setForm] = useState(initialForm)
  const [feedback, setFeedback] = useState({ message: '', error: '' })
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loadingSession, setLoadingSession] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [sessionMessage, setSessionMessage] = useState('')
  const [sessionError, setSessionError] = useState('')
  const [profileError, setProfileError] = useState('')
  const [settingsName, setSettingsName] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [settingsMessage, setSettingsMessage] = useState('')
  const [settingsError, setSettingsError] = useState('')
  const [settingsView, setSettingsView] = useState(() => sessionStorage.getItem('admin-settings-view') || 'menu')

  useEffect(() => {
    let active = true

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return
      if (error) {
        console.error('Loading the authentication session failed:', error)
        setSessionError(error.message)
      } else {
        setUser(data.session?.user ?? null)
      }
      setLoadingSession(false)
    }).catch(error => {
      if (!active) return
      console.error('Loading the authentication session failed:', error)
      setSessionError(error.message || 'Your account session could not be loaded.')
      setLoadingSession(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setUser(session?.user ?? null)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!user) {
      setProfile(null)
      setProfileError('')
      return
    }

    let active = true

    async function loadProfile() {
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('full_name, role')
          .eq('id', user.id)
          .maybeSingle()

        if (error) throw error
        if (!active) return
        if (!data) {
          setProfileError('No account profile was found. Ask the site owner to apply the latest database schema.')
          return
        }

        setProfile(data)
        setSettingsName(data.full_name || '')
        setProfileError('')
      } catch (error) {
        if (!active) return
        console.error('Loading the account profile failed:', error)
        setProfileError(error.message || 'Account details could not be loaded.')
      }
    }

    loadProfile()
    return () => { active = false }
  }, [user])

  function updateForm(field, value) {
    setForm(current => ({ ...current, [field]: value }))
  }

  function changeMode(nextMode) {
    setMode(nextMode)
    setFeedback({ message: '', error: '' })
  }

  async function onSubmit(event) {
    event.preventDefault()
    if (mode === 'signup' && form.password !== form.confirmPassword) {
      setFeedback({ message: '', error: 'Passwords do not match.' })
      return
    }

    setSubmitting(true)
    setSessionMessage('')
    setSessionError('')
    setFeedback({ message: '', error: '' })

    try {
      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: form.email.trim(),
          password: form.password,
          options: { data: { full_name: form.fullName.trim() } },
        })
        if (error) throw error
        if (!data.user) throw new Error('Sign-up did not return an account. Please try again.')

        if (data.session) {
          setUser(data.user)
          setSessionMessage('Your account has been created.')
        } else {
          setFeedback({
            message: 'If this email can be registered, a confirmation link will be sent. Check your inbox to finish creating your account.',
            error: '',
          })
        }
        setForm(current => ({ ...current, password: '', confirmPassword: '' }))
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: form.email.trim(),
          password: form.password,
        })
        if (error) throw error
        if (!data.user) throw new Error('Sign-in did not return an account. Please try again.')

        setUser(data.user)
        setSessionMessage('You are signed in.')
        setForm(current => ({ ...current, password: '' }))
      }
    } catch (error) {
      console.error('Account request failed:', error)
      setFeedback({ message: '', error: error.message || 'The account request failed. Please try again.' })
    } finally {
      setSubmitting(false)
    }
  }

  async function onSignOut() {
    setSubmitting(true)
    setSessionMessage('')
    setSessionError('')
    try {
      const { error } = await supabase.auth.signOut()
      if (error) throw error
      setUser(null)
      setProfile(null)
      setSessionMessage('You are signed out.')
    } catch (error) {
      console.error('Signing out failed:', error)
      setSessionError(error.message || 'Sign-out failed. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  function openSettings(view) {
    setSettingsView(view)
    sessionStorage.setItem('admin-settings-view', view)
    setSettingsMessage('')
    setSettingsError('')
  }

  async function saveName(event) {
    event.preventDefault()
    setSubmitting(true)
    setSettingsMessage('')
    setSettingsError('')
    try {
      const fullName = settingsName.trim()
      const { error } = await supabase.from('profiles').update({ full_name: fullName }).eq('id', user.id)
      if (error) throw error
      setProfile(current => ({ ...current, full_name: fullName }))
      setSettingsMessage('Your name was saved.')
    } catch (error) {
      console.error('Saving the account name failed:', error)
      setSettingsError(error.message || 'The name could not be saved.')
    } finally {
      setSubmitting(false)
    }
  }

  async function savePassword(event) {
    event.preventDefault()
    setSettingsMessage('')
    setSettingsError('')
    if (newPassword.length < 6) {
      setSettingsError('Use a password of at least 6 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      setSettingsError('The new passwords do not match.')
      return
    }
    setSubmitting(true)
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword })
      if (error) throw error
      setNewPassword('')
      setConfirmPassword('')
      setSettingsMessage('Your password was updated.')
    } catch (error) {
      console.error('Updating the password failed:', error)
      setSettingsError(error.message || 'The password could not be updated.')
    } finally {
      setSubmitting(false)
    }
  }

  if (!loadingSession && user && profile?.role === 'admin') {
    if (settingsView === 'content') {
      return <AdminDashboard user={user} mode="content" onBack={() => openSettings('menu')} />
    }

    return (
      <section className="account-section">
        <header className="account-page-header">
          <p className="page-eyebrow">Account</p>
          <h1>{settingsView === 'profile' ? 'Profile' : settingsView === 'password' ? 'Password' : 'Settings'}</h1>
          <p>{user.email}</p>
        </header>
        {settingsMessage && <p className="account-message" role="status">{settingsMessage}</p>}
        {settingsError && <p className="account-message account-message--error" role="alert">{settingsError}</p>}
        {settingsView === 'menu' ? (
          <nav className="account-card account-card--admin account-card--menu" aria-label="Settings">
            <button type="button" onClick={() => openSettings('profile')}>
              <span>
                <strong>Profile</strong>
                <small>Name and email on this account</small>
              </span>
              <span className="account-settings-chevron" aria-hidden="true">›</span>
            </button>
            <button type="button" onClick={() => openSettings('password')}>
              <span>
                <strong>Password</strong>
                <small>Change how you sign in</small>
              </span>
              <span className="account-settings-chevron" aria-hidden="true">›</span>
            </button>
            <button type="button" onClick={() => openSettings('content')}>
              <span>
                <strong>Content Management</strong>
                <small>Pages, look, and the words on the site</small>
              </span>
              <span className="account-settings-chevron" aria-hidden="true">›</span>
            </button>
          </nav>
        ) : (
          <article className="account-card account-card--admin">
            <button type="button" className="btn-secondary account-settings-back" onClick={() => openSettings('menu')}>
              Back to settings
            </button>
            {settingsView === 'profile' && (
              <form className="account-settings-form" onSubmit={saveName}>
                <label className="cms-field">
                  <span>Name</span>
                  <input value={settingsName} onChange={event => setSettingsName(event.target.value)} autoComplete="name" maxLength={120} />
                </label>
                <label className="cms-field">
                  <span>Email</span>
                  <input value={user.email || ''} readOnly />
                </label>
                <button type="submit" className="btn-primary" disabled={submitting}>Save name</button>
              </form>
            )}
            {settingsView === 'password' && (
              <form className="account-settings-form" onSubmit={savePassword}>
                <label className="cms-field">
                  <span>New password</span>
                  <input type="password" value={newPassword} onChange={event => setNewPassword(event.target.value)} autoComplete="new-password" />
                </label>
                <label className="cms-field">
                  <span>Confirm new password</span>
                  <input type="password" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} autoComplete="new-password" />
                </label>
                <button type="submit" className="btn-secondary" disabled={submitting}>Update password</button>
              </form>
            )}
          </article>
        )}
        {settingsView === 'menu' && (
          <button type="button" className="btn-secondary account-settings-signout" onClick={onSignOut} disabled={submitting}>
            {submitting ? 'Signing out...' : 'Sign out'}
          </button>
        )}
      </section>
    )
  }

  if (!loadingSession && user && !profile && !profileError) {
    return (
      <section className="customer-dashboard">
        <p role="status">Loading your account...</p>
      </section>
    )
  }

  if (!loadingSession && user) {
    return (
      <CustomerDashboard
        user={user}
        profile={profile}
        profileError={profileError}
        sessionMessage={sessionMessage}
        sessionError={sessionError}
        submitting={submitting}
        onSignOut={onSignOut}
      />
    )
  }

  return (
    <section className="account-section">
      <header className="account-page-header">
        <p className="page-eyebrow">Account access</p>
        <h1>Sign in or sign up</h1>
        <p className="account-benefit">An account keeps your vehicles, contact details, and shop updates so you do not re-enter them for every appointment. Booking as a guest still works.</p>
      </header>

      {loadingSession ? (
        <p role="status">Checking your account...</p>
      ) : (
        <article className="account-card">
          {sessionError && <p className="account-message account-message--error" role="alert">{sessionError}</p>}
          {sessionMessage && <p className="account-message" role="status">{sessionMessage}</p>}
          <div className="account-mode-toggle" role="group" aria-label="Account action">
            <button
              type="button"
              aria-pressed={mode === 'signin'}
              className={mode === 'signin' ? 'is-active' : ''}
              onClick={() => changeMode('signin')}
            >
              Sign in
            </button>
            <button
              type="button"
              aria-pressed={mode === 'signup'}
              className={mode === 'signup' ? 'is-active' : ''}
              onClick={() => changeMode('signup')}
            >
              Sign up
            </button>
          </div>
          <form className="account-form" onSubmit={onSubmit}>
            {mode === 'signup' && (
              <label className="account-field">
                <span>Full name</span>
                <input
                  type="text"
                  name="customer-name"
                  autoComplete="name"
                  value={form.fullName}
                  onChange={event => updateForm('fullName', event.target.value)}
                  maxLength={120}
                  required
                />
              </label>
            )}
            <label className="account-field">
              <span>Email</span>
              <input
                type="email"
                name="customer-email"
                autoComplete="email"
                value={form.email}
                onChange={event => updateForm('email', event.target.value)}
                required
              />
            </label>
            <label className="account-field">
              <span>Password</span>
              <input
                type="password"
                name="customer-password"
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                value={form.password}
                onChange={event => updateForm('password', event.target.value)}
                minLength={mode === 'signup' ? 8 : undefined}
                required
              />
              {mode === 'signup' && <span className="account-hint">Use at least 8 characters.</span>}
            </label>
            {mode === 'signup' && (
              <label className="account-field">
                <span>Confirm password</span>
                <input
                  type="password"
                  name="customer-confirm-password"
                  autoComplete="new-password"
                  value={form.confirmPassword}
                  onChange={event => updateForm('confirmPassword', event.target.value)}
                  minLength={8}
                  required
                />
              </label>
            )}
            {feedback.message && <p className="account-message" role="status">{feedback.message}</p>}
            {feedback.error && <p className="account-message account-message--error" role="alert">{feedback.error}</p>}
            <button type="submit" className="btn-primary account-submit" disabled={submitting}>
              {submitting ? 'Please wait...' : mode === 'signup' ? 'Create account' : 'Sign in'}
            </button>
          </form>
        </article>
      )}
    </section>
  )
}
