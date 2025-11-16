import {
  Box,
  Button,
  Group,
  Loader,
  Select,
  SelectProps,
  Stack,
  Text,
  TextInput,
  TextInputProps,
} from "@mantine/core"
import { isNotEmpty, useForm } from "@mantine/form"
import { useLongPress } from "@mantine/hooks"
import { IconCircleCheckFilled, IconPrinter } from "@tabler/icons-react"
import { useMutation } from "@tanstack/react-query"
import { useAtomValue } from "jotai"
import { useObservableState } from "observable-hooks"
import { useContext, useEffect, useMemo, useState } from "react"
import { NEVER as noop, Observable } from "rxjs"
import { useLocation } from "wouter"
import { createOrUpdateLog, findPendingLog } from "../db/logs"
import { Database, Documents } from "../db/rx"
import { usePLC } from "../hooks/plc"
import { usePrinter } from "../hooks/printer"
import { DBContext } from "../state/db"
import { deviceAtom } from "../state/device"
import { log as logger } from "../utils/log"
import { normalize_vehicle_number } from "../utils/vehicle"

type State =
  | null
  | {
      state: "update"
      vehicle_number: string
      log: Observable<Documents["logs"] | null>
    }
  | {
      state: "final"
      vehicle_number: string
      log: Observable<Documents["logs"]>
    }

// The home of the application.
export function HomePage() {
  const db = useContext(DBContext)

  const [
    state,
    setState,
  ] = useState<State>(null)

  return (
    <Stack flex={1} p="64">
      <Header
        reset={() => setState(null)}
        vehicle_number={state?.vehicle_number ?? null}
      />

      {db && (
        <Stack flex={1} pt="96" align="center">
          <Stack miw={720}>
            {!state && (
              <WelcomeScreen
                db={db}
                onSubmit={(c) =>
                  setState({
                    state: "update",
                    vehicle_number: c.vehicle_number,
                    log: c.log,
                  })
                }
              />
            )}

            {state && state.state === "update" && (
              <LogUpdateScreen
                db={db}
                log={state.log}
                vehicle_number={state.vehicle_number}
                onSubmit={(vehicle, log) =>
                  setState({
                    log,
                    state: "final",
                    vehicle_number: vehicle,
                  })
                }
              />
            )}

            {state && state.state === "final" && (
              <FinalScreen log={state.log} reset={() => setState(null)} />
            )}
          </Stack>
        </Stack>
      )}
    </Stack>
  )
}

// The header for the home page.
function Header(props: { vehicle_number: string | null; reset: () => void }) {
  const device = useAtomValue(deviceAtom)

  const [
    _,
    navigate,
  ] = useLocation()

  const longPress = useLongPress(() => navigate("/maintenance"), {
    threshold: 6000,
  })

  return (
    <header>
      {props.vehicle_number && (
        <Group justify="space-between">
          <Text fz="lg" fw="500" c="dimmed">
            {props.vehicle_number}
          </Text>

          <Text
            fz="lg"
            fw="500"
            onClick={props.reset}
            style={{
              cursor: "pointer",
            }}
          >
            Back to Home Screen
          </Text>
        </Group>
      )}

      {!props.vehicle_number && (
        <Text fz="lg" fw="500" {...longPress}>
          {device?.facility.name ?? "Weigh"}
        </Text>
      )}
    </header>
  )
}

