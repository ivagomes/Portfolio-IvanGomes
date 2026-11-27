const generateRawPlateSvg = () =>
  `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
    <defs>
      <linearGradient id="rawSky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#6b7c8c"/>
        <stop offset="55%" stop-color="#9aa8b4"/>
        <stop offset="100%" stop-color="#c3cbd1"/>
      </linearGradient>
      <linearGradient id="rawGround" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#4e544d"/>
        <stop offset="100%" stop-color="#2a2d29"/>
      </linearGradient>
    </defs>
    <!-- Flat Log-C Sky -->
    <rect width="1280" height="460" fill="url(#rawSky)"/>
    <!-- Soft Sun / Overcast -->
    <circle cx="960" cy="150" r="65" fill="#dce2e6" opacity="0.65"/>
    <!-- Distant Mountains (Flat Desaturated Log Profile) -->
    <polygon points="0,460 210,310 430,400 690,260 940,390 1140,300 1280,410 1280,460" fill="#5d666e"/>
    <polygon points="150,460 390,340 610,430 850,310 1090,420 1280,350 1280,460" fill="#4b5258"/>
    <!-- Horizon Ground -->
    <rect y="460" width="1280" height="260" fill="url(#rawGround)"/>
    <!-- Perspective Road / Runway -->
    <polygon points="590,460 690,460 980,720 300,720" fill="#3c3f3d"/>
    <line x1="640" y1="460" x2="640" y2="720" stroke="#7d827e" stroke-width="4" stroke-dasharray="22,18"/>
    <!-- Tracking Markers on Raw Plate (Chroma/Track Crosses) -->
    <g stroke="#ff5500" stroke-width="2">
      <line x1="310" y1="220" x2="330" y2="220"/><line x1="320" y1="210" x2="320" y2="230"/>
      <line x1="680" y1="190" x2="700" y2="190"/><line x1="690" y1="180" x2="690" y2="200"/>
      <line x1="910" y1="250" x2="930" y2="250"/><line x1="920" y1="240" x2="920" y2="260"/>
      <line x1="480" y1="530" x2="500" y2="530"/><line x1="490" y1="520" x2="490" y2="540"/>
      <line x1="790" y1="530" x2="810" y2="530"/><line x1="800" y1="520" x2="800" y2="540"/>
    </g>
    <!-- Raw Camera Metadata Burn-in -->
    <rect x="28" y="24" width="380" height="34" fill="#0b0c0e" opacity="0.65"/>
    <text x="42" y="46" fill="#d1d5db" font-family="monospace" font-size="14" letter-spacing="2">ARRI ALEXA MINI LF // LOG-C3 RAW PLATE</text>
  </svg>`)}`;

const generateVfxPlateSvg = () =>
  `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
    <defs>
      <linearGradient id="vfxSky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#050811"/>
        <stop offset="45%" stop-color="#0c192c"/>
        <stop offset="85%" stop-color="#142d42"/>
        <stop offset="100%" stop-color="#0a131c"/>
      </linearGradient>
      <radialGradient id="lightningGlow" cx="55%" cy="25%" r="50%">
        <stop offset="0%" stop-color="#00e5ff" stop-opacity="0.55"/>
        <stop offset="45%" stop-color="#0077ff" stop-opacity="0.18"/>
        <stop offset="100%" stop-color="#050811" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="vfxGround" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#0a121a"/>
        <stop offset="100%" stop-color="#05070a"/>
      </linearGradient>
    </defs>
    <!-- Graded Dark Storm Sky -->
    <rect width="1280" height="460" fill="url(#vfxSky)"/>
    <rect width="1280" height="460" fill="url(#lightningGlow)"/>
    <!-- Volumetric Storm Clouds -->
    <ellipse cx="320" cy="110" rx="340" ry="95" fill="#070d17" opacity="0.85"/>
    <ellipse cx="760" cy="85" rx="420" ry="110" fill="#091322" opacity="0.9"/>
    <ellipse cx="1050" cy="140" rx="290" ry="85" fill="#060b13" opacity="0.85"/>
    <!-- Main Lightning Bolt FX (Houdini / AE Saber Comp) -->
    <polyline points="695,0 660,95 710,115 625,235 665,250 585,410" fill="none" stroke="#00e5ff" stroke-width="10" stroke-opacity="0.35"/>
    <polyline points="695,0 660,95 710,115 625,235 665,250 585,410" fill="none" stroke="#e0ffff" stroke-width="3.5"/>
    <!-- Secondary Branches -->
    <polyline points="660,95 595,165 555,195" fill="none" stroke="#00e5ff" stroke-width="2" stroke-opacity="0.8"/>
    <polyline points="625,235 705,300 745,355" fill="none" stroke="#00e5ff" stroke-width="2" stroke-opacity="0.75"/>
    <!-- Silhouette Mountains with Rim Light -->
    <polygon points="0,460 210,310 430,400 690,260 940,390 1140,300 1280,410 1280,460" fill="#0b1826" stroke="#00e5ff" stroke-width="1" stroke-opacity="0.35"/>
    <polygon points="150,460 390,340 610,430 850,310 1090,420 1280,350 1280,460" fill="#070f18"/>
    <!-- Wet Graded Ground -->
    <rect y="460" width="1280" height="260" fill="url(#vfxGround)"/>
    <!-- Wet Reflective Road -->
    <polygon points="590,460 690,460 980,720 300,720" fill="#0b1520"/>
    <!-- Specular Lightning Reflection on Wet Asphalt -->
    <polygon points="625,460 655,460 720,720 560,720" fill="#00e5ff" opacity="0.14"/>
    <line x1="640" y1="460" x2="640" y2="720" stroke="#00e5ff" stroke-width="4" stroke-dasharray="22,18" stroke-opacity="0.6"/>
    <!-- Atmospheric Fog Layer -->
    <rect y="415" width="1280" height="85" fill="#00e5ff" opacity="0.06"/>
    <!-- Rain Particles Pass -->
    <g stroke="#99f6ff" stroke-width="1" stroke-opacity="0.28">
      <line x1="140" y1="40" x2="110" y2="190"/>
      <line x1="280" y1="120" x2="250" y2="270"/>
      <line x1="420" y1="60" x2="390" y2="210"/>
      <line x1="550" y1="220" x2="520" y2="370"/>
      <line x1="780" y1="90" x2="750" y2="240"/>
      <line x1="920" y1="170" x2="890" y2="320"/>
      <line x1="1120" y1="80" x2="1090" y2="230"/>
      <line x1="220" y1="440" x2="190" y2="590"/>
      <line x1="660" y1="490" x2="630" y2="640"/>
      <line x1="980" y1="460" x2="950" y2="610"/>
    </g>
    <!-- VFX Composite Metadata Burn-in -->
    <rect x="852" y="24" width="400" height="34" fill="#0b0c0e" opacity="0.8" stroke="#00e5ff" stroke-width="1"/>
    <text x="868" y="46" fill="#00e5ff" font-family="monospace" font-size="14" letter-spacing="2">FINAL COMP // ACEScct + FX STORM PASS</text>
  </svg>`)}`;

