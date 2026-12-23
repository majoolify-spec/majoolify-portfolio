import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ContactForm } from "../components/contact-form";
import { ui } from "../lib/ui-copy";

describe("contact form", () => {
  it("asks the browser for the same minimum lengths the API enforces", () => {
    const html = renderToStaticMarkup(
      createElement(ContactForm, { locale: "fr", labels: ui("fr").contactForm, submitLabel: "Envoyer", successMessage: "Merci" }),
    );
    expect(html).toMatch(/<input[^>]*name="name"[^>]*minlength="2"/i);
    expect(html).toMatch(/<textarea[^>]*name="brief"[^>]*minlength="10"/i);
  });
});
