import { Helmet } from "react-helmet-async"
import WorkflowAtlas from "./WorkflowAtlas"
import {
  ArrowUpRight,
  Hammer,
  Building2,
  ClipboardCheck,
  DraftingCompass,
  Factory,
  FileSearch,
  Gauge,
  Wrench,
  CheckCircle2,
} from "lucide-react"

const contactHref =
  "mailto:hello@sphyra.ai?subject=Engineering%20services%20inquiry%20for%20Sphyra"

const services = [
  {
    title: "Mechanical Design & Product Engineering",
    icon: DraftingCompass,
    body: "Mechanical systems, machinery, mechanisms, enclosures, equipment, CAD models, drawings, and manufacturable designs.",
    items: ["CAD models and drawings", "Equipment and mechanisms", "DFM/DFA review"],
  },
  {
    title: "MEP & Building Systems Engineering",
    icon: Building2,
    body: "HVAC, electrical, plumbing, fire protection, lighting, low-voltage systems, and facility infrastructure.",
    items: ["HVAC and plumbing", "Power and lighting", "Facility infrastructure"],
  },
  {
    title: "Modeling, Simulation & Analysis",
    icon: Gauge,
    body: "FEA, CFD, thermal analysis, structural analysis, energy modeling, vibration, and performance optimization.",
    items: ["FEA and CFD", "Thermal and vibration", "Performance optimization"],
  },
  {
    title: "Industrial & Process Engineering",
    icon: Factory,
    body: "Plant layouts, process systems, piping, utilities, material handling, equipment integration, and production support.",
    items: ["Plant and cell layouts", "Piping and utilities", "Equipment integration"],
  },
  {
    title: "Building CAD Design & Documentation",
    icon: ClipboardCheck,
    body: "CAD design for building layouts, assemblies, envelopes, details, coordination models, drawing sets, and design documentation.",
    items: ["Building CAD models", "Drawing sets and details", "Design coordination"],
  },
  {
    title: "Prototyping & Manufacturing Support",
    icon: Wrench,
    body: "Prototype development, DFM/DFA, tooling, fixtures, vendor coordination, test builds, and production readiness.",
    items: ["Prototype packages", "Tooling and fixtures", "Vendor coordination"],
  },
  {
    title: "Owner's Engineering & Technical Consulting",
    icon: FileSearch,
    body: "Feasibility studies, design reviews, technical due diligence, project planning, specifications, and independent engineering support.",
    items: ["Feasibility studies", "Design reviews", "Independent advice"],
  },
]

const engagements = [
  {
    title: "Small",
    body: "One contained design loop: a bracket, fixture, housing, mount, or single-part subsystem.",
    items: ["Design intake", "CAD package", "Simulation notes", "Review handoff"],
    price: "$10,000",
    suffix: "starting at",
  },
  {
    title: "Medium",
    body: "A multi-part hardware package: a mechanism, sensor housing, fixture set, or prototype assembly.",
    items: ["System CAD", "Simulation pass", "Drawings", "Supplier notes"],
    price: "$20,000",
    suffix: "starting at",
  },
  {
    title: "Large",
    body: "Advanced design loops for machine cells, facility systems, production-intent hardware, or test rigs.",
    items: ["DFM package", "Design reviews", "Project support", "Test support"],
    price: "$50,000",
    suffix: "starting at",
  },
  {
    title: "Enterprise",
    body: "Continuous engineering capacity across teams, programs, facilities, and product lines.",
    items: ["Dedicated channel", "Portfolio support", "Priority reviews", "Standards support"],
    price: "Contact us",
    suffix: "for program support",
  },
]

