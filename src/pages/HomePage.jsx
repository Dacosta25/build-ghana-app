import {
  Link,
} from "react-router-dom";

import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import ProjectGallery from "../components/ProjectGallery";

const TRUST_FEATURES = [
  {
    icon: "✓",
    title: "Verified Professionals",
    description:
      "Construction professionals complete identity, Ghana Card, reference and profile checks before approval.",
    colour:
      "bg-emerald-50 text-emerald-700",
  },
  {
    icon: "≡",
    title: "Transparent Process",
    description:
      "Project requirements, assignments, progress updates, photographs, expenses and payments remain clearly documented.",
    colour:
      "bg-blue-50 text-blue-700",
  },
  {
    icon: "◎",
    title: "Professional Oversight",
    description:
      "GoBuild Ghana coordinates workers, reviews progress and provides structured project supervision.",
    colour:
      "bg-amber-50 text-amber-700",
  },
];

const PROCESS_STEPS = [
  {
    number: "01",
    title: "Register",
    description:
      "Create your diaspora client account and tell us about the project, proposed location and construction goals.",
  },
  {
    number: "02",
    title: "Project Assessment",
    description:
      "The GoBuild Ghana team reviews the scope, requirements, location and supervision needs.",
  },
  {
    number: "03",
    title: "Receive a Quotation",
    description:
      "Review a structured quotation covering labour, material requirements, estimated timelines and recommendations.",
  },
  {
    number: "04",
    title: "Worker Matching",
    description:
      "Suitable verified construction professionals are selected and assigned to the approved project.",
  },
  {
    number: "05",
    title: "Build and Monitor",
    description:
      "Follow project progress through updates, site photographs, expense records and professional supervision.",
  },
];

const SERVICES = [
  {
    icon: "⌂",
    title: "Residential Construction",
    description:
      "Support for family homes, retirement homes, rental properties, extensions and renovations.",
  },
  {
    icon: "▦",
    title: "Commercial Projects",
    description:
      "Structured support for apartments, guest houses, commercial properties and land development.",
  },
  {
    icon: "♟",
    title: "Verified Worker Matching",
    description:
      "Connect approved projects with suitable construction professionals based on skill and location.",
  },
  {
    icon: "◎",
    title: "Project Supervision",
    description:
      "Monitor site activity, worker coordination, quality checks, progress and emerging issues.",
  },
  {
    icon: "▧",
    title: "Progress Reporting",
    description:
      "Review project status, progress percentages, site photographs, payments and expenses from the client portal.",
  },
  {
    icon: "✓",
    title: "Identity Verification",
    description:
      "Structured client and worker verification helps improve transparency across the platform.",
  },
];

const DIASPORA_BENEFITS = [
  "A dedicated client portal for viewing project progress",
  "Site photographs and construction timeline updates",
  "Clear payment and project expense records",
  "Access to approved construction professionals",
  "Project supervision and worker coordination",
  "A structured process from assessment to completion",
];

const WORKER_BENEFITS = [
  "A verified professional worker profile",
  "Access to suitable construction opportunities",
  "Clear assignment information and project dates",
  "A portal for accepting or declining assignments",
  "Greater professional visibility",
  "A record of approved project participation",
];

const CLIENT_PLAN_ITEMS = [
  "Identity and account verification",
  "Initial project assessment",
  "Quotation preparation",
  "Verified worker matching",
  "GoBuild Ghana platform membership",
];

const WORKER_PLAN_ITEMS = [
  "Ghana Card verification",
  "Reference checks",
  "Professional profile review",
  "Background assessment",
  "Eligibility for project matching",
];

