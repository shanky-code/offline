import { useQuery } from "@tanstack/react-query"
import { atom, useAtomValue, useSetAtom } from "jotai"
import { useEffect } from "react"
import { DeviceOut } from "../api"
import { devicesMeOptions } from "../api/@tanstack/react-query.gen"
import { configAtom } from "./config"

// Returns information about the current device and also
// pushes it into the global state.
export function useInitDevice() {
  const config = useAtomValue(configAtom)

  // Get the current device information.
  const query = useQuery({
    ...devicesMeOptions(),
    placeholderData: (prev) => prev,
    queryKey: ["devices-me", config.device.token] as never,
  })

  // Push the device information to the global state when that
  // changes.
  const setDevice = useSetAtom(deviceAtom)
  useEffect(() => {
    setDevice(query.data)
  }, [query.data])

  return query
}

export const deviceAtom = atom<DeviceOut | undefined>(undefined)
