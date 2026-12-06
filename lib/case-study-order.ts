import type { CaseStudyMeta } from "./schemas";

export function orderCaseStudies(studies: CaseStudyMeta[]) {
  return [...studies].sort((left, right) => {
    if (left.featured !== right.featured) {
      return Number(right.featured) - Number(left.featured);
    }

    const leftOrder = left.order ?? Number.MAX_SAFE_INTEGER;
    const rightOrder = right.order ?? Number.MAX_SAFE_INTEGER;
    if (leftOrder !== rightOrder) {
      return leftOrder - rightOrder;
    }

    return right.year - left.year;
  });
}

export function filterVisibleCaseStudies(studies: CaseStudyMeta[]) {
  return studies.filter((study) => study.status !== "draft");
}

/** Shipped products are featured, public studies with a live site; everything else is "other work". */
export function splitCaseStudies(studies: CaseStudyMeta[]) {
  const shipped = studies.filter(
    (study) => study.featured && study.privacy === "public" && Boolean(study.publicLinks.liveUrl),
  );
  const other = studies.filter((study) => !shipped.includes(study));
  return { shipped, other };
}

/** Links to a product's own locale root (e.g. wishfora.com/fr) so visitors skip its language redirect. */
export function liveHref(url: string, locale: string) {
  const parsed = new URL(url);
  if (parsed.hostname.endsWith("wishfora.com") && /^\/(?:[a-z]{2})?\/?$/.test(parsed.pathname)) {
    parsed.pathname = `/${locale}`;
    return parsed.toString();
  }
  return url;
}

export function hostnameOf(url: string) {
  return new URL(url).hostname.replace(/^www\./, "");
}
