/**
 * Shows a declarative tool (src/lib/tool-specs.ts): fields left, result card right (data-resultat), extra options
 * folded, share link only after a reader action. First render = build defaults; a shared link is read after mount
 * (RECETTE §17.5). Until something changes, the card says the result is an example and what it assumes.
 */
import { useEffect, useMemo, useState } from 'react';
import NumberField from '../ui/NumberField';
import SelectField from '../ui/SelectField';
import MentionExemple from './MentionExemple';
import { Choice, ResultCard, Rows, ShareRow } from './parts';
import { readParams, updateURL } from '../../lib/url-state';
import { getTool, icsOf } from '../../lib/tool-specs';
import { optsOf, resolve, type Input, type SelectIn, type V } from '../../lib/tool-types';
import { t } from '../../i18n/ui';
import type { Lang } from '../../lib/format';

/** Un seul événement de réussite par session, après un vrai changement de champ, jamais au chargement ; il ne porte
 *  que le type d'outil : ni recherche tapée, ni district, ni date. */
let envoye = false;
function reussite(kind: string) {
  if (envoye) return; envoye = true;
  try { if (sessionStorage.getItem('aph-reussite')) return; sessionStorage.setItem('aph-reussite', '1'); } catch { /* stockage bloqué : une fois par page */ }
  (window as unknown as { gtag?: (...a: unknown[]) => void }).gtag?.('event', 'tool_result', { tool: kind });
}
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

interface Props { kind: string; lang: Lang; arg?: string; methodHref?: string; idPrefix?: string }

