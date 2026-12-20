/* ==========================================================================
   Arrancador Diferido WebGL2 + Controles Industriales Mínimos — Sistema Milagros 1
   - Pinta póster estático exacto al instante (0 KB de 3D en carga inicial Lighthouse).
   - Arranca WebGL2 de forma diferida tras interacción o timeout (o ?escena= para QA).
   - Sin duplicar Modo Calma: escucha la única fuente global `milagros:calm-change`.
   - Conecta 4 prácticas ordenadas (T1..T4), Despiece (0 -> 1) y Rayos X.
   ========================================================================== */

(function () {
  "use strict";

  const cfg = window.MILAGROS_SITE_CONFIG || {};
  const sceneCfg = cfg.scene_3d || {};
  const practices = Array.isArray(cfg.practices) ? cfg.practices : [];
  const practiceById = new Map(practices.map((p) => [p.id, p]));

  const storageKey = sceneCfg.storage_key || "milagros_practica";
  const stage = document.querySelector("[data-escena]");
  if (!stage) return;

  const qaParam = new URLSearchParams(window.location.search).get("escena");
  const qaTime = qaParam === null ? null : parseFloat(qaParam) || 0;

  function readSavedPractice() {
    try {
      const m = window.location.hash.match(/practica=([a-z0-9_-]+)/i);
      const fromHash = m && m[1];
      if (fromHash && practiceById.has(fromHash)) return fromHash;
      const stored = window.sessionStorage.getItem(storageKey);
      if (stored && practiceById.has(stored)) return stored;
    } catch {
      // Sin almacenamiento persistente
    }
    return null;
  }

  let currentPractice =
    readSavedPractice() ||
    stage.dataset.practica ||
    sceneCfg.default_practice ||
    (practices[0] && practices[0].id) ||
    "cinetica";

  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  const saveDataOrSlow =
    Boolean(conn && conn.saveData) || /(^|-)2g$/i.test((conn && conn.effectiveType) || "");

  const supportsWebGL = (function () {
    try {
      const c = document.createElement("canvas");
      return Boolean(c.getContext("webgl2") || c.getContext("webgl"));
    } catch {
      return false;
    }
  })();

  const isCalm = () =>
    document.body.classList.contains("calm-mode") ||
    (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  let controller = null;
  let bootStarted = false;
  let explodeOn = false;
  let xrayOn = false;

  const captionEl = document.getElementById("phase-caption");
  const readoutEl = document.getElementById("phase-readout");
  const explodeBtn = document.getElementById("scene-explode-btn");
  const xrayBtn = document.getElementById("scene-xray-btn");
  const resetCamBtn = document.getElementById("scene-reset-cam");

  function syncPracticeUi(practiceId, dispatchToConfigurator) {
    currentPractice = practiceId;
    const pr = practiceById.get(practiceId);
    try {
      window.sessionStorage.setItem(storageKey, practiceId);
    } catch {
      // Ignora restricciones de sesión
    }

    stage.querySelectorAll('input[type="radio"][name="practica-upiig"]').forEach((radio) => {
      radio.checked = radio.value === practiceId;
    });

    if (pr) {
      if (captionEl) captionEl.textContent = pr.caption_text || "";
      if (readoutEl) readoutEl.textContent = pr.readout || "";
      if (dispatchToConfigurator) {
        window.dispatchEvent(
          new CustomEvent("milagros:practice-change", {
            detail: { id: practiceId, label: pr.label, modules: pr.recommended_modules || [] },
          })
        );
      }
    }

    if (controller) {
      controller.ponPractica(practiceId);
    }
  }

  async function boot3D() {
    if (!supportsWebGL) return null;
    if (controller) return controller;
    if (bootStarted) return null;
    bootStarted = true;

    try {
      const mod = await import("./scene3d_engine.mjs");
      controller = await mod.enciende(stage, {
        practica: currentPractice,
        qa: qaTime,
        paused: isCalm(),
      });
      if (controller) {
        stage.classList.add("is-3d-ready", "is-3d-active");
        if (explodeOn) controller.setExplode(1);
        if (xrayOn) controller.setXray(true);
        if (qaTime !== null) {
          window.__milagros3d = controller;
        }
        stage.dispatchEvent(new CustomEvent("milagros:escena-lista", { detail: controller }));
      }
      return controller;
    } catch {
      bootStarted = false;
      return null;
    }
  }

  // Prácticas ordenadas T1 -> T4
  stage.querySelectorAll('input[type="radio"][name="practica-upiig"]').forEach((radio) => {
    if (radio.value === currentPractice) radio.checked = true;
    radio.addEventListener("change", () => {
      if (!radio.checked) return;
      syncPracticeUi(radio.value, true);
      if (supportsWebGL && !saveDataOrSlow) {
        boot3D();
      }
    });
  });

  // Botón de Despiece (Vista Explosionada 0 <-> 1)
  if (explodeBtn) {
    explodeBtn.addEventListener("click", async () => {
      explodeOn = !explodeOn;
      explodeBtn.setAttribute("aria-pressed", String(explodeOn));
      explodeBtn.classList.toggle("is-active", explodeOn);
      const ctrl = await boot3D();
      if (ctrl) ctrl.setExplode(explodeOn ? 1 : 0);
    });
  }

  // Botón de Rayos X (carcasas translúcidas)
  if (xrayBtn) {
    xrayBtn.addEventListener("click", async () => {
      xrayOn = !xrayOn;
      xrayBtn.setAttribute("aria-pressed", String(xrayOn));
      xrayBtn.classList.toggle("is-active", xrayOn);
      const ctrl = await boot3D();
      if (ctrl) ctrl.setXray(xrayOn);
    });
  }

  // Botón discreto Centrar vista (aparece al orbitar)
  stage.addEventListener("milagros:camera-orbited", () => {
    if (resetCamBtn) resetCamBtn.hidden = false;
  });
  if (resetCamBtn) {
    resetCamBtn.addEventListener("click", () => {
      if (controller) controller.resetCamera();
      resetCamBtn.hidden = true;
    });
  }

  // Única fuente de verdad para pausa global (Modo Calma en Header)
  window.addEventListener("milagros:calm-change", (e) => {
    const paused = Boolean(e.detail && e.detail.paused);
    if (controller) controller.pausa(stage, paused);
  });

  // Al pulsar el CTA "Cotizar práctica", sincroniza exactamente la práctica activa en el configurador
  document.querySelectorAll('.hero-aside a[href="#configurador"]').forEach((cta) => {
    cta.addEventListener("click", () => {
      syncPracticeUi(currentPractice, true);
    });
  });

  syncPracticeUi(currentPractice, Boolean(window.location.hash.match(/practica=/i)));

  // Arranque diferido: 0 impacto en Lighthouse, 3D vivo al primer gesto o tras timeout
  if (supportsWebGL) {
    if (qaTime !== null) {
      boot3D();
    } else if (!isCalm() && !saveDataOrSlow) {
      const triggers = ["pointerdown", "pointermove", "keydown", "touchstart", "wheel", "scroll"];
      let timerId = 0;
      const fire = () => {
        triggers.forEach((ev) => window.removeEventListener(ev, fire));
        window.clearTimeout(timerId);
        boot3D();
      };
      triggers.forEach((ev) => window.addEventListener(ev, fire, { passive: true, once: true }));
      timerId = window.setTimeout(fire, Number(sceneCfg.boot_timeout_ms) || 12000);
    }
  }
})();
