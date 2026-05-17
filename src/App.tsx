import { useState } from "react"
import { Helmet } from "react-helmet-async"
import {
  ArrowUpRight,
  Hammer,
  Building2,
  Box,
  Cog,
  CheckCircle2,
} from "lucide-react"

const contactHref =
  "mailto:hello@sphyra.ai?subject=Hardware%20design%20loop%20for%20Sphyra"

const workflowColumns = [
  {
    label: "Design",
    items: [
      {
        title: "CAD Compiler",
        body: "We translate prompts, sketches, and reference geometry into parametric CAD in minutes. Built on a code-native modeling kernel.",
      },
      {
        title: "Spec Generator",
        body: "Feed your requirements and our models will convert them into manufacturable designs in hours, not weeks.",
      },
      {
        title: "Toolchain Native",
        body: "Engineering tools are complex for a reason. We are not reinventing the wheel: all of our designs can be exported to STEP, SolidWorks, and Fusion.",
      },
    ],
  },
  {
    label: "Review",
    items: [
      {
        title: "Let machines do what they do best",
        body: "Because our designs are backed by structured code, LLMs can understand them deeply, searching for failure modes and cross-referencing datasheets for ground truth.",
      },
      {
        title: "Human-in-the-loop verification",
        body: "Every design is reviewed by experienced engineers to ensure safety, compliance, and manufacturability before production.",
      },
    ],
  },
  {
    label: "Manufacture",
    items: [
      {
        title: "BOM Compiler",
        body: "Match each component to an item from vetted suppliers and fabricators, with real-time cost and availability information.",
      },
      {
        title: "Instant Quote",
        body: "Get real-time feedback on manufacturing, assembly, and component cost, for each of your custom designs.",
      },
      {
        title: "DFM Native",
        body: "The routing and layout engine optimizes structure, thermals, and cost, then pushes the job straight to our fab network.",
      },
    ],
  },
]

const verticals = [
  {
    id: "construction",
    label: "Construction",
    icon: Building2,
    headline: "Build-ready CAD, from package to handoff.",
    body: "Drawings, schedules, services, and fabrication rules become coordinated assemblies — with clash notes, shop views, and install-ready packages.",
    artifacts: ["Native CAD", "Shop views", "Install notes", "Handoff"],
  },
  {
    id: "machines",
    label: "Machine & Factory Design",
    icon: Box,
    headline: "Machine cells from requirements to production CAD.",
    body: "Process specs, equipment envelopes, utility loads, and guarding rules become coordinated machine and cell layouts without manual rebuilds.",
    artifacts: ["Editable CAD", "Cell layout", "Utility routes", "Build handoff"],
  },
  {
    id: "custom-hardware",
    label: "Custom Hardware",
    icon: Cog,
    headline: "Brackets, mechanisms, and assemblies, fabricated.",
    body: "Mounts, housings, fixtures, end effectors, test rigs, and prototype assemblies — designed, simulated, and routed to a manufacturing partner.",
    artifacts: ["STEP / Native", "Drawings", "Simulation", "Parts in hand"],
  },
]

const constructionSteps = [
  {
    title: "Read the project",
    body: "Drawings, markups, schedules, site notes, and constraints become a structured engineering brief.",
  },
  {
    title: "Find design gaps",
    body: "Missing dimensions, compliance risks, and service clashes are flagged as RFIs before the wrong model gets built.",
  },
  {
    title: "Generate the assembly",
    body: "Approved interfaces, service space, and build rules turn into a coordinated, editable CAD option.",
  },
  {
    title: "Apply build rules",
    body: "Framing, supports, penetrations, access panels, and material details are applied consistently across variants.",
  },
  {
    title: "Coordinate services",
    body: "MEP, fire, and access routes follow the real geometry. Clash-aware alternatives are produced in-line.",
  },
  {
    title: "Hand off for fabrication",
    body: "Native CAD, shop views, install notes, and BOM context — packaged for the fabricator and the field.",
  },
]

const machineSteps = [
  {
    title: "Read the brief",
    body: "Process specs, floor plans, equipment datasheets, throughput targets, and operator notes become a structured brief.",
  },
  {
    title: "Check constraints",
    body: "Clearance conflicts, utility gaps, reach limits, and safety risks surface before days of modeling are spent.",
  },
  {
    title: "Generate the cell",
    body: "Approved envelopes become editable CAD: equipment placement, operator zones, service corridors, and anchors.",
  },
  {
    title: "Apply machine rules",
    body: "Base frames, guards, brackets, anchor plates, cable trays, pneumatic manifolds, and access panels — added consistently.",
  },
  {
    title: "Route utilities",
    body: "Power, controls, pneumatics, coolant, extraction, and data are routed around equipment, not around afterthought.",
  },
  {
    title: "Hand off for build",
    body: "Native CAD, fabrication views, anchor plans, utility schedules, install notes, and BOM-ready context.",
  },
]

