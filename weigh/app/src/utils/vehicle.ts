// The implementation should match
// utils.vehicle.normalize_vehicle_number in the backend.
export function normalize_vehicle_number(no: string): string {
  no = no.trim().toUpperCase()

  no = no.replace(/#/g, "")
  no = no.replace(/-/g, "")
  no = no.replace(/_/g, "")
  no = no.replace(/ /g, "")
  no = no.replace(/\//g, "")

  return no
}
