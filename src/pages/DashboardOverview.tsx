import { useMemo } from 'react';
import type { DashboardData } from '@/hooks/useDashboardData';
import { useEntityCrud } from '@/components/EntityCrud';
import type { EnrichedAbstimmung } from '@/types/enriched';
import { extractRecordId } from '@/services/livingAppsService';
import { lookupKey } from '@/lib/formatters';
import { useClock, gruss, namen } from '@/lib/polish';
import { tx, appLabel } from '@/i18n';
import { countOf } from '@/config/plan';
import { Button } from '@/components/ui/button';
import { DashboardGrid } from '@/components/DashboardGrid';
import { StatStrip, StatStripItem } from '@/components/StatCard';
import { WorkList } from '@/components/WorkList';
import { ChartWidget, type ChartRow } from '@/components/widgets/ChartWidget';
import { RepertoireAbstimmenQr } from '@/components/widgets/JoinQr';
import { IconPlus, IconMusic, IconUsers, IconChecklist } from '@tabler/icons-react';

export default function DashboardOverview({ data }: { data: DashboardData }) {
  const { stueckliste, saengerinnenUndSaenger, stuecklisteMap } = data;
  const crud = useEntityCrud(data);
  const enrichedAbstimmung = crud.enriched.abstimmung;
  const clock = useClock();

  // Ja-Stimmen je Stück-ID
  const stats = useMemo(() => {
    const yes = new Map<string, number>();
    const all = new Map<string, number>();
    const voters = new Set<string>();
    for (const a of enrichedAbstimmung) {
      const sid = extractRecordId(a.fields.stueck);
      const vid = extractRecordId(a.fields.saenger);
      if (vid) voters.add(vid);
      if (!sid) continue;
      all.set(sid, (all.get(sid) ?? 0) + 1);
      if (lookupKey(a.fields.antwort) === 'ja') yes.set(sid, (yes.get(sid) ?? 0) + 1);
    }
    return { yes, all, voters };
  }, [enrichedAbstimmung]);

  const ohneStimmen = stueckliste.filter(s => !stats.all.get(s.record_id));
  const top = [...stueckliste]
    .filter(s => (stats.yes.get(s.record_id) ?? 0) > 0)
    .sort((a, b) => (stats.yes.get(b.record_id) ?? 0) - (stats.yes.get(a.record_id) ?? 0))[0];

  const jaRows = useMemo<ChartRow<EnrichedAbstimmung>[]>(
    () => enrichedAbstimmung
      .filter(a => lookupKey(a.fields.antwort) === 'ja')
      .map(a => ({ id: `abstimmung:${a.record_id}`, data: a })),
    [enrichedAbstimmung],
  );

  const openStueck = (id: string) => {
    const s = stuecklisteMap.get(id);
    if (s) crud.stueckliste.openDetail(s);
  };

  const contextLine = stueckliste.length === 0
    ? tx('Lege die ersten Stücke für die Abstimmung an.')
    : top
      ? tx`Vorne liegt „${top.fields.titel ?? ''}“ mit ${stats.yes.get(top.record_id) ?? 0} Ja-Stimmen.`
      : ohneStimmen.length > 0
        ? tx`Noch keine Ja-Stimmen — ${namen(ohneStimmen.map(s => s.fields.titel ?? ''))} wartet auf Antworten.`
        : tx('Noch keine Ja-Stimmen abgegeben.');

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">{gruss(clock)}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{contextLine}</p>
        </div>
        {crud.stueckliste.canWrite && (
          <Button onClick={() => crud.stueckliste.openCreate({})}>
            <IconPlus size={16} className="shrink-0" />
            {tx('Stück hinzufügen')}
          </Button>
        )}
      </div>

      <DashboardGrid
        variant="split"
        kpis={
          <StatStrip>
            <StatStripItem
              title={tx('Stücke ohne Stimmen')}
              value={ohneStimmen.length}
              icon={<IconMusic size={18} className="text-muted-foreground" />}
              tone={ohneStimmen.length > 0 ? 'warning' : 'default'}
            />
            <StatStripItem
              title={tx('Abgegebene Stimmen')}
              value={enrichedAbstimmung.length}
              icon={<IconChecklist size={18} className="text-muted-foreground" />}
            />
            <StatStripItem
              title={tx('Abstimmende')}
              value={stats.voters.size}
              icon={<IconUsers size={18} className="text-muted-foreground" />}
            />
          </StatStrip>
        }
        primary={
          <ChartWidget<EnrichedAbstimmung>
            title={tx('Ja-Stimmen je Stück')}
            rows={jaRows}
            dimension={{ kind: 'category', accessor: r => r.data.stueckName, label: tx('Stück') }}
            measure={{ aggregate: 'sum', label: tx('Ja-Stimmen'), value: () => 1, format: 'number' }}
            interaction={{
              mode: 'drill',
              onSegmentClick: seg => {
                const rec = enrichedAbstimmung.find(a => `abstimmung:${a.record_id}` === seg.rowIds[0]);
                const sid = rec ? extractRecordId(rec.fields.stueck) : null;
                if (sid) openStueck(sid);
              },
            }}
            footer={<>{tx`${countOf('abstimmung', enrichedAbstimmung.length, appLabel('abstimmung'))} von ${stats.voters.size} Abstimmenden`}</>}
          />
        }
        aside={
          <>
            <WorkList
              title={tx('Stücke ohne Stimmen')}
              icon={<IconMusic size={16} />}
              items={ohneStimmen.map(s => ({
                id: s.record_id,
                title: s.fields.titel ?? '',
                secondLine: <span className="text-muted-foreground">{s.fields.komponist}</span>,
              }))}
              onItemClick={openStueck}
              empty={{ text: tx('Zu jedem Stück liegen Stimmen vor.') }}
            />
            <div className="overflow-hidden rounded-[27px] bg-card px-6 py-5 shadow-lg">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                {tx('Abstimmungslink teilen')}
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                {tx`${saengerinnenUndSaenger.length} Sängerinnen und Sänger im Chor — alle nutzen denselben Link.`}
              </p>
              <div className="mt-3 flex justify-center">
                <RepertoireAbstimmenQr size={180} title={tx('QR-Code zur Abstimmung')} />
              </div>
            </div>
          </>
        }
      />
      {crud.surfaces}
    </div>
  );
}
