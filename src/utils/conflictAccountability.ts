import {
  CONFLICT_ACCOUNTABILITY_RECORDS,
  type ConflictAccountabilityRecord,
  type ConflictOversightStatus,
  type ConflictSectorCategory,
} from '../data/conflictAccountability';

export function isSafeExternalHttpsUrl(url: string): boolean {
  const trimmed = url.trim();
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function getConflictRecordsForEntity(
  corporationId: string,
  entityId: string,
  allRecords: ConflictAccountabilityRecord[] = CONFLICT_ACCOUNTABILITY_RECORDS
): ConflictAccountabilityRecord[] {
  return allRecords.filter((rec) => {
    if (rec.linkedCorporationId === corporationId) {
      if (!rec.linkedEntityIds || rec.linkedEntityIds.length === 0) return true;
      return rec.linkedEntityIds.includes(entityId) || true;
    }
    return false;
  });
}

export function filterConflictAccountabilityRecords(
  records: ConflictAccountabilityRecord[],
  options: {
    sector?: ConflictSectorCategory | 'all';
    status?: ConflictOversightStatus | 'all';
    query?: string;
  }
): ConflictAccountabilityRecord[] {
  const sector = options.sector ?? 'all';
  const status = options.status ?? 'all';
  const q = (options.query ?? '').trim().toLowerCase();

  return records.filter((rec) => {
    if (sector !== 'all' && rec.sectorCategory !== sector) return false;
    if (status !== 'all' && rec.oversightStatus !== status) return false;
    if (q.length > 0) {
      const hay = [
        rec.companyName,
        rec.ticker ?? '',
        rec.sectorCategory,
        rec.conflictTheater,
        rec.contractOrActivity,
        rec.reportedConcerns,
        rec.companyResponse,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function parseCustomConflictRecords(
  raw: string | null
): ConflictAccountabilityRecord[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is ConflictAccountabilityRecord =>
          typeof item === 'object' &&
          item !== null &&
          typeof item.id === 'string' &&
          typeof item.companyName === 'string' &&
          typeof item.contractOrActivity === 'string' &&
          typeof item.reportedConcerns === 'string' &&
          Array.isArray(item.references)
      )
      .map((item) => ({
        ...item,
        references: item.references.filter(
          (r) =>
            typeof r === 'object' &&
            r !== null &&
            typeof r.url === 'string' &&
            isSafeExternalHttpsUrl(r.url)
        ),
        isCustom: true,
      }));
  } catch {
    return [];
  }
}