const generateDesignSvg = (title, badge, accentColor = "#00e5ff") => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000" width="800" height="1000">
    <rect width="800" height="1000" fill="#0b0c0e"/>
    <g stroke="#1e2026" stroke-width="1">
      <line x1="60" y1="0" x2="60" y2="1000"/>
      <line x1="740" y1="0" x2="740" y2="1000"/>
      <line x1="0" y1="80" x2="800" y2="80"/>
      <line x1="0" y1="920" x2="800" y2="920"/>
    </g>
    <rect x="100" y="140" width="600" height="540" fill="#111216" stroke="#1e2026" stroke-width="2"/>
    <circle cx="400" cy="410" r="170" fill="none" stroke="${accentColor}" stroke-width="2" stroke-opacity="0.6"/>
    <circle cx="400" cy="410" r="95" fill="none" stroke="#ffffff" stroke-width="1" stroke-dasharray="8,6" stroke-opacity="0.4"/>
    <line x1="180" y1="410" x2="620" y2="410" stroke="${accentColor}" stroke-width="1" stroke-opacity="0.4"/>
    <line x1="400" y1="190" x2="400" y2="630" stroke="${accentColor}" stroke-width="1" stroke-opacity="0.4"/>
    <rect x="100" y="720" width="140" height="28" fill="${accentColor}"/>
    <text x="112" y="739" fill="#0b0c0e" font-family="monospace" font-weight="bold" font-size="14">${badge}</text>
    <text x="100" y="795" fill="#ffffff" font-family="sans-serif" font-weight="bold" font-size="34" letter-spacing="1">${title}</text>
    <text x="100" y="835" fill="#7c8291" font-family="monospace" font-size="15">KEY ART // PRINT &amp; DIGITAL CAMPAIGN // 300 DPI CMYK+RGB</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};

