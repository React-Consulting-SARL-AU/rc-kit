const BUILD_OUTPUTS = [
  "**/node_modules",
  "**/.astro",
  "**/.expo",
  "**/.output",
  "**/.tanstack",
  "**/.turbo",
  "**/.wrangler",
  "**/.generated",
  "**/dist",
]

const GENERATED_FILES = [
  "**/routeTree.gen.ts",
  "**/worker-configuration.d.ts",
  "**/src/generated",
  "**/prisma/generated",
  "**/migrations",
]

const AGENT_DIRS = [".claude", ".codex", ".agents"]

export const fmtIgnorePatterns = [
  ...BUILD_OUTPUTS,
  ...GENERATED_FILES,
  ...AGENT_DIRS,
  "bun.lock",
  "**/*.md",
  "**/*.html",
  "**/*.astro",
]

export const lintIgnorePatterns = [
  ...BUILD_OUTPUTS,
  ...GENERATED_FILES,
  ...AGENT_DIRS,
]

export const lintRules = {
  "react/react-in-jsx-scope": "off",
  "react/jsx-key": "error",
  "react-hooks/rules-of-hooks": "error",
  "react-hooks/exhaustive-deps": "warn",
  "react/immutability": "off",
  "react/preserve-manual-memoization": "off",
  "react/purity": "off",
  "react/refs": "off",
  "react/set-state-in-effect": "off",
  "react/static-components": "off",
  "react/use-memo": "off",
  "jsx-a11y/anchor-has-content": "off",
  "jsx-a11y/click-events-have-key-events": "error",
  "jsx-a11y/control-has-associated-label": "off",
  "jsx-a11y/html-has-lang": "error",
  "jsx-a11y/label-has-associated-control": "error",
  "jsx-a11y/lang": "error",
  "jsx-a11y/no-autofocus": "off",
  "jsx-a11y/no-noninteractive-element-interactions": "error",
  "jsx-a11y/no-static-element-interactions": "error",
  "jsx-a11y/prefer-tag-over-role": "off",
  "jsx-a11y/role-supports-aria-props": "error",
  "eslint/eqeqeq": ["error", "smart"],
  "eslint/no-control-regex": "off",
  "eslint/no-debugger": "error",
  "eslint/no-var": "error",
  "eslint/prefer-const": "error",
  "eslint/no-unused-vars": [
    "error",
    {
      argsIgnorePattern: "^_",
      varsIgnorePattern: "^_",
      ignoreRestSiblings: true,
    },
  ],
  "import/no-duplicates": "error",
  "oxc/erasing-op": "error",
  "typescript/no-explicit-any": "warn",
  "typescript/no-non-null-assertion": "error",
  "typescript/no-redundant-type-constituents": "off",
  "typescript/no-duplicate-type-constituents": "off",
  "typescript/triple-slash-reference": "off",
  "typescript/unbound-method": "off",
  "typescript/await-thenable": "off",
  "typescript/no-base-to-string": "off",
  "typescript/no-floating-promises": "error",
  "typescript/no-meaningless-void-operator": "error",
  "typescript/no-misused-promises": [
    "error",
    { checksVoidReturn: { attributes: false, properties: false } },
  ],
  "typescript/no-misused-spread": "error",
  "typescript/no-useless-default-assignment": "off",
  "typescript/require-array-sort-compare": "error",
  "typescript/restrict-template-expressions": "off",
  "unicorn/no-new-array": "error",
  "unicorn/no-useless-fallback-in-spread": "error",
  "unicorn/no-useless-spread": "error",
}

export const lintOverrides = [
  {
    files: ["**/components/ui/**"],
    rules: {
      "jsx-a11y/click-events-have-key-events": "off",
      "jsx-a11y/no-static-element-interactions": "off",
      "jsx-a11y/no-noninteractive-element-interactions": "off",
      "jsx-a11y/role-supports-aria-props": "off",
      "jsx-a11y/label-has-associated-control": "off",
    },
  },
]

export const staged = {
  "*.{js,jsx,mjs,cjs,ts,tsx,json,jsonc,css}": "vp check --fix",
}

export function rcFmt(options = {}) {
  const { ignorePatterns = [], ...rest } = options

  return {
    semi: false,
    printWidth: 80,
    singleQuote: false,
    trailingComma: "es5",
    embeddedLanguageFormatting: "off",
    ...rest,
    ignorePatterns: [...fmtIgnorePatterns, ...ignorePatterns],
  }
}

export function rcLint(options = {}) {
  const { ignorePatterns = [], rules = {}, overrides = [], ...rest } = options

  return {
    plugins: ["typescript", "react", "jsx-a11y", "import", "unicorn", "oxc"],
    categories: {
      correctness: "error",
      suspicious: "off",
      perf: "off",
      pedantic: "off",
      style: "off",
      restriction: "off",
      nursery: "off",
    },
    options: { typeAware: false },
    ...rest,
    rules: { ...lintRules, ...rules },
    overrides: [...lintOverrides, ...overrides],
    ignorePatterns: [...lintIgnorePatterns, ...ignorePatterns],
  }
}

export default staged
