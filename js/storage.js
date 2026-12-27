const STORAGE_KEY = 'poketeam_save_v1';

export function saveAll(state) {
  const payload = {
    profile: state.profile,
    run: state.run,
    updatedAt: state.updatedAt || Date.now()
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch (err) {
    console.warn('No se pudo guardar en localStorage:', err);
  }
  return payload;
}

export function loadAll() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (err) {
    console.warn('Error leyendo guardado:', err);
    return null;
  }
}

export function exportSaveJson(state) {
  const data = JSON.stringify({
    profile: state.profile,
    run: state.run,
    updatedAt: state.updatedAt || Date.now()
  }, null, 2);
  const blob = new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `poketeam-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function importSaveJson(text) {
  const parsed = JSON.parse(text);
  if (!parsed || !parsed.profile) throw new Error('Archivo de guardado inválido');
  parsed.updatedAt = Date.now();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
  return parsed;
}
