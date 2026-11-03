import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"

import type { RunOptions, RunResult, Runner } from "./process"

const created: string[] = []

export function tempDir(label = "rc-kit-"): string {
  const dir = mkdtempSync(join(tmpdir(), label))

  created.push(dir)

  return dir
}

export function cleanupTempDirs(): void {
  for (const dir of created.splice(0)) {
    rmSync(dir, { force: true, recursive: true })
  }
}

export function writeTree(
  root: string,
  files: Record<string, string | object>
): string {
  for (const [path, content] of Object.entries(files)) {
    const file = join(root, path)

    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(
      file,
      typeof content === "string"
        ? content
        : `${JSON.stringify(content, null, 2)}\n`
    )
  }

  return root
}

export interface RecordedCall {
  command: string[]
  options: RunOptions
}

export function fakeRunner(
  respond: (
    command: string[],
    options: RunOptions
  ) => Partial<RunResult> | undefined
): { runner: Runner; calls: RecordedCall[] } {
  const calls: RecordedCall[] = []

  return {
    calls,
    runner: (command, options = {}) => {
      calls.push({ command, options })

      return {
        exitCode: 0,
        stdout: "",
        stderr: "",
        ...respond(command, options),
      }
    },
  }
}
