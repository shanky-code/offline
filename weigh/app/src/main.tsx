import React from "react"
import ReactDOM from "react-dom/client"
import App from "./App"
import { setup } from "./db/rx"
import { DBContext } from "./state/db"
import { log } from "./utils/log"

async function main() {
  log("starting app")

  const { db } = await setup(import.meta.env.PROD ? "weigh_db" : "weigh_dev_db")
  log("setup rxdb complete")

  ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
    <React.StrictMode>
      <DBContext value={db}>
        <App />
      </DBContext>
    </React.StrictMode>,
  )
}

main()
