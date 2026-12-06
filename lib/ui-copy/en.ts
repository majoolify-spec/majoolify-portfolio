/**
 * Interface text for the public site. Every other locale file must have the same shape (see ./index.ts).
 * `{name}` placeholders are filled with `fill()` from lib/locale.
 */
export const en = {
  chrome: {
    tagline: "Full-stack developer · Tunis",
    startProject: "Start a project",
    language: "Language",
    footerWork: "Work",
    footerServices: "Services",
    footerAbout: "About",
    footerContact: "Contact",
    footerPrivacy: "Privacy",
    analyticsSettings: "Analytics settings",
    registered: "Registered in {country}. Built by Ahmed Majoul.",
    country: "Tunisia",
    location: "Tunis, Tunisia",
  },
  theme: {
    toDark: "Switch to dark mode",
    toLight: "Switch to light mode",
  },
  home: {
    skipToContent: "Skip to content",
    liveProducts: "Live products",
    inNumbers: "Studio in numbers",
    aboutMe: "About me",
    skillsTitle: "What I can do for your product",
    skillsIntro: "Eight disciplines I practise on live products, with the tools I use every week.",
    visit: "Visit {host}",
    readCaseStudy: "Read the case study",
  },
  profile: {
    openToProjects: "Open to new projects",
    languagesLabel: "Languages: ",
    emailMe: "Email me",
    moreAboutMe: "More about me",
    tools: "Tools",
  },
  work: {
    allProjects: "All projects",
    comingSoon: "Coming soon",
    live: "Live",
    confidential: "Confidential",
    projectsShown: "{count} projects shown",
    openCaseStudy: "Open case study",
    portfolio: "Portfolio",
    portfolioNote: "Case studies, from launched products to concepts and prototypes.",
  },
  services: {
    bestFit: "Best fit",
    bestFitBody:
      "Founders and small teams who want one developer to take a product from brief to launch: web app, extension or mobile app.",
    discuss: "Discuss this service",
  },
  contactPage: {
    whatToSend: "What to send",
    sendItems: [
      "What you are building or trying to improve.",
      "Current technical stack, timeline, and launch pressure.",
      "The product outcome that needs to be true after delivery.",
    ],
  },
  about: {
    skills: "Skills",
    skillsTitle: "What I can do for your product.",
    trackRecord: "Track record",
    trackRecordTitle: "Proof, live on the web.",
  },
  privacy: {
    eyebrow: "Privacy",
    title: "Privacy notice",
    intro: "A plain-language note on what the portfolio contact form collects and how Majoolify uses inquiry information.",
    sections: [
      {
        title: "What is collected",
        body: "The contact form asks for your name, email address, company or product context, and project brief. A hidden anti-spam field may also be submitted by automated bots.",
      },
      {
        title: "How it is used",
        body: "Submitted information is used only to review the inquiry, respond to the project request, and decide whether Majoolify is a practical fit for the work.",
      },
      {
        title: "Where it is sent",
        body: "When email delivery is configured, the inquiry is delivered to Majoolify by email through the configured transactional email provider.",
      },
      {
        title: "Retention and requests",
        body: "You can request deletion or correction of inquiry information by emailing {email}.",
      },
    ],
    analyticsTitle: "Analytics",
    analyticsBody: [
      "With your permission, Google Analytics sets cookies to count visits and see which pages are read. It is never used for advertising, and nothing loads until you choose Allow.",
      "A cookie-free counter (Umami) may record page views and contact-form submissions without identifying you. It stays off if you decline below or your browser sends Global Privacy Control.",
      "Cookieless, aggregate Ahrefs Web Analytics measures visits without cookies and without identifying you.",
    ],
  },
  caseStudy: {
    titleSuffix: "case study",
    back: "Back to portfolio",
    liveDemo: "Live demo",
    figmaFile: "Figma file",
    repository: "Repository",
    role: "Role",
    redactedTitle: "Some client details are intentionally withheld.",
    redactedBody:
      "The delivery approach, outcomes, and technical framing are real. Sensitive identity and operational details stay private.",
    gallery: "Selected visuals",
    nextKicker: "Your product next",
    nextTitle: "Want something like this built?",
  },
  contactForm: {
    name: "Your name",
    email: "Email address",
    company: "Company or product",
    brief: "Project brief",
    error: "Something failed. Send Ahmed an email directly instead.",
    sending: "Sending...",
  },
  analytics: {
    banner: "May I use Google Analytics cookies to see which pages are useful? Nothing is shared for advertising.",
    privacy: "Privacy",
    allow: "Allow",
    decline: "Decline",
    label: "Analytics consent",
    granted: "Analytics allowed.",
    denied: "Analytics declined.",
    none: "No choice saved yet.",
  },
  meta: {
    workTitle: "Work",
    workDescription:
      "Case studies by Majoolify: Wishfora, PromptVar and ViewportKit, three products built and launched in 2026, plus concepts and prototypes.",
    servicesTitle: "Services",
    servicesDescription:
      "Hire Majoolify, a full-stack developer, to build web apps, Chrome extensions, Expo mobile apps and AI features, from the brief to launch.",
    contactTitle: "Contact",
    contactDescription:
      "Send Majoolify a short project brief for a web app, Chrome extension or mobile app. Ahmed Majoul replies within 24 hours.",
    aboutTitle: "About Ahmed Majoul",
    aboutDescription:
      "Ahmed Majoul is a full-stack developer in Tunis: Next.js, React, Supabase, Chrome extensions, Expo apps, AI features and SEO.",
    privacyTitle: "Privacy",
    privacyDescription: "How Majoolify handles contact-form information, optional consent-based analytics and cookieless, aggregate visit measurement.",
    shippedProducts: "Shipped products",
    manifestName: "{founder}'s software studio",
  },
};

type Widen<T> = T extends string
  ? string
  : T extends readonly (infer U)[]
    ? Widen<U>[]
    : { [K in keyof T]: Widen<T[K]> };

export type UiCopy = Widen<typeof en>;
