'use client';

/* Suggest a facility (hotel, clinic, fuel station...) near an attraction.
   Same pattern as SuggestPlaceForm but shorter, and unlike a place a
   facility needs coordinates -- Facility.geom is not nullable, and
   SuggestionCreateSerializer.validate() rejects a new_facility payload
   without one. */

import { useState } from 'react';

import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { Taxonomy } from '@/lib/types';

function nameFieldFor(lang: string): 'name_om' | 'name_am' | 'name_en' {
  if (lang === 'om') return 'name_om';
  if (lang === 'am') return 'name_am';
  return 'name_en';
}

export default function SuggestFacilityForm({
  lang,
  taxonomy,
  near,
}: {
  lang: string;
  taxonomy: Taxonomy;
  near?: { slug: string; name: string } | null;
}) {
  const { requireAuth } = useAuth();
  const [name, setName] = useState('');
  const [type, setType] = useState(taxonomy.facility_types[0]?.slug ?? '');
  const [town, setTown] = useState('');
  const [phone, setPhone] = useState('');
  const [lat, setLat] = useState('');
  const [lon, setLon] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ready = name.trim() && type && lat.trim() && lon.trim();

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!ready || busy) return;
    requireAuth(async () => {
      setBusy(true);
      setError(null);
      try {
        const payload: Record<string, unknown> = {
          [nameFieldFor(lang)]: name.trim(),
          type,
          geom: [Number(lat), Number(lon)],
        };
        if (town.trim()) payload.town = town.trim();
        if (phone.trim()) payload.phone = phone.trim();
        if (notes.trim()) payload.notes = notes.trim();

        await api.suggest({
          kind: 'new_facility',
          payload,
          note: near ? `Near ${near.name} (${near.slug})` : undefined,
        });
        setDone(true);
      } catch (err) {
        setError(
          err instanceof ApiError
            ? 'That did not send — check the coordinates and try again.'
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
        Thank you — {name} is now waiting for a moderator to review it.
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <a className="btn btn-primary" href={near ? `/${lang}/sites/${near.slug}` : `/${lang}`}>
            {near ? `Back to ${near.name}` : 'Back to the map'}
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
        <label htmlFor="facility-name">Name</label>
        <input
          id="facility-name"
          className="input"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          autoFocus
        />
      </div>

      <div className="field">
        <label htmlFor="facility-type">Type</label>
        <select id="facility-type" className="input" value={type} onChange={(event) => setType(event.target.value)} required>
          {taxonomy.facility_types.map((t) => (
            <option key={t.slug} value={t.slug}>
              {t.name}
            </option>
          ))}
        </select>
      </div>

      <div style={{ display: 'flex', gap: 10 }}>
        <div className="field" style={{ flex: 1 }}>
          <label htmlFor="facility-lat">Latitude</label>
          <input
            id="facility-lat"
            className="input"
            inputMode="decimal"
            value={lat}
            onChange={(event) => setLat(event.target.value)}
            required
          />
        </div>
        <div className="field" style={{ flex: 1 }}>
          <label htmlFor="facility-lon">Longitude</label>
          <input
            id="facility-lon"
            className="input"
            inputMode="decimal"
            value={lon}
            onChange={(event) => setLon(event.target.value)}
            required
          />
        </div>
      </div>
      <p className="text-muted" style={{ fontSize: 12, marginTop: -6 }}>
        A facility needs a location to appear on the map — most phones show coordinates if you
        press and hold your location in Maps.
      </p>

      <div className="field">
        <label htmlFor="facility-town">Town (optional)</label>
        <input id="facility-town" className="input" value={town} onChange={(event) => setTown(event.target.value)} />
      </div>

      <div className="field">
        <label htmlFor="facility-phone">Phone (optional)</label>
        <input id="facility-phone" className="input" value={phone} onChange={(event) => setPhone(event.target.value)} />
      </div>

      <div className="field">
        <label htmlFor="facility-notes">Notes (optional)</label>
        <textarea id="facility-notes" className="input" value={notes} onChange={(event) => setNotes(event.target.value)} />
      </div>

      {error && (
        <p className="text-muted" role="alert">
          {error}
        </p>
      )}

      <button type="submit" className="btn btn-primary" disabled={busy || !ready}>
        {busy ? 'Sending…' : 'Submit'}
      </button>
    </form>
  );
}
