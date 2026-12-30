/** `pnpm try [provider…]`: reads the example of each provider for real, for sites change and no check without a network
 *  sees it. */

import { providers } from "../src/providers/index.ts";
import { findNormal } from "../src/ranking/heat.ts";

const names = process.argv.slice(2);
const chosen = providers.filter(({ name }) => !names.length || names.includes(name));
if (!chosen.length) {
  console.error(`usage: pnpm try [${providers.map(({ name }) => name).join(" | ")}]`);
  process.exit(2);
}

await Promise.all(
  chosen.map(async ({ name, example, listPosts }) => {
    try {
      const posts = await listPosts(new URL(example));
      const counted = posts.filter((post) => post.count !== null).length;
      const dated = posts.filter((post) => post.publishedAt).length;
      if (!posts.length || posts.some((post) => !URL.canParse(post.url)))
        throw new Error("no posts, or one with no link");
      console.log(
        `ok      ${name}: ${posts.length} posts, ${counted} counted, ${dated} dated, normal ${findNormal(posts)}`,
      );
    } catch (error) {
      console.log(`FAILED  ${name}: ${(error as Error).message}`);
      process.exitCode = 1;
    }
  }),
);
