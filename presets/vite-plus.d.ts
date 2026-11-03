import type { OxfmtConfig } from "vite-plus/fmt"
import type { DummyRuleMap, OxlintConfig, OxlintOverride } from "vite-plus/lint"

export interface RcFmtOptions extends Omit<OxfmtConfig, "ignorePatterns"> {
  ignorePatterns?: string[]
}

export interface RcLintOptions extends Omit<
  OxlintConfig,
  "ignorePatterns" | "rules" | "overrides"
> {
  ignorePatterns?: string[]
  rules?: DummyRuleMap
  overrides?: OxlintOverride[]
}

export type RcStagedConfig = Record<string, string | string[]>

export declare const fmtIgnorePatterns: string[]
export declare const lintIgnorePatterns: string[]
export declare const lintRules: DummyRuleMap
export declare const lintOverrides: OxlintOverride[]
export declare const staged: RcStagedConfig

export declare function rcFmt(options?: RcFmtOptions): OxfmtConfig
export declare function rcLint(options?: RcLintOptions): OxlintConfig

export default staged
