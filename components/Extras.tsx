import { AGENDA, FEATURED_PROJECTS, PARTNERS } from '@/lib/content';

// Right column under the chat, styled like YouTube's "up next" list.
export function FeaturedProjects() {
  return (
    <section className="rail" aria-labelledby="rail-title">
      <h2 id="rail-title" className="rail-title">
        Featured celebrations
      </h2>
      <ul className="rail-list">
        {FEATURED_PROJECTS.map((p) => (
          <li key={p.href}>
            <a href={p.href} className="rail-item" target="_blank" rel="noopener noreferrer">
              <span className="rail-thumb">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.image} alt="" loading="lazy" width={168} height={94} />
                <span className="rail-kind">{p.kind}</span>
              </span>
              <span className="rail-text">
                <span className="rail-name">{p.title}</span>
                <span className="rail-meta">{p.partner}</span>
                <span className="rail-meta">{p.place}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Under the description: the running order, then partner logos (if any are listed).
export function Agenda() {
  return (
    <section className="block" aria-labelledby="agenda-title">
      <h2 id="agenda-title" className="block-title">
        Launch agenda
      </h2>
      <ol className="agenda">
        {AGENDA.map((item) => (
          <li key={item.time + item.title} className="agenda-row">
            <span className="agenda-time">{item.time}</span>
            <span className="agenda-text">
              <span className="agenda-name">{item.title}</span>
              <span className="agenda-detail">{item.detail}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Partners() {
  if (PARTNERS.length === 0) return null;
  return (
    <section className="block" aria-labelledby="partners-title">
      <h2 id="partners-title" className="block-title">
        Our partners
      </h2>
      <ul className="partners">
        {PARTNERS.map((p) => (
          <li key={p.name} className="partner" title={p.name}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.logo} alt={p.name} loading="lazy" />
          </li>
        ))}
      </ul>
      <p className="partners-note">Logos belong to their owners.</p>
    </section>
  );
}