export default function HomePage() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-white text-slate-900">
      <Navbar />

      <main>
        <section className="relative overflow-hidden bg-slate-950 pb-20 pt-32 text-white sm:pb-24 lg:min-h-[760px] lg:pb-28 lg:pt-40">
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-br from-slate-950 via-blue-950 to-emerald-950"
          />

          <div
            aria-hidden="true"
            className="absolute -left-32 top-20 h-96 w-96 rounded-full bg-blue-500/20 blur-3xl"
          />

          <div
            aria-hidden="true"
            className="absolute -right-32 bottom-0 h-[420px] w-[420px] rounded-full bg-emerald-500/20 blur-3xl"
          />

          <div
            aria-hidden="true"
            className="absolute left-1/2 top-1/3 h-72 w-72 -translate-x-1/2 rounded-full bg-amber-400/10 blur-3xl"
          />

          <div
            aria-hidden="true"
            className="absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                "linear-gradient(rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.06) 1px, transparent 1px)",
              backgroundSize:
                "52px 52px",
            }}
          />

          <div className="relative z-10 mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:px-8">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-400/10 px-4 py-2 text-xs font-bold uppercase tracking-[0.18em] text-emerald-100 backdrop-blur">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                Trusted construction support in Ghana
              </div>

              <h1 className="mt-7 max-w-4xl text-4xl font-black leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl xl:text-7xl">
                Build in Ghana with{" "}
                <span className="text-amber-400">
                  confidence
                </span>
                , wherever you live.
              </h1>

              <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-300 sm:text-xl">
                GoBuild Ghana connects diaspora
                clients with verified construction
                professionals through transparent
                project assessment, worker matching,
                supervision and progress reporting.
              </p>

              <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Link
                  to="/diaspora-register"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-7 py-4 font-black text-slate-950 shadow-xl shadow-amber-400/10 transition hover:-translate-y-0.5 hover:bg-amber-300 focus:outline-none focus:ring-4 focus:ring-amber-300/30"
                >
                  Start a project
                  <span aria-hidden="true">
                    →
                  </span>
                </Link>

                <Link
                  to="/worker-register"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/10 px-7 py-4 font-bold text-white backdrop-blur transition hover:-translate-y-0.5 hover:bg-white/15 focus:outline-none focus:ring-4 focus:ring-white/10"
                >
                  Join as a worker
                </Link>

                <Link
                  to="/login"
                  className="inline-flex items-center justify-center rounded-xl px-5 py-4 font-bold text-slate-300 transition hover:text-white"
                >
                  Client sign-in
                </Link>
              </div>

              <div className="mt-10 grid max-w-2xl gap-4 border-t border-white/10 pt-7 sm:grid-cols-3">
                <HeroStat
                  value="Verified"
                  label="Worker profiles"
                />

                <HeroStat
                  value="Visible"
                  label="Project progress"
                />

                <HeroStat
                  value="Structured"
                  label="Project oversight"
                />
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-xl lg:max-w-none">
              <div className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-white/10 p-4 shadow-2xl backdrop-blur-xl sm:p-6">
                <div className="rounded-3xl bg-white p-5 text-slate-900 shadow-xl sm:p-6">
                  <div className="flex items-start justify-between gap-5">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-600">
                        Client project portal
                      </p>

                      <h2 className="mt-2 text-2xl font-black">
                        Construction progress
                      </h2>

                      <p className="mt-1 text-sm text-slate-500">
                        A clear view of your project
                        from anywhere.
                      </p>
                    </div>

                    <span className="flex h-12 w-12 flex-none items-center justify-center rounded-2xl bg-emerald-50 text-xl text-emerald-700">
                      ✓
                    </span>
                  </div>

                  <div className="mt-7 rounded-2xl bg-slate-950 p-5 text-white">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-sm text-slate-400">
                          Current project
                        </p>

                        <p className="mt-1 font-black">
                          Family Home Construction
                        </p>
                      </div>

                      <span className="rounded-full bg-emerald-400/10 px-3 py-1 text-xs font-bold text-emerald-300">
                        In Progress
                      </span>
                    </div>

                    <div className="mt-6 flex items-end justify-between">
                      <div>
                        <p className="text-sm text-slate-400">
                          Overall progress
                        </p>

                        <p className="mt-1 text-4xl font-black">
                          68%
                        </p>
                      </div>

                      <div className="text-right">
                        <p className="text-sm text-slate-400">
                          Assigned team
                        </p>

                        <p className="mt-1 font-bold">
                          6 workers
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 h-2.5 overflow-hidden rounded-full bg-white/10">
                      <div className="h-full w-[68%] rounded-full bg-gradient-to-r from-amber-400 to-emerald-400" />
                    </div>
                  </div>

                  <div className="mt-5 grid grid-cols-3 gap-3">
                    <PortalMetric
                      value="24"
                      label="Site photos"
                    />

                    <PortalMetric
                      value="8"
                      label="Updates"
                    />

                    <PortalMetric
                      value="6"
                      label="Workers"
                    />
                  </div>

                  <div className="mt-5 rounded-2xl border border-blue-100 bg-blue-50 p-4">
                    <div className="flex items-start gap-3">
                      <span className="flex h-9 w-9 flex-none items-center justify-center rounded-xl bg-blue-600 font-black text-white">
                        i
                      </span>

                      <div>
                        <p className="text-sm font-black text-blue-950">
                          Latest site update
                        </p>

                        <p className="mt-1 text-sm leading-5 text-blue-800">
                          Block work progress and site
                          photographs have been added
                          to the client portal.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="absolute -bottom-5 -left-4 hidden rounded-2xl border border-white/10 bg-slate-900/90 p-4 text-white shadow-xl backdrop-blur sm:block">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500 font-black">
                    ✓
                  </span>

                  <div>
                    <p className="text-xs text-slate-400">
                      Worker status
                    </p>

                    <p className="text-sm font-bold">
                      Identity verified
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
   
           <ProjectGallery />

        <section className="relative z-20 -mt-8 px-4 sm:px-6 lg:px-8">
          <div className="mx-auto grid max-w-6xl gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-xl shadow-slate-200/50 sm:grid-cols-2 sm:p-6 lg:grid-cols-4">
            <TrustStripItem
              icon="✓"
              title="Identity checks"
              description="Client and worker verification"
            />

            <TrustStripItem
              icon="▧"
              title="Progress reporting"
              description="Updates and site photographs"
            />

            <TrustStripItem
              icon="£"
              title="Payment visibility"
              description="Project payment records"
            />

            <TrustStripItem
              icon="◎"
              title="Professional oversight"
              description="Coordination and supervision"
            />
          </div>
        </section>

        <section
          id="why"
          className="py-24"
        >
          <SectionContainer>
            <SectionHeading
              eyebrow="Built on transparency"
              title="A clearer way to manage construction in Ghana"
              description="GoBuild Ghana brings clients, verified construction professionals and project information together through one structured platform."
            />

            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {TRUST_FEATURES.map(
                (feature) => (
                  <article
                    key={feature.title}
                    className="group rounded-3xl border border-slate-200 bg-white p-7 shadow-sm transition hover:-translate-y-1 hover:shadow-xl"
                  >
                    <span
                      className={`flex h-13 w-13 items-center justify-center rounded-2xl text-xl font-black ${feature.colour}`}
                    >
                      {feature.icon}
                    </span>

                    <h3 className="mt-6 text-xl font-black text-slate-950">
                      {feature.title}
                    </h3>

                    <p className="mt-3 leading-7 text-slate-600">
                      {feature.description}
                    </p>
                  </article>
                )
              )}
            </div>
          </SectionContainer>
        </section>

        <section className="bg-slate-950 py-24 text-white">
          <SectionContainer>
            <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
              <div>
                <span className="inline-flex rounded-full border border-amber-300/20 bg-amber-400/10 px-4 py-2 text-xs font-bold uppercase tracking-[0.18em] text-amber-200">
                  Construction services
                </span>

                <h2 className="mt-6 text-3xl font-black tracking-tight sm:text-4xl lg:text-5xl">
                  Support across the construction
                  journey.
                </h2>

                <p className="mt-5 max-w-xl text-lg leading-8 text-slate-300">
                  From project assessment and
                  quotation preparation to worker
                  matching and progress reporting,
                  the platform keeps important project
                  information organised.
                </p>

                <Link
                  to="/diaspora-register"
                  className="mt-8 inline-flex items-center gap-2 rounded-xl bg-amber-400 px-6 py-3.5 font-black text-slate-950 transition hover:bg-amber-300"
                >
                  Discuss your project
                  <span aria-hidden="true">
                    →
                  </span>
                </Link>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {SERVICES.map(
                  (service) => (
                    <article
                      key={service.title}
                      className="rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur transition hover:bg-white/10"
                    >
                      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-lg font-black text-amber-300">
                        {service.icon}
                      </span>

                      <h3 className="mt-5 font-black text-white">
                        {service.title}
                      </h3>

                      <p className="mt-2 text-sm leading-6 text-slate-400">
                        {service.description}
                      </p>
                    </article>
                  )
                )}
              </div>
            </div>
          </SectionContainer>
        </section>

        <ProjectGallery/>

        <section
          id="how"
          className="bg-slate-50 py-24"
        >
          <SectionContainer>
            <SectionHeading
              eyebrow="How it works"
              title="From registration to project monitoring"
              description="A five-stage process designed to make expectations, responsibilities and project progress easier to follow."
            />

            <div className="relative mt-14">
              <div
                aria-hidden="true"
                className="absolute left-[10%] right-[10%] top-8 hidden h-px bg-slate-300 lg:block"
              />

              <div className="relative grid gap-5 md:grid-cols-2 lg:grid-cols-5">
                {PROCESS_STEPS.map(
                  (step) => (
                    <article
                      key={step.number}
                      className="relative rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"
                    >
                      <span className="relative z-10 flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-950 text-lg font-black text-amber-400 shadow-lg">
                        {step.number}
                      </span>

                      <h3 className="mt-6 text-lg font-black text-slate-950">
                        {step.title}
                      </h3>

                      <p className="mt-3 text-sm leading-6 text-slate-600">
                        {step.description}
                      </p>
                    </article>
                  )
                )}
              </div>
            </div>
          </SectionContainer>
        </section>

        <section className="py-24">
          <SectionContainer>
            <div className="grid gap-8 lg:grid-cols-2">
              <AudienceCard
                eyebrow="For diaspora clients"
                title="Stay informed about your build from abroad."
                description="Use the client portal to follow construction progress and review important project records without relying on informal updates."
                benefits={
                  DIASPORA_BENEFITS
                }
                actionLabel="Start your project"
                actionPath="/diaspora-register"
                loginLabel="Client sign-in"
                loginPath="/login"
                theme="blue"
              />

              <AudienceCard
                eyebrow="For construction professionals"
                title="Build a trusted professional profile."
                description="Complete verification, present your skills and respond to construction assignments matched to your professional profile."
                benefits={
                  WORKER_BENEFITS
                }
                actionLabel="Register as a worker"
                actionPath="/worker-register"
                loginLabel="Worker sign-in"
                loginPath="/worker/login"
                theme="green"
              />
            </div>
          </SectionContainer>
        </section>

        <section
          id="pricing"
          className="bg-slate-50 py-24"
        >
          <SectionContainer>
            <SectionHeading
              eyebrow="Transparent registration fees"
              title="Understand the cost before you register"
              description="The registration fees support identity checks, account review and access to the relevant GoBuild Ghana portal."
            />

            <div className="mx-auto mt-12 grid max-w-5xl gap-6 lg:grid-cols-2">
              <PricingCard
                eyebrow="Diaspora client"
                title="Membership and Verification"
                price="₵1,000"
                description="A one-time fee required before the approved client account is activated."
                items={
                  CLIENT_PLAN_ITEMS
                }
                actionLabel="Register as a client"
                actionPath="/diaspora-register"
                theme="amber"
              />

              <PricingCard
                eyebrow="Construction professional"
                title="Worker Verification"
                price="₵100"
                description="A one-time fee required before the approved worker profile becomes eligible for assignments."
                items={
                  WORKER_PLAN_ITEMS
                }
                actionLabel="Register as a worker"
                actionPath="/worker-register"
                theme="green"
              />
            </div>

            <div className="mx-auto mt-8 max-w-5xl rounded-3xl border border-blue-200 bg-blue-50 p-6 sm:p-8">
              <div className="grid gap-6 md:grid-cols-[auto_1fr] md:items-start">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-xl font-black text-white">
                  %
                </span>

                <div>
                  <h3 className="text-xl font-black text-blue-950">
                    Project supervision and management
                  </h3>

                  <p className="mt-2 leading-7 text-blue-900">
                    Approved construction projects
                    may include a supervision and
                    management commission of 5% to
                    10%, based on project size and
                    supervision requirements.
                  </p>

                  <p className="mt-3 text-sm leading-6 text-blue-800">
                    The applicable rate should be
                    confirmed as part of the project
                    assessment and quotation before
                    construction begins.
                  </p>
                </div>
              </div>
            </div>
          </SectionContainer>
        </section>

        <section className="py-24">
          <SectionContainer>
            <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-amber-400 via-amber-300 to-yellow-200 px-6 py-12 text-slate-950 shadow-2xl sm:px-10 lg:px-14 lg:py-16">
              <div
                aria-hidden="true"
                className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-white/30 blur-3xl"
              />

              <div
                aria-hidden="true"
                className="absolute -bottom-32 left-1/3 h-80 w-80 rounded-full bg-emerald-500/10 blur-3xl"
              />

              <div className="relative z-10 grid gap-10 lg:grid-cols-[1fr_auto] lg:items-center">
                <div>
                  <span className="inline-flex rounded-full bg-slate-950 px-4 py-2 text-xs font-bold uppercase tracking-[0.18em] text-amber-300">
                    Ready to begin?
                  </span>

                  <h2 className="mt-6 max-w-3xl text-3xl font-black leading-tight sm:text-4xl lg:text-5xl">
                    Build your future in Ghana with
                    greater visibility and structure.
                  </h2>

                  <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-800">
                    Register your proposed project or
                    join the network as a construction
                    professional.
                  </p>
                </div>

                <div className="flex flex-col gap-3">
                  <Link
                    to="/diaspora-register"
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-950 px-7 py-4 font-black text-white transition hover:bg-blue-950"
                  >
                    Start a project
                    <span aria-hidden="true">
                      →
                    </span>
                  </Link>

                  <Link
                    to="/worker-register"
                    className="inline-flex items-center justify-center rounded-xl border-2 border-slate-950 px-7 py-4 font-black text-slate-950 transition hover:bg-white/40"
                  >
                    Join as a worker
                  </Link>
                </div>
              </div>
            </div>
          </SectionContainer>
        </section>

        <section className="border-t border-slate-200 bg-slate-50 py-10">
          <SectionContainer>
            <div className="flex flex-col items-center justify-between gap-5 text-center sm:flex-row sm:text-left">
              <div>
                <p className="font-black text-slate-950">
                  Already registered?
                </p>

                <p className="mt-1 text-sm text-slate-500">
                  Access the correct portal to review
                  your account.
                </p>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <Link
                  to="/login"
                  className="rounded-xl border border-blue-200 bg-blue-50 px-5 py-3 text-sm font-bold text-blue-700 transition hover:bg-blue-100"
                >
                  Client portal
                </Link>

                <Link
                  to="/worker/login"
                  className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-3 text-sm font-bold text-emerald-700 transition hover:bg-emerald-100"
                >
                  Worker portal
                </Link>
              </div>
            </div>
          </SectionContainer>
        </section>
      </main>

      <Footer />
    </div>
  );
}

