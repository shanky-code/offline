import {
  Alert,
  Button,
  Divider,
  Group,
  Stack,
  Text,
  TextInput,
} from "@mantine/core"
import { useForm } from "@mantine/form"
import {
  IconBuilding,
  IconLock,
  IconPrinter,
  IconWeight,
} from "@tabler/icons-react"
import { useMutation } from "@tanstack/react-query"
import { useAtom, useAtomValue } from "jotai"
import { useMemo, useState } from "react"
import { Link } from "wouter"
import { devicesMe } from "../api"
import { usePLC } from "../hooks/plc"
import { usePrinter } from "../hooks/printer"
import { configAtom } from "../state/config"
import { deviceAtom } from "../state/device"
import { err } from "../utils/err"

// The page that will be used for conducting all the maintenance of the
// device on the application level. It should do the following things.
// 1. Configure the device token.
// 2. Clear the device token.
// 3. See logs and failures maybe(?).
// 4. Force fetch data and force sync data.
// 5. Clear stored cache.
export default function MaintenancePage() {
  return (
    <Stack p="64" gap="xl">
      <Group justify="space-between" align="center">
        <Text fz="lg" fw="bold">
          Maintenance Area
        </Text>

        <Link href="/home" asChild>
          <Text component="a" c="dimmed">
            Exit Maintenance Area
          </Text>
        </Link>
      </Group>

      <Alert color="red" variant="light" my="md">
        Access to this page is restricted to authorized personnel.
      </Alert>

      <Divider
        label="Device Information"
        labelPosition="left"
        variant="dashed"
      />

      <Stack gap="xl">
        <DeviceToken />
        <DeviceFacility />
      </Stack>

      <Divider
        label="Printer Configuration"
        labelPosition="left"
        variant="dashed"
      />

      <PrinterConfiguration />

      <Divider
        label="PLC Configuration"
        labelPosition="left"
        variant="dashed"
      />

      <PLCConfiguration />
    </Stack>
  )
}

// A section to manage the device token.
function DeviceToken() {
  const [config, setConfig] = useAtom(configAtom)

  const form = useForm<{
    token: string | undefined
  }>({
    mode: "uncontrolled",
    initialValues: {
      token: undefined,
    },
    validate: {
      token: (value) => (value ? null : "Invalid token"),
    },
  })

  const masked = useMemo(() => {
    if (config?.device.token) {
      return (
        "*".repeat(Math.max(config.device.token.length - 4, 0)) +
        config.device.token.substring(config.device.token.length - 4)
      )
    }
  }, [config?.device.token])

  const verify = useMutation({
    mutationFn: async (token: string) => {
      return devicesMe({
        auth: token,
        throwOnError: true,
      })
    },
    onSuccess: (_, token) => {
      setConfig({
        ...config,
        device: {
          token,
        },
      })
    },
    onError: (e) => {
      console.error(e)
      form.setFieldError("token", `Could not validate token (${err(e)})`)
    },
    retry: false,
  })

  return (
    <Stack
      gap="lg"
      component="form"
      onSubmit={
        form.onSubmit((value) => {
          if (value.token) {
            verify.mutate(value.token)
          }
        }) as never
      }
    >
      <TextInput
        key={form.key("token")}
        label="Device Token"
        description="You can find this value on the admin dashboard."
        placeholder={masked ?? "Token"}
        leftSection={<IconLock size={16} />}
        withAsterisk
        {...form.getInputProps("token")}
      />

      <Group justify="right">
        <Button fw="normal" type="submit" loading={verify.isPending}>
          Validate & Save
        </Button>
      </Group>
    </Stack>
  )
}

// A section to render the information associated with the current facility.
function DeviceFacility() {
  const device = useAtomValue(deviceAtom)

  return (
    <TextInput
      label="Facility"
      description="This value should match the physical facility this device is installed in."
      placeholder="Facility"
      value={device?.facility?.name}
      leftSection={<IconBuilding size={16} />}
      readOnly
    />
  )
}

// Allows configuring the printer.
function PrinterConfiguration() {
  const [
    config,
    setConfig,
  ] = useAtom(configAtom)

  const form = useForm({
    mode: "uncontrolled",
    initialValues: {
      path: config.printer.path,
    },
  })

  return (
    <Stack
      gap="lg"
      component="form"
      onSubmit={
        form.onSubmit((f) => {
          setConfig({
            ...config,
            printer: {
              path: f.path,
            },
          })
        }) as never
      }
    >
      <TextInput
        key={form.key("path")}
        label="Path"
        leftSection={<IconPrinter size={16} />}
        {...form.getInputProps("path")}
      />

      <Group justify="end">
        <PrinterTest />

        <Button fw="normal" type="submit">
          Save
        </Button>
      </Group>
    </Stack>
  )
}

// Generate a test print.
function PrinterTest() {
  const print = usePrinter()

  return (
    <Button
      variant="light"
      fw="normal"
      color={print.isError ? "red" : "blue"}
      onClick={() => {
        print.mutate([
          "Test Print",
          "You had a good day :)",
        ])
      }}
      loading={print.isPending}
    >
      Test Print
    </Button>
  )
}

// Configure PLC.
function PLCConfiguration() {
  const [
    config,
    setConfig,
  ] = useAtom(configAtom)

  const form = useForm({
    initialValues: {
      path: config.plc.path,
    },
  })

  return (
    <Stack
      gap="lg"
      component="form"
      onSubmit={
        form.onSubmit((f) => {
          setConfig({
            ...config,
            plc: {
              path: f.path,
            },
          })
        }) as never
      }
    >
      <TextInput
        key={form.key("path")}
        label="Path"
        leftSection={<IconWeight size={16} />}
        {...form.getInputProps("path")}
      />

      <Group justify="end">
        <PLCWatch />

        <Button fw="normal" type="submit">
          Save
        </Button>
      </Group>
    </Stack>
  )
}

// Test the PLC.
function PLCWatch() {
  const [
    enabled,
    setEnabled,
  ] = useState(false)

  const q = usePLC({
    queryKey: ["plc", "watch"],
    refetchInterval: 3000,
    enabled,
  })

  return (
    <Button
      variant="light"
      fw="normal"
      color={q.isError ? "red" : "blue"}
      onClick={() => setEnabled((e) => !e)}
      loading={q.isFetching}
    >
      {enabled ? (q.data ?? "Unknown") : "Start Reading"}
    </Button>
  )
}
