/** Declarative tools (src/lib/tool-specs.ts), shown by components/calc/SpecTool.tsx. */
export type V = Record<string, number | string>;
export interface NumIn { kind?: 'num'; id: string; label: string; def: number; unit?: string; min?: number; max?: number; decimals?: number; help?: string; adv?: boolean; wide?: boolean }
export interface ChoiceIn { kind: 'choice'; id: string; label: string; def: string; options: Array<{ value: string; label: string }>; help?: string; adv?: boolean; wide?: boolean }
/** `text` : ce que la recherche lit (libellé complet, code postal, autre nom), quand le libellé est abrégé. */
export type Opt = { value: string; label: string; text?: string };
/** Options may depend on the other fields. */
export interface SelectIn { kind: 'select'; id: string; label: string; def: string; options: Opt[] | ((v: V) => Opt[]); help?: string; adv?: boolean; wide?: boolean; /** Libellé d'un champ de recherche qui filtre la liste. */ search?: string }
export type Input = NumIn | ChoiceIn | SelectIn;
export interface OutTable { caption?: string; headers: string[]; rows: string[][]; align?: Array<'l' | 'r'> }
export interface ToolOut {
  label: string; value: string; sub?: string;
  rows: Array<[string, string, number?]>;
  table?: OutTable;
  tables?: OutTable[];
  note?: string;
  /** What the result assumes, shown under it. */
  assume?: string;
  /** Replaces « change any figure to see your own result » after `assume` (a list shown for a choice, not an example). */
  assumeHelp?: string;
  /** Accès posés juste sous le résultat. */
  links?: Array<{ href: string; label: string }>;
  /** Journée entière à ajouter à un agenda (fichier .ics, sans heure ni fuseau). */
  ics?: { date: string; title: string; where: string };
}
export interface ToolSpec { inputs: Input[]; run: (v: V) => ToolOut }
export const optsOf = (i: SelectIn, v: V): Opt[] => (typeof i.options === 'function' ? i.options(v) : i.options);
export function resolve(inputs: Input[], v: V): V {
  const out: V = { ...v };
  for (const i of inputs) if (i.kind === 'select') { const o = optsOf(i, out); if (!o.some((x) => x.value === String(out[i.id]))) out[i.id] = o[0]?.value ?? ''; }
  return out;
}
