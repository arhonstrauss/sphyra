import { memo, useEffect, useRef, useState, type CSSProperties } from "react"
import {
  Box,
  Building2,
  CheckCircle2,
  FileText,
  Sparkles,
  Wrench,
  type LucideIcon
} from "lucide-react"
import { ConstructionWorkflowScene } from "./components/ConstructionWorkflowScene"
import { MachineWorkflowScene } from "./components/MachineWorkflowScene"
import { PrototypingWorkflowScene } from "./components/PrototypingWorkflowScene"

interface WorkflowStep {
  title: string
  before: string
  sphyra: string
  after: string
  acceleration: string
  artifacts?: string[]
}

interface Workflow {
  tab: string
  label: string
  eyebrow: string
  icon: LucideIcon
  accent: string
  scene: "construction" | "machine" | "prototyping"
  headline: string
  description: string
  summary: string
  brief: string
  outputs: string[]
  steps: WorkflowStep[]
}

const workflows: Workflow[] = [
  {
    tab: "Facility/MEP",
    label: "Facility design coordination",
    eyebrow: "MEP / Facility Systems",
    icon: Building2,
    accent: "#6f96a8",
    scene: "construction",
    headline: "Facility engineering support, from package review to coordinated design.",
    description: "An interactive workflow demo of how Sphyra's engineers use AI-assisted workflows to turn drawings, constraints, services, and project rules into coordinated deliverables.",
    summary: "Sphyra reviews the project package, resolves engineering questions with your team, and returns the CAD, notes, and coordination context needed for contractor and vendor review.",
    brief: "Client brief: We have an architectural or facility package that needs constructability review, service coordination, detailing, and a clean handoff for owner, contractor, and vendor review.",
    outputs: ["Native CAD", "Review views", "Coordination notes", "Handoff"],
    steps: [
      {
        title: "Read the project",
        before: "Drawings, markups, schedules, site notes, and project assumptions.",
        sphyra: "Sphyra's engineering team turns the package into a clear scope, constraint map, and review plan.",
        after: "A structured brief with dimensions, clearances, levels, fixture zones, and open questions.",
        acceleration: "Your team starts from an organized engineering readout instead of a pile of files.",
        artifacts: ["Drawings", "Dimensions", "Site constraints", "Brief"]
      },
      {
        title: "Find design gaps",
        before: "An incomplete package that still needs constructability and coordination checks.",
        sphyra: "Sphyra reviews the constraints, flags missing information, and prepares decision points for the client team.",
        after: "RFI items, clearance issues, service clashes, compliance risks, and documented assumptions.",
        acceleration: "The engagement surfaces problems before hours are spent engineering the wrong option.",
        artifacts: ["RFI", "Compliance", "Clashes", "Assumptions"]
      },
      {
        title: "Develop the assembly",
        before: "Approved dimensions, interfaces, service space, and project rules.",
        sphyra: "Sphyra engineers develop the coordinated design package and keep the decision trail attached to the model.",
        after: "Editable geometry with review notes, zones, mounting points, interfaces, and clearances.",
        acceleration: "You receive a reviewable engineering package, not just a model file.",
        artifacts: ["Editable CAD", "Assembly", "Interfaces", "Review model"]
      },
      {
        title: "Apply project rules",
        before: "Framing, supports, penetrations, access, and material details.",
        sphyra: "Sphyra applies construction standards, vendor preferences, and field constraints to the design.",
        after: "Frames, brackets, cutouts, offsets, and project-rule notes ready for review.",
        acceleration: "Engineering judgment stays consistent across variants and revisions.",
        artifacts: ["Framing", "Supports", "Penetrations", "Project rules"]
      },
      {
        title: "Coordinate services",
        before: "MEP, fire, access, and service requirements.",
        sphyra: "Sphyra coordinates service routes with the actual geometry and calls out tradeoffs early.",
        after: "Service paths, connection points, access panels, clash notes, and coordination options.",
        acceleration: "Fewer back-and-forth passes between design, engineering, contractor, and site teams.",
        artifacts: ["MEP", "Routing", "Library parts", "Clash check"]
      },
      {
        title: "Prepare design handoff",
        before: "Approved model, service context, notes, and install constraints.",
        sphyra: "Sphyra packages the approved work so contractors, vendors, and field teams understand what changed and why.",
        after: "Native CAD, review views, connection notes, install clearances, and handoff context.",
        acceleration: "Less cleanup between approval, vendor coordination, and site installation.",
        artifacts: ["Native CAD", "Review views", "Install notes", "Handoff"]
      }
    ]
  },
  {
    tab: "Machine/Factory Design",
    label: "Machine and factory design automation",
    eyebrow: "Industrial / Factory Systems",
    icon: Box,
    accent: "#b37a2d",
    scene: "machine",
    headline: "Machine and factory engineering, from requirements to implementation support.",
    description: "An interactive workflow demo of how Sphyra's engineers combine AI-assisted layout work with practical machine-design review, utility coordination, guarding, and vendor planning.",
    summary: "Sphyra scopes the cell, develops the engineering package, coordinates review cycles, and returns production-ready CAD, notes, and handoff materials for client and vendor teams.",
    brief: "Client brief: We need a production cell designed from process requirements, equipment datasheets, floor constraints, utility loads, guarding rules, and vendor standards.",
    outputs: ["Editable CAD", "Cell layout", "Utility routes", "Project handoff"],
    steps: [
      {
        title: "Read the brief",
        before: "Process specs, floor plans, equipment datasheets, throughput targets, and operator notes define the production cell.",
        sphyra: "Sphyra's engineers translate the requirements into a scoped design plan and review checklist.",
        after: "Equipment envelopes, service loads, takt targets, floor zones, operator access, and missing-information log.",
        acceleration: "The engagement starts with aligned requirements before layout work begins.",
        artifacts: ["Datasheets", "Floor plan", "Throughput", "Brief"]
      },
      {
        title: "Check constraints",
        before: "The team needs to know whether the cell can fit, operate, and be maintained safely.",
        sphyra: "Sphyra checks clearances, utilities, safety assumptions, and maintenance access against the client brief.",
        after: "Access conflicts, guard-zone issues, reach limits, utility shortfalls, and design assumptions.",
        acceleration: "Layout risks become review items before the team commits to the wrong cell concept.",
        artifacts: ["Clearances", "Safety", "Utilities", "Assumptions"]
      },
      {
        title: "Develop the cell",
        before: "The factory needs usable geometry that reflects real envelopes, interfaces, and production flow.",
        sphyra: "Sphyra engineers develop the machine-cell CAD package from approved constraints and review feedback.",
        after: "Editable CAD with equipment placement, operator zones, service corridors, anchors, and interface notes.",
        acceleration: "You receive a review-ready engineering package instead of a disconnected layout sketch.",
        artifacts: ["Editable CAD", "Cell layout", "Interfaces", "Review model"]
      },
      {
        title: "Apply machine rules",
        before: "The design needs frames, guards, mounts, service access, and vendor-specific details.",
        sphyra: "Sphyra applies machine-design standards, safety expectations, service access, and supplier constraints.",
        after: "Base frames, guards, brackets, anchor plates, cable trays, pneumatic manifolds, and access panels.",
        acceleration: "Mechanical detail is reviewed consistently across variants and vendor constraints.",
        artifacts: ["Frames", "Guards", "Mounts", "Project rules"]
      },
      {
        title: "Route utilities",
        before: "Power, controls, pneumatics, coolant, extraction, and data need real routes through the cell.",
        sphyra: "Sphyra coordinates utilities with equipment access, safety zones, and facilities constraints.",
        after: "Cable tray runs, drops, air lines, coolant loops, extraction ducts, connection points, and clash notes.",
        acceleration: "Fewer coordination passes between mechanical, electrical, controls, facilities, and supplier teams.",
        artifacts: ["Power", "Controls", "Pneumatics", "Clash check"]
      },
      {
        title: "Prepare project handoff",
        before: "The model still needs clean files, install context, drawings, notes, and purchasable components.",
        sphyra: "Sphyra packages the approved cell for procurement, vendor review, installation, and client review.",
        after: "Native CAD, review views, anchor plans, utility schedules, install notes, and BOM context.",
        acceleration: "Less cleanup between approval, procurement, and installation.",
        artifacts: ["Native CAD", "Anchor plan", "BOM context", "Handoff"]
      }
    ]
  },
  {
    tab: "Prototyping",
    label: "Prototype development loop",
    eyebrow: "Aerospace / Automotive / Industrial Hardware",
    icon: Wrench,
    accent: "#7f8f62",
    scene: "prototyping",
    headline: "Prototype engineering, from requirements to supplier-ready package.",
    description: "A generalized workflow demo for teams taking physical hardware from rough requirement to buildable, inspectable prototype definition across aerospace, automotive, robotics, energy, and industrial programs.",
    summary: "Sphyra converts an ambiguous hardware request into a scoped prototype, develops the CAD and evidence package, coordinates vendor inputs, and folds test feedback into the next revision.",
    brief: "Client brief: We need a prototype assembly that fits a constrained envelope, survives the expected loads, uses practical supplier methods, and gives our team measurable test results.",
    outputs: ["Prototype CAD", "Risk register", "Test plan", "Supplier package"],
    steps: [
      {
        title: "Frame the prototype",
        before: "Requirements, sketches, envelopes, performance targets, standards, and program assumptions arrive in mixed formats.",
        sphyra: "Sphyra translates the request into a testable prototype objective with inputs, exclusions, open questions, and decision owners.",
        after: "A structured prototype brief with success criteria, design assumptions, required interfaces, and evidence expectations.",
        acceleration: "The team starts from a shared definition of what the prototype must prove.",
        artifacts: ["Requirements", "Success criteria", "Assumptions", "Brief"]
      },
      {
        title: "Map interfaces",
        before: "Mounting points, keep-out zones, load paths, thermal limits, electrical constraints, and service access are still scattered.",
        sphyra: "Sphyra builds the interface map and risk register so fit, function, compliance, and supplier constraints are visible early.",
        after: "Interface control notes, critical dimensions, packaging risks, load paths, and known test constraints.",
        acceleration: "Cross-functional issues surface before the concept is locked or sent to a supplier.",
        artifacts: ["Interfaces", "Risk register", "Envelope", "Load paths"]
      },
      {
        title: "Explore concepts",
        before: "The team needs credible options before committing to one architecture or supplier route.",
        sphyra: "Sphyra develops concept directions and compares them against performance, cost, lead time, manufacturability, and testability.",
        after: "Concept CAD, selection matrix, tradeoff notes, rough BOM, and recommended prototype path.",
        acceleration: "The design review becomes a decision point instead of an open-ended ideation session.",
        artifacts: ["Concept CAD", "Tradeoffs", "Rough BOM", "Recommendation"]
      },
      {
        title: "Engineer the package",
        before: "A selected concept needs detailed geometry, materials, fasteners, tolerances, fixtures, and supplier-ready definition.",
        sphyra: "Sphyra engineers the prototype assembly with practical fabrication rules, inspection access, and revision control attached.",
        after: "Editable CAD, drawings, STEP, BOM, process notes, fixture context, and assembly instructions.",
        acceleration: "The prototype becomes a supplier-ready package that manufacturing and engineering can both review.",
        artifacts: ["Editable CAD", "Drawings", "BOM", "Assembly plan"]
      },
      {
        title: "Simulate and plan tests",
        before: "The prototype still needs evidence before money is spent on parts, tooling, and bench time.",
        sphyra: "Sphyra runs the right level of FEA, thermal, motion, tolerance, or fluid checks and turns the results into a test plan.",
        after: "Analysis notes, expected failure modes, instrumentation points, acceptance criteria, and inspection checks.",
        acceleration: "Supplier review starts with known risks, not hidden assumptions.",
        artifacts: ["Simulation", "Failure modes", "Test plan", "Inspection"]
      },
      {
        title: "Coordinate and iterate",
        before: "Approved files need supplier routing, incoming inspection, assembly feedback, and a path into the next revision.",
        sphyra: "Sphyra coordinates vendor inputs, packages inspection criteria, captures test outcomes, and updates the design loop for revision two.",
        after: "Supplier-ready files, inspection readout, test findings, revision notes, and an updated production or prototype path.",
        acceleration: "Learning from supplier and test feedback flows straight back into engineering.",
        artifacts: ["Vendor input", "Inspection", "Test results", "Revision"]
      }
    ]
  }
]

