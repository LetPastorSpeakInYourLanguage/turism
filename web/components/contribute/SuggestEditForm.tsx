'use client';

/* A correction to one field of an existing record. The field list comes
   from `site.editable_fields` -- an allowlist set server-side
   (community.models.EDITABLE_SITE_FIELDS) so a suggestion can never reach a
   column like `status` or `slug`. Submits as a field_edit Suggestion and
   waits for a moderator's before/after review. */

import { useState } from 'react';

import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { SiteDetail } from '@/lib/types';

/** Best-effort current value for the field being corrected. Descriptions
 *  are resolved server-side for one language at a time, so a per-language
 *  edit shows the site's current (already-resolved) text as a reference
 *  point rather than the exact `_om`/`_am`/`_en` column. */
function currentValueFor(site: SiteDetail, field: string): string {
  const direct: Record<string, string | number | null | undefined> = {
    name_om: site.names.om,
    name_am: site.names.am,
    name_en: site.names.en,
    history: site.history,
    best_season: site.best_season,
    entrance_fee: site.entrance_fee,
    opening_hours: site.opening_hours,
    elevation_m: site.elevation_m,
    contact_name: site.contact_name,
    contact_phone: site.contact_phone,
    managing_office: site.managing_office,
    dist_addis_km: site.dist_addis_km,
    dist_adama_km: site.dist_adama_km,
  };
  if (field in direct) return direct[field] != null ? String(direct[field]) : '';
  if (field.startsWith('description_')) return site.description ?? '';
  return '';
}

export default function SuggestEditForm({ lang, site }: { lang: string; site: SiteDetail }) {
  const { requireAuth } = useAuth();
  const fields = site.editable_fields;
  const [field, setField] = useState(fields[0]?.field ?? '');
  const [value, setValue] = useState(() => currentValueFor(site, fields[0]?.field ?? ''));
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const current = currentValueFor(site, field);
  const label = fields.find((f) => f.field === field)?.label ?? field;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!value.trim() || busy) return;
    requireAuth(async () => {
      setBusy(true);
      setError(null);
      try {
        await api.suggest({
          kind: 'field_edit',
          site: site.slug,
          field,
          before_value: current,
          after_value: value.trim(),
          note: note.trim(),
        });
        setDone(true);
      } catch (err) {
        setError(
          err instanceof ApiError
            ? 'That correction could not be sent. Try again in a moment.'
            : 'Something went wrong.',
        );
      } finally {
        setBusy(false);
      }
    });
  }

  if (done) {
    return (
      <div className="invite">
        Thank you — a moderator will review this before it changes the page.
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <a className="btn btn-primary" href={`/${lang}/sites/${site.slug}`}>
            Back to {site.name}
          </a>
          <a className="btn btn-secondary" href={`/${lang}/me/contributions`}>
            See status
          </a>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="field">
        <label htmlFor="edit-field">What needs correcting?</label>
        <select
          id="edit-field"
          className="input"
          value={field}
          onChange={(event) => {
            setField(event.target.value);
            setValue(currentValueFor(site, event.target.value));
          }}
        >
          {fields.map((f) => (
            <option key={f.field} value={f.field}>
              {f.label}
            </option>
          ))}
        </select>
      </div>

      {current && (
        <p className="text-muted" style={{ fontSize: 13 }}>
          Currently: <span style={{ color: 'var(--color-text)' }}>{current}</span>
        </p>
      )}

      <div className="field">
        <label htmlFor="edit-value">{label} should be</label>
        <textarea
          id="edit-value"
          className="input"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          required
        />
      </div>

      <div className="field">
        <label htmlFor="edit-note">Anything else the reviewer should know? (optional)</label>
        <textarea
          id="edit-note"
          className="input"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="How do you know this?"
        />
      </div>

      {error && (
        <p className="text-muted" role="alert">
          {error}
        </p>
      )}

      <button type="submit" className="btn btn-primary" disabled={busy || !value.trim()}>
        {busy ? 'Sending…' : 'Submit correction'}
      </button>
    </form>
  );
}
