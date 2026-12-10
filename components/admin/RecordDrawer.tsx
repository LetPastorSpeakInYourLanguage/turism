'use client';

/* The right-hand drawer of the map editor. Two states:

   - Reading: what the record says, in plain sentences, with what is still
     missing named per section. Buttons: Edit, Publish (drafts), Remove
     from map (or Restore when removed).
   - Editing: the same sections as a form. The pin (or the road line) is
     edited on the map itself; the drawer only shows where it is.

   Nothing is saved until Save is pressed; Cancel and Escape leave without
   saving (asking first if anything was typed). */

import { useState } from 'react';

import { updatePhoto } from '@/app/manage/actions';
import PhotoUpload from '@/components/admin/PhotoUpload';
import { Glyph } from '@/components/ui/Blueprint';
import { KIND_LABEL, ONE, SECTIONS, type Field, type Kind } from '@/lib/fields';
import { UI_GLYPHS } from '@/lib/icons';
import { STATUS, VERIFICATION } from '@/lib/labels';

export interface PhotoRow {
  id: number;
  url: string;
  caption: string;
  credit: string;
  shown: boolean;
  placeholder: boolean;
}

export type Lookups = Record<'category' | 'facility_type' | 'woreda', Record<string, string>>;

interface Props {
  kind: Kind;
  record: Record<string, unknown> | null;
  isNew: boolean;
  photos: PhotoRow[];
  lookups: Lookups;
  editing: boolean;
  loading: boolean;
  saving: boolean;
  error: string | null;
  /** The point being edited, or null when the record has none yet. */
  point: [number, number] | null;
  hasLine: boolean;
  formKey: string;
  onEdit: () => void;
  onCancel: () => void;
  onSave: (form: HTMLFormElement) => void;
  onDirty: () => void;
  onClose: () => void;
  onStatus: (status: 'published' | 'archived' | 'draft') => void;
  onPhotosChanged: () => void;
  onClearPoint: () => void;
  onPointTyped: (lat: number, lon: number) => void;
  onRedraw: () => void;
}

function display(field: Field, value: unknown, lookups: Lookups): string {
  if (value === null || value === undefined || value === '') return '';
  if (field.type === 'select') {
    const options = field.lookup ? lookups[field.lookup] : field.options ?? {};
    const label = options[String(value)];
    return label && label !== '—' ? label : '';
  }
  if (field.type === 'date') return String(value).slice(0, 10);
  return String(value);
}

function statusSentence(kind: Kind, r: Record<string, unknown>, photos: number): string {
  const parts = [
    r.status === 'published' ? 'On the public map.' : r.status === 'draft' ? 'Draft: not on the public map yet.' : 'Removed from the map (archived).',
    `${VERIFICATION[String(r.verification)] ?? 'Not checked'}.`,
  ];
  if (kind === 'sites') parts.push(photos ? `${photos} photo${photos === 1 ? '' : 's'}.` : 'No photo yet.');
  if (kind === 'roads' && r.length_km) parts.push(`${r.length_km} km long.`);
  return parts.join(' ');
}

function FieldInput({ field, value, options }: { field: Field; value: unknown; options?: Record<string, string> }) {
  const v = value === null || value === undefined ? '' : String(field.type === 'date' ? String(value).slice(0, 10) : value);
  const common = { id: `f-${field.name}`, name: field.name, className: 'input', defaultValue: v, required: field.required };
  return (
    <div className={`ed-field${field.wide ? ' is-wide' : ''}`}>
      <label htmlFor={`f-${field.name}`}>{field.label}</label>
      {field.type === 'textarea' ? (
        <textarea {...common} rows={field.name.startsWith('description') ? 5 : 3} />
      ) : field.type === 'select' ? (
        <select {...common}>
          {Object.entries(options ?? field.options ?? {}).map(([key, label]) => (
            <option key={key} value={key}>{label}</option>
          ))}
        </select>
      ) : (
        <input {...common} type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'} step={field.type === 'number' ? 'any' : undefined} />
      )}
      {field.help && <p className="help">{field.help}</p>}
    </div>
  );
}

