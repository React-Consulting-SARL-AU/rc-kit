export interface RunOptions {
  cwd?: string
  env?: Record<string, string | undefined>
  input?: string
  inherit?: boolean
  timeoutMs?: number
}

export interface RunResult {
  exitCode: number
  stdout: string
  stderr: string
  timedOut?: boolean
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
      timeout: options.timeoutMs,
    })

    return {
      exitCode: result.exitCode ?? 1,
      stdout: result.stdout?.toString() ?? "",
      stderr: result.stderr?.toString() ?? "",
      timedOut: result.exitedDueToTimeout === true,
    }
  } catch (error) {
    return {
      exitCode: 127,
      stdout: "",
      stderr: error instanceof Error ? error.message : String(error),
    }
  }
}

const FORWARDED_SIGNALS = ["SIGINT", "SIGTERM"] as const

export async function runInheritedAsync(
  command: readonly string[],
  options: { cwd?: string; env?: Record<string, string | undefined> } = {}
): Promise<number> {
  let child: ReturnType<typeof Bun.spawn>

  try {
    child = Bun.spawn([...command], {
      cwd: options.cwd,
      env: { ...process.env, ...options.env },
      stdio: ["inherit", "inherit", "inherit"],
    })
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))

    return 1
  }

  const forward = (signal: NodeJS.Signals): void => {
    child.kill(signal)
  }

  for (const signal of FORWARDED_SIGNALS) {
    process.on(signal, forward)
  }

  try {
    return await child.exited
  } finally {
    for (const signal of FORWARDED_SIGNALS) {
      process.off(signal, forward)
    }
  }
}