export default function SpecTool({ kind, lang, arg, methodHref, idPrefix = 't' }: Props) {
  const ui = t(lang);
  const spec = useMemo(() => getTool(kind, lang, arg ? JSON.parse(arg) : undefined), [kind, lang, arg]);
  const defaults = useMemo(() => Object.fromEntries(spec.inputs.map((i) => [i.id, i.def])) as V, [spec]);
  const [v, setV] = useState<V>(defaults);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  // Recherche dans une liste : gardée ici seulement, jamais dans le lien de partage ni dans un événement.
  const [q, setQ] = useState('');
  useEffect(() => {
    const u = readParams(window.location.search);
    if (![...u.keys()].length) return;
    const next: V = { ...defaults };
    const tt: Record<string, boolean> = {};
    for (const i of spec.inputs) {
      const x = u.get(i.id);
      if (x === null) continue;
      if (i.kind === 'choice') { if (i.options.some((o) => o.value === x)) { next[i.id] = x; tt[i.id] = true; } }
      else if (i.kind === 'select') { if (optsOf(i, next).some((o) => o.value === x)) { next[i.id] = x; tt[i.id] = true; } }
      else { const f = parseFloat(x); if (!isNaN(f)) { next[i.id] = Math.max(i.min ?? 0, Math.min(f, i.max ?? Infinity)); tt[i.id] = true; } }
    }
    setV(next); setTouched(tt);
  }, []);
  const rv = useMemo(() => resolve(spec.inputs, v), [v, spec]);
  useEffect(() => { if (Object.keys(touched).length) updateURL(rv as Record<string, string | number>); }, [rv, touched]);
  const out = useMemo(() => spec.run(rv), [rv, spec]);
  const set = (id: string) => (x: number | string) => { setV((o) => ({ ...o, [id]: x })); setTouched((o) => (o[id] ? o : { ...o, [id]: true })); reussite(kind); };
  // Recherche par localité, code postal ou nom du show : la liste se réduit aux zones trouvées ; à plusieurs, la
  // première s'affiche et le lecteur choisit la sienne (une ville peut être coupée en deux zones).
  const sIn = spec.inputs.find((i): i is SelectIn => i.kind === 'select' && !!i.search);
  const all = sIn ? optsOf(sIn, rv) : [], match = (t: string) => (t.trim() ? all.filter((o) => norm(o.text ?? o.label).includes(norm(t))) : []);
  const hits = q.trim() ? match(q) : all;
  const find = (t: string) => { setQ(t); const h = match(t); if (sIn && h.length && !h.some((o) => o.value === String(rv[sIn.id]))) set(sIn.id)(h[0].value); };
  const msg = !q.trim() ? 'Or pick it in the list below.' : hits.length === 0 ? 'No area on the 2027 list matches. It may have no show holiday, or be listed under its council: see the full table below or the Queensland Government list.' : hits.length === 1 ? '1 area matches: shown in the result.' : `${hits.length} areas match: pick yours in the list below.`;
  const field = (i: Input) => {
    const id = `${idPrefix}-${i.id}`;
    const cls = i.wide ? 'sm:col-span-2' : '';
    if (i.kind === 'choice') return <div key={i.id} className={`grid grid-rows-subgrid row-span-3 ${cls}`}><Choice id={id} label={i.label} value={String(rv[i.id])} options={i.options} onChange={set(i.id)} /></div>;
    if (i === sIn) return <SelectField key={i.id} id={id} label={i.label} value={String(rv[i.id])} onChange={set(i.id)} options={hits.length ? hits : all} help={i.help} className={cls} />;
    if (i.kind === 'select') return <SelectField key={i.id} id={id} label={i.label} value={String(rv[i.id])} onChange={set(i.id)} options={optsOf(i, rv)} help={i.help} className={cls} />;
    return <NumberField key={i.id} id={id} label={i.label} value={Number(rv[i.id])} onChange={set(i.id)} unit={i.unit} max={i.max} decimals={i.decimals} help={i.help} min={i.min} className={cls} />;
  };
  const main = spec.inputs.filter((i) => !i.adv), adv = spec.inputs.filter((i) => i.adv);
  return (
    <div className="rounded-xl border border-navy-200 bg-white p-4 sm:p-5">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <div className="lg:sticky lg:top-20 lg:self-start">
        {sIn && (
          <div className="mb-3">
            <label htmlFor={`${idPrefix}-q`} className="mb-1 block text-sm font-medium text-navy-700">{sIn.search}</label>
            <input id={`${idPrefix}-q`} type="search" value={q} onChange={(e) => find(e.target.value)} autoComplete="off" aria-describedby={`${idPrefix}-q-help`} className="h-12 w-full rounded-lg border border-navy-300 bg-white px-3 text-base text-navy-900 focus:border-accent-500 focus:outline-none focus:ring-2 focus:ring-accent-500/20" />
            <p id={`${idPrefix}-q-help`} role="status" className={`mt-1 text-xs ${q.trim() && hits.length === 0 ? 'font-medium text-amber-800' : 'text-navy-600'}`}>{msg}</p>
          </div>
        )}
        <form data-simulateur className="grid content-start grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2" onSubmit={(e) => e.preventDefault()}>
          {main.map(field)}
          {adv.length > 0 && (
            <details className="sm:col-span-2 rounded-lg border border-navy-200 px-3 py-2">
              <summary className="-mx-3 -my-2 cursor-pointer px-3 py-3 text-sm font-medium text-navy-700">{ui.moreOptions}</summary>
              <div className="mt-3 grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">{adv.map(field)}</div>
            </details>
          )}
        </form>
        </div>
        {/* Recherche sans réponse : aucun résultat périmé (l'ancienne zone ne reste pas affichée). */}
        {sIn && q.trim() && hits.length === 0 ? <ResultCard label="No matching area" value="—" sub="Nothing on the 2027 list matches your search. Check the spelling, try the postcode or the council name, or use the full table below." /> :
        <ResultCard label={out.label} value={out.value} sub={out.sub}>
          <MentionExemple lang={lang} touched={touched} suppose={out.assume} aide={out.assumeHelp} modifiables={spec.inputs.length} className="mt-2" />
          <Rows rows={out.rows} />
          {out.note && <p className="mt-2 text-xs text-navy-600">{out.note}</p>}
          {(out.links || out.ics) && (
            <p className="mt-2 flex flex-wrap gap-x-4 text-sm">
              {out.links?.map((l) => <a key={l.href} href={l.href} className="inline-flex min-h-11 items-center font-medium text-accent-700 underline">{l.label}</a>)}
              {out.ics && <a href={`data:text/calendar;charset=utf-8,${encodeURIComponent(icsOf(out.ics))}`} download={`${out.ics.date}-show-holiday.ics`} className="inline-flex min-h-11 items-center font-medium text-accent-700 underline">Add this day to my calendar (.ics)</a>}
            </p>
          )}
          <ShareRow methodHref={methodHref} labels={ui} />
        </ResultCard>}
      </div>
      {[out.table, ...(out.tables ?? [])].filter((x) => !!x).map((tb, ti) => (
        <div key={ti} className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            {tb!.caption && <caption className="mb-2 text-left text-sm text-navy-700">{tb!.caption}</caption>}
            <thead><tr>{tb!.headers.map((h, i) => <th key={h + i} scope="col" className={`border-b border-navy-300 px-2 py-1.5 font-semibold text-navy-900 ${tb!.align?.[i] === 'r' ? 'text-right' : 'text-left'}`}>{h}</th>)}</tr></thead>
            <tbody>{tb!.rows.map((r, k) => <tr key={k}>{r.map((c, i) => <td key={i} className={`tabular-nums border-b border-navy-100 px-2 py-1.5 text-navy-800 ${tb!.align?.[i] === 'r' ? 'text-right' : 'text-left'}`} dangerouslySetInnerHTML={{ __html: c }} />)}</tr>)}</tbody>
          </table>
        </div>
      ))}
    </div>
  );
}