function Header() {
  return (
    <header className="border-b border-white/10">
      <div className="mx-auto flex max-w-[1180px] items-center justify-between px-4 py-5 sm:px-6 lg:px-8">
        <a href="#top" className="flex items-center gap-3 text-white">
          <span className="grid h-7 w-7 place-items-center border border-white/25">
            <Hammer className="h-4 w-4" strokeWidth={1.8} />
          </span>
          <span className="font-mono text-xs uppercase tracking-[0.2em]">
            sphyra
          </span>
        </a>
        <nav className="hidden items-center gap-7 font-mono text-[11px] uppercase tracking-[0.16em] text-gray-500 md:flex">
          <a className="hover:text-white" href="#services">
            Services
          </a>
          <a className="hover:text-white" href="#workflow">
            Workflow
          </a>
          <a className="hover:text-white" href="#engagements">
            Engagements
          </a>
        </nav>
        <a
          href={contactHref}
          className="inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-[0.16em] text-gray-300 hover:text-white"
        >
          Contact
          <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.7} />
        </a>
      </div>
    </header>
  )
}

function Hero() {
  return (
    <section
      id="top"
      className="mx-auto max-w-[1180px] px-4 pb-12 pt-16 sm:px-6 sm:pb-16 sm:pt-20 lg:px-8"
    >
      <div>
        <h1 className="max-w-6xl text-2xl font-light leading-[1.1] tracking-tight text-white sm:text-3xl md:text-4xl lg:text-[2.75rem] xl:text-[3.25rem]">
          <span className="block">Engineering Services</span>
          <span className="block">Contract R&amp;D</span>
          <span className="block">Manufacturing</span>
        </h1>
        <p className="mt-4 text-lg leading-[1.2] text-gray-400 sm:text-xl lg:text-[1.375rem]">
          Accelerated with AI
        </p>
      </div>
      <div className="mt-10 border-t border-white/10 pt-8">
        <div className="grid gap-8 text-lg leading-8 text-gray-400 sm:grid-cols-2 lg:gap-16 lg:text-xl lg:leading-9">
          <p>
            Send drawings, requirements, envelopes, datasheets, load cases, or
            a half-finished model. Describe what should change.
          </p>
          <p>
            Sphyra returns CAD, analysis evidence, review notes, and
            supplier-ready documentation for engineering, vendor coordination,
            or construction-phase support.
          </p>
        </div>
      </div>
      <div className="mt-10 flex flex-wrap items-center gap-3">
        <a
          href={contactHref}
          className="inline-flex items-center gap-2 bg-white px-5 py-3 font-mono text-[11px] uppercase tracking-[0.16em] text-black hover:bg-gray-200"
        >
          Start a project
          <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.8} />
        </a>
        <a
          href="#workflow"
          className="inline-flex items-center gap-2 border border-white/20 px-5 py-3 font-mono text-[11px] uppercase tracking-[0.16em] text-white hover:bg-white/5"
        >
          See the workflow
        </a>
      </div>
    </section>
  )
}

