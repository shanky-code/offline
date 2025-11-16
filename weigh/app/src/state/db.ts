import { createContext } from "react"
import { Database } from "../db/rx"

export const DBContext = createContext<Database | null>(null)
