import type { Abstimmung, SaengerinnenUndSaenger, Stueckliste } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { usePermissions } from '@/lib/permissions';
import { displayNameOf } from '@/lib/journey/rules';

export interface AbstimmungDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Abstimmung;
  /** N:1-Ziel „SaengerinnenUndSaenger": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  saengerinnenUndSaengerList: SaengerinnenUndSaenger[];
  /** Klick auf die SaengerinnenUndSaenger-Relation → overlay.push auf dessen Detail. */
  onOpenSaengerinnenUndSaenger?: (record: SaengerinnenUndSaenger) => void;
  /** N:1-Ziel „Stueckliste": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  stuecklisteList: Stueckliste[];
  /** Klick auf die Stueckliste-Relation → overlay.push auf dessen Detail. */
  onOpenStueckliste?: (record: Stueckliste) => void;
}

export function AbstimmungDetails({
  record,
  saengerinnenUndSaengerList,
  onOpenSaengerinnenUndSaenger,
  stuecklisteList,
  onOpenStueckliste,
}: AbstimmungDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  const saengerTarget = saengerinnenUndSaengerList.find(r => r.record_id === extractRecordId(record.fields.saenger));
  const stueckTarget = stuecklisteList.find(r => r.record_id === extractRecordId(record.fields.stueck));
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('abstimmung', 'antwort')} value={record.fields.antwort} format="pill" />
      </RecordSection>

      {/* N:1 — verknüpfte Records: IMMER klickbar, nie eine Text-Sackgasse. */}
      <RecordSection title={t('relations')} cols={2}>
        <RecordRelation
          label={fieldLabel('abstimmung', 'saenger')}
          name={saengerTarget ? (displayNameOf('saengerinnen_und_saenger', saengerTarget.fields as Record<string, unknown>) || '—') : '—'}
          meta={[saengerTarget?.fields.nachname].filter(Boolean).join(' · ') || undefined}
          onClick={saengerTarget && onOpenSaengerinnenUndSaenger ? () => onOpenSaengerinnenUndSaenger!(saengerTarget!) : undefined}
        />
        <RecordRelation
          label={fieldLabel('abstimmung', 'stueck')}
          name={stueckTarget ? (displayNameOf('stueckliste', stueckTarget.fields as Record<string, unknown>) || '—') : '—'}
          meta={[stueckTarget?.fields.komponist].filter(Boolean).join(' · ') || undefined}
          onClick={stueckTarget && onOpenStueckliste ? () => onOpenStueckliste!(stueckTarget!) : undefined}
        />
      </RecordSection>

      <RecordAttachments appId={APP_IDS.ABSTIMMUNG} recordId={record.record_id} readOnly={!perms.canWrite('abstimmung')} />
    </>
  );
}
