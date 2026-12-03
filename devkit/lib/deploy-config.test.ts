import { describe, expect, test } from "bun:test"

import { checkDeployConfig } from "./deploy-config"
import { placeholderIds, type WranglerConfig } from "./wrangler"

const LOCAL: WranglerConfig = {
  name: "adv-admin-local",
  d1_databases: [
    {
      binding: "DB",
      database_name: "adv-d1-local",
      database_id: "adv-d1-local",
    },
  ],
  kv_namespaces: [{ binding: "KV", id: "adv-kv-local" }],
  ratelimits: [{ name: "AUTH_RATE_LIMITER", namespace_id: "1001" }],
  vars: {
    APP_ENVIRONMENT: "local",
    BETTER_AUTH_URL: "http://localhost:3000",
    TURNSTILE_SECRET_KEY: "",
    WHATSAPP_ACCESS_TOKEN: "",
  },
  secrets: { required: ["BETTER_AUTH_SECRET"] },
}

const PRODUCTION = {
  name: "adv-admin-prod",
  d1_databases: [
    {
      binding: "DB",
      database_name: "adv-d1-prod",
      database_id: "44444444-4444-4444-8444-444444444444",
    },
  ],
  kv_namespaces: [{ binding: "KV", id: "5555555555555555aaaaaaaaaaaaaaaa" }],
  ratelimits: [{ name: "AUTH_RATE_LIMITER", namespace_id: "1001" }],
  vars: {
    APP_ENVIRONMENT: "production",
    BETTER_AUTH_URL: "https://admin.example.com",
  },
  secrets: { required: ["BETTER_AUTH_SECRET", "TURNSTILE_SECRET_KEY"] },
}

describe("checkDeployConfig", () => {
  test("accepts an env that redeclares the local vars, secrets and bindings", () => {
    const report = checkDeployConfig(
      { ...LOCAL, env: { production: PRODUCTION } },
      { optionalSecrets: ["WHATSAPP_ACCESS_TOKEN"] }
    )

    expect(report).toEqual({ errors: [], warnings: [] })
  })

  test("fails on a non-empty local var the env forgot", () => {
    const { BETTER_AUTH_URL: _, ...vars } = PRODUCTION.vars
    const report = checkDeployConfig({
      ...LOCAL,
      env: { production: { ...PRODUCTION, vars } },
    })

    expect(report.errors).toEqual([
      "wrangler.jsonc [env.production] : BETTER_AUTH_URL déclaré(s) au niveau local mais absent(s) des vars et de secrets.required (un environnement n'hérite pas des vars).",
    ])
  })

  test("only warns about an empty local slot that is neither a var, a secret nor optional", () => {
    const report = checkDeployConfig({
      ...LOCAL,
      env: { production: PRODUCTION },
    })

    expect(report.errors).toEqual([])
    expect(report.warnings[0]).toContain(
      "WHATSAPP_ACCESS_TOKEN vide(s) en local"
    )
  })

  test("fails on a binding the env does not redeclare, warns on one only the env has", () => {
    const report = checkDeployConfig(
      {
        ...LOCAL,
        env: {
          production: {
            ...PRODUCTION,
            ratelimits: [],
            send_email: [{ name: "EMAIL" }],
          },
        },
      },
      { optionalSecrets: ["WHATSAPP_ACCESS_TOKEN"] }
    )

    expect(report.errors).toEqual([
      "wrangler.jsonc [env.production] : binding(s) AUTH_RATE_LIMITER (ratelimit) absent(s) (un environnement n'hérite pas des bindings).",
    ])
    expect(report.warnings).toEqual([
      "wrangler.jsonc [env.production] : binding(s) EMAIL absent(s) du niveau local.",
    ])
  })

  test("warns about vars only a deployment declares", () => {
    const report = checkDeployConfig(
      {
        ...LOCAL,
        env: {
          production: {
            ...PRODUCTION,
            vars: { ...PRODUCTION.vars, MEDIA_PUBLIC_URL: "https://media" },
          },
        },
      },
      { optionalSecrets: ["WHATSAPP_ACCESS_TOKEN"] }
    )

    expect(report.warnings).toEqual([
      "wrangler.jsonc [env.production] : MEDIA_PUBLIC_URL absent(s) du niveau local (à déclarer, vide si optionnel, pour que le local les lise).",
    ])
  })

  test("leaves local-only bindings out of deployments, refuses them there", () => {
    const local = {
      ...LOCAL,
      d1_databases: [
        ...(LOCAL.d1_databases ?? []),
        {
          binding: "SITE_DB_DEMO",
          database_name: "adv-d1-site-demo-local",
          database_id: "adv-d1-site-demo-local",
        },
      ],
    }
    const options = {
      optionalSecrets: ["WHATSAPP_ACCESS_TOKEN"],
      localOnlyBindings: ["SITE_DB_DEMO"],
    }

    expect(
      checkDeployConfig({ ...local, env: { production: PRODUCTION } }, options)
        .errors
    ).toEqual([])

    const deployed = {
      ...PRODUCTION,
      d1_databases: [
        ...PRODUCTION.d1_databases,
        {
          binding: "SITE_DB_DEMO",
          database_name: "adv-d1-site-demo-prod",
          database_id: "66666666-6666-4666-8666-666666666666",
        },
      ],
    }

    expect(
      checkDeployConfig({ ...local, env: { production: deployed } }, options)
        .errors
    ).toEqual([
      "wrangler.jsonc [env.production] : binding(s) SITE_DB_DEMO réservé(s) au local par localOnlyBindings, mais déclaré(s) dans ce déploiement.",
    ])
  })

  test("warns about placeholder ids, fails on them with --strict", () => {
    const placeholder = {
      ...PRODUCTION,
      d1_databases: [
        {
          binding: "DB",
          database_name: "adv-d1-prod",
          database_id: "00000000-0000-0000-0000-000000000000",
        },
      ],
      kv_namespaces: [
        { binding: "KV", id: "00000000000000000000000000000000" },
      ],
    }
    const config = { ...LOCAL, env: { production: placeholder } }
    const options = { optionalSecrets: ["WHATSAPP_ACCESS_TOKEN"] }

    expect(checkDeployConfig(config, options).warnings).toEqual([
      "wrangler.jsonc [env.production] : identifiants factices pour D1 adv-d1-prod, KV KV (crée les ressources et colle leurs ids).",
    ])
    expect(
      checkDeployConfig(config, { ...options, strict: true }).errors
    ).toHaveLength(1)
  })

  test("fails on an env without name and warns about a config without env", () => {
    expect(checkDeployConfig({ name: "adv-web-prod" }).warnings[0]).toContain(
      "aucun bloc env"
    )
    expect(
      checkDeployConfig({ name: "x", env: { production: {} } }).errors
    ).toEqual(["wrangler.jsonc [env.production] : pas de name."])
  })
})

describe("placeholderIds", () => {
  test("names the resources that were never created", () => {
    expect(
      placeholderIds({
        d1_databases: [
          {
            database_id: "00000000-0000-0000-0000-000000000000",
            database_name: "adv-d1-prod",
          },
        ],
        kv_namespaces: [
          { binding: "KV", id: "00000000000000000000000000000000" },
        ],
        hyperdrive: [{ binding: "HYPERDRIVE", id: "0000" }],
      })
    ).toEqual(["D1 adv-d1-prod", "KV KV", "Hyperdrive HYPERDRIVE"])
    expect(
      placeholderIds({ d1_databases: [{ database_id: "4f0c2a7e" }] })
    ).toEqual([])
  })
})
