import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import AccountMenu from '@/components/auth/AccountMenu';
import CommentThread from '@/components/site/CommentThread';
import { Blueprint, Glyph } from '@/components/ui/Blueprint';
import { api, ApiError } from '@/lib/api';
import { glyphFor, toneFor, UI_GLYPHS } from '@/lib/icons';
import { LANG_CODES } from '@/lib/i18n';
import type { SiteDetail } from '@/lib/types';

/* The shareable, indexable page.

   Fully server-rendered. The project's stated problem is "limited online
   visibility", so this page carries real metadata, `hreflang` for all nine
   languages, and `TouristAttraction` JSON-LD -- none of which a
   client-rendered map can provide.

   It also has to look good when almost every field is empty. See the
   `Invitation` component: a gap is never a blank row, it is a prompt. */

export const revalidate = 300;

async function load(slug: string, lang: string): Promise<SiteDetail | null> {
  try {
    return await api.site(slug, lang);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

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
    `${site.category?.name ?? 'Attraction'} in ${site.woreda?.name ?? 'East Shewa'}, Oromia, Ethiopia.`;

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
      images: site.shown[0] ? [{ url: site.shown[0].url }] : undefined,
    },
  };
}

function Invitation({ children, cta }: { children: React.ReactNode; cta: string }) {
  return (
    <div className="invite">
      {children}
      <div>
        <a className="btn btn-primary" style={{ marginTop: 10 }} href="#contribute">
          {cta}
        </a>
      </div>
    </div>
  );
}

export default async function SitePage({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}) {
  const { lang, slug } = await params;
  const site = await load(slug, lang);
  if (!site) notFound();

  const shown = site.shown.length ? site.shown : site.images;
  const visitorPhotos = site.images.filter((i) => i.source === 'visitor');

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
    isAccessibleForFree: /free|0/i.test(site.entrance_fee) || undefined,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <header className="nav">
        <a className="nav-brand" href={`/${lang}`}>
          East Shewa
        </a>
        <a href={`/${lang}`}>← Back to the map</a>
        <AccountMenu lang={lang} />
      </header>

      <main className="page">
        {/* The hero grid holds three cells because that is the layout, not
            because three is a limit -- an admin may show any number, and
            the rest appear in the gallery below. */}
        {shown.length > 0 ? (
          <div className="hero-grid">
            {shown.slice(0, 3).map((image) => (
              <Blueprint
                key={image.id}
                className="hero-plate duotone"
                style={{ backgroundImage: `url("${image.url}")` }}
                role="img"
                aria-label={image.caption ?? site.name}
              />
            ))}
          </div>
        ) : null}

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
            <span className="tag" style={{ background: toneFor(site.category.slug), color: 'var(--color-bg)' }}>
              {site.category.name}
            </span>
          )}
          {site.woreda && <span className="tag tag-neutral">{site.woreda.name}</span>}
          {site.verification_status === 'field_verified' && (
            <span className="tag tag-outline">Field-verified</span>
          )}
          <span className="completeness" style={{ ['--pct' as string]: site.completeness * 3.6 }}>
            <i />
            {site.completeness}% complete
          </span>
        </div>

        {/* -- overview -------------------------------------------------- */}
        <section style={{ marginTop: 'var(--space-6)' }}>
          <div className="section-label">About</div>
          {site.description ? (
            <p style={{ maxWidth: '68ch', fontSize: 16, lineHeight: 1.7 }}>{site.description}</p>
          ) : (
            <Invitation cta="Write the first description">
              No one has described {site.name} yet. If you know it, you know more than this page does.
            </Invitation>
          )}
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

        {!site.geom && (
          <Invitation cta="Help us find it — drop a pin">
            {site.name} is in the register, but nobody has recorded where it is. Until someone
            pins it, it can&apos;t appear on the map.
          </Invitation>
        )}

        {/* -- photos ---------------------------------------------------- */}
        <section style={{ marginTop: 'var(--space-6)' }} id="photos">
          <div className="section-label">
            Photos {site.stats.photos > 0 && `· ${site.stats.photos}`}
            {visitorPhotos.length > 0 && ` · ${visitorPhotos.length} from visitors`}
          </div>
          {site.images.length > 0 ? (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
                gap: 'var(--space-2)',
              }}
            >
              {site.images.map((image) => (
                <figure key={image.id}>
                  <Blueprint
                    className="hero-plate duotone"
                    style={{ backgroundImage: `url("${image.url}")`, height: 140 }}
                    role="img"
                    aria-label={image.caption ?? site.name}
                  />
                  {(image.caption || image.credit) && (
                    <figcaption>
                      {image.caption}
                      {image.source === 'visitor' && image.credit && (
                        <>
                          {image.caption ? ' · ' : ''}
                          <span className="tag tag-accent">{image.credit}</span>
                        </>
                      )}
                    </figcaption>
                  )}
                </figure>
              ))}
            </div>
          ) : (
            <Invitation cta="Add the first photo">
              No photos of {site.name} yet.
            </Invitation>
          )}
        </section>

        {/* -- nearby ---------------------------------------------------- */}
        {site.nearby_facilities.length > 0 && (
          <section style={{ marginTop: 'var(--space-6)' }}>
            <div className="section-label">Nearby facilities</div>
            <div className="strip">
              {site.nearby_facilities.map((facility) => (
                <Blueprint key={facility.slug} className="strip-card">
                  <Glyph d={glyphFor(facility.icon)} size={16} />
                  <div style={{ marginTop: 7, fontSize: 13 }}>{facility.name}</div>
                  <div className="strip-dist">{facility.distance_km} km</div>
                </Blueprint>
              ))}
            </div>
          </section>
        )}

        {site.nearby_sites.length > 0 && (
          <section style={{ marginTop: 'var(--space-6)' }}>
            <div className="section-label">Other places close by</div>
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

        {/* -- comments -------------------------------------------------- */}
        <section style={{ marginTop: 'var(--space-8)' }} id="comments">
          <CommentThread slug={site.slug} />
        </section>

        {/* -- contribute ------------------------------------------------ */}
        <section style={{ marginTop: 'var(--space-8)' }} id="contribute">
          <Blueprint style={{ padding: 'var(--space-4)' }}>
            <div className="section-label">Know this place?</div>
            <p className="text-muted" style={{ maxWidth: '56ch' }}>
              Every field on this page can be filled in by someone who has been there. Photos and
              corrections are reviewed before they appear; comments post straight away.
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <a className="btn btn-primary" href={`/${lang}/contribute/photo?site=${site.slug}`}>
                <Glyph d={UI_GLYPHS.camera} size={15} />
                Add photos
              </a>
              <a className="btn btn-secondary" href={`/${lang}/contribute/edit?site=${site.slug}`}>
                <Glyph d={UI_GLYPHS.edit} size={15} />
                Suggest an edit
              </a>
              <a className="btn btn-secondary" href={`/${lang}/contribute/facility?near=${site.slug}`}>
                Suggest a nearby facility
              </a>
              <a className="btn btn-secondary" href={`/${lang}/sites/${site.slug}/download.geojson`}>
                Download GeoJSON
              </a>
            </div>
          </Blueprint>
        </section>
      </main>
    </>
  );
}
