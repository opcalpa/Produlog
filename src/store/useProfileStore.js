import { create } from 'zustand';
import { saveStore } from '../lib/cloudStorage';

const STORAGE_KEY = 'produlog-profile';

function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore parse errors
  }
  return null;
}

function persist(get) {
  const {
    companyName, companyAddress, postalCode, city, country, brandName, brandLogo, customFonts,
    websiteUrl, instagram, facebook, twitter, linkedin, youtube, tiktok, pinterest,
  } = get();
  const data = {
    companyName, companyAddress, postalCode, city, country, brandName, brandLogo, customFonts,
    websiteUrl, instagram, facebook, twitter, linkedin, youtube, tiktok, pinterest,
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  saveStore(STORAGE_KEY, data);
}

const stored = loadFromStorage();

const useProfileStore = create((set, get) => ({
  companyName: stored?.companyName ?? '',
  companyAddress: stored?.companyAddress ?? '',
  postalCode: stored?.postalCode ?? '',
  city: stored?.city ?? '',
  country: stored?.country ?? '',
  brandName: stored?.brandName ?? '',
  brandLogo: stored?.brandLogo ?? '',
  customFonts: stored?.customFonts ?? [],
  websiteUrl: stored?.websiteUrl ?? '',
  instagram: stored?.instagram ?? '',
  facebook: stored?.facebook ?? '',
  twitter: stored?.twitter ?? '',
  linkedin: stored?.linkedin ?? '',
  youtube: stored?.youtube ?? '',
  tiktok: stored?.tiktok ?? '',
  pinterest: stored?.pinterest ?? '',

  setField(field, value) {
    set({ [field]: value });
    persist(get);
  },

  setBrandLogo(dataUrl) {
    set({ brandLogo: dataUrl });
    persist(get);
  },

  clearBrandLogo() {
    set({ brandLogo: '' });
    persist(get);
  },

  addCustomFont(font) {
    const current = get().customFonts || [];
    if (current.some((f) => f.name === font.name)) return;
    set({ customFonts: [...current, font] });
    persist(get);
  },

  removeCustomFont(fontName) {
    const current = get().customFonts || [];
    set({ customFonts: current.filter((f) => f.name !== fontName) });
    persist(get);
  },
}));

export default useProfileStore;
