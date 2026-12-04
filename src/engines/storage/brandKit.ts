export interface BrandKit {
  brandName: string;
  handle: string;
  primaryColor: string;
  accentColor: string;
  logoDataUrl: string | null;
}

const STORAGE_KEY = 'makebun_brand_kit_v1';

export const DEFAULT_BRAND_KIT: BrandKit = {
  brandName: 'Makebun',
  handle: '@makebun',
  primaryColor: '#171717',
  accentColor: '#FDE68A',
  logoDataUrl: null,
};

export function loadBrandKit(): BrandKit {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_BRAND_KIT;
    return { ...DEFAULT_BRAND_KIT, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_BRAND_KIT;
  }
}

export function saveBrandKit(kit: BrandKit): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(kit));
  } catch {
    // ignore storage quota errors
  }
}
