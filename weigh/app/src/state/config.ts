import { load } from "@tauri-apps/plugin-store"
import { atom } from "jotai"

type Configuration = {
  device: {
    token?: string
  }
  printer: {
    path: string
  }
  plc: {
    path: string
  }
}

function loadStore() {
  return load(".config.json")
}

async function loadConfig(): Promise<Configuration> {
  const store = await loadStore()
  const config = await store.get<Configuration>("config")
  return {
    device: {
      token: config?.device.token,
    },
    plc: {
      path:
        config?.plc.path
        ?? "/dev/serial/by-id/usb-Prolific_Technology_Inc._ATEN_USB_to_Serial_Bridge_DXBIb136G04-if00-port0",
    },
    printer: {
      path:
        config?.printer.path
        ?? "/dev/usb/lp1",
    },
  }
}

async function setConfig(config: Configuration) {
  const store = await loadStore()
  await store.set("config", config)
}

export const configAtom = atom(
  // The initial value of the atom is loaded from the store
  // on boot. After that, we keep it up to date in memory.
  loadConfig(),
  async (_, set, value: Configuration) => {
    await setConfig(value)
    set(configAtom, value)
  },
)
