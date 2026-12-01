import { useMemo, useState } from 'react';
import { PublicShell } from '@/components/PublicShell';
import { Bound } from '@/components/blocks/Bound';
import { FieldErrorSummary } from '@/components/blocks/FieldErrorSummary';
import { LoadProblem } from '@/components/blocks/LoadProblem';
import { Button } from '@/components/ui/button';
import { tx } from '@/i18n';
import {
  useStepForm, useJourneySubmit, useLiveList, submissionsOf, topOne,
  fieldText, fieldLookup, fieldRef,
  type PlanStep, type JourneyRecord,
} from '@/lib/journey';
import { usePublicPage } from '@/lib/journey/usePublicPage';
import type { PublicJourneyPort } from '@/lib/journey/publicPort';
import { IconCheck, IconStar } from '@tabler/icons-react';

const SLUG = 'repertoire-abstimmen';
const DRAFT_KEY = 'repertoire-abstimmen';

export default function RepertoireAbstimmen() {
  const pg = usePublicPage(SLUG);
  if (pg.status === 'loading') return <PublicShell loading />;
  if (pg.status !== 'ready' || !pg.port) return <PublicShell unavailable />;
  return (
    <PublicShell title={pg.title || tx('Repertoire abstimmen')} description={pg.description} wide>
      <Vote port={pg.port} />
    </PublicShell>
  );
}