const generateSynthWav = (freq = 110, durationSec = 4) => {
  const numSamples = 8000 * durationSec;
  const buffer = new ArrayBuffer(44 + numSamples);
  const view = new DataView(buffer);

  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + numSamples, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 8000, true);
  view.setUint32(28, 8000, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true);
  writeStr(36, "data");
  view.setUint32(40, numSamples, true);

  for (let i = 0; i < numSamples; i++) {
    const t = i / 8000;
    const env = Math.min(1, t * 2) * Math.max(0, 1 - t / durationSec);
    const wave =
      Math.sin(2 * Math.PI * freq * t) * 0.5 +
      Math.sin(2 * Math.PI * (freq * 1.5) * t) * 0.3 +
      Math.sin(2 * Math.PI * (freq * 0.5) * t) * 0.2;
    const sample = Math.floor((wave * env * 0.5 + 0.5) * 255);
    view.setUint8(44 + i, Math.max(0, Math.min(255, sample)));
  }

  let binary = "";
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `data:audio/wav;base64,${btoa(binary)}`;
};

export const INITIAL_PORTFOLIO_DATA = {
  videos: [
    {
      id: "vid-01",
      title: "CYBERPUNK 2099 // TEASER OFICIAL & COMPOSIÇÃO NLE",
      description:
        "Montagem rítmica frame-accurate, sound design diegético, speed ramping ótico e color grading ACEScct em DaVinci Resolve Studio.",
      category: "SCI-FI / TRAILER CUT",
      videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4",
      timecode: "TC 00:00:57:13",
      codec: "ProRes 4444 XQ // 24fps",
    },
    {
      id: "vid-02",
      title: "HYPERCAR COMMERCIAL // MOTION & SPEED RAMP",
      description:
        "Edição comercial de alta energia com transições invisíveis por whip-pan, tracking 3D de HUD automotivo e finalização HDR.",
      category: "COMMERCIAL / AUTOMOTIVE",
      videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
      timecode: "TC 00:00:15:08",
      codec: "ARRIRAW // 4K DCI",
    },
    {
      id: "vid-03",
      title: "SHOWREEL 2026 // VFX, MOTION GRAPHICS & COLOR",
      description:
        "Compilado master de projetos publicitários, videoclipes e cinema digital com breakdown de layers e passes de render.",
      category: "MASTER REEL",
      videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/WeAreGoingOnBullrun.mp4",
      timecode: "TC 00:01:24:02",
      codec: "DNxHR 444 // 16-Bit",
    },
  ],
  vfx_projects: [
    {
      id: "vfx-storm-01",
      title: "EFEITO DE TEMPESTADE // ATMOSPHERIC STORM & LIGHTNING COMP",
      description:
        "Substituição de céu em Log-C, simulação de relâmpagos volumétricos, partículas de chuva 3D, neblina atmosférica e reflexão especular no asfalto molhado.",
      rawImageUrl: generateRawPlateSvg(),
      vfxImageUrl: generateVfxPlateSvg(),
      timecode: "TC 00:02:14:19",
      nodes: "42 Nodes // NukeX & After Effects",
    },
  ],
  audio_tracks: [
    {
      id: "aud-01",
      title: "SUB-BASS BRAAM & ATMOSPHERIC TENSION DRONE",
      description:
        "Camada de impacto cinemático LFE combinada com sintetizador granular para transições de suspense e trailers sci-fi.",
      audioUrl: generateSynthWav(98, 5),
      timecode: "TC 00:00:05:00",
      sampleRate: "96kHz / 24-Bit PCM",
    },
    {
      id: "aud-02",
      title: "CYBERNETIC WHOOSH & GLITCH TELEMETRY SFX",
      description:
        "Foley sci-fi desenhado para interfaces holográficas, HUDs táticos e cortes rápidos em sequências de ação.",
      audioUrl: generateSynthWav(220, 4),
      timecode: "TC 00:00:04:00",
      sampleRate: "48kHz / 32-Bit Float",
    },
  ],
  designs: [
    {
      id: "des-01",
      title: "NEON HORIZON // FESTIVAL KEY ART & POSTER",
      category: "KEY ART / PRINT",
      imageUrl: generateDesignSvg("NEON HORIZON // KEY ART", "ASSET_01 // CMYK", "#00e5ff"),
      dimensions: "3508 x 4961 px (A3 300DPI)",
    },
    {
      id: "des-02",
      title: "REDLINE PROTOCOL // TOURNAMENT FLYER & SOCIAL KIT",
      category: "CAMPAIGN / SOCIAL",
      imageUrl: generateDesignSvg("REDLINE PROTOCOL", "ASSET_02 // REC", "#ff2a2a"),
      dimensions: "2160 x 2700 px (4:5 MASTER)",
    },
    {
      id: "des-03",
      title: "ANAMORPHIC LENS SERIES // TECHNICAL BROCHURE",
      category: "EDITORIAL / BRANDING",
      imageUrl: generateDesignSvg("ANAMORPHIC OPTICS", "ASSET_03 // SPEC", "#00e5ff"),
      dimensions: "2480 x 3508 px (A4 PRINT)",
    },
  ],
};

