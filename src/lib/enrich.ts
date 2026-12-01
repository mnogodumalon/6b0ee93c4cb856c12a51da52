import type { EnrichedAbstimmung } from '@/types/enriched';
import type { Abstimmung, SaengerinnenUndSaenger, Stueckliste } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import { displayPart } from '@/lib/journey/rules';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function resolveDisplay(url: unknown, map: Map<string, any>, ...fields: string[]): string {
  if (!url) return '';
  const id = extractRecordId(url);
  if (!id) return '';
  const r = map.get(id);
  if (!r) return '';
  return fields.map(f => displayPart(r.fields[f])).filter(Boolean).join(' ').trim();
}

interface AbstimmungMaps {
  saengerinnenUndSaengerMap: Map<string, SaengerinnenUndSaenger>;
  stuecklisteMap: Map<string, Stueckliste>;
}

export function enrichAbstimmung(
  abstimmung: Abstimmung[],
  maps: AbstimmungMaps
): EnrichedAbstimmung[] {
  return abstimmung.map(r => ({
    ...r,
    saengerName: resolveDisplay(r.fields.saenger, maps.saengerinnenUndSaengerMap, 'vorname', 'nachname'),
    stueckName: resolveDisplay(r.fields.stueck, maps.stuecklisteMap, 'titel'),
  }));
}
