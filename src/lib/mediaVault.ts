export interface MediaVaultItem {
  id: string;
  source: 'lens' | 'screenshot';
  title: string;
  dataUrl: string;
  createdAt: number;
}

const VAULT_STORAGE_KEY = 'pritam_os_media_vault';
const MAX_ITEMS = 24;

export function getMediaVaultItems(): MediaVaultItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(VAULT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistVault(items: MediaVaultItem[]): MediaVaultItem[] {
  if (typeof window === 'undefined') return items;
  let working = items.slice(0, MAX_ITEMS);
  while (working.length >= 0) {
    try {
      localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(working));
      window.dispatchEvent(new Event('media-vault-updated'));
      return working;
    } catch {
      if (working.length <= 1) {
        localStorage.removeItem(VAULT_STORAGE_KEY);
        window.dispatchEvent(new Event('media-vault-updated'));
        return [];
      }
      working = working.slice(0, -1);
    }
  }
  return working;
}

export function saveToMediaVault(
  source: 'lens' | 'screenshot',
  dataUrl: string,
  title?: string
): MediaVaultItem {
  const item: MediaVaultItem = {
    id: `${source}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    source,
    title:
      title ||
      `${source === 'lens' ? 'Lens Photo' : 'Screen Snapshot'} • ${new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })}`,
    dataUrl,
    createdAt: Date.now(),
  };
  const next = [item, ...getMediaVaultItems()];
  persistVault(next);
  return item;
}

export function deleteFromMediaVault(id: string): MediaVaultItem[] {
  const next = getMediaVaultItems().filter((item) => item.id !== id);
  return persistVault(next);
}

export function clearMediaVault(): MediaVaultItem[] {
  return persistVault([]);
}
