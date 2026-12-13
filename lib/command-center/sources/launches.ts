import "server-only";
import { toDay } from "../days";
import { fetchJson, postJson, SourceError } from "../http";
import { PRODUCTS, type LaunchData } from "../types";

type Post = { name: string; votesCount: number; commentsCount: number; featuredAt: string | null; createdAt: string; url: string };

/** Launches that are already public. Product Hunt does not share a planned date here, so those are reminders. */
export async function readLaunches(): Promise<LaunchData> {
  const answer = await fetchJson<{ data?: { viewer?: { user?: { madePosts?: { edges: { node: Post }[] } } } }; errors?: unknown[] }>(
    "Product Hunt",
    "https://api.producthunt.com/v2/api/graphql",
    postJson({ query: "{ viewer { user { madePosts(first: 20) { edges { node { name votesCount commentsCount featuredAt createdAt url } } } } } }" }, { authorization: `Bearer ${process.env.PRODUCT_HUNT_TOKEN}` }),
  );
  if (answer.errors?.length || !answer.data?.viewer) throw new SourceError("Product Hunt refused the question");
  return {
    launches: (answer.data.viewer.user?.madePosts?.edges ?? []).flatMap(({ node }) => {
      const product = PRODUCTS.find((name) => node.name.toLowerCase().startsWith(name.toLowerCase()));
      return product ? [{ product, name: node.name, date: toDay(node.featuredAt ?? node.createdAt), votes: node.votesCount, comments: node.commentsCount, url: node.url }] : [];
    }),
  };
}
