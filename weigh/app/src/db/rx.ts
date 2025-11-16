import {
  addRxPlugin,
  createRxDatabase,
  ExtractDocumentTypeFromTypedRxJsonSchema,
  RxCollection,
  RxConflictHandler,
  RxDatabase,
  RxDocument,
  RxJsonSchema,
  toTypedRxJsonSchema,
} from "rxdb"
import { RxDBDevModePlugin } from "rxdb/plugins/dev-mode"
import { replicateRxCollection } from "rxdb/plugins/replication"
import { getRxStorageMemory } from "rxdb/plugins/storage-memory"
import { deepEqual } from "rxdb/plugins/utils"
import { wrappedValidateAjvStorage } from "rxdb/plugins/validate-ajv"
import { interval, map } from "rxjs"
import {
  Checkpoint,
  pullLogs,
  pullOptions,
  pullRegisteredVehicles,
  pushLogs,
} from "../api"
import { log } from "../utils/log"

// Setup rxdb.
export async function setup(name: string) {
  if (import.meta.env.DEV) {
    addRxPlugin(RxDBDevModePlugin)
  }

  log("setting up rxdb")
  const db: Database = await createRxDatabase({
    name,
    storage: wrappedValidateAjvStorage({
      storage: getRxStorageMemory(),
    }),
    // In production, it should be,
    // storage: getRxStorageDexie(),
  })

  log("setting up collections")
  const collections: Collections = await db.addCollections({
    registered_vehicles: {
      schema: schemas.registered_vehicles,
    } as const,

    opts: {
      schema: schemas.opts,
    } as const,

    logs: {
      schema: schemas.logs,
      conflictHandler: {
        isEqual: (a, b) => {
          return deepEqual(a, b)
        },
        resolve: async (i) => {
          return {
            ...i.realMasterState,
            // After the creation of an instance, the only piece of critical
            // information that might be on local but missing in remote is
            // weight_1. Other than that, we can trust the remote document
            // completely.
            weight_1:
              i.realMasterState.weight_1 ?? i.newDocumentState?.weight_1,
          }
        },
      } satisfies RxConflictHandler<DocumentTypes["logs"]>,
    } as const,

    // The keys should match the keys on the schema. This allows us to use the same
    // addressing system. Schemas however have to live separtely so we can export types.
  } satisfies { [key in keyof typeof schemas]: unknown })

  const replication = {
    // TODO: Handle deletions.
    registered_vehicles: replicateRxCollection({
      replicationIdentifier: `${name}-replicate-rv`,
      collection: collections.registered_vehicles,
      pull: {
        handler: async (checkpoint: Checkpoint | undefined, batch_size) => {
          log("pulling rv", checkpoint)
          const pull = await pullRegisteredVehicles({
            query: {
              batch_size,
            },
            body: checkpoint ?? null,
            throwOnError: true,
          })

          log("+ pulling rv complete", pull.data.checkpoint ?? null)
          return {
            documents: pull.data.documents.map((i) => ({
              id: i.id.toString(),

              vehicle_number: i.vehicle_number,
              base_weight: i.base_weight,

              _deleted: false,
            })),
            checkpoint: pull.data.checkpoint ?? null,
          }
        },
        // In django, we don't have a streaming pull mechanism. Therefore, we will
        // just pull every few seconds.
        stream$: interval(15_000).pipe(map(() => "RESYNC")),
      },
      autoStart: true,
    }),

    options: replicateRxCollection({
      replicationIdentifier: `${name}-replicate-options`,
      collection: collections.opts,
      pull: {
        // TODO: Handle deletions.
        handler: async (checkpoint: Checkpoint | undefined, batch_size) => {
          log("pulling options", checkpoint)
          const pull = await pullOptions({
            query: {
              batch_size,
            },
            body: checkpoint ?? null,
            throwOnError: true,
          })

          log("+pulling options complete", pull.data.checkpoint ?? null)
          return {
            documents: pull.data.documents.map((i) => ({
              id: i.id.toString(),

              name: i.name,
              type: i.type,

              _deleted: false,
            })),
            checkpoint: pull.data.checkpoint ?? null,
          }
        },
        // In django, we don't have a streaming pull mechanism. Therefore, we will
        // just pull every few seconds.
        stream$: interval(5 * 1000).pipe(map(() => "RESYNC")),
      },
      autoStart: true,
    }),

    logs: replicateRxCollection({
      replicationIdentifier: `${name}-replicate-logs`,
      collection: collections.logs,
      pull: {
        // TODO: Handle deletions.
        handler: async (checkpoint: Checkpoint | undefined, batch_size) => {
          log("pulling logs", checkpoint)
          const pull = await pullLogs({
            query: {
              batch_size,
            },
            body: checkpoint ?? null,
            throwOnError: true,
          })

          log("+pulling logs complete", pull.data.checkpoint ?? null)
          return {
            documents: pull.data.documents.map((i) => ({
              id: i.id,
              created: i.created,

              route: i.route ?? undefined,
              company: i.company ?? undefined,
              material: i.material ?? undefined,

              vehicle_number: i.vehicle_number,
              weight_0: i.weight_0,
              weight_1: i.weight_1 ?? undefined,

              _deleted: false,
            })),
            checkpoint: pull.data.checkpoint ?? null,
          }
        },
        // In django, we don't have a streaming pull mechanism. Therefore, we will
        // just pull every few seconds.
        stream$: interval(30 * 1000).pipe(map(() => "RESYNC")),
      },
      push: {
        // TODO: Handle deletions.
        handler: async (items) => {
          log("pushing logs")
          const conflicts = await pushLogs({
            body: items.map((i) => ({
              assumedMasterState: i.assumedMasterState ?? null,
              newDocumentState: i.newDocumentState,
            })),
            throwOnError: true,
          })

          log("+pushing logs complete")
          return conflicts.data.map((i) => ({
            id: i.id,
            created: i.created,

            route: i.route ?? undefined,
            company: i.company ?? undefined,
            material: i.material ?? undefined,

            vehicle_number: i.vehicle_number,
            weight_0: i.weight_0,
            weight_1: i.weight_1 ?? undefined,

            _deleted: false,
          }))
        },
      },
      autoStart: true,
    }),
  } as const

  return {
    db,
    collections,
    replication,
  }
}

