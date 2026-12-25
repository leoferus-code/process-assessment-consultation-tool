// The shapes the engine reads. They follow docs/v3/phase-1/SPEC-template.md. Nothing here names a topic.

export type Answer = string | number;
export type Answers = Record<string, Answer | null | undefined>;
export type Numbers = Record<string, number | null>;

export interface Test { eq?: Answer; not?: Answer; in?: Answer[]; gte?: number; lte?: number; gt?: number; lt?: number }
export interface When {
  all?: When[]; any?: When[]; item?: Record<string, unknown>;
  anyPerspective?: { answer: Test }; allPerspectives?: { answer: Test }; gap?: Test;
  score?: Test; validResponses?: Test; // about a whole section, used by briefs
}

export interface Item {
  askWhen?: import("./asking.ts").Ask; // asked only after certain earlier answers
  id: string; text?: string; type?: string; order?: number; section?: string; team?: string; scale?: string; optional?: boolean; scored?: boolean; unit?: string; min?: number; max?: number;
  mustHave?: boolean; critical?: boolean; shared?: boolean; scopes?: string[]; perspectives?: string[]; hiddenAt?: string[];
  textAt?: Record<string, string>; fix?: string; fixAt?: Record<string, string>; [field: string]: unknown;
}
export interface Option { value: Answer; label?: string; points?: number; missing?: string; [field: string]: unknown }
export interface Scale { id: string; default?: boolean; options: Option[] }
export interface Section { id: string; name: string; weight: number; order?: number }
export interface Role { id: string; label: string; team?: string; givesName?: boolean }
export interface Team { id: string; label: string }
export interface Perspective { id: string; role: string; label?: string; [field: string]: unknown }

export interface Tier { tier: number; label?: string; when: When }
export interface Tie { field: string; order: "asc" | "desc" }
export interface Order { tiers: Tier[]; ties: Tie[] }
export interface Band { band: string; from?: number; below?: number }
interface RuleBase { id: string; enabled?: boolean; explain?: string }

export interface BandRule extends RuleBase { kind: "band"; appliesTo?: string[]; bands: Band[] }
export interface CapRule extends RuleBase { kind: "cap"; when: { any: { item?: Record<string, unknown>; answer?: Test; measure?: string; band?: string } }; then: { bestBand: string } }
export interface SelectRule extends RuleBase { kind: "select"; from: { role: string } }
export interface SortKey { field: string; order: string; onlyWhen?: Record<string, unknown> }
export interface SortRule extends RuleBase { kind: "sort"; target?: string; where: { answer: Test }; keys: SortKey[]; keepTop?: number }
export interface TierRule extends RuleBase, Order { kind: "tier" }
export interface FlagRule extends RuleBase {
  kind: "flag"; scope?: string; where?: When; when?: When;
  cases?: { when: { answer: Test }; then: { response: string } }[]; then?: { finding: string; autoAssign?: boolean };
}
export interface GapRule extends RuleBase { kind: "gap"; between: string; levels: { gap: number; finding: string }[]; missing?: { pair: [string, string]; finding: string }[]; checkFirst?: string[] }
export interface RequireRule extends RuleBase { kind: "require"; appliesTo?: string[]; cases: { when: { answer: Test }; then: { need: string; optional?: boolean; requiredWhen?: When } }[] }
export interface SuppressRule extends RuleBase { kind: "suppress" }
export type Rule = BandRule | CapRule | SelectRule | SortRule | TierRule | FlagRule | GapRule | RequireRule | SuppressRule;

export interface TaskCard { id: string; label: string; counts: { of: string; where?: Record<string, unknown> } }
export interface Report { id: string; type: string; team: string; roles: string[]; column: string; cards?: TaskCard[]; [field: string]: unknown }
export interface Access { role: string; sees?: string; may: string[]; whenAllowed?: string[] }
export interface LayoutCard { id: string; type: string; size?: string; brief?: string; by?: string; text?: string }
export interface Layout { id: string; label: string; for?: string[]; cards: LayoutCard[] }
export interface Template {
  id: string; version: string; [section: string]: unknown;
  organization?: { teams?: Team[]; roles?: Role[]; perspectives?: Perspective[] };
  privacy?: { minGroup?: number; anonymous?: boolean; access?: Access[]; [field: string]: unknown };
  stages?: { id: string; label?: string; [field: string]: unknown }[];
  scales?: Scale[]; sections?: Section[]; items?: Item[]; rules?: Rule[]; reports?: Report[];
  measures?: { id: string; label?: string; items?: string[]; [field: string]: unknown }[];
  scaleMaps?: import("./rounds.ts").ScaleMap[];
  comparison?: { direction: { value: string; minus: string }; alwaysVisible?: string[]; [field: string]: unknown };
  collection?: {
    release?: { by: string; [field: string]: unknown }; scopes?: { id: string; label: string }[]; scopeSetBy?: string; scopeShownTo?: string[]; sequence?: string[];
    drafts?: { roles?: string[] }; supportRequests?: { enabled?: boolean; from?: string[] }; [field: string]: unknown };
  forms?: { id: string; perspective?: string; [field: string]: unknown }[];
  briefs?: { id: string; rules?: Rule[]; [field: string]: unknown }[];
  sources?: { id: string; title: string; kind?: string; date?: string; status?: string; link?: string; note?: string }[];
  layouts?: Layout[];
  modules?: { id: string; enabled?: boolean; type?: string; version?: string; [field: string]: unknown }[];
  content?: { id: string; type: string; text?: unknown; forAnswer?: Answer; [field: string]: unknown }[];
}

export interface SupportRequest { item: string; [field: string]: unknown }
export interface Submission {
  perspective: string; state: string; event?: string; scale?: string; answers?: Answers;
  supportRequests?: SupportRequest[]; [field: string]: unknown;
}
export interface Collection { id: string; scope?: string; scale?: string; released?: boolean; submissions?: Submission[]; [field: string]: unknown }

// One person's finished form, in a project that scores.
export interface Response { role: string; date: string; stage?: string; person?: string; answers: Answers; [field: string]: unknown }