function SectionContainer({
  children,
}) {
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      {children}
    </div>
  );
}

function SectionHeading({
  eyebrow,
  title,
  description,
}) {
  return (
    <div className="mx-auto max-w-3xl text-center">
      <p className="text-xs font-black uppercase tracking-[0.2em] text-amber-600">
        {eyebrow}
      </p>

      <h2 className="mt-4 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl lg:text-5xl">
        {title}
      </h2>

      <p className="mt-5 text-lg leading-8 text-slate-600">
        {description}
      </p>
    </div>
  );
}

function HeroStat({
  value,
  label,
}) {
  return (
    <div>
      <p className="text-lg font-black text-white">
        {value}
      </p>

      <p className="mt-1 text-sm text-slate-400">
        {label}
      </p>
    </div>
  );
}

function PortalMetric({
  value,
  label,
}) {
  return (
    <div className="rounded-xl bg-slate-50 p-3 text-center">
      <p className="font-black text-slate-950">
        {value}
      </p>

      <p className="mt-1 text-xs text-slate-500">
        {label}
      </p>
    </div>
  );
}

function TrustStripItem({
  icon,
  title,
  description,
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-slate-950 font-black text-amber-400">
        {icon}
      </span>

      <div>
        <p className="font-black text-slate-950">
          {title}
        </p>

        <p className="mt-1 text-xs leading-5 text-slate-500">
          {description}
        </p>
      </div>
    </div>
  );
}