function Vote({ port }: { port: PublicJourneyPort }) {
  const stuecke = useLiveList(port, 'stueckliste', { intervalMs: 0 });
  const stimmen = useLiveList(port, 'abstimmung');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [tried, setTried] = useState(false);

  const f = useStepForm('saengerinnen_und_saenger', {
    fields: ['vorname', 'nachname', 'stimmlage'],
    required: { vorname: true, nachname: true, stimmlage: true },
    autoComplete: true,
  });

  const list = useMemo(
    () => [...stuecke.records].sort((a, b) => fieldText(a, 'titel').localeCompare(fieldText(b, 'titel'), 'de')),
    [stuecke.records],
  );

  const plan = useMemo<PlanStep[]>(() => [
    { key: 'saenger', entity: 'saengerinnen_und_saenger', form: f, primary: true },
    ...list.filter(s => answers[s.id]).map<PlanStep>(s => ({
      key: `stimme_${s.id}`,
      entity: 'abstimmung',
      needs: ['saenger'],
      link: { saenger: 'saenger' },
      values: ctx => ({ saenger: ctx.done.saenger?.id, stueck: s.id, antwort: answers[s.id] }),
    })),
  ], [f, list, answers]);

  const submit = useJourneySubmit(port, plan, {
    draftKey: DRAFT_KEY,
    onSuccess: () => { void stimmen.reload(); },
  });

  const yesCount = useMemo(() => {
    const counts: Record<string, number> = {};
    const rows = submissionsOf(stimmen.records, { names: [] }).flatMap(s => s.records);
    for (const r of rows) {
      if (fieldLookup(r, 'antwort')?.key !== 'ja') continue;
      const id = fieldRef(r, 'stueck');
      if (id) counts[id] = (counts[id] ?? 0) + 1;
    }
    return counts;
  }, [stimmen.records]);

  const top = useMemo(
    () => topOne(list, [s => yesCount[s.id] ?? 0], s => s.createdAt),
    [list, yesCount],
  );
  const topId = top && (yesCount[top.id] ?? 0) > 0 ? top.id : null;

  const choices: Array<{ key: string; label: string }> = [
    { key: 'ja', label: tx('Ja') },
    { key: 'nein', label: tx('Nein') },
    { key: 'wenn_noetig', label: tx('Wenn nötig') },
  ];
  const open = list.filter(s => !answers[s.id]);

  const send = async () => {
    setTried(true);
    const okForm = f.validate();
    if (!okForm || open.length > 0) return;
    await submit.run();
  };

  const again = () => {
    submit.reset();
    f.reset();
    setAnswers({});
    setTried(false);
  };

  if (!stuecke.loaded && stuecke.error) return <LoadProblem onRetry={stuecke.reload} />;

  if (submit.result) {
    return (
      <div data-journey-success="" className="space-y-5">
        <div className="flex items-center gap-3 rounded-xl bg-primary/10 p-4">
          <IconCheck size={28} className="shrink-0 text-primary" />
          <div>
            <p className="font-semibold">{tx('Danke für deine Stimmen!')}</p>
            <p className="text-sm text-muted-foreground">{tx('Deine Antworten sind gespeichert.')}</p>
          </div>
        </div>
        <Results list={list} yesCount={yesCount} topId={topId} />
        <Button type="button" variant="outline" className="min-h-11" data-journey-again="" onClick={again}>
          {tx('Weitere Person abstimmen lassen')}
        </Button>
      </div>
    );
  }

  return (
    <form className="space-y-6" onSubmit={e => { e.preventDefault(); void send(); }}>
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">{tx('Wer bist du?')}</h2>
        <Bound form={f} name="vorname" label={tx('Vorname')} />
        <Bound form={f} name="nachname" label={tx('Nachname')} />
        <Bound form={f} name="stimmlage" label={tx('Stimmlage')} />
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">{tx('Deine Antworten')}</h2>
        <p className="text-sm text-muted-foreground">
          {tx('Antworte für jedes Stück. Du siehst, wie viele Ja-Stimmen es gibt — nicht, wer abgestimmt hat.')}
        </p>
        {!stuecke.loaded && <p className="text-sm text-muted-foreground">{tx('Stückliste wird geladen …')}</p>}
        {stuecke.loaded && list.length === 0 && (
          <p className="text-sm text-muted-foreground">{tx('Aktuell stehen keine Stücke zur Abstimmung.')}</p>
        )}
        <ul className="space-y-3">
          {list.map(s => {
            const n = yesCount[s.id] ?? 0;
            const missing = tried && !answers[s.id];
            return (
              <li
                key={s.id}
                className={`overflow-hidden rounded-xl border p-3 space-y-3 ${missing ? 'border-destructive' : 'border-border'}`}
              >
                <StueckHead s={s} n={n} isTop={s.id === topId} />
                <div role="radiogroup" aria-label={fieldText(s, 'titel')} className="grid grid-cols-3 gap-2">
                  {choices.map(c => {
                    const on = answers[s.id] === c.key;
                    return (
                      <button
                        key={c.key}
                        type="button"
                        role="radio"
                        className="min-h-11 min-w-11 rounded-lg border border-border bg-card px-2 text-sm font-medium transition-colors hover:bg-muted aria-checked:border-primary aria-checked:bg-primary aria-checked:text-primary-foreground"
                        aria-checked={on}
                        onClick={() => setAnswers(a => ({ ...a, [s.id]: c.key }))}
                      >
                        {c.label}
                      </button>
                    );
                  })}
                </div>
                {missing && <p className="text-sm text-destructive">{tx('Bitte wähle eine Antwort.')}</p>}
              </li>
            );
          })}
        </ul>
      </section>

      <FieldErrorSummary forms={[f]} />
      {submit.error && <p className="text-sm text-destructive">{tx('Das Senden hat nicht geklappt. Bitte versuche es noch einmal.')}</p>}
      {submit.offline && <p className="text-sm text-muted-foreground">{tx('Keine Verbindung — deine Eingaben sind gesichert.')}</p>}
      <Button type="submit" className="min-h-11 w-full" disabled={submit.submitting || list.length === 0}>
        {submit.submitting ? tx('Wird gesendet …') : tx('Abstimmung absenden')}
      </Button>
    </form>
  );
}

function StueckHead({ s, n, isTop }: { s: JourneyRecord; n: number; isTop: boolean }) {
  const epoche = fieldLookup(s, 'epoche')?.label;
  const schwer = fieldLookup(s, 'schwierigkeit')?.label;
  return (
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0">
        <p className="font-semibold">{fieldText(s, 'titel')}</p>
        <p className="text-sm text-muted-foreground">
          {[fieldText(s, 'komponist'), epoche, schwer].filter(Boolean).join(' · ')}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        {isTop && (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-700">
            <IconStar size={14} /> {tx('Beliebtestes Stück')}
          </span>
        )}
        <span className="rounded-full bg-muted px-2 py-0.5 font-medium">
          {n === 1 ? tx('1 Ja-Stimme') : tx`${n} Ja-Stimmen`}
        </span>
      </div>
    </div>
  );
}

function Results({ list, yesCount, topId }: { list: JourneyRecord[]; yesCount: Record<string, number>; topId: string | null }) {
  return (
    <ul className="space-y-2">
      {list.map(s => (
        <li key={s.id} className="overflow-hidden rounded-xl border border-border p-3">
          <StueckHead s={s} n={yesCount[s.id] ?? 0} isTop={s.id === topId} />
        </li>
      ))}
    </ul>
  );
}
