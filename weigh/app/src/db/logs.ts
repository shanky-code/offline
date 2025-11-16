import { of } from "rxjs"
import { v4 as uuid4 } from "uuid"
import { Database, Documents, DocumentTypes } from "./rx"

function created() {
  return Math.floor(Date.now() / 1000)
}

// Given a vehicle number, either finds an existing log or
// creates and returns one if that is possible.
export async function findPendingLog(db: Database, vehicle_number: string) {
  // Check if there is a log that is pending.
  // If there is, then, return that.
  // If there isn't,
  //   Check if the vehicle is rv
  //   If it is, then, create a record with weight_0 set
  //   If not, then, return an empty value

  const log = await db.logs
    .findOne({
      selector: {
        $and: [
          { vehicle_number },
          {
            $or: [
              { weight_1: { $exists: false } },
              { weight_1: null as never },
            ],
          },
        ],
      },
      sort: [{ created: "desc" }],
    })
    .exec()

  if (log) {
    return log.$
  }

  const rv = await db.registered_vehicles
    .findOne({
      selector: {
        vehicle_number,
      },
    })
    .exec()

  if (rv) {
    const log = await db.logs.insert({
      id: uuid4(),
      vehicle_number,
      weight_0: rv.base_weight,
      created: created(),
    })

    return log.$
  }

  return of(null)
}

// Create or update the log instance.
export async function createOrUpdateLog(
  db: Database,
  doc: Documents["logs"] | null,
  update: Partial<DocumentTypes["logs"]>,
) {
  const log = await db.logs.upsert({
    id: doc?.id ?? uuid4(),

    route: update.route ?? doc?.route,
    company: update.company ?? doc?.company,
    material: update.material ?? doc?.material,

    vehicle_number: update.vehicle_number ?? doc?.vehicle_number,
    weight_0: update.weight_0 ?? doc?.weight_0,
    weight_1: update.weight_1 ?? doc?.weight_1,

    created: doc?.created ?? created(),
  })

  return log.$
}
