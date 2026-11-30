import React, { useEffect, useMemo, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { supabase } from '../utils/supabase'
import { formatVehicleDetails, formatVehicleTitle, garageSchemaMessage } from '../utils/garage'
import AppointmentReceipt from '../components/AppointmentReceipt'
import { INVOICE_COLUMNS, invoiceDocument } from '../utils/invoice'

export default function CustomerGarage() {
  const { user } = useOutletContext()
  const [openReceiptId, setOpenReceiptId] = useState(null)
  const [vehicles, setVehicles] = useState([])
  const [updates, setUpdates] = useState([])
  const [appointments, setAppointments] = useState([])
  const [invoices, setInvoices] = useState([])
  const [loading, setLoading] = useState(true)
  const [removingId, setRemovingId] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [formError, setFormError] = useState('')
  const [message, setMessage] = useState('')

  async function loadGarage() {
    setLoading(true)
    setLoadError('')
    try {
      const [vehiclesResult, updatesResult, appointmentsResult, invoicesResult] = await Promise.all([
        supabase
          .from('customer_vehicles')
          .select('id, year, make, model, nickname, created_at')
          .eq('owner_id', user.id)
          .order('created_at', { ascending: false }),
        supabase
          .from('vehicle_updates')
          .select('id, vehicle_id, title, body, created_at')
          .eq('is_published', true)
          .order('created_at', { ascending: false }),
        supabase
          .from('reservations')
          .select('id, vehicle_id, name, email, phone, vehicle, service, notes, created_at')
          .eq('owner_id', user.id)
          .order('created_at', { ascending: false }),
        supabase
          .from('invoices')
          .select(INVOICE_COLUMNS)
          .order('created_at', { ascending: false }),
      ])
      if (vehiclesResult.error) throw vehiclesResult.error
      if (updatesResult.error) throw updatesResult.error
      if (appointmentsResult.error) console.error('Loading appointments failed:', appointmentsResult.error)
      if (invoicesResult.error) console.error('Loading invoices failed:', invoicesResult.error)
      setVehicles(vehiclesResult.data ?? [])
      setUpdates(updatesResult.data ?? [])
      setAppointments(appointmentsResult.error ? [] : (appointmentsResult.data ?? []))
      setInvoices(invoicesResult.error ? [] : (invoicesResult.data ?? []))
    } catch (error) {
      console.error('Loading the garage failed:', error)
      setLoadError(garageSchemaMessage(error, 'Your garage could not be loaded.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadGarage()
  }, [user.id])

  const updatesByVehicle = useMemo(() => {
    const ownedIds = new Set(vehicles.map(vehicle => vehicle.id))
    const grouped = new Map()
    updates.forEach(update => {
      if (!ownedIds.has(update.vehicle_id)) return
      const list = grouped.get(update.vehicle_id) ?? []
      list.push(update)
      grouped.set(update.vehicle_id, list)
    })
    return grouped
  }, [updates, vehicles])

  const appointmentsByVehicle = useMemo(() => {
    const grouped = new Map()
    appointments.forEach(appointment => {
      if (!appointment.vehicle_id) return
      const list = grouped.get(appointment.vehicle_id) ?? []
      list.push(appointment)
      grouped.set(appointment.vehicle_id, list)
    })
    return grouped
  }, [appointments])

  const invoicesByReservation = useMemo(() => {
    const grouped = new Map()
    invoices.forEach(invoice => {
      if (!invoice.reservation_id) return
      const list = grouped.get(invoice.reservation_id) ?? []
      list.push(invoice)
      grouped.set(invoice.reservation_id, list)
    })
    return grouped
  }, [invoices])

  const updateCount = useMemo(
    () => Array.from(updatesByVehicle.values()).reduce((total, list) => total + list.length, 0),
    [updatesByVehicle]
  )

  async function removeVehicle(vehicle) {
    const label = formatVehicleTitle(vehicle)
    if (!window.confirm(`Remove ${label} from your garage? Shop updates for this vehicle will be removed too.`)) return

    setRemovingId(vehicle.id)
    setFormError('')
    setMessage('')
    try {
      const { error } = await supabase.from('customer_vehicles').delete().eq('id', vehicle.id)
      if (error) throw error
      setMessage(`${label} was removed.`)
      await loadGarage()
    } catch (error) {
      console.error('Removing a vehicle failed:', error)
      setFormError(garageSchemaMessage(error, 'The vehicle could not be removed.'))
    } finally {
      setRemovingId(null)
    }
  }

  return (
    <div className="garage-page">
      <div className="cms-manager-heading">
        <div>
          <h2>Garage</h2>
          <p>Cars from your appointments are listed here, with the shop&apos;s updates under each one. Your saved contact details stay on the account.</p>
        </div>
        {!loading && !loadError && (
          <span className="cms-review-pending-count">
            {updateCount} {updateCount === 1 ? 'update' : 'updates'}
          </span>
        )}
      </div>

      {loadError && <p className="account-message account-message--error" role="alert">{loadError}</p>}
      {formError && <p className="account-message account-message--error" role="alert">{formError}</p>}
      {message && <p className="account-message" role="status">{message}</p>}

      {loading ? (
        <p role="status">Loading your garage...</p>
      ) : loadError ? (
        <button type="button" className="btn-secondary" onClick={loadGarage}>Try again</button>
      ) : vehicles.length ? (
        <div className="garage-list">
          {vehicles.map(vehicle => {
            const vehicleUpdates = updatesByVehicle.get(vehicle.id) ?? []
            const vehicleAppointments = appointmentsByVehicle.get(vehicle.id) ?? []
            const nickname = (vehicle.nickname ?? '').trim()
            return (
              <article className="garage-car" key={vehicle.id}>
                <header className="garage-car-header">
                  <div>
                    <h3>{formatVehicleTitle(vehicle)}</h3>
                    {nickname && <p>{formatVehicleDetails(vehicle)}</p>}
                    <p className="garage-car-count">
                      {vehicleAppointments.length} {vehicleAppointments.length === 1 ? 'appointment' : 'appointments'}
                      {' · '}
                      {vehicleUpdates.length} {vehicleUpdates.length === 1 ? 'update' : 'updates'}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="cms-item-delete"
                    onClick={() => removeVehicle(vehicle)}
                    disabled={removingId === vehicle.id}
                  >
                    {removingId === vehicle.id ? 'Removing...' : 'Remove'}
                  </button>
                </header>
                {vehicleAppointments.length > 0 && (
                  <div className="garage-updates">
                    {vehicleAppointments.map(appointment => {
                      const appointmentInvoices = invoicesByReservation.get(appointment.id) ?? []
                      return (
                        <article className="garage-update" key={appointment.id}>
                          <p className="customer-update-date">{new Date(appointment.created_at).toLocaleDateString()}</p>
                          <h4>{appointment.service || 'Appointment request'}</h4>
                          {appointment.notes && <p>{appointment.notes}</p>}
                          {appointmentInvoices.map(invoice => (
                            <div key={invoice.id}>
                              <button
                                type="button"
                                className="btn-secondary receipt-open"
                                onClick={() => setOpenReceiptId(current => current === invoice.id ? null : invoice.id)}
                              >
                                {openReceiptId === invoice.id ? 'Hide receipt' : `Invoice ${invoice.invoice_number}`}
                              </button>
                              {openReceiptId === invoice.id && (
                                <AppointmentReceipt invoice={invoiceDocument(invoice)} />
                              )}
                            </div>
                          ))}
                        </article>
                      )
                    })}
                  </div>
                )}
                {vehicleUpdates.length ? (
                  <div className="garage-updates">
                    {vehicleUpdates.map(update => (
                      <article className="garage-update" key={update.id}>
                        <p className="customer-update-date">{new Date(update.created_at).toLocaleDateString()}</p>
                        <h4>{update.title}</h4>
                        <p>{update.body}</p>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="garage-empty-updates">The shop has not posted an update for this vehicle yet.</p>
                )}
              </article>
            )
          })}
        </div>
      ) : (
        <div className="cms-empty-state">
          <p>Your garage is empty. <Link to="/reservation">Book an appointment</Link> while you are signed in and the car is added here.</p>
        </div>
      )}
    </div>
  )
}
