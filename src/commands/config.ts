/** `config`: which sources there are, by which tags, and in which file. */

import { type Config, createConfig, readConfig } from "../core/config.ts";

export interface ConfigReport extends Config {
  /** How many sources have each tag, the most used first. */
  tags: Record<string, number>;
}

export function showConfig({ init }: { init?: boolean }): ConfigReport {
  if (init) createConfig();
  const config = readConfig();
  const byTag = Map.groupBy(
    config.sources.flatMap(({ tags }) => tags),
    (tag) => tag,
  );
  const counts = [...byTag].map(([tag, uses]) => [tag, uses.length] as const).sort((a, b) => b[1] - a[1]);
  return { ...config, tags: Object.fromEntries(counts) };
}
