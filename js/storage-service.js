/**
 * Operador CR: Centro de Mando
 * Storage Service - Lote 2
 * - Esquema versionado de campaña
 * - Autoguardado debounced
 * - Cola offline y sincronización con Firebase Firestore (con fallback local transparente)
 */
(function () {
  'use strict';

  const STORAGE_KEYS = {
    campaigns: 'operadorcr_campaigns',
    activeCampaign: 'operadorcr_active_campaign',
    offlineQueue: 'operadorcr_offline_queue'
  };

  const SCHEMA_VERSION = 1;

  function safeJsonParse(value, fallback) {
    try { return JSON.parse(value); } catch (_) { return fallback; }
  }

  function loadCampaigns() {
    const raw = safeJsonParse(localStorage.getItem(STORAGE_KEYS.campaigns), []);
    return Array.isArray(raw) ? raw : [];
  }

  function saveCampaigns(campaigns) {
    localStorage.setItem(STORAGE_KEYS.campaigns, JSON.stringify(campaigns));
  }

  function getActiveCampaignId() {
    return localStorage.getItem(STORAGE_KEYS.activeCampaign) || '';
  }

  function setActiveCampaignId(id) {
    if (id) localStorage.setItem(STORAGE_KEYS.activeCampaign, id);
  }

  function getActiveCampaign() {
    const id = getActiveCampaignId();
    const campaigns = loadCampaigns();
    return campaigns.find((c) => c.id === id) || campaigns[0] || null;
  }

  function saveActiveCampaign(campaign) {
    if (!campaign || !campaign.id) return;
    campaign.schemaVersion = SCHEMA_VERSION;
    campaign.updatedAt = new Date().toISOString();

    const campaigns = loadCampaigns();
    const idx = campaigns.findIndex((c) => c.id === campaign.id);
    if (idx >= 0) {
      campaigns[idx] = campaign;
    } else {
      campaigns.unshift(campaign);
    }
    saveCampaigns(campaigns);
    setActiveCampaignId(campaign.id);

    // Sincronización asíncrona con Firebase si está disponible y hay usuario
    syncToCloud(campaign);
  }

  function getOfflineQueue() {
    return safeJsonParse(localStorage.getItem(STORAGE_KEYS.offlineQueue), []);
  }

  function saveOfflineQueue(queue) {
    localStorage.setItem(STORAGE_KEYS.offlineQueue, JSON.stringify(queue));
  }

  async function syncToCloud(campaign) {
    const fb = window.OperadorCR && window.OperadorCR.firebase;
    const st = fb && typeof fb.getStatus === 'function' ? fb.getStatus() : null;

    if (!st || !st.configured || !st.user || !st.user.uid) {
      // Modo local: guardar en cola offline por si luego inicia sesión con nube
      queueOfflineOperation(campaign);
      updateSaveIndicator('local', 'Guardado local');
      return;
    }

    try {
      updateSaveIndicator('saving', 'Sincronizando...');
      await fb.saveCampaignDoc(campaign, st.user.uid);
      updateSaveIndicator('saved', 'Guardado en nube');
      processOfflineQueue();
    } catch (_) {
      queueOfflineOperation(campaign);
      updateSaveIndicator('local', 'Guardado local (sin red)');
    }
  }

  function queueOfflineOperation(campaign) {
    const queue = getOfflineQueue();
    const existingIdx = queue.findIndex((item) => item.id === campaign.id);
    const item = { id: campaign.id, campaign, timestamp: Date.now() };
    if (existingIdx >= 0) queue[existingIdx] = item;
    else queue.push(item);
    saveOfflineQueue(queue);
  }

  async function processOfflineQueue() {
    const fb = window.OperadorCR && window.OperadorCR.firebase;
    const st = fb && typeof fb.getStatus === 'function' ? fb.getStatus() : null;
    if (!st || !st.configured || !st.user || !st.user.uid) return;

    const queue = getOfflineQueue();
    if (!queue.length) return;

    const remaining = [];
    for (const item of queue) {
      try {
        await fb.saveCampaignDoc(item.campaign, st.user.uid);
      } catch (_) {
        remaining.push(item);
      }
    }
    saveOfflineQueue(remaining);
  }

  let saveTimer = null;
  function debouncedSave(campaign, reason = 'auto', delay = 1200) {
    if (!campaign) campaign = getActiveCampaign();
    if (!campaign) return;

    updateSaveIndicator('saving', 'Guardando...');
    if (saveTimer) clearTimeout(saveTimer);

    saveTimer = setTimeout(() => {
      saveActiveCampaign(campaign);
      window.dispatchEvent(new CustomEvent('operadorcr:saved', { detail: { id: campaign.id, reason } }));
    }, delay);
  }

  function updateSaveIndicator(state, text) {
    const indicator = document.getElementById('save-indicator');
    const label = document.getElementById('save-text');
    if (indicator) indicator.setAttribute('data-state', state);
    if (label) label.textContent = text;
  }

  // Escuchar solicitudes de guardado desde la UI o motores
  window.addEventListener('operadorcr:request-save', (e) => {
    const reason = e && e.detail && e.detail.reason ? e.detail.reason : 'manual';
    const campaign = getActiveCampaign();
    if (campaign) {
      debouncedSave(campaign, reason, 50);
    }
  });

  // Procesar cola offline al reconectar
  window.addEventListener('online', () => {
    processOfflineQueue();
  });

  const storageService = {
    loadCampaigns,
    saveCampaigns,
    getActiveCampaignId,
    setActiveCampaignId,
    getActiveCampaign,
    saveActiveCampaign,
    debouncedSave,
    processOfflineQueue
  };

  window.OperadorCR = window.OperadorCR || {};
  window.OperadorCR.storage = storageService;

  export { storageService };
  export default storageService;
})();
