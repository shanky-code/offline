import { useQuery } from "@tanstack/react-query"
import { invoke } from "@tauri-apps/api/core"
import { useAtomValue } from "jotai"
import { configAtom } from "../state/config"
import { log } from "../utils/log"

// Query PLC for weight.
export function usePLC(options: {
  enabled?: boolean
  queryKey: string[]
  refetchInterval?: number | false
}) {
  const config = useAtomValue(configAtom)
  console.log(options.enabled)

  return useQuery({
    queryFn: async () => {
      log("calculating weight")
      const weight: string = await invoke("read_weight", {
        name: config.plc.path,
      })

      log("+calculated weight")
      await new Promise((r) => setTimeout(r, 250))

      return weight
    },
    ...options,
  })
}
