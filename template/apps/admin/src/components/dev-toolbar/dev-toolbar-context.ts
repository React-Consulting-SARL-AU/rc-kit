import { createContext, useContext } from "react"
import {
  createDevToolsClient,
  type DevToolsClient,
} from "@/lib/dev-tools-client"

export const DevToolsClientContext = createContext<DevToolsClient>(
  createDevToolsClient()
)

export function useDevToolsClient(): DevToolsClient {
  return useContext(DevToolsClientContext)
}
