"use client";

import Image from "next/image";
import Link from "next/link";
import { useDeferredValue, useState, startTransition } from "react";
import { ArrowRight } from "lucide-react";
import { fill, localizeCopy, localizeText, type Locale } from "../lib/locale";
import type { UiCopy } from "../lib/ui-copy/en";
import type { CaseStudyMeta } from "../lib/schemas";

type WorkShowcaseProps = {
  locale: Locale;
  caseStudies: CaseStudyMeta[];
  copy: UiCopy["work"];
  /** Case studies tag services by their English name; this maps each one to the page language. */
  serviceNames?: Record<string, string>;
  showFilters?: boolean;
};

type FilterOption = {
  key: string;
  label: string;
};

function buildFilters(
  copy: UiCopy["work"],
  serviceNames: Record<string, string>,
  studies: CaseStudyMeta[],
): FilterOption[] {
  const base: FilterOption[] = [
    {
      key: "all",
      label: copy.allProjects,
    },
  ];

  const serviceLabels = Array.from(new Set(studies.flatMap((study) => study.services)));
  const serviceFilters = serviceLabels.slice(0, 4).map((service) => ({
    key: service,
    label: serviceNames[service] ?? service,
  }));

  return [...base, ...serviceFilters];
}

function statusLabel(study: CaseStudyMeta, copy: UiCopy["work"]) {
  if (study.status === "coming-soon") {
    return { label: copy.comingSoon, live: false };
  }
  if (study.publicLinks.liveUrl) {
    return { label: copy.live, live: true };
  }
  return null;
}

export function WorkShowcase({ locale, caseStudies, copy, serviceNames = {}, showFilters = true }: WorkShowcaseProps) {
  const filters = buildFilters(copy, serviceNames, caseStudies);
  const [activeFilter, setActiveFilter] = useState<string>(filters[0]?.key ?? "all");
  const deferredFilter = useDeferredValue(activeFilter);
  const isFiltering = deferredFilter !== activeFilter;
  // The work page has only its h1 above the cards; the home page has a section h2.
  const CardHeading = showFilters ? "h2" : "h3";
  const filteredStudies =
    deferredFilter === "all"
      ? caseStudies
      : caseStudies.filter((study) => study.services.includes(deferredFilter));

  return (
    <>
      {showFilters ? (
        <>
          <div className="mt-8 flex flex-wrap items-center gap-2">
            {filters.map((filter) => {
              const isActive = filter.key === activeFilter;
              return (
                <button
                  key={filter.key}
                  type="button"
                  onClick={() => {
                    startTransition(() => {
                      setActiveFilter(filter.key);
                    });
                  }}
                  className={`filter-chip ${isActive ? "is-active" : ""}`}
                  aria-pressed={isActive}
                >
                  {filter.label}
                </button>
              );
            })}
          </div>

          <div className="mt-3 text-sm text-[var(--muted)]" role="status" aria-live="polite">
            {fill(copy.projectsShown, { count: filteredStudies.length })}
          </div>
        </>
      ) : null}

      <div className="work-grid mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3" data-filtering={isFiltering}>
        {filteredStudies.map((study, index) => {
          const preview = study.previewMedia[0];
          const isRedacted = study.privacy === "redacted";
          const status = statusLabel(study, copy);
          const href = `/${locale}/work/${study.slug}`;

          return (
            <article
              key={study.slug}
              className="work-card glass-panel group relative flex flex-col overflow-hidden rounded-[1.25rem]"
            >
              <div className="relative aspect-[16/10] overflow-hidden border-b border-[var(--border)] bg-[var(--background-strong)]">
                <Image
                  src={preview.src}
                  alt={preview.alt}
                  fill
                  className="object-cover object-top transition duration-500 group-hover:scale-[1.03]"
                  sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
                  priority={index === 0 && showFilters}
                />
                <div className="absolute start-3 top-3 flex gap-2">
                  {status ? (
                    <span className="chip gap-1.5 bg-[var(--surface)]/95 text-xs font-semibold">
                      {status.live ? <span className="live-dot" aria-hidden /> : null}
                      {status.label}
                    </span>
                  ) : null}
                  {isRedacted ? (
                    <span className="chip bg-[var(--surface)]/95 text-xs font-semibold">
                      {copy.confidential}
                    </span>
                  ) : null}
                </div>
              </div>
              <div className="flex flex-1 flex-col p-6">
                <p className="text-xs uppercase tracking-[0.12em] text-[var(--muted)]">
                  {localizeText(study.clientLabel, locale)} · {study.year}
                </p>
                <CardHeading className="mt-3 text-2xl font-bold tracking-[-0.03em] text-balance">
                  <Link href={href} className="after:absolute after:inset-0 after:content-['']">
                    {localizeCopy(study.title, locale)}
                  </Link>
                </CardHeading>
                <p className="mt-3 flex-1 text-pretty text-sm leading-7 text-[var(--muted)]">
                  {localizeCopy(study.summary, locale)}
                </p>
                <div className="mt-5 flex flex-wrap gap-1.5">
                  {study.stack.slice(0, 4).map((entry) => localizeText(entry, locale)).map((item) => (
                    <span key={item} className="chip">
                      {item}
                    </span>
                  ))}
                </div>
                <p className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[var(--accent-strong)]">
                  {copy.openCaseStudy}
                  <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1 rtl:group-hover:-translate-x-1" />
                </p>
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}
