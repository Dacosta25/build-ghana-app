import {
  Link,
} from "react-router-dom";

export default function PortalLoginLayout({
  portalName,
  eyebrow,
  heading,
  description,
  theme = "blue",
  features = [],
  children,
}) {
  const themes = {
    blue: {
      gradient:
        "from-slate-950 via-blue-950 to-blue-700",
      logo:
        "bg-amber-400 text-slate-950",
      badge:
        "border-blue-300/30 bg-blue-400/10 text-blue-100",
      glow:
        "bg-blue-500/20",
    },

    green: {
      gradient:
        "from-slate-950 via-emerald-950 to-green-700",
      logo:
        "bg-amber-400 text-slate-950",
      badge:
        "border-emerald-300/30 bg-emerald-400/10 text-emerald-100",
      glow:
        "bg-emerald-500/20",
    },
  };

  const currentTheme =
    themes[theme] ||
    themes.blue;

  return (
    <main className="min-h-screen bg-slate-950">
      <div className="grid min-h-screen lg:grid-cols-[1.05fr_0.95fr]">
        <section className="relative hidden overflow-hidden lg:flex lg:flex-col lg:justify-between">
          <div
            className={`absolute inset-0 bg-gradient-to-br ${currentTheme.gradient}`}
          />

          <div
            aria-hidden="true"
            className={`absolute -left-28 top-16 h-80 w-80 rounded-full ${currentTheme.glow} blur-3xl`}
          />

          <div
            aria-hidden="true"
            className="absolute -bottom-24 right-10 h-96 w-96 rounded-full bg-amber-400/10 blur-3xl"
          />

          <div
            aria-hidden="true"
            className="absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                "linear-gradient(rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.06) 1px, transparent 1px)",

              backgroundSize:
                "48px 48px",
            }}
          />

          <div className="relative z-10 p-10 xl:p-14">
            <Link
              to="/"
              className="inline-flex items-center gap-3 text-white"
            >
              <span
                className={`flex h-12 w-12 items-center justify-center rounded-xl text-xl font-black shadow-lg ${currentTheme.logo}`}
              >
                G
              </span>

              <span>
                <span className="block text-xl font-bold">
                  GoBuild Ghana
                </span>

                <span className="block text-xs uppercase tracking-[0.22em] text-slate-300">
                  {portalName}
                </span>
              </span>
            </Link>
          </div>

          <div className="relative z-10 max-w-2xl px-10 pb-16 xl:px-14 xl:pb-20">
            <span
              className={`inline-flex items-center rounded-full border px-4 py-2 text-xs font-bold uppercase tracking-[0.18em] ${currentTheme.badge}`}
            >
              {eyebrow}
            </span>

            <h1 className="mt-7 text-4xl font-black leading-tight text-white xl:text-5xl">
              {heading}
            </h1>

            <p className="mt-5 max-w-xl text-lg leading-8 text-slate-300">
              {description}
            </p>

            <div className="mt-10 grid gap-4 sm:grid-cols-2">
              {features.map(
                (feature) => (
                  <Feature
                    key={
                      feature.title
                    }
                    title={
                      feature.title
                    }
                    description={
                      feature.description
                    }
                  />
                )
              )}
            </div>
          </div>

          <div className="relative z-10 border-t border-white/10 px-10 py-5 text-xs text-slate-400 xl:px-14">
            Protected access for registered
            GoBuild Ghana members.
          </div>
        </section>

        <section className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10 sm:px-8 lg:px-12">
          <div className="w-full max-w-md">
            <div className="mb-8 flex items-center justify-between lg:hidden">
              <Link
                to="/"
                className="inline-flex items-center gap-3"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-400 text-lg font-black text-slate-950">
                  G
                </span>

                <span>
                  <span className="block font-bold text-slate-950">
                    GoBuild Ghana
                  </span>

                  <span className="block text-xs uppercase tracking-wider text-slate-500">
                    {portalName}
                  </span>
                </span>
              </Link>

              <Link
                to="/"
                className="text-sm font-semibold text-slate-600 hover:text-slate-950"
              >
                Home
              </Link>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-200/60 sm:p-8">
              {children}
            </div>

            <p className="mt-6 text-center text-xs text-slate-500">
              GoBuild Ghana secure member portal
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}

function Feature({
  title,
  description,
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="mt-1 flex h-6 w-6 flex-none items-center justify-center rounded-full bg-amber-400 text-xs font-black text-slate-950"
        >
          ✓
        </span>

        <div>
          <h2 className="font-bold text-white">
            {title}
          </h2>

          <p className="mt-1 text-sm leading-5 text-slate-300">
            {description}
          </p>
        </div>
      </div>
    </div>
  );
}