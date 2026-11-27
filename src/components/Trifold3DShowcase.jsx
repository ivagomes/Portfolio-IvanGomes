import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useScroll, useSpring, useTransform } from 'framer-motion';
import { ArrowLeftRight, BookOpen, ExternalLink, RotateCw, Sparkles } from 'lucide-react';

const DEFAULT_TRIFOLD_TEXTURES = {
  capaExt: 'https://i.ibb.co/60pHycqW/FRENTE-TRIFOLD-DOBR-VEL-RECORTADO-05.jpg',
  capaInt: 'https://i.ibb.co/Xk2kD3Dc/INTERIOR-TRIFOLD-DOBR-VEL-VERSAO-2025-03.jpg',
  centroInt: 'https://i.ibb.co/JRLSFkPn/INTERIOR-TRIFOLD-DOBR-VEL-VERSAO-2025-04.jpg',
  centroExt: 'https://i.ibb.co/LXpJ9TN2/FRENTE-TRIFOLD-DOBR-VEL-RECORTADO-04.jpg',
  dirInt: 'https://i.ibb.co/sp7FHjRk/INTERIOR-TRIFOLD-DOBR-VEL-VERSAO-2025-05.jpg',
  dirExt: 'https://i.ibb.co/3557gBJg/FRENTE-TRIFOLD-DOBR-VEL-RECORTADO-03.jpg',
};

