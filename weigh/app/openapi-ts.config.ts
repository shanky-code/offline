import { defineConfig } from '@hey-api/openapi-ts';

export default defineConfig({
  input: "api.json",
  output: "src/api",
  plugins: [
    "@tanstack/react-query", 
  ],
})
