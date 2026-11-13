import { useNavigate } from 'react-router-dom';
import useProfileDrawer from '../../store/useProfileDrawer';
import useCurrentUser from '../../lib/useCurrentUser';
import { useDemoMode } from '../demo/DemoContext';
import { useT } from '../../i18n/useI18n';

// Kort profile-drawer-everywhere-and-polished, punkt 7: ONE way into the profile on
// every page (tables, images, custom studio, catalog). The round initial opens the
// drawer; sign-out lives in the drawer's head. Before this the catalog had an
// initial with a menu and every other page an anonymous person icon plus a loose
// sign-out icon, and neither said who was signed in.
export default function ProfileButton({ size = 26 }) {
  const t = useT();
  const navigate = useNavigate();
  const isDemo = useDemoMode();
  const user = useCurrentUser();
  const open = useProfileDrawer((s) => s.open);

  if (isDemo) {
    return (
      <button
        type="button"
        data-profile-button="demo"
        onClick={() => navigate('/')}
        className="pl-btn pl-btn-line pl-btn-sm"
      >
        {t('navSignIn') || 'Log in'}
      </button>
    );
  }

  const label = user?.name || user?.email || t('navProfile') || 'Profile';
  return (
    <button
      type="button"
      data-profile-button
      onClick={() => useProfileDrawer.getState().openProfile()}
      className="pl-tt"
      data-tt={label}
      aria-label={label}
      aria-haspopup="dialog"
      aria-expanded={open}
      style={{
        background: 'transparent', border: 0, padding: 0, cursor: 'pointer', display: 'flex',
        borderRadius: '50%', outline: open ? '2px solid var(--accent)' : 'none', outlineOffset: 2,
      }}
    >
      <span className="pl-avatar" style={{ width: size, height: size, fontSize: Math.round(size * 0.46) }}>
        {user?.initial || '·'}
      </span>
    </button>
  );
}
