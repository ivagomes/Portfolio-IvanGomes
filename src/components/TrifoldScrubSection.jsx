import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { motion, useScroll, useSpring, useTransform } from 'framer-motion';
import { ExternalLink, RotateCw, Sparkles } from 'lucide-react';

const DEFAULT_TRIFOLD_TEXTURES = {
  capaExt: 'https://i.ibb.co/60pHycqW/FRENTE-TRIFOLD-DOBR-VEL-RECORTADO-05.jpg',
  capaInt: 'https://i.ibb.co/Xk2kD3Dc/INTERIOR-TRIFOLD-DOBR-VEL-VERSAO-2025-03.jpg',
  centroInt: 'https://i.ibb.co/JRLSFkPn/INTERIOR-TRIFOLD-DOBR-VEL-VERSAO-2025-04.jpg',
  centroExt: 'https://i.ibb.co/LXpJ9TN2/FRENTE-TRIFOLD-DOBR-VEL-RECORTADO-04.jpg',
  dirInt: 'https://i.ibb.co/sp7FHjRk/INTERIOR-TRIFOLD-DOBR-VEL-VERSAO-2025-05.jpg',
  dirExt: 'https://i.ibb.co/3557gBJg/FRENTE-TRIFOLD-DOBR-VEL-RECORTADO-03.jpg',
};