const LOCAL_STORE_KEY = "nle_master_suite_local_collections_v1";

export const getLocalCollections = () => {
  try {
    const raw = localStorage.getItem(LOCAL_STORE_KEY);
    return raw ? JSON.parse(raw) : { videos: [], vfx_projects: [], audio_tracks: [], designs: [] };
  } catch {
    return { videos: [], vfx_projects: [], audio_tracks: [], designs: [] };
  }
};

export const addLocalCollectionItem = (collectionName, item) => {
  const store = getLocalCollections();
  const list = store[collectionName] || [];
  const newItem = {
    ...item,
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
  };
  store[collectionName] = [newItem, ...list];
  localStorage.setItem(LOCAL_STORE_KEY, JSON.stringify(store));
  window.dispatchEvent(new Event("nle-local-store-updated"));
  return newItem;
};

export const removeLocalCollectionItem = (collectionName, id) => {
  const store = getLocalCollections();
  store[collectionName] = (store[collectionName] || []).filter((item) => item.id !== id);
  localStorage.setItem(LOCAL_STORE_KEY, JSON.stringify(store));
  window.dispatchEvent(new Event("nle-local-store-updated"));
};

export const parseVideoEmbed = (url) => {
  if (!url) return { type: "direct", platform: "file", src: "" };
  const trimmed = url.trim();

  const ytMatch = trimmed.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
  );
  if (ytMatch) {
    return {
      type: "iframe",
      platform: "youtube",
      src: `https://www.youtube.com/embed/${ytMatch[1]}?rel=0&modestbranding=1`,
    };
  }

  const vimeoMatch = trimmed.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeoMatch) {
    return {
      type: "iframe",
      platform: "vimeo",
      src: `https://player.vimeo.com/video/${vimeoMatch[1]}`,
    };
  }

  const igMatch = trimmed.match(/instagram\.com\/(?:[a-zA-Z0-9_.]+\/)?(p|reel|reels|tv)\/([a-zA-Z0-9_-]+)/i);
  if (igMatch) {
    const rawType = igMatch[1].toLowerCase();
    const normalizedType = rawType === "reels" ? "reel" : rawType;
    const code = igMatch[2];
    return {
      type: "iframe",
      platform: "instagram",
      src: `https://www.instagram.com/${normalizedType}/${code}/embed/`,
      originalUrl: trimmed,
    };
  }

  const gdriveMatch = trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i);
  if (gdriveMatch) {
    return {
      type: "iframe",
      platform: "gdrive",
      src: `https://drive.google.com/file/d/${gdriveMatch[1]}/preview`,
    };
  }

  const tiktokMatch = trimmed.match(/tiktok\.com\/.*\/video\/(\d+)/i);
  if (tiktokMatch) {
    return {
      type: "iframe",
      platform: "tiktok",
      src: `https://www.tiktok.com/embed/v2/${tiktokMatch[1]}`,
    };
  }

  return { type: "direct", platform: "file", src: trimmed };
};