// A screen to welcome the user and ask for their vehicle number.
function WelcomeScreen(props: {
  db: Database
  onSubmit: (doc: {
    vehicle_number: string
    log: Observable<Documents["logs"] | null>
  }) => void
}) {
  // The vehicle number field.
  const form = useForm({
    initialValues: {
      vehicle_number: "",
    } as const,
    validate: {
      vehicle_number: isNotEmpty("Vehicle number cannot be empty"),
    },
  })

  const q = useMutation({
    mutationFn: async (vehicle_number: string) => {
      logger("resolving pending log")
      return findPendingLog(props.db, vehicle_number)
    },
    onSuccess: (log, vehicle_number) => {
      props.onSubmit({
        vehicle_number,
        log,
      })
    },
  })

  return (
    <Stack
      gap="lg"
      component="form"
      onSubmit={
        form.onSubmit((f) =>
          q.mutate(normalize_vehicle_number(f.vehicle_number)),
        ) as never
      }
    >
      <Box>
        <Text c="dimmed" fz="h3" fw="500" component="div">
          Hi,
        </Text>

        <Text fz="h3" fw="500" component="div">
          We need your vehicle number to continue.
        </Text>
      </Box>

      <TextInput
        placeholder="Enter your vehicle number here"
        styles={{
          input: {
            ...styles.input,
            borderWidth: 3,
            letterSpacing: "0.025em",
          },
        }}
        size="xl"
        autoFocus
        {...form.getInputProps("vehicle_number")}
      />

      {form.isValid() && (
        <Button type="submit" mt="xs" fw="500" size="xl" loading={q.isPending}>
          Continue
        </Button>
      )}
    </Stack>
  )
}

// The screen that will be displayed for the log.
function LogUpdateScreen(props: {
  db: Database
  vehicle_number: string
  log: Observable<Documents["logs"] | null>
  onSubmit: (vehicle_number: string, log: Observable<Documents["logs"]>) => void
}) {
  const log = useObservableState(props.log)

  // We have gots to wait until the observable is resolved.
  // Otherwise, the form fields that depend on mount (weights) will mis-behave.
  if (log !== undefined) {
    return (
      <LogUpdate
        key={log?.revision}
        db={props.db}
        vehicle_number={props.vehicle_number}
        log={log}
        onSubmit={props.onSubmit}
      />
    )
  }
}

// The form to update the log.
function LogUpdate(props: {
  db: Database
  vehicle_number: string
  log: Documents["logs"] | null
  onSubmit: (vehicle_number: string, log: Observable<Documents["logs"]>) => void
}) {
  console.log(1, props.log?.weight_0, props.log?.id)
  const form = useForm({
    initialValues: {
      route: props.log?.route,
      company: props.log?.company,
      material: props.log?.material,

      weight_0: props.log?.weight_0,
      weight_1: props.log?.weight_1,
    },
    validate: {
      route: isNotEmpty("Route cannot be empty"),
      company: isNotEmpty("Company cannot be empty"),
      material: isNotEmpty("Material cannot be empty"),

      weight_0: isNotEmpty("Weight 0 cannot be empty"),
    },
  })

  const q = useMutation({
    mutationFn: async (update: (typeof form)["values"]) => {
      logger("create_or_update log entry")
      return createOrUpdateLog(props.db, props.log, {
        ...update,
        vehicle_number: props.vehicle_number,
      })
    },
    onSuccess: (log) => {
      props.onSubmit(props.vehicle_number, log)
    },
  })

  return (
    <Stack
      gap={42}
      component="form"
      onSubmit={form.onSubmit((f) => q.mutate(f)) as never}
    >
      <Group gap={42}>
        <WeightField
          vehicle_number={props.vehicle_number}
          label="Weight 0"
          placeholder="Calculating"
          name="weight_0"
          {...form.getInputProps("weight_0")}
          live={!props.log?.weight_0}
          onValue={(val) => form.setFieldValue("weight_0", val)}
          onChange={() => null}
          withAsterisk
        />

        {props.log?.weight_0 && (
          <WeightField
            vehicle_number={props.vehicle_number}
            label="Weight 1"
            placeholder="Calculating"
            name="weight_1"
            {...form.getInputProps("weight_1")}
            onValue={(val) => form.setFieldValue("weight_1", val)}
            onChange={() => null}
            live
          />
        )}
      </Group>

      <Group gap={42}>
        <RxOptionsField
          db={props.db}
          kind="material"
          label="Material"
          placeholder="Select"
          withAsterisk
          {...form.getInputProps("material")}
        />

        <RxOptionsField
          db={props.db}
          kind="route"
          label="Route"
          placeholder="Select"
          withAsterisk
          {...form.getInputProps("route")}
        />
      </Group>

      <RxOptionsField
        db={props.db}
        kind="company"
        label="Company"
        placeholder="Select"
        withAsterisk
        {...form.getInputProps("company")}
      />

      <Button
        type="submit"
        mt="xs"
        fw="500"
        size="xl"
        disabled={!form.isValid()}
      >
        Continue
      </Button>
    </Stack>
  )
}

