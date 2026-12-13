import js from "@eslint/js"
import tseslint from "typescript-eslint"
import sonarjs from "eslint-plugin-sonarjs"
import solid from "eslint-plugin-solid/configs/typescript"
import eslintConfigPrettier from "eslint-config-prettier"

export default tseslint.config(
  {
    ignores: [
      ".agents/**",
      ".cursor/**",
      "node_modules/**",
      "dist/**",
      "eslint.config.mjs",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strict,
  sonarjs.configs.recommended,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/no-misused-promises": "error",
      "@typescript-eslint/await-thenable": "error",
      "@typescript-eslint/no-unnecessary-condition": "error",
      "max-depth": ["error", 4],
      "max-params": ["error", 4],
      complexity: ["error", 15],
      "max-lines-per-function": [
        "error",
        { max: 80, skipBlankLines: true, skipComments: true },
      ],
      "max-lines": [
        "error",
        { max: 400, skipBlankLines: true, skipComments: true },
      ],
    },
  },
  {
    files: ["src/ui/**/*.tsx", "index.tsx"],
    ...solid,
    rules: {
      ...solid.rules,
      // OpenTUI uses custom terminal tags (<box>, <text>, <input>, etc.), not HTML DOM.
      "solid/no-innerhtml": "off",
      "solid/no-unknown-namespaces": "off",
      "solid/style-prop": "off",
    },
  },
  {
    // Architectural boundary: src/logic/ must stay UI- and renderer-free.
    // Dormant until src/logic/ exists.
    files: ["src/logic/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "../ui/*",
                "**/ui/**",
                "@opentui/*",
                "solid-js",
                "solid-js/*",
              ],
              message:
                "src/logic/ must stay UI- and renderer-free (do not import src/ui/, @opentui/*, or solid-js).",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    rules: {
      "max-lines": "off",
      "max-lines-per-function": "off",
      complexity: "off",
      "max-depth": "off",
      "max-params": "off",
      "sonarjs/cognitive-complexity": "off",
      "sonarjs/no-duplicate-string": "off",
      "sonarjs/no-identical-functions": "off",
      "sonarjs/assertions-in-tests": "off",
      "sonarjs/publicly-writable-directories": "off",
    },
  },
  eslintConfigPrettier,
)