const verticalSteps: Record<string, { title: string; body: string }[]> = {
  construction: constructionSteps,
  machines: machineSteps,
  "custom-hardware": [
    {
      title: "Read the request",
      body: "Sketches, envelopes, datasheets, load cases, and target processes are turned into a structured engineering brief.",
    },
    {
      title: "Generate the part",
      body: "Parametric CAD with the right features, fasteners, and tolerances — built for the manufacturing process you'll use.",
    },
    {
      title: "Simulate",
      body: "FEA, modal, thermal, and motion checks against the real geometry. Risk items are listed, not hidden.",
    },
    {
      title: "Apply DFM",
      body: "Wall thickness, draft, radii, hole prep, and process-specific rules applied for machining, sheet, casting, or additive.",
    },
    {
      title: "Quote and route",
      body: "Vendor quotes pulled inside the loop. Lead time, cost, and capacity tradeoffs are visible before commit.",
    },
    {
      title: "Manufacture",
      body: "Native CAD, drawings, STEP, BOM, and inspection criteria sent to fabrication. Parts arrive on a workbench.",
    },
  ],
}

const engagements = [
  {
    title: "Small",
    body: "One contained design loop: a bracket, fixture, housing, mount, or single-part subsystem.",
    items: ["Design intake", "CAD package", "Simulation notes", "Review handoff"],
    price: "$10,000",
    suffix: "+ fab cost",
  },
  {
    title: "Medium",
    body: "A multi-part hardware package: a mechanism, sensor housing, fixture set, or prototype assembly.",
    items: ["System CAD", "Simulation pass", "Drawings", "Supplier notes"],
    price: "$20,000",
    suffix: "+ fab cost",
  },
  {
    title: "Large",
    body: "Advanced design loops for machine cells, production-intent hardware, test rigs, or qualified assemblies.",
    items: ["DFM package", "Vendor handoff", "Install notes", "Test support"],
    price: "$50,000",
    suffix: "+ fab cost",
  },
  {
    title: "Enterprise",
    body: "Continuous design-loop capacity across teams, programs, and product lines with priority routing.",
    items: ["Dedicated channel", "Portfolio support", "Priority reviews", "Ramp documentation"],
    price: "Contact us",
    suffix: "for pricing",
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
          <a className="hover:text-white" href="#verticals">
            Practice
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
        <p className="mb-8 font-mono text-xs uppercase tracking-[0.2em] text-gray-500">
          SPHYRA, INC.
        </p>
        <h1 className="text-5xl font-normal leading-[0.95] tracking-tight text-white sm:text-6xl md:text-7xl lg:whitespace-nowrap lg:text-[5.25rem] xl:text-[6.25rem]">
          The AI Engineering Firm.
        </h1>
        <p className="mt-8 text-2xl leading-[1.2] text-gray-400 sm:text-3xl lg:whitespace-nowrap lg:text-[1.875rem] xl:text-[2.125rem]">
          Advanced Engineering Services, Contract R&amp;D, and Manufacturing.
        </p>
      </div>
      <div className="mt-10 border-t border-white/10 pt-8">
        <div className="grid gap-8 text-lg leading-8 text-gray-400 sm:grid-cols-2 lg:gap-16 lg:text-xl lg:leading-9">
          <p>
            Send drawings, requirements, envelopes, datasheets, load cases, or
            a half-finished model. Describe what should change.
          </p>
          <p>
            Sphyra returns CAD, simulation evidence, review notes, and a
            manufacturing-ready package — with parts routed to a vetted vendor
            base.
          </p>
        </div>
      </div>
      <div className="mt-10 flex flex-wrap items-center gap-3">
        <a
          href={contactHref}
          className="inline-flex items-center gap-2 bg-white px-5 py-3 font-mono text-[11px] uppercase tracking-[0.16em] text-black hover:bg-gray-200"
        >
          Start an engagement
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

function Verticals() {
  const [activeId, setActiveId] = useState(verticals[0].id)
  const active = verticals.find((v) => v.id === activeId) ?? verticals[0]
  const steps = verticalSteps[active.id]
  const ActiveIcon = active.icon

  return (
    <section
      id="verticals"
      className="mx-auto max-w-[1180px] px-4 py-14 sm:px-6 lg:px-8"
    >
      <div className="grid gap-8 border-y border-white/10 py-10 lg:grid-cols-[0.64fr_0.36fr] lg:items-end">
        <div>
          <p className="mb-8 font-mono text-xs uppercase tracking-[0.2em] text-gray-500">
            Practice
          </p>
          <h2 className="text-5xl font-normal leading-[0.96] text-white sm:text-7xl lg:text-[5.7rem]">
            Hardware, end to end.
          </h2>
        </div>
        <p className="text-2xl leading-8 text-gray-500 lg:text-right">
          Design. Simulate. Manufacture.
        </p>
      </div>

      <div className="mt-10 flex gap-3 overflow-x-auto pb-2">
        {verticals.map((vertical) => {
          const Icon = vertical.icon
          const isActive = vertical.id === active.id
          return (
            <button
              key={vertical.id}
              type="button"
              onClick={() => setActiveId(vertical.id)}
              className={`inline-flex min-h-14 shrink-0 items-center gap-3 border px-5 font-mono text-xs uppercase tracking-[0.16em] transition-colors ${
                isActive
                  ? "border-white bg-white text-black"
                  : "border-white/10 bg-transparent text-gray-500 hover:border-white/30 hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4" strokeWidth={1.6} />
              {vertical.label}
            </button>
          )
        })}
      </div>

      <div className="mt-10 grid gap-10 lg:grid-cols-[0.44fr_1fr]">
        <div className="space-y-5">
          <div className="flex items-center gap-3 text-white">
            <ActiveIcon className="h-5 w-5" strokeWidth={1.6} />
            <p className="font-mono text-xs uppercase tracking-[0.16em]">
              {active.label}
            </p>
          </div>
          <h3 className="text-3xl leading-tight text-white sm:text-4xl">
            {active.headline}
          </h3>
          <p className="text-base leading-7 text-gray-400">{active.body}</p>
          <div className="border-t border-white/10 pt-5">
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-gray-600">
              Deliverables
            </p>
            <ul className="mt-3 space-y-2 text-sm text-gray-300">
              {active.artifacts.map((artifact) => (
                <li key={artifact} className="flex items-start gap-2">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-gray-500"
                    strokeWidth={1.6}
                  />
                  <span>{artifact}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="grid gap-px border border-white/10 bg-white/10 md:grid-cols-2">
          {steps.map((step, index) => (
            <article
              key={step.title}
              className="flex flex-col bg-[#050505] p-6"
            >
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-gray-600">
                {String(index + 1).padStart(2, "0")} / {String(steps.length).padStart(2, "0")}
              </p>
              <h4 className="mt-4 text-xl leading-tight text-white">
                {step.title}
              </h4>
              <p className="mt-3 text-sm leading-6 text-gray-500">
                {step.body}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

function Workflow() {
  return (
    <section
      id="workflow"
      className="mx-auto max-w-[1180px] px-4 py-16 sm:px-6 lg:px-8"
    >
      <div className="grid gap-8 border-y border-white/10 py-10 lg:grid-cols-[0.64fr_0.36fr] lg:items-end">
        <div>
          <p className="mb-8 font-mono text-xs uppercase tracking-[0.2em] text-gray-500">
            Workflow
          </p>
          <h2 className="text-5xl font-normal leading-[0.96] text-white sm:text-6xl">
            From language to manufacturing.
          </h2>
        </div>
        <p className="text-xl leading-8 text-gray-500 lg:text-right">
          Our hardware is designed as parametric models AI agents understand —
          exported seamlessly to your existing toolchain.
        </p>
      </div>

      <div className="mt-12 grid gap-px border border-white/10 bg-white/10 md:grid-cols-3">
        {workflowColumns.map((column) => (
          <div
            key={column.label}
            className="flex flex-col bg-[#050505]"
          >
            <div className="border-b border-white/10 px-7 py-5 text-center">
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-gray-400">
                {column.label}
              </p>
            </div>
            <div className="flex flex-col gap-8 px-7 py-8 font-mono text-sm leading-6 text-gray-400">
              {column.items.map((item) => (
                <p key={item.title}>
                  <span className="font-semibold uppercase tracking-[0.08em] text-white">
                    {item.title}:
                  </span>{" "}
                  {item.body}
                </p>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

function Engagements() {
  return (
    <section
      id="engagements"
      className="bg-[#f4f4f4] px-4 py-20 text-black sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-[1180px]">
        <p className="mx-auto mb-16 max-w-4xl text-center font-mono text-2xl leading-snug text-black sm:text-3xl">
          Whether you're iterating a fixture, simulating a load case, or
          routing a pilot run, Sphyra takes the loop and returns a
          ready-to-build package — with parts available on the other side.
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
          <p className="mt-2">Design / Simulation / Manufacturing</p>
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
    "sphyra.ai — AI engineers for hardware design, simulation, and manufacturing"
  const description =
    "Sphyra is an AI engineering service firm. We design, simulate, and manufacture hardware end-to-end — across construction, machine cells, and custom assemblies."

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
        <Verticals />
        <Workflow />
        <Engagements />
      </main>
      <Footer />
    </div>
  )
}
