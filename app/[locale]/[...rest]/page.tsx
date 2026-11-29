import { notFound } from "next/navigation";

// Any path deeper than the known routes (e.g. /en/old/page) renders the localized 404.
export default function CatchAllPage() {
  notFound();
}
