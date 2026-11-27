import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { motion, useScroll, useSpring, useTransform } from 'framer-motion';
import { ExternalLink, RotateCw } from 'lucide-react';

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
  const canvasStageRef = useRef(null);

  const [isFlipped, setIsFlipped] = useState(false);
  const [scrubPercentage, setScrubPercentage] = useState(0);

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

  const smoothScrub = useSpring(scrollYProgress, {
    stiffness: 110,
    damping: 26,
    restDelta: 0.0005,
  });

  const brochureOpenProgress = useTransform(smoothScrub, [0.03, 0.92], [0, 1]);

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
    const container = canvasStageRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || 560;
    const isMobile = width < 768;

    // 1. CENA E CÂMERA (Fundo 100% transparente alpha: true e contido abaixo do bloco de texto)
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 100);
    const Z_FAR = isMobile ? 21.5 : 14.5;
    camera.position.set(0, 0.1, Z_FAR);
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

    renderer.domElement.style.pointerEvents = 'none';
    renderer.domElement.style.display = 'block';

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // 2. ILUMINAÇÃO LIMPA
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.4);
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

    const rimLight = new THREE.SpotLight(0x9999ff, 2.8);
    rimLight.position.set(-6, 6, -6);
    rimLight.lookAt(0, 0, 0);
    scene.add(rimLight);

    // Sombra suave projetada no fundo sem cortar nas bordas
    const shadowCatcherGeo = new THREE.PlaneGeometry(36, 36);
    const shadowCatcherMat = new THREE.ShadowMaterial({ opacity: 0.09 });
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

    // 4. RENDER LOOP GUIADO PELO SCROLL SCRUBBING
    let animFrameId;
    const animate = () => {
      animFrameId = requestAnimationFrame(animate);

      const st = stateRef.current;

      st.progress += (st.targetProgress - st.progress) * 0.12;
      const progress = st.progress;

      const p1 = Math.min(progress * 1.6, 1);
      hingeLeft.rotation.y = leftClosedAng - p1 * (leftClosedAng - leftOpenAng);

      let p2 = 0;
      if (progress > 0.4) {
        p2 = Math.min((progress - 0.4) * 1.66, 1);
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

      const targetFlipRot = st.isFlipped ? Math.PI : 0;
      const subtleIsoAngleY = (1 - progress) * 0.24;
      const desiredRotY = targetFlipRot + (st.isFlipped ? -subtleIsoAngleY : subtleIsoAngleY);
      st.rotationY += (desiredRotY - st.rotationY) * 0.08;
      brochure.rotation.y = st.rotationY;

      const desiredRotX = -0.36 * (1 - progress) - 0.03;
      const desiredRotZ = -0.08 * (1 - progress);
      brochure.rotation.x += (desiredRotX - brochure.rotation.x) * 0.1;
      brochure.rotation.z += (desiredRotZ - brochure.rotation.z) * 0.1;

      renderer.render(scene, camera);
    };

    animate();

    const handleResize = () => {
      if (!container) return;
      const newW = container.clientWidth || window.innerWidth;
      const newH = container.clientHeight || 560;
      const mobileNow = newW < 768;
      camera.aspect = newW / newH;
      camera.position.z = mobileNow ? 21.5 : 14.5;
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
    /* SCROLL TRACK: 300vh para que o bloco inteiro (Texto + Canvas) trave até o Trifold abrir 100% */
    <section
      id="trifold-stage"
      ref={trackRef}
      style={{ height: '300vh', position: 'relative' }}
      className="w-full select-none"
    >
      {/* STICKY CONTAINER: Bloco inteiro (Texto no topo + Canvas 3D logo abaixo, sem sobreposição) */}
      <div
        style={{
          position: 'sticky',
          top: 0,
          height: '100vh',
          width: '100%',
          overflow: 'visible',
        }}
        className="flex flex-col justify-between pt-20 pb-6"
      >
        {/* 1. BLOCO DE TEXTO CENTRALIZADO NO TOPO (Fora da área do Canvas 3D, sem sobreposição) */}
        <div className="max-w-4xl w-full mx-auto px-4 lg:px-8 text-center space-y-2.5 z-20 shrink-0">
          <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-[#111115]">
            {projectData?.title || 'Guia de Boas-Vindas — Orbe Telecom'}
          </h2>
          <p className="text-sm sm:text-base text-[#52525B] max-w-2xl mx-auto leading-relaxed">
            {projectData?.description ||
              'Apresentação editorial interativa desenvolvida para a experiência de boas-vindas dos clientes Orbe Telecom.'}
          </p>
        </div>

        {/* 2. ÁREA DO CANVAS 3D LOGO ABAIXO DO TEXTO (overflow: visible e pointer-events-none no canvas) */}
        <div
          style={{ overflow: 'visible' }}
          className="relative flex-1 w-full min-h-[360px] flex items-center justify-center my-1"
        >
          <div
            ref={canvasStageRef}
            style={{ overflow: 'visible' }}
            className="w-full h-full pointer-events-none"
          />

          {/* Controles discretos laterais (apenas esses botões têm pointer-events-auto) */}
          <div className="absolute right-4 sm:right-8 bottom-4 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 z-30 flex sm:flex-col items-center gap-2.5 pointer-events-auto">
            <button
              type="button"
              onClick={() => setIsFlipped((prev) => !prev)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-bold transition-all shadow-studio border ${
                isFlipped
                  ? 'bg-[#111115] border-[#111115] text-white'
                  : 'bg-white/90 backdrop-blur-md border-[#E4E4EC] text-[#111115] hover:border-[#9999FF]'
              }`}
            >
              <RotateCw
                className={`w-3.5 h-3.5 transition-transform duration-500 ${
                  isFlipped ? 'rotate-180' : ''
                }`}
              />
              <span>{isFlipped ? 'Ver Frente' : 'Ver Verso'}</span>
            </button>

            {projectData?.externalUrl && (
              <a
                href={projectData.externalUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white/90 backdrop-blur-md border border-[#E4E4EC] hover:border-[#31A8FF] text-xs font-bold text-[#111115] hover:text-[#31A8FF] transition-colors shadow-studio"
              >
                <span>Visitar Projeto</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>

        {/* 3. BARRA SUTIL DE PROGRESSO DE ABERTURA NA BASE */}
        <div className="max-w-xs w-[80%] mx-auto z-20 shrink-0 pointer-events-none">
          <div className="h-1.5 w-full bg-[#E4E4EC]/80 rounded-full overflow-hidden">
            <motion.div
              style={{ width: `${scrubPercentage}%` }}
              className="h-full bg-gradient-to-r from-[#31A8FF] via-[#EA77FF] to-[#9999FF] rounded-full"
            />
          </div>
        </div>
      </div>
    </section>
  );
};
