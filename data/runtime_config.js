/* ARCHIVO GENERADO AUTOMATICAMENTE POR web/build_site.py — NO EDITAR A MANO */
/* Fuente de verdad: web/data/site_content.json */
window.MILAGROS_SITE_CONFIG = {
  "schema_version": "2.3",
  "surface_contract": "iterable_surface",
  "scene_3d": {
    "glb_src": "assets/milagros1_workcell_3d.glb",
    "poster_src": "assets/hero_3d_poster.webp",
    "poster_alt": "Vista 3D conceptual de Sistema Milagros 1 conectado al bloque UV-Vis Flow-Spec A-201 y al microscopio OpenScope MX",
    "storage_key": "milagros_practica",
    "default_practice": "cinetica",
    "boot_timeout_ms": 12000,
    "explode_label": "Despiece",
    "xray_label": "Rayos X",
    "reset_camera_label": "Centrar"
  },
  "practices": [
    {
      "id": "cinetica",
      "label": "Cinética OD",
      "tool": "T1",
      "caption_text": "La pipeta T1 dosifica alícuotas hacia UV-Vis A-201 (canales AS7341 590/630 nm) con registro triplicado SHA-256.",
      "readout": "Simulado · T1 · 590/630 nm · A-201",
      "recommended_modules": [
        "opt-mili1",
        "opt-uvvis",
        "opt-openscope"
      ],
      "camera_pos": [
        0.1,
        0.72,
        1.5
      ],
      "camera_target": [
        0.0,
        0.25,
        0.0
      ]
    },
    {
      "id": "uvvis",
      "label": "UV-Vis 260/280",
      "tool": "T2",
      "caption_text": "La jeringa PTFE T2 alimenta la cubeta de cuarzo JGS1 con doble haz UV-C (260/280 nm) e interlock serie físico ZSL-201.",
      "readout": "Simulado · T2 · 260/280 nm + AS7341 · ZSL-201",
      "recommended_modules": [
        "opt-uvvis"
      ],
      "camera_pos": [
        0.22,
        0.34,
        0.56
      ],
      "camera_target": [
        0.13,
        0.07,
        0.04
      ]
    },
    {
      "id": "choque",
      "label": "Choque 95/2 °C",
      "tool": "T3",
      "caption_text": "La pinza Viton T3 traslada tubos acuosos entre el bloque seco 95 °C Anti-Pop, 2 °C (132 s) y la centrífuga C-101 sobre Sorbothane 50D.",
      "readout": "Simulado · T3 · 95 °C → 2 °C · Sorbothane 50D",
      "recommended_modules": [
        "opt-mili1",
        "opt-uvvis"
      ],
      "camera_pos": [
        -0.36,
        0.54,
        0.88
      ],
      "camera_target": [
        -0.25,
        0.25,
        0.02
      ]
    },
    {
      "id": "microscopia",
      "label": "Microscopía DPC",
      "tool": "T4",
      "caption_text": "T4 realiza frotis mecánico a 35° sobre 6 laminillas y OpenScope MX enfoca a 46.9 nm/micropaso con iluminación DPC y campo oscuro.",
      "readout": "Simulado · T4 · Frotis 35° · Z-Stack 46.9 nm",
      "recommended_modules": [
        "opt-openscope"
      ],
      "camera_pos": [
        0.54,
        0.43,
        0.64
      ],
      "camera_target": [
        0.37,
        0.18,
        -0.01
      ]
    }
  ],
  "configurator": {
    "commercial_reference_mxn": 450000,
    "options": [
      {
        "id": "opt-1a",
        "title": "Banco Visible UV-Vis (Etapa 1A)",
        "price_mxn": 1850,
        "default_selected": false,
        "exclusive_group": "uvvis"
      },
      {
        "id": "opt-uvvis",
        "title": "UV-Vis Flow-Spec Completo",
        "price_mxn": 4980,
        "default_selected": true,
        "exclusive_group": "uvvis"
      },
      {
        "id": "opt-openscope",
        "title": "OpenScope MX (Microscopía computacional)",
        "price_mxn": 4790,
        "default_selected": true,
        "exclusive_group": null
      },
      {
        "id": "opt-mili1",
        "title": "Celda CNC Sistema Milagros 1",
        "price_mxn": 34895,
        "default_selected": false,
        "exclusive_group": null
      }
    ]
  }
};
