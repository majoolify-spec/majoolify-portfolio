import type { Locale } from "../locale";
import { ar } from "./ar";
import { de } from "./de";
import { en, type UiCopy } from "./en";
import { es } from "./es";
import { fr } from "./fr";
import { it } from "./it";

export type { UiCopy };

const catalogs: Record<Locale, UiCopy> = { en, fr, ar, es, de, it };

/** Interface text for one locale. Server components call this; client components get the slice they need as a prop. */
export function ui(locale: Locale): UiCopy {
  return catalogs[locale];
}
