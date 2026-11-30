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
