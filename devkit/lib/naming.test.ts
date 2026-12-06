import { describe, expect, test } from "bun:test"

import {
  checkWranglerNaming,
  environmentOfKey,
  formatNamingReport,
  type NamingOptions,
  resourcePattern,
  suggestResourceName,
} from "./naming"
import type { WranglerConfig } from "./wrangler"

const RC = "0123456789abcdef0123456789abcdef"

const OTHER_ACCOUNT = "fedcba9876543210fedcba9876543210"

function check(config: WranglerConfig, options: Partial<NamingOptions> = {}) {
  return checkWranglerNaming(config, {
    prefix: "adv",
    accountId: RC,
    role: "admin",
    project: "fabrikam-motors",
    file: "apps/admin/wrangler.jsonc",
    ...options,
  })
}

function values(config: WranglerConfig, options: Partial<NamingOptions> = {}) {
  return check(config, options).violations.map((violation) => violation.value)
}

function suggestions(
  config: WranglerConfig,
  options: Partial<NamingOptions> = {}
) {
  return Object.fromEntries(
    check(config, options).violations.map((violation) => [
      violation.value,
      violation.suggestion,
    ])
  )
}

const CONFORMING: WranglerConfig = {
  name: "gio-admin-local",
  account_id: RC,
  d1_databases: [
    {
      binding: "DB",
      database_name: "gio-d1-local",
      database_id: "gio-d1-local",
    },
  ],
  r2_buckets: [{ binding: "MEDIA", bucket_name: "gio-media-local" }],
  kv_namespaces: [{ binding: "AUTH_KV", id: "gio-kv-auth-local" }],
  ratelimits: [{ name: "LEADS_RATE_LIMITER", namespace_id: "1001" }],
  send_email: [{ name: "EMAIL" }],
  ai: { binding: "AI" },
  vars: { ENVIRONMENT: "local", AI_GATEWAY_ID: "gio-ai-gateway-prod" },
  secrets: { required: ["BETTER_AUTH_SECRET"] },
  env: {
    production: {
      name: "gio-admin-prod",
      d1_databases: [
        {
          binding: "DB",
          database_name: "gio-d1-prod",
          database_id: "4f0c2a7e-1111-2222-3333-444455556666",
        },
      ],
      r2_buckets: [{ binding: "MEDIA", bucket_name: "gio-media-prod" }],
      kv_namespaces: [
        { binding: "AUTH_KV", id: "5555555555555555aaaaaaaaaaaaaaaa" },
      ],
      ratelimits: [{ name: "LEADS_RATE_LIMITER", namespace_id: "1001" }],
      queues: {
        producers: [
          {
            binding: "STORAGE_QUEUE",
            queue: "gio-queue-storage-optimization-prod",
          },
        ],
        consumers: [
          {
            queue: "gio-queue-storage-optimization-prod",
            dead_letter_queue: "gio-queue-storage-optimization-dlq-prod",
          },
        ],
      },
      workflows: [
        {
          binding: "PURCHASE_OCR_WORKFLOW",
          name: "gio-wf-purchase-ocr-prod",
          class_name: "PurchaseOcr",
        },
      ],
      vectorize: [{ binding: "DOCS_INDEX", index_name: "gio-vec-docs-prod" }],
      services: [{ binding: "API", service: "gio-api-prod" }],
      vars: { ENVIRONMENT: "production", AI_GATEWAY_ID: "gio-ai-gateway-prod" },
    },
  },
}

