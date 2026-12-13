import { LINKS } from "../../lib/command-center/config";
import { Logo, type View } from "./parts";

/** Every console behind the numbers, one click away. */
export function Pages({ view }: { view: View }) {
  const links = LINKS.filter((link) => view.scope === "All" || link.product === "All" || link.product === view.scope);
  return [...new Set(links.map((link) => link.group))].map((group) => (
    <section key={group}>
      <h2 className="cc-g">{group}</h2>
      <ul className="cc-links">
        {links
          .filter((link) => link.group === group)
          .map((link) => (
            <li key={link.name}>
              <a className="cc-link" href={link.url} target="_blank" rel="noreferrer">
                <Logo file={link.icon} />
                <span>
                  <strong>{link.name}</strong>
                  <span className="cc-mut cc-sm">{link.note}</span>
                </span>
              </a>
            </li>
          ))}
      </ul>
    </section>
  ));
}