export const Trifold3DShowcase = ({ projectData }) => {
  const stageWrapperRef = useRef(null);
  const canvasContainerRef = useRef(null);

  const [isFlipped, setIsFlipped] = useState(false);
  const [openPercentage, setOpenPercentage] = useState(0);
  const [tiltDegrees, setTiltDegrees] = useState(45);
  const [showCustomHtmlModal, setShowCustomHtmlModal] = useState(false);

  // Refs mutáveis sincronizadas com o loop Three.js
  const stateRef = useRef({
    progress: 0,
    targetProgress: 0,
    isDragging: false,
    startX: 0,
    isFlipped: false,
    rotationY: 0,
    scrollTiltProgress: 0, // 0 = 45° isométrico, 1 = 0° frontal
  });

  // Scroll tracking da seção para o efeito Tilt 45° -> 0°
  const { scrollYProgress } = useScroll({
    target: stageWrapperRef,
    offset: ['start 90%', 'center 45%'],
  });

  const smoothTiltProgress = useSpring(
    useTransform(scrollYProgress, [0, 1], [0, 1]),
    { stiffness: 90, damping: 24, restDelta: 0.001 }
  );

  useEffect(() => {
    const unsubscribe = smoothTiltProgress.on('change', (val) => {
      const clamped = Math.max(0, Math.min(1, val));
      stateRef.current.scrollTiltProgress = clamped;
      setTiltDegrees(Math.round((1 - clamped) * 45));
    });
    return () => unsubscribe();
  }, [smoothTiltProgress]);

  useEffect(() => {
    stateRef.current.isFlipped = isFlipped;
  }, [isFlipped]);

  useEffect(() => {
    const container = canvasContainerRef.current;
    if (!container) return;

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 600;
    const isMobile = width < 768;

    // 1. CENA E CÂMERA (Fundo 100% transparente)
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 100);
    const Z_DIST = isMobile ? 16.5 : 12.2;
    camera.position.set(0, 0.2, Z_DIST);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setClearColor(0x000000, 0);
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if ('outputColorSpace' in renderer) {
      renderer.outputColorSpace = THREE.SRGBColorSpace;
    }
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // 2. ILUMINAÇÃO DE ESTÚDIO
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.35);
    scene.add(ambientLight);

    const keyLight = new THREE.SpotLight(0xffffff, 2.2);
    keyLight.position.set(4, 10, 14);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.bias = -0.0001;
    keyLight.penumbra = 0.6;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xf0f4ff, 0.9);
    fillLight.position.set(-8, 4, 8);
    scene.add(fillLight);

    const rimLight = new THREE.SpotLight(0x9999ff, 2.8);
    rimLight.position.set(-6, 6, -6);
    rimLight.lookAt(0, 0, 0);
    scene.add(rimLight);

    // Plano invisível coletor de sombra suave sob o Trifold
    const shadowCatcherGeo = new THREE.PlaneGeometry(28, 28);
    const shadowCatcherMat = new THREE.ShadowMaterial({ opacity: 0.11 });
    const shadowCatcher = new THREE.Mesh(shadowCatcherGeo, shadowCatcherMat);
    shadowCatcher.position.z = -1.6;
    shadowCatcher.receiveShadow = true;
    scene.add(shadowCatcher);

    // 3. TEXTURAS E MONTAGEM DO TRIFOLD
    const loader = new THREE.TextureLoader();
    loader.crossOrigin = 'anonymous';
    const loadedTextures = [];

    const loadTex = (url) => {
      const tex = loader.load(url);
      if ('colorSpace' in tex) {
        tex.colorSpace = THREE.SRGBColorSpace;
      }
      tex.center.set(0.5, 0.5);
      loadedTextures.push(tex);
      return tex;
    };

    const imgCapaExt = loadTex(DEFAULT_TRIFOLD_TEXTURES.capaExt);
    const imgCapaInt = loadTex(DEFAULT_TRIFOLD_TEXTURES.capaInt);
    const imgCentroInt = loadTex(DEFAULT_TRIFOLD_TEXTURES.centroInt);
    const imgCentroExt = loadTex(DEFAULT_TRIFOLD_TEXTURES.centroExt);
    const imgDirInt = loadTex(DEFAULT_TRIFOLD_TEXTURES.dirInt);
    const imgDirExt = loadTex(DEFAULT_TRIFOLD_TEXTURES.dirExt);

    const w = 3.5;
    const h = 6.0;
    const geomHighPoly = new THREE.PlaneGeometry(w, h, 24, 2);
    const baseMat = new THREE.MeshStandardMaterial({
      roughness: 0.55,
      metalness: 0.02,
      side: THREE.FrontSide,
      color: 0xffffff,
    });

    const createPanel = (frontTex, backTex) => {
      const grp = new THREE.Group();
      const geoF = geomHighPoly.clone();
      const mf = baseMat.clone();
      mf.map = frontTex;
      const front = new THREE.Mesh(geoF, mf);
      front.castShadow = true;
      front.receiveShadow = true;

      const geoB = geomHighPoly.clone();
      const mb = baseMat.clone();
      mb.map = backTex;
      const back = new THREE.Mesh(geoB, mb);
      back.rotation.y = Math.PI;
      back.position.z = -0.012;
      back.castShadow = true;
      back.receiveShadow = true;

      grp.add(front);
      grp.add(back);
      grp.userData = { geoFront: geoF, geoBack: geoB, matFront: mf, matBack: mb };
      return grp;
    };

    // Grupo externo controlado pelo Tilt 45° do Scroll
    const scrollTiltGroup = new THREE.Group();
    scene.add(scrollTiltGroup);

    // Grupo interno do panfleto (controla giro Frente/Verso e abas)
    const brochure = new THREE.Group();
    scrollTiltGroup.add(brochure);

    const centerPanel = createPanel(imgCentroInt, imgCentroExt);
    brochure.add(centerPanel);

    const hingeLeft = new THREE.Group();
    hingeLeft.position.x = -w / 2;
    centerPanel.add(hingeLeft);

    const leftPanel = createPanel(imgCapaInt, imgCapaExt);
    leftPanel.position.x = -w / 2;
    hingeLeft.add(leftPanel);

    const hingeRight = new THREE.Group();
    hingeRight.position.x = w / 2;
    centerPanel.add(hingeRight);

    const rightPanel = createPanel(imgDirInt, imgDirExt);
    rightPanel.position.x = w / 2;
    hingeRight.add(rightPanel);

    const applyBend = (panelGroup, bendStrength) => {
      const geos = [panelGroup.userData.geoFront, panelGroup.userData.geoBack];
      const v = new THREE.Vector3();
      geos.forEach((g) => {
        const pos = g.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i);
          const normalizedX = ((v.x + w / 2) / w) * Math.PI;
          pos.setZ(i, Math.sin(normalizedX) * bendStrength);
        }
        pos.needsUpdate = true;
        g.computeVertexNormals();
      });
    };

    const leftClosedAng = Math.PI - 0.4;
    const leftOpenAng = 0.1;
    const rightClosedAng = -Math.PI;
    const rightOpenAng = -0.1;

    // 4. EVENTOS DE ARRASTE HORIZONTAL (Sem bloquear scroll vertical da página)
    const domEl = renderer.domElement;

    const handlePointerDown = (e) => {
      if (stateRef.current.isFlipped) return;
      stateRef.current.isDragging = true;
      stateRef.current.startX = e.clientX;
    };

    const handlePointerMove = (e) => {
      if (!stateRef.current.isDragging) return;
      const sensitivity = isMobile ? 0.006 : 0.0032;
      const delta = (stateRef.current.startX - e.clientX) * sensitivity;
      const next = Math.max(0, Math.min(1, stateRef.current.targetProgress + delta));
      stateRef.current.targetProgress = next;
      stateRef.current.startX = e.clientX;
      setOpenPercentage(Math.round(next * 100));
    };

    const handlePointerUp = () => {
      stateRef.current.isDragging = false;
    };

    domEl.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);

    // 5. LOOP DE ANIMAÇÃO (Física do papel + Tilt 45° do Scroll)
    let animFrameId;
    const ISO_TILT_X = -Math.PI / 4; // -45° inclinação isométrica inicial
    const ISO_TILT_Y = 0.34;         // Perspectiva lateral inicial
    const ISO_TILT_Z = -0.12;        // Leve ângulo dinâmico

    const animate = () => {
      animFrameId = requestAnimationFrame(animate);

      const st = stateRef.current;

      // Interpolação do progresso de abertura das abas
      st.progress += (st.targetProgress - st.progress) * 0.1;

      const p1 = Math.min(st.progress * 1.6, 1);
      hingeLeft.rotation.y = leftClosedAng - p1 * (leftClosedAng - leftOpenAng);

      let p2 = 0;
      if (st.progress > 0.4) {
        p2 = Math.min((st.progress - 0.4) * 1.66, 1);
      }
      hingeRight.rotation.y = rightClosedAng - p2 * (rightClosedAng - rightOpenAng);
      hingeLeft.position.z = 0.06 * (1 - p1);

      let bendLeft = 0;
      if (p1 < 0.5) bendLeft = 0.35 * (1 - p1 * 2);
      else bendLeft = -0.05 * ((p1 - 0.5) * 2);
      applyBend(leftPanel, bendLeft);

      let bendRight = 0;
      if (p2 > 0.8) bendRight = -0.03 * ((p2 - 0.8) * 5);
      applyBend(rightPanel, bendRight);

      // Rotação frente / verso (botão Girar)
      const targetFlipRot = st.isFlipped ? Math.PI : 0;
      st.rotationY += (targetFlipRot - st.rotationY) * 0.07;
      brochure.rotation.y = st.rotationY;

      // Interpolação suave do Tilt 45° -> 0° controlado pelo scroll da página
      const remain = 1 - st.scrollTiltProgress;
      const desiredTiltX = ISO_TILT_X * remain;
      const desiredTiltY = ISO_TILT_Y * remain;
      const desiredTiltZ = ISO_TILT_Z * remain;

      scrollTiltGroup.rotation.x += (desiredTiltX - scrollTiltGroup.rotation.x) * 0.12;
      scrollTiltGroup.rotation.y += (desiredTiltY - scrollTiltGroup.rotation.y) * 0.12;
      scrollTiltGroup.rotation.z += (desiredTiltZ - scrollTiltGroup.rotation.z) * 0.12;

      renderer.render(scene, camera);
    };

    animate();

    // 6. RESIZE OBSERVER
    const handleResize = () => {
      if (!container) return;
      const newW = container.clientWidth || 960;
      const newH = container.clientHeight || 600;
      const mobileNow = newW < 768;
      camera.aspect = newW / newH;
      camera.position.z = mobileNow ? 16.5 : 12.2;
      camera.updateProjectionMatrix();
      renderer.setSize(newW, newH);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animFrameId);
      domEl.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('resize', handleResize);
      loadedTextures.forEach((t) => t.dispose());
      geomHighPoly.dispose();
      baseMat.dispose();
      shadowCatcherGeo.dispose();
      shadowCatcherMat.dispose();
      renderer.dispose();
    };
  }, []);

  const handleToggleOpen = () => {
    const next = stateRef.current.targetProgress > 0.5 ? 0 : 1;
    stateRef.current.targetProgress = next;
    setOpenPercentage(Math.round(next * 100));
    if (isFlipped && next > 0) {
      setIsFlipped(false);
    }
  };

  const handleSliderChange = (e) => {
    const val = Number(e.target.value);
    stateRef.current.targetProgress = val / 100;
    setOpenPercentage(val);
    if (isFlipped && val > 0) {
      setIsFlipped(false);
    }
  };

  const handleFlip = () => {
    setIsFlipped((prev) => !prev);
  };

  return (
    <div ref={stageWrapperRef} className="relative w-full">
      {/* Palco 3D Transparente */}
      <div className="relative w-full rounded-[2rem] border border-[#E4E4EC] bg-gradient-to-b from-white/80 via-[#FAFAFC]/90 to-white/95 shadow-studio overflow-hidden">
        {/* Barra Superior de Telemetria do Estúdio 3D */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-[#E4E4EC] bg-white/80 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-semibold bg-[#9999FF]/15 text-[#5c5ce0] border border-[#9999FF]/30">
              <Sparkles className="w-3.5 h-3.5" />
              THREE.JS WEBGL // ALPHA STAGE
            </span>
            <span className="font-mono text-xs text-[#52525B] hidden sm:inline">
              SCROLL TILT: <strong className="text-[#111115]">{tiltDegrees}°</strong> → 0° FRONTAL
            </span>
          </div>

          <div className="flex items-center gap-2 font-mono text-xs text-[#52525B]">
            <span className="px-2.5 py-1 rounded-lg bg-[#F3F4F8] border border-[#E4E4EC]">
              ABERTURA: <strong className="text-[#0055FF]">{openPercentage}%</strong>
            </span>
            {projectData?.externalUrl && (
              <a
                href={projectData.externalUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#0055FF]/10 text-[#0055FF] hover:bg-[#0055FF] hover:text-white transition-colors font-semibold"
              >
                <span>Abrir Link</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>

        {/* Canvas Three.js Transparente (touch-pan-y garante que o scroll vertical funcione sempre) */}
        <div className="relative w-full h-[480px] sm:h-[560px] lg:h-[620px] select-none">
          <div
            ref={canvasContainerRef}
            className="w-full h-full cursor-ew-resize touch-pan-y"
            title="Arraste horizontalmente para abrir ou fechar as abas do Trifold"
          />

          {/* Botões Flutuantes de Controle 3D */}
          <div className="absolute right-5 top-1/2 -translate-y-1/2 flex flex-col gap-3 z-20">
            <button
              type="button"
              onClick={handleFlip}
              className={`group flex flex-col items-center justify-center w-14 h-14 rounded-2xl border transition-all shadow-lg backdrop-blur-md ${
                isFlipped
                  ? 'bg-[#0055FF] border-[#0055FF] text-white shadow-[#0055FF]/30'
                  : 'bg-white/90 border-[#E4E4EC] text-[#111115] hover:border-[#0055FF] hover:text-[#0055FF]'
              }`}
              title="Girar Panfleto (Frente / Verso)"
            >
              <RotateCw className={`w-5 h-5 transition-transform duration-500 ${isFlipped ? 'rotate-180' : ''}`} />
              <span className="font-mono text-[9px] font-bold uppercase tracking-wider mt-1">Girar</span>
            </button>

            <button
              type="button"
              onClick={handleToggleOpen}
              className={`group flex flex-col items-center justify-center w-14 h-14 rounded-2xl border transition-all shadow-lg backdrop-blur-md ${
                openPercentage > 50
                  ? 'bg-[#9999FF] border-[#9999FF] text-[#111115] shadow-[#9999FF]/30'
                  : 'bg-white/90 border-[#E4E4EC] text-[#111115] hover:border-[#9999FF]'
              }`}
              title="Abrir ou Fechar Trifold"
            >
              <BookOpen className="w-5 h-5" />
              <span className="font-mono text-[9px] font-bold uppercase tracking-wider mt-1">
                {openPercentage > 50 ? 'Fechar' : 'Abrir'}
              </span>
            </button>
          </div>

          {/* Barra Inferior de Arraste / Dica Interativa */}
          <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-20 w-[92%] max-w-md bg-white/90 backdrop-blur-md border border-[#E4E4EC] rounded-2xl px-4 py-3 shadow-lg flex items-center gap-4">
            <div className="flex items-center gap-2 text-xs font-mono font-semibold text-[#111115] shrink-0">
              <ArrowLeftRight className="w-4 h-4 text-[#0055FF]" />
              <span>ARRASTE PARA ABRIR</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={openPercentage}
              onChange={handleSliderChange}
              aria-label="Controle de abertura do Trifold 3D"
              className="w-full accent-[#0055FF] cursor-pointer h-1.5 bg-[#E4E4EC] rounded-lg"
            />
          </div>
        </div>

        {/* Caso exista um HTML customizado salvo no Firestore, permite inspecionar em sandbox */}
        {projectData?.htmlCode && (
          <div className="px-6 py-3 bg-[#F3F4F8] border-t border-[#E4E4EC] flex items-center justify-between text-xs font-mono text-[#52525B]">
            <span>CÓDIGO HTML 3D SINCRONIZADO VIA FIRESTORE (interactive_3d)</span>
            <button
              type="button"
              onClick={() => setShowCustomHtmlModal((prev) => !prev)}
              className="text-[#0055FF] font-semibold hover:underline"
            >
              {showCustomHtmlModal ? 'Ocultar Preview HTML Customizado' : 'Executar HTML Customizado'}
            </button>
          </div>
        )}

        {showCustomHtmlModal && projectData?.htmlCode && (
          <div className="border-t border-[#E4E4EC] bg-white p-4">
            <iframe
              title={projectData.title || 'Trifold 3D Custom HTML'}
              srcDoc={projectData.htmlCode}
              className="w-full h-[520px] rounded-xl border border-[#E4E4EC]"
              sandbox="allow-scripts allow-same-origin"
            />
          </div>
        )}
      </div>
    </div>
  );
};