export default function RecordDrawer(props: Props) {
  const {
    kind, record, isNew, photos, lookups, editing, loading, saving, error, point, hasLine, formKey,
  } = props;
  const r = record ?? {};
  const title = String(r.name_en || r.name_om || r.name_am || '') || (isNew ? `New ${ONE[kind]}` : '(no name)');
  const sections = SECTIONS[kind];

  return (
    <aside className="ed-drawer" aria-label={title}>
      <div className="ed-drawer-head">
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="ed-kind">
            {KIND_LABEL[kind].replace(/s$/, '')}
            {r.code ? <span className="ed-code">{String(r.code)}</span> : null}
          </div>
          <h2 className="ed-title">{title}</h2>
          {!isNew && record && <p className="ed-status">{statusSentence(kind, r, photos.length)}</p>}
          {isNew && <p className="ed-status">Not saved yet. A code is issued on the first save.</p>}
        </div>
        <button type="button" className="btn btn-ghost" onClick={props.onClose} aria-label="Close">
          <Glyph d={UI_GLYPHS.close} size={16} />
        </button>
      </div>

      {loading && !record ? (
        <div className="ed-drawer-body">
          <div className="skeleton" style={{ height: 24 }} />
          <div className="skeleton" style={{ height: 120, marginTop: 12 }} />
        </div>
      ) : editing ? (
        /* ── editing ─────────────────────────────────────────────────── */
        <div className="ed-drawer-body" key={formKey}>
        <form
          id="ed-form"
          className="ed-form"
          onChange={props.onDirty}
          onSubmit={(event) => {
            event.preventDefault();
            props.onSave(event.currentTarget);
          }}
        >
          <div className="ed-sec">
            <h3>{kind === 'roads' ? 'Line on the map' : 'Pin on the map'}</h3>
            {kind === 'roads' ? (
              <>
                <p className="help">{hasLine ? 'The road is drawn in yellow.' : 'No line yet.'} To change it, draw it again on the map.</p>
                <button type="button" className="btn btn-secondary" onClick={props.onRedraw}>
                  {hasLine ? 'Redraw the line' : 'Draw the line'}
                </button>
              </>
            ) : (
              <>
                <p className="help">
                  {point ? 'Drag the pin, or click the map where it belongs.' : 'Click the map where it is.'}
                  {kind === 'facilities' ? ' A service needs a pin.' : ''}
                </p>
                <div className="ed-grid">
                  <div className="ed-field">
                    <label htmlFor="f-lat">Latitude</label>
                    <input id="f-lat" className="input" inputMode="decimal" value={point ? point[0].toFixed(6) : ''}
                      onChange={(e) => {
                        const lat = Number(e.target.value);
                        if (Number.isFinite(lat) && e.target.value) props.onPointTyped(lat, point?.[1] ?? 39);
                      }} />
                  </div>
                  <div className="ed-field">
                    <label htmlFor="f-lng">Longitude</label>
                    <input id="f-lng" className="input" inputMode="decimal" value={point ? point[1].toFixed(6) : ''}
                      onChange={(e) => {
                        const lon = Number(e.target.value);
                        if (Number.isFinite(lon) && e.target.value) props.onPointTyped(point?.[0] ?? 8.5, lon);
                      }} />
                  </div>
                </div>
                {point && kind === 'sites' && (
                  <button type="button" className="ed-linkbtn" onClick={props.onClearPoint}>Take it off the map</button>
                )}
              </>
            )}
          </div>

          {sections.map((section) => (
            <div key={section.title} className="ed-sec">
              <h3>{section.title}</h3>
              {section.help && <p className="help">{section.help}</p>}
              <div className="ed-grid">
                {section.fields.map((f) => (
                  <FieldInput key={f.name} field={f} value={r[f.name]} options={f.lookup ? lookups[f.lookup] : undefined} />
                ))}
              </div>
            </div>
          ))}

        </form>

          {kind === 'sites' && !isNew && record && (
            <PhotoManager siteId={Number(r.id)} photos={photos} title={title} onChanged={props.onPhotosChanged} />
          )}

          <div className="ed-savebar">
            {error && <p className="ed-error" role="alert">{error}</p>}
            <button type="submit" form="ed-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : isNew ? `Save new ${ONE[kind]}` : 'Save changes'}
            </button>
            <button type="button" className="btn btn-secondary" onClick={props.onCancel} disabled={saving}>Cancel</button>
          </div>
        </div>
      ) : (
        /* ── reading ─────────────────────────────────────────────────── */
        <div className="ed-drawer-body">
          <div className="ed-actions">
            <button type="button" className="btn btn-primary" onClick={props.onEdit}>
              <Glyph d={UI_GLYPHS.edit} size={15} /> Edit
            </button>
            {r.status === 'draft' && (
              <button type="button" className="btn btn-secondary" onClick={() => props.onStatus('published')}>Publish</button>
            )}
            {r.status === 'archived' ? (
              <button type="button" className="btn btn-secondary" onClick={() => props.onStatus('draft')}>Restore as draft</button>
            ) : (
              <button type="button" className="btn btn-secondary ed-danger" onClick={() => props.onStatus('archived')}>
                <Glyph d={UI_GLYPHS.trash} size={15} /> Remove from map
              </button>
            )}
            {kind === 'sites' && r.status === 'published' && Boolean(r.slug) && (
              <a className="ed-linkbtn" href={`/en/sites/${String(r.slug)}`} target="_blank" rel="noreferrer">See it on the public site</a>
            )}
          </div>

          {Boolean(r.issues) && <p className="ed-problem"><strong>Known problem.</strong> {String(r.issues)}</p>}
          {kind !== 'roads' && !point && <p className="ed-problem">No pin yet. Press Edit, then click the map where it is.</p>}

          {kind === 'sites' && photos.length > 0 && (
            <div className="ed-photostrip">
              {photos.map((p) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={p.id} src={p.url} alt={p.caption || title} className={p.shown ? undefined : 'is-hidden'} loading="lazy" />
              ))}
            </div>
          )}

          {sections.map((section) => {
            const filled = section.fields.map((f) => [f, display(f, r[f.name], lookups)] as const).filter(([, v]) => v);
            const missing = section.fields.filter((f) => !display(f, r[f.name], lookups)).map((f) => f.label);
            return (
              <div key={section.title} className="ed-sec">
                <h3>{section.title}</h3>
                {filled.length > 0 && (
                  <dl className="ed-values">
                    {filled.map(([f, v]) => (
                      <div key={f.name} className={f.wide || v.length > 60 ? 'is-wide' : undefined}>
                        <dt>{f.label}</dt>
                        <dd>{v}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                {missing.length > 0 && <p className="ed-missing">Not filled in: {missing.join(', ')}.</p>}
              </div>
            );
          })}
          {Boolean(r.osm_id) && <p className="help">From OpenStreetMap ({String(r.osm_id)}), © OpenStreetMap contributors, ODbL.</p>}
          {Boolean(r.status) && <p className="help">Status: {STATUS[String(r.status)]}.</p>}
        </div>
      )}
    </aside>
  );
}

function PhotoManager({ siteId, photos, title, onChanged }: { siteId: number; photos: PhotoRow[]; title: string; onChanged: () => void }) {
  const [busy, setBusy] = useState<number | null>(null);
  const act = async (photo: PhotoRow, intent: string, el?: HTMLElement) => {
    if (intent === 'delete' && !window.confirm('Delete this photo? This cannot be undone.')) return;
    const box = el?.closest('figure');
    const form = new FormData();
    form.set('photo_id', String(photo.id));
    form.set('intent', intent);
    form.set('caption', (box?.querySelector('[name=caption]') as HTMLInputElement | null)?.value ?? photo.caption);
    form.set('credit', (box?.querySelector('[name=credit]') as HTMLInputElement | null)?.value ?? photo.credit);
    if ((box?.querySelector('[name=shown]') as HTMLInputElement | null)?.checked ?? photo.shown) form.set('shown', 'on');
    if ((box?.querySelector('[name=placeholder]') as HTMLInputElement | null)?.checked ?? photo.placeholder) form.set('placeholder', 'on');
    setBusy(photo.id);
    await updatePhoto(form);
    setBusy(null);
    onChanged();
  };
  return (
    <div className="ed-sec" id="photos">
      <h3>Photos</h3>
      <p className="help">The first shown photo is the cover. Photos from other people need a credit; mark borrowed ones as placeholders so they get replaced.</p>
      {photos.length > 0 && (
        <div className="ed-photos">
          {photos.map((p, index) => (
            <figure key={p.id} className={p.shown ? undefined : 'is-hidden'}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt={p.caption || title} loading="lazy" />
              <input className="input" name="caption" form="none" defaultValue={p.caption} placeholder="Caption" aria-label="Caption" />
              <input className="input" name="credit" form="none" defaultValue={p.credit} placeholder="Credit" aria-label="Credit" />
              <label className="ed-check"><input type="checkbox" name="shown" form="none" defaultChecked={p.shown} /> Shown</label>
              <label className="ed-check"><input type="checkbox" name="placeholder" form="none" defaultChecked={p.placeholder} /> Placeholder</label>
              <div className="ed-photo-actions">
                <button type="button" className="ed-linkbtn" disabled={busy === p.id} onClick={(e) => act(p, 'save', e.currentTarget)}>Save photo</button>
                {index > 0 && <button type="button" className="ed-linkbtn" disabled={busy === p.id} onClick={(e) => act(p, 'cover', e.currentTarget)}>Make cover</button>}
                {index === 0 && p.shown && <span className="help" style={{ margin: 0 }}>Cover</span>}
                <button type="button" className="ed-linkbtn ed-danger" disabled={busy === p.id} onClick={(e) => act(p, 'delete', e.currentTarget)}>Delete</button>
              </div>
            </figure>
          ))}
        </div>
      )}
      <PhotoUpload siteId={siteId} onDone={onChanged} />
    </div>
  );
}
