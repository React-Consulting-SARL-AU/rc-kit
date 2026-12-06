import { writeFileSync } from "node:fs"
import { basename, resolve } from "node:path"

import { booleanFlag, stringFlag } from "../lib/args"
import {
  auditFailed,
  formatAuditMarkdown,
  formatAuditText,
  loadProject,
  runAudit,
} from "../lib/audit"
import { formatNamingReport } from "../lib/naming"
import { deployConfigForProject, namingForProject } from "../lib/project-checks"
import { type Command, loadProjectConfig } from "./context"

export const checkNaming: Command = {
  usage: "rc check:naming",
  summary:
    "vérifie le nommage Cloudflare de chaque wrangler.jsonc (rules/cloudflare.md)",
  details:
    "Workers, D1, R2, KV locaux, queues, workflows, Vectorize, AI Gateway et buckets cités dans les vars, cibles des bindings de service, casse des bindings, suffixes _RATE_LIMITER / _WORKFLOW / _QUEUE, account_id. Les noms de naming.legacy sont tolérés.",
  run(context) {
    const loaded = loadProjectConfig(context)
    let failed = false

    for (const entry of namingForProject(loaded)) {
      if (entry.error) {
        console.error(`${entry.app} : ${entry.error}`)
        failed = true
        continue
      }

      if (entry.result) {
        console.log(
          `${entry.file}\n${formatNamingReport(entry.result).replace(/^/gm, "  ")}`
        )
        failed ||= entry.result.violations.length > 0
      }
    }

    return failed ? 1 : 0
  },
}

export const checkDeployConfig: Command = {
  usage: "rc check:deploy-config [--strict]",
  summary:
    "vérifie que chaque env Wrangler redéclare les vars et bindings du local",
  details:
    "Un environnement n'hérite ni des vars ni des bindings. --strict refuse les ids factices (zéros) des déploiements.",
  run(context) {
    const loaded = loadProjectConfig(context)
    const strict = booleanFlag(context.args, "strict")
    let failed = false

    for (const entry of deployConfigForProject(loaded, strict)) {
      if (entry.error) {
        console.error(`${entry.app} : ${entry.error}`)
        failed = true
        continue
      }

      const { errors = [], warnings = [] } = entry.result ?? {}

      for (const warning of warnings) {
        console.warn(`avertissement : ${warning}`)
      }

      for (const error of errors) {
        console.error(`erreur : ${error}`)
      }

      if (errors.length === 0) {
        console.log(
          `${entry.file} : chaque déploiement redéclare ses vars et bindings.`
        )
      }

      failed ||= errors.length > 0
    }

    return failed ? 1 : 0
  },
}

export const audit: Command = {
  usage: "rc audit [--format md|text] [--output <fichier>]",
  summary: "rapport de conformité du projet aux règles du kit",
  valueFlags: ["format", "output"],
  run(context) {
    const format = stringFlag(context.args, "format") ?? "md"

    if (format !== "md" && format !== "text") {
      throw new Error("--format attend md ou text.")
    }

    const input = {
      root: context.root,
      config: stringFlag(context.args, "config"),
    }
    const checks = runAudit(input)
    const project =
      loadProject(input).loaded?.config.project ?? basename(context.root)
    const report =
      format === "md"
        ? formatAuditMarkdown(checks, {
            project,
            root: context.root,
            date: new Date().toISOString().slice(0, 10),
          })
        : formatAuditText(checks, { project })
    const output = stringFlag(context.args, "output")

    if (output) {
      writeFileSync(resolve(output), report)
      console.log(`Rapport écrit dans ${resolve(output)}`)
    } else {
      process.stdout.write(report)
    }

    return auditFailed(checks) ? 1 : 0
  },
}
