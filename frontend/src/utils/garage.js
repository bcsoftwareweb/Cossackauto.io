import { supabase } from './supabase'

export async function findOrCreateVehicle(ownerId, vehicle) {
  const year = Number(vehicle.year)
  const make = vehicle.make.trim()
  const model = vehicle.model.trim()
  const { data, error } = await supabase
    .from('customer_vehicles')
    .select('id, year, make, model')
    .eq('owner_id', ownerId)
  if (error) throw error

  const match = (data ?? []).find(item =>
    Number(item.year) === year
    && item.make.trim().toLowerCase() === make.toLowerCase()
    && item.model.trim().toLowerCase() === model.toLowerCase()
  )
  if (match) return match.id

  const inserted = await supabase
    .from('customer_vehicles')
    .insert({ owner_id: ownerId, year, make, model, nickname: '' })
    .select('id')
    .single()
  if (inserted.error) throw inserted.error
  return inserted.data.id
}

export function formatVehicleTitle(vehicle) {
  const nickname = (vehicle?.nickname ?? '').trim()
  if (nickname) return nickname
  return [vehicle?.year, vehicle?.make, vehicle?.model].filter(Boolean).join(' ')
}

export function formatVehicleDetails(vehicle) {
  return [vehicle?.year, vehicle?.make, vehicle?.model].filter(Boolean).join(' ')
}

export function garageSchemaMessage(error, fallback) {
  const message = error?.message || ''
  if (/customer_vehicles|vehicle_updates|schema cache|does not exist/i.test(message)) {
    return 'Garage data is not available yet. Apply the latest schema.sql in the Supabase SQL Editor.'
  }
  return message || fallback
}
