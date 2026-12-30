import Image from "next/image";
import Link from "next/link";
import { sideProjects } from "@/data/sideProjects";

export default function SideProjects() {
  return (
    <section id="side-projects" className="relative py-8 sm:py-10 bg-[var(--bg)] overflow-hidden">
      <div className="relative max-w-7xl mx-auto px-6 sm:px-8 lg:px-16">
        <div className="mb-4 sm:mb-6 flex items-baseline justify-between gap-4">
          <h2 className="text-2xl font-bold text-[var(--text)] mb-1 tracking-tight">
            Side Projects
          </h2>
          <Link href="/side-projects" className="text-sm font-medium text-[var(--accent)] hover:text-[var(--accent-hover)] transition-colors">
            More about these &rarr;
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sideProjects.map((project) => (
            <div key={project.id} className="group flex items-center gap-4 bg-[var(--bg-card)] p-5 rounded-xl border border-[var(--border)] hover:border-[var(--text-tertiary)] transition-all">
              {project.logo && (
                <Image
                  src={project.logo}
                  alt=""
                  width={56}
                  height={56}
                  className="w-14 h-14 rounded-2xl shrink-0 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-105"
                />
              )}
              <div className="min-w-0">
                <h3 className="text-base font-bold text-[var(--text)] leading-tight">
                  {project.title}
                  <span className="ml-2 font-mono text-xs font-normal text-[var(--text-tertiary)]">{project.platform}</span>
                </h3>
                <p className="text-sm text-[var(--text-secondary)] mt-1">{project.tagline}</p>
                <div className="flex flex-wrap gap-x-4 mt-2">
                  {project.links.map((link) => (
                    <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer" className="text-xs font-medium text-[var(--accent)] hover:text-[var(--accent-hover)] transition-colors">
                      {link.label} &rarr;
                    </a>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
