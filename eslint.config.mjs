import js from "@eslint/js"
import nextVitals from "eslint-config-next/core-web-vitals"
import prettier from "eslint-config-prettier/flat"
import { defineConfig, globalIgnores } from "eslint/config"

export default defineConfig([
  js.configs.recommended,
  ...nextVitals,
  prettier,
  {
    files: ["**/*.ts", "**/*.tsx"],
    rules: {
      "no-undef": "off",
      semi: ["error", "never"],
    },
  },
  globalIgnores([".next/**", "next-env.d.ts"]),
])
