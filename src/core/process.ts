/** Running another program, and leaving nothing behind when trendbox stops. */

import { type ChildProcess, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { delimiter, join } from "node:path";
import { text } from "node:stream/consumers";

const children = new Set<ChildProcess>();
const GROUPS = process.platform !== "win32"; // a child leads its own group, so that what it started stops with it

process.on("exit", () => {
  for (const child of children) killTree(child);
});
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) process.on(signal, () => process.exit(130));

function killTree(child: ChildProcess): void {
  try {
    if (GROUPS && child.pid) process.kill(-child.pid, "SIGKILL");
    else child.kill();
  } catch {
    // it has just ended by itself
  }
}

interface Done {
  /** Null when it ran out of `patience` and was stopped. */
  code: number | null;
  out: string;
  err: string;
}

/** Runs `program` for at most `patience` milliseconds. */
export async function run(program: string, args: string[], env: NodeJS.ProcessEnv, patience: number): Promise<Done> {
  const child = spawn(program, args, { stdio: ["ignore", "pipe", "pipe"], env, detached: GROUPS });
  children.add(child);
  const timer = setTimeout(() => killTree(child), patience);
  try {
    const ended = new Promise<number | null>((resolve, reject) => child.on("error", reject).on("close", resolve));
    const [code, out, err] = await Promise.all([ended, text(child.stdout), text(child.stderr)]);
    return { code, out, err };
  } finally {
    clearTimeout(timer);
    children.delete(child);
  }
}

/** Where `program` is, when it is installed. */
export function findOnPath(program: string): string | undefined {
  const name = process.platform === "win32" ? `${program}.exe` : program;
  return (process.env.PATH ?? "")
    .split(delimiter)
    .filter(Boolean)
    .map((folder) => join(folder, name))
    .find(existsSync);
}