const schemas = {
  registered_vehicles: {
    version: 0,
    title: "registered_vehicles",
    description: "A registered vehicle.",
    primaryKey: "id",
    type: "object",
    properties: {
      id: {
        type: "string",
        maxLength: 8,
      },
      vehicle_number: {
        type: "string",
        maxLength: 32,
      },
      base_weight: {
        type: "string",
      },
    },
    required: ["id", "vehicle_number", "base_weight"],
    indexes: ["vehicle_number"],
  } as const satisfies RxJsonSchema<never>,

  opts: {
    version: 0,
    title: "options",
    description: "The field options available for this facility.",
    primaryKey: "id",
    type: "object",
    properties: {
      id: {
        type: "string",
        maxLength: 8,
      },
      name: {
        type: "string",
        maxLength: 128,
      },
      type: {
        type: "string",
        maxLength: 16,
      },
    },
    required: ["id", "name", "type"],
    indexes: ["type"],
  } as const satisfies RxJsonSchema<never>,

  logs: {
    version: 0,
    title: "logs",
    description: "The logs on the device.",
    primaryKey: "id",
    type: "object",
    properties: {
      id: {
        type: "string",
        maxLength: 36,
      },
      vehicle_number: {
        type: "string",
        maxLength: 32,
      },
      material: {
        type: "string",
      },
      route: {
        type: "string",
      },
      company: {
        type: "string",
      },
      weight_0: {
        type: "string",
      },
      weight_1: {
        type: "string",
        maxLength: 12,
      },
      created: {
        type: "integer",
        minimum: 1000000000,
        maximum: 9999999999,
        multipleOf: 1,
      },
    },
    required: ["id", "vehicle_number", "weight_0", "created"],
    indexes: [["vehicle_number", "weight_1", "created"]],
  } as const satisfies RxJsonSchema<never>,
} as const

export type DocumentTypes = {
  [K in keyof typeof schemas]: ExtractDocumentTypeFromTypedRxJsonSchema<
    ReturnType<typeof toTypedRxJsonSchema<(typeof schemas)[K]>>
  >
}

export type Documents = {
  [K in keyof DocumentTypes]: RxDocument<DocumentTypes[K]>
}

export type Collections = {
  [K in keyof DocumentTypes]: RxCollection<DocumentTypes[K]>
}

export type Database = RxDatabase<Collections>