function AudienceCard({
  eyebrow,
  title,
  description,
  benefits,
  actionLabel,
  actionPath,
  loginLabel,
  loginPath,
  theme,
}) {
  const isGreen =
    theme === "green";

  return (
    <article
      className={`relative overflow-hidden rounded-[2rem] border p-7 shadow-sm sm:p-9 ${
        isGreen
          ? "border-emerald-200 bg-emerald-50"
          : "border-blue-200 bg-blue-50"
      }`}
    >
      <div
        aria-hidden="true"
        className={`absolute -right-20 -top-20 h-64 w-64 rounded-full blur-3xl ${
          isGreen
            ? "bg-emerald-300/30"
            : "bg-blue-300/30"
        }`}
      />

      <div className="relative z-10">
        <p
          className={`text-xs font-black uppercase tracking-[0.18em] ${
            isGreen
              ? "text-emerald-700"
              : "text-blue-700"
          }`}
        >
          {eyebrow}
        </p>

        <h2 className="mt-4 text-3xl font-black leading-tight text-slate-950">
          {title}
        </h2>

        <p className="mt-4 leading-7 text-slate-600">
          {description}
        </p>

        <ul className="mt-7 space-y-3">
          {benefits.map(
            (benefit) => (
              <li
                key={benefit}
                className="flex items-start gap-3"
              >
                <span
                  className={`mt-0.5 flex h-6 w-6 flex-none items-center justify-center rounded-full text-xs font-black text-white ${
                    isGreen
                      ? "bg-emerald-600"
                      : "bg-blue-600"
                  }`}
                >
                  ✓
                </span>

                <span className="text-sm leading-6 text-slate-700">
                  {benefit}
                </span>
              </li>
            )
          )}
        </ul>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link
            to={actionPath}
            className={`inline-flex items-center justify-center rounded-xl px-6 py-3.5 font-black text-white transition ${
              isGreen
                ? "bg-emerald-600 hover:bg-emerald-700"
                : "bg-blue-600 hover:bg-blue-700"
            }`}
          >
            {actionLabel}
          </Link>

          <Link
            to={loginPath}
            className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-6 py-3.5 font-bold text-slate-700 transition hover:border-slate-400"
          >
            {loginLabel}
          </Link>
        </div>
      </div>
    </article>
  );
}

