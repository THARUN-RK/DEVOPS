import { Database, GitBranch, Layers, Lock, Server, ShieldCheck } from 'lucide-react'

export function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-3xl bg-slate-900 p-8 text-white sm:p-10">
        <p className="text-xs font-bold tracking-widest text-blue-400 uppercase">
          About ScholarConnect
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
          One unified workspace for the scholarship journey
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-300 sm:text-base">
          ScholarConnect transforms fragmented scholarship hunting into a clean, full-stack DevOps
          application combining modern web engineering, secure API design, containerized services,
          and automated CI/CD pipelines.
        </p>
      </div>

      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {[
          {
            icon: Layers,
            title: 'React + TypeScript Frontend',
            desc: 'Built with Vite and Tailwind CSS, hosted on GitHub Pages with responsive mobile-first views and Recharts analytics.',
          },
          {
            icon: Server,
            title: 'FastAPI REST Backend',
            desc: 'Typed Pydantic validation, bcrypt password hashing, signed JWT auth, role-based admin routes, and health/metrics endpoints.',
          },
          {
            icon: Database,
            title: 'PostgreSQL + Alembic',
            desc: 'Normalized relational schema across users, student_profiles, scholarships, saved_scholarships, and applications.',
          },
          {
            icon: GitBranch,
            title: 'GitHub Actions CI/CD',
            desc: 'Automated Ruff lint, Pytest suite, TypeScript & Vite build, Docker image builds, GitHub Pages deploy, and Render deploy hook.',
          },
          {
            icon: Lock,
            title: 'Security First',
            desc: 'No secrets committed, strict CORS origin allowlisting, URL validation, security headers, and isolated student records.',
          },
          {
            icon: ShieldCheck,
            title: 'Honest Demo Data',
            desc: 'Pre-seeded opportunities are labeled DEMO DATA. Final eligibility and submission always belong to the official provider.',
          },
        ].map((card) => {
          const Icon = card.icon
          return (
            <div key={card.title} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <Icon className="h-5 w-5" />
              </span>
              <h2 className="mt-4 text-base font-bold text-slate-900">{card.title}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{card.desc}</p>
            </div>
          )
        })}
      </div>
    </div>
  )
}
