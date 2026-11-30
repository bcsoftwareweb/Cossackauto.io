import React, { useEffect, useMemo, useState } from 'react'
import { supabase } from '../utils/supabase'
import { formatVehicleDetails, formatVehicleTitle, garageSchemaMessage } from '../utils/garage'

const CURRENT_YEAR = new Date().getFullYear()
const EMPTY_CAR = { year: '', make: '', model: '', nickname: '' }
const EMPTY_UPDATE = { title: '', body: '', is_published: true }

export default function GarageManager() {
  const [customers, setCustomers] = useState([])
  const [vehicles, setVehicles] = useState([])
  const [updates, setUpdates] = useState([])
  const [customerId, setCustomerId] = useState('')
  const [vehicleId, setVehicleId] = useState('')
  const [carForm, setCarForm] = useState(EMPTY_CAR)
  const [updateForm, setUpdateForm] = useState(EMPTY_UPDATE)
  const [loading, setLoading] = useState(true)
  const [savingCar, setSavingCar] = useState(false)
  const [savingUpdate, setSavingUpdate] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [formError, setFormError] = useState('')
  const [message, setMessage] = useState('')

  async function loadGarage() {
    setLoading(true)
    setLoadError('')
    try {
      const [customersResult, vehiclesResult, updatesResult] = await Promise.all([
        supabase.rpc('admin_list_customers'),
        supabase
          .from('customer_vehicles')
          .select('id, owner_id, year, make, model, nickname, created_at')
          .order('created_at', { ascending: false }),
        supabase
          .from('vehicle_updates')
          .select('id, vehicle_id, title, body, is_published, created_at')
          .order('created_at', { ascending: false }),
      ])
      if (customersResult.error) throw customersResult.error
      if (vehiclesResult.error) throw vehiclesResult.error
      if (updatesResult.error) throw updatesResult.error
      setCustomers(customersResult.data ?? [])
      setVehicles(vehiclesResult.data ?? [])
      setUpdates(updatesResult.data ?? [])
    } catch (error) {
      console.error('Loading garages failed:', error)
      setLoadError(garageSchemaMessage(error, 'Customer garages could not be loaded.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadGarage() }, [])

  const customerVehicles = useMemo(
    () => vehicles.filter(vehicle => vehicle.owner_id === customerId),
    [vehicles, customerId]
  )

  const selectedUpdates = useMemo(
    () => updates.filter(update => update.vehicle_id === vehicleId),
    [updates, vehicleId]
  )

  function chooseCustomer(nextCustomerId) {
    setCustomerId(nextCustomerId)
    setVehicleId('')
    setFormError('')
    setMessage('')
  }

  async function addVehicle(event) {
    event.preventDefault()
    const year = Number(carForm.year)
    if (!customerId) {
      setFormError('Choose a customer first.')
      return
    }
    if (!Number.isInteger(year) || year < 1985 || year > CURRENT_YEAR) {
      setFormError(`Enter a year between 1985 and ${CURRENT_YEAR}.`)
      return
    }

    setSavingCar(true)
    setFormError('')
    setMessage('')
    try {
      const { data, error } = await supabase
        .from('customer_vehicles')
        .insert({
          owner_id: customerId,
          year,
          make: carForm.make.trim(),
          model: carForm.model.trim(),
          nickname: carForm.nickname.trim(),
        })
        .select('id')
        .single()
      if (error) throw error
      setCarForm(EMPTY_CAR)
      setVehicleId(data.id)
      setMessage('Vehicle added to this customer\'s garage.')
      await loadGarage()
    } catch (error) {
      console.error('Adding a customer vehicle failed:', error)
      setFormError(garageSchemaMessage(error, 'The vehicle could not be added.'))
    } finally {
      setSavingCar(false)
    }
  }

  async function removeVehicle(vehicle) {
    if (!window.confirm(`Remove ${formatVehicleTitle(vehicle)} and its updates?`)) return
    setFormError('')
    setMessage('')
    try {
      const { error } = await supabase.from('customer_vehicles').delete().eq('id', vehicle.id)
      if (error) throw error
      if (vehicleId === vehicle.id) setVehicleId('')
      setMessage('Vehicle removed.')
      await loadGarage()
    } catch (error) {
      console.error('Removing a customer vehicle failed:', error)
      setFormError(garageSchemaMessage(error, 'The vehicle could not be removed.'))
    }
  }

  async function postUpdate(event) {
    event.preventDefault()
    if (!vehicleId) {
      setFormError('Choose a vehicle before posting an update.')
      return
    }

    setSavingUpdate(true)
    setFormError('')
    setMessage('')
    try {
      const { error } = await supabase.from('vehicle_updates').insert({
        vehicle_id: vehicleId,
        title: updateForm.title.trim(),
        body: updateForm.body.trim(),
        is_published: Boolean(updateForm.is_published),
      })
      if (error) throw error
      setUpdateForm(EMPTY_UPDATE)
      setMessage(updateForm.is_published ? 'Update posted to the customer garage.' : 'Draft saved.')
      await loadGarage()
    } catch (error) {
      console.error('Posting a vehicle update failed:', error)
      setFormError(garageSchemaMessage(error, 'The update could not be posted.'))
    } finally {
      setSavingUpdate(false)
    }
  }

  async function deleteUpdate(update) {
    if (!window.confirm(`Delete "${update.title}"?`)) return
    setFormError('')
    setMessage('')
    try {
      const { error } = await supabase.from('vehicle_updates').delete().eq('id', update.id)
      if (error) throw error
      setMessage('Update deleted.')
      await loadGarage()
    } catch (error) {
      console.error('Deleting a vehicle update failed:', error)
      setFormError(garageSchemaMessage(error, 'The update could not be deleted.'))
    }
  }

  return (
    <div className="cms-manager">
      <div className="cms-manager-heading">
        <div>
          <h2>Customer garages</h2>
          <p>Add a customer&apos;s vehicles, then post the shop updates they see under each car.</p>
        </div>
      </div>

      {loadError && <p className="account-message account-message--error" role="alert">{loadError}</p>}
      {formError && <p className="account-message account-message--error" role="alert">{formError}</p>}
      {message && <p className="account-message" role="status">{message}</p>}

      {loading ? (
        <p role="status">Loading garages...</p>
      ) : loadError ? (
        <button type="button" className="btn-secondary" onClick={loadGarage}>Try again</button>
      ) : (
        <div className="garage-admin-layout">
          <div className="cms-editor-card">
            <h3>Customer</h3>
            <label className="cms-field">
              <span>Account</span>
              <select value={customerId} onChange={event => chooseCustomer(event.target.value)}>
                <option value="">Choose a customer</option>
                {customers.map(customer => (
                  <option value={customer.id} key={customer.id}>
                    {customer.full_name || 'Name not provided'}{customer.email ? ` · ${customer.email}` : ''}
                  </option>
                ))}
              </select>
            </label>

            {customerId && (
              <>
                <div className="cms-item-list" aria-label="Customer vehicles">
                  {customerVehicles.length ? customerVehicles.map(vehicle => (
                    <article className={`cms-item ${vehicleId === vehicle.id ? 'is-selected' : ''}`} key={vehicle.id}>
                      <button type="button" className="cms-item-select" onClick={() => setVehicleId(vehicle.id)}>
                        <span className="cms-item-title">{formatVehicleTitle(vehicle)}</span>
                        <span className="cms-item-meta">{formatVehicleDetails(vehicle)}</span>
                      </button>
                      <button type="button" className="cms-item-delete" onClick={() => removeVehicle(vehicle)}>Remove</button>
                    </article>
                  )) : (
                    <p>This customer has no vehicles yet.</p>
                  )}
                </div>

                <form className="garage-admin-form" onSubmit={addVehicle}>
                  <h3>Add a vehicle</h3>
                  <div className="garage-add-grid">
                    <label className="cms-field">
                      <span>Year</span>
                      <input value={carForm.year} onChange={event => setCarForm(current => ({ ...current, year: event.target.value }))} inputMode="numeric" required />
                    </label>
                    <label className="cms-field">
                      <span>Make</span>
                      <input value={carForm.make} onChange={event => setCarForm(current => ({ ...current, make: event.target.value }))} maxLength={60} required />
                    </label>
                    <label className="cms-field">
                      <span>Model</span>
                      <input value={carForm.model} onChange={event => setCarForm(current => ({ ...current, model: event.target.value }))} maxLength={60} required />
                    </label>
                  </div>
                  <label className="cms-field">
                    <span>Nickname</span>
                    <input value={carForm.nickname} onChange={event => setCarForm(current => ({ ...current, nickname: event.target.value }))} maxLength={60} />
                  </label>
                  <button type="submit" className="btn-primary" disabled={savingCar}>
                    {savingCar ? 'Adding...' : 'Add vehicle'}
                  </button>
                </form>
              </>
            )}
          </div>

          <form className="cms-editor-card" onSubmit={postUpdate}>
            <h3>Car update</h3>
            <p className="cms-field-hint">
              {vehicleId
                ? 'This update appears under the selected vehicle in the customer garage.'
                : 'Select a vehicle to post an update for that car.'}
            </p>
            <label className="cms-field">
              <span>Title</span>
              <input
                value={updateForm.title}
                onChange={event => setUpdateForm(current => ({ ...current, title: event.target.value }))}
                maxLength={140}
                required
              />
            </label>
            <label className="cms-field">
              <span>Update</span>
              <textarea
                value={updateForm.body}
                onChange={event => setUpdateForm(current => ({ ...current, body: event.target.value }))}
                maxLength={4000}
                rows={6}
                required
              />
            </label>
            <label className="cms-checkbox-field">
              <input
                type="checkbox"
                checked={updateForm.is_published}
                onChange={event => setUpdateForm(current => ({ ...current, is_published: event.target.checked }))}
              />
              <span>Show in the customer garage</span>
            </label>
            <button type="submit" className="btn-primary" disabled={savingUpdate || !vehicleId}>
              {savingUpdate ? 'Saving...' : 'Post update'}
            </button>

            {vehicleId && (
              <div className="cms-item-list" aria-label="Updates for the selected vehicle">
                {selectedUpdates.length ? selectedUpdates.map(update => (
                  <article className="cms-item" key={update.id}>
                    <div className="cms-item-select">
                      <span className="cms-item-title">{update.title}</span>
                      <span className="cms-item-meta">{update.is_published ? 'Visible' : 'Draft'}</span>
                    </div>
                    <button type="button" className="cms-item-delete" onClick={() => deleteUpdate(update)}>Delete</button>
                  </article>
                )) : (
                  <p>No updates for this vehicle yet.</p>
                )}
              </div>
            )}
          </form>
        </div>
      )}
    </div>
  )
}