function PricingCard({
  eyebrow,
  title,
  price,
  description,
  items,
  actionLabel,
  actionPath,
  theme,
}) {
  const isGreen =
    theme === "green";

  return (
    <article className="relative overflow-hidden rounded-[2rem] border border-slate-200 bg-white p-7 shadow-lg shadow-slate-200/50 sm:p-9">
      <div
        className={`absolute inset-x-0 top-0 h-1.5 ${
          isGreen
            ? "bg-emerald-500"
            : "bg-amber-400"
        }`}
      />

      <p
        className={`text-xs font-black uppercase tracking-[0.18em] ${
          isGreen
            ? "text-emerald-700"
            : "text-amber-700"
        }`}
      >
        {eyebrow}
      </p>

      <h3 className="mt-3 text-2xl font-black text-slate-950">
        {title}
      </h3>

      <div className="mt-6 flex items-end gap-2">
        <span className="text-5xl font-black tracking-tight text-slate-950">
          {price}
        </span>

        <span className="pb-1 text-sm font-medium text-slate-500">
          one time
        </span>
      </div>

      <p className="mt-4 leading-7 text-slate-600">
        {description}
      </p>

      <div className="my-7 h-px bg-slate-200" />

      <ul className="space-y-3">
        {items.map((item) => (
          <li
            key={item}
            className="flex items-start gap-3"
          >
            <span
              className={`mt-0.5 flex h-6 w-6 flex-none items-center justify-center rounded-full text-xs font-black text-white ${
                isGreen
                  ? "bg-emerald-600"
                  : "bg-amber-500"
              }`}
            >
              ✓
            </span>

            <span className="text-sm leading-6 text-slate-700">
              {item}
            </span>
          </li>
        ))}
      </ul>

      <Link
        to={actionPath}
        className={`mt-8 flex w-full items-center justify-center rounded-xl px-6 py-3.5 font-black text-white transition ${
          isGreen
            ? "bg-emerald-600 hover:bg-emerald-700"
            : "bg-slate-950 hover:bg-amber-600"
        }`}
      >
        {actionLabel}
      </Link>
    </article>
  );
}