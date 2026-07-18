import { create } from 'zustand';
import { saveStore } from '../lib/cloudStorage';
import { wsKey, BASE_KEYS } from '../lib/workspaceKey';

function loadFromStorage() {
  try {
    const raw = localStorage.getItem(wsKey(BASE_KEYS.profile));
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore parse errors
  }
  return null;
}

function persist(get) {
  const {
    companyName, companyAddress, addressLine2, postalCode, city, country, brandName, brandLogo, customFonts, brandColors,
    websiteUrl, instagram, facebook, twitter, linkedin, youtube, tiktok, pinterest,
    brandStory, brandImage,
    seasonTitle, seasonSubtitle, seasonImage, seasonDescription, seasonBgColor,
  } = get();
  const data = {
    companyName, companyAddress, addressLine2, postalCode, city, country, brandName, brandLogo, customFonts, brandColors,
    websiteUrl, instagram, facebook, twitter, linkedin, youtube, tiktok, pinterest,
    brandStory, brandImage,
    seasonTitle, seasonSubtitle, seasonImage, seasonDescription, seasonBgColor,
  };
  const key = wsKey(BASE_KEYS.profile);
  localStorage.setItem(key, JSON.stringify(data));
  saveStore(key, data);
}

const stored = loadFromStorage();

const useProfileStore = create((set, get) => ({
  companyName: stored?.companyName ?? '',
  companyAddress: stored?.companyAddress ?? '',
  addressLine2: stored?.addressLine2 ?? '',
  postalCode: stored?.postalCode ?? '',
  city: stored?.city ?? '',
  country: stored?.country ?? '',
  brandName: stored?.brandName ?? '',
  brandLogo: stored?.brandLogo ?? '',
  customFonts: stored?.customFonts ?? [],
  brandColors: stored?.brandColors ?? [
    { name: 'Primary', hex: '#1a1a2e' },
    { name: 'Secondary', hex: '#c9a96e' },
    { name: 'Accent', hex: '#e94560' },
  ],
  websiteUrl: stored?.websiteUrl ?? '',
  instagram: stored?.instagram ?? '',
  facebook: stored?.facebook ?? '',
  twitter: stored?.twitter ?? '',
  linkedin: stored?.linkedin ?? '',
  youtube: stored?.youtube ?? '',
  tiktok: stored?.tiktok ?? '',
  pinterest: stored?.pinterest ?? '',
  // Brand introduction
  brandStory: stored?.brandStory ?? '',
  brandImage: stored?.brandImage ?? '',
  // Season / Collection
  seasonTitle: stored?.seasonTitle ?? '',
  seasonSubtitle: stored?.seasonSubtitle ?? '',
  seasonImage: stored?.seasonImage ?? '',
  seasonDescription: stored?.seasonDescription ?? '',
  seasonBgColor: stored?.seasonBgColor ?? '',

  setField(field, value) {
    set({ [field]: value });
    persist(get);
  },

  // Instantiate a demo seed's brand profile into a member's own workspace
  // ("start from an example"). Persists like any real profile edit.
  loadSeedProfile(profileSeed) {
    if (!profileSeed) return;
    set({ ...profileSeed });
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

  setBrandColors(colors) {
    set({ brandColors: colors });
    persist(get);
  },
}));

export default useProfileStore;
