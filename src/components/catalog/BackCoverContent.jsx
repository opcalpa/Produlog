import { useState } from 'react';
import useProfileStore from '../../store/useProfileStore';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import useCatalogSelectionStore from '../../hooks/useCatalogSelection';
import { pickTextColor } from '../../utils/contrast';
import { pageTextStyle } from '../../lib/pageTextStyle';
import EditablePageText from './EditablePageText';

const EID = { backHeading: 'back-heading', backMessage: 'back-message' };
// Field → universal semantic text-role (shared across all special pages).
const ROLE = { backHeading: 'pageTitle', backMessage: 'pageDescription' };

const SOCIAL_FIELDS = ['instagram', 'facebook', 'twitter', 'linkedin', 'youtube', 'tiktok', 'pinterest'];

/**
 * Auto-rendered Back cover / closing page. A real sign-off page (replaces the
 * old blank placeholder): logo, editable sign-off + message, an accent rule,
 * and a contact block (website / address / social) pulled from the profile.
 * Adaptive over a page background image like the Front cover; contrast-aware;
 * clean in export/present (bareMode).
 */
export default function BackCoverContent({ documentStyles, pageColors = {}, bareMode = false }) {
  const ds = documentStyles || {};
  const brandLogo = useProfileStore((s) => s.brandLogo);
  const brandName = useProfileStore((s) => s.brandName);
  const companyName = useProfileStore((s) => s.companyName);
  const websiteUrl = useProfileStore((s) => s.websiteUrl);
  const companyAddress = useProfileStore((s) => s.companyAddress);
  const city = useProfileStore((s) => s.city);
  const country = useProfileStore((s) => s.country);
  const profile = useProfileStore();
  const setPageColors = useCatalogPageStore((s) => s.setPageColors);
  const overrides = useCatalogPageStore((s) => s.overrides);
  const select = useCatalogSelectionStore((s) => s.select);

  const [editingField, setEditingField] = useState(null);
  const startEdit = (f) => { if (bareMode) return; setEditingField(f); select(EID[f], ROLE[f]); };
  const stopEdit = () => setEditingField(null);
  const commit = (f, v) => setPageColors(pageColors.id, { [f]: v });

  const bodyFont = ds.fontFamily || 'Arial, sans-serif';

  const hasImage = Boolean(pageColors.heroImage);
  const bgColor = pageColors.customBg || ds.catalogBgColor || '#ffffff';
  // Cover logo override (keyed 'back-logo'); see FrontCoverContent.
  const logoEntry = overrides['back-logo'];
  const logoSrc = logoEntry?.imgSrc || brandLogo;
  const logoScale = logoEntry?.overrides?.logoScale ?? 1;
  const showLogo = pageColors.includeLogo !== false && Boolean(logoSrc);
  const onDark = hasImage;

  const headingColor = pageColors.customTextColor || (onDark ? '#ffffff' : (ds.headerColor || pickTextColor(bgColor)));
  const bodyColor = onDark ? 'rgba(255,255,255,0.85)'
    : (pageColors.customTextColor || pickTextColor(bgColor, { lightColor: 'rgba(255,255,255,0.85)', darkColor: '#475569' }));
  const ruleColor = pageColors.ruleColor || (onDark ? 'rgba(255,255,255,0.4)' : (ds.borderColor || '#cbd5e1'));
  const showRule = pageColors.showRule !== false;
  const shadow = onDark ? '0 2px 8px rgba(0,0,0,0.35)' : undefined;

  const heading = pageColors.backHeading ?? 'Thank you';
  const message = pageColors.backMessage ?? '';

  // Contact bits from the profile (only those with values).
  const addressLine = [companyAddress, [city, country].filter(Boolean).join(', ')].filter(Boolean).join(' · ');
  const contactLines = [websiteUrl, addressLine].filter(Boolean);
  const socials = SOCIAL_FIELDS.map((k) => profile[k]).filter(Boolean);

  const hasAnything = Boolean(heading || message || showLogo || hasImage || contactLines.length || socials.length || brandName || companyName);
  if (!hasAnything && !bareMode) {
    return (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 40 }}>
        <p style={{ color: '#94a3b8', fontSize: 14, fontFamily: bodyFont, textAlign: 'center' }}>
          Add a sign-off, contact details or an image in the sidebar to compose the closing page.
        </p>
      </div>
    );
  }

  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      {hasImage && (
        <>
          <img src={pageColors.heroImage} alt="" data-style-target="image" data-style-label="Closing image" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(0deg, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.2) 50%, rgba(0,0,0,0.3) 100%)', pointerEvents: 'none' }} />
        </>
      )}

      <div style={{ position: 'relative', textAlign: 'center', padding: '48px', maxWidth: '80%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        {showLogo && (
          <img
            src={logoSrc}
            alt=""
            data-element-id="back-logo" data-role="pageLogo"
            data-style-target="image" data-style-label="Closing logo"
            style={{ maxHeight: 56 * logoScale, maxWidth: '50%', width: 'auto', objectFit: 'contain', marginBottom: 26, filter: onDark ? 'brightness(0) invert(1)' : undefined }}
          />
        )}

        {(heading || editingField === 'backHeading') && (
          <EditablePageText
            value={heading}
            editing={editingField === 'backHeading'}
            onStartEdit={() => startEdit('backHeading')}
            onCommit={(v) => commit('backHeading', v)}
            onStopEdit={stopEdit}
            placeholder="Thank you"
            bareMode={bareMode}
            eid={EID.backHeading} role={ROLE.backHeading}
            dataStyleTarget="header" dataStyleLabel="Closing heading"
            style={{ ...pageTextStyle('pageTitle', ds, overrides[EID.backHeading]?.overrides, { defaultVariant: 'M', fallbackColor: headingColor }), textShadow: shadow, textAlign: 'center' }}
          />
        )}

        {showRule && <div style={{ width: 50, height: 2, backgroundColor: ruleColor, margin: '18px auto' }} />}

        {(message || editingField === 'backMessage') && (
          <EditablePageText
            value={message}
            editing={editingField === 'backMessage'}
            onStartEdit={() => startEdit('backMessage')}
            onCommit={(v) => commit('backMessage', v)}
            onStopEdit={stopEdit}
            placeholder="A closing note to your customer…"
            multiline
            bareMode={bareMode}
            eid={EID.backMessage} role={ROLE.backMessage}
            dataStyleTarget="body" dataStyleLabel="Closing message"
            style={{ ...pageTextStyle('pageDescription', ds, overrides[EID.backMessage]?.overrides, { defaultVariant: 'M', fallbackColor: bodyColor }), maxWidth: 420, margin: '0 auto 8px', textShadow: shadow, textAlign: 'center' }}
          />
        )}

        {/* Contact block */}
        {(contactLines.length > 0 || socials.length > 0) && (
          <div style={{ marginTop: 18, fontFamily: bodyFont, color: bodyColor, textShadow: shadow }}>
            {contactLines.map((line, i) => (
              <div key={i} style={{ fontSize: 11, letterSpacing: '0.04em', marginBottom: 4 }}>{line}</div>
            ))}
            {socials.length > 0 && (
              <div style={{ fontSize: 10, letterSpacing: '0.12em', textTransform: 'uppercase', marginTop: 8, opacity: 0.9 }}>
                {socials.join('  ·  ')}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
