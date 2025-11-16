import "./index.css"

import "@mantine/core/styles.css"

import { createTheme, MantineProvider } from "@mantine/core"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { getDefaultStore } from "jotai"
import { Redirect, Route, Switch } from "wouter"
import { client } from "./api/client.gen"
import { HomePage } from "./pages/home"
import MaintenancePage from "./pages/maintenance"
import { useBoot } from "./state/boot"
import { configAtom } from "./state/config"

const theme = createTheme({
  fontFamily: '"Ubuntu Nerd Font", Ubuntu, sans-serif',
  fontFamilyMonospace: '"Ubuntu Mono", monospace',
})

const store = getDefaultStore()
client.setConfig({
  auth: async () => {
    const config = await store.get(configAtom)
    return config.device.token
  },
  baseUrl: (
    import.meta.env.VITE_API_URL
    || "http://localhost:8000/"
  ),
})

const query = new QueryClient({
  defaultOptions: {
    mutations: {
      onError: console.error,
    },
  },
})
export default function App() {
  return (
    <QueryClientProvider client={query}>
      <MantineProvider theme={theme}>
        <Entrypoint />
      </MantineProvider>
    </QueryClientProvider>
  )
}

function Entrypoint() {
  useBoot()

  return (
    <Switch>
      <Route path="/home" component={HomePage} />
      <Route path="/maintenance" component={MaintenancePage} />
      <Redirect to="/home" />
    </Switch>
  )
}
