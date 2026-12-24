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
    // React decides the attribute order, so look inside the whole tag.
    const nameInput = html.match(/<input[^>]*name="name"[^>]*>/i)?.[0] ?? "";
    const briefArea = html.match(/<textarea[^>]*name="brief"[^>]*>/i)?.[0] ?? "";
    expect(nameInput).toMatch(/minlength="2"/i);
    expect(briefArea).toMatch(/minlength="10"/i);
  });
});
