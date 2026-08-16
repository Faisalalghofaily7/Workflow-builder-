/** Shape of the process spec the model returns and the diagram is drawn from. */

export type ActorKind = "person" | "system" | "external";
export type StepKind = "start" | "action" | "decision" | "end";

export interface Actor {
  id: string;
  name: string;
  kind?: ActorKind;
}

export interface Step {
  id: string;
  actor: string;
  label: string;
  kind?: StepKind;
}

export interface Transition {
  from: string;
  to: string;
  label?: string;
}

export interface Spec {
  processName?: string;
  actors?: Actor[];
  steps?: Step[];
  transitions?: Transition[];
  businessRules?: string[];
  exceptions?: string[];
  systems?: string[];
}
