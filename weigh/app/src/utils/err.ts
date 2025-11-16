// Generate a string from an error.
export function err(e: unknown): string {
  let text = "Something went wrong."

  if (e instanceof TypeError) {
    text = "Unable to reach the server"
  } else if (e instanceof Error) {
    text = e.message
  } else if (e instanceof Object && "detail" in e) {
    text = e.detail as string
  }

  return text
}
