import { useMutation } from "@tanstack/react-query"
import { invoke } from "@tauri-apps/api/core"
import { useAtomValue } from "jotai"
import { configAtom } from "../state/config"
import { log } from "../utils/log"

// A mutation hook to print.
export function usePrinter() {
  const config = useAtomValue(configAtom)

  return useMutation({
    mutationFn: async (lines: string[]) => {
      log("printing")
      await invoke("escpos_print", {
        name: config.printer.path ?? "/dev/usb/lp1",
        lines,
      })

      log("+printing complete")
      await new Promise((r) => setTimeout(r, 1500))
    },
  })
}
