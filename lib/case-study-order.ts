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

export function hostnameOf(url: string) {
  return new URL(url).hostname.replace(/^www\./, "");
}
