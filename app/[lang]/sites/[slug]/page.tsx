import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import Gallery from '@/components/site/Gallery';
import { Blueprint, Glyph } from '@/components/ui/Blueprint';
import { getPublishedSlugs, getSite } from '@/lib/data';
import { glyphFor, toneFor, UI_GLYPHS } from '@/lib/icons';
import { LANG_CODES } from '@/lib/i18n';
import { googleDirections } from '@/lib/services';
import { stringsFor } from '@/lib/strings';

/* The shareable, indexable page: server-rendered with real metadata,
   `hreflang` for the three languages and `TouristAttraction` JSON-LD, none of
   which the client-rendered map can provide. Built ahead of time and
   refreshed when the admin saves. */

export async function generateStaticParams() {
  const slugs = await getPublishedSlugs();
  return LANG_CODES.flatMap((lang) => slugs.map((slug) => ({ lang, slug })));
}

const load = (slug: string, lang: string) => getSite(slug, lang);

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}): Promise<Metadata> {
  const { lang, slug } = await params;
  const site = await load(slug, lang);
  if (!site) return { title: 'Not found' };

  const description =
    site.description?.slice(0, 155) ??
    `${site.category?.name ?? 'Attraction'} in ${site.woreda?.name ?? 'Oromia'}, Oromia, Ethiopia.`;

  return {
    title: site.name,
    description,
    alternates: {
      canonical: `/${lang}/sites/${slug}`,
      languages: Object.fromEntries(
        LANG_CODES.map((code) => [code, `/${code}/sites/${slug}`]),
      ),
    },
    openGraph: {
      title: site.name,
      description,
      type: 'article',
      images: site.photos[0] ? [{ url: site.photos[0].url }] : undefined,
    },
  };
}