export const TrifoldScrubSection = ({ projectData }) => {
  const trackRef = useRef(null);
  const canvasContainerRef = useRef(null);

  const [isFlipped, setIsFlipped] = useState(false);
  const [scrubPercentage, setScrubPercentage] = useState(0);

  // Estado mutável lido a 60fps pelo render loop do Three.js
  const stateRef = useRef({
    progress: 0,
    targetProgress: 0,
    isFlipped: false,
    rotationY: 0,
  });

  // Captura o progresso (0 a 1) da Scroll Track de 300vh
  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ['start start', 'end end'],
  });

  // Suavização física do scroll scrubbing
  const smoothScrub = useSpring(scrollYProgress, {
    stiffness: 110,
    damping: 26,
    restDelta: 0.0005,
  });

  // Mapeia o scroll (0.04 -> 0.92) para a abertura completa (0 -> 1) do Trifold
  const brochureOpenProgress = useTransform(smoothScrub, [0.04, 0.92], [0, 1]);

  useEffect(() => {
    const unsubscribe = brochureOpenProgress.on('change', (val) => {
      const clamped = Math.max(0, Math.min(1, val));
      stateRef.current.targetProgress = clamped;
      setScrubPercentage(Math.round(clamped * 100));
    });
    return () => unsubscribe();
  }, [brochureOpenProgress]);

  useEffect(() => {
    stateRef.current.isFlipped = isFlipped;
  }, [isFlipped]);

  useEffect(() => {
    const container = canvasContainerRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const isMobile = width < 768;

    // 1. CENA E CÂMERA (Fundo 100% transparente e solto na tela sem bordas)
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 100);
    const Z_FAR = isMobile ? 20.5 : 13.5;
    camera.position.set(0, 0.25, Z_FAR);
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
    renderer.toneMappingExposure = 1.06;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // 2. ILUMINAÇÃO DE ESTÚDIO ADOBE CREATIVE WHITE
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.35);
    scene.add(ambientLight);

    const keyLight = new THREE.SpotLight(0xffffff, 2.3);
    keyLight.position.set(3, 9, 14);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.bias = -0.0001;
    keyLight.penumbra = 0.55;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xf4f6ff, 0.95);
    fillLight.position.set(-8, 4, 9);
    scene.add(fillLight);

    const rimLight = new THREE.SpotLight(0x9999ff, 3.0);
    rimLight.position.set(-6, 6, -6);
    rimLight.lookAt(0, 0, 0);
    scene.add(rimLight);

    // Coletor invisível de sombra projetada no fundo branco gelo
    const shadowCatcherGeo = new THREE.PlaneGeometry(36, 36);
    const shadowCatcherMat = new THREE.ShadowMaterial({ opacity: 0.1 });
    const shadowCatcher = new THREE.Mesh(shadowCatcherGeo, shadowCatcherMat);
    shadowCatcher.position.z = -1.8;
    shadowCatcher.receiveShadow = true;
    scene.add(shadowCatcher);

    // 3. TEXTURAS E PAINÉIS DO TRIFOLD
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
      roughness: 0.58,
      metalness: 0.015,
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
      grp.userData = { geoFront: geoF, geoBack: geoB };
      return grp;
    };

    const brochure = new THREE.Group();
    scene.add(brochure);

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

    // 4. RENDER LOOP GUIADO 100% PELO SCROLL SCRUBBING
    let animFrameId;
    const animate = () => {
      animFrameId = requestAnimationFrame(animate);

      const st = stateRef.current;

      // A. Interpolação da variável progress ditada pelo scrollYProgress (0 a 1)
      st.progress += (st.targetProgress - st.progress) * 0.12;
      const progress = st.progress;

      // B. Abertura da aba esquerda (hingeLeft)
      const p1 = Math.min(progress * 1.6, 1);
      hingeLeft.rotation.y = leftClosedAng - p1 * (leftClosedAng - leftOpenAng);

      // C. Abertura da aba direita (hingeRight)
      let p2 = 0;
      if (progress > 0.4) {
        p2 = Math.min((progress - 0.4) * 1.66, 1);
      }
      hingeRight.rotation.y = rightClosedAng - p2 * (rightClosedAng - rightOpenAng);

      hingeLeft.position.z = 0.06 * (1 - p1);

      // D. Curvatura orgânica das folhas ao abrir no scroll
      let bendLeft = 0;
      if (p1 < 0.5) bendLeft = 0.35 * (1 - p1 * 2);
      else bendLeft = -0.05 * ((p1 - 0.5) * 2);
      applyBend(leftPanel, bendLeft);

      let bendRight = 0;
      if (p2 > 0.8) bendRight = -0.03 * ((p2 - 0.8) * 5);
      applyBend(rightPanel, bendRight);

      // E. Alinhamento tridimensional dinâmico durante o scrub + botão Girar (Verso)
      const targetFlipRot = st.isFlipped ? Math.PI : 0;
      const subtleIsoAngleY = (1 - progress) * 0.28;
      const desiredRotY = targetFlipRot + (st.isFlipped ? -subtleIsoAngleY : subtleIsoAngleY);
      st.rotationY += (desiredRotY - st.rotationY) * 0.08;
      brochure.rotation.y = st.rotationY;

      // Inclinação suave que nivela conforme o panfleto se abre para leitura
      const desiredRotX = -0.42 * (1 - progress) - 0.04;
      const desiredRotZ = -0.1 * (1 - progress);
      brochure.rotation.x += (desiredRotX - brochure.rotation.x) * 0.1;
      brochure.rotation.z += (desiredRotZ - brochure.rotation.z) * 0.1;

      renderer.render(scene, camera);
    };

    animate();

    const handleResize = () => {
      if (!container) return;
      const newW = container.clientWidth || window.innerWidth;
      const newH = container.clientHeight || window.innerHeight;
      const mobileNow = newW < 768;
      camera.aspect = newW / newH;
      camera.position.z = mobileNow ? 20.5 : 13.5;
      camera.updateProjectionMatrix();
      renderer.setSize(newW, newH);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animFrameId);
      window.removeEventListener('resize', handleResize);
      loadedTextures.forEach((t) => t.dispose());
      geomHighPoly.dispose();
      baseMat.dispose();
      shadowCatcherGeo.dispose();
      shadowCatcherMat.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    /* SCROLL TRACK: height: 300vh e position: relative */
    <section
      id="trifold-3d-stage"
      ref={trackRef}
      style={{ height: '300vh', position: 'relative' }}
      className="w-full select-none"
    >
      {/* STICKY CONTAINER: position: sticky, top: 0, height: 100vh, width: 100%, overflow: visible */}
      <div
        style={{
          position: 'sticky',
          top: 0,
          height: '100vh',
          width: '100%',
          overflow: 'visible',
        }}
        className="flex flex-col justify-between pointer-events-none"
      >
        {/* Cabeçalho Flutuante Solto (Sem caixa ou borda que corte o 3D) */}
        <div className="max-w-7xl w-full mx-auto px-4 lg:px-8 pt-20 sm:pt-24 z-20 flex flex-col md:flex-row md:items-end justify-between gap-4 pointer-events-auto">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#9999FF]/20 border border-[#9999FF]/40 text-xs font-semibold text-[#4848d6]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>AFTER EFFECTS &amp; WEBGL 3D // PINNED SCROLL SCRUBBING</span>
            </div>
            <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-[#111115]">
              {projectData?.title || 'Projeto Trifold 3D para o site da Orbe Telecom'}
            </h2>
            <p className="text-sm sm:text-base text-[#52525B] max-w-xl leading-relaxed">
              {projectData?.description ||
                'Role a página para abrir as dobradiças do folheto Trifold em tempo real. As folhas 3D respondem diretamente à velocidade do seu scroll.'}
            </p>
          </div>

          <div className="flex items-center gap-3 self-start md:self-end">
            <button
              type="button"
              onClick={() => setIsFlipped((prev) => !prev)}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider transition-all shadow-studio border ${
                isFlipped
                  ? 'bg-[#9999FF] border-[#9999FF] text-[#111115]'
                  : 'bg-white/90 backdrop-blur-md border-[#E4E4EC] text-[#111115] hover:border-[#9999FF]'
              }`}
            >
              <RotateCw
                className={`w-4 h-4 transition-transform duration-500 ${
                  isFlipped ? 'rotate-180' : ''
                }`}
              />
              <span>{isFlipped ? 'Ver Frente' : 'Girar Verso'}</span>
            </button>

            {projectData?.externalUrl && (
              <a
                href={projectData.externalUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white/90 backdrop-blur-md border border-[#E4E4EC] hover:border-[#31A8FF] text-xs font-bold text-[#111115] hover:text-[#31A8FF] transition-colors shadow-studio"
              >
                <span>Orbe Telecom</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>

        {/* CANVAS THREE.JS EM TELA CHEIA (Solto sem bordas e com overflow visible) */}
        <div
          ref={canvasContainerRef}
          style={{ overflow: 'visible' }}
          className="absolute inset-0 w-full h-full z-10 pointer-events-none"
        />

        {/* Indicador Inferior de Progresso do Scroll Scrubbing */}
        <div className="max-w-md w-[90%] mx-auto pb-8 z-20 pointer-events-auto">
          <div className="bg-white/90 backdrop-blur-xl border border-[#E4E4EC] rounded-full px-5 py-3 shadow-studio flex items-center justify-between gap-4">
            <span className="text-xs font-bold text-[#111115] whitespace-nowrap">
              {scrubPercentage < 15
                ? 'ROLE PARA ABRIR O TRIFOLD'
                : scrubPercentage < 95
                ? 'ABRINDO DOBRADIÇAS 3D...'
                : 'TRIFOLD 100% ABERTO'}
            </span>
            <div className="flex-1 h-2 bg-[#F3F4F8] rounded-full overflow-hidden">
              <motion.div
                style={{ width: `${scrubPercentage}%` }}
                className="h-full bg-gradient-to-r from-[#9999FF] via-[#EA77FF] to-[#31A8FF] rounded-full"
              />
            </div>
            <span className="font-display text-xs font-black text-[#31A8FF] w-10 text-right">
              {scrubPercentage}%
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