// Reprensents the final screen.
function FinalScreen(props: {
  log: Observable<Documents["logs"]>
  reset: () => void
}) {
  const log = useObservableState(props.log ?? noop)

  const print = usePrinter()

  return (
    <Stack gap={32}>
      <div>
        <Text c="blue" component="div">
          <IconCircleCheckFilled size={42} />
        </Text>

        <Text fz="h2" fw="bold" component="div">
          Thanks,
          <br />
          Your record was updated.
        </Text>
      </div>

      <Group gap={32}>
        <Button
          flex={1}
          variant="light"
          size="xl"
          fw="500"
          onClick={props.reset}
        >
          Done
        </Button>

        <Button
          flex={1}
          size="xl"
          fw="500"
          leftSection={<IconPrinter size={32} />}
          onClick={() => {
            print.mutate([
              `ID: ${log?.id ?? "-"}`,

              `Date: ${log?.created ?? "-"}`,
              `Vehice: ${log?.vehicle_number ?? "-"}`,

              `Weight 1: ${log?.weight_0 ?? "-"} Kg`,
              `Weight 2: ${log?.weight_1 ?? "-"} Kg`,

              `Company: ${log?.company ?? "-"}`,
              `Route: ${log?.route ?? "-"}`,
              `Material: ${log?.material ?? "-"}`,
              ` `,
              ` `,
            ])
          }}
          loading={print.isPending}
        >
          Print Receipt
        </Button>
      </Group>
    </Stack>
  )
}

// A field that fetches the weight.
function WeightField(
  props: TextInputProps & {
    name: string
    live?: boolean
    vehicle_number: string
    onValue: (val: string) => void
  },
) {
  const {
    onValue,
    ...rest
  } = props

  const q = usePLC({
    queryKey: ["weight", props.vehicle_number, props.name],
    // To automatically update the value in case the field value is not set
    // explicitly.
    // This query should not run if the field was mounted with a value. This also
    // disables the automatic refetching from above.
    enabled: props.live,
  })

  // When the weight reading changes, push it if possible.
  console.log(2,typeof props.live, props.vehicle_number)
  useEffect(() => {
    if (q.data) {
      props.onValue(q.data)
    }
  }, [q.data])

  return (
    <Stack flex={1}>
      <TextInput
        flex={1}
        size="xl"
        variant="filled"
        leftSection={q.isFetching ? <Loader size={24} type="oval" /> : null}
        placeholder={q.isFetching ? "Calculating" : ""}
        rightSection={<Text fw="500">Kg</Text>}
        labelProps={styles.label}
        styles={{
          input: styles.input,
        }}
        readOnly
        {...rest}
      />

      {q.isError && (
        <Button size="xl" fw="500" onClick={() => q.refetch()}>
          Retry
        </Button>
      )}
    </Stack>
  )
}

// A Select field where the options are loaded from Rx.
function RxOptionsField(
  props: Omit<SelectProps, "data"> & {
    db: Database
    kind: string
  },
) {
  const values = useObservableState(
    useMemo(() => {
      return (
        props.db.opts.find({
          selector: {
            type: props.kind,
          },
        }).$ ?? noop
      )
    }, [props.db, props.kind]),
  )

  return (
    <Select
      flex={1}
      size="xl"
      labelProps={styles.label}
      styles={{
        input: styles.input,
      }}
      comboboxProps={{
        withOverlay: true,
      }}
      data={values?.map((m) => ({
        label: m.name,
        value: m.name,
      }))}
      {...props}
    />
  )
}

const styles = {
  input: {
    borderWidth: 2,
    fontWeight: "500",
  },
  label: {
    c: "dimmed",
    mb: "sm",
  },
} as const