export default async function SitePage({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}) {
  const { lang, slug } = await params;
  const site = await load(slug, lang);
  if (!site) notFound();

  const t = stringsFor(lang);
  const shown = site.photos;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'TouristAttraction',
    name: site.name,
    description: site.description ?? undefined,
    image: shown.map((i) => i.url),
    ...(site.geom
      ? {
          geo: {
            '@type': 'GeoCoordinates',
            latitude: site.geom[0],
            longitude: site.geom[1],
          },
        }
      : {}),
    address: {
      '@type': 'PostalAddress',
      addressRegion: 'Oromia',
      addressCountry: 'ET',
      addressLocality: site.woreda?.name ?? undefined,
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <header className="nav">
        <a className="nav-brand" href={`/${lang}`}>
          {t['brand.title'] ?? 'Oromia Tourism Geoportal'}
          <small>{t['brand.university'] ?? 'Adama Science and Technology University'}</small>
        </a>
        <a href={`/${lang}`}>← {t['site.back_to_map'] ?? 'Back to the map'}</a>
      </header>

      <main className="page">
        <Gallery photos={shown} name={site.name} label={t['site.photos'] ?? 'Photos'} />

        <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginTop: 'var(--space-6)', flexWrap: 'wrap' }}>
          <h1 style={{ margin: 0 }}>{site.name}</h1>
          {Object.entries(site.names)
            .filter(([, value]) => value && value !== site.name)
            .map(([code, value]) => (
              <span key={code} className="text-muted" style={{ fontSize: 18 }}>
                {value}
              </span>
            ))}
        </div>

        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 8 }}>
          {site.category && (
            <span className="tag" style={{ background: toneFor(site.category.slug), color: '#0b131b' }}>
              {site.category.name}
            </span>
          )}
          {site.woreda && <span className="tag tag-neutral">{site.woreda.name}</span>}
          {site.field_verified && <span className="tag tag-outline">{t['site.field_verified'] ?? 'Field-verified'}</span>}
        </div>

        {/* -- overview -------------------------------------------------- */}
        <section style={{ marginTop: 'var(--space-6)' }}>
          <div className="section-label">{t['site.about'] ?? 'About'}</div>
          <p style={{ maxWidth: '68ch', fontSize: 16, lineHeight: 1.7 }}>
            {site.description ?? t['site.no_description'] ?? 'No description available yet.'}
          </p>
          {site.history && (
            <>
              <div className="section-label" style={{ marginTop: 'var(--space-6)' }}>
                History
              </div>
              <p style={{ maxWidth: '68ch', lineHeight: 1.7 }}>{site.history}</p>
            </>
          )}
        </section>

        {/* -- facts: fixed columns and open-ended attributes, together -- */}
        {site.facts.length > 0 && (
          <section style={{ marginTop: 'var(--space-6)' }}>
            <div className="section-label">Key facts</div>
            <div className="facts">
              {site.facts.map((fact) => (
                <div
                  key={`${fact.key}-${fact.value}`}
                  className={`fact${fact.value.length > 34 ? ' is-wide' : ''}`}
                >
                  <div className="fact-key">
                    <Glyph d={glyphFor(fact.icon)} size={12} />
                    <span>{fact.key}</span>
                  </div>
                  <div className="fact-value">{fact.value}</div>
                </div>
              ))}
            </div>
          </section>
        )}

        {(site.geom || site.contact_phone) && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 'var(--space-4)' }}>
            {site.geom && (
              <a className="btn btn-primary" href={`/${lang}?site=${site.slug}&route=1`}>
                <Glyph d={UI_GLYPHS.route} size={15} />
                {t['site.show_on_map'] ?? 'Route on the map'}
              </a>
            )}
            {site.geom && (
              <a className="btn btn-secondary" target="_blank" rel="noreferrer" href={googleDirections(site.geom)}>
                <Glyph d={UI_GLYPHS.navigate} size={15} />
                {t['route.google'] ?? 'Google Maps'}
              </a>
            )}
            {site.contact_phone && (
              <a className="btn btn-secondary" href={`tel:${site.contact_phone.replace(/\s+/g, '')}`}>
                {t['site.contact'] ?? 'Contact'}: {site.contact_name ? `${site.contact_name}, ` : ''}
                {site.contact_phone}
              </a>
            )}
          </div>
        )}

        {/* -- nearby ---------------------------------------------------- */}
        {site.nearby_facilities.length > 0 && (
          <section style={{ marginTop: 'var(--space-6)' }}>
            <div className="section-label">{t['site.nearby_facilities'] ?? 'Nearby facilities'}</div>
            <div className="strip">
              {site.nearby_facilities.map((facility) => (
                <Blueprint key={facility.id} className="strip-card">
                  <Glyph d={glyphFor(facility.icon)} size={16} />
                  <div style={{ marginTop: 7, fontSize: 13 }}>{facility.name}</div>
                  <div className="text-muted" style={{ fontSize: 11 }}>{facility.type}</div>
                  <div className="strip-dist">{facility.distance_km} km</div>
                </Blueprint>
              ))}
            </div>
          </section>
        )}

        {site.nearby_sites.length > 0 && (
          <section style={{ marginTop: 'var(--space-6)' }}>
            <div className="section-label">{t['site.nearby_sites'] ?? 'Other places close by'}</div>
            <div className="strip">
              {site.nearby_sites.map((other) => (
                <a
                  key={other.slug}
                  href={`/${lang}/sites/${other.slug}`}
                  className="strip-card"
                  style={{ textDecoration: 'none', color: 'inherit', width: 180 }}
                >
                  <span
                    className={`result-thumb${other.thumbnail ? '' : ' is-empty'}`}
                    style={{
                      width: '100%',
                      height: 96,
                      ...(other.thumbnail ? { backgroundImage: `url("${other.thumbnail}")` } : {}),
                    }}
                  />
                  <div style={{ marginTop: 7, fontFamily: 'var(--font-heading)', fontSize: 17 }}>
                    {other.name}
                  </div>
                  <div className="text-muted" style={{ fontSize: 12 }}>
                    {other.category}
                  </div>
                </a>
              ))}
            </div>
          </section>
        )}

      </main>
    </>
  );
}
