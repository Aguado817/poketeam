import { state, persist, syncOnLogin, hydrateFromPayload } from '../state.js';
import { exportSaveJson, importSaveJson, saveAll } from '../storage.js';
import {
  getCloudUser,
  loginCloud,
  registerCloud,
  logoutCloud,
  pushSaveToCloud,
  pullSaveFromCloud
} from '../cloud.js';

export function renderSettingsView(onRefreshApp) {
  const body = document.getElementById('settings-body');
  const s = state.profile.settings;
  const user = getCloudUser();

  body.innerHTML = `
    <div class="setting-row">
      <div>
        <strong>Probabilidad Shiny</strong>
        <div class="muted">En huevos es siempre el doble</div>
      </div>
      <select id="set-shiny">
        <option value="20" ${s.shinyDenominator === 20 ? 'selected' : ''}>1 / 20 (5%)</option>
        <option value="16" ${s.shinyDenominator === 16 ? 'selected' : ''}>1 / 16 (6,25%)</option>
        <option value="10" ${s.shinyDenominator === 10 ? 'selected' : ''}>1 / 10 (10%)</option>
        <option value="5" ${s.shinyDenominator === 5 ? 'selected' : ''}>1 / 5 (20%)</option>
        <option value="2" ${s.shinyDenominator === 2 ? 'selected' : ''}>1 / 2 (50%)</option>
      </select>
    </div>

    <div class="setting-row">
      <div>
        <strong>Modo Casual (Reintentar)</strong>
        <div class="muted">Permite reintentar un combate perdido</div>
      </div>
      <input type="checkbox" id="set-casual" ${s.casualMode ? 'checked' : ''} />
    </div>

    <div class="setting-row">
      <div>
        <strong>Texto rápido en combate</strong>
        <div class="muted">Reduce las pausas entre turnos</div>
      </div>
      <input type="checkbox" id="set-fast" ${s.fastText ? 'checked' : ''} />
    </div>

    <h3 class="section-label">☁️ Cuenta y Sincronización en la Nube</h3>
    <div class="setting-row" style="flex-direction:column;align-items:stretch;gap:10px">
      ${user ? `
        <div>Conectado como <strong>${user.email}</strong></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button id="btn-cloud-push" class="btn btn--primary">Subir ahora</button>
          <button id="btn-cloud-pull" class="btn btn--secondary">Descargar nube</button>
          <button id="btn-cloud-logout" class="btn btn--danger">Cerrar sesión</button>
        </div>
      ` : `
        <div class="muted">Inicia sesión o regístrate para sincronizar tu partida entre móvil y PC.</div>
        <input id="cloud-email" type="email" placeholder="Correo electrónico" style="padding:8px;border-radius:8px;background:var(--bg);border:1px solid var(--border)" />
        <input id="cloud-pass" type="password" placeholder="Contraseña (mín. 6 caracteres)" style="padding:8px;border-radius:8px;background:var(--bg);border:1px solid var(--border)" />
        <div style="display:flex;gap:8px">
          <button id="btn-cloud-login" class="btn btn--primary" style="flex:1">Entrar</button>
          <button id="btn-cloud-reg" class="btn btn--accent" style="flex:1">Crear cuenta</button>
        </div>
      `}
      <div id="cloud-msg" class="muted"></div>
    </div>

    <h3 class="section-label">💾 Copia de seguridad local</h3>
    <div class="setting-row">
      <button id="btn-export-json" class="btn btn--secondary">Exportar JSON</button>
      <label class="btn btn--ghost" style="cursor:pointer">
        Importar JSON
        <input id="input-import-json" type="file" accept=".json" class="hidden" />
      </label>
    </div>
  `;

  document.getElementById('set-shiny').onchange = (e) => {
    state.profile.settings.shinyDenominator = Number(e.target.value);
    persist();
  };
  document.getElementById('set-casual').onchange = (e) => {
    state.profile.settings.casualMode = e.target.checked;
    persist();
  };
  document.getElementById('set-fast').onchange = (e) => {
    state.profile.settings.fastText = e.target.checked;
    persist();
  };

  const msgEl = document.getElementById('cloud-msg');

  if (user) {
    document.getElementById('btn-cloud-push').onclick = async () => {
      msgEl.textContent = 'Subiendo...';
      try {
        await pushSaveToCloud(saveAll(state));
        msgEl.textContent = '✅ Partida subida a la nube.';
      } catch (err) { msgEl.textContent = `❌ ${err.message}`; }
    };
    document.getElementById('btn-cloud-pull').onclick = async () => {
      msgEl.textContent = 'Descargando...';
      try {
        const data = await pullSaveFromCloud();
        if (!data) { msgEl.textContent = 'No hay partida guardada en la nube.'; return; }
        hydrateFromPayload(data);
        saveAll(state);
        msgEl.textContent = '✅ Partida recuperada de la nube.';
        onRefreshApp();
      } catch (err) { msgEl.textContent = `❌ ${err.message}`; }
    };
    document.getElementById('btn-cloud-logout').onclick = async () => {
      await logoutCloud();
      renderSettingsView(onRefreshApp);
    };
  } else {
    document.getElementById('btn-cloud-login').onclick = async () => {
      const email = document.getElementById('cloud-email').value;
      const pass = document.getElementById('cloud-pass').value;
      msgEl.textContent = 'Conectando...';
      try {
        await loginCloud(email, pass);
        const res = await syncOnLogin();
        msgEl.textContent = `✅ Conectado (${res.action}).`;
        onRefreshApp();
        renderSettingsView(onRefreshApp);
      } catch (err) { msgEl.textContent = `❌ ${err.message}`; }
    };
    document.getElementById('btn-cloud-reg').onclick = async () => {
      const email = document.getElementById('cloud-email').value;
      const pass = document.getElementById('cloud-pass').value;
      msgEl.textContent = 'Creando cuenta...';
      try {
        await registerCloud(email, pass);
        await syncOnLogin();
        msgEl.textContent = '✅ Cuenta creada y sincronizada.';
        onRefreshApp();
        renderSettingsView(onRefreshApp);
      } catch (err) { msgEl.textContent = `❌ ${err.message}`; }
    };
  }

  document.getElementById('btn-export-json').onclick = () => exportSaveJson(state);
  document.getElementById('input-import-json').onchange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = importSaveJson(text);
      hydrateFromPayload(parsed);
      persist();
      onRefreshApp();
      alert('Partida importada correctamente.');
    } catch (err) {
      alert('Error al importar: ' + err.message);
    }
  };
}
