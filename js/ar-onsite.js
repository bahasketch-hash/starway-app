import { INFO_HOTSPOT_CONFIG } from './scenes-config.js';
import { createChromaKeyRenderer } from './chroma-key.js';

const TARGET_KEYS = ['gateways', 'arch', 'vaporator', 'watto', 'alleys', 'chest'];

const CHEST_CONFIG = {
  audioKey: 'chest',
  isChest: true,
  i18n: {
    fr: { title: 'Coffre Mystère Starway' },
    en: { title: 'Starway Mystery Chest' },
    ar: { title: 'صندوق ستارواي الغامض' }
  }
};

function getConfigByTargetKey(key) {
  if (key === 'chest') return CHEST_CONFIG;
  for (const list of Object.values(INFO_HOTSPOT_CONFIG)) {
    for (const cfg of list) {
      if (cfg.audioKey === key) return cfg;
    }
  }
  return null;
}

export function createOnSiteArController(deps) {
  const {
    arCanvas,
    statusEl,
    pointerEl,
    avatarVideo,
    sceneVideoEl,
    sceneVideosMap,
    getInfoIconTexture,
    buildCardTexture,
    openChestModal,
    onThreeMarkersScanned,
    playHoloOpen,
    playHoloClose,
    playHoloClick,
    openSceneVideoFullscreen,
    getLang,
    getIsMuted,
    getSfxEnabled,
    syncMusicDucking,
    triggerHaptic
  } = deps;

  let isRunning = false;
  let pipelineInstalled = false;
  let targetDataCache = null;
  let activeTargetName = null;
  let arInfoAudio = null;
  let canvasResizeObserver = null;
  let lastCanvasW = 0;
  let lastCanvasH = 0;

  function syncCanvasSize() {
    if (!arCanvas) return;
    const host = arCanvas.parentElement || arCanvas;
    const rect = host.getBoundingClientRect();
    const cssW = Math.max(1, Math.round(rect.width || window.innerWidth || 900));
    const cssH = Math.max(1, Math.round(rect.height || window.innerHeight || 405));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(cssW * dpr);
    const targetH = Math.round(cssH * dpr);

    arCanvas.style.width = '100%';
    arCanvas.style.height = '100%';

    if (targetW === lastCanvasW && targetH === lastCanvasH) return;
    lastCanvasW = targetW;
    lastCanvasH = targetH;
    arCanvas.width = targetW;
    arCanvas.height = targetH;

    if (window.XR8 && XR8.Threejs && typeof XR8.Threejs.xrScene === 'function') {
      try {
        const { renderer, camera } = XR8.Threejs.xrScene() || {};
        if (renderer) {
          renderer.setPixelRatio(1);
          renderer.setSize(targetW, targetH, false);
        }
        if (camera) {
          camera.aspect = targetW / targetH;
          camera.updateProjectionMatrix();
        }
      } catch (e) {}
    }
  }

  const anchorGroups = {};
  const trackedTargets = new Map();
  const scannedMarkers = new Set();
  let hasNotifiedThreeMarkers = false;
  let mascotCanvas = null;
  let mascotCtx = null;
  let mascotTexture = null;
  let avatarChromaCanvas = null;
  let avatarChromaRender = null;
  let videoHudGroup = null;
  let videoHudCanvas = null;
  let videoHudCtx = null;
  let videoHudTex = null;
  let videoHudBuiltLang = null;
  let videoHudActiveTarget = null;
  let chestTexture = null;
  let chestGlowTexture = null;

  function getChestTexture(onDimensions) {
    if (chestTexture || typeof THREE === 'undefined') return chestTexture;
    const loader = new THREE.TextureLoader();
    chestTexture = loader.load('scene 360/chest.webp', (tex) => {
      if (onDimensions && tex && tex.image && tex.image.width && tex.image.height) {
        onDimensions(tex.image.width / tex.image.height);
      }
    });
    chestTexture.minFilter = THREE.LinearFilter;
    chestTexture.magFilter = THREE.LinearFilter;
    return chestTexture;
  }

  function getChestGlowTexture() {
    if (chestGlowTexture || typeof THREE === 'undefined') return chestGlowTexture;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(128, 128, 8, 128, 128, 124);
    g.addColorStop(0.0, 'rgba(255, 224, 120, 0.92)');
    g.addColorStop(0.28, 'rgba(0, 220, 255, 0.72)');
    g.addColorStop(0.62, 'rgba(0, 180, 235, 0.28)');
    g.addColorStop(1.0, 'rgba(0, 180, 235, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    chestGlowTexture = new THREE.CanvasTexture(c);
    chestGlowTexture.minFilter = THREE.LinearFilter;
    chestGlowTexture.magFilter = THREE.LinearFilter;
    return chestGlowTexture;
  }

  function ensureAvatarChroma() {
    if (avatarChromaRender || !avatarVideo) return;
    avatarChromaCanvas = document.createElement('canvas');
    avatarChromaCanvas.width = avatarVideo.videoWidth || 360;
    avatarChromaCanvas.height = avatarVideo.videoHeight || 360;
    avatarChromaRender = createChromaKeyRenderer(avatarChromaCanvas, avatarVideo, { cropSquare: false });
  }

  function ensureMascotTexture() {
    if (mascotTexture || typeof THREE === 'undefined') return mascotTexture;
    mascotCanvas = document.createElement('canvas');
    mascotCanvas.width = 360;
    mascotCanvas.height = 360;
    mascotCtx = mascotCanvas.getContext('2d');
    mascotTexture = new THREE.CanvasTexture(mascotCanvas);
    mascotTexture.minFilter = THREE.LinearFilter;
    mascotTexture.magFilter = THREE.LinearFilter;
    return mascotTexture;
  }

  function updateMascotFrame() {
    if (!mascotCtx || !mascotTexture) return;
    ensureAvatarChroma();
    if (avatarChromaRender && avatarVideo && avatarVideo.readyState >= 2) {
      if (
        avatarChromaCanvas.width !== (avatarVideo.videoWidth || 360) ||
        avatarChromaCanvas.height !== (avatarVideo.videoHeight || 360)
      ) {
        avatarChromaCanvas.width = avatarVideo.videoWidth || 360;
        avatarChromaCanvas.height = avatarVideo.videoHeight || 360;
      }
      avatarChromaRender();
    }

    const w = 360, h = 360, pad = 10;
    const bw = w - pad * 2, bh = h - pad * 2;
    const ctx = mascotCtx;
    const t = performance.now() * 0.001;

    ctx.clearRect(0, 0, w, h);

    const cut = 34;
    ctx.beginPath();
    ctx.moveTo(pad, pad);
    ctx.lineTo(pad + bw - cut, pad);
    ctx.lineTo(pad + bw, pad + cut);
    ctx.lineTo(pad + bw, pad + bh);
    ctx.lineTo(pad, pad + bh);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, pad, 0, pad + bh);
    grad.addColorStop(0, 'rgba(0, 130, 165, 0.78)');
    grad.addColorStop(1, 'rgba(0, 42, 60, 0.88)');
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.save();
    ctx.clip();

    if (avatarChromaCanvas && avatarChromaCanvas.width > 0) {
      const scale = Math.min(bw / avatarChromaCanvas.width, bh / avatarChromaCanvas.height) * 0.96;
      const dw = avatarChromaCanvas.width * scale;
      const dh = avatarChromaCanvas.height * scale;
      const dx = pad + (bw - dw) / 2;
      const dy = pad + (bh - dh);
      ctx.globalAlpha = 0.96;
      ctx.drawImage(avatarChromaCanvas, dx, dy, dw, dh);
      ctx.globalAlpha = 1.0;

      ctx.fillStyle = 'rgba(0, 208, 255, 0.14)';
      ctx.fillRect(pad, pad, bw, bh);
    }

    // Subtle hologram scanlines
    ctx.fillStyle = 'rgba(0, 240, 255, 0.14)';
    for (let sy = pad; sy < pad + bh; sy += 4) {
      ctx.fillRect(pad, sy, bw, 1.5);
    }

    const sweepY = pad + ((t * 95) % (bh + 40)) - 20;
    const beamGrad = ctx.createLinearGradient(0, sweepY - 18, 0, sweepY + 18);
    beamGrad.addColorStop(0, 'rgba(0, 240, 255, 0)');
    beamGrad.addColorStop(0.5, 'rgba(0, 240, 255, 0.25)');
    beamGrad.addColorStop(1, 'rgba(0, 240, 255, 0)');
    ctx.fillStyle = beamGrad;
    ctx.fillRect(pad, sweepY - 18, bw, 36);

    ctx.restore();

    ctx.lineWidth = 4;
    ctx.strokeStyle = '#00D0FF';
    ctx.stroke();

    mascotTexture.needsUpdate = true;
  }

  function stopArSceneVideo() {
    if (sceneVideoEl) {
      try {
        sceneVideoEl.pause();
        sceneVideoEl.currentTime = 0;
      } catch (e) {}
    }
    if (videoHudGroup) {
      videoHudGroup.visible = false;
    }
    if (videoHudActiveTarget && anchorGroups[videoHudActiveTarget]) {
      const ud = anchorGroups[videoHudActiveTarget].userData;
      if (ud.mascotMesh) ud.mascotMesh.visible = true;
      if (ud.cardMesh) ud.cardMesh.visible = true;
    }
    videoHudActiveTarget = null;
    if (syncMusicDucking) syncMusicDucking();
  }

  function drawArVideoHudFrame() {
    if (!videoHudCtx || !videoHudCanvas || !videoHudTex) return;
    const lang = getLang ? getLang() : 'fr';
    if (videoHudBuiltLang === lang) return;
    videoHudBuiltLang = lang;

    const ctx = videoHudCtx;
    const cw = videoHudCanvas.width;
    const ch = videoHudCanvas.height;
    ctx.clearRect(0, 0, cw, ch);

    const vx = 20, vy = 18, vw = cw - 40, vh = 524, vr = 22;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(vx, vy, vw, vh, vr);
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.90)';
    ctx.shadowColor = 'rgba(0, 229, 255, 0.65)';
    ctx.shadowBlur = 16;
    ctx.stroke();
    ctx.restore();
    // Ensure interior behind the VideoTexture stays completely clear
    ctx.clearRect(vx + 4, vy + 4, vw - 8, vh - 8);

    // Fullscreen button below the video (same as 360° virtual tour)
    const fsLabels = { fr: 'Plein écran', en: 'Fullscreen', ar: 'ملء الشاشة' };
    const fsLabel = fsLabels[lang] || fsLabels.fr;
    const btnW = 390, btnH = 82;
    const btnX = (cw - btnW) / 2;
    const btnY = vy + vh + 26;
    const btnCut = 22;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(btnX, btnY);
    ctx.lineTo(btnX + btnW - btnCut, btnY);
    ctx.lineTo(btnX + btnW, btnY + btnCut);
    ctx.lineTo(btnX + btnW, btnY + btnH);
    ctx.lineTo(btnX, btnY + btnH);
    ctx.closePath();
    const btnGrad = ctx.createLinearGradient(btnX, btnY, btnX + btnW, btnY + btnH);
    btnGrad.addColorStop(0, 'rgba(0, 150, 190, 0.78)');
    btnGrad.addColorStop(1, 'rgba(0, 58, 84, 0.88)');
    ctx.fillStyle = btnGrad;
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#00E5FF';
    ctx.shadowColor = 'rgba(0, 229, 255, 0.55)';
    ctx.shadowBlur = 14;
    ctx.stroke();
    ctx.restore();

    const fsCx = btnX + 54;
    const fsCy = btnY + btnH / 2;
    const fsR = 13;
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(fsCx - fsR, fsCy - 5); ctx.lineTo(fsCx - fsR, fsCy - fsR); ctx.lineTo(fsCx - 5, fsCy - fsR);
    ctx.moveTo(fsCx + 5, fsCy - fsR); ctx.lineTo(fsCx + fsR, fsCy - fsR); ctx.lineTo(fsCx + fsR, fsCy - 5);
    ctx.moveTo(fsCx + fsR, fsCy + 5); ctx.lineTo(fsCx + fsR, fsCy + fsR); ctx.lineTo(fsCx + 5, fsCy + fsR);
    ctx.moveTo(fsCx - 5, fsCy + fsR); ctx.lineTo(fsCx - fsR, fsCy + fsR); ctx.lineTo(fsCx - fsR, fsCy + 5);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 31px Poppins, Outfit, Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = (lang === 'ar') ? 'rtl' : 'ltr';
    ctx.fillText(fsLabel, cw / 2 + 18, fsCy + 1);
    ctx.restore();

    // Close (X) button next to Fullscreen button
    const closeSize = 72;
    const closeX = btnX + btnW + 24;
    const closeY = btnY + (btnH - closeSize) / 2;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(closeX, closeY, closeSize, closeSize, 16);
    ctx.fillStyle = 'rgba(0, 42, 62, 0.88)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#00E5FF';
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    const pad = 22;
    ctx.beginPath();
    ctx.moveTo(closeX + pad, closeY + pad);
    ctx.lineTo(closeX + closeSize - pad, closeY + closeSize - pad);
    ctx.moveTo(closeX + closeSize - pad, closeY + pad);
    ctx.lineTo(closeX + pad, closeY + closeSize - pad);
    ctx.stroke();
    ctx.restore();

    videoHudTex.userData = {
      fsBtnUV: {
        uMin: btnX / cw,
        uMax: (btnX + btnW) / cw,
        vMin: 1 - (btnY + btnH) / ch,
        vMax: 1 - btnY / ch
      },
      closeBtnUV: {
        uMin: closeX / cw,
        uMax: (closeX + closeSize) / cw,
        vMin: 1 - (closeY + closeSize) / ch,
        vMax: 1 - closeY / ch
      }
    };
    videoHudTex.needsUpdate = true;
  }

  function ensureArVideoHudGroup() {
    if (videoHudGroup || !sceneVideoEl || typeof THREE === 'undefined') return videoHudGroup;
    videoHudCanvas = document.createElement('canvas');
    videoHudCanvas.width = 1024;
    videoHudCanvas.height = 680;
    videoHudCtx = videoHudCanvas.getContext('2d');
    videoHudTex = new THREE.CanvasTexture(videoHudCanvas);
    videoHudTex.minFilter = THREE.LinearFilter;
    videoHudTex.magFilter = THREE.LinearFilter;

    const hudW = 1.04;
    const hudH = hudW * (680 / 1024);

    videoHudGroup = new THREE.Group();
    videoHudGroup.visible = false;

    const frameMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(hudW, hudH),
      new THREE.MeshBasicMaterial({
        map: videoHudTex,
        transparent: true,
        opacity: 0.98,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    frameMesh.renderOrder = 1;
    videoHudGroup.add(frameMesh);

    const videoTex = new THREE.VideoTexture(sceneVideoEl);
    videoTex.minFilter = THREE.LinearFilter;
    videoTex.magFilter = THREE.LinearFilter;
    const vidW = hudW * (964 / 1024);
    const vidH = hudW * (504 / 1024);
    const videoMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(vidW, vidH),
      new THREE.MeshBasicMaterial({
        map: videoTex,
        transparent: false,
        side: THREE.DoubleSide
      })
    );
    videoMesh.position.set(0, hudW * (60 / 1024), 0.006);
    videoMesh.renderOrder = 2;
    videoHudGroup.add(videoMesh);

    const progW = hudW * (920 / 1024);
    const progressMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(progW, hudW * (7 / 1024)),
      new THREE.MeshBasicMaterial({
        color: 0x00E5FF,
        transparent: true,
        opacity: 0.95,
        depthWrite: false
      })
    );
    progressMesh.position.set(0, -hudW * (194 / 1024), 0.01);
    progressMesh.renderOrder = 3;
    videoHudGroup.add(progressMesh);

    videoHudGroup.userData = { frameMesh, videoMesh, progressMesh, progW };
    drawArVideoHudFrame();
    return videoHudGroup;
  }

  function openArSceneVideoHud(targetName, cfg) {
    const anchor = anchorGroups[targetName];
    const vGroup = ensureArVideoHudGroup();
    if (!anchor || !vGroup || !sceneVideoEl) return;

    stopArNarration();
    const hudPlane = anchor.userData && anchor.userData.hudPlane;
    if (!hudPlane) return;

    if (anchor.userData.mascotMesh) anchor.userData.mascotMesh.visible = false;
    if (anchor.userData.cardMesh) anchor.userData.cardMesh.visible = false;

    const sceneId = cfg && (cfg.sceneKey || cfg.audioKey);
    const src = (sceneVideosMap && sceneId && sceneVideosMap[sceneId]) || 'assets/videos/mos-espa-starship.mp4';
    if (sceneVideoEl.getAttribute('data-src') !== src) {
      sceneVideoEl.src = src;
      sceneVideoEl.setAttribute('data-src', src);
    }
    sceneVideoEl.currentTime = 0;
    sceneVideoEl.muted = getIsMuted ? getIsMuted() : false;
    sceneVideoEl.play().catch(() => {});

    drawArVideoHudFrame();
    const targetParent = (anchor.userData && anchor.userData.contentGroup) || hudPlane;
    targetParent.add(vGroup);
    vGroup.position.set(0, 0, 0.01);
    vGroup.rotation.set(0, 0, 0);
    vGroup.visible = true;
    videoHudActiveTarget = targetName;

    if (playHoloOpen) playHoloOpen();
    if (syncMusicDucking) syncMusicDucking();
  }

  function stopArNarration() {
    if (arInfoAudio) {
      try {
        arInfoAudio.pause();
        arInfoAudio.currentTime = 0;
      } catch (e) {}
    }
    if (avatarVideo && !avatarVideo.paused) {
      try { avatarVideo.pause(); } catch (e) {}
    }
    if (syncMusicDucking) syncMusicDucking();
  }

  function playArNarration(cfg) {
    stopArNarration();
    if (!cfg || getIsMuted()) return;
    const lang = getLang ? getLang() : 'fr';
    const safeLang = (lang === 'en' || lang === 'ar') ? lang : 'fr';
    const src = `assets/audio/info/${cfg.audioKey}-${safeLang}.mp3`;

    if (!arInfoAudio) arInfoAudio = new Audio();
    arInfoAudio.onended = () => {
      if (avatarVideo && !avatarVideo.paused) {
        try { avatarVideo.pause(); } catch (e) {}
      }
      if (syncMusicDucking) syncMusicDucking();
    };
    arInfoAudio.onerror = () => {
      if (syncMusicDucking) syncMusicDucking();
    };
    arInfoAudio.src = src;
    arInfoAudio.currentTime = 0;
    arInfoAudio.volume = 1.0;
    arInfoAudio.play().then(() => {
      if (syncMusicDucking) syncMusicDucking();
    }).catch(() => {});

    if (avatarVideo) {
      avatarVideo.muted = true;
      avatarVideo.loop = true;
      avatarVideo.currentTime = 0;
      avatarVideo.play().catch(() => {});
    }
  }

  function toggleArNarration(cfg) {
    if (!cfg) return;
    if (!arInfoAudio || !arInfoAudio.src) {
      playArNarration(cfg);
      return;
    }
    if (arInfoAudio.ended || (arInfoAudio.duration > 0 && arInfoAudio.currentTime >= arInfoAudio.duration - 0.05)) {
      playArNarration(cfg);
      return;
    }
    if (arInfoAudio.paused) {
      if (getIsMuted && getIsMuted()) return;
      arInfoAudio.play().then(() => {
        if (syncMusicDucking) syncMusicDucking();
      }).catch(() => {});
      if (avatarVideo) {
        avatarVideo.muted = true;
        avatarVideo.loop = true;
        avatarVideo.play().catch(() => {});
      }
    } else {
      try { arInfoAudio.pause(); } catch (e) {}
      if (avatarVideo && !avatarVideo.paused) {
        try { avatarVideo.pause(); } catch (e) {}
      }
      if (syncMusicDucking) syncMusicDucking();
    }
  }

  function toggleArSceneVideo() {
    if (!sceneVideoEl) return;
    if (sceneVideoEl.ended || (sceneVideoEl.duration > 0 && sceneVideoEl.currentTime >= sceneVideoEl.duration - 0.05)) {
      sceneVideoEl.currentTime = 0;
      sceneVideoEl.play().catch(() => {});
      if (syncMusicDucking) syncMusicDucking();
      return;
    }
    if (sceneVideoEl.paused) {
      sceneVideoEl.play().catch(() => {});
    } else {
      try { sceneVideoEl.pause(); } catch (e) {}
    }
    if (syncMusicDucking) syncMusicDucking();
  }

  function setMarkerViewMode(targetName, mode) {
    const anchor = anchorGroups[targetName];
    if (!anchor || !anchor.userData) return;
    const ud = anchor.userData;
    ud.viewMode = mode;

    if (mode === 'icon') {
      stopArSceneVideo();
      stopArNarration();
      if (ud.infoIconMesh) ud.infoIconMesh.visible = true;
      if (ud.mascotMesh) ud.mascotMesh.visible = false;
      if (ud.cardMesh) ud.cardMesh.visible = false;
    } else if (mode === 'card') {
      stopArSceneVideo();
      if (ud.infoIconMesh) ud.infoIconMesh.visible = false;
      if (ud.mascotMesh) ud.mascotMesh.visible = true;
      if (ud.cardMesh) ud.cardMesh.visible = true;
    } else if (mode === 'video') {
      if (ud.infoIconMesh) ud.infoIconMesh.visible = false;
      if (ud.mascotMesh) ud.mascotMesh.visible = false;
      if (ud.cardMesh) ud.cardMesh.visible = false;
    }
  }

  function buildTargetAnchorGroup(key, cfg) {
    const group = new THREE.Group();
    group.visible = false;

    // Coplanar, perfectly frontal HUD container (1x for info icon, 1.5x for contentGroup)
    const hudPlane = new THREE.Group();
    hudPlane.position.set(0, 0, 0.03);
    hudPlane.rotation.set(0, 0, 0);

    const contentGroup = new THREE.Group();
    contentGroup.scale.set(1.5, 1.5, 1.5);
    hudPlane.add(contentGroup);

    // Chest marker: displays the Starway Chest (true 9:16 aspect ratio) + glowing light spot
    if (cfg && cfg.isChest) {
      const chestH = 0.56;
      const chestW = chestH * (1512 / 2688);
      const chestGlowMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.68, 0.68),
        new THREE.MeshBasicMaterial({
          map: getChestGlowTexture(),
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      chestGlowMesh.position.set(0, 0, 0.005);
      chestGlowMesh.renderOrder = 1;
      contentGroup.add(chestGlowMesh);

      let chestMesh = null;
      const cTex = getChestTexture((aspect) => {
        if (chestMesh && aspect > 0) {
          chestMesh.scale.x = (chestH * aspect) / chestW;
        }
      });
      chestMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(chestW, chestH),
        new THREE.MeshBasicMaterial({
          map: cTex,
          transparent: true,
          opacity: 0.98,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      chestMesh.position.set(0, 0, 0.02);
      chestMesh.renderOrder = 2;
      contentGroup.add(chestMesh);

      group.add(hudPlane);
      group.userData = { key, cfg, hudPlane, contentGroup, chestMesh, chestGlowMesh, viewMode: 'chest' };
      return group;
    }

    // 0. Holographic "i" Info Icon (stays at 1x original size)
    let infoIconMesh = null;
    if (getInfoIconTexture) {
      const iconTex = getInfoIconTexture();
      infoIconMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.28, 0.28),
        new THREE.MeshBasicMaterial({
          map: iconTex,
          transparent: true,
          opacity: 0.96,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      infoIconMesh.position.set(0, 0, 0.01);
      infoIconMesh.visible = true;
      hudPlane.add(infoIconMesh);
    }

    // 1. Lounis hologram bust panel (exact 360° virtual tour ratio inside 1.5x contentGroup)
    const mTex = ensureMascotTexture();
    const mascotMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.30, 0.30),
      new THREE.MeshBasicMaterial({
        map: mTex,
        transparent: true,
        opacity: 0.98,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    mascotMesh.position.set(-0.355, 0, 0);
    mascotMesh.rotation.set(0, 0, 0);
    mascotMesh.visible = false;
    contentGroup.add(mascotMesh);

    // 2. Info HUD Card (right side inside 1.5x contentGroup)
    const cardTex = buildCardTexture(cfg);
    const ch = (cardTex.userData && cardTex.userData.canvasHeight) || 560;
    const cardW = 0.72;
    const cardH = cardW * (ch / 1024);
    const cardMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(cardW, cardH),
      new THREE.MeshBasicMaterial({
        map: cardTex,
        transparent: true,
        opacity: 0.98,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    cardMesh.position.set(0.175, 0, 0);
    cardMesh.rotation.set(0, 0, 0);
    cardMesh.visible = false;
    contentGroup.add(cardMesh);

    group.add(hudPlane);
    group.userData = { key, cfg, hudPlane, contentGroup, infoIconMesh, cardMesh, mascotMesh, viewMode: 'icon' };
    return group;
  }

  async function loadTargetData() {
    if (targetDataCache) return targetDataCache;
    const loaded = await Promise.all(
      TARGET_KEYS.map(async (key) => {
        const res = await fetch(`assets/ar-targets/${key}.json`);
        if (!res.ok) throw new Error(`Failed to load target ${key}.json`);
        return res.json();
      })
    );
    targetDataCache = loaded;
    return targetDataCache;
  }

  function handleCanvasTap(e) {
    if (!isRunning || !window.XR8 || !XR8.Threejs) return;
    const visibleAnchors = Object.values(anchorGroups).filter((g) => g && g.visible);
    if (!visibleAnchors.length) return;

    const sceneObj = XR8.Threejs.xrScene();
    const camera = sceneObj && sceneObj.camera;
    if (!camera) return;

    const rect = arCanvas.getBoundingClientRect();
    const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    camera.updateMatrixWorld(true);
    visibleAnchors.forEach((a) => a.updateMatrixWorld(true));

    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);

    // Check interactive objects across all currently visible markers
    for (const anchor of visibleAnchors) {
      const targetName = anchor.userData && anchor.userData.key;
      const viewMode = (anchor.userData && anchor.userData.viewMode) || 'icon';
      const cardMesh = anchor.userData && anchor.userData.cardMesh;
      const mascotMesh = anchor.userData && anchor.userData.mascotMesh;
      const infoIconMesh = anchor.userData && anchor.userData.infoIconMesh;
      const chestMesh = anchor.userData && anchor.userData.chestMesh;

      if (viewMode === 'chest' && chestMesh && chestMesh.visible) {
        if (raycaster.intersectObject(chestMesh, false).length) {
          stopArNarration();
          if (triggerHaptic) triggerHaptic(40);
          if (playHoloClick) playHoloClick('high');
          if (openChestModal) openChestModal();
          return;
        }
      } else if (viewMode === 'icon' && infoIconMesh && infoIconMesh.visible) {
        if (raycaster.intersectObject(infoIconMesh, false).length) {
          activeTargetName = targetName;
          const cfg = anchor.userData.cfg;
          if (cardMesh && cardMesh.material && cfg) {
            if (cardMesh.material.map) cardMesh.material.map.dispose();
            const newTex = buildCardTexture(cfg);
            cardMesh.material.map = newTex;
            cardMesh.material.needsUpdate = true;
          }
          setMarkerViewMode(targetName, 'card');
          updateMascotFrame();
          if (getSfxEnabled && getSfxEnabled() && playHoloOpen) playHoloOpen();
          if (triggerHaptic) triggerHaptic(35);
          playArNarration(cfg);
          return;
        }
      } else if (viewMode === 'video' && videoHudGroup && videoHudGroup.visible && videoHudActiveTarget === targetName) {
        const frameMesh = videoHudGroup.userData && videoHudGroup.userData.frameMesh;
        const videoMesh = videoHudGroup.userData && videoHudGroup.userData.videoMesh;
        const hudTargets = [videoMesh, frameMesh].filter(Boolean);
        const vHits = hudTargets.length ? raycaster.intersectObjects(hudTargets, false) : [];
        if (vHits.length) {
          const hit = vHits[0];
          if (hit.object === frameMesh && hit.uv) {
            const uv = hit.uv;
            const ud = videoHudTex && videoHudTex.userData;
            if (ud && ud.fsBtnUV && uv.x >= ud.fsBtnUV.uMin && uv.x <= ud.fsBtnUV.uMax && uv.y >= ud.fsBtnUV.vMin && uv.y <= ud.fsBtnUV.vMax) {
              if (triggerHaptic) triggerHaptic(25);
              if (playHoloClick) playHoloClick('high');
              if (openSceneVideoFullscreen) openSceneVideoFullscreen();
              return;
            }
            if (ud && ud.closeBtnUV && uv.x >= ud.closeBtnUV.uMin && uv.x <= ud.closeBtnUV.uMax && uv.y >= ud.closeBtnUV.vMin && uv.y <= ud.closeBtnUV.vMax) {
              if (triggerHaptic) triggerHaptic(20);
              if (playHoloClose) playHoloClose();
              setMarkerViewMode(targetName, 'icon');
              return;
            }
          }
          if (triggerHaptic) triggerHaptic(18);
          if (playHoloClick) playHoloClick('standard');
          toggleArSceneVideo();
          return;
        }
      } else if (viewMode === 'card') {
        const cardTargets = [cardMesh, mascotMesh].filter((m) => m && m.visible);
        const hits = cardTargets.length ? raycaster.intersectObjects(cardTargets, false) : [];
        if (hits.length) {
          const hit = hits[0];
          if (hit.object === cardMesh && hit.uv) {
            const uv = hit.uv;
            const btnUV = cardMesh.material && cardMesh.material.map && cardMesh.material.map.userData && cardMesh.material.map.userData.btnUV;
            if (btnUV && uv.x >= btnUV.uMin && uv.x <= btnUV.uMax && uv.y >= btnUV.vMin && uv.y <= btnUV.vMax) {
              const cfg = anchor.userData.cfg;
              if (triggerHaptic) triggerHaptic(30);
              if (playHoloClick) playHoloClick('high');
              setMarkerViewMode(targetName, 'video');
              openArSceneVideoHud(targetName, cfg);
              return;
            }
          }
          if (triggerHaptic) triggerHaptic(18);
          if (playHoloClick) playHoloClick('standard');
          toggleArNarration(anchor.userData.cfg);
          return;
        }
      }
    }

    // Clicked outside any open HUD: close open card/video HUDs and show their info icon again
    let closedAny = false;
    visibleAnchors.forEach((anchor) => {
      const targetName = anchor.userData && anchor.userData.key;
      const viewMode = anchor.userData && anchor.userData.viewMode;
      if (viewMode === 'card' || viewMode === 'video') {
        setMarkerViewMode(targetName, 'icon');
        closedAny = true;
      }
    });
    if (closedAny) {
      if (triggerHaptic) triggerHaptic(20);
      if (playHoloClose) playHoloClose();
    }
  }

  function installPipeline(imageTargetData) {
    if (pipelineInstalled || !window.XR8) return;
    pipelineInstalled = true;

    XR8.XrController.configure({
      imageTargetData,
      disableWorldTracking: true
    });

    const onImageFound = ({ detail }) => {
      if (!detail || !detail.name || !anchorGroups[detail.name]) return;
      const anchor = anchorGroups[detail.name];
      anchor.position.set(detail.position.x, detail.position.y, detail.position.z);
      anchor.quaternion.set(detail.rotation.x, detail.rotation.y, detail.rotation.z, detail.rotation.w);
      anchor.scale.set(detail.scale, detail.scale, detail.scale);
      anchor.visible = true;
      trackedTargets.set(detail.name, {
        position: anchor.position.clone(),
        rotation: anchor.quaternion.clone(),
        scale: detail.scale
      });

      setMarkerViewMode(detail.name, detail.name === 'chest' ? 'chest' : 'icon');
      activeTargetName = detail.name;

      const cfg = anchor.userData ? anchor.userData.cfg : null;
      if (statusEl && cfg && cfg.i18n) {
        const lang = getLang ? getLang() : 'fr';
        const content = cfg.i18n[lang] || cfg.i18n.fr;
        statusEl.textContent = content.title || detail.name;
      }

      if (detail.name !== 'chest') {
        scannedMarkers.add(detail.name);
        if (scannedMarkers.size >= 3 && !hasNotifiedThreeMarkers) {
          hasNotifiedThreeMarkers = true;
          if (onThreeMarkersScanned) onThreeMarkersScanned();
        }
      }
    };

    const onImageUpdated = ({ detail }) => {
      if (!detail || !detail.name || !anchorGroups[detail.name]) return;
      const anchor = anchorGroups[detail.name];
      anchor.position.set(detail.position.x, detail.position.y, detail.position.z);
      anchor.quaternion.set(detail.rotation.x, detail.rotation.y, detail.rotation.z, detail.rotation.w);
      anchor.scale.set(detail.scale, detail.scale, detail.scale);
      anchor.visible = true;
    };

    const onImageLost = ({ detail }) => {
      if (!detail || !detail.name || !anchorGroups[detail.name]) return;
      const anchor = anchorGroups[detail.name];
      trackedTargets.delete(detail.name);
      anchor.visible = false;
      setMarkerViewMode(detail.name, detail.name === 'chest' ? 'chest' : 'icon');
      if (activeTargetName === detail.name) {
        const nextAnchor = Object.values(anchorGroups).find((g) => g && g.visible);
        if (nextAnchor && nextAnchor.userData) {
          activeTargetName = nextAnchor.userData.key;
          const cfg = nextAnchor.userData.cfg;
          if (statusEl && cfg && cfg.i18n) {
            const lang = getLang ? getLang() : 'fr';
            const content = cfg.i18n[lang] || cfg.i18n.fr;
            statusEl.textContent = content.title || activeTargetName;
          }
        } else {
          activeTargetName = null;
          if (statusEl) {
            statusEl.textContent = 'Pointez la caméra vers un marqueur A4 Starway';
          }
        }
      }
    };

    XR8.addCameraPipelineModules([
      XR8.GlTextureRenderer.pipelineModule(),
      XR8.Threejs.pipelineModule(),
      XR8.XrController.pipelineModule(),
      {
        name: 'starway-onsite-ar',
        onStart: () => {
          syncCanvasSize();
          const { scene } = XR8.Threejs.xrScene();
          TARGET_KEYS.forEach((key) => {
            if (anchorGroups[key]) return;
            const cfg = getConfigByTargetKey(key);
            if (!cfg) return;
            const grp = buildTargetAnchorGroup(key, cfg);
            anchorGroups[key] = grp;
            scene.add(grp);
          });
        },
        onUpdate: () => {
          syncCanvasSize();
          const t = performance.now() * 0.0045;
          Object.values(anchorGroups).forEach((grp) => {
            if (!grp || !grp.visible || !grp.userData) return;
            const ud = grp.userData;
            if (ud.viewMode === 'icon' && ud.infoIconMesh) {
              const pulse = 1 + Math.sin(performance.now() * 0.005) * 0.06;
              ud.infoIconMesh.scale.set(pulse, pulse, 1);
            } else if (ud.viewMode === 'chest' && ud.chestMesh) {
              const pulse = 1 + Math.sin(t) * 0.05;
              ud.chestMesh.scale.set(pulse, pulse, 1);
              if (ud.chestGlowMesh) {
                const gPulse = 1 + Math.sin(t * 0.85) * 0.14;
                ud.chestGlowMesh.scale.set(gPulse, gPulse, 1);
                ud.chestGlowMesh.material.opacity = 0.72 + Math.sin(t * 1.1) * 0.22;
              }
            } else if (ud.viewMode === 'card') {
              updateMascotFrame();
            }
          });
          if (videoHudGroup && videoHudGroup.visible && sceneVideoEl) {
            const pMesh = videoHudGroup.userData.progressMesh;
            const progW = videoHudGroup.userData.progW || 0.9;
            if (pMesh && sceneVideoEl.duration > 0) {
              const frac = Math.min(1, Math.max(0.01, sceneVideoEl.currentTime / sceneVideoEl.duration));
              pMesh.scale.x = frac;
              pMesh.position.x = -progW * 0.5 * (1 - frac);
            }
          }
        },
        onException: (err) => {
          console.error('[Starway AR]', err);
          if (statusEl) {
            statusEl.textContent = 'Accès à la caméra refusé ou indisponible.';
          }
        },
        listeners: [
          { event: 'reality.imagefound', process: onImageFound },
          { event: 'reality.imageupdated', process: onImageUpdated },
          { event: 'reality.imagelost', process: onImageLost }
        ]
      }
    ]);

    if (arCanvas) {
      arCanvas.addEventListener('pointerdown', handleCanvasTap);
    }
  }

  function waitForXR8(timeoutMs = 12000) {
    if (window.XR8) return Promise.resolve(window.XR8);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('XR8 load timeout')), timeoutMs);
      window.addEventListener('xrloaded', () => {
        clearTimeout(timer);
        resolve(window.XR8);
      }, { once: true });
    });
  }

  async function start() {
    if (isRunning || !arCanvas) return;
    isRunning = true;
    try {
      const [xr8, imageTargetData] = await Promise.all([waitForXR8(), loadTargetData()]);
      if (!isRunning) return;
      syncCanvasSize();
      if (!canvasResizeObserver && typeof ResizeObserver !== 'undefined' && arCanvas.parentElement) {
        canvasResizeObserver = new ResizeObserver(() => syncCanvasSize());
        canvasResizeObserver.observe(arCanvas.parentElement);
      }
      installPipeline(imageTargetData);
      if (statusEl) {
        statusEl.textContent = 'Pointez la caméra vers un marqueur A4 Starway';
      }
      xr8.run({
        canvas: arCanvas,
        allowedDevices: xr8.XrConfig.device().ANY
      });
    } catch (err) {
      console.error('[Starway AR start]', err);
      isRunning = false;
      if (statusEl) {
        statusEl.textContent = 'Accès à la caméra refusé ou indisponible.';
      }
    }
  }

  function stop() {
    if (!isRunning) return;
    isRunning = false;
    activeTargetName = null;
    trackedTargets.clear();
    if (pointerEl) pointerEl.classList.remove('is-locked');
    stopArSceneVideo();
    stopArNarration();
    Object.values(anchorGroups).forEach((grp) => {
      if (grp) grp.visible = false;
    });
    if (window.XR8 && typeof XR8.stop === 'function') {
      try { XR8.stop(); } catch (e) {}
    }
  }

  return { start, stop };
}