function Services() {
  return (
    <section
      id="services"
      className="mx-auto max-w-[1180px] px-4 py-14 sm:px-6 lg:px-8"
    >
      <div className="grid gap-8 border-y border-white/10 py-10 lg:grid-cols-[0.56fr_0.44fr] lg:items-end">
        <div>
          <p className="mb-8 font-mono text-xs uppercase tracking-[0.2em] text-gray-500">
            Services
          </p>
          <h2 className="text-5xl font-normal leading-[0.96] text-white sm:text-7xl lg:text-[5.7rem]">
            Design-first engineering support.
          </h2>
        </div>
      </div>

      <div className="mt-10 grid gap-px border border-white/10 bg-white/10 md:grid-cols-2 lg:grid-cols-3">
        {services.map((service, index) => {
          const Icon = service.icon

          return (
            <article
              key={service.title}
              className={`flex min-h-[22rem] flex-col bg-[#050505] p-6 ${
                index === services.length - 1 ? "lg:col-span-3 lg:min-h-0" : ""
              }`}
            >
              <div className="flex items-center justify-between gap-4">
                <Icon className="h-5 w-5 text-gray-400" strokeWidth={1.6} />
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-gray-600">
                  {String(index + 1).padStart(2, "0")}
                </p>
              </div>
              <h3 className="mt-8 text-2xl leading-tight text-white">
                {service.title}
              </h3>
              <p className="mt-4 text-sm leading-6 text-gray-500">
                {service.body}
              </p>
              <ul className="mt-auto space-y-2 pt-8 text-sm text-gray-300">
                {service.items.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-gray-500"
                      strokeWidth={1.6}
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </article>
          )
        })}
      </div>
    </section>
  )
}

function Workflow() {
  return <WorkflowAtlas />
}

function Engagements() {
  return (
    <section
      id="engagements"
      className="bg-[#f4f4f4] px-4 py-20 text-black sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-[1180px]">
        <p className="mx-auto mb-16 max-w-4xl text-center font-mono text-2xl leading-snug text-black sm:text-3xl">
          Whether you're scoping an MEP package, designing a fixture,
          simulating a load case, or preparing a supplier-ready prototype,
          Sphyra takes the engineering loop and returns a clear design package.
        </p>

        <div className="border border-black/35">
          <div className="grid md:grid-cols-2 lg:grid-cols-4">
            {engagements.map((engagement) => (
              <article
                key={engagement.title}
                className="flex min-h-[34rem] flex-col border-b border-black/25 p-7 font-mono lg:border-b-0 lg:border-r last:lg:border-r-0"
              >
                <h3 className="text-2xl uppercase">{engagement.title}</h3>
                <p className="mt-8 min-h-32 text-2xl leading-snug">
                  {engagement.body}
                </p>
                <ul className="mt-8 space-y-3 text-lg leading-tight">
                  {engagement.items.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <CheckCircle2
                        className="mt-1 h-4 w-4 shrink-0"
                        strokeWidth={1.6}
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-auto pt-10">
                  <p className="text-2xl">{engagement.price}</p>
                  <p className="mt-3 text-xl uppercase text-black">
                    {engagement.suffix}
                  </p>
                </div>
              </article>
            ))}
          </div>
          <a
            href={contactHref}
            className="flex min-h-20 items-center justify-center bg-black px-6 text-center font-mono text-2xl text-white hover:bg-black/85"
          >
            Schedule a meeting
          </a>
        </div>
      </div>
    </section>
  )
}

function Footer() {
  return (
    <footer className="mx-auto max-w-[1180px] px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-8 border-t border-white/10 pt-8 md:flex-row md:items-start md:justify-between">
        <div>
          <h2 className="text-2xl text-white">Hand Sphyra a design loop.</h2>
          <a
            href={contactHref}
            className="mt-3 inline-flex items-center gap-1 font-mono text-xs uppercase tracking-[0.16em] text-gray-400 hover:text-white"
          >
            hello@sphyra.ai
            <ArrowUpRight className="h-4 w-4" strokeWidth={1.6} />
          </a>
        </div>
        <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-gray-600">
          <p>sphyra.ai</p>
          <p className="mt-2">Design / Analysis / Project Support</p>
          <p className="mt-2 text-gray-700">
            &copy; Sphyra, Inc. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  )
}

export default function App() {
  const title =
    "sphyra.ai - AI-accelerated engineering design services"
  const description =
    "Sphyra is an AI-accelerated engineering service firm for mechanical design, MEP, simulation, industrial engineering, project support, prototyping, and owner's engineering."

  return (
    <div className="min-h-screen bg-[#050505] font-sans text-white">
      <Helmet>
        <title>{title}</title>
        <meta name="description" content={description} />
        <link rel="canonical" href="https://sphyra.ai/" />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta property="og:url" content="https://sphyra.ai/" />
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content="sphyra.ai" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={title} />
        <meta name="twitter:description" content={description} />
      </Helmet>
      <Header />
      <main>
        <Hero />
        <Services />
        <Workflow />
        <Engagements />
      </main>
      <Footer />
    </div>
  )
}
