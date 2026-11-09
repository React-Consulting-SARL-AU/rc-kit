import { join } from "node:path"

export const KIT_ROOT = join(import.meta.dir, "..", "..")
export const SCHEMA_PATH = join(KIT_ROOT, "schema", "rc.config.schema.json")
export const RULES_DIR = join(KIT_ROOT, "rules")
export const TEMPLATE_DIR = join(KIT_ROOT, "template")
export const REGISTRY_SERVER = join(KIT_ROOT, "registry", "serve.ts")
export const CONFIG_FILE = "rc.config.json"
