'use client';

/* Suggest a new attraction. The minimum viable submission is a name and
   nothing else -- Suggestion.apply() in community/models.py creates the
   Site as a draft from whatever payload it's given, and every other field
   here is optional and stays collapsed until asked for, so the form itself
   demonstrates the "places grow over time" model rather than just the
   pages that read it back. */

import { useState } from 'react';

import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { Taxonomy } from '@/lib/types';

/** Which name column this visitor's language writes to. Survey languages
 *  only -- a French or Arabic-reading visitor's name still lands as the
 *  best-guess Latin/Oromo spelling via `name_en`. */
function nameFieldFor(lang: string): 'name_om' | 'name_am' | 'name_en' {
  if (lang === 'om') return 'name_om';
  if (lang === 'am') return 'name_am';
  return 'name_en';
}

export default function SuggestPlaceForm({ lang, taxonomy }: { lang: string; taxonomy: Taxonomy }) {
  const { requireAuth } = useAuth();
  const [name, setName] = useState('');
  const [more, setMore] = useState(false);
  const [category, setCategory] = useState('');
  const [woreda, setWoreda] = useState('');
  const [description, setDescription] = useState('');
  const [lat, setLat] = useState('');
  const [lon, setLon] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim() || busy) return;
    requireAuth(async () => {
      setBusy(true);
      setError(null);
      try {
        const payload: Record<string, unknown> = { [nameFieldFor(lang)]: name.trim() };
        if (category) payload.category = category;
        if (woreda) payload.woreda = woreda;
        if (description.trim()) payload[`description_${nameFieldFor(lang).split('_')[1]}`] = description.trim();
        if (lat.trim() && lon.trim()) payload.geom = [Number(lat), Number(lon)];

        await api.suggest({ kind: 'new_place', payload, note: note.trim() });
        setDone(true);
      } catch (err) {
        setError(
          err instanceof ApiError
            ? 'That did not send. Try again in a moment.'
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
          <a className="btn btn-primary" href={`/${lang}`}>
            Back to the map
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
        <label htmlFor="place-name">What&apos;s it called?</label>
        <input
          id="place-name"
          className="input"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="A name is all we need to get started"
          required
          autoFocus
        />
      </div>

      {!more && (
        <button type="button" className="btn btn-secondary" style={{ alignSelf: 'flex-start' }} onClick={() => setMore(true)}>
          Add more details (optional)
        </button>
      )}

      {more && (
        <>
          <div className="field">
            <label htmlFor="place-category">Category</label>
            <select id="place-category" className="input" value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="">Not sure</option>
              {taxonomy.categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="place-woreda">Woreda</label>
            <select id="place-woreda" className="input" value={woreda} onChange={(event) => setWoreda(event.target.value)}>
              <option value="">Not sure</option>
              {taxonomy.woredas.map((w) => (
                <option key={w.pcode} value={w.pcode}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="place-description">Description</label>
            <textarea
              id="place-description"
              className="input"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="What makes it worth visiting?"
            />
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <div className="field" style={{ flex: 1 }}>
              <label htmlFor="place-lat">Latitude</label>
              <input
                id="place-lat"
                className="input"
                inputMode="decimal"
                value={lat}
                onChange={(event) => setLat(event.target.value)}
                placeholder="e.g. 8.798"
              />
            </div>
            <div className="field" style={{ flex: 1 }}>
              <label htmlFor="place-lon">Longitude</label>
              <input
                id="place-lon"
                className="input"
                inputMode="decimal"
                value={lon}
                onChange={(event) => setLon(event.target.value)}
                placeholder="e.g. 39.082"
              />
            </div>
          </div>
          <p className="text-muted" style={{ fontSize: 12, marginTop: -6 }}>
            Know the coordinates? Most phones show them if you press and hold your location in Maps.
          </p>

          <div className="field">
            <label htmlFor="place-note">Anything else the reviewer should know? (optional)</label>
            <textarea id="place-note" className="input" value={note} onChange={(event) => setNote(event.target.value)} />
          </div>
        </>
      )}

      {error && (
        <p className="text-muted" role="alert">
          {error}
        </p>
      )}

      <button type="submit" className="btn btn-primary" disabled={busy || !name.trim()}>
        {busy ? 'Sending…' : 'Submit'}
      </button>
    </form>
  );
}