describe("checkWranglerNaming", () => {
  test("accepts a config that follows rules/cloudflare.md", () => {
    expect(
      check(CONFORMING, { prefix: "gio", project: "contoso-immo" }).violations
    ).toEqual([])
  })

  test("names each Worker <pfx>-<role>-<env>, top level local", () => {
    expect(
      suggestions({
        name: "fabrikam-motors-admin",
        account_id: RC,
        env: {
          production: { name: "adv-admin" },
          staging: { name: "adv-admin-staging" },
        },
      })
    ).toEqual({
      "fabrikam-motors-admin": "adv-admin-local",
      "adv-admin": "adv-admin-prod",
    })
  })

  test("reads a config without env as a single deployed level", () => {
    expect(
      values({ name: "adv-web-prod", account_id: RC }, { role: "web" })
    ).toEqual([])
    expect(
      suggestions(
        { name: "ppt-web", account_id: RC },
        { prefix: "ppt", role: "web" }
      )
    ).toEqual({
      "ppt-web": "ppt-web-prod",
    })
  })

  test("flags a name that does not use the project prefix", () => {
    expect(
      suggestions(
        { name: "contoso-mode", account_id: RC },
        { prefix: "gfa", role: "web" }
      )
    ).toEqual({
      "contoso-mode": "gfa-web-prod",
    })
  })

  test("refuses an env without name and a role outside the list", () => {
    const result = check(
      { name: "adv-cms-local", account_id: RC, env: { production: {} } },
      { role: "cms" }
    )

    expect(result.violations.map((violation) => violation.subject)).toEqual([
      "rôle",
      "Worker",
    ])
    expect(result.violations[1]?.suggestion).toBe("adv-cms-prod")
  })

  test("fixes the legacy Fabrikam Motors local resources", () => {
    expect(
      suggestions({
        name: "adv-admin-local",
        account_id: RC,
        d1_databases: [
          {
            binding: "DB",
            database_name: "adv-d1-local",
            database_id: "fabrikam-motors-admin-local",
          },
        ],
        r2_buckets: [
          {
            binding: "FILES",
            bucket_name: "fabrikam-motors-admin-files-local",
          },
          {
            binding: "MEDIA",
            bucket_name: "fabrikam-motors-admin-media-local",
          },
        ],
        kv_namespaces: [{ binding: "KV", id: "fabrikam-motors-admin-local" }],
      })
    ).toEqual({
      "fabrikam-motors-admin-local": "adv-kv-local",
      "fabrikam-motors-admin-files-local": "adv-files-local",
      "fabrikam-motors-admin-media-local": "adv-media-local",
    })
  })

  test("checks the local D1 id but never a remote UUID or a hex KV id", () => {
    const result = check({
      name: "adv-admin-local",
      account_id: RC,
      d1_databases: [
        {
          binding: "DB",
          database_name: "adv-d1-local",
          database_id: "fabrikam-motors-admin-local",
        },
      ],
      env: {
        production: {
          name: "adv-admin-prod",
          d1_databases: [
            {
              binding: "DB",
              database_name: "adv-d1-prod",
              database_id: "44444444-4444-4444-8444-444444444444",
            },
          ],
          kv_namespaces: [
            { binding: "KV", id: "5555555555555555aaaaaaaaaaaaaaaa" },
          ],
        },
      },
    })

    expect(
      result.violations.map((violation) => [
        violation.subject,
        violation.suggestion,
      ])
    ).toEqual([["D1 database_id local", "adv-d1-local"]])
  })

  test("names D1 <pfx>-d1[-<usage>]-<env>", () => {
    expect(
      suggestions(
        {
          name: "ppt-api-prod",
          account_id: RC,
          d1_databases: [{ binding: "DB", database_name: "ppt-db-enam" }],
        },
        { prefix: "ppt", role: "api", project: "pupitre" }
      )
    ).toEqual({ "ppt-db-enam": "ppt-d1-enam-prod" })
  })

  test("names R2 buckets and buckets referenced in vars", () => {
    expect(
      suggestions(
        {
          name: "rac-app-prod",
          account_id: RC,
          r2_buckets: [
            { binding: "ASSETS_BUCKET", bucket_name: "rac-assets-prod" },
          ],
          vars: {
            PUBLIC_ASSETS_R2_BUCKET_NAME: "rbx-assets-prod",
            R2_BUCKET_NAME: "rac-r2-docs-prod",
          },
        },
        { prefix: "rac", role: "app", project: "react-accounting" }
      )
    ).toEqual({
      "rac-r2-docs-prod": "rac-docs-prod",
      "rbx-assets-prod": "rac-assets-prod",
    })
  })

  test("names queues, dead letter queues and workflows", () => {
    expect(
      suggestions(
        {
          name: "rbx-jobs-prod",
          account_id: OTHER_ACCOUNT,
          queues: {
            producers: [
              {
                binding: "STORAGE_OPT_QUEUE",
                queue: "rbx-storage-optimization",
              },
            ],
            consumers: [
              {
                queue: "rbx-storage-optimization",
                dead_letter_queue: "rbx-storage-optimization-dlq",
              },
            ],
          },
          workflows: [
            {
              binding: "PURCHASE_OCR_WORKFLOW",
              name: "rbx-purchase-ocr",
              class_name: "PurchaseOcrWorkflow",
            },
            {
              binding: "INBOUND_MAIL_WORKFLOW",
              name: "rbx-inbound-mail",
              class_name: "InboundMailWorkflow",
            },
          ],
        },
        {
          prefix: "rbx",
          role: "jobs",
          project: "contoso-box",
          accountId: OTHER_ACCOUNT,
        }
      )
    ).toEqual({
      "rbx-storage-optimization": "rbx-queue-storage-optimization-prod",
      "rbx-storage-optimization-dlq": "rbx-queue-storage-optimization-dlq-prod",
      "rbx-purchase-ocr": "rbx-wf-purchase-ocr-prod",
      "rbx-inbound-mail": "rbx-wf-inbound-mail-prod",
    })
  })

  test("names the AI Gateway of each deployment, any of the project's locally", () => {
    const config: WranglerConfig = {
      name: "gio-admin-local",
      account_id: RC,
      vars: { AI_GATEWAY_ID: "gio-ai-gateway-prod" },
      env: {
        production: {
          name: "gio-admin-prod",
          vars: { AI_GATEWAY_ID: "contoso-gateway" },
        },
        staging: {
          name: "gio-admin-staging",
          vars: { AI_GATEWAY_ID: "gio-ai-gateway-prod" },
        },
      },
    }

    expect(suggestions(config, { prefix: "gio" })).toEqual({
      "contoso-gateway": "gio-ai-gateway-prod",
      "gio-ai-gateway-prod": "gio-ai-gateway-staging",
    })
  })

  test("points service bindings at a Worker of the same environment", () => {
    const result = check(
      {
        name: "gio-web-local",
        account_id: RC,
        services: [{ binding: "API", service: "gio-admin-prod" }],
        env: {
          production: {
            name: "gio-web-prod",
            services: [{ binding: "API", service: "contoso-admin" }],
          },
        },
      },
      { prefix: "gio", role: "web" }
    )

    expect(
      result.violations.map((violation) => [violation.level, violation.value])
    ).toEqual([
      ["niveau haut", "gio-admin-prod"],
      ["env.production", "contoso-admin"],
    ])
  })

  test("wants UPPER_SNAKE bindings and the usage suffixes", () => {
    expect(
      suggestions({
        name: "adv-admin-local",
        account_id: RC,
        kv_namespaces: [{ binding: "authKv", id: "adv-kv-auth-local" }],
        ratelimits: [
          { name: "AUTH_RATE_LIMIT" },
          { name: "PUBLIC_RATE_LIMITER" },
        ],
        unsafe: { bindings: [{ name: "STRICT_LIMIT", type: "ratelimit" }] },
        workflows: [
          {
            binding: "EXPORT",
            name: "adv-wf-export-local",
            class_name: "ExportWorkflow",
          },
        ],
        queues: {
          producers: [{ binding: "MAILS", queue: "adv-queue-mails-local" }],
        },
        vars: { appName: "x" },
      })
    ).toEqual({
      authKv: "AUTH_KV",
      AUTH_RATE_LIMIT: "AUTH_RATE_LIMITER",
      STRICT_LIMIT: "STRICT_RATE_LIMITER",
      EXPORT: "EXPORT_WORKFLOW",
      MAILS: "MAILS_QUEUE",
      appName: "APP_NAME",
    })
  })

  test("wants PascalCase Durable Object classes", () => {
    expect(
      values({
        name: "adv-admin-local",
        account_id: RC,
        durable_objects: {
          bindings: [{ name: "REALTIME", class_name: "console_hub" }],
        },
      })
    ).toEqual(["console_hub"])
  })

  test("requires a well-formed account_id shared by the project", () => {
    expect(check({ name: "adv-admin-local" }).violations[0]?.message).toContain(
      "account_id absent"
    )
    expect(
      values({ name: "adv-admin-local", account_id: OTHER_ACCOUNT })
    ).toEqual([OTHER_ACCOUNT])
    expect(
      values(
        { name: "rbx-api-prod", account_id: OTHER_ACCOUNT },
        { prefix: "rbx", role: "api", accountId: OTHER_ACCOUNT }
      )
    ).toEqual([])
    expect(values({ name: "adv-admin-local", account_id: "acme" }).at(0)).toBe(
      "acme"
    )
  })

  test("gives a client deployment its own prefix", () => {
    const config: WranglerConfig = {
      name: "adv-admin-local",
      account_id: RC,
      env: {
        production: { name: "adv-admin-prod" },
        "atlas-tours": {
          name: "atl-admin-prod",
          d1_databases: [{ binding: "DB", database_name: "atl-d1-prod" }],
        },
        "desert-trips": { name: "adv-admin-desert" },
      },
    }

    const result = check(config)

    expect(
      result.violations.map((violation) => [violation.level, violation.subject])
    ).toEqual([["env.desert-trips", "préfixe client"]])
    expect(
      check(config, { clients: { "desert-trips": "dst" } }).violations[0]
        ?.suggestion
    ).toBe("dst-admin-prod")
  })

  test("tolerates the names listed in naming.legacy", () => {
    const result = check(
      {
        name: "adv-admin-local",
        account_id: RC,
        ratelimits: [{ name: "AUTH_RATE_LIMIT" }],
      },
      { legacy: ["AUTH_RATE_LIMIT"] }
    )

    expect(result.violations).toEqual([])
    expect(result.tolerated.map((violation) => violation.value)).toEqual([
      "AUTH_RATE_LIMIT",
    ])
    expect(formatNamingReport(result)).toContain("1 nom(s) hérité(s) toléré(s)")
  })
})

