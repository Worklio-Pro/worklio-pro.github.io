// Design Center: what can be placed on a plan. Used by the page (public/design-center.js) and the server (lib/design-center.js, for the quote).
// KINDS: key: [group, name, short label, icon, options]. Icons are 24 × 24 line drawings.
//   cov: what it covers, drawn on the plan. t: wifi (weakened by walls), view (cameras and motion: stopped by walls), arc (sprinklers, speakers, lights).
//        r: feet, f: degrees (360 is all around). Starting points only: each one can be changed on the plan.
//   size: [width, depth] in feet, for equipment drawn to scale.
(function (root) {
  const GROUPS = { net: ['Network & Wi-Fi', '#2563eb'], sec: ['Security', '#dc2626'], av: ['Audio & video', '#7c3aed'], elec: ['Electrical', '#d97706'],
    hvac: ['Heating & cooling', '#0891b2'], plumb: ['Plumbing', '#0f766e'], yard: ['Yard & irrigation', '#16a34a'], other: ['Markers', '#475569'], price: ['Your price list', '#334155'] };
  const box = '<rect x="3" y="7" width="18" height="10" rx="2"/>';
  const KINDS = {
    ap: ['net', 'Access point', 'AP', '<path d="M3 9.5a14 14 0 0 1 18 0M6.5 13a9 9 0 0 1 11 0M9.8 16.4a4 4 0 0 1 4.4 0"/><path d="M12 19.5h.01"/>', { cov: { t: 'wifi', r: 45, f: 360 } }],
    apout: ['net', 'Outdoor access point', 'OAP', '<rect x="9" y="8" width="6" height="12" rx="2"/><path d="M5 4a10 10 0 0 1 14 0M8 7V5M16 7V5"/>', { cov: { t: 'wifi', r: 100, f: 360 } }],
    router: ['net', 'Router / gateway', 'GW', '<rect x="3" y="12" width="18" height="7" rx="2"/><path d="M7 15.5h.01M11 15.5h.01M17 12V6M13 12V8"/>'],
    switch: ['net', 'Network switch', 'SW', box + '<path d="M7 11v2M10.3 11v2M13.6 11v2M17 11v2"/>'],
    rack: ['net', 'Rack', 'RK', '<rect x="5" y="3" width="14" height="18" rx="1.5"/><path d="M8 7h8M8 11h8M8 15h8"/>', { size: [2, 3] }],
    jack: ['net', 'Network jack', 'J', '<rect x="5" y="5" width="14" height="14" rx="2"/><path d="M9 15v-4h1.5V9h3v2H15v4z"/>'],
    computer: ['net', 'Computer', 'PC', '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M12 16v4M8 20h8"/>'],
    pos: ['net', 'POS / terminal', 'POS', '<rect x="6" y="6" width="12" height="15" rx="2"/><path d="M9 6V3h6v3M9 9.5h6v3H9zM9.5 16h.01M12 16h.01M14.5 16h.01M9.5 18.5h.01M12 18.5h.01M14.5 18.5h.01"/>'],
    dome: ['sec', 'Dome camera', 'CAM', '<path d="M4 9h16M6 9a6 6 0 0 0 12 0"/><circle cx="12" cy="11.5" r="1.6"/>', { cov: { t: 'view', r: 30, f: 105 } }],
    bullet: ['sec', 'Bullet camera', 'CAM', '<rect x="3" y="7" width="13" height="7" rx="2"/><path d="m16 9 5-2v7l-5-2M8 14v4h4"/>', { cov: { t: 'view', r: 60, f: 80 } }],
    ptz: ['sec', 'PTZ camera', 'PTZ', '<circle cx="12" cy="13" r="6"/><circle cx="12" cy="13" r="2"/><path d="M7 5h10M12 5v2"/>', { cov: { t: 'view', r: 100, f: 360 } }],
    doorbell: ['sec', 'Video doorbell', 'DB', '<rect x="8" y="3" width="8" height="18" rx="3"/><circle cx="12" cy="8" r="1.6"/><circle cx="12" cy="16" r="2"/>', { cov: { t: 'view', r: 20, f: 150 } }],
    nvr: ['sec', 'Recorder (NVR)', 'NVR', box + '<circle cx="8" cy="12" r="1.8"/><path d="M13 12h5"/>'],
    motion: ['sec', 'Motion sensor', 'MO', '<path d="M12 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM6.5 13a8 8 0 0 1 11 0M3.5 9a12.5 12.5 0 0 1 17 0"/>', { cov: { t: 'view', r: 35, f: 90 } }],
    contact: ['sec', 'Door / window sensor', 'DS', '<rect x="4" y="5" width="7" height="14" rx="1.5"/><rect x="14.5" y="7" width="4.5" height="10" rx="1.5"/>'],
    keypad: ['sec', 'Alarm keypad', 'KP', '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 13h.01M12 13h.01M15 13h.01M9 17h.01M12 17h.01M15 17h.01"/>'],
    reader: ['sec', 'Card reader', 'CR', '<rect x="4" y="4" width="8" height="16" rx="2"/><path d="M8 16h.01M15 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>'],
    siren: ['sec', 'Siren', 'SR', '<path d="M7 17v-5a5 5 0 0 1 10 0v5M5 20h14M12 3v1M4.5 6l.8.8M19.5 6l-.8.8"/>'],
    tv: ['av', 'TV / display', 'TV', '<rect x="3" y="5" width="18" height="12" rx="1.5"/><path d="M8 20h8"/>', { size: [4.8, 0.4] }],
    ceilspk: ['av', 'Ceiling speaker', 'SP', '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.5"/>', { cov: { t: 'arc', r: 10, f: 360 } }],
    wallspk: ['av', 'Wall / outdoor speaker', 'SP', '<path d="M4 10v4h3l5 4V6l-5 4zM15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>', { cov: { t: 'arc', r: 20, f: 90 } }],
    projector: ['av', 'Projector', 'PJ', '<rect x="3" y="8" width="18" height="9" rx="2"/><circle cx="15.5" cy="12.5" r="2.5"/><path d="M7 12.5h2M7 17v2M17 17v2"/>'],
    volume: ['av', 'Volume control', 'VC', '<circle cx="12" cy="12" r="7"/><path d="M12 12l3-4M5 19l1.2-1.2M19 19l-1.2-1.2"/>'],
    panel: ['elec', 'Electrical panel', 'EP', '<rect x="5" y="3" width="14" height="18" rx="1.5"/><path d="m13 7-3.5 5.5h5L11 18"/>', { size: [1.2, 0.4] }],
    outlet: ['elec', 'Outlet', 'O', '<circle cx="12" cy="12" r="8.5"/><path d="M9.5 9v3M14.5 9v3M12 15.5h.01"/>'],
    lswitch: ['elec', 'Light switch', 'S', '<rect x="6" y="3" width="12" height="18" rx="2"/><path d="M10 9h4v6h-4zM10 12h4"/>'],
    light: ['elec', 'Light fixture', 'L', '<path d="M9 18h6M10 21h4M8 14a6 6 0 1 1 8 0c-.7.7-1 1.3-1 2H9c0-.7-.3-1.3-1-2z"/>', { cov: { t: 'arc', r: 8, f: 360 } }],
    fan: ['elec', 'Ceiling fan', 'F', '<circle cx="12" cy="12" r="2"/><path d="M12 10c-3-6 3-9 3-5 0 2-1 3.5-3 5zM14 12c6-3 9 3 5 3-2 0-3.5-1-5-3zM12 14c3 6-3 9-3 5 0-2 1-3.5 3-5zM10 12c-6 3-9-3-5-3 2 0 3.5 1 5 3z"/>'],
    ev: ['elec', 'EV charger', 'EV', '<rect x="4" y="4" width="10" height="16" rx="2"/><path d="m9.5 8-2 4h3l-2 4M14 11h2a2 2 0 0 1 2 2v2.5a1.5 1.5 0 0 0 3 0V9l-2.5-2.5"/>'],
    generator: ['elec', 'Generator', 'GEN', box + '<path d="M9 12h6M12 9v6"/>', { size: [4, 2.2] }],
    smoke: ['elec', 'Smoke / CO alarm', 'SD', '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 13.5c1.2-1.5 2.3 1 3.5-.5s2.3 1 3.5-.5M9 9.5h6"/>'],
    condenser: ['hvac', 'AC condenser / heat pump', 'CU', '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="12" cy="12" r="6"/><path d="M12 6v12M6 12h12"/>', { size: [3, 3] }],
    airhandler: ['hvac', 'Air handler / furnace', 'AH', '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 8c1.5-1.5 2.5 1.5 4 0s2.5 1.5 4 0M8 13h8M8 17h8"/>', { size: [1.8, 2.3] }],
    minisplit: ['hvac', 'Mini-split head', 'MS', '<rect x="2.5" y="6" width="19" height="7" rx="2"/><path d="M6 10.5h12M7 16v2.5M12 16v2.5M17 16v2.5"/>', { size: [3, 0.8] }],
    vent: ['hvac', 'Supply vent', 'SV', '<rect x="3" y="6" width="18" height="12" rx="1.5"/><path d="M7 9v6M10.3 9v6M13.6 9v6M17 9v6"/>'],
    ret: ['hvac', 'Return grille', 'RA', '<rect x="4" y="4" width="16" height="16" rx="1.5"/><path d="M7.5 8.5h9M7.5 12h9M7.5 15.5h9"/>'],
    tstat: ['hvac', 'Thermostat', 'T', '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>'],
    heater: ['plumb', 'Water heater', 'WH', '<circle cx="12" cy="12" r="8.5"/><path d="M12 16.5a3 3 0 0 0 3-3c0-2-3-5.5-3-5.5s-3 3.5-3 5.5a3 3 0 0 0 3 3z"/>', { size: [2, 2] }],
    shutoff: ['plumb', 'Shut-off valve', 'V', '<path d="M4 9v8l8-4zM20 9v8l-8-4zM12 13V6M8.5 6h7"/>'],
    bib: ['plumb', 'Hose bib', 'HB', '<path d="M3 11h11a4 4 0 0 1 4 4v2M3 8v6M10 11V7M7 7h6M18 20.5h.01"/>'],
    fixture: ['plumb', 'Sink / fixture', 'FX', '<path d="M3 12h18a7 7 0 0 1-7 7h-4a7 7 0 0 1-7-7zM12 12V6a2 2 0 0 1 4 0"/>'],
    drain: ['plumb', 'Floor drain', 'FD', '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 8.5h.01M12 8.5h.01M15.5 8.5h.01M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 15.5h.01M12 15.5h.01M15.5 15.5h.01"/>'],
    softener: ['plumb', 'Water softener / filter', 'WS', '<rect x="4" y="5" width="7" height="15" rx="2"/><rect x="13" y="10" width="7" height="10" rx="2"/><path d="M7.5 5V3h9v7"/>', { size: [2.5, 1.3] }],
    sprinkler: ['yard', 'Sprinkler head', 'SH', '<path d="M12 20v-8M9 20h6M12 9h.01M7.5 9a5 5 0 0 1 1-4M16.5 9a5 5 0 0 0-1-4M4.5 11a9 9 0 0 1 1-6M19.5 11a9 9 0 0 0-1-6"/>', { cov: { t: 'arc', r: 15, f: 180 } }],
    irrvalve: ['yard', 'Irrigation valve', 'IV', '<rect x="4" y="5" width="16" height="14" rx="3"/><path d="M8 9.5v5l4-2.5zM16 9.5v5l-4-2.5z"/>'],
    controller: ['yard', 'Irrigation controller', 'IC', '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 8h8v4H8zM8 16h.01M12 16h.01M16 16h.01"/>'],
    pathlight: ['yard', 'Landscape light', 'LL', '<path d="M6 9l6-5 6 5zM12 9v11M9 20h6"/>', { cov: { t: 'arc', r: 6, f: 360 } }],
    tree: ['yard', 'Tree', 'TR', '<path d="M12 21v-7M12 16l3-2.5M7 14a4.5 4.5 0 0 1-1-8.5 6 6 0 0 1 12 0 4.5 4.5 0 0 1-1 8.5z"/>', { size: [12, 12], round: true }],
    shrub: ['yard', 'Shrub / plant', 'PL', '<path d="M12 20v-9M12 13c-5 0-7-3-7-7 5 0 7 3 7 7zM12 16c4 0 6-2.5 6-6-4 0-6 2.5-6 6z"/>', { size: [3, 3], round: true }],
    pump: ['yard', 'Pool / irrigation pump', 'PP', '<circle cx="10" cy="13" r="6"/><circle cx="10" cy="13" r="2"/><path d="M10 7h10v4h-4.5M5 20.5h10"/>', { size: [2.5, 1.5] }],
    note: ['other', 'Note', '', '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>', { free: true }],
    pin: ['other', 'Other equipment', 'Equipment', '<path d="M12 21s-7-6-7-11.5a7 7 0 0 1 14 0C19 15 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'],
  };
  // measured things. RUNS: lengths in feet. AREAS: square feet. key: [name, color, dashed]
  const RUNS = { cat6: ['Network cable', '#2563eb'], coax: ['Coax', '#0f172a'], lowv: ['Speaker / low-voltage wire', '#7c3aed'], power: ['Electrical wire', '#d97706'], conduit: ['Conduit', '#64748b', 1],
    pipe: ['Pipe', '#0f766e'], irrig: ['Irrigation line', '#16a34a', 1], duct: ['Duct', '#0891b2'], fence: ['Fence', '#92400e', 1], line: ['Other line', '#db2777'] };
  const AREAS = { zone: ['Zone', '#2563eb'], lawn: ['Lawn / sod', '#16a34a'], bed: ['Planting bed', '#92400e'], paving: ['Paving / concrete', '#64748b'], floor: ['Flooring', '#d97706'], roof: ['Roof', '#334155'] };
  // walls: [name, color, how much of a Wi-Fi signal's remaining reach gets through, cameras see through it]
  const WALLS = { drywall: ['Drywall', '#475569', 0.75], glass: ['Glass / window', '#38bdf8', 0.85, 1], brick: ['Brick', '#b45309', 0.5], concrete: ['Concrete', '#1e293b', 0.3], metal: ['Metal', '#6b21a8', 0.12] };
  const out = { GROUPS, KINDS, RUNS, AREAS, WALLS };
  if (typeof module !== 'undefined' && module.exports) module.exports = out; else root.DesignEquipment = out;
})(typeof window === 'undefined' ? globalThis : window);
