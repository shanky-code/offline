// Log with timestamp.
export function log(message?: unknown, ...args: unknown[]) {
  console.log(`[${Date.now()}] ${message}`, ...args)
}
