import Image from "next/image";
import { profile } from "@/data/profile";

type Publication = (typeof profile.publications)[number];

const ME = "Divyanshu Goyal";

// Author list with my name emphasized.
function Authors({ names }: { names: string }) {
  const [before, ...after] = names.split(ME);
  return (
    <p className="text-[13px] text-[var(--text-tertiary)] mt-1">
      {before}
      {after.length > 0 && <span className="font-medium text-[var(--text)]">{ME}</span>}
      {after.join(ME)}
    </p>
  );
}

// Filed but unpublished patents have no link, so the title stays plain text.
function Title({ pub }: { pub: Publication }) {
  const base = "text-[15px] font-bold text-[var(--text)] leading-snug";
  if (!pub.link) return <h4 className={base}>{pub.title}</h4>;
  return (
    <a href={pub.link} target="_blank" rel="noopener noreferrer" className="group/title">
      <h4 className={`${base} group-hover/title:text-[var(--accent)] transition-colors`}>
        {pub.title}
      </h4>
    </a>
  );
}

function ExternalLink({ pub }: { pub: Publication }) {
  if (!pub.link) return <span className="hidden sm:block w-3.5" aria-hidden />;
  return (
    <a href={pub.link} target="_blank" rel="noopener noreferrer" aria-label={`Open ${pub.title}`}>
      <svg className="w-3.5 h-3.5 text-[var(--text-tertiary)] hover:text-[var(--accent)] transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
      </svg>
    </a>
  );
}

function patentStatus(venue: string) {
  if (venue.includes("Granted")) return "Granted";
  if (venue.includes("Filed")) return "Filed";
  return "Published application";
}

export default function Publications() {
  // Newest first. Stable sort preserves the data order within the same year.
  const items = [...profile.publications].sort(
    (a, b) => Number(b.year) - Number(a.year)
  );
  const papers = items.filter((p) => !p.venue.includes("Patent"));
  // Granted patents lead the list.
  const patents = items
    .filter((p) => p.venue.includes("Patent"))
    .sort((a, b) => Number(b.venue.includes("Granted")) - Number(a.venue.includes("Granted")));

  const label = "text-xs font-mono text-[var(--text-tertiary)] uppercase tracking-widest mb-3";

  return (
    <section id="publications" className="relative py-8 sm:py-10 bg-[var(--bg)] overflow-hidden">
      <div className="relative max-w-7xl mx-auto px-6 sm:px-8 lg:px-16">
        <div className="mb-4 sm:mb-6">
          <h2 className="text-2xl font-bold text-[var(--text)] mb-1 tracking-tight">
            Publications & Patents
          </h2>
        </div>

        <h3 className={label}>Papers</h3>
        <div className="relative">
          {/* Timeline rail */}
          <div className="absolute left-[7px] top-3 bottom-3 w-px bg-[var(--border)]" aria-hidden />

          <div className="space-y-3">
            {papers.map((pub) => (
              <div key={pub.title} className="group/item relative pl-9 sm:pl-12">
                {/* Node */}
                <span
                  className="absolute left-[7px] top-6 -translate-x-1/2 w-3.5 h-3.5 rounded-full border-2 border-[var(--accent)] bg-[var(--bg)] transition-colors group-hover/item:bg-[var(--accent)]"
                  aria-hidden
                />

                <div className="bg-[var(--bg-card)] p-5 rounded-xl border border-[var(--border)] hover:border-[var(--text-tertiary)] transition-all">
                  <div className="flex gap-4">
                    {pub.thumbnail && pub.poster && (
                      <a href={pub.poster} target="_blank" rel="noopener noreferrer" className="shrink-0 self-start">
                        <div className="relative w-14 h-[4.5rem] rounded overflow-hidden border border-[var(--border)] hover:border-[var(--accent)] transition-colors">
                          <Image src={pub.thumbnail} alt={`${pub.title} poster`} fill className="object-cover object-top" />
                        </div>
                      </a>
                    )}
                    <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 sm:gap-4">
                      <div className="flex-1 min-w-0">
                        <Title pub={pub} />
                        <Authors names={pub.authors} />
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span className="px-2 py-0.5 bg-[var(--bg-warm)] text-[var(--text-tertiary)] rounded-full text-[11px] font-medium border border-[var(--border)]">
                          {pub.venue}
                        </span>
                        <span className="text-xs text-[var(--text-tertiary)]">{pub.year}</span>
                        {pub.poster && (
                          <a
                            href={pub.poster}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2 py-0.5 bg-[var(--accent-bg)] text-[var(--accent)] rounded-full text-[11px] font-medium border border-[var(--accent-border)] hover:opacity-80 transition-opacity"
                          >
                            poster
                          </a>
                        )}
                        <ExternalLink pub={pub} />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <h3 className={`${label} mt-8`}>US Patents</h3>
        <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border)] divide-y divide-[var(--border)]">
          {patents.map((pub) => (
            <div key={pub.title} className="px-5 py-4 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 sm:gap-4">
              <div className="flex-1 min-w-0">
                <Title pub={pub} />
                <Authors names={pub.authors} />
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                    pub.venue.includes("Granted")
                      ? "bg-[var(--accent-bg)] text-[var(--accent)] border-[var(--accent-border)]"
                      : "bg-[var(--bg-warm)] text-[var(--text-tertiary)] border-[var(--border)]"
                  }`}
                >
                  {patentStatus(pub.venue)}
                </span>
                <span className="text-xs text-[var(--text-tertiary)]">{pub.year}</span>
                {pub.paper && (
                  <a
                    href={pub.paper}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2 py-0.5 bg-[var(--accent-bg)] text-[var(--accent)] rounded-full text-[11px] font-medium border border-[var(--accent-border)] hover:opacity-80 transition-opacity"
                  >
                    paper
                  </a>
                )}
                <ExternalLink pub={pub} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
