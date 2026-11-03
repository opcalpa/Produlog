// Till Bilder › Produkter, eventuellt filtrerat på produkter utan bild
// (kort `lib-products-view-add`). Delas av hälsoraden och tips-kortet så att
// båda landar på samma ställe, i demot som i appen.
import useUiPrefsStore from '../store/useUiPrefsStore';

export function openProductImages(navigate, { onlyMissing = false } = {}) {
  const { setPrefs } = useUiPrefsStore.getState();
  setPrefs({ imagesView: 'products', imagesOnlyMissing: !!onlyMissing });
  navigate(window.location.pathname.startsWith('/demo') ? '/demo/images' : '/images');
}
