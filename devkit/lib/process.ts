export interface RunOptions {
  cwd?: string
  env?: Record<string, string | undefined>
  input?: string
  inherit?: boolean
}

export interface RunResult {
  exitCode: number
  stdout: string
  stderr: string
}

export type Runner = (command: string[], options?: RunOptions) => RunResult

export const runCommand: Runner = (command, options = {}) => {
  try {
    const result = Bun.spawnSync(command, {
      cwd: options.cwd,
      env: { ...process.env, ...options.env },
      stdin:
        options.input === undefined
          ? "inherit"
          : new TextEncoder().encode(options.input),
      stdout: options.inherit ? "inherit" : "pipe",
      stderr: options.inherit ? "inherit" : "pipe",
    })

    return {
      exitCode: result.exitCode ?? 1,
      stdout: result.stdout?.toString() ?? "",
      stderr: result.stderr?.toString() ?? "",
    }
  } catch (error) {
    return {
      exitCode: 127,
      stdout: "",
      stderr: error instanceof Error ? error.message : String(error),
    }
  }
}
