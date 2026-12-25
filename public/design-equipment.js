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
    glassbreak: ['sec', 'Glass break sensor', 'GB', '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="m13 4-3 6 4 3-3 7M10 10 4 12M14 13l6-2"/>', { cov: { t: 'arc', r: 20, f: 360 } }],
    alarmpanel: ['sec', 'Alarm panel', 'ALM', '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M12 7l4 1.500v3c0 2.500-1.700 4.400-4 5.500-2.300-1.100-4-3-4-5.500v-3z"/>'],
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
  // what goes in a rack (the Rack layout view): [name, height in rack units, color, ports]. Equipment that's also on the plan (IN_RACK) isn't counted twice
  const RACK = { patch: ['Patch panel', 1, '#2563eb', 24], switch: ['Network switch', 1, '#2563eb', 24], router: ['Router / gateway', 1, '#2563eb', 0], nvr: ['Recorder (NVR)', 2, '#dc2626', 0], server: ['Server', 2, '#475569', 0], amp: ['Amplifier', 2, '#7c3aed', 0],
    ups: ['Battery backup (UPS)', 2, '#d97706', 0], pdu: ['Power strip (PDU)', 1, '#d97706', 0], shelf: ['Shelf', 1, '#64748b', 0], cable: ['Cable manager', 1, '#64748b', 0], blank: ['Blank panel', 1, '#64748b', 0], other: ['Other equipment', 1, '#475569', 0] };
  const IN_RACK = { switch: 'switch', router: 'router', nvr: 'nvr' };
  // alarm zones: the types to choose from, and what each kind of sensor starts as
  const ZONES = { entry: 'Entry / exit', perim: 'Perimeter', inter: 'Interior', fire: 'Fire, 24 hour', co: 'Carbon monoxide, 24 hour', panic: 'Panic, 24 hour', water: 'Water or temperature' };
  const SENSORS = { contact: 'perim', motion: 'inter', glassbreak: 'perim', smoke: 'fire' };
  // rooms: named outlines. Equipment inside one is listed under it, in the project tree, on the pricing page and on the quote
  const ROOMS = { room: ['Room', '#0891b2'] };
  // walls: [name, color, how much of a Wi-Fi signal's remaining reach gets through, cameras see through it]
  const WALLS = { drywall: ['Drywall', '#475569', 0.75], glass: ['Glass / window', '#38bdf8', 0.85, 1], brick: ['Brick', '#b45309', 0.5], concrete: ['Concrete', '#1e293b', 0.3], metal: ['Metal', '#6b21a8', 0.12] };
  // more icons to choose from on Settings → Design Center, next to every icon above. key: [name, icon]
  const ICONS = {
    laptop: ['Laptop', '<rect x="5" y="5" width="14" height="10" rx="1.5"/><path d="M2.5 19h19"/>'], phone: ['Phone', '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>'],
    deskphone: ['Desk phone', '<path d="M6 3h3l1.5 5-2 1.5a12 12 0 0 0 6 6l1.5-2 5 1.5v3a2 2 0 0 1-2 2A16 16 0 0 1 4 5a2 2 0 0 1 2-2z"/>'], printer: ['Printer', '<path d="M7 8V3h10v5M7 17H4V8h16v9h-3"/><path d="M7 14h10v7H7z"/>'],
    server: ['Server', '<rect x="4" y="4" width="16" height="7" rx="1.5"/><rect x="4" y="13" width="16" height="7" rx="1.5"/><path d="M8 7.5h.01M8 16.5h.01"/>'], cloud: ['Cloud', '<path d="M7 18.5a4.5 4.5 0 0 1-.5-9 6 6 0 0 1 11.500 1.500 3.800 3.800 0 0 1-.5 7.500z"/>'],
    antenna: ['Antenna', '<path d="M12 11v10M8 21h8M8.500 7.500a5 5 0 0 0 0 7M15.500 7.500a5 5 0 0 1 0 7M5.500 4.500a9.500 9.500 0 0 0 0 13M18.500 4.500a9.500 9.500 0 0 1 0 13"/>'], mic: ['Microphone', '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21M9 21h6"/>'],
    lock: ['Lock', '<path d="M7 11V8a5 5 0 0 1 10 0v3"/><rect x="5" y="11" width="14" height="10" rx="2"/>'], key: ['Key', '<circle cx="8" cy="16" r="4"/><path d="M11 13l8.500-8.500M16 8l3 3"/>'], shield: ['Shield', '<path d="M12 3l7.500 3v5.500c0 4.500-3 8-7.500 9.500-4.500-1.500-7.500-5-7.500-9.500V6z"/>'],
    bell: ['Bell', '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>'], door: ['Door', '<path d="M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17M3 21h18M14.500 12h.01"/>'], window: ['Window', '<rect x="4" y="4" width="16" height="16" rx="1.500"/><path d="M12 4v16M4 12h16"/>'],
    gate: ['Gate', '<path d="M3 21V6M21 21V6M3 10h18M3 17h18M7.500 10v7M12 10v7M16.500 10v7"/>'], plug: ['Plug', '<path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4"/>'], bolt: ['Lightning bolt', '<path d="M13 2.500 5 13.500h6l-1 8 8-11h-6z"/>'],
    battery: ['Battery', '<rect x="3" y="7" width="15" height="10" rx="2"/><path d="M21 10.500v3M7 10.500v3M10.500 10.500v3"/>'], solar: ['Solar panel', '<path d="M6 5h12l3 11H3zM4.500 10.500h15M12 5v11M12 16v4M8.500 20h7"/>'], bulb: ['Sun / light', '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M18.400 5.600 17 7M7 17l-1.400 1.400"/>'],
    flame: ['Flame', '<path d="M12 21a6.500 6.500 0 0 0 6.500-6.500C18.500 9 13 8 13 3c-3 2-4 5-3.500 7.500C8 10 7.500 9 7.500 8c-1.500 2-2 4-2 6.500A6.500 6.500 0 0 0 12 21z"/>'], snow: ['Snowflake', '<path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.500 4.500 12 7l2.500-2.500M9.500 19.500 12 17l2.500 2.500"/>'], drop: ['Water drop', '<path d="M12 3s-6.500 6.500-6.500 11a6.500 6.500 0 0 0 13 0C18.500 9.500 12 3 12 3z"/>'],
    gauge: ['Gauge', '<path d="M4.500 18a9 9 0 1 1 15 0M12 14l4-5"/><circle cx="12" cy="14" r="1.500"/>'], tank: ['Tank', '<rect x="6" y="4" width="12" height="15" rx="5"/><path d="M8.500 19v2M15.500 19v2M10 9h4"/>'], pipe: ['Pipe', '<path d="M3 8h9a4 4 0 0 1 4 4v9M3 14h7v7M3 6v10M8 21h10"/>'],
    toilet: ['Toilet', '<path d="M6 3h5v8M5 11h14a7 7 0 0 1-6 6.500V21H8v-4.500A7 7 0 0 1 5 11z"/>'], tub: ['Bathtub', '<path d="M3 12h18v2a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5zM6 12V6a2.500 2.500 0 0 1 5 0M7 19v2M17 19v2"/>'], stove: ['Stove', '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 9h16M8 6h.01M12 6h.01M16 6h.01"/><rect x="7.500" y="12" width="9" height="6" rx="1"/>'],
    fridge: ['Refrigerator', '<rect x="6" y="3" width="12" height="18" rx="2"/><path d="M6 10h12M9 6.500v1M9 13v2.500"/>'], washer: ['Washer', '<rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="13.500" r="4.500"/><path d="M8 6h.01M11 6h.01"/>'], sofa: ['Furniture', '<path d="M6 11V8a2.500 2.500 0 0 1 2.500-2.500h7A2.500 2.500 0 0 1 18 8v3M3 11.500a1.500 1.500 0 0 1 3 0V14h12v-2.500a1.500 1.500 0 0 1 3 0V18H3zM6 18v2M18 18v2"/>'],
    wrench: ['Wrench', '<path d="M15 3.500a5.500 5.500 0 0 0-5.300 7L3.500 16.700a2.700 2.700 0 0 0 3.800 3.800l6.200-6.200a5.500 5.500 0 0 0 7-6.800l-3.200 3.200-3.500-.5-.5-3.500 3.200-3.200"/>'], box: ['Box', '<path d="M12 3l8.500 4.500v9L12 21l-8.500-4.500v-9zM3.500 7.500 12 12l8.500-4.500M12 12v9"/>'], home: ['House', '<path d="M3 11.500 12 4l9 7.500M5.500 9.500V20h13V9.500M10 20v-5.500h4V20"/>'],
    car: ['Car', '<path d="M4 17v-5l2-5.500h12l2 5.500v5zM4 12h16M7.500 14.500h.01M16.500 14.500h.01M6 17v2M18 17v2"/>'], flower: ['Flower', '<circle cx="12" cy="9" r="2"/><path d="M12 7a2.500 2.500 0 1 1 2 2 2.500 2.500 0 1 1-2 2 2.500 2.500 0 1 1-2-2 2.500 2.500 0 1 1 2-2zM12 13.500V21M12 19c2.500 0 4-1 4.500-3"/>'], flag: ['Flag', '<path d="M6 21V4M6 4.500h12l-2.500 4 2.500 4H6"/>'],
    star: ['Star', '<path d="m12 3.500 2.600 5.400 5.900.8-4.300 4.100 1 5.900-5.200-2.800-5.200 2.800 1-5.900-4.300-4.100 5.900-.8z"/>'], circle: ['Circle', '<circle cx="12" cy="12" r="7.500"/>'], square: ['Square', '<rect x="5" y="5" width="14" height="14" rx="1.500"/>'], triangle: ['Triangle', '<path d="M12 4.500 20.500 19h-17z"/>'], cross: ['Cross', '<path d="M12 5v14M5 12h14"/>'], check: ['Check mark', '<path d="m5 12.500 5 5L19.500 7"/>'],
  };
  // Settings → Design Center. Saved per business as { groups, kinds, runs, areas, walls, defaults }, with only what they changed (lib/design-center.js checks it)
  const DEFAULTS = { show: { cover: true, walls: true, rooms: true, runs: true, labels: true }, gridW: 60, gridH: 40, map: 'aerial', size: 'm', number: true, wall: 'drywall', run: 'cat6', area: 'zone' };
  const iconOf = (k) => (KINDS[k] || [])[3] || (ICONS[k] || [])[1] || '';
  // the lists above with a business's settings in them. GROUPS: [name, color, off, icon for price list items]. KINDS: [group, name, short label, icon, options, color, off,
  // what newly placed ones start with]. That last part is copied onto each one as it's placed, so changing a default never changes a finished drawing.
  // OFF: runs, areas and walls that are turned off. Anything off is only left out of the choices: what's already on a plan still shows
  function apply(s) {
    s = s || {}; const at = (p, k) => (s[p] || {})[k] || {}; const map = (o, f) => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, f(k, x)])); const OFF = { run: {}, area: {}, wall: {}, room: {} };
    const G = map(GROUPS, (k, x) => { const v = at('groups', k); return [v.name || x[0], v.color || x[1], !!v.off, iconOf(v.icon)]; });
    const K = map(KINDS, (k, x) => { const v = at('kinds', k); const d = {}; for (const p of ['r', 'f', 'sw', 'sh', 'hide']) if (v[p] !== undefined) d[p] = v[p]; return [x[0], v.name || x[1], v.short || x[2], iconOf(v.icon) || x[3], x[4] || {}, v.color || G[x[0]][1], !!v.off || G[x[0]][2], d]; });
    const lines = (part, t, o) => map(o, (k, x) => { const v = at(part, k); if (v.off) OFF[t][k] = true; return [v.name || x[0], v.color || x[1], ...x.slice(2)]; });
    const D = s.defaults || {};
    return { GROUPS: G, KINDS: K, RUNS: lines('runs', 'run', RUNS), AREAS: lines('areas', 'area', AREAS), WALLS: lines('walls', 'wall', WALLS), ROOMS, RACK, IN_RACK, ZONES, SENSORS, inRoom, OFF, DEFAULTS: { ...DEFAULTS, ...D, show: { ...DEFAULTS.show, ...D.show } } };
  }
  // the name of the room a spot is in: the smallest one, when a room is drawn inside another. '' outside every room
  function inRoom(shapes, x, y) {
    let best = ''; let size = Infinity;
    for (const s of shapes) {
      if (s.t !== 'room') continue; let inside = false; let a = 0;
      for (let i = 0, j = s.pts.length - 1; i < s.pts.length; j = i++) { const [xi, yi] = s.pts[i]; const [xj, yj] = s.pts[j]; a += xj * yi - xi * yj; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside; }
      if (inside && Math.abs(a) < size) { size = Math.abs(a); best = s.label || 'Room'; }
    }
    return best;
  }
  const out = { GROUPS, KINDS, RUNS, AREAS, WALLS, ROOMS, RACK, IN_RACK, ZONES, SENSORS, inRoom, ICONS, DEFAULTS, apply };
  if (typeof module !== 'undefined' && module.exports) module.exports = out; else root.DesignEquipment = out;
})(typeof window === 'undefined' ? globalThis : window);