describe("external Workers", () => {
  test("a service binding may target a Worker listed in naming.externalWorkers", () => {
    const result = check(
      {
        name: "adv-web-local",
        account_id: RC,
        services: [{ binding: "CATALOG", service: "ctl-admin-local" }],
      },
      { role: "web", externalWorkers: ["ctl-admin-local"] }
    )

    expect(result.violations).toEqual([])
  })

  test("any other foreign Worker is still refused", () => {
    const result = check(
      {
        name: "adv-web-local",
        account_id: RC,
        services: [{ binding: "OTHER", service: "xyz-admin-local" }],
      },
      { role: "web", externalWorkers: ["ctl-admin-local"] }
    )

    expect(result.violations.map((violation) => violation.value)).toEqual([
      "xyz-admin-local",
    ])
  })
})

describe("naming helpers", () => {
  test("maps Wrangler env keys to environments", () => {
    expect(environmentOfKey(null)).toBe("local")
    expect(environmentOfKey("production")).toBe("prod")
    expect(environmentOfKey("staging")).toBe("staging")
    expect(environmentOfKey("dev")).toBe("dev")
    expect(environmentOfKey("atlas-tours")).toBeNull()
  })

  test("builds the resource forms of rules/cloudflare.md", () => {
    expect(
      resourcePattern("kv", "rbx", ["prod"]).test("rbx-kv-auth-prod")
    ).toBe(true)
    expect(resourcePattern("kv", "rbx", ["prod"]).test("rbx-kv-prod")).toBe(
      true
    )
    expect(resourcePattern("r2", "gio", ["prod"]).test("gio-r2-prod")).toBe(
      false
    )
    expect(
      resourcePattern("hyperdrive", "rbx", ["prod"]).test("rbx-hyperdrive-prod")
    ).toBe(true)
    expect(
      resourcePattern("ai_gateway", "gio", ["prod"]).test("gio-ai-gateway-prod")
    ).toBe(true)
    expect(
      resourcePattern("ai_gateway", "gio", ["prod"]).test(
        "gio-ai-gateway-main-prod"
      )
    ).toBe(false)
    expect(
      resourcePattern("queue", "rac", ["prod"]).test(
        "rac-queue-storage-optimization-prod"
      )
    ).toBe(true)
  })

  test("suggests a usage from the legacy name", () => {
    expect(
      suggestResourceName("r2", "bucket", { prefix: "adv", env: "prod" })
    ).toBe("adv-<usage>-prod")
    expect(
      suggestResourceName("d1", "fabrikam-motors-admin-local", {
        prefix: "adv",
        env: "local",
        project: "fabrikam-motors",
      })
    ).toBe("adv-d1-local")
  })
})
