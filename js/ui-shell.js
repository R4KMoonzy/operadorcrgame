/**
 * Operador CR - UI Shell
 * Comportamientos de interfaz compartidos (sin dependencia de motores).
 * - Flujo de acceso por pasos (login/registro -> campaña)
 * - Vista previa de cantones
 * - Modal de confirmación para salir durante partida activa
 * - Animaciones de entrada y utilidades de UI
 */
(function () {
  'use strict';

  var STORAGE_KEYS = {
    uiSession: 'operadorcr_ui_session',
    activeCampaign: 'operadorcr_active_campaign',
    campaigns: 'operadorcr_campaigns'
  };

  var CANTONES = {
    canas: { name: 'Cañas, Guanacaste', demand: 'Demanda media', desc: 'Corredor intercantonal con mezcla de emergencias viales, médicas y apoyo rural.', radius: '18 km', stations: '3' },
    tilaran: { name: 'Tilarán, Guanacaste', demand: 'Demanda media-baja', desc: 'Zona de lago y cordillera con traslados largos y clima cambiante.', radius: '22 km', stations: '2' },
    liberia: { name: 'Liberia, Guanacaste', demand: 'Demanda alta', desc: 'Centro regional con alto flujo urbano, turístico y de ruta interprovincial.', radius: '16 km', stations: '4' },
    sanjose: { name: 'San José, San José', demand: 'Demanda muy alta', desc: 'Densidad urbana alta, incidentes simultáneos y tiempos de respuesta críticos.', radius: '10 km', stations: '5' },
    heredia: { name: 'Heredia, Heredia', demand: 'Demanda alta', desc: 'Área metropolitana con mezcla residencial, comercial e industrial.', radius: '11 km', stations: '4' },
    alajuela: { name: 'Alajuela, Alajuela', demand: 'Demanda alta', desc: 'Nudo logístico y aeroportuario con emergencias viales y médicas frecuentes.', radius: '14 km', stations: '4' },
    cartago: { name: 'Cartago, Cartago', demand: 'Demanda media-alta', desc: 'Zona urbana y accesos montañosos con incidentes de tránsito y clima.', radius: '13 km', stations: '3' },
    perezzeledon: { name: 'Pérez Zeledón, San José', demand: 'Demanda media', desc: 'Región amplia con cobertura rural, rescates y traslados de mayor distancia.', radius: '28 km', stations: '3' }
  };

  function qs(sel, root) { return (root || document).querySelector(sel); }
  function qsa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function safeJsonParse(value, fallback) {
    try { return JSON.parse(value); } catch (e) { return fallback; }
  }

  function loadUiSession() { return safeJsonParse(localStorage.getItem(STORAGE_KEYS.uiSession), null); }
  function saveUiSession(session) { localStorage.setItem(STORAGE_KEYS.uiSession, JSON.stringify(session)); }
  function clearUiSession() { localStorage.removeItem(STORAGE_KEYS.uiSession); }
  function getActiveCampaignId() { return localStorage.getItem(STORAGE_KEYS.activeCampaign) || ''; }
  function setActiveCampaignId(id) { if (id) localStorage.setItem(STORAGE_KEYS.activeCampaign, id); }
  function loadCampaigns() {
    var raw = safeJsonParse(localStorage.getItem(STORAGE_KEYS.campaigns), []);
    return Array.isArray(raw) ? raw : [];
  }
  function saveCampaigns(campaigns) { localStorage.setItem(STORAGE_KEYS.campaigns, JSON.stringify(campaigns)); }

  function uid(prefix) {
    return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function formatCRC(value) {
    var n = Number(value) || 0;
    return 'CRC ' + n.toLocaleString('es-CR');
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function setFeedback(el, msg, type) {
    if (!el) return;
    el.textContent = msg || '';
    el.className = 'form-feedback' + (type ? ' is-' + type : '');
  }

  /* ---------- Modal ---------- */
  function ensureModal() {
    var overlay = qs('#modal-overlay');
    if (overlay) return overlay;
    overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.id = 'modal-overlay';
    overlay.setAttribute('aria-hidden', 'true');
    overlay.innerHTML = ''
      + '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">'
      + '  <div class="modal-header">'
      + '    <h3 class="modal-title" id="modal-title">Confirmación</h3>'
      + '    <button class="icon-btn" id="modal-close" aria-label="Cerrar" type="button">'
      + '      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M18 6 6 18M6 6l12 12"/></svg>'
      + '    </button>'
      + '  </div>'
      + '  <div class="modal-body" id="modal-body"></div>'
      + '  <div class="modal-footer" id="modal-footer"></div>'
      + '</div>';
    document.body.appendChild(overlay);
    return overlay;
  }

  function closeModal() {
    var overlay = qs('#modal-overlay');
    if (!overlay) return;
    overlay.classList.remove('is-open');
    overlay.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
  }

  function openModal(options) {
    var overlay = ensureModal();
    var title = qs('#modal-title', overlay);
    var body = qs('#modal-body', overlay);
    var footer = qs('#modal-footer', overlay);
    var closeBtn = qs('#modal-close', overlay);

    title.textContent = options.title || 'Confirmación';
    body.innerHTML = options.bodyHtml || '';
    footer.innerHTML = '';

    (options.actions || []).forEach(function (action) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn ' + (action.className || 'btn-secondary');
      btn.textContent = action.label;
      btn.addEventListener('click', function () {
        if (typeof action.onClick === 'function') action.onClick();
      });
      footer.appendChild(btn);
    });

    closeBtn.onclick = function () {
      if (typeof options.onClose === 'function') options.onClose();
      closeModal();
    };

    overlay.onclick = function (e) {
      if (e.target === overlay) {
        if (typeof options.onClose === 'function') options.onClose();
        closeModal();
      }
    };

    overlay.classList.add('is-open');
    overlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
  }

  /* ---------- Shared header/session bits ---------- */
  function hydrateSessionChrome() {
    var session = loadUiSession();
    var name = session && session.name ? session.name : 'Operador';
    var nameEls = qsa('[data-session-name]');
    nameEls.forEach(function (el) { el.textContent = name; });

    var emailEls = qsa('[data-session-email]');
    emailEls.forEach(function (el) { el.textContent = (session && session.email) ? session.email : 'Sesión local'; });

    var avatar = qs('#session-avatar');
    if (avatar) avatar.textContent = initials(name);

    var mode = qs('#profile-mode');
    if (mode) mode.textContent = 'Modo local';

    var logoutBtn = qs('#btn-logout');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', function () {
        openModal({
          title: 'Cerrar sesión',
          bodyHtml: '<p>Se cerrará la sesión en este dispositivo. Las campañas guardadas permanecerán disponibles en este navegador.</p>',
          actions: [
            { label: 'Cancelar', className: 'btn-secondary', onClick: closeModal },
            { label: 'Cerrar sesión', className: 'btn-danger', onClick: async function () {
                var fb = window.OperadorCR && window.OperadorCR.firebase;
                var st = fb && fb.getStatus ? fb.getStatus() : null;
                if (st && st.mode === 'firebase' && fb.logout) {
                  try { await fb.logout(); } catch (e) {}
                }
                clearUiSession();
                window.location.href = 'index.html';
              }
            }
          ]
        });
      });
    }
  }

  function initials(name) {
    var parts = String(name || 'O').trim().split(/\s+/).slice(0, 2);
    return parts.map(function (p) { return p.charAt(0).toUpperCase(); }).join('') || 'O';
  }

  function setActiveNav() {
    var path = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
    qsa('.nav-link[data-nav]').forEach(function (link) {
      var target = (link.getAttribute('data-nav') || '').toLowerCase();
      var active = target === path;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  }

  function setupReveal() {
    qsa('.reveal').forEach(function (el, i) {
      el.style.setProperty('--reveal-delay', Math.min(i * 60, 420) + 'ms');
    });
    requestAnimationFrame(function () {
      document.body.classList.add('is-ready');
    });
  }
  /* ---------- Navigation guard (no perder progreso) ---------- */
  function shouldGuardNavigation() {
    var page = document.body.getAttribute('data-page');
    return page === 'game' || page === 'expansion';
  }

  function hasActiveCampaignContext() {
    var session = loadUiSession();
    var campaignId = getActiveCampaignId();
    return !!(session && campaignId);
  }

  function confirmLeave(message, onConfirm) {
    openModal({
      title: 'Salir de la operación',
      bodyHtml: '<p>' + escapeHtml(message) + '</p>'
        + '<p class="modal-subtle">Si estás en medio de un turno, puedes guardar antes de salir para continuar luego sin perder el avance.</p>',
      actions: [
        { label: 'Seguir en partida', className: 'btn-secondary', onClick: closeModal },
        { label: 'Salir sin guardar', className: 'btn-ghost-danger', onClick: function () { closeModal(); onConfirm(); } },
        { label: 'Guardar y salir', className: 'btn-primary', onClick: function () {
            try {
              window.dispatchEvent(new CustomEvent('operadorcr:request-save', { detail: { reason: 'manual-before-exit' } }));
            } catch (e) {}
            closeModal();
            setTimeout(function () { onConfirm(); }, 220);
          }
        }
      ],
      onClose: function () {}
    });
  }

  function setupNavigationGuard() {
    if (!shouldGuardNavigation() || !hasActiveCampaignContext()) return;

    var bypass = false;
    qsa('a[href]').forEach(function (a) {
      var href = a.getAttribute('href') || '';
      if (!href || href.charAt(0) === '#' || href.startsWith('javascript:')) return;
      if (a.hasAttribute('data-no-guard')) return;
      // Only internal navigation
      var isExternal = /^(https?:)?\/\//i.test(href);
      if (isExternal) return;

      a.addEventListener('click', function (e) {
        if (bypass) return;
        // Allow same-page anchors / same page
        var url = new URL(a.getAttribute('href'), window.location.href);
        var samePath = url.pathname === window.location.pathname;
        if (samePath) return;

        e.preventDefault();
        var target = a.href;
        var label = (a.textContent || '').trim().replace(/\s+/g, ' ');
        var msg = 'Vas a salir de esta pantalla. Si estás en medio de una partida, tu progreso actual debe guardarse antes de continuar.';
        if (label) msg = 'Vas a ir a "' + label + '". ' + msg;
        confirmLeave(msg, function () {
          bypass = true;
          window.location.href = target;
        });
      });
    });

    // Browser/tab close warning (native). Can't show custom modal here.
    window.addEventListener('beforeunload', function (e) {
      if (!hasActiveCampaignContext()) return;
      e.preventDefault();
      e.returnValue = '';
    });
  }

  /* ---------- Index page flow ---------- */
  function initIndexPage() {
    var session = loadUiSession();

    var authPanel = qs('#auth-panel');
    var campaignPanel = qs('#campaign-panel');
    var stepAuth = qs('#step-auth');
    var stepCampaign = qs('#step-campaign');

    var loginForm = qs('#login-form');
    var registerForm = qs('#register-form');
    var loginFeedback = qs('#login-feedback');
    var registerFeedback = qs('#register-feedback');
    var campaignFeedback = qs('#campaign-feedback');
    var googleBtn = qs('#google-auth-btn');

    var sessionNameEl = qs('#session-operator-name');
    var logoutInlineBtn = qs('#logout-inline-btn');

    function showStep(step) {
      var onCampaign = step === 'campaign';
      if (authPanel) authPanel.hidden = onCampaign;
      if (campaignPanel) campaignPanel.hidden = !onCampaign;
      if (stepAuth) {
        stepAuth.classList.toggle('is-active', !onCampaign);
        stepAuth.classList.toggle('is-done', onCampaign);
      }
      if (stepCampaign) stepCampaign.classList.toggle('is-active', onCampaign);
    }

    function applySessionToUi(nextSession) {
      if (sessionNameEl) sessionNameEl.textContent = nextSession && nextSession.name ? nextSession.name : 'Sin identificar';
      var operatorLabel = qs('#operator-short');
      if (operatorLabel) operatorLabel.textContent = nextSession && nextSession.name ? nextSession.name : 'Operador';
    }

    function completeAuth(name, email, provider) {
      var next = {
        name: name || 'Operador',
        email: email || '',
        provider: provider || 'local',
        signedInAt: new Date().toISOString()
      };
      saveUiSession(next);
      session = next;
      applySessionToUi(next);
      setFeedback(loginFeedback, 'Acceso validado. Selecciona o crea tu campaña.', 'success');
      setFeedback(registerFeedback, '', null);
      showStep('campaign');
      refreshCampaignSelect();
      populateCantonPreview();
    }

    // Tabs
    qsa('[data-auth-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var target = btn.getAttribute('data-auth-tab');
        qsa('[data-auth-tab]').forEach(function (b) {
          var active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-selected', active ? 'true' : 'false');
          b.tabIndex = active ? 0 : -1;
        });
        qsa('[data-auth-panel]').forEach(function (panel) {
          var active = panel.getAttribute('data-auth-panel') === target;
          panel.hidden = !active;
          panel.classList.toggle('is-active', active);
        });
      });
    });

    if (loginForm) {
      loginForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        var email = (qs('#login-email').value || '').trim();
        var pass = (qs('#login-password').value || '').trim();
        if (!email || !pass) {
          setFeedback(loginFeedback, 'Ingresa correo y clave para continuar.', 'error');
          return;
        }
        var fb = window.OperadorCR && window.OperadorCR.firebase;
        var st = fb && fb.getStatus ? fb.getStatus() : null;
        if (st && st.mode === 'firebase' && fb.signInWithEmail) {
          try {
            setFeedback(loginFeedback, 'Validando acceso con Firebase...', 'warn');
            var user = await fb.signInWithEmail(email, pass);
            completeAuth((user && user.name) || email.split('@')[0], (user && user.email) || email, 'firebase');
            return;
          } catch (err) {
            var msg = (err && err.message) ? err.message : 'No se pudo iniciar sesión.';
            setFeedback(loginFeedback, 'No se pudo iniciar sesión en Firebase. ' + msg, 'error');
            return;
          }
        }

        var nameGuess = email.split('@')[0].replace(/[._-]+/g, ' ').trim() || 'Operador';
        nameGuess = nameGuess.split(' ').filter(Boolean).slice(0, 2).map(function (p) {
          return p.charAt(0).toUpperCase() + p.slice(1);
        }).join(' ');
        setFeedback(loginFeedback, 'Validando acceso local...', 'warn');
        setTimeout(function () { completeAuth(nameGuess, email, 'password'); }, 250);
      });
    }

    if (registerForm) {
      registerForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        var name = (qs('#register-name').value || '').trim();
        var email = (qs('#register-email').value || '').trim();
        var pass = (qs('#register-password').value || '').trim();
        var confirm = (qs('#register-password-confirm').value || '').trim();
        if (!name || !email || !pass || !confirm) {
          setFeedback(registerFeedback, 'Completa todos los campos para crear la cuenta.', 'error');
          return;
        }
        if (pass.length < 6) {
          setFeedback(registerFeedback, 'La clave debe tener al menos 6 caracteres.', 'error');
          return;
        }
        if (pass !== confirm) {
          setFeedback(registerFeedback, 'Las claves no coinciden.', 'error');
          return;
        }

        var fb = window.OperadorCR && window.OperadorCR.firebase;
        var st = fb && fb.getStatus ? fb.getStatus() : null;
        if (st && st.mode === 'firebase' && fb.registerWithEmail) {
          try {
            setFeedback(registerFeedback, 'Creando cuenta en Firebase...', 'warn');
            var user = await fb.registerWithEmail(name, email, pass);
            completeAuth((user && user.name) || name, (user && user.email) || email, 'firebase');
            return;
          } catch (err) {
            var msg = (err && err.message) ? err.message : 'No se pudo registrar.';
            setFeedback(registerFeedback, 'No se pudo crear la cuenta en Firebase. ' + msg, 'error');
            return;
          }
        }

        setFeedback(registerFeedback, 'Creando perfil local...', 'warn');
        setTimeout(function () { completeAuth(name, email, 'password'); }, 300);
      });
    }

    if (googleBtn) {
      googleBtn.addEventListener('click', async function () {
        var fb = window.OperadorCR && window.OperadorCR.firebase;
        var st = fb && fb.getStatus ? fb.getStatus() : null;
        if (st && st.mode === 'firebase' && fb.signInWithGoogle) {
          try {
            setFeedback(loginFeedback, 'Conectando con Google...', 'warn');
            var user = await fb.signInWithGoogle();
            if (user) {
              completeAuth(user.name || 'Operador Google', user.email || '', 'google');
            } else {
              setFeedback(loginFeedback, 'Redirigiendo a Google para completar el acceso...', 'warn');
            }
            return;
          } catch (err) {
            var msg = (err && err.message) ? err.message : 'No se pudo iniciar con Google.';
            setFeedback(loginFeedback, 'No se pudo conectar con Google. ' + msg, 'error');
            return;
          }
        }
        setFeedback(loginFeedback, 'Conectando con Google (modo demostración local)...', 'warn');
        setTimeout(function () {
          completeAuth('Operador Google', 'operador.google@local.cr', 'google');
        }, 350);
      });
    }

    if (logoutInlineBtn) {
      logoutInlineBtn.addEventListener('click', async function () {
        var fb = window.OperadorCR && window.OperadorCR.firebase;
        var st = fb && fb.getStatus ? fb.getStatus() : null;
        if (st && st.mode === 'firebase' && fb.logout) {
          try { await fb.logout(); } catch (e) {}
        }
        clearUiSession();
        session = null;
        applySessionToUi(null);
        showStep('auth');
        setFeedback(loginFeedback, 'Sesión cerrada.', 'warn');
      });
    }

    // Campaign preview
    var cantonSelect = qs('#campaign-canton-select');
    function populateCantonPreview() {
      if (!cantonSelect) return;
      var key = cantonSelect.value || 'canas';
      var c = CANTONES[key] || CANTONES.canas;
      var n = qs('#canton-preview-name'); if (n) n.textContent = c.name;
      var d = qs('#canton-preview-demand'); if (d) d.textContent = c.demand;
      var desc = qs('#canton-preview-desc'); if (desc) desc.textContent = c.desc;
      var r = qs('#canton-preview-radius'); if (r) r.textContent = c.radius;
      var s = qs('#canton-preview-stations'); if (s) s.textContent = c.stations;
    }
    if (cantonSelect) {
      cantonSelect.addEventListener('change', populateCantonPreview);
    }

    // Campaign list
    var slotSelect = qs('#campaign-slot-select');
    var newFields = qs('#new-campaign-fields');
    var existingFields = qs('#existing-campaign-fields');
    var deleteBtn = qs('#delete-campaign-btn');
    var startBtn = qs('#start-campaign-btn');
    var nameInput = qs('#campaign-name');

    function refreshCampaignSelect() {
      if (!slotSelect) return;
      var campaigns = loadCampaigns();
      var activeId = getActiveCampaignId();
      slotSelect.innerHTML = '<option value="new">Nueva campaña</option>';
      campaigns.forEach(function (c) {
        var opt = document.createElement('option');
        opt.value = c.id;
        opt.textContent = c.name + ' (' + (c.cantonName || c.cantonId || 'Cantón') + ')';
        slotSelect.appendChild(opt);
      });
      if (activeId && campaigns.some(function (c) { return c.id === activeId; })) {
        slotSelect.value = activeId;
      } else {
        slotSelect.value = 'new';
      }
      syncCampaignFields();
    }

    function syncCampaignFields() {
      if (!slotSelect) return;
      var isNew = slotSelect.value === 'new';
      if (newFields) newFields.hidden = !isNew;
      if (existingFields) existingFields.hidden = isNew;
      if (deleteBtn) deleteBtn.hidden = isNew;

      if (!isNew) {
        var campaigns = loadCampaigns();
        var campaign = campaigns.find(function (c) { return c.id === slotSelect.value; });
        if (campaign) {
          var en = qs('#existing-campaign-name'); if (en) en.textContent = campaign.name;
          var ec = qs('#existing-campaign-canton'); if (ec) ec.textContent = 'Cantón: ' + (campaign.cantonName || campaign.cantonId || '---');
          var et = qs('#existing-campaign-turn'); if (et) et.textContent = 'Turno: ' + (campaign.turn || 1);
          var eb = qs('#existing-campaign-budget'); if (eb) eb.textContent = 'Presupuesto: ' + formatCRC(campaign.budget || 0);
        }
      }
    }

    if (slotSelect) slotSelect.addEventListener('change', syncCampaignFields);

    if (deleteBtn) {
      deleteBtn.addEventListener('click', function () {
        var id = slotSelect ? slotSelect.value : '';
        if (!id || id === 'new') return;
        var campaigns = loadCampaigns();
        var campaign = campaigns.find(function (c) { return c.id === id; });
        openModal({
          title: 'Eliminar campaña',
          bodyHtml: '<p>Se eliminará la campaña <strong>' + escapeHtml(campaign ? campaign.name : 'seleccionada') + '</strong> de este dispositivo.</p><p class="modal-subtle">Esta acción no se puede deshacer.</p>',
          actions: [
            { label: 'Cancelar', className: 'btn-secondary', onClick: closeModal },
            { label: 'Eliminar', className: 'btn-danger', onClick: function () {
                var next = campaigns.filter(function (c) { return c.id !== id; });
                saveCampaigns(next);
                if (getActiveCampaignId() === id) localStorage.removeItem(STORAGE_KEYS.activeCampaign);
                closeModal();
                refreshCampaignSelect();
                setFeedback(campaignFeedback, 'Campaña eliminada.', 'warn');
              }
            }
          ]
        });
      });
    }

    if (startBtn) {
      startBtn.addEventListener('click', function () {
        if (!loadUiSession()) {
          setFeedback(campaignFeedback, 'Primero debes iniciar sesión para crear o cargar una campaña.', 'error');
          showStep('auth');
          return;
        }
        var slot = slotSelect ? slotSelect.value : 'new';
        var campaigns = loadCampaigns();

        if (slot === 'new') {
          var name = (nameInput && nameInput.value ? nameInput.value : '').trim();
          var cantonId = cantonSelect ? cantonSelect.value : 'canas';
          var canton = CANTONES[cantonId] || CANTONES.canas;
          if (!name) {
            name = 'Operación ' + canton.name.split(',')[0] + ' ' + new Date().toLocaleDateString('es-CR');
          }
          var campaign = {
            id: uid('cmp'),
            name: name,
            cantonId: cantonId,
            cantonName: canton.name,
            turn: 1,
            day: 1,
            budget: 2500000,
            reputation: 100,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          };
          campaigns.unshift(campaign);
          saveCampaigns(campaigns);
          setActiveCampaignId(campaign.id);
          setFeedback(campaignFeedback, 'Campaña creada. Abriendo consola...', 'success');
          setTimeout(function () { window.location.href = 'game.html'; }, 260);
          return;
        }

        var existing = campaigns.find(function (c) { return c.id === slot; });
        if (!existing) {
          setFeedback(campaignFeedback, 'No se encontró la campaña seleccionada.', 'error');
          refreshCampaignSelect();
          return;
        }
        existing.updatedAt = new Date().toISOString();
        saveCampaigns(campaigns);
        setActiveCampaignId(existing.id);
        setFeedback(campaignFeedback, 'Cargando campaña...', 'success');
        setTimeout(function () { window.location.href = 'game.html'; }, 220);
      });
    }

    // Init
    applySessionToUi(session);
    populateCantonPreview();
    refreshCampaignSelect();
    showStep(session ? 'campaign' : 'auth');

    // Default campaign name suggestion
    if (nameInput && !nameInput.value) {
      var c = CANTONES[(cantonSelect && cantonSelect.value) || 'canas'];
      nameInput.placeholder = 'Ej. Operación ' + c.name.split(',')[0];
    }
  }

  function markCampaignSaved(reason) {
    var campaignId = getActiveCampaignId();
    var campaigns = loadCampaigns();
    var idx = campaigns.findIndex(function (c) { return c.id === campaignId; });
    if (idx >= 0) {
      campaigns[idx].updatedAt = new Date().toISOString();
      campaigns[idx].lastSaveReason = reason || 'manual';
      saveCampaigns(campaigns);
    }
    var indicator = qs('#save-indicator');
    var text = qs('#save-text');
    if (indicator) indicator.setAttribute('data-state', 'saved');
    if (text) text.textContent = 'Guardado local';
    var footer = qs('#footer-connection');
    if (footer) {
      footer.setAttribute('data-state', 'local');
      footer.textContent = 'Modo local';
    }
  }

  function initConsolePlaceholders() {
    var campaignId = getActiveCampaignId();
    var campaigns = loadCampaigns();
    var campaign = campaigns.find(function (c) { return c.id === campaignId; }) || campaigns[0] || null;
    if (campaign) {
      setActiveCampaignId(campaign.id);
      var cantonEl = qs('#topbar-canton');
      if (cantonEl) cantonEl.textContent = campaign.cantonName || 'Costa Rica';
      var footerCanton = qs('#footer-canton');
      if (footerCanton) footerCanton.textContent = 'Cantón activo: ' + (campaign.cantonName || '---');
      var budgetEls = qsa('#budget-display, #eco-budget, #stat-budget');
      budgetEls.forEach(function (el) { el.textContent = formatCRC(campaign.budget || 0); });
      var repEls = qsa('#reputation-display, #eco-reputation, #stat-reputation');
      repEls.forEach(function (el) { el.textContent = String(campaign.reputation != null ? campaign.reputation : 100); });
      var dayEls = qsa('#day-display, #day-number');
      dayEls.forEach(function (el) { el.textContent = String(campaign.day || 1); });
      var turnEl = qs('#turn-number');
      if (turnEl) turnEl.textContent = String(campaign.turn || 1);
    }

    window.addEventListener('operadorcr:request-save', function (e) {
      var reason = e && e.detail && e.detail.reason ? e.detail.reason : 'manual';
      var indicator = qs('#save-indicator');
      var text = qs('#save-text');
      if (indicator) indicator.setAttribute('data-state', 'saving');
      if (text) text.textContent = 'Guardando...';
      setTimeout(function () { markCampaignSaved(reason); }, 220);
    });

    var saveBtn = qs('#btn-save-session');
    if (saveBtn) {
      saveBtn.addEventListener('click', function () {
        try {
          window.dispatchEvent(new CustomEvent('operadorcr:request-save', { detail: { reason: 'manual-button' } }));
        } catch (e) {
          markCampaignSaved('manual-button');
        }
      });
    }
  }

  function initProfilePage() {
    var session = loadUiSession();
    var name = session && session.name ? session.name : 'Operador';
    var nameEl = qs('#profile-operator-name');
    if (nameEl) nameEl.textContent = name;
    var emailEl = qs('#profile-operator-email');
    if (emailEl) emailEl.textContent = session && session.email ? session.email : 'Sin sesión activa';

    var campaignId = getActiveCampaignId();
    var campaigns = loadCampaigns();
    var campaign = campaigns.find(function (c) { return c.id === campaignId; }) || null;
    if (campaign) {
      var map = {
        'stat-turns': campaign.turn || 0,
        'stat-incidents-resolved': campaign.incidentsResolved || 0,
        'stat-incidents-failed': campaign.incidentsFailed || 0,
        'stat-false-alarms': campaign.falseAlarmsFiltered || 0,
        'stat-reputation': campaign.reputation != null ? campaign.reputation : 100,
        'stat-budget': formatCRC(campaign.budget || 0),
        'stat-units': (campaign.units && campaign.units.length) || 0,
        'stat-stations': (campaign.stations && campaign.stations.length) || 0
      };
      Object.keys(map).forEach(function (id) {
        var el = qs('#' + id);
        if (el) el.textContent = String(map[id]);
      });
    }

    var exportBtn = qs('#btn-export-json');
    if (exportBtn) {
      exportBtn.addEventListener('click', function () {
        var campaigns = loadCampaigns();
        var campaignId = getActiveCampaignId();
        var campaign = campaigns.find(function (c) { return c.id === campaignId; }) || null;
        if (!campaign) {
          setFeedback(qs('#profile-feedback'), 'No hay campaña activa para exportar.', 'warn');
          return;
        }
        var payload = {
          schemaVersion: 1,
          exportedAt: new Date().toISOString(),
          game: 'Operador CR: Centro de Mando',
          campaign: campaign
        };
        var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = (campaign.name || 'campana-operador-cr').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.json';
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        setFeedback(qs('#profile-feedback'), 'Respaldo exportado correctamente.', 'success');
      });
    }

    var importInput = qs('#import-json-input');
    if (importInput) {
      importInput.addEventListener('change', function (e) {
        var file = e.target.files && e.target.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function () {
          try {
            var data = JSON.parse(String(reader.result || ''));
            var campaign = data && data.campaign ? data.campaign : data;
            if (!campaign || !campaign.id || !campaign.name) {
              throw new Error('Formato inválido');
            }
            var campaigns = loadCampaigns();
            var idx = campaigns.findIndex(function (c) { return c.id === campaign.id; });
            if (idx >= 0) campaigns[idx] = campaign; else campaigns.unshift(campaign);
            saveCampaigns(campaigns);
            setActiveCampaignId(campaign.id);
            setFeedback(qs('#profile-feedback'), 'Campaña importada correctamente.', 'success');
            setTimeout(function () { window.location.reload(); }, 350);
          } catch (err) {
            setFeedback(qs('#profile-feedback'), 'No se pudo importar el archivo. Verifica que sea un respaldo válido.', 'error');
          } finally {
            importInput.value = '';
          }
        };
        reader.readAsText(file);
      });
    }
  }

  async function initFirebaseIfPresent() {
    var fb = window.OperadorCR && window.OperadorCR.firebase;
    if (!fb || typeof fb.init !== 'function') return null;
    try {
      return await fb.init();
    } catch (e) {
      return null;
    }
  }

  function bindFirebaseStatus() {
    window.addEventListener('operadorcr:auth-changed', function (e) {
      var user = e && e.detail ? e.detail.user : null;
      if (user) {
        saveUiSession({
          name: user.name || 'Operador',
          email: user.email || '',
          provider: user.providerId || 'firebase',
          uid: user.uid || '',
          signedInAt: new Date().toISOString()
        });
        hydrateSessionChrome();
        if (document.body.getAttribute('data-page') === 'index') {
          var session = loadUiSession();
          var nameEl = qs('#session-operator-name');
          if (nameEl) nameEl.textContent = session && session.name ? session.name : 'Sin identificar';
          var avatar = qs('#session-avatar');
          if (avatar) avatar.textContent = initials(session && session.name ? session.name : 'Operador');
          var authPanel = qs('#auth-panel');
          var campaignPanel = qs('#campaign-panel');
          var stepAuth = qs('#step-auth');
          var stepCampaign = qs('#step-campaign');
          if (authPanel) authPanel.hidden = true;
          if (campaignPanel) campaignPanel.hidden = false;
          if (stepAuth) { stepAuth.classList.remove('is-active'); stepAuth.classList.add('is-done'); }
          if (stepCampaign) stepCampaign.classList.add('is-active');
        }
      }
    });
  }

  function boot() {
    setActiveNav();
    setupReveal();
    hydrateSessionChrome();
    setupNavigationGuard();
    bindFirebaseStatus();

    var page = document.body.getAttribute('data-page');
    if (page === 'index') initIndexPage();
    if (page === 'game' || page === 'expansion') initConsolePlaceholders();
    if (page === 'profile') initProfilePage();

    // Inicializa Firebase después de montar la UI (la UI ya funciona en local).
    initFirebaseIfPresent().then(function (status) {
      if (!status) return;
      var fb = window.OperadorCR && window.OperadorCR.firebase;
      var st = fb && fb.getStatus ? fb.getStatus() : null;
      if (st && st.user && document.body.getAttribute('data-page') === 'index') {
        saveUiSession({
          name: st.user.name || 'Operador',
          email: st.user.email || '',
          provider: st.user.providerId || 'firebase',
          uid: st.user.uid || '',
          signedInAt: new Date().toISOString()
        });
        hydrateSessionChrome();
        var nameEl = qs('#session-operator-name');
        if (nameEl) nameEl.textContent = st.user.name || 'Operador';
        var avatar = qs('#session-avatar');
        if (avatar) avatar.textContent = initials(st.user.name || 'Operador');
        var authPanel = qs('#auth-panel');
        var campaignPanel = qs('#campaign-panel');
        var stepAuth = qs('#step-auth');
        var stepCampaign = qs('#step-campaign');
        if (authPanel) authPanel.hidden = true;
        if (campaignPanel) campaignPanel.hidden = false;
        if (stepAuth) { stepAuth.classList.remove('is-active'); stepAuth.classList.add('is-done'); }
        if (stepCampaign) stepCampaign.classList.add('is-active');
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
