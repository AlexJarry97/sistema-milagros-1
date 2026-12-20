/* ==========================================================================
   Controlador Principal Accesible v2.1 — Sistema Milagros 1 (OpenLab MX)
   - Modo Calma global (detiene 3D WebGL2, videos MP4 y transiciones)
   - Menú móvil real (drawer accesible)
   - Selector de medios de módulos (video MP4 pausable / imágenes)
   - Configurador modular es-MX con exclusión mutua y copia real de resumen BOM
   - Filtros de planos con aria-pressed + Lightbox con focus-trap y retorno de foco
   ========================================================================== */

(function () {
  "use strict";

  let isCalm =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // -------------------- 1. MODO CALMA GLOBAL (3D + VIDEOS MP4 + CSS) --------------------
  const calmBtn = document.getElementById("calm-toggle");
  const calmLabel = document.getElementById("calm-label");

  function syncVideosWithCalm() {
    document.querySelectorAll("video.module-video").forEach((vid) => {
      if (isCalm) {
        vid.pause();
      } else if (!vid.hidden) {
        vid.play().catch(() => {});
      }
    });
  }

  function syncCalmUi() {
    document.body.classList.toggle("calm-mode", isCalm);
    if (calmBtn) calmBtn.setAttribute("aria-pressed", String(isCalm));
    if (calmLabel) calmLabel.textContent = isCalm ? "Reanudar" : "Modo Calma";
    syncVideosWithCalm();
  }

  syncCalmUi();
  if (calmBtn) {
    calmBtn.addEventListener("click", () => {
      isCalm = !isCalm;
      syncCalmUi();
      window.dispatchEvent(new CustomEvent("milagros:calm-change", { detail: { paused: isCalm } }));
    });
  }

  // -------------------- 2. MENÚ MÓVIL REAL (<= 900 PX) --------------------
  const mobileBtn = document.getElementById("mobile-menu-btn");
  const mobileNav = document.getElementById("mobile-nav");
  if (mobileBtn && mobileNav) {
    const closeMobileNav = () => {
      mobileNav.hidden = true;
      mobileBtn.setAttribute("aria-expanded", "false");
    };
    mobileBtn.addEventListener("click", () => {
      const opening = mobileNav.hidden;
      mobileNav.hidden = !opening;
      mobileBtn.setAttribute("aria-expanded", String(opening));
    });
    mobileNav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", closeMobileNav);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !mobileNav.hidden) {
        closeMobileNav();
        mobileBtn.focus();
      }
    });
  }

  // -------------------- 3. SELECTOR DE MEDIOS EN MÓDULOS (VIDEO MP4 + IMÁGENES) --------------------
  document.querySelectorAll(".media-switcher").forEach((group) => {
    const targetId = group.getAttribute("data-target");
    const targetImg = targetId ? document.getElementById(targetId) : null;
    const targetVideo = targetId ? document.getElementById(targetId + "-video") : null;
    if (!targetImg) return;

    group.querySelectorAll(".media-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        const kind = btn.getAttribute("data-kind") || "image";
        const src = btn.getAttribute("data-src") || "";
        const alt = btn.getAttribute("data-alt") || targetImg.alt;

        if (kind === "video" && targetVideo) {
          targetImg.hidden = true;
          targetVideo.hidden = false;
          syncVideosWithCalm();
        } else {
          if (targetVideo) {
            targetVideo.pause();
            targetVideo.hidden = true;
          }
          if (src) targetImg.src = src;
          targetImg.alt = alt;
          targetImg.hidden = false;
        }

        group.querySelectorAll(".media-tab").forEach((b) => {
          const active = b === btn;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", String(active));
        });
      });
    });
  });

  // -------------------- 4. CONFIGURADOR MODULAR (es-MX + COPIA REAL DE BOM) --------------------
  const cfgData = (window.MILAGROS_SITE_CONFIG && window.MILAGROS_SITE_CONFIG.configurator) || null;
  const cfgButtons = document.querySelectorAll(".cfg-option");
  const cfgTotalEl = document.getElementById("cfg-total-mxn");
  const cfgSavingsEl = document.getElementById("cfg-savings-badge");
  const cfgCopyBtn = document.getElementById("cfg-copy-btn");
  const cfgCopyStatus = document.getElementById("cfg-copy-status");

  const mxnFmt = new Intl.NumberFormat("es-MX");

  if (cfgData && cfgButtons.length > 0) {
    const selectedIds = new Set(
      cfgData.options.filter((o) => o.default_selected).map((o) => o.id)
    );
    const optById = new Map(cfgData.options.map((o) => [o.id, o]));

    function computeSelected() {
      const items = [];
      let total = 0;
      cfgData.options.forEach((o) => {
        if (selectedIds.has(o.id)) {
          items.push(o);
          total += o.price_mxn;
        }
      });
      return { items, total };
    }

    function syncConfigurator() {
      const { total } = computeSelected();
      cfgButtons.forEach((btn) => {
        const oid = btn.getAttribute("data-opt-id");
        const active = selectedIds.has(oid);
        btn.classList.toggle("is-selected", active);
        btn.setAttribute("aria-pressed", String(active));
        const chk = btn.querySelector(".cfg-check");
        if (chk) chk.textContent = active ? "✓" : "";
      });

      if (cfgTotalEl) {
        cfgTotalEl.textContent = total > 0 ? `~${mxnFmt.format(total)} MXN` : "0 MXN";
      }
      if (cfgSavingsEl) {
        const ref = cfgData.commercial_reference_mxn || 450000;
        const pct = total > 0 ? Math.max(0, (1 - total / ref) * 100) : 0;
        cfgSavingsEl.textContent = total > 0 ? `~${pct.toFixed(1)}% ahorro` : "Elige un módulo";
      }
      if (cfgCopyStatus) cfgCopyStatus.textContent = "";
    }

    cfgButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const oid = btn.getAttribute("data-opt-id");
        const opt = optById.get(oid);
        if (!opt) return;
        if (selectedIds.has(oid)) {
          selectedIds.delete(oid);
        } else {
          if (opt.exclusive_group) {
            cfgData.options.forEach((other) => {
              if (other.exclusive_group === opt.exclusive_group) {
                selectedIds.delete(other.id);
              }
            });
          }
          selectedIds.add(oid);
        }
        syncConfigurator();
      });
    });

    window.addEventListener("milagros:practice-change", (e) => {
      const mods = e.detail && Array.isArray(e.detail.modules) ? e.detail.modules : [];
      if (!mods.length) return;
      selectedIds.clear();
      mods.forEach((oid) => {
        if (optById.has(oid)) selectedIds.add(oid);
      });
      syncConfigurator();
    });

    if (cfgCopyBtn) {
      cfgCopyBtn.addEventListener("click", async () => {
        const { items, total } = computeSelected();
        if (!items.length) {
          if (cfgCopyStatus) cfgCopyStatus.textContent = "Selecciona al menos un módulo para copiar el resumen.";
          return;
        }
        const lines = [
          "Resumen estimado — Sistema Milagros 1 (OpenLab MX · IPN-UPIIG)",
          ...items.map((it) => `- ${it.title}: ~${mxnFmt.format(it.price_mxn)} MXN`),
          `Total estimado: ~${mxnFmt.format(total)} MXN (referencia comercial: ${mxnFmt.format(cfgData.commercial_reference_mxn)}+ MXN)`,
        ];
        const summaryText = lines.join("\n");
        try {
          await navigator.clipboard.writeText(summaryText);
          if (cfgCopyStatus) cfgCopyStatus.textContent = "Resumen BOM copiado al portapapeles.";
        } catch {
          if (cfgCopyStatus) cfgCopyStatus.textContent = `Total seleccionado: ~${mxnFmt.format(total)} MXN (${items.length} módulos).`;
        }
      });
    }

    syncConfigurator();
  }

  // -------------------- 5. FILTROS DE PLANOS + LIGHTBOX CON FOCUS-TRAP --------------------
  const filterBtns = document.querySelectorAll(".filter-btn");
  const planCards = document.querySelectorAll(".plan-card");
  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const cat = btn.getAttribute("data-filter");
      filterBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      });
      planCards.forEach((card) => {
        const match = cat === "all" || card.getAttribute("data-cat") === cat;
        card.classList.toggle("is-hidden", !match);
      });
    });
  });

  const lightbox = document.getElementById("lightbox");
  const lbImg = document.getElementById("lightbox-img");
  const lbTitle = document.getElementById("lightbox-title");
  const lbClose = document.getElementById("lightbox-close");
  let lastTriggerEl = null;

  function closeLightbox() {
    if (!lightbox || lightbox.hidden) return;
    lightbox.hidden = true;
    if (lastTriggerEl && typeof lastTriggerEl.focus === "function") {
      lastTriggerEl.focus();
      lastTriggerEl = null;
    }
  }

  document.querySelectorAll(".plan-trigger").forEach((trigger) => {
    trigger.addEventListener("click", () => {
      if (!lightbox || !lbImg || !lbTitle) return;
      lastTriggerEl = trigger;
      lbImg.src = trigger.getAttribute("data-lightbox") || "";
      lbImg.alt = trigger.getAttribute("data-title") || "";
      lbTitle.textContent = trigger.getAttribute("data-title") || "Plano técnico";
      lightbox.hidden = false;
      if (lbClose) lbClose.focus();
    });
  });

  if (lbClose) lbClose.addEventListener("click", closeLightbox);
  if (lightbox) {
    lightbox.addEventListener("click", (e) => {
      if (e.target === lightbox) closeLightbox();
    });
    lightbox.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeLightbox();
      } else if (e.key === "Tab" && lbClose) {
        // Focus trap dentro del diálogo modal
        e.preventDefault();
        lbClose.focus();
      }
    });
  }
})();