const SCENE_PROGRESS_EPSILON = 0.006
const UI_PROGRESS_EPSILON = 0.07

const WorkflowAtlas = memo(function WorkflowAtlas() {
  const [activeWorkflowIndex, setActiveWorkflowIndex] = useState(0)
  const [activeStepIndex, setActiveStepIndex] = useState(0)
  const [sceneProgress, setSceneProgress] = useState(0)
  const [isDemoReady, setIsDemoReady] = useState(false)
  const sectionRef = useRef<HTMLElement | null>(null)
  const stepRefs = useRef<(HTMLElement | null)[]>([])
  const sceneProgressRef = useRef(0)
  const uiProgressRef = useRef(0)
  const activeStepIndexRef = useRef(0)

  const activeWorkflow = workflows[activeWorkflowIndex]
  const ActiveIcon = activeWorkflow.icon
  const accentStyle = { "--workflow-accent": activeWorkflow.accent } as CSSProperties
  const isMachineWorkflow = activeWorkflow.scene === "machine"
  const isMachineFinalActive = isMachineWorkflow && activeStepIndex === activeWorkflow.steps.length - 1

  useEffect(() => {
    activeStepIndexRef.current = 0
    uiProgressRef.current = 0
    setActiveStepIndex(0)
    sceneProgressRef.current = 0
    setSceneProgress(0)
  }, [activeWorkflowIndex])

  useEffect(() => {
    if (!sectionRef.current || isDemoReady) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsDemoReady(true)
          observer.disconnect()
        }
      },
      { rootMargin: "500px 0px" }
    )

    observer.observe(sectionRef.current)

    return () => observer.disconnect()
  }, [isDemoReady])

  useEffect(() => {
    let frame = 0

    const updateProgressFromScroll = () => {
      frame = 0
      const nodes = stepRefs.current.filter((node): node is HTMLElement => Boolean(node))
      if (!nodes.length) return

      const focusY = window.scrollY + window.innerHeight * 0.38
      const centers = nodes.map((node) => {
        const rect = node.getBoundingClientRect()
        return rect.top + window.scrollY + rect.height * 0.5
      })

      let nextProgress = 0

      if (centers.length > 1) {
        const lastIndex = centers.length - 1
        if (focusY <= centers[0]) {
          nextProgress = 0
        } else if (focusY >= centers[lastIndex]) {
          nextProgress = lastIndex
        } else {
          for (let index = 0; index < lastIndex; index += 1) {
            const start = centers[index]
            const end = centers[index + 1]

            if (focusY >= start && focusY <= end) {
              nextProgress = index + (focusY - start) / (end - start)
              break
            }
          }
        }
      }

      const clampedProgress = Math.min(Math.max(nextProgress, 0), activeWorkflow.steps.length - 1)
      const nextStep = Math.min(activeWorkflow.steps.length - 1, Math.max(0, Math.round(clampedProgress)))

      if (Math.abs(clampedProgress - sceneProgressRef.current) > SCENE_PROGRESS_EPSILON) {
        sceneProgressRef.current = clampedProgress
      }

      const didChangeStep = nextStep !== activeStepIndexRef.current
      if (didChangeStep) {
        activeStepIndexRef.current = nextStep
        setActiveStepIndex(nextStep)
      }

      if (didChangeStep || Math.abs(clampedProgress - uiProgressRef.current) > UI_PROGRESS_EPSILON) {
        uiProgressRef.current = clampedProgress
        setSceneProgress(clampedProgress)
      }
    }

    const handleScroll = () => {
      if (frame) return
      frame = requestAnimationFrame(updateProgressFromScroll)
    }

    updateProgressFromScroll()
    window.addEventListener("scroll", handleScroll, { passive: true })
    window.addEventListener("resize", handleScroll)

    return () => {
      if (frame) cancelAnimationFrame(frame)
      window.removeEventListener("scroll", handleScroll)
      window.removeEventListener("resize", handleScroll)
    }
  }, [activeWorkflow.steps.length, activeWorkflowIndex])

  return (
    <section id="workflow" ref={sectionRef} className="workflow-showcase bg-[#050505] pt-24 pb-0 section-divider">
      <div className="container mx-auto px-6">
        <div className="max-w-6xl mx-auto">
          <div className="workflow-section-kicker mb-4">
            <span>Workflow Atlas</span>
            <span>{activeWorkflow.tab}</span>
          </div>

          <div className="mb-10 grid grid-cols-1 lg:grid-cols-[minmax(0,0.9fr)_minmax(24rem,0.62fr)] gap-10 lg:gap-16 items-end">
            <div>
              <h2 className="text-4xl md:text-5xl xl:text-[3.45rem] text-white font-light tracking-tight leading-[1.02] max-w-4xl">
                {activeWorkflow.headline}
              </h2>
            </div>
            <div className="lg:pb-1">
              <p className="text-gray-400 text-base md:text-lg leading-relaxed max-w-2xl">
                {activeWorkflow.description}
              </p>
            </div>
          </div>

          <div className="workflow-switcher mb-8 flex gap-3 overflow-x-auto pb-1" role="tablist" aria-label="Workflow categories">
            {workflows.map((workflow, index) => {
              const WorkflowIcon = workflow.icon
              const isActive = index === activeWorkflowIndex

              return (
                <button
                  key={workflow.tab}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`workflow-industry-button ${isActive ? "workflow-industry-button-active" : ""}`}
                  onClick={() => setActiveWorkflowIndex(index)}
                >
                  <WorkflowIcon className="h-4 w-4" strokeWidth={1.7} />
                  <span>{workflow.tab}</span>
                </button>
              )
            })}
          </div>

          <div className="workflow-context-panel mb-12">
            <div className="workflow-context-heading">
              <div className="flex items-center gap-3">
                <ActiveIcon className="h-4 w-4" style={{ color: activeWorkflow.accent }} strokeWidth={1.8} />
                <p className="font-mono text-[11px] uppercase tracking-widest text-gray-500">
                  {activeWorkflow.eyebrow}
                </p>
              </div>
              <p className="font-mono text-[11px] uppercase tracking-widest text-gray-600">
                Six-step demo
              </p>
            </div>
            <div className="workflow-context-grid">
              <div className="workflow-context-item">
                <p className="workflow-context-label">Workflow</p>
                <h3 className="text-2xl md:text-3xl text-white font-light tracking-tight">
                  {activeWorkflow.label}
                </h3>
              </div>
              <div className="workflow-context-item">
                <p className="workflow-context-label">Outcome</p>
                <p className="workflow-context-copy text-base">
                  {activeWorkflow.summary}
                </p>
              </div>
              <div className="workflow-context-item workflow-context-prompt">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-3.5 w-3.5 text-gray-500" strokeWidth={1.7} />
                  <p className="workflow-context-label">
                    Client brief
                  </p>
                </div>
                <p className="workflow-context-copy text-sm md:text-[15px]">
                  {activeWorkflow.brief}
                </p>
              </div>
            </div>
          </div>

          <div
            key={activeWorkflow.tab}
            className={`workflow-flow relative left-1/2 w-screen -translate-x-1/2 ${
              isMachineFinalActive ? "workflow-flow-final-active" : ""
            }`}
            style={accentStyle}
          >
            <div className="workflow-flow-stage sticky top-16 h-[calc(100vh-4rem)] overflow-hidden">
              <div className="workflow-flow-visual absolute inset-0 pointer-events-none">
                {isDemoReady ? (
                  activeWorkflow.scene === "machine" ? (
                    <MachineWorkflowScene
                      progressRef={sceneProgressRef}
                      accent={activeWorkflow.accent}
                    />
                  ) : activeWorkflow.scene === "prototyping" ? (
                    <PrototypingWorkflowScene
                      progressRef={sceneProgressRef}
                      accent={activeWorkflow.accent}
                    />
                  ) : (
                    <ConstructionWorkflowScene
                      progressRef={sceneProgressRef}
                      accent={activeWorkflow.accent}
                    />
                  )
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <ActiveIcon className="h-24 w-24 text-white/10" strokeWidth={1.2} />
                  </div>
                )}
              </div>
              <div className="workflow-depth-lines absolute inset-0 pointer-events-none opacity-15" />
            </div>

            <div className="workflow-flow-content relative z-10">
              <div className="workflow-flow-inner mx-auto px-4 sm:px-6 lg:px-8">
                <div className="workflow-scroll-intro min-h-[22vh]" aria-hidden="true" />

                {activeWorkflow.steps.map((step, index) => {
                  const distance = Math.abs(sceneProgress - index)
                  const isActive = index === activeStepIndex
                  const isRight = index % 2 === 1
                  const isMachineFinalHandoff = isMachineWorkflow && index === activeWorkflow.steps.length - 1
                  const isResolvedMachineFinalHandoff = isMachineFinalHandoff && isActive
                  const opacity = isResolvedMachineFinalHandoff ? 1 : Math.max(0.08, 1 - distance * 0.92)
                  const driftDirection = index < sceneProgress ? -1 : 1

                  return (
                    <article
                      key={`${activeWorkflow.label}-${step.title}`}
                      ref={(node) => {
                        stepRefs.current[index] = node
                      }}
                      data-step-index={index}
                      className={`workflow-step-frame min-h-[104vh] md:min-h-[112vh] flex items-center py-16 ${
                        isRight ? "justify-end" : "justify-start"
                      }`}
                      style={{ opacity }}
                    >
                      <div
                        className={`workflow-chapter-panel w-full max-w-lg p-5 md:p-6 transition-all duration-500 ${
                          isRight ? "workflow-chapter-panel-right" : "workflow-chapter-panel-left"
                        } ${
                          isActive ? "workflow-flow-card-active" : ""
                        } ${
                          isMachineFinalHandoff ? "workflow-final-handoff-panel" : ""
                        }`}
                        style={{
                          transform: `translate3d(0, ${
                            isResolvedMachineFinalHandoff ? 0 : Math.min(distance * 18, 28) * driftDirection
                          }px, 0)`
                        }}
                      >
                        <div className="workflow-card-meta mb-5">
                          <span>
                            {String(index + 1).padStart(2, "0")}
                          </span>
                          <span>
                            {String(index + 1).padStart(2, "0")} / {String(activeWorkflow.steps.length).padStart(2, "0")}
                          </span>
                        </div>

                        <h5 className="text-2xl md:text-3xl text-white font-light tracking-tight leading-[1.12] mb-3">
                          {step.title}
                        </h5>
                        <p className="workflow-card-summary">
                          {step.sphyra}
                        </p>

                        <div className="workflow-chapter-bridge">
                          <div className="workflow-card-detail">
                            <div className="workflow-card-detail-label">
                              <FileText className="h-3.5 w-3.5" strokeWidth={1.6} />
                              <span>Client context</span>
                            </div>
                            <p>
                              {step.before}
                            </p>
                          </div>

                          <div className="workflow-card-detail">
                            <div className="workflow-card-detail-label">
                              <Box className="h-3.5 w-3.5" strokeWidth={1.6} />
                              <span>Sphyra returns</span>
                            </div>
                            <p>
                              {step.after}
                            </p>
                          </div>
                        </div>

                        <div className="workflow-chapter-outcome">
                          <CheckCircle2 className="h-4 w-4 shrink-0" style={{ color: activeWorkflow.accent }} strokeWidth={1.7} />
                          <div className="min-w-0">
                            <p className="workflow-card-outcome-label">Service value</p>
                            <p>{step.acceleration}</p>
                          </div>
                        </div>

                        {step.artifacts?.length ? (
                          <div className="workflow-artifact-row" aria-label={`${step.title} artifacts`}>
                            {step.artifacts.map((artifact) => (
                              <span key={artifact}>{artifact}</span>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    </article>
                  )
                })}

                <div className="min-h-[calc(100vh-4rem)]" aria-hidden="true" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
})

export default WorkflowAtlas
