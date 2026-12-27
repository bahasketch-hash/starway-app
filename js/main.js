import { TRANSLATIONS } from './i18n.js';
import { createChromaKeyRenderer } from './chroma-key.js';
import { createOnSiteArController } from './ar-onsite.js';
import {
  NAV_ARROW_CONFIG,
  SCENE_DEFAULT_YAW,
  INFO_HOTSPOT_CONFIG,
  INFO_SCENE_VIDEOS,
  GUIDE_HUD_TEXTS,
  PANORAMA_360_IMAGES,
  PANORAMA_360_NIGHT_IMAGES
} from './scenes-config.js';
const video = document.getElementById('cinematicVideo');
    const loopVideo = document.getElementById('cinematicLoopVideo');
    const tourLoadingBar = document.getElementById('tourLoadingBar');
    const tourLoadingFill = document.getElementById('tourLoadingFill');
    const bgMusic = document.getElementById('bgMusic');
    const splashScreen = document.getElementById('splashScreen');
    const tourActions = document.getElementById('tourActions');
    const leftContrastOverlay = document.getElementById('leftContrastOverlay');
    const btnVirtuelle = document.getElementById('btnVirtuelle');
    const btnReelle = document.getElementById('btnReelle');
    const toolbar = document.getElementById('toolbar');
    const toggleSoundBtn = document.getElementById('toggleSoundBtn');
    const soundIcon = document.getElementById('soundIcon');
    const soundLabel = document.getElementById('soundLabel');
    const toggleModeBtn = document.getElementById('toggleModeBtn');
    const modeLabel = document.getElementById('modeLabel');

    // Virtual Visit Map Elements & Top HUD
    const mapScreen = document.getElementById('mapScreen');
    const mapViewport = document.getElementById('mapViewport');
    const mapLayerStack = document.getElementById('mapLayerStack');
    const mapImageLight = document.getElementById('mapImageLight');
    const mapImageNight = document.getElementById('mapImageNight');
    const mapBackBtn = document.getElementById('mapBackBtn');
    const mapHomeBtn = document.getElementById('mapHomeBtn');
    const mapThemeSwitch = document.getElementById('mapThemeSwitch');
    const mapSoundBtn = document.getElementById('mapSoundBtn');
    const mapSoundIcon = document.getElementById('mapSoundIcon');
    const mapSettingsBtn = document.getElementById('mapSettingsBtn');
    const mapPinsContainer = document.getElementById('mapPinsContainer');
    const mapDialogBox = document.getElementById('mapDialogBox');
    const mapDialogDismissBtn = document.getElementById('mapDialogDismissBtn');
    const mapDialogVoiceBtn = document.getElementById('mapDialogVoiceBtn');
    const mapHelpBtn = document.getElementById('mapHelpBtn');
    const mapAvatarClickZone = document.getElementById('mapAvatarClickZone');
    const mapAvatarVideo = document.getElementById('mapAvatarVideo');
    const mapAvatarCanvas = document.getElementById('mapAvatarCanvas');

    let mapAvatarRafId = null;
    let mapAvatarChromaRenderer = null;

    function initMapAvatarChroma() {
      if (mapAvatarChromaRenderer || !mapAvatarCanvas || !mapAvatarVideo) return mapAvatarChromaRenderer;

      const gl = mapAvatarCanvas.getContext('webgl', { alpha: true, premultipliedAlpha: false })
              || mapAvatarCanvas.getContext('experimental-webgl', { alpha: true, premultipliedAlpha: false });

      if (gl) {
        const vsSrc = `
          attribute vec2 a_pos;
          attribute vec2 a_uv;
          varying vec2 v_uv;
          void main() {
            gl_Position = vec4(a_pos, 0.0, 1.0);
            v_uv = a_uv;
          }
        `;
        const fsSrc = `
          precision mediump float;
          uniform sampler2D u_tex;
          uniform vec4 u_crop;
          varying vec2 v_uv;
          void main() {
            vec2 uv = vec2(mix(u_crop.x, u_crop.z, v_uv.x), mix(u_crop.y, u_crop.w, v_uv.y));
            vec4 col = texture2D(u_tex, uv);
            float maxRB = max(col.r, col.b);
            float greenness = col.g - maxRB;
            float keyMask = smoothstep(0.05, 0.17, greenness) * smoothstep(0.12, 0.25, col.g);
            float alpha = 1.0 - keyMask;
            float spill = smoothstep(0.0, 0.14, greenness);
            col.g = mix(col.g, min(col.g, maxRB * 0.96 + 0.02), spill);
            gl_FragColor = vec4(col.rgb * alpha, alpha);
          }
        `;

        const compile = (type, src) => {
          const s = gl.createShader(type);
          gl.shaderSource(s, src);
          gl.compileShader(s);
          return s;
        };

        const prog = gl.createProgram();
        gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSrc));
        gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSrc));
        gl.linkProgram(prog);
        gl.useProgram(prog);

        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
          -1, -1, 0, 1,
           1, -1, 1, 1,
          -1,  1, 0, 0,
           1,  1, 1, 0
        ]), gl.STATIC_DRAW);

        const aPos = gl.getAttribLocation(prog, 'a_pos');
        const aUv = gl.getAttribLocation(prog, 'a_uv');
        gl.enableVertexAttribArray(aPos);
        gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 16, 0);
        gl.enableVertexAttribArray(aUv);
        gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 16, 8);

        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

        const uCrop = gl.getUniformLocation(prog, 'u_crop');
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

        mapAvatarChromaRenderer = () => {
          if (mapAvatarVideo.readyState < 2) return;
          const vw = mapAvatarVideo.videoWidth || 1;
          const vh = mapAvatarVideo.videoHeight || 1;
          let u0 = 0, v0 = 0, u1 = 1, v1 = 1;
          if (vw > vh) {
            const span = vh / vw;
            u0 = 0.5 - span * 0.5;
            u1 = 0.5 + span * 0.5;
          } else if (vh > vw) {
            const span = vw / vh;
            v0 = (1.0 - span) * 0.18;
            v1 = v0 + span;
          }
          gl.viewport(0, 0, mapAvatarCanvas.width, mapAvatarCanvas.height);
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.uniform4f(uCrop, u0, v0, u1, v1);
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mapAvatarVideo);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        };
      } else {
        const ctx = mapAvatarCanvas.getContext('2d', { willReadFrequently: true });
        if (ctx) {
          mapAvatarChromaRenderer = () => {
            if (mapAvatarVideo.readyState < 2) return;
            const w = mapAvatarCanvas.width;
            const h = mapAvatarCanvas.height;
            const vw = mapAvatarVideo.videoWidth || w;
            const vh = mapAvatarVideo.videoHeight || h;
            let sx = 0, sy = 0, sw = vw, sh = vh;
            if (vw > vh) {
              sw = vh;
              sx = (vw - sw) * 0.5;
            } else if (vh > vw) {
              sh = vw;
              sy = (vh - sh) * 0.18;
            }
            ctx.clearRect(0, 0, w, h);
            ctx.drawImage(mapAvatarVideo, sx, sy, sw, sh, 0, 0, w, h);
            const img = ctx.getImageData(0, 0, w, h);
            const d = img.data;
            for (let i = 0; i < d.length; i += 4) {
              const r = d[i], g = d[i + 1], b = d[i + 2];
              const maxRB = r > b ? r : b;
              const diff = g - maxRB;
              if (g > 35 && diff > 14) {
                const t = Math.min(1, (diff - 14) / 30);
                d[i + 3] = Math.round(d[i + 3] * (1 - t));
                if (g > maxRB) d[i + 1] = Math.round(g - (g - maxRB) * t);
              }
            }
            ctx.putImageData(img, 0, 0);
          };
        }
      }
      return mapAvatarChromaRenderer;
    }

    let mapAvatarVfcId = null;

    function startMapAvatarChromaLoop() {
      initMapAvatarChroma();
      if (mapAvatarRafId !== null || mapAvatarVfcId !== null) return;
      if (mapAvatarVideo && typeof mapAvatarVideo.requestVideoFrameCallback === 'function') {
        const vfcTick = () => {
          mapAvatarVfcId = null;
          if (mapAvatarChromaRenderer) mapAvatarChromaRenderer();
          if (mapAvatarVideo && !mapAvatarVideo.paused && !mapAvatarVideo.ended) {
            mapAvatarVfcId = mapAvatarVideo.requestVideoFrameCallback(vfcTick);
          }
        };
        if (mapAvatarChromaRenderer) mapAvatarChromaRenderer();
        mapAvatarVfcId = mapAvatarVideo.requestVideoFrameCallback(vfcTick);
        return;
      }
      const tick = () => {
        if (mapAvatarChromaRenderer) mapAvatarChromaRenderer();
        if (mapAvatarVideo && !mapAvatarVideo.paused && !mapAvatarVideo.ended) {
          mapAvatarRafId = requestAnimationFrame(tick);
        } else {
          mapAvatarRafId = null;
        }
      };
      mapAvatarRafId = requestAnimationFrame(tick);
    }

    function stopMapAvatarChromaLoop() {
      if (mapAvatarRafId !== null) {
        cancelAnimationFrame(mapAvatarRafId);
        mapAvatarRafId = null;
      }
      if (mapAvatarVfcId !== null && mapAvatarVideo && typeof mapAvatarVideo.cancelVideoFrameCallback === 'function') {
        mapAvatarVideo.cancelVideoFrameCallback(mapAvatarVfcId);
        mapAvatarVfcId = null;
      }
    }

    let isVoiceReadingEnabled = true;
    let mapVoiceUtterance = null;

    // Holographic Settings Modal Elements
    const holoSettingsModal = document.getElementById('holoSettingsModal');
    const holoSettingsClose = document.getElementById('holoSettingsClose');
    const musicVolSlider = document.getElementById('musicVolSlider');
    const musicVolVal = document.getElementById('musicVolVal');
    const sfxToggleBtn = document.getElementById('sfxToggleBtn');
    const settingsModeBtn = document.getElementById('settingsModeBtn');
    const settingsModeLabel = document.getElementById('settingsModeLabel');

    let isPureFullscreen = false;
    let hasStarted = false;
    let activityTimeout;
    let isMuted = false;
    let sfxEnabled = true;
    let sfxVolume = 0.85; // Initial 85% matching SVG knob
    let musicVolume = 0.64; // Initial 64% matching SVG knob
    let isVibrationEnabled = true;

    function triggerHaptic(pattern = 25) {
      if (isVibrationEnabled && typeof navigator !== 'undefined' && navigator.vibrate) {
        try { navigator.vibrate(pattern); } catch (e) {}
      }
    }

    // =========================================
    // PROCEDURAL HOLOGRAPHIC SOUND ENGINE (WEB AUDIO API)
    // Rich multi-layer sci-fi hologram audio
    // =========================================
    let sharedAudioCtx = null;
    function getAudioContext() {
      if (!sharedAudioCtx) {
        const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
        if (AudioCtxClass) {
          sharedAudioCtx = new AudioCtxClass();
        }
      }
      if (sharedAudioCtx && sharedAudioCtx.state === 'suspended') {
        sharedAudioCtx.resume().catch(() => {});
      }
      return sharedAudioCtx;
    }

    // Preloaded Game SFX Audio Pool (Chest, Navigation, Hologram)
    const GAME_SFX_ASSETS = [
      'assets/audio/chest-found.mp3',
      'assets/audio/chest-open.mp3',
      'assets/audio/step-whoosh.mp3',
      'assets/audio/teleport-beam.mp3',
      'assets/audio/enter-building.mp3'
    ];
    const sfxAudioCache = {};

    function preloadSfxAsset(src) {
      return new Promise((resolve) => {
        if (sfxAudioCache[src]) {
          resolve();
          return;
        }
        const audio = new Audio();
        audio.preload = 'auto';
        let settled = false;
        const done = () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          sfxAudioCache[src] = audio;
          resolve();
        };
        const timer = setTimeout(done, 3000);
        audio.addEventListener('canplaythrough', done, { once: true });
        audio.addEventListener('error', done, { once: true });
        audio.src = encodeURI(src);
        try { audio.load(); } catch (e) { done(); }
      });
    }

    function playGameSfx(src, volumeScale = 1.0) {
      if (!sfxEnabled || isMuted) return;
      try {
        const base = sfxAudioCache[src] || new Audio(encodeURI(src));
        const inst = base.cloneNode ? base.cloneNode(true) : new Audio(encodeURI(src));
        inst.volume = Math.max(0, Math.min(1, sfxVolume * volumeScale));
        const p = inst.play();
        if (p !== undefined) p.catch(() => {});
      } catch (e) {}
    }

    // Hologram Projection Open / Close SFX
    function playHoloOpen() {
      playHoloClick('high');
    }
    function playHoloClose() {
      playHoloClick('toggle');
    }
    function playHoloClick(preset = 'standard') {
      if (!sfxEnabled || isMuted) return;
      const ctx = getAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.18 * sfxVolume, now);
      masterGain.connect(ctx.destination);

      const snapOsc = ctx.createOscillator();
      const snapGain = ctx.createGain();
      const snapFilter = ctx.createBiquadFilter();
      snapFilter.type = 'highpass';
      snapFilter.frequency.setValueAtTime(2400, now);
      snapOsc.type = 'triangle';
      snapOsc.frequency.setValueAtTime(3200, now);
      snapOsc.frequency.exponentialRampToValueAtTime(800, now + 0.025);
      snapGain.gain.setValueAtTime(0.25, now);
      snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
      snapOsc.connect(snapFilter);
      snapFilter.connect(snapGain);
      snapGain.connect(masterGain);
      snapOsc.start(now);
      snapOsc.stop(now + 0.025);

      const carrier = ctx.createOscillator();
      const carrierGain = ctx.createGain();
      const bandpass = ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.Q.setValueAtTime(4.0, now);

      let startFreq = 1600, endFreq = 2600, duration = 0.09;
      if (preset === 'high') {
        startFreq = 2100; endFreq = 3400; duration = 0.08;
      } else if (preset === 'toggle') {
        startFreq = 1400; endFreq = 2200; duration = 0.07;
      }

      carrier.type = 'sine';
      carrier.frequency.setValueAtTime(startFreq, now);
      carrier.frequency.exponentialRampToValueAtTime(endFreq, now + duration * 0.7);
      carrier.frequency.exponentialRampToValueAtTime(endFreq * 0.8, now + duration);
      bandpass.frequency.setValueAtTime(startFreq * 1.2, now);
      bandpass.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
      carrierGain.gain.setValueAtTime(0.14, now);
      carrierGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      carrier.connect(bandpass);
      bandpass.connect(carrierGain);
      carrierGain.connect(masterGain);
      carrier.start(now);
      carrier.stop(now + duration);
    }

    // Hologram Proximity Hover: Gentle crystal shimmer (35ms)
    function playHoloHover() {
      if (!sfxEnabled || isMuted) return;
      const ctx = getAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(2400, now);
      osc.frequency.exponentialRampToValueAtTime(3200, now + 0.035);

      gain.gain.setValueAtTime(0.03, now);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.035);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.035);
    }



    // Holographic Day/Night Polarity Shift
    function playHoloSwitch(isNight) {
      if (!sfxEnabled || isMuted) return;
      const ctx = getAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      if (isNight) {
        // Deep resonance night transition
        osc.frequency.setValueAtTime(1400, now);
        osc.frequency.exponentialRampToValueAtTime(750, now + 0.1);
      } else {
        // Crisp sunbeam day transition
        osc.frequency.setValueAtTime(950, now);
        osc.frequency.exponentialRampToValueAtTime(1900, now + 0.1);
      }

      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.1);
    }

    // Map Pin Tactical Ping: Target Lock vs Access Denied
    function playHoloPin(isUnlocked) {
      if (!sfxEnabled || isMuted) return;
      const ctx = getAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      if (isUnlocked) {
        // Active site: High-tech radar lock-on chime
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1200, now);
        osc.frequency.exponentialRampToValueAtTime(2400, now + 0.08);
        osc.frequency.exponentialRampToValueAtTime(2000, now + 0.18);

        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.18);
      } else {
        // Locked site: Imperial forcefield deflection buzz
        [320, 240].forEach((freq) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          const filter = ctx.createBiquadFilter();

          filter.type = 'bandpass';
          filter.frequency.setValueAtTime(450, now);

          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(freq, now);

          gain.gain.setValueAtTime(0.12 * sfxVolume, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

          osc.connect(filter);
          filter.connect(gain);
          gain.connect(ctx.destination);

          osc.start(now);
          osc.stop(now + 0.14);
        });
      }
    }

    // Seamless handoff from intro cinematic to denoised native-looping clip at 25.000s
    const LOOP_KEYFRAME_TIME = 25.0;
    let isLoopVideoActive = false;

    function activateLoopVideo() {
      if (isLoopVideoActive) return;
      isLoopVideoActive = true;
      if (loopVideo) {
        loopVideo.muted = true;
        try { loopVideo.currentTime = 0; } catch (e) {}
        const p = loopVideo.play();
        if (p !== undefined) p.catch(() => {});
        loopVideo.classList.add('is-active');
      }
      if (video && !video.paused) {
        video.pause();
      }
    }

    function pauseActiveSplashVideo() {
      const target = isLoopVideoActive && loopVideo ? loopVideo : video;
      if (target && !target.paused) {
        target.pause();
        return true;
      }
      return false;
    }

    function resumeActiveSplashVideo() {
      const target = isLoopVideoActive && loopVideo ? loopVideo : video;
      if (target && target.paused) {
        const p = target.play();
        if (p !== undefined) p.catch(() => {});
      }
    }

    // Monitor playback: show tour buttons at second 11 and hand off cleanly at 25.0s
    function checkVideoLoop() {
      if (!isLoopVideoActive && video.duration && !video.paused) {
        if (video.currentTime >= 11.0) {
          if (!tourActions.classList.contains('visible')) {
            tourActions.classList.add('visible');
            leftContrastOverlay.classList.add('visible');
          }
        } else {
          if (tourActions.classList.contains('visible')) {
            tourActions.classList.remove('visible');
            leftContrastOverlay.classList.remove('visible');
          }
        }

        if (video.currentTime >= LOOP_KEYFRAME_TIME) {
          activateLoopVideo();
          return;
        }
      }
      if (!isLoopVideoActive) {
        requestAnimationFrame(checkVideoLoop);
      }
    }
    requestAnimationFrame(checkVideoLoop);

    video.addEventListener('ended', () => {
      activateLoopVideo();
    });

    const hudHeaderText = document.getElementById('hudHeaderText');
    const hudDescText = document.getElementById('hudDescText');
    let defaultPromptText = "Choisir votre type de visite";

    let descVirtuelleText = "Visitez Tozeur, planète Tatooine à votre maison en 360°, visite immersive à la maison.";
    let descReelleText = "Si vous êtes sur le site (location), scannez le QR code situé sur les bâtiments et vivez l'expérience.";

    let activeDescIndex = 0; // 0 = Visite Réelle, 1 = Visite Virtuelle
    let descRotationTimer = null;

    function renderTourDescription(immediate = false) {
      if (!hudDescText) return;
      const nextText = activeDescIndex === 0 ? descReelleText : descVirtuelleText;
      if (immediate) {
        hudDescText.textContent = nextText;
        hudDescText.style.opacity = '1';
        return;
      }
      hudDescText.style.opacity = '0';
      setTimeout(() => {
        hudDescText.textContent = activeDescIndex === 0 ? descReelleText : descVirtuelleText;
        hudDescText.style.opacity = '1';
      }, 240);
    }

    function startTourDescriptionRotation() {
      if (descRotationTimer) clearInterval(descRotationTimer);
      descRotationTimer = setInterval(() => {
        activeDescIndex = activeDescIndex === 0 ? 1 : 0;
        renderTourDescription(false);
      }, 4000);
    }

    renderTourDescription(true);
    startTourDescriptionRotation();

    function updateTourDescription(text, selectedBtn, otherBtn) {
      activeDescIndex = selectedBtn === btnReelle ? 0 : 1;
      if (hudDescText) {
        hudDescText.style.opacity = '0';
        setTimeout(() => {
          hudDescText.textContent = text;
          hudDescText.style.opacity = '1';
        }, 140);
      }
      startTourDescriptionRotation();

      selectedBtn.classList.add('selected');
      otherBtn.classList.remove('selected');
    }

    function resetTourPrompt() {
      btnVirtuelle.classList.remove('selected');
      btnReelle.classList.remove('selected');
    }

    // Preload all core experience assets (maps, 28 day/night 360 panoramas, UI, & videos)
    let isPreloadingTour = false;
    let preloadedAssetsReady = false;
    let preloadPromise = null;
    let preloadProgressRatio = 0;
    const preloadListeners = new Set();

    function preloadImageAsset(src) {
      return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          if (typeof img.decode === 'function') {
            img.decode().catch(() => {}).finally(resolve);
          } else {
            resolve();
          }
        };
        img.onerror = resolve;
        img.src = encodeURI(src);
      });
    }

    function preloadPanoramaTexture(src) {
      if (typeof THREE === 'undefined') {
        return preloadImageAsset(src);
      }
      if (panoramaTextureCache[src]) {
        return Promise.resolve();
      }
      return new Promise((resolve) => {
        const loader = new THREE.TextureLoader();
        loader.load(
          encodeURI(src),
          (tex) => {
            tex.generateMipmaps = false;
            tex.minFilter = THREE.LinearFilter;
            panoramaTextureCache[src] = tex;
            resolve();
          },
          undefined,
          () => resolve()
        );
      });
    }

    function preloadVideoElement(el, fallbackSrc) {
      return new Promise((resolve) => {
        const target = el || document.createElement('video');
        if (!el && fallbackSrc) {
          target.preload = 'auto';
          target.muted = true;
          target.src = encodeURI(fallbackSrc);
        }
        if (target.readyState >= 4) {
          resolve();
          return;
        }
        let settled = false;
        const done = () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          target.removeEventListener('canplaythrough', done);
          target.removeEventListener('error', done);
          resolve();
        };
        const timer = setTimeout(done, 6000);
        target.addEventListener('canplaythrough', done, { once: true });
        target.addEventListener('error', done, { once: true });
        try { target.load(); } catch (e) { done(); }
      });
    }

    function preloadExperienceAssets(onProgress) {
      if (preloadedAssetsReady) {
        preloadProgressRatio = 1;
        if (onProgress) onProgress(1);
        return Promise.resolve();
      }
      if (onProgress) {
        preloadListeners.add(onProgress);
        onProgress(preloadProgressRatio);
      }
      if (preloadPromise) {
        return preloadPromise.finally(() => {
          if (onProgress) preloadListeners.delete(onProgress);
        });
      }

      const uiImages = [
        'tatooine light.webp',
        'tatooine night.webp',
        'lounis.webp',
        'scene 360/chest.webp',
        'scene 360/discount_coupon_cards_webp/discount_coupon_10_off.webp',
        'scene 360/discount_coupon_cards_webp/discount_coupon_20_off.webp',
        'scene 360/discount_coupon_cards_webp/discount_coupon_30_off.webp',
        'scene 360/discount_coupon_cards_webp/discount_coupon_40_off.webp',
        'scene 360/discount_coupon_cards_webp/discount_coupon_50_off.webp',
        'assets/ui/holo-panel-bg.webp',
        'assets/ui-frames/cta-corner-bracket.webp',
        'assets/ui-frames/frame-full.webp'
      ];
      const panoramaUrls = Array.from(new Set([
        ...Object.values(PANORAMA_360_IMAGES),
        ...Object.values(PANORAMA_360_NIGHT_IMAGES)
      ]));

      const tasks = [
        ...uiImages.map((src) => () => preloadImageAsset(src)),
        ...GAME_SFX_ASSETS.map((src) => () => preloadSfxAsset(src)),
        ...panoramaUrls.map((src) => () => preloadPanoramaTexture(src)),
        () => preloadVideoElement(mapAvatarVideo, 'lounios speakin welcome to tatooine.mp4'),
        () => preloadVideoElement(document.getElementById('viewer360ChestVideo'), 'scene 360/chest animation.mp4')
      ];

      const total = tasks.length;
      let completed = 0;
      let index = 0;
      const concurrency = 6;

      preloadPromise = new Promise((resolve) => {
        function next() {
          if (index >= total) {
            if (completed >= total) {
              preloadedAssetsReady = true;
              resolve();
            }
            return;
          }
          const task = tasks[index++];
          Promise.resolve(task()).finally(() => {
            completed++;
            preloadProgressRatio = completed / total;
            preloadListeners.forEach((cb) => cb(preloadProgressRatio));
            if (onProgress) onProgress(preloadProgressRatio);
            if (completed >= total) {
              preloadedAssetsReady = true;
              resolve();
            } else {
              next();
            }
          });
        }
        for (let i = 0; i < Math.min(concurrency, total); i++) {
          next();
        }
      });

      return preloadPromise;
    }

    function startTourWithPreload() {
      if (preloadedAssetsReady) {
        openMapScreen();
        return;
      }
      if (isPreloadingTour) return;
      isPreloadingTour = true;

      const initialPct = Math.max(4, Math.min(100, Math.round(preloadProgressRatio * 100)));
      if (tourLoadingFill) tourLoadingFill.style.width = initialPct + '%';
      if (tourLoadingBar) tourLoadingBar.classList.add('is-visible');

      preloadExperienceAssets((ratio) => {
        if (tourLoadingFill) {
          const pct = Math.max(4, Math.min(100, Math.round(ratio * 100)));
          tourLoadingFill.style.width = pct + '%';
        }
      }).then(() => {
        if (tourLoadingFill) tourLoadingFill.style.width = '100%';
        setTimeout(() => {
          if (tourLoadingBar) tourLoadingBar.classList.remove('is-visible');
          isPreloadingTour = false;
          openMapScreen();
        }, 180);
      });
    }

    // Clicking a button displays its description above in white
    btnVirtuelle.addEventListener('click', (e) => {
      triggerHaptic(35);
      e.stopPropagation();
      playHoloClick('standard');
      updateTourDescription(descVirtuelleText, btnVirtuelle, btnReelle);
      startTourWithPreload();
    });

    // =========================================
    // ON-SITE TOUR: 8TH WALL AR IMAGE TRACKING
    // =========================================
    const cameraScreen = document.getElementById('cameraScreen');
    const cameraVideoEl = document.getElementById('cameraVideoEl');
    const arCameraCanvas = document.getElementById('arCameraCanvas');
    const cameraBackBtn = document.getElementById('cameraBackBtn');
    const cameraStatusMsg = document.getElementById('cameraStatusMsg');
    let cameraStream = null;
    let isCameraOpen = false;
    let cameraScanRafId = null;
    let qrDetector = null;
    let isScanningQr = false;
    let cameraSaberNodes = null;
    let onSiteArController = null;

    function getOnSiteArController() {
      if (onSiteArController) return onSiteArController;
      onSiteArController = createOnSiteArController({
        arCanvas: arCameraCanvas,
        statusEl: cameraStatusMsg,
        pointerEl: document.getElementById('arCenterPointer'),
        avatarVideo: mapAvatarVideo,
        sceneVideoEl: viewer360SceneVideoEl,
        sceneVideosMap: INFO_SCENE_VIDEOS,
        getInfoIconTexture: getInfoHotspotTexture,
        buildCardTexture: build3DInfoCardTexture,
        openChestModal: openViewer360ChestModal,
        onThreeMarkersScanned: () => {
          if (!isChestQuestUnlocked && !isChestQuestCompleted) {
            isChestQuestUnlocked = true;
            if (mapFindChestBtn) mapFindChestBtn.hidden = false;
            if (arFindChestBtn) arFindChestBtn.hidden = false;
            if (!hasPromptedChestQuest) {
              hasPromptedChestQuest = true;
              openChestQuestModal('unlock');
            }
          }
        },
        playHoloOpen,
        playHoloClose,
        playHoloClick,
        openSceneVideoFullscreen,
        getLang: () => window.__STARWAY_LANG__ || 'fr',
        getIsMuted: () => isMuted,
        getSfxEnabled: () => sfxEnabled,
        syncMusicDucking,
        triggerHaptic
      });
      return onSiteArController;
    }

    function stopCameraSaberSound() {
      if (!cameraSaberNodes) return;
      const nodes = cameraSaberNodes;
      cameraSaberNodes = null;
      try {
        const ctx = nodes.ctx;
        const now = ctx.currentTime;
        nodes.master.gain.cancelScheduledValues(now);
        nodes.master.gain.setValueAtTime(nodes.master.gain.value, now);
        nodes.master.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
        setTimeout(() => {
          [nodes.oscA, nodes.oscB, nodes.humLfo, nodes.waveLfo].forEach((n) => {
            try { n.stop(); } catch (e) {}
            try { n.disconnect(); } catch (e) {}
          });
          try { nodes.master.disconnect(); } catch (e) {}
        }, 170);
      } catch (e) {}
    }

    function startCameraSaberSound() {
      stopCameraSaberSound();
      if (!sfxEnabled || isMuted) return;
      const ctx = getAudioContext();
      if (!ctx) return;

      try {
        const now = ctx.currentTime;
        const master = ctx.createGain();
        master.gain.setValueAtTime(0.0001, now);
        master.gain.exponentialRampToValueAtTime(Math.max(0.01, 0.16 * sfxVolume), now + 0.25);
        master.connect(ctx.destination);

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(340, now);
        filter.Q.setValueAtTime(3.2, now);
        filter.connect(master);

        const oscA = ctx.createOscillator();
        oscA.type = 'sawtooth';
        oscA.frequency.setValueAtTime(88, now);

        const oscB = ctx.createOscillator();
        oscB.type = 'triangle';
        oscB.frequency.setValueAtTime(91.5, now);

        const oscGain = ctx.createGain();
        oscGain.gain.setValueAtTime(0.55, now);
        oscA.connect(oscGain);
        oscB.connect(oscGain);
        oscGain.connect(filter);

        // Subtle plasma buzz (26 Hz)
        const humLfo = ctx.createOscillator();
        const humDepth = ctx.createGain();
        humLfo.type = 'sine';
        humLfo.frequency.setValueAtTime(26, now);
        humDepth.gain.setValueAtTime(0.12, now);
        humLfo.connect(humDepth);
        humDepth.connect(oscGain.gain);

        // Saber waving Doppler swell synced to 1.1s up/down sweep (0.909 Hz)
        const waveLfo = ctx.createOscillator();
        waveLfo.type = 'sine';
        waveLfo.frequency.setValueAtTime(0.909, now);

        const waveFilterDepth = ctx.createGain();
        waveFilterDepth.gain.setValueAtTime(240, now);
        waveLfo.connect(waveFilterDepth);
        waveFilterDepth.connect(filter.frequency);

        const wavePitchDepth = ctx.createGain();
        wavePitchDepth.gain.setValueAtTime(16, now);
        waveLfo.connect(wavePitchDepth);
        wavePitchDepth.connect(oscA.frequency);
        wavePitchDepth.connect(oscB.frequency);

        const waveAmpDepth = ctx.createGain();
        waveAmpDepth.gain.setValueAtTime(0.22, now);
        waveLfo.connect(waveAmpDepth);
        waveAmpDepth.connect(oscGain.gain);

        oscA.start(now);
        oscB.start(now);
        humLfo.start(now);
        waveLfo.start(now);

        cameraSaberNodes = { ctx, master, oscA, oscB, humLfo, waveLfo };
      } catch (e) {}
    }

    function stopQrScannerStream() {
      stopCameraSaberSound();
      if (cameraScanRafId) {
        cancelAnimationFrame(cameraScanRafId);
        cameraScanRafId = null;
      }
      isScanningQr = false;
      if (cameraVideoEl) {
        cameraVideoEl.pause();
        cameraVideoEl.srcObject = null;
      }
      if (cameraStream) {
        cameraStream.getTracks().forEach((tr) => {
          try { tr.stop(); } catch (e) {}
        });
        cameraStream = null;
      }
    }

    function stopCameraStream() {
      stopQrScannerStream();
      if (onSiteArController) {
        onSiteArController.stop();
      }
    }

    function closeCameraScreen() {
      if (!isCameraOpen) return;
      isCameraOpen = false;
      stopCameraStream();
      if (cameraScreen) {
        cameraScreen.classList.remove('is-ar-mode');
        cameraScreen.classList.remove('is-visible');
        cameraScreen.setAttribute('aria-hidden', 'true');
      }
      resumeActiveSplashVideo();
    }

    async function activateOnSiteArAfterQr() {
      if (!isCameraOpen || !cameraScreen) return;
      stopQrScannerStream();
      cameraScreen.classList.add('is-ar-mode');
      const arCtrl = getOnSiteArController();
      await arCtrl.start();
    }

    const ONSITE_TRIGGER_QR_RAW = 'TWFkZSBieQ==starway declencheur QRQmFoYVNrZXRjaA==';
    let qrScanCanvas = null;
    let qrScanCtx = null;

    function handleDetectedQrValue(rawValue) {
      if (!isCameraOpen) return false;
      const rawVal = String(rawValue || '').trim();
      if (!rawVal) return false;
      const isTriggerQr =
        rawVal === ONSITE_TRIGGER_QR_RAW ||
        /starway\s+declencheur\s+qr/i.test(rawVal);
      const match = rawVal.match(/(?:site[=:/_-]?)(\d{1,2})|^(\d{1,2})$/i);
      const siteNum = match ? (match[1] || match[2]) : null;
      if (isTriggerQr || (siteNum && PANORAMA_360_IMAGES[siteNum])) {
        triggerHaptic(40);
        playHoloClick('high');
        activateOnSiteArAfterQr();
        return true;
      }
      return false;
    }

    function detectQrWithJsQr() {
      if (typeof window.jsQR !== 'function' || !cameraVideoEl) return false;
      const vw = cameraVideoEl.videoWidth || 0;
      const vh = cameraVideoEl.videoHeight || 0;
      if (vw < 16 || vh < 16) return false;

      const maxDim = 640;
      const scale = Math.min(1, maxDim / Math.max(vw, vh));
      const cw = Math.max(1, Math.round(vw * scale));
      const ch = Math.max(1, Math.round(vh * scale));

      if (!qrScanCanvas) {
        qrScanCanvas = document.createElement('canvas');
        qrScanCtx = qrScanCanvas.getContext('2d', { willReadFrequently: true });
      }
      if (!qrScanCtx) return false;
      if (qrScanCanvas.width !== cw || qrScanCanvas.height !== ch) {
        qrScanCanvas.width = cw;
        qrScanCanvas.height = ch;
      }
      qrScanCtx.drawImage(cameraVideoEl, 0, 0, cw, ch);
      const imageData = qrScanCtx.getImageData(0, 0, cw, ch);
      const code = window.jsQR(imageData.data, cw, ch, { inversionAttempts: 'attemptBoth' });
      if (code && code.data) {
        return handleDetectedQrValue(code.data);
      }
      return false;
    }

    function startQrScanLoop() {
      if (!isCameraOpen || !cameraVideoEl) return;
      const hasNativeDetector = typeof window.BarcodeDetector !== 'undefined';
      if (hasNativeDetector) {
        try {
          if (!qrDetector) qrDetector = new window.BarcodeDetector({ formats: ['qr_code'] });
        } catch (e) {
          qrDetector = null;
        }
      }
      const hasJsQr = typeof window.jsQR === 'function';
      if (!qrDetector && !hasJsQr) return;

      let lastJsQrAt = 0;
      const scanTick = (now) => {
        if (!isCameraOpen) return;
        if (!isScanningQr && cameraVideoEl.readyState >= 2) {
          if (qrDetector) {
            isScanningQr = true;
            qrDetector.detect(cameraVideoEl).then((codes) => {
              isScanningQr = false;
              if (!isCameraOpen || !codes || codes.length === 0) return;
              handleDetectedQrValue(codes[0].rawValue);
            }).catch(() => {
              isScanningQr = false;
            });
          } else if (hasJsQr && (now - lastJsQrAt) >= 85) {
            lastJsQrAt = now;
            if (detectQrWithJsQr()) return;
          }
        }
        cameraScanRafId = requestAnimationFrame(scanTick);
      };
      cameraScanRafId = requestAnimationFrame(scanTick);
    }

    async function openCameraScreen() {
      if (!cameraScreen || isCameraOpen) return;
      isCameraOpen = true;
      tryLockLandscapeAndFullscreen();
      pauseActiveSplashVideo();

      const lang = window.__STARWAY_LANG__ || 'fr';
      const dict = TRANSLATIONS[lang] || TRANSLATIONS.fr;
      if (cameraStatusMsg) {
        cameraStatusMsg.textContent = dict.cameraStarting || 'Activation de la caméra...';
      }

      cameraScreen.classList.remove('is-ar-mode');
      cameraScreen.classList.add('is-visible');
      cameraScreen.setAttribute('aria-hidden', 'false');

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        if (cameraStatusMsg) {
          cameraStatusMsg.textContent = dict.cameraPermissionError || 'Camera unavailable.';
        }
        return;
      }

      try {
        cameraStream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1920 },
            height: { ideal: 1080 }
          },
          audio: false
        });
        if (!isCameraOpen) {
          stopCameraStream();
          return;
        }
        if (cameraVideoEl) {
          cameraVideoEl.srcObject = cameraStream;
          await cameraVideoEl.play().catch(() => {});
        }
        if (cameraStatusMsg) {
          cameraStatusMsg.textContent = dict.cameraScanHint || 'Placez le QR code du bâtiment dans le cadre';
        }
        startCameraSaberSound();
        startQrScanLoop();
      } catch (err) {
        if (cameraStatusMsg) {
          cameraStatusMsg.textContent = dict.cameraPermissionError || 'Camera access denied.';
        }
      }
    }

    if (cameraBackBtn) {
      cameraBackBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        triggerHaptic(25);
        playHoloClick('standard');
        closeCameraScreen();
      });
    }

    btnReelle.addEventListener('click', (e) => {
      triggerHaptic(30);
      e.stopPropagation();
      playHoloClick('high');
      updateTourDescription(descReelleText, btnReelle, btnVirtuelle);
      openCameraScreen();
    });

    document.addEventListener('click', (e) => {
      if (!btnVirtuelle.contains(e.target) && !btnReelle.contains(e.target)) {
        resetTourPrompt();
      }
    });

    btnVirtuelle.addEventListener('mouseenter', () => playHoloHover());
    btnReelle.addEventListener('mouseenter', () => playHoloHover());

    // =========================================
    // AUDIO CONTROLLER & BACKGROUND MUSIC INTEGRATION
    // =========================================
    let dialogVoiceAudio = null;

    function stopDialogVoice() {
      if (dialogVoiceAudio) {
        try {
          dialogVoiceAudio.pause();
          dialogVoiceAudio.currentTime = 0;
        } catch (e) {}
      }
      syncMusicDucking();
    }

    function playDialogVoice(key, onEnd) {
      if (isMuted) return;
      stopDialogVoice();
      const lang = window.__STARWAY_LANG__ || 'fr';
      const safeLang = (lang === 'en' || lang === 'ar') ? lang : 'fr';
      const src = `assets/audio/voice/${key}-${safeLang}.mp3`;
      if (!dialogVoiceAudio) {
        dialogVoiceAudio = new Audio();
      }
      dialogVoiceAudio.onplay = syncMusicDucking;
      dialogVoiceAudio.onended = () => {
        syncMusicDucking();
        if (onEnd) onEnd();
      };
      dialogVoiceAudio.onerror = () => {
        syncMusicDucking();
        if (onEnd) onEnd();
      };
      dialogVoiceAudio.src = src;
      dialogVoiceAudio.currentTime = 0;
      dialogVoiceAudio.volume = 1.0;
      dialogVoiceAudio.play().then(syncMusicDucking).catch(() => {
        syncMusicDucking();
        if (onEnd) onEnd();
      });
    }

    function isAnyVoiceOrVideoPlaying() {
      const mapVidActive = !!(mapAvatarVideo && !mapAvatarVideo.paused && !mapAvatarVideo.ended && !mapAvatarVideo.muted);
      const sceneVidActive = !!(viewer360SceneVideoEl && !viewer360SceneVideoEl.paused && !viewer360SceneVideoEl.ended && !viewer360SceneVideoEl.muted);
      const infoAudioActive = !!(typeof infoVoiceAudio !== 'undefined' && infoVoiceAudio && !infoVoiceAudio.paused && !infoVoiceAudio.ended);
      const dialogAudioActive = !!(dialogVoiceAudio && !dialogVoiceAudio.paused && !dialogVoiceAudio.ended);
      const speechActive = !!('speechSynthesis' in window && window.speechSynthesis.speaking);
      return mapVidActive || sceneVidActive || infoAudioActive || dialogAudioActive || speechActive;
    }

    function syncMusicDucking() {
      if (!bgMusic) return;
      const targetVol = isAnyVoiceOrVideoPlaying() ? musicVolume * 0.22 : musicVolume;
      bgMusic.volume = Math.max(0, Math.min(1, targetVol));
    }

    if (mapAvatarVideo) {
      ['play', 'pause', 'ended', 'volumechange'].forEach((evt) => {
        mapAvatarVideo.addEventListener(evt, syncMusicDucking);
      });
    }

    function startAudioSoundtrack() {
      getAudioContext();
      if (bgMusic && !isMuted) {
        syncMusicDucking();
        const playPromise = bgMusic.play();
        if (playPromise !== undefined) {
          playPromise.catch(() => {
            // Autoplay blocked before gesture: resume immediately on first interaction
            const unlock = () => {
              if (!isMuted && bgMusic && bgMusic.paused) {
                bgMusic.volume = musicVolume;
                bgMusic.play().catch(() => {});
              }
              getAudioContext();
            };
            document.addEventListener('pointerdown', unlock, { once: true });
            document.addEventListener('keydown', unlock, { once: true });
          });
        }
      }
    }

    function updateAudioUI() {
      if (isMuted) {
        if (soundLabel) soundLabel.textContent = 'Sound Off';
        if (toggleSoundBtn) toggleSoundBtn.classList.add('is-muted');
        if (soundIcon) {
          soundIcon.innerHTML = '<path d="M11 5L6 9H2v6h4l5 4V5z"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>';
        }
        if (mapSoundBtn) mapSoundBtn.classList.add('is-muted');
        if (mapSoundIcon) {
          mapSoundIcon.innerHTML = '<path d="M11 5L6 9H2v6h4l5 4V5z"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>';
        }
        if (viewer360SoundBtn) viewer360SoundBtn.classList.add('is-muted');
        if (viewer360SoundIcon) {
          viewer360SoundIcon.innerHTML = '<path d="M11 5L6 9H2v6h4l5 4V5z"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>';
        }
      } else {
        if (soundLabel) soundLabel.textContent = 'Sound On';
        if (toggleSoundBtn) toggleSoundBtn.classList.remove('is-muted');
        if (soundIcon) {
          soundIcon.innerHTML = '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>';
        }
        if (mapSoundBtn) mapSoundBtn.classList.remove('is-muted');
        if (mapSoundIcon) {
          mapSoundIcon.innerHTML = '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>';
        }
        if (viewer360SoundBtn) viewer360SoundBtn.classList.remove('is-muted');
        if (viewer360SoundIcon) {
          viewer360SoundIcon.innerHTML = '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>';
        }
      }
    }

    function toggleAudio() {
      isMuted = !isMuted;
      if (isMuted) {
        if (bgMusic) bgMusic.pause();
      } else {
        startAudioSoundtrack();
      }
      updateAudioUI();
    }

    // Start video playback after splash transition
    function startApp(userInitiated = false) {
      if (hasStarted) return;
      hasStarted = true;

      // Video remains muted to let the Star Wars background music serve as the clean soundtrack
      video.muted = true;

      if (!isMuted) {
        startAudioSoundtrack();
      }
      updateAudioUI();

      if (video.currentTime > 0.1) {
        video.currentTime = 0;
      }

      const playPromise = video.play();
      if (playPromise !== undefined) {
        playPromise.catch(() => {
          video.play();
        });
      }

      splashScreen.classList.add('fade-out');
      setTimeout(() => {
        splashScreen.style.display = 'none';
        triggerUserActivity();
      }, 900);
    }

    // Landscape Orientation Gate & Fullscreen Lock for Mobile Devices
    const isMobileDevice = Boolean(window.__STARWAY_IS_MOBILE__);
    let orientationDebounceTimer = null;

    function isViewportLandscape() {
      if (window.matchMedia && window.matchMedia('(orientation: landscape)').matches) {
        return true;
      }
      if (screen.orientation && typeof screen.orientation.type === 'string') {
        if (screen.orientation.type.startsWith('landscape')) return true;
        if (screen.orientation.type.startsWith('portrait')) return false;
      }
      return window.innerWidth > window.innerHeight;
    }

    function isMobilePortrait() {
      if (!isMobileDevice) return false;
      return !isViewportLandscape();
    }

    function applyOrientationGate() {
      if (!isMobileDevice) return;
      const portraitBlocked = !isViewportLandscape();

      document.documentElement.classList.toggle('is-portrait-gate', portraitBlocked);

      if (portraitBlocked) {
        if (splashTimer && !hasStarted) {
          clearTimeout(splashTimer);
          splashTimer = null;
        }
        if (hasStarted) {
          pauseActiveSplashVideo();
          if (bgMusic && !bgMusic.paused) {
            wasPlayingMusicBeforePortrait = true;
            bgMusic.pause();
          }
        }
      } else {
        scheduleSplashAutoStart();
        if (hasStarted) {
          resumeActiveSplashVideo();
          if (bgMusic && wasPlayingMusicBeforePortrait && !isMuted) {
            bgMusic.play().catch(() => {});
            wasPlayingMusicBeforePortrait = false;
          }
        }
      }
    }

    function scheduleOrientationUpdate(delayMs = 150) {
      if (!isMobileDevice) return;
      if (orientationDebounceTimer) clearTimeout(orientationDebounceTimer);
      orientationDebounceTimer = setTimeout(() => {
        orientationDebounceTimer = null;
        applyOrientationGate();
      }, delayMs);
    }

    function tryLockLandscapeAndFullscreen() {
      if (!isMobileDevice) return;
      try {
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
          document.documentElement.requestFullscreen().catch(() => {});
        }
      } catch (e) {}
      try {
        if (screen.orientation && screen.orientation.lock) {
          screen.orientation.lock('landscape').catch(() => {});
        }
      } catch (e) {}
    }

    const SPLASH_MIN_DURATION_MS = 3000;
    const splashShownAt = performance.now();
    let splashTimer = null;
    function scheduleSplashAutoStart() {
      if (hasStarted || splashTimer) return;
      if (isMobilePortrait()) return;
      const remaining = Math.max(0, SPLASH_MIN_DURATION_MS - (performance.now() - splashShownAt));
      splashTimer = setTimeout(() => {
        startApp(false);
      }, remaining);
    }

    let wasPlayingMusicBeforePortrait = false;
    applyOrientationGate();

    // Begin silent background preloading during splash screen & cinematic video
    preloadExperienceAssets();

    function handleOrientationChange() {
      if (!isMobileDevice) return;
      scheduleOrientationUpdate(150);
    }

    window.addEventListener('resize', handleOrientationChange);
    window.addEventListener('orientationchange', handleOrientationChange);
    if (screen.orientation && screen.orientation.addEventListener) {
      screen.orientation.addEventListener('change', handleOrientationChange);
    }

    // Pause all audio/video when the app is backgrounded, hidden, or closed (prevents iOS background playback)
    let wasPlayingMusicBeforeHidden = false;

    function pauseAllMediaForBackground(isClosing = false) {
      if (bgMusic && !bgMusic.paused) {
        if (!isClosing) {
          wasPlayingMusicBeforeHidden = true;
        }
        bgMusic.pause();
      }
      if (isClosing) {
        wasPlayingMusicBeforeHidden = false;
      }
      if (isCameraOpen && onSiteArController) {
        onSiteArController.stop();
      }

      if (dialogVoiceAudio && !dialogVoiceAudio.paused) {
        try { dialogVoiceAudio.pause(); } catch (e) {}
      }
      if (typeof infoVoiceAudio !== 'undefined' && infoVoiceAudio && !infoVoiceAudio.paused) {
        try { infoVoiceAudio.pause(); } catch (e) {}
      }
      if (mapAvatarVideo && !mapAvatarVideo.paused) {
        try { mapAvatarVideo.pause(); } catch (e) {}
      }
      if (typeof viewer360SceneVideoEl !== 'undefined' && viewer360SceneVideoEl && !viewer360SceneVideoEl.paused) {
        try { viewer360SceneVideoEl.pause(); } catch (e) {}
      }
      pauseActiveSplashVideo();

      if ('speechSynthesis' in window) {
        try { window.speechSynthesis.cancel(); } catch (e) {}
      }
      if (sharedAudioCtx && sharedAudioCtx.state === 'running') {
        sharedAudioCtx.suspend().catch(() => {});
      }
    }

    function resumeMediaFromBackground() {
      if (document.hidden || isMobilePortrait()) return;
      if (hasStarted && wasPlayingMusicBeforeHidden && !isMuted && bgMusic && bgMusic.paused) {
        syncMusicDucking();
        bgMusic.play().catch(() => {});
      }
      wasPlayingMusicBeforeHidden = false;
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        pauseAllMediaForBackground(false);
      } else {
        resumeMediaFromBackground();
      }
    });
    window.addEventListener('pagehide', () => pauseAllMediaForBackground(true));
    window.addEventListener('beforeunload', () => pauseAllMediaForBackground(true));

    splashScreen.addEventListener('click', () => {
      if (isMobilePortrait()) return;
      tryLockLandscapeAndFullscreen();
      clearTimeout(splashTimer);
      const remaining = Math.max(0, SPLASH_MIN_DURATION_MS - (performance.now() - splashShownAt));
      if (remaining > 0) {
        splashTimer = setTimeout(() => startApp(true), remaining);
      } else {
        startApp(true);
      }
    });

    // Toggle between horizontal mobile phone frame & pure edge-to-edge
    function toggleMode() {
      isPureFullscreen = !isPureFullscreen;
      document.body.classList.toggle('pure-fullscreen', isPureFullscreen);
      const labelText = isPureFullscreen ? 'Phone Frame' : 'Expand';
      modeLabel.textContent = labelText;
      if (settingsModeLabel) settingsModeLabel.textContent = isPureFullscreen ? 'Châssis Mobile' : 'Plein Écran';
    }

    // Events
    toggleSoundBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      playHoloClick('toggle');
      toggleAudio();
    });
    toggleSoundBtn.addEventListener('mouseenter', () => playHoloHover());

    toggleModeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      playHoloClick('standard');
      toggleMode();
    });
    toggleModeBtn.addEventListener('mouseenter', () => playHoloHover());

    // Clicking screen triggers initial unmuting & landscape fullscreen on mobile
    document.getElementById('screen').addEventListener('click', () => {
      if (isMobileDevice && !isMobilePortrait()) {
        tryLockLandscapeAndFullscreen();
      }
      if (isMuted && !hasStarted) {
        isMuted = false;
        startAudioSoundtrack();
        updateAudioUI();
      }
    });

    document.addEventListener('dblclick', () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
      } else {
        if (document.exitFullscreen) document.exitFullscreen();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (holoSettingsModal && holoSettingsModal.classList.contains('visible')) {
          closeSettingsModal();
        } else if ((infoCard3DGroup && infoCard3DGroup.visible) || (viewer360InfoModal && viewer360InfoModal.classList.contains('visible'))) {
          closeViewer360InfoModal();
      closeViewer360ChestModal();
      closeViewer360SceneVideoModal();
        } else if (isViewer360Open) {
          closeViewer360();
        } else if (isMapOpen) {
          closeMapScreen();
        }
      } else if (e.key.toLowerCase() === 'm') {
        playHoloClick('toggle');
        toggleAudio();
      } else if (e.key.toLowerCase() === 'f') {
        playHoloClick('standard');
        toggleMode();
      } else if (e.code === 'Space') {
        if (!isMapOpen) {
          e.preventDefault();
          if (video.paused) video.play(); else video.pause();
        }
      }
    });

    // =========================================
    // VIRTUAL VISIT MAP CONTROLLER & INTERACTIONS
    // =========================================
    let isMapOpen = false;
    let wasPausedByMap = false;
    let currentScale = 1.0;
    let panX = 0;
    let panY = 0;
    let isDragging = false;
    let startDragX = 0;
    let startDragY = 0;
    let currentMapTheme = 'light';

    function openMapScreen() {
      if (isMapOpen) return;
      isMapOpen = true;

      mapScreen.classList.add('visible');
      mapScreen.setAttribute('aria-hidden', 'false');

      // Preload 360 Panorama WebGL texture in the background so 360 preview opens instantly
      if (typeof initWebGL360 === 'function') {
        setTimeout(initWebGL360, 50);
      }

      // Map intro dialog appears over the map explaining what the map is.
      // Map places (pins) remain invisible until the user closes the dialog with the small triangle.
      openMapIntroDialog();

      // Video pauses when entering the map, but background music continues seamlessly!
      if (pauseActiveSplashVideo()) {
        wasPausedByMap = true;
      }
      if (!isMuted && bgMusic && bgMusic.paused) {
        startAudioSoundtrack();
      }

      resetMapView();
    }

    function closeMapScreen() {
      if (!isMapOpen) return;
      isMapOpen = false;
      stopVoiceReading();

      mapScreen.classList.remove('visible');
      mapScreen.setAttribute('aria-hidden', 'true');

      // Reset dialog and map places for next time the map is opened
      if (mapDialogBox) {
        mapDialogBox.classList.remove('visible', 'is-closing');
      }
      if (mapPinsContainer) {
        mapPinsContainer.classList.remove('visible');
      }

      if (wasPausedByMap) {
        resumeActiveSplashVideo();
        wasPausedByMap = false;
      }
    }

    function openMapIntroDialog() {
      if (!mapDialogBox) return;
      mapDialogBox.classList.remove('is-closing');
      // Ensure element renders base closed capsule layout before transition starts
      mapDialogBox.style.setProperty('display', 'flex', 'important');
      void mapDialogBox.offsetWidth;
      requestAnimationFrame(() => {
        mapDialogBox.style.removeProperty('display');
        mapDialogBox.classList.add('visible');
      });
      playHoloOpen();

      // Hide map places (pins) while dialog is open
      if (mapPinsContainer) {
        mapPinsContainer.classList.remove('visible');
      }

      if (mapAvatarVideo) {
        const lang = window.__STARWAY_LANG__ || 'fr';
        const useLocalizedVoice = (lang === 'en' || lang === 'ar');
        mapAvatarVideo.currentTime = 0;
        mapAvatarVideo.muted = !isVoiceReadingEnabled || useLocalizedVoice;
        if (isVoiceReadingEnabled && useLocalizedVoice) {
          playDialogVoice('map-intro', () => {
            if (mapDialogVoiceBtn) mapDialogVoiceBtn.classList.remove('speaking');
          });
        }
        const p = mapAvatarVideo.play();
        if (p !== undefined) {
          p.then(() => {
            startMapAvatarChromaLoop();
            if (!isMuted && bgMusic) {
              if (isVoiceReadingEnabled) bgMusic.volume = musicVolume * 0.35;
              if (bgMusic.paused) bgMusic.play().catch(() => {});
            }
            if (isVoiceReadingEnabled && mapDialogVoiceBtn) {
              mapDialogVoiceBtn.classList.add('speaking');
              mapDialogVoiceBtn.classList.remove('is-muted');
              mapDialogVoiceBtn.setAttribute('aria-label', 'Désactiver la lecture vocale');
              mapDialogVoiceBtn.setAttribute('title', 'Désactiver la lecture vocale');
            }
          }).catch(() => {
            // Autoplay fallback: play muted if browser blocks unmuted autoplay
            mapAvatarVideo.muted = true;
            mapAvatarVideo.play().then(() => startMapAvatarChromaLoop()).catch(() => {});
            if (mapDialogVoiceBtn) {
              mapDialogVoiceBtn.classList.remove('speaking');
              mapDialogVoiceBtn.classList.add('is-muted');
            }
          });
        }
        startMapAvatarChromaLoop();
      }
    }

    function collapseMapIntroDialog() {
      if (!mapDialogBox || !mapDialogBox.classList.contains('visible')) return;
      stopVoiceReading();
      if (mapAvatarVideo) {
        mapAvatarVideo.pause();
      }
      if (!isMuted && bgMusic) {
        bgMusic.volume = musicVolume;
        if (bgMusic.paused) bgMusic.play().catch(() => {});
      }
      stopMapAvatarChromaLoop();
      playHoloClick('high');
      triggerHaptic(30);

      // Trigger fast reverse animation sequence
      mapDialogBox.classList.remove('visible');
      mapDialogBox.classList.add('is-closing');

      // Reveal map places (pins) smoothly as the speech bubble retracts
      setTimeout(() => {
        if (mapPinsContainer) {
          mapPinsContainer.classList.add('visible');
        }
      }, 260);

      // Reverse animation completes (at 620ms): cleanly hide dialog, completely eliminating any ghost flash
      setTimeout(() => {
        if (mapDialogBox.classList.contains('is-closing')) {
          mapDialogBox.classList.remove('is-closing');
        }
      }, 620);
    }

    // Dismiss map intro dialog with the small triangle pointing down on the bottom right
    if (mapDialogDismissBtn) {
      mapDialogDismissBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        collapseMapIntroDialog();
      });
      mapDialogDismissBtn.addEventListener('mouseenter', () => playHoloHover());
    }

    // Reveal map intro dialog with the "?" button on the bottom right
    if (mapHelpBtn) {
      mapHelpBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        triggerHaptic(25);
        openMapIntroDialog();
      });
      mapHelpBtn.addEventListener('mouseenter', () => playHoloHover());
    }

    // Avatar Capsule click zone: toggle open / collapse
    if (mapAvatarClickZone) {
      mapAvatarClickZone.addEventListener('click', (e) => {
        e.stopPropagation();
        triggerHaptic(20);
        if (mapDialogBox && mapDialogBox.classList.contains('visible')) {
          collapseMapIntroDialog();
        } else {
          openMapIntroDialog();
        }
      });
      mapAvatarClickZone.addEventListener('mouseenter', () => playHoloHover());
    }

    // =========================================
    // MAP INTRO VOICE READING NARRATION (Original Character Video Audio)
    // =========================================
    if (mapAvatarVideo) {
      mapAvatarVideo.addEventListener('ended', () => {
        stopMapAvatarChromaLoop();
        mapAvatarVideo.pause();
        mapAvatarVideo.addEventListener('seeked', () => {
          if (mapAvatarChromaRenderer) mapAvatarChromaRenderer();
        }, { once: true });
        mapAvatarVideo.currentTime = 0;
        if (mapDialogVoiceBtn) {
          mapDialogVoiceBtn.classList.remove('speaking');
        }
        if (!isMuted && bgMusic) {
          bgMusic.volume = musicVolume;
          if (bgMusic.paused) bgMusic.play().catch(() => {});
        }
      });
    }

    function stopVoiceReading() {
      stopDialogVoice();
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      if (mapAvatarVideo) {
        mapAvatarVideo.muted = true;
      }
      if (mapDialogVoiceBtn) {
        mapDialogVoiceBtn.classList.remove('speaking');
      }
    }

    function speakDialogText() {
      if (!mapAvatarVideo) return;
      mapAvatarVideo.muted = false;
      if (mapAvatarVideo.ended || mapAvatarVideo.paused) {
        mapAvatarVideo.currentTime = 0;
        const p = mapAvatarVideo.play();
        if (p !== undefined) {
          p.then(() => startMapAvatarChromaLoop()).catch(() => {});
        }
        startMapAvatarChromaLoop();
      }
      if (mapDialogVoiceBtn) {
        mapDialogVoiceBtn.classList.add('speaking');
        mapDialogVoiceBtn.classList.remove('is-muted');
        mapDialogVoiceBtn.setAttribute('aria-label', 'Désactiver la lecture vocale');
        mapDialogVoiceBtn.setAttribute('title', 'Désactiver la lecture vocale');
      }
    }

    function toggleVoiceReading() {
      triggerHaptic(25);
      playHoloClick('high');

      // If voice is currently speaking (video playing unmuted), click mutes it
      if (mapAvatarVideo && !mapAvatarVideo.paused && !mapAvatarVideo.ended && !mapAvatarVideo.muted) {
        isVoiceReadingEnabled = false;
        stopVoiceReading();
        if (mapDialogVoiceBtn) {
          mapDialogVoiceBtn.classList.add('is-muted');
          mapDialogVoiceBtn.setAttribute('aria-label', 'Activer la lecture vocale');
          mapDialogVoiceBtn.setAttribute('title', 'Activer la lecture vocale');
        }
        return;
      }

      isVoiceReadingEnabled = (mapAvatarVideo && mapAvatarVideo.ended) ? true : !isVoiceReadingEnabled;
      if (isVoiceReadingEnabled) {
        if (mapDialogVoiceBtn) {
          mapDialogVoiceBtn.classList.remove('is-muted');
          mapDialogVoiceBtn.setAttribute('aria-label', 'Désactiver la lecture vocale');
          mapDialogVoiceBtn.setAttribute('title', 'Désactiver la lecture vocale');
        }
        speakDialogText();
      } else {
        stopVoiceReading();
        if (mapDialogVoiceBtn) {
          mapDialogVoiceBtn.classList.add('is-muted');
          mapDialogVoiceBtn.setAttribute('aria-label', 'Activer la lecture vocale');
          mapDialogVoiceBtn.setAttribute('title', 'Activer la lecture vocale');
        }
      }
    }

    if (mapDialogVoiceBtn) {
      mapDialogVoiceBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleVoiceReading();
      });
      mapDialogVoiceBtn.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          toggleVoiceReading();
        }
      });
      mapDialogVoiceBtn.addEventListener('mouseenter', () => playHoloHover());
    }

    // Preload available synthesis voices if browser supports it
    if ('speechSynthesis' in window && window.speechSynthesis.onvoiceschanged !== undefined) {
      window.speechSynthesis.onvoiceschanged = () => {
        window.speechSynthesis.getVoices();
      };
    }

    function updateMapTransform(animated = false) {
      if (!mapLayerStack) return;
      mapLayerStack.style.transition = animated ? 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)' : 'none';
      mapLayerStack.style.transform = `translate3d(${panX}px, ${panY}px, 0) scale(${currentScale})`;
    }

    function resetMapView() {
      currentScale = 1.0;
      panX = 0;
      panY = 0;
      updateMapTransform(true);
    }

    function zoomMap(delta) {
      const newScale = Math.min(3.8, Math.max(1.0, currentScale + delta));
      if (newScale === currentScale) return;
      currentScale = newScale;
      if (currentScale === 1.0) {
        panX = 0;
        panY = 0;
      }
      updateMapTransform(true);
    }

    // Return button
    if (mapBackBtn) {
      mapBackBtn.addEventListener('click', (e) => {
      triggerHaptic(25);
        e.stopPropagation();
        closeMapScreen();
      });
      mapBackBtn.addEventListener('mouseenter', () => playHoloHover());
    }

    if (mapHomeBtn) {
      mapHomeBtn.addEventListener('click', (e) => {
        triggerHaptic(25);
        e.stopPropagation();
        closeMapScreen();
      });
      mapHomeBtn.addEventListener('mouseenter', () => playHoloHover());
    }

    // Day / Night Switch
    function setMapTheme(theme) {
      if (currentMapTheme === theme) return;
      currentMapTheme = theme;
      playHoloSwitch(theme === 'night');

      if (theme === 'night') {
        if (mapScreen) mapScreen.classList.add('night-mode');
        if (viewer360Screen) viewer360Screen.classList.add('night-mode');
        if (mapThemeSwitch) mapThemeSwitch.setAttribute('aria-checked', 'true');
        if (viewer360ThemeSwitch) viewer360ThemeSwitch.setAttribute('aria-checked', 'true');
      } else {
        if (mapScreen) mapScreen.classList.remove('night-mode');
        if (viewer360Screen) viewer360Screen.classList.remove('night-mode');
        if (mapThemeSwitch) mapThemeSwitch.setAttribute('aria-checked', 'false');
        if (viewer360ThemeSwitch) viewer360ThemeSwitch.setAttribute('aria-checked', 'false');
      }
      if (isViewer360Open) {
        setPanorama360Scene(current360SiteNum);
      }
    }

    if (mapThemeSwitch) {
      mapThemeSwitch.addEventListener('click', (e) => {
        e.stopPropagation();
        setMapTheme(currentMapTheme === 'light' ? 'night' : 'light');
      });
      mapThemeSwitch.addEventListener('mouseenter', () => playHoloHover());
    }

    // Map HUD Mute Button
    if (mapSoundBtn) {
      mapSoundBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        playHoloClick('toggle');
        toggleAudio();
      });
      mapSoundBtn.addEventListener('mouseenter', () => playHoloHover());
    }

    // =========================================
    // AUTHENTIC SVG SETTING MENU CONTROLLER
    // Direct DOM Binding to SVG Elements
    // =========================================
    const settingMenuSvg = document.getElementById('settingMenuSvg');
    const settingMenuWrapper = document.getElementById('settingMenuWrapper');
    const settingMenuCloseBtn = document.getElementById('settingMenuCloseBtn');
    
    // Sliders
    const musicSliderGroup = document.getElementById('musicSliderGroup');
    const musicSliderFill = document.getElementById('musicSliderFill');
    const musicSliderThumb = document.getElementById('musicSliderThumb');
    
    const sfxSliderGroup = document.getElementById('sfxSliderGroup');
    const sfxSliderFill = document.getElementById('sfxSliderFill');
    const sfxSliderThumb = document.getElementById('sfxSliderThumb');
    
    // Vibration Buttons
    const vibrationBtnActive = document.getElementById('vibrationBtnActive');
    const vibrationBtnDisabled = document.getElementById('vibrationBtnDisabled');
    const vibrationActiveBg = document.getElementById('vibrationActiveBg');
    const vibrationActiveText = document.getElementById('vibrationActiveText');
    const vibrationDisabledBg = document.getElementById('vibrationDisabledBg');
    const vibrationDisabledText = document.getElementById('vibrationDisabledText');

    // SVG Slider Metrics
    const SLIDER_X_MIN = 87;
    const SLIDER_WIDTH = 251; // SLIDER_X_MAX = 338

    function getSvgCoordRatio(e) {
      if (!settingMenuSvg) return 0;
      const pt = settingMenuSvg.createSVGPoint();
      if (e.touches && e.touches.length > 0) {
        pt.x = e.touches[0].clientX;
        pt.y = e.touches[0].clientY;
      } else {
        pt.x = e.clientX;
        pt.y = e.clientY;
      }
      try {
        const svgP = pt.matrixTransform(settingMenuSvg.getScreenCTM().inverse());
        return (svgP.x - SLIDER_X_MIN) / SLIDER_WIDTH;
      } catch (err) {
        return 0;
      }
    }

    function updateMusicSliderUI(ratio, notifyAudio = true) {
      ratio = Math.max(0, Math.min(1, ratio));
      musicVolume = ratio;
      
      if (bgMusic && notifyAudio) {
        syncMusicDucking();
        if (musicVolume === 0) {
          bgMusic.muted = true;
        } else if (!isMuted) {
          bgMusic.muted = false;
        }
      }

      const curX = SLIDER_X_MIN + ratio * SLIDER_WIDTH;
      if (musicSliderThumb) {
        musicSliderThumb.setAttribute('x', curX - 9);
      }
      if (musicSliderFill) {
        if (ratio <= 0.01) {
          musicSliderFill.setAttribute('d', 'M87 115V115Z');
        } else {
          musicSliderFill.setAttribute('d', `M87 115C87 111.686 89.6863 109 93 109H${curX.toFixed(1)}V121H93C89.6863 121 87 118.314 87 115V115Z`);
        }
      }
    }

    function updateSfxSliderUI(ratio, playFeedback = false) {
      ratio = Math.max(0, Math.min(1, ratio));
      sfxVolume = ratio;
      sfxEnabled = (sfxVolume > 0.02);

      const curX = SLIDER_X_MIN + ratio * SLIDER_WIDTH;
      if (sfxSliderThumb) {
        sfxSliderThumb.setAttribute('x', curX - 9);
      }
      if (sfxSliderFill) {
        if (ratio <= 0.01) {
          sfxSliderFill.setAttribute('d', 'M87 176V176Z');
        } else {
          sfxSliderFill.setAttribute('d', `M87 176C87 172.686 89.6863 170 93 170H${curX.toFixed(1)}V182H93C89.6863 182 87 179.314 87 176V176Z`);
        }
      }

      if (playFeedback && sfxEnabled) {
        playHoloHover();
      }
    }

    function setVibrationUI(enabled, triggerFeedback = true) {
      isVibrationEnabled = enabled;
      if (enabled) {
        if (vibrationActiveBg) {
          vibrationActiveBg.setAttribute('fill', '#F9B233');
          vibrationActiveBg.setAttribute('fill-opacity', '1');
        }
        if (vibrationActiveText) vibrationActiveText.setAttribute('fill', 'black');
        if (vibrationDisabledBg) {
          vibrationDisabledBg.setAttribute('fill', 'black');
          vibrationDisabledBg.setAttribute('fill-opacity', '0.5');
        }
        if (vibrationDisabledText) vibrationDisabledText.setAttribute('fill', 'white');
        if (vibrationBtnActive) vibrationBtnActive.setAttribute('aria-pressed', 'true');
        if (vibrationBtnDisabled) vibrationBtnDisabled.setAttribute('aria-pressed', 'false');
        const vibActiveSvgText = document.getElementById('vibActiveSvgText');
        const vibDisabledSvgText = document.getElementById('vibDisabledSvgText');
        if (vibActiveSvgText) vibActiveSvgText.setAttribute('fill', '#000000');
        if (vibDisabledSvgText) vibDisabledSvgText.setAttribute('fill', '#ffffff');

        if (triggerFeedback) {
          triggerHaptic([40, 30, 40]);
          playHoloClick('high');
        }
      } else {
        if (vibrationDisabledBg) {
          vibrationDisabledBg.setAttribute('fill', '#F9B233');
          vibrationDisabledBg.setAttribute('fill-opacity', '1');
        }
        if (vibrationDisabledText) vibrationDisabledText.setAttribute('fill', 'black');
        if (vibrationActiveBg) {
          vibrationActiveBg.setAttribute('fill', 'black');
          vibrationActiveBg.setAttribute('fill-opacity', '0.5');
        }
        if (vibrationActiveText) vibrationActiveText.setAttribute('fill', 'white');
        if (vibrationBtnActive) vibrationBtnActive.setAttribute('aria-pressed', 'false');
        if (vibrationBtnDisabled) vibrationBtnDisabled.setAttribute('aria-pressed', 'true');
        const vibActiveSvgText = document.getElementById('vibActiveSvgText');
        const vibDisabledSvgText = document.getElementById('vibDisabledSvgText');
        if (vibActiveSvgText) vibActiveSvgText.setAttribute('fill', '#ffffff');
        if (vibDisabledSvgText) vibDisabledSvgText.setAttribute('fill', '#000000');

        if (triggerFeedback) {
          playHoloClick('standard');
        }
      }
    }

    // Modal Visibility
    function openSettingsModal() {
      if (!holoSettingsModal) return;
      triggerHaptic(20);
      holoSettingsModal.classList.add('visible');
      holoSettingsModal.setAttribute('aria-hidden', 'false');
      updateMusicSliderUI(musicVolume, false);
      updateSfxSliderUI(sfxVolume, false);
      setVibrationUI(isVibrationEnabled, false);
    }

    function closeSettingsModal() {
      if (!holoSettingsModal) return;
      triggerHaptic(15);
      holoSettingsModal.classList.remove('visible');
      holoSettingsModal.setAttribute('aria-hidden', 'true');
    }

    // Map HUD Settings Button Click Handler
    if (mapSettingsBtn) {
      mapSettingsBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (holoSettingsModal && holoSettingsModal.classList.contains('visible')) {
          closeSettingsModal();
        } else {
          openSettingsModal();
        }
      });
      mapSettingsBtn.addEventListener('mouseenter', () => playHoloHover());
    }

    // SVG Close Button Click Handler
    if (settingMenuCloseBtn) {
      settingMenuCloseBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        closeSettingsModal();
      });
      settingMenuCloseBtn.addEventListener('mouseenter', () => playHoloHover());
    }

    // Modal Backdrop Click Closes Modal
    if (holoSettingsModal) {
      holoSettingsModal.addEventListener('click', (e) => {
        if (e.target === holoSettingsModal) {
          closeSettingsModal();
        }
      });
    }

    // Drag / Click State for Sliders
    let activeSliderDrag = null; // 'music' or 'sfx'

    function handleSliderMove(e) {
      if (!activeSliderDrag) return;
      e.preventDefault();
      const ratio = getSvgCoordRatio(e);
      if (activeSliderDrag === 'music') {
        updateMusicSliderUI(ratio, true);
      } else if (activeSliderDrag === 'sfx') {
        updateSfxSliderUI(ratio, false);
      }
    }

    function handleSliderEnd(e) {
      if (activeSliderDrag === 'sfx') {
        playHoloHover();
      }
      activeSliderDrag = null;
      window.removeEventListener('mousemove', handleSliderMove);
      window.removeEventListener('mouseup', handleSliderEnd);
      window.removeEventListener('touchmove', handleSliderMove);
      window.removeEventListener('touchend', handleSliderEnd);
    }

    // Music Slider Drag & Click
    if (musicSliderGroup) {
      const startMusicDrag = (e) => {
        e.stopPropagation();
        activeSliderDrag = 'music';
        triggerHaptic(15);
        const ratio = getSvgCoordRatio(e);
        updateMusicSliderUI(ratio, true);
        window.addEventListener('mousemove', handleSliderMove);
        window.addEventListener('mouseup', handleSliderEnd);
        window.addEventListener('touchmove', handleSliderMove, { passive: false });
        window.addEventListener('touchend', handleSliderEnd);
      };
      musicSliderGroup.addEventListener('mousedown', startMusicDrag);
      musicSliderGroup.addEventListener('touchstart', startMusicDrag, { passive: false });
    }

    // SFX Slider Drag & Click
    if (sfxSliderGroup) {
      const startSfxDrag = (e) => {
        e.stopPropagation();
        activeSliderDrag = 'sfx';
        triggerHaptic(15);
        const ratio = getSvgCoordRatio(e);
        updateSfxSliderUI(ratio, false);
        window.addEventListener('mousemove', handleSliderMove);
        window.addEventListener('mouseup', handleSliderEnd);
        window.addEventListener('touchmove', handleSliderMove, { passive: false });
        window.addEventListener('touchend', handleSliderEnd);
      };
      sfxSliderGroup.addEventListener('mousedown', startSfxDrag);
      sfxSliderGroup.addEventListener('touchstart', startSfxDrag, { passive: false });
    }

    // Vibration Buttons Click Handlers
    if (vibrationBtnActive) {
      vibrationBtnActive.addEventListener('click', (e) => {
        e.stopPropagation();
        setVibrationUI(true, true);
      });
      vibrationBtnActive.addEventListener('mouseenter', () => playHoloHover());
    }

    if (vibrationBtnDisabled) {
      vibrationBtnDisabled.addEventListener('click', (e) => {
        e.stopPropagation();
        setVibrationUI(false, true);
      });
      vibrationBtnDisabled.addEventListener('mouseenter', () => playHoloHover());
    }

    // Initialize Menu UI on Load
    updateMusicSliderUI(musicVolume, false);
    updateSfxSliderUI(sfxVolume, false);
    setVibrationUI(isVibrationEnabled, false);

    // 5 Circular Target Pin Interactions (All Unlocked)
    const mapPins = document.querySelectorAll('.map-pin');
    mapPins.forEach((pin) => {
      pin.addEventListener('mouseenter', () => {
        playHoloHover();
      });

      pin.addEventListener('click', (e) => {
        e.stopPropagation();
        if (pin.classList.contains('pin-locked') || pin.disabled) {
          return;
        }
        
        // Switch active level selection
        mapPins.forEach((p) => {
          p.classList.remove('pin-active');
          const existingPulse = p.querySelector('.pin-radar-pulse');
          if (existingPulse) existingPulse.remove();
        });
        pin.classList.add('pin-active');
        const radarPulse = document.createElement('div');
        radarPulse.className = 'pin-radar-pulse';
        pin.prepend(radarPulse);

        playHoloPin(true);

        // Open 360 Panorama Virtual Tour Viewer
        const pinNum = pin.getAttribute('data-pin') || '1';
        const pinTitle = pin.getAttribute('title') || `Site ${pinNum}`;
        openViewer360(pinNum, pinTitle);
      });
    });

    // =========================================================================
    // 360° Panorama Virtual Tour Viewer (Hardware-Accelerated WebGL Equirectangular)
    // =========================================================================
    const viewer360Screen = document.getElementById('viewer360Screen');
    const viewer360Canvas = document.getElementById('viewer360Canvas');
    const viewer360TimeJumpFx = document.getElementById('viewer360TimeJumpFx');
    const viewer360BackBtn = document.getElementById('viewer360BackBtn');
    const viewer360HomeBtn = document.getElementById('viewer360HomeBtn');
    const viewer360ThemeSwitch = document.getElementById('viewer360ThemeSwitch');
    const viewer360SoundBtn = document.getElementById('viewer360SoundBtn');
    const viewer360SoundIcon = document.getElementById('viewer360SoundIcon');
    const viewer360SettingsBtn = document.getElementById('viewer360SettingsBtn');
    const viewer360Prompt = document.getElementById('viewer360Prompt');
    const viewer360SceneIntro = document.getElementById('viewer360SceneIntro');
    const viewer360SceneTitle = document.getElementById('viewer360SceneTitle');
    const viewer360Indicator = document.getElementById('viewer360Indicator');
    const viewer360TurnRightHint = document.getElementById('viewer360TurnRightHint');
    const viewer360DialogBox = document.getElementById('viewer360DialogBox');
    const viewer360DialogWrapper = document.getElementById('viewer360DialogWrapper');
    const viewer360DialogDismissBtn = document.getElementById('viewer360DialogDismissBtn');
    const viewer360DialogVoiceBtn = document.getElementById('viewer360DialogVoiceBtn');
    const viewer360AvatarClickZone = document.getElementById('viewer360AvatarClickZone');
    const viewer360HelpBtn = document.getElementById('viewer360HelpBtn');
    const viewer360SpeechBody = document.getElementById('viewer360SpeechBody');
    const viewer360InfoModal = document.getElementById('viewer360InfoModal');
    const viewer360InfoCard = viewer360InfoModal ? viewer360InfoModal.querySelector('.viewer-360-info-card') : null;
    const viewer360InfoClose = document.getElementById('viewer360InfoClose');
    const viewer360InfoPlace = document.getElementById('viewer360InfoPlace');
    const viewer360InfoTitle = document.getElementById('viewer360InfoTitle');
    const viewer360InfoDesc = document.getElementById('viewer360InfoDesc');

    let is360VoiceReadingEnabled = false;
    let viewer360VoiceUtterance = null;
    let current360SiteNum = '1';
    let current360SiteTitle = 'Site 1 • Entrée de Mos Espa';
    let dialog360Timeout = null;
    let has360DialogOpenedOnce = false;

    // 3D VR Spatial Guide Anchor Coordinates
    let guideWorldLon = 0.0;
    let guideWorldLat = -0.20;
    let isGuideSpatialAnchored = false;

    // Three.js 3D Sphere & Ground Simulation Engine
    let scene360 = null;
    let camera360 = null;
    let renderer360 = null;
    let skySphereMesh = null;
    let groundMesh = null;
    let avatar3DGroup = null;
    let holoBackingMesh = null;
    let navArrow3DGroups = [];
    let navArrowTexture = null;
    let sceneNavArrowTexture = null;
    let enterButtonTexture = null;
    let teleportBeamTexture = null;
    let infoHotspot3DGroups = [];
    let infoHotspotTexture = null;
    let guideHud3DGroup = null;
    let selectedGuideBoxIdx = -1;
    let guideHudRevealState = 'idle'; // 'idle' | 'waiting' | 'revealing' | 'revealed'
    let guideHudRevealStart = 0;
    let infoHudRevealState = 'idle'; // 'idle' | 'revealing' | 'revealed'
    let infoHudRevealStart = 0;
    let sceneVideoHud3DGroup = null;
    let sceneVideoHudCanvas = null;
    let sceneVideoHudCtx = null;
    let sceneVideoHudTexture = null;
    let sceneVideoHudRevealState = 'idle'; // 'idle' | 'revealing' | 'revealed'
    let sceneVideoHudRevealStart = 0;
    const guideHudTextures = {};

    function stepHologramReveal(group, mesh, startTime, targetOpacity) {
      const p = Math.min(1, (performance.now() - startTime) / 480);
      const easeOut = 1 - Math.pow(1 - p, 3);
      const flicker = p < 0.85 ? (0.82 + Math.sin(p * 42) * 0.18) : 1.0;
      if (group) {
        group.scale.set(0.25 + 0.75 * easeOut, 0.04 + 0.96 * easeOut, 1.0);
      }
      if (mesh && mesh.material) {
        mesh.material.opacity = targetOpacity * easeOut * flicker;
      }
      return p >= 1;
    }
    let infoCard3DGroup = null;
    let infoMascot3DGroup = null;
    let infoMascotCanvas = null;
    let infoMascotCtx = null;
    let infoMascotTexture = null;
    let activeInfoHotspotGroup = null;
    let activeInfoConfig = null;
    let isInfoVoiceEnabled = true;
    let infoVoiceAudio = null;
    let streetViewTransition = null;
    let cameraDollyDist = 0.0;
    let targetDollyDist = 0.0;
    let guideSpatialGroup = null;
    let isTextureLoaded = false;
    let isViewer360Open = false;
    let isAutoRotate360 = false;
    let isDragging360 = false;
    let animFrame360 = null;
    let sceneIntroTimeout = null;
    let indicatorTimeout = null;
    let indicatorHideTimeout = null;

    let yaw360 = 4.13;
    let pitch360 = 0.0;
    const defaultFov360 = 1.22; // ~70 deg
    let fov360 = defaultFov360;
    let yawVelocity360 = 0.0;
    let pitchVelocity360 = 0.0;
    let lastPointerX = 0;
    let lastPointerY = 0;
    let promptHideTimeout = null;
    let last360ActivityTime = 0;

    function mark360UserActivity() {
      last360ActivityTime = performance.now();
      hideViewer360TurnHint();
    }

    function canShowIdleTurnHint() {
      if (!isViewer360Open || streetViewTransition) return false;
      if (performance.now() - last360ActivityTime <= 8000) return false;
      if (isChestAnimPlaying) return false;
      if (viewer360ChestModal && viewer360ChestModal.classList.contains('is-visible')) return false;
      if (infoCard3DGroup && infoCard3DGroup.visible) return false;
      if (viewer360InfoModal && viewer360InfoModal.classList.contains('visible')) return false;
      if (viewer360DialogBox && viewer360DialogBox.classList.contains('visible')) return false;
      if (viewer360SceneIntro && viewer360SceneIntro.classList.contains('is-visible')) return false;
      if (guideHudRevealState === 'revealing') return false;
      if (infoVoiceAudio && !infoVoiceAudio.paused) return false;
      if ('speechSynthesis' in window && window.speechSynthesis.speaking) return false;
      return true;
    }

    function hideViewer360Prompt() {
      if (viewer360Prompt && !viewer360Prompt.classList.contains('is-hidden')) {
        viewer360Prompt.classList.add('is-hidden');
      }
    }

    function showViewer360TurnHint() {
      // Disabled: accentuating turn-right arrowhead removed across all scenes
      hideViewer360TurnHint();
    }

    function hideViewer360TurnHint() {
      if (viewer360TurnRightHint) {
        viewer360TurnRightHint.classList.remove('is-visible');
      }
    }

    function hideViewer360Indicator() {
      clearTimeout(indicatorHideTimeout);
      if (viewer360Indicator && viewer360Indicator.classList.contains('is-visible')) {
        viewer360Indicator.classList.remove('is-visible');
        viewer360Indicator.classList.add('is-fading');
      }
    }

    // =========================================================================
    // NATIVE 3D VOLUMETRIC HOLOGRAPHIC AVATAR (LOUNIS)
    // Physical 3D presence inside WebGL world with multi-plane depth separation,
    // fixed world orientation (not billboarding), and 3D zoom-through capability.
    // =========================================================================
    function build3DAvatarHologram() {
      if (avatar3DGroup) return avatar3DGroup;
      if (!scene360 || typeof THREE === 'undefined') return null;

      const group = new THREE.Group();
      const texLoader = new THREE.TextureLoader();

      // Volumetric Hologram Capsule (Floating at eye level y = 0.15)
      const capsuleGroup = new THREE.Group();
      capsuleGroup.position.y = 0.15;

      // 1. Semi-transparent Holographic Cyan Backing (z = -0.01)
      const backingGeo = new THREE.PlaneGeometry(1.75, 2.05);
      const backingMat = new THREE.MeshBasicMaterial({
        color: 0x004052,
        transparent: true,
        opacity: 0.40,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      holoBackingMesh = new THREE.Mesh(backingGeo, backingMat);
      holoBackingMesh.position.z = -0.01;
      capsuleGroup.add(holoBackingMesh);

      // 2. Glowing Neon Cyan Hologram Frame Border (z = 0.01)
      const borderEdges = new THREE.EdgesGeometry(new THREE.PlaneGeometry(1.75, 2.05));
      const borderMat = new THREE.LineBasicMaterial({
        color: 0x00F0FF,
        linewidth: 2,
        transparent: true,
        opacity: 0.95
      });
      const borderLines = new THREE.LineSegments(borderEdges, borderMat);
      borderLines.position.z = 0.01;
      capsuleGroup.add(borderLines);

      // 3. Lounis Character Portrait inside Cyan Frame (z = 0.0)
      const portraitTex = texLoader.load('lounis.webp');
      portraitTex.minFilter = THREE.LinearFilter;
      portraitTex.magFilter = THREE.LinearFilter;
      if (renderer360 && renderer360.capabilities) {
        portraitTex.anisotropy = renderer360.capabilities.getMaxAnisotropy();
      }
      const portraitGeo = new THREE.PlaneGeometry(1.68, 1.68);
      const portraitMat = new THREE.MeshBasicMaterial({
        map: portraitTex,
        transparent: true,
        side: THREE.DoubleSide,
        alphaTest: 0.02,
        depthWrite: false
      });
      const portraitMesh = new THREE.Mesh(portraitGeo, portraitMat);
      portraitMesh.position.set(0, 0.0, 0.0);
      capsuleGroup.add(portraitMesh);

      group.add(capsuleGroup);
      group.userData.capsuleGroup = capsuleGroup;

      scene360.add(group);
      avatar3DGroup = group;

      return avatar3DGroup;
    }

    

    function createNavArrowTexture({ top, mid, bot, shadow, stroke }) {
      if (typeof THREE === 'undefined') return null;
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 512;
      const ctx = canvas.getContext('2d');

      const tipY = 36;
      const headBaseY = 232;
      const baseY = 464;

      ctx.clearRect(0, 0, 512, 512);
      ctx.beginPath();
      ctx.moveTo(256, tipY);
      ctx.lineTo(432, headBaseY);
      ctx.lineTo(328, headBaseY);
      ctx.lineTo(328, baseY);
      ctx.lineTo(184, baseY);
      ctx.lineTo(184, headBaseY);
      ctx.lineTo(80, headBaseY);
      ctx.closePath();

      const grad = ctx.createLinearGradient(256, tipY, 256, baseY);
      grad.addColorStop(0, top);
      grad.addColorStop(0.55, mid);
      grad.addColorStop(1, bot);

      ctx.save();
      ctx.shadowColor = shadow;
      ctx.shadowBlur = 16;
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();

      const strokeGrad = ctx.createLinearGradient(256, tipY, 256, baseY);
      strokeGrad.addColorStop(0, stroke);
      strokeGrad.addColorStop(0.7, stroke);
      strokeGrad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
      ctx.lineWidth = 7;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = strokeGrad;
      ctx.stroke();

      const tex = new THREE.CanvasTexture(canvas);
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      return tex;
    }

    function getNavArrowTexture() {
      if (!navArrowTexture) {
        navArrowTexture = createNavArrowTexture({
          top: 'rgba(255, 255, 255, 0.88)',
          mid: 'rgba(242, 246, 255, 0.52)',
          bot: 'rgba(235, 240, 255, 0.02)',
          shadow: 'rgba(0, 0, 0, 0.25)',
          stroke: 'rgba(255, 255, 255, 0.82)'
        });
      }
      return navArrowTexture;
    }

    function getSceneNavArrowTexture() {
      if (!sceneNavArrowTexture) {
        sceneNavArrowTexture = createNavArrowTexture({
          top: 'rgba(0, 229, 255, 0.90)',
          mid: 'rgba(0, 165, 200, 0.58)',
          bot: 'rgba(10, 58, 76, 0.04)',
          shadow: 'rgba(0, 220, 255, 0.40)',
          stroke: 'rgba(205, 248, 255, 0.88)'
        });
      }
      return sceneNavArrowTexture;
    }

    function getEnterButtonTexture() {
      if (enterButtonTexture || typeof THREE === 'undefined') return enterButtonTexture;
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 512;
      const ctx = canvas.getContext('2d');
      const cx = 256, cy = 256, r = 186;

      ctx.clearRect(0, 0, 512, 512);

      // Translucent cyan-teal glass disc matching info hotspot button
      const grad = ctx.createRadialGradient(cx, cy - 30, 20, cx, cy, r);
      grad.addColorStop(0, 'rgba(32, 195, 220, 0.58)');
      grad.addColorStop(1, 'rgba(10, 95, 118, 0.62)');
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      // 4 segmented bright cyan arcs around the perimeter
      ctx.save();
      ctx.strokeStyle = '#00e5ff';
      ctx.lineWidth = 18;
      ctx.lineCap = 'round';
      ctx.shadowColor = 'rgba(0, 229, 255, 0.7)';
      ctx.shadowBlur = 14;
      const segLen = Math.PI * 0.34;
      for (let i = 0; i < 4; i++) {
        const start = i * (Math.PI / 2) + 0.25;
        ctx.beginPath();
        ctx.arc(cx, cy, r - 4, start, start + segLen);
        ctx.stroke();
      }
      ctx.restore();

      // Crisp white upward arrow inside the cyan circular button (points toward building on ground)
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(256, 134);
      ctx.lineTo(354, 240);
      ctx.lineTo(296, 240);
      ctx.lineTo(296, 366);
      ctx.lineTo(216, 366);
      ctx.lineTo(216, 240);
      ctx.lineTo(158, 240);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.restore();

      enterButtonTexture = new THREE.CanvasTexture(canvas);
      enterButtonTexture.minFilter = THREE.LinearFilter;
      enterButtonTexture.magFilter = THREE.LinearFilter;
      return enterButtonTexture;
    }

    function getTeleportBeamTexture() {
      if (teleportBeamTexture || typeof THREE === 'undefined') return teleportBeamTexture;
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 512;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, 512, 512);

      // Vertical gradient fading smoothly from bright base to transparent top
      const vGrad = ctx.createLinearGradient(0, 512, 0, 0);
      vGrad.addColorStop(0.0, 'rgba(0, 229, 255, 0.88)');
      vGrad.addColorStop(0.25, 'rgba(0, 170, 220, 0.48)');
      vGrad.addColorStop(0.65, 'rgba(0, 130, 195, 0.16)');
      vGrad.addColorStop(1.0, 'rgba(0, 100, 180, 0.0)');
      ctx.fillStyle = vGrad;
      ctx.fillRect(0, 0, 512, 512);

      // Vertical light streaks like a GTA mission beacon
      const streaks = [36, 92, 156, 218, 284, 348, 412, 468];
      streaks.forEach((sx, i) => {
        const w = (i % 2 === 0) ? 10 : 6;
        const hFrac = 0.55 + ((i * 37) % 40) / 100;
        const sGrad = ctx.createLinearGradient(0, 512, 0, 512 * (1 - hFrac));
        sGrad.addColorStop(0.0, 'rgba(205, 250, 255, 0.95)');
        sGrad.addColorStop(0.45, 'rgba(0, 215, 255, 0.50)');
        sGrad.addColorStop(1.0, 'rgba(0, 165, 230, 0.0)');
        ctx.fillStyle = sGrad;
        ctx.fillRect(sx - w / 2, 512 * (1 - hFrac), w, 512 * hFrac);
      });

      teleportBeamTexture = new THREE.CanvasTexture(canvas);
      teleportBeamTexture.wrapS = THREE.RepeatWrapping;
      teleportBeamTexture.minFilter = THREE.LinearFilter;
      teleportBeamTexture.magFilter = THREE.LinearFilter;
      return teleportBeamTexture;
    }

    function createTeleportSpotGroup() {
      const tGroup = new THREE.Group();

      // Subtle ground ring blended into the floor
      const ringGeo = new THREE.RingGeometry(0.56, 0.72, 48);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x00E5FF,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.position.y = 0.012;
      tGroup.add(ringMesh);

      // Soft inner ground glow disc
      const discGeo = new THREE.CircleGeometry(0.58, 48);
      const discMat = new THREE.MeshBasicMaterial({
        color: 0x00A5C8,
        transparent: true,
        opacity: 0.08,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const discMesh = new THREE.Mesh(discGeo, discMat);
      discMesh.rotation.x = -Math.PI / 2;
      discMesh.position.y = 0.008;
      tGroup.add(discMesh);

      // Subtle soft vertical light aura
      const cylGeo = new THREE.CylinderGeometry(0.56, 0.62, 2.2, 36, 1, true);
      const cylMat = new THREE.MeshBasicMaterial({
        map: getTeleportBeamTexture(),
        transparent: true,
        opacity: 0.10,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const cylMesh = new THREE.Mesh(cylGeo, cylMat);
      cylMesh.position.y = 1.1;
      cylMesh.renderOrder = 11;
      tGroup.add(cylMesh);

      // Realistic dark ground contact shadow directly beneath the chest
      const shadowGeo = new THREE.CircleGeometry(0.46, 32);
      const shadowMat = new THREE.MeshBasicMaterial({
        color: 0x000000,
        transparent: true,
        opacity: 0.62,
        depthWrite: false
      });
      const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
      shadowMesh.rotation.x = -Math.PI / 2;
      shadowMesh.position.y = 0.016;
      tGroup.add(shadowMesh);

      // Grounded Starway Chest resting solidly on the floor with warm desert tint
      const chestTex = new THREE.TextureLoader().load('scene 360/chest-preview.webp');
      chestTex.minFilter = THREE.LinearFilter;
      chestTex.magFilter = THREE.LinearFilter;
      const chestGeo = new THREE.PlaneGeometry(0.76, 0.62);
      const chestMat = new THREE.MeshBasicMaterial({
        map: chestTex,
        color: 0xebd9c3,
        transparent: true,
        side: THREE.DoubleSide,
        alphaTest: 0.02,
        depthWrite: true
      });
      const chestMesh = new THREE.Mesh(chestGeo, chestMat);
      chestMesh.position.y = 0.31;
      chestMesh.renderOrder = 9;
      tGroup.add(chestMesh);

      tGroup.userData.ringMesh = ringMesh;
      tGroup.userData.discMesh = discMesh;
      tGroup.userData.cylMesh = cylMesh;
      tGroup.userData.chestMesh = chestMesh;
      tGroup.visible = false;
      return tGroup;
    }

    function createNavArrowGroup() {
      if (!scene360 || typeof THREE === 'undefined') return null;
      const group = new THREE.Group();
      const geo = new THREE.PlaneGeometry(2.3, 2.7);
      const mat = new THREE.MeshBasicMaterial({
        map: getNavArrowTexture(),
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide,
        depthWrite: false,
        depthTest: false
      });
      const arrowMesh = new THREE.Mesh(geo, mat);
      arrowMesh.rotation.x = -Math.PI / 2;
      group.add(arrowMesh);

      const enterBtnGeo = new THREE.PlaneGeometry(1.5, 1.5);
      const enterBtnMat = new THREE.MeshBasicMaterial({
        map: getEnterButtonTexture(),
        transparent: true,
        opacity: 0.58,
        side: THREE.DoubleSide,
        depthWrite: false,
        depthTest: false
      });
      const enterBtnMesh = new THREE.Mesh(enterBtnGeo, enterBtnMat);
      enterBtnMesh.rotation.x = -Math.PI / 2;
      enterBtnMesh.position.y = 0.0;
      enterBtnMesh.visible = false;
      group.add(enterBtnMesh);

      const teleportGroup = createTeleportSpotGroup();
      group.add(teleportGroup);

      group.renderOrder = 8;
      group.userData.arrowMesh = arrowMesh;
      group.userData.enterBtnMesh = enterBtnMesh;
      group.userData.teleportGroup = teleportGroup;
      scene360.add(group);
      return group;
    }

    // Exact indoor floor coordinates analyzed from each interior panorama (centered on floor, opposite doors)
    const QUEST_GROUND_SPOTS = [
      { siteNum: '8', angle: 1.88, dist: 3.2, y: -1.65, isCustom: true },  // Site 8: Watto House open sand floor
      { siteNum: '9', angle: 6.06, dist: 2.5, y: -1.60, isCustom: true },  // Site 9: Small room floor (-32.6 deg pitch)
      { siteNum: '10', angle: 3.80, dist: 2.8, y: -1.65, isCustom: true }, // Site 10: Dark sand floor opposite door
      { siteNum: '11', angle: 1.04, dist: 2.7, y: -1.60, isCustom: true }  // Site 11: Sunlit sand floor opposite door
    ];

    let isChestQuestActive = false;
    let isChestQuestCompleted = false;
    let hasPromptedChestQuest = false;
    let activeQuestChest = null;
    let questChest3DGroup = null;

    function isAngleInFrontOfYaw(angle, refYaw) {
      const twoPI = Math.PI * 2;
      const diff = Math.abs((((angle - refYaw) % twoPI + twoPI * 1.5) % twoPI) - Math.PI);
      return diff < Math.PI * 0.45;
    }

    function positionNavArrowForSite(siteNum) {
      if (!scene360 || typeof THREE === 'undefined') return;
      const siteKey = String(siteNum || '1');
      const rawList = NAV_ARROW_CONFIG[siteKey] || [];
      const list = rawList.filter((c) => !c.isTeleport);
      while (navArrow3DGroups.filter((g) => g !== questChest3DGroup).length < list.length) {
        const g = createNavArrowGroup();
        if (!g) break;
        navArrow3DGroups.push(g);
      }
      let navIdx = 0;
      navArrow3DGroups.forEach((group) => {
        if (group === questChest3DGroup) return;
        const cfg = list[navIdx++];
        if (!cfg) {
          group.visible = false;
          return;
        }
        group.position.set(
          Math.sin(cfg.angle) * cfg.dist,
          -1.55,
          -Math.cos(cfg.angle) * cfg.dist
        );
        group.rotation.set(0, cfg.rotY, 0);
        if (group.userData.arrowMesh) {
          const showGroundArrow = !cfg.isEnter;
          group.userData.arrowMesh.visible = showGroundArrow;
          if (showGroundArrow && group.userData.arrowMesh.material) {
            group.userData.arrowMesh.material.map = cfg.isSceneTransfer
              ? getSceneNavArrowTexture()
              : getNavArrowTexture();
            group.userData.arrowMesh.material.needsUpdate = true;
          }
        }
        if (group.userData.enterBtnMesh) {
          group.userData.enterBtnMesh.visible = !!cfg.isEnter;
        }
        if (group.userData.teleportGroup) {
          group.userData.teleportGroup.visible = false;
        }
        group.userData.navConfig = cfg;
        group.visible = true;
      });

      // Position Quest Chest only when Chest Quest is active & uncollected, never in front of default/arrival view
      if (typeof updateQuestHintHud3D === 'function') {
        updateQuestHintHud3D(siteKey);
      }
      if (!questChest3DGroup) {
        questChest3DGroup = createNavArrowGroup();
        if (questChest3DGroup) {
          navArrow3DGroups.push(questChest3DGroup);
        }
      }
      if (questChest3DGroup) {
        const matchesScene1Building =
          activeQuestChest &&
          (activeQuestChest.siteNum === '10' || activeQuestChest.siteNum === '11') &&
          (siteKey === '10' || siteKey === '11');
        const shouldShowQuestChest =
          isChestQuestActive &&
          !isChestQuestCompleted &&
          activeQuestChest &&
          (activeQuestChest.siteNum === siteKey || matchesScene1Building) &&
          !openedChestSites.has(siteKey);

        if (!shouldShowQuestChest) {
          questChest3DGroup.visible = false;
        } else {
          let spotAngle = activeQuestChest.angle;
          const doorArrow = list.find((c) => c.isEnter);
          if (!activeQuestChest.isCustom && isAngleInFrontOfYaw(spotAngle, yaw360)) {
            spotAngle = (yaw360 + Math.PI * 0.85) % (Math.PI * 2);
            if (doorArrow && !isAngleInFrontOfYaw(spotAngle, (doorArrow.angle + Math.PI) % (Math.PI * 2))) {
              const alt = (yaw360 - Math.PI * 0.85 + Math.PI * 2) % (Math.PI * 2);
              spotAngle = alt;
            }
            activeQuestChest.angle = spotAngle;
          }
          const dist = activeQuestChest.dist || 5.0;
          const yPos = typeof activeQuestChest.y === 'number' ? activeQuestChest.y : -2.05;
          questChest3DGroup.position.set(
            Math.sin(spotAngle) * dist,
            yPos,
            -Math.cos(spotAngle) * dist
          );
          questChest3DGroup.rotation.set(0, 0, 0);
          if (questChest3DGroup.userData.arrowMesh) questChest3DGroup.userData.arrowMesh.visible = false;
          if (questChest3DGroup.userData.enterBtnMesh) questChest3DGroup.userData.enterBtnMesh.visible = false;
          if (questChest3DGroup.userData.teleportGroup) questChest3DGroup.userData.teleportGroup.visible = true;
          questChest3DGroup.userData.navConfig = { isTeleport: true, targetTitle: 'Coffre Starway', angle: spotAngle, dist: dist, y: yPos };
          questChest3DGroup.visible = true;
        }
      }
    }

    

    // =========================================================================
    // 360° CHEST REWARD MODAL & CHROMA-KEY ANIMATION
    // =========================================================================
    // =========================================================================
    // VIRTUAL TOUR PROGRESS & 30s CHEST QUEST CONTROLLER
    // =========================================================================
    const viewer360ProgressHud = document.getElementById('viewer360ProgressHud');
    const viewer360ProgressLabel = document.getElementById('viewer360ProgressLabel');
    const viewer360ProgressCount = document.getElementById('viewer360ProgressCount');
    const viewer360QuestTimerPill = document.getElementById('viewer360QuestTimerPill');
    const viewer360QuestPathArrow = document.getElementById('viewer360QuestPathArrow');

    let questHintHud3DGroup = null;
    let lastQuestHudText = '';
    let lastQuestHudSite = '';

    function buildQuestHintHudTexture(message, isMotivational) {
      const lang = window.__STARWAY_LANG__ || 'fr';
      const isRtl = lang === 'ar';
      const cw = 960;
      const ch = 260;
      const pad = 16;
      const w = cw - pad * 2;
      const h = ch - pad * 2;
      const cut = 40;

      const canvas = document.createElement('canvas');
      canvas.width = cw;
      canvas.height = ch;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, cw, ch);

      ctx.beginPath();
      ctx.moveTo(pad, pad);
      ctx.lineTo(pad + w - cut, pad);
      ctx.lineTo(pad + w, pad + cut);
      ctx.lineTo(pad + w, pad + h);
      ctx.lineTo(pad, pad + h);
      ctx.closePath();

      const bgGrad = ctx.createLinearGradient(0, pad, 0, pad + h);
      bgGrad.addColorStop(0, isMotivational ? 'rgba(0, 108, 130, 0.84)' : 'rgba(0, 86, 110, 0.78)');
      bgGrad.addColorStop(1, 'rgba(0, 42, 58, 0.88)');

      ctx.save();
      ctx.shadowColor = isMotivational ? 'rgba(255, 215, 95, 0.45)' : 'rgba(0, 208, 255, 0.45)';
      ctx.shadowBlur = 18;
      ctx.fillStyle = bgGrad;
      ctx.fill();
      ctx.restore();

      ctx.lineWidth = 3.5;
      ctx.strokeStyle = isMotivational ? '#ffe38a' : '#00D0FF';
      ctx.stroke();

      ctx.save();
      ctx.fillStyle = isMotivational ? '#ffe38a' : '#ffffff';
      ctx.font = '700 38px Poppins, Outfit, Inter, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.direction = isRtl ? 'rtl' : 'ltr';
      const lines = getWrappedCanvasLines(ctx, message, cw - 110);
      const lh = 48;
      const startY = ch / 2 - ((lines.length - 1) * lh) / 2;
      lines.forEach((ln, idx) => {
        ctx.fillText(ln, cw / 2, startY + idx * lh);
      });
      ctx.restore();

      const tex = new THREE.CanvasTexture(canvas);
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      return tex;
    }

    function updateQuestHintHud3D(siteNum) {
      if (!scene360 || typeof THREE === 'undefined') return;
      if (!isChestQuestActive || isChestQuestCompleted || !activeQuestChest) {
        if (questHintHud3DGroup) questHintHud3DGroup.visible = false;
        lastQuestHudText = '';
        return;
      }

      if (!questHintHud3DGroup) {
        questHintHud3DGroup = new THREE.Group();
        const geo = new THREE.PlaneGeometry(17.5, 4.74);
        const mat = new THREE.MeshBasicMaterial({
          transparent: true,
          opacity: 0.94,
          side: THREE.DoubleSide,
          depthWrite: false,
          depthTest: false
        });
        const mesh = new THREE.Mesh(geo, mat);
        questHintHud3DGroup.add(mesh);
        questHintHud3DGroup.renderOrder = 10;
        questHintHud3DGroup.userData.mesh = mesh;
        scene360.add(questHintHud3DGroup);
      }

      const curr = String(siteNum || current360SiteNum || '1');
      const lang = window.__STARWAY_LANG__ || 'fr';
      const dict = TRANSLATIONS[lang] || TRANSLATIONS.fr;
      const isScene1Chest = activeQuestChest.siteNum === '10' || activeQuestChest.siteNum === '11';
      const isAtChestScene = curr === activeQuestChest.siteNum || (isScene1Chest && (curr === '10' || curr === '11'));

      let message = dict.questHudWayfinding || 'Follow the path to find the mystery chest!';
      let isMotivational = false;
      if (questSecondsLeft <= 20) {
        isMotivational = true;
        const useSecond = Math.floor(questSecondsLeft / 5) % 2 === 0;
        message = useSecond
          ? (dict.questHudDontLoseHope || "Don't lose hope!")
          : (dict.questHudAlmostThere || "You're almost there! Keep going!");
      } else if (isAtChestScene) {
        message = dict.questHudInsideRoom || 'The chest is in this room! Look around';
      }

      const mesh = questHintHud3DGroup.userData.mesh;
      const texKey = lang + '|' + message;
      if (mesh && lastQuestHudText !== texKey) {
        lastQuestHudText = texKey;
        if (mesh.material.map) mesh.material.map.dispose();
        mesh.material.map = buildQuestHintHudTexture(message, isMotivational);
        mesh.material.needsUpdate = true;
      }

      // Position fixed in 3D world space on the player's side, in open sky slightly above buildings,
      // initially peeking into the edge of the view field so the user knows to turn and read it
      if (lastQuestHudSite !== curr || !questHintHud3DGroup.visible) {
        lastQuestHudSite = curr;
        let sideSign = (parseInt(curr, 10) % 2 === 0) ? 1 : -1;
        if (curr === '2' || (guideHud3DGroup && guideHud3DGroup.visible)) {
          const guideAngle = guideHud3DGroup
            ? Math.atan2(guideHud3DGroup.position.x, -guideHud3DGroup.position.z)
            : 1.38;
          let guideRel = guideAngle - yaw360;
          while (guideRel > Math.PI) guideRel -= Math.PI * 2;
          while (guideRel < -Math.PI) guideRel += Math.PI * 2;
          sideSign = guideRel >= 0 ? -1 : 1;
        }
        const vFovHalf = camera360 ? THREE.MathUtils.degToRad(camera360.fov * 0.5) : 0.55;
        const hFovHalf = camera360 ? Math.atan(Math.tan(vFovHalf) * (camera360.aspect || 1.8)) : 0.88;
        const hudHalfAngW = Math.atan((17.5 * 0.5) / 32);
        const edgeOffset = hFovHalf + hudHalfAngW * 0.35;
        const hudAngle = (yaw360 + sideSign * edgeOffset + Math.PI * 2) % (Math.PI * 2);
        const hudDist = 32;
        questHintHud3DGroup.userData.hudAngle = hudAngle;
        questHintHud3DGroup.userData.hudDist = hudDist;
        questHintHud3DGroup.position.set(
          Math.sin(hudAngle) * hudDist,
          9.4,
          -Math.cos(hudAngle) * hudDist
        );
        questHintHud3DGroup.lookAt(0, 0, 0);
      }
      questHintHud3DGroup.visible = true;
    }

    function getQuestPathTargetAngle() {
      if (!isChestQuestActive || isChestQuestCompleted || !activeQuestChest) return null;
      const curr = String(current360SiteNum || '1');
      const isScene1Chest = activeQuestChest.siteNum === '10' || activeQuestChest.siteNum === '11';
      const isAtChestScene = curr === activeQuestChest.siteNum || (isScene1Chest && (curr === '10' || curr === '11'));

      if (isAtChestScene) {
        return activeQuestChest.angle;
      }

      // BFS on NAV_ARROW_CONFIG to find the next navigation step toward the chest scene
      const targets = isScene1Chest ? new Set(['10', '11']) : new Set([activeQuestChest.siteNum]);
      const queue = [[curr, null]];
      const visited = new Set([curr]);
      while (queue.length > 0) {
        const [node, firstAngle] = queue.shift();
        const edges = NAV_ARROW_CONFIG[node] || [];
        for (const edge of edges) {
          if (edge.isTeleport || !edge.targetSite) continue;
          const next = String(edge.targetSite);
          const stepAngle = firstAngle !== null ? firstAngle : edge.angle;
          if (targets.has(next)) return stepAngle;
          if (!visited.has(next)) {
            visited.add(next);
            queue.push([next, stepAngle]);
          }
        }
      }
      return null;
    }
    const viewer360QuestTimerIntro = document.getElementById('viewer360QuestTimerIntro');
    const viewer360QuestModal = document.getElementById('viewer360QuestModal');
    const viewer360QuestTitle = document.getElementById('viewer360QuestTitle');
    const viewer360QuestBody = document.getElementById('viewer360QuestBody');
    const viewer360QuestStartBtn = document.getElementById('viewer360QuestStartBtn');

    const mapFindChestBtn = document.getElementById('mapFindChestBtn');
    const arFindChestBtn = document.getElementById('arFindChestBtn');
    const TOTAL_TOUR_PLACES = Object.keys(PANORAMA_360_IMAGES).length;
    const QUEST_UNLOCK_SCENES = 3;
    const SITE_TO_SCENE_ZONE = {
      '1': 'mos_espa_entrance',
      '2': 'mos_espa_entrance',
      '3': 'mos_espa_entrance',
      '4': 'mos_espa_entrance',
      '10': 'mos_espa_entrance',
      '11': 'mos_espa_entrance',
      '5': 'mos_espa_market',
      '6': 'mos_espa_market',
      '8': 'mos_espa_market',
      '7': 'mos_espa_alleys',
      '9': 'mos_espa_alleys',
      '12': 'mos_espa_alleys',
      '13': 'ong_jemel',
      '14': 'ong_jemel'
    };
    const visited360Sites = new Set();
    const visitedSceneZones = new Set();
    let isChestQuestUnlocked = false;
    let questModalMode = 'unlock'; // 'unlock' | 'timeout'
    let questCountdownTimer = null;
    const QUEST_DURATION_SECONDS = 60;
    const QUEST_COOLDOWN_MS = 12 * 60 * 60 * 1000;
    let questSecondsLeft = QUEST_DURATION_SECONDS;
    let questPromptTimer = null;
    let questCooldownUntil = 0;
    let questCooldownInterval = null;
    try {
      const savedCd = Number(localStorage.getItem('starway_quest_cooldown_until') || '0');
      if (savedCd > Date.now()) {
        questCooldownUntil = savedCd;
        isChestQuestUnlocked = true;
      }
    } catch (e) {}

    function formatHms(ms) {
      const totalSec = Math.max(0, Math.ceil(ms / 1000));
      const h = Math.floor(totalSec / 3600);
      const m = Math.floor((totalSec % 3600) / 60);
      const s = totalSec % 60;
      const pad = (n) => (n < 10 ? '0' + n : '' + n);
      return pad(h) + ':' + pad(m) + ':' + pad(s);
    }

    const QUEST_SCENE_HINTS = {
      '8': { fr: 'Scène 2 • Le Marché de Mos Espa (Boutique de Watto)', en: 'Scene 2 • Mos Espa Market Watto House', ar: 'المشهد 2 • سوق موس إسبا منزل واتو' },
      '9': { fr: 'Scène 3 • Les Ruelles de Mos Espa', en: 'Scene 3 • Mos Espa Streets', ar: 'المشهد 3 • شوارع موس إسبا' },
      '10': { fr: 'Scène 1 • Mos Espa', en: 'Scene 1 • Mos Espa', ar: 'المشهد 1 • موس إسبا' },
      '11': { fr: 'Scène 1 • Mos Espa', en: 'Scene 1 • Mos Espa', ar: 'المشهد 1 • موس إسبا' },
      '13': { fr: "Scène 4 • Canyon d'Ong Jemel", en: 'Scene 4 • Ong Jmal Canyon', ar: 'المشهد 4 • وادي عنق الجمل' },
      '14': { fr: "Scène 4 • Canyon d'Ong Jemel", en: 'Scene 4 • Ong Jmal Canyon', ar: 'المشهد 4 • وادي عنق الجمل' }
    };

    function updateTourProgressUI() {
      const lang = window.__STARWAY_LANG__ || 'fr';
      const dict = TRANSLATIONS[lang] || TRANSLATIONS.fr;
      if (typeof updateQuestHintHud3D === 'function') {
        updateQuestHintHud3D(current360SiteNum);
      }
      if (viewer360ProgressHud) {
        viewer360ProgressHud.classList.toggle('is-quest-active', isChestQuestActive);
      }
      if (viewer360ProgressLabel) {
        viewer360ProgressLabel.hidden = false;
        if (isChestQuestActive) {
          const currKey = String(current360SiteNum || '1');
          const currHint = QUEST_SCENE_HINTS[currKey];
          const fallbackName = String(current360SiteTitle || 'Mos Espa')
            .replace(/^Site\s*\d+\s*•\s*/i, '')
            .trim();
          viewer360ProgressLabel.textContent = (currHint && (currHint[lang] || currHint.fr)) || fallbackName;
        } else {
          viewer360ProgressLabel.textContent = dict.tourProgressLabel || 'Lieux visités';
        }
      }
      if (viewer360ProgressCount) {
        viewer360ProgressCount.hidden = isChestQuestActive;
        viewer360ProgressCount.textContent = visited360Sites.size + '/' + TOTAL_TOUR_PLACES;
      }
      if (viewer360QuestPathArrow) {
        viewer360QuestPathArrow.hidden = !isChestQuestActive || isChestQuestCompleted;
      }
      const sec = Math.max(0, questSecondsLeft);
      const mins = Math.floor(sec / 60);
      const rem = sec % 60;
      const mmss = (mins < 10 ? '0' + mins : mins) + ':' + (rem < 10 ? '0' + rem : rem);

      if (viewer360QuestTimerPill) {
        viewer360QuestTimerPill.hidden = !isChestQuestActive;
        viewer360QuestTimerPill.textContent = mmss;
        viewer360QuestTimerPill.classList.toggle('is-urgent', isChestQuestActive && sec <= 10);
      }

      if (arFindChestBtn) {
      arFindChestBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!isChestQuestUnlocked || isChestQuestCompleted) return;
        triggerHaptic(35);
        playHoloClick('high');
        const lang = window.__STARWAY_LANG__ || 'fr';
        const dict = TRANSLATIONS[lang] || TRANSLATIONS.fr;
        if (cameraStatusMsg) {
          cameraStatusMsg.textContent = dict.questFindHint || 'Trouvez le coffre !';
        }
        if (!isChestQuestActive) {
          isChestQuestActive = true;
          questSecondsLeft = QUEST_DURATION_SECONDS;
          stopChestQuestTimer();
          arFindChestBtn.textContent = formatMmSs(questSecondsLeft);
          questCountdownTimer = setInterval(() => {
            if (!isChestQuestActive || isChestQuestCompleted) {
              stopChestQuestTimer();
              return;
            }
            questSecondsLeft = Math.max(0, questSecondsLeft - 1);
            arFindChestBtn.textContent = formatMmSs(questSecondsLeft);
            if (questSecondsLeft <= 0) {
              isChestQuestActive = false;
              stopChestQuestTimer();
              arFindChestBtn.textContent = dict.mapFindChestBtn || 'Trouver le coffre';
              openChestQuestModal('timeout');
            }
          }, 1000);
        }
      });
      arFindChestBtn.addEventListener('mouseenter', () => playHoloHover());
    }

    if (mapFindChestBtn) {
        const now = Date.now();
        const inCooldown = questCooldownUntil > now;
        mapFindChestBtn.hidden = !isChestQuestUnlocked || isChestQuestCompleted;
        mapFindChestBtn.disabled = false;
        mapFindChestBtn.classList.toggle('is-cooldown', inCooldown && !isChestQuestActive);
        if (isChestQuestActive) {
          mapFindChestBtn.textContent = mmss;
        } else if (inCooldown) {
          mapFindChestBtn.textContent = (dict.questCooldownPrefix || 'Try in ') + formatHms(questCooldownUntil - now);
        } else {
          mapFindChestBtn.textContent = dict.mapFindChestBtn || 'Trouver le coffre';
        }
      }
    }

    function startCooldownTick() {
      if (questCooldownInterval) clearInterval(questCooldownInterval);
      questCooldownInterval = setInterval(() => {
        const rem = questCooldownUntil - Date.now();
        if (rem <= 0) {
          questCooldownUntil = 0;
          try { localStorage.removeItem('starway_quest_cooldown_until'); } catch (e) {}
          clearInterval(questCooldownInterval);
          questCooldownInterval = null;
        } else if (questModalMode === 'timeout' && viewer360QuestModal && viewer360QuestModal.classList.contains('is-visible')) {
          const lang = window.__STARWAY_LANG__ || 'fr';
          const dict = TRANSLATIONS[lang] || TRANSLATIONS.fr;
          if (viewer360QuestBody) {
            viewer360QuestBody.textContent = (dict.questTimeoutBody || '') + '\n' + (dict.questCooldownPrefix || 'Try in ') + formatHms(rem);
          }
        }
        updateTourProgressUI();
      }, 1000);
    }
    if (questCooldownUntil > Date.now()) {
      startCooldownTick();
      updateTourProgressUI();
    }

    function openChestQuestModal(mode = 'unlock') {
      if (!viewer360QuestModal) return;
      questModalMode = mode === true ? 'timeout' : (mode === false ? 'unlock' : mode);
      const isTimeout = questModalMode === 'timeout';
      const lang = window.__STARWAY_LANG__ || 'fr';
      const dict = TRANSLATIONS[lang] || TRANSLATIONS.fr;
      if (viewer360QuestTitle) {
        viewer360QuestTitle.textContent = isTimeout
          ? (dict.questTimeoutTitle || 'Temps écoulé !')
          : (dict.questUnlockedTitle || 'Quête du Coffre débloquée !');
      }
      if (viewer360QuestBody) {
        if (isTimeout) {
          const rem = Math.max(0, questCooldownUntil - Date.now());
          viewer360QuestBody.textContent = (dict.questTimeoutBody || 'Time ran out.') + '\n' + (dict.questCooldownPrefix || 'Try in ') + formatHms(rem);
        } else {
          viewer360QuestBody.textContent = dict.questUnlockedBody || '';
        }
      }
      if (viewer360QuestStartBtn) {
        viewer360QuestStartBtn.textContent = isTimeout
          ? (dict.questOkBtn || 'OK')
          : (dict.questUnlockedConfirm || 'Confirmer');
      }
      viewer360QuestModal.classList.add('is-visible');
      viewer360QuestModal.setAttribute('aria-hidden', 'false');
      playHoloOpen();
      playDialogVoice(isTimeout ? 'quest-timeout' : 'quest-unlocked');
    }

    function stopChestQuestTimer() {
      if (questCountdownTimer) {
        clearInterval(questCountdownTimer);
        questCountdownTimer = null;
      }
    }

    function startChestQuest() {
      stopChestQuestTimer();
      stopDialogVoice();
      if (viewer360QuestModal) {
        viewer360QuestModal.classList.remove('is-visible');
        viewer360QuestModal.setAttribute('aria-hidden', 'true');
      }

      isChestQuestActive = true;
      isChestQuestCompleted = false;
      questSecondsLeft = QUEST_DURATION_SECONDS;
      if (viewer360SceneIntro) {
        clearTimeout(sceneIntroTimeout);
        viewer360SceneIntro.classList.remove('is-visible', 'is-fading');
      }

      // Pick a randomized flat-ground spot (preferring a different scene or behind/side of current view)
      const candidates = QUEST_GROUND_SPOTS.filter((s) => !openedChestSites.has(s.siteNum));
      const pool = candidates.length > 0 ? candidates : QUEST_GROUND_SPOTS;
      const nonCurrent = pool.filter((s) => s.siteNum !== String(current360SiteNum));
      const pickPool = nonCurrent.length > 0 ? nonCurrent : pool;
      const chosen = pickPool[Math.floor(Math.random() * pickPool.length)];
      activeQuestChest = {
        siteNum: chosen.siteNum,
        angle: chosen.angle,
        dist: chosen.dist,
        y: typeof chosen.y === 'number' ? chosen.y : -1.68,
        isCustom: !!chosen.isCustom
      };

      positionNavArrowForSite(current360SiteNum);
      updateTourProgressUI();

      // Show 30s in front of user, then slide to top and minimize
      if (viewer360QuestTimerIntro) {
        viewer360QuestTimerIntro.textContent = '01:00';
        viewer360QuestTimerIntro.classList.remove('is-minimizing');
        viewer360QuestTimerIntro.classList.add('is-showing');
        setTimeout(() => {
          viewer360QuestTimerIntro.classList.remove('is-showing');
          viewer360QuestTimerIntro.classList.add('is-minimizing');
        }, 700);
      }

      questCountdownTimer = setInterval(() => {
        if (!isChestQuestActive || isChestQuestCompleted) {
          stopChestQuestTimer();
          return;
        }
        questSecondsLeft--;
        updateTourProgressUI();
        if (questSecondsLeft <= 0) {
          stopChestQuestTimer();
          isChestQuestActive = false;
          activeQuestChest = null;
          questCooldownUntil = Date.now() + QUEST_COOLDOWN_MS;
          try { localStorage.setItem('starway_quest_cooldown_until', String(questCooldownUntil)); } catch (e) {}
          startCooldownTick();
          positionNavArrowForSite(current360SiteNum);
          updateTourProgressUI();
          openChestQuestModal('timeout');
        }
      }, 1000);
    }

    if (viewer360QuestStartBtn) {
      viewer360QuestStartBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        triggerHaptic(30);
        playHoloClick('high');
        if (viewer360QuestModal) {
          viewer360QuestModal.classList.remove('is-visible');
          viewer360QuestModal.setAttribute('aria-hidden', 'true');
        }
        if (questModalMode === 'timeout') {
          // Return to Map screen on OK after timeout (if in 360° viewer)
          if (isViewer360Open) closeViewer360();
        }
      });
    }

    if (arFindChestBtn) {
      arFindChestBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!isChestQuestUnlocked || isChestQuestCompleted) return;
        triggerHaptic(35);
        playHoloClick('high');
        const lang = window.__STARWAY_LANG__ || 'fr';
        const dict = TRANSLATIONS[lang] || TRANSLATIONS.fr;
        if (cameraStatusMsg) {
          cameraStatusMsg.textContent = dict.questFindHint || 'Trouvez le coffre !';
        }
        if (!isChestQuestActive) {
          isChestQuestActive = true;
          questSecondsLeft = QUEST_DURATION_SECONDS;
          stopChestQuestTimer();
          arFindChestBtn.textContent = formatMmSs(questSecondsLeft);
          questCountdownTimer = setInterval(() => {
            if (!isChestQuestActive || isChestQuestCompleted) {
              stopChestQuestTimer();
              return;
            }
            questSecondsLeft = Math.max(0, questSecondsLeft - 1);
            arFindChestBtn.textContent = formatMmSs(questSecondsLeft);
            if (questSecondsLeft <= 0) {
              isChestQuestActive = false;
              stopChestQuestTimer();
              arFindChestBtn.textContent = dict.mapFindChestBtn || 'Trouver le coffre';
              openChestQuestModal('timeout');
            }
          }, 1000);
        }
      });
      arFindChestBtn.addEventListener('mouseenter', () => playHoloHover());
    }

    if (mapFindChestBtn) {
      mapFindChestBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!isChestQuestUnlocked || isChestQuestCompleted) return;
        if (questCooldownUntil > Date.now()) {
          // Prototype mode: allow clicking during 12h cooldown to retry immediately
          questCooldownUntil = 0;
          try { localStorage.removeItem('starway_quest_cooldown_until'); } catch (err) {}
          if (questCooldownInterval) {
            clearInterval(questCooldownInterval);
            questCooldownInterval = null;
          }
        }
        triggerHaptic(35);
        playHoloClick('high');
        if (isChestQuestActive) {
          // Resume already-running quest without resetting timer or spawning a new quest
          openViewer360(current360SiteNum || '1', current360SiteTitle || 'Site 1 • Entrée de Mos Espa');
          return;
        }
        isChestQuestActive = true;
        openViewer360('1', 'Site 1 • Entrée de Mos Espa');
        startChestQuest();
      });
      mapFindChestBtn.addEventListener('mouseenter', () => playHoloHover());
    }

    function markSiteVisited(siteNum) {
      const key = String(siteNum || '1');
      if (!PANORAMA_360_IMAGES[key]) return;
      visited360Sites.add(key);
      const zone = SITE_TO_SCENE_ZONE[key] || key;
      visitedSceneZones.add(zone);
      updateTourProgressUI();
      if (
        visitedSceneZones.size >= QUEST_UNLOCK_SCENES &&
        !isChestQuestUnlocked &&
        !isChestQuestCompleted
      ) {
        isChestQuestUnlocked = true;
        if (arFindChestBtn) {
      arFindChestBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!isChestQuestUnlocked || isChestQuestCompleted) return;
        triggerHaptic(35);
        playHoloClick('high');
        const lang = window.__STARWAY_LANG__ || 'fr';
        const dict = TRANSLATIONS[lang] || TRANSLATIONS.fr;
        if (cameraStatusMsg) {
          cameraStatusMsg.textContent = dict.questFindHint || 'Trouvez le coffre !';
        }
        if (!isChestQuestActive) {
          isChestQuestActive = true;
          questSecondsLeft = QUEST_DURATION_SECONDS;
          stopChestQuestTimer();
          arFindChestBtn.textContent = formatMmSs(questSecondsLeft);
          questCountdownTimer = setInterval(() => {
            if (!isChestQuestActive || isChestQuestCompleted) {
              stopChestQuestTimer();
              return;
            }
            questSecondsLeft = Math.max(0, questSecondsLeft - 1);
            arFindChestBtn.textContent = formatMmSs(questSecondsLeft);
            if (questSecondsLeft <= 0) {
              isChestQuestActive = false;
              stopChestQuestTimer();
              arFindChestBtn.textContent = dict.mapFindChestBtn || 'Trouver le coffre';
              openChestQuestModal('timeout');
            }
          }, 1000);
        }
      });
      arFindChestBtn.addEventListener('mouseenter', () => playHoloHover());
    }

    if (mapFindChestBtn) {
          mapFindChestBtn.hidden = false;
        }
        if (!hasPromptedChestQuest) {
          hasPromptedChestQuest = true;
          if (questPromptTimer) clearTimeout(questPromptTimer);
          questPromptTimer = setTimeout(() => {
            if (isViewer360Open && !isChestQuestActive && !isChestQuestCompleted) {
              openChestQuestModal('unlock');
            }
          }, 700);
        }
      }
    }

    const viewer360ChestModal = document.getElementById('viewer360ChestModal');
    const viewer360ChestStage = document.getElementById('viewer360ChestStage');
    const viewer360ChestGlow = document.getElementById('viewer360ChestGlow');
    const viewer360ChestBurst = document.getElementById('viewer360ChestBurst');
    const viewer360ChestCanvas = document.getElementById('viewer360ChestCanvas');
    const viewer360ChestVideo = document.getElementById('viewer360ChestVideo');
    const viewer360ChestReward = document.getElementById('viewer360ChestReward');
    const viewer360ChestCouponImg = document.getElementById('viewer360ChestCouponImg');
    const viewer360ChestCodeInput = document.getElementById('viewer360ChestCodeInput');
    const viewer360ChestDownloadBtn = document.getElementById('viewer360ChestDownloadBtn');
    const viewer360ChestConfirmBtn = document.getElementById('viewer360ChestConfirmBtn');
    const CHEST_COUPON_TIERS = [
      { pct: 10, src: 'scene 360/discount_coupon_cards_webp/discount_coupon_10_off.webp' },
      { pct: 20, src: 'scene 360/discount_coupon_cards_webp/discount_coupon_20_off.webp' },
      { pct: 30, src: 'scene 360/discount_coupon_cards_webp/discount_coupon_30_off.webp' },
      { pct: 40, src: 'scene 360/discount_coupon_cards_webp/discount_coupon_40_off.webp' },
      { pct: 50, src: 'scene 360/discount_coupon_cards_webp/discount_coupon_50_off.webp' }
    ];
    const openedChestSites = new Set();
    let hasRevealedChestReward = false;
    let chestSettleTimer = null;
    let activeRewardPct = 50;
    let activeRewardCode = '';

    function generateDiscountCode(pct) {
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      let suffix = '';
      for (let i = 0; i < 4; i++) {
        suffix += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      return 'STARWAY-' + pct + '-' + suffix;
    }

    function downloadCustomCouponCard() {
      const code = activeRewardCode || (viewer360ChestCodeInput && viewer360ChestCodeInput.value) || 'STARWAY-50-VIP';
      const pct = activeRewardPct || 50;
      const canvas = document.createElement('canvas');
      canvas.width = 900;
      canvas.height = 540;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Dark Starway cosmic background
      const bg = ctx.createLinearGradient(0, 0, 900, 540);
      bg.addColorStop(0, '#070b14');
      bg.addColorStop(0.55, '#0b182a');
      bg.addColorStop(1, '#121a28');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 900, 540);

      // Subtle radial gold/cyan aura
      const glow = ctx.createRadialGradient(450, 260, 30, 450, 260, 380);
      glow.addColorStop(0, 'rgba(0, 208, 255, 0.16)');
      glow.addColorStop(0.6, 'rgba(255, 210, 70, 0.08)');
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, 900, 540);

      // Outer stylized border
      ctx.strokeStyle = '#00d0ff';
      ctx.lineWidth = 4;
      ctx.strokeRect(24, 24, 852, 492);
      ctx.strokeStyle = 'rgba(255, 227, 138, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(36, 36, 828, 468);

      const finishAndDownload = () => {
        const lang = window.__STARWAY_LANG__ || 'fr';
        const dict = TRANSLATIONS[lang] || TRANSLATIONS.fr;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffe38a';
        ctx.font = 'bold 24px "Segoe UI", sans-serif';
        ctx.fillText(dict.chestVoucherBanner || 'FÉLICITATIONS • RÉCOMPENSE GALACTIQUE', 450, 195);

        ctx.fillStyle = '#6cf4ff';
        ctx.font = 'bold 60px "Segoe UI", sans-serif';
        ctx.fillText(pct + (dict.chestVoucherOff || '% DE REMISE'), 450, 272);

        ctx.fillStyle = '#d6e4f0';
        ctx.font = '18px "Segoe UI", sans-serif';
        ctx.fillText(dict.chestVoucherValid || 'Valable pour votre prochaine visite à Tozeur, hôtel partenaire ou livre Starway', 450, 322);

        // Code box
        ctx.fillStyle = 'rgba(4, 10, 20, 0.92)';
        ctx.fillRect(210, 360, 480, 76);
        ctx.strokeStyle = '#00d0ff';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(210, 360, 480, 76);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 34px Consolas, monospace';
        ctx.fillText(code, 450, 410);

        ctx.fillStyle = '#8aa4bc';
        ctx.font = '14px "Segoe UI", sans-serif';
        ctx.fillText(dict.chestVoucherFooter || 'Présentez ce bon officiel Starway lors de votre réservation', 450, 474);

        canvas.toBlob((blob) => {
          if (!blob) return;
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = 'starway-discount-' + pct + 'off-' + code + '.png';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(() => URL.revokeObjectURL(url), 2000);
        }, 'image/png');
      };

      const logo = new Image();
      logo.onload = () => {
        const targetH = 82;
        const targetW = (logo.naturalWidth / (logo.naturalHeight || 1)) * targetH;
        ctx.drawImage(logo, (900 - targetW) / 2, 58, targetW, targetH);
        finishAndDownload();
      };
      logo.onerror = finishAndDownload;
      logo.src = 'assets/brand/logo-negative.svg';
    }
    let chestChromaRenderer = null;
    let chestChromaRafId = null;
    let isChestAnimPlaying = false;
    let chestAnimStartTime = 0;

    function initChestChroma() {
      if (chestChromaRenderer || !viewer360ChestCanvas || !viewer360ChestVideo) return chestChromaRenderer;
      const gl = viewer360ChestCanvas.getContext('webgl', { alpha: true, premultipliedAlpha: false })
              || viewer360ChestCanvas.getContext('experimental-webgl', { alpha: true, premultipliedAlpha: false });

      if (gl) {
        const vsSrc = `
          attribute vec2 a_pos;
          attribute vec2 a_uv;
          varying vec2 v_uv;
          void main() {
            gl_Position = vec4(a_pos, 0.0, 1.0);
            v_uv = a_uv;
          }
        `;
        const fsSrc = `
          precision mediump float;
          uniform sampler2D u_tex;
          varying vec2 v_uv;
          void main() {
            vec4 col = texture2D(u_tex, v_uv);
            float maxRB = max(col.r, col.b);
            float greenness = col.g - maxRB;
            float keyMask = smoothstep(0.05, 0.17, greenness) * smoothstep(0.12, 0.25, col.g);
            float alpha = 1.0 - keyMask;
            float spill = smoothstep(0.0, 0.14, greenness);
            col.g = mix(col.g, min(col.g, maxRB * 0.96 + 0.02), spill);
            gl_FragColor = vec4(col.rgb * alpha, alpha);
          }
        `;

        const compile = (type, src) => {
          const s = gl.createShader(type);
          gl.shaderSource(s, src);
          gl.compileShader(s);
          return s;
        };

        const prog = gl.createProgram();
        gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSrc));
        gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSrc));
        gl.linkProgram(prog);
        gl.useProgram(prog);

        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
          -1, -1, 0, 1,
           1, -1, 1, 1,
          -1,  1, 0, 0,
           1,  1, 1, 0
        ]), gl.STATIC_DRAW);

        const aPos = gl.getAttribLocation(prog, 'a_pos');
        const aUv = gl.getAttribLocation(prog, 'a_uv');
        gl.enableVertexAttribArray(aPos);
        gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 16, 0);
        gl.enableVertexAttribArray(aUv);
        gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 16, 8);

        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

        chestChromaRenderer = () => {
          if (viewer360ChestVideo.readyState < 2) return;
          const vw = viewer360ChestVideo.videoWidth || 540;
          const vh = viewer360ChestVideo.videoHeight || 960;
          if (viewer360ChestCanvas.width !== vw || viewer360ChestCanvas.height !== vh) {
            viewer360ChestCanvas.width = vw;
            viewer360ChestCanvas.height = vh;
          }
          gl.viewport(0, 0, viewer360ChestCanvas.width, viewer360ChestCanvas.height);
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, viewer360ChestVideo);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        };
      }
      return chestChromaRenderer;
    }

    function renderChestChromaLoop() {
      if (!isChestAnimPlaying) return;
      const elapsed = (performance.now() - chestAnimStartTime) / 1000;

      // Game-inspired chest opening curve (FIFA / LoL Hextech style):
      // Phase 1 (0..0.55s): slower build-up, intensifying shake & golden charge
      // Phase 2 (0.55s+): rapid acceleration + explosive golden-white burst
      if (viewer360ChestVideo) {
        if (elapsed < 0.55) {
          viewer360ChestVideo.playbackRate = 0.85 + (elapsed / 0.55) * 0.35;
        } else {
          const ramp = Math.min(1, (elapsed - 0.55) / 0.75);
          viewer360ChestVideo.playbackRate = 1.2 + ramp * 1.15;
        }
      }

      if (viewer360ChestStage) {
        if (elapsed < 0.65) {
          const charge = elapsed / 0.65;
          const shakeAmp = charge * 7;
          const sx = (Math.sin(elapsed * 68) * shakeAmp).toFixed(2);
          const sy = (Math.cos(elapsed * 82) * shakeAmp * 0.7).toFixed(2);
          const swell = (1 + charge * 0.06).toFixed(4);
          viewer360ChestStage.style.transform = `translate(${sx}px, calc(-14% + ${sy}px)) scale(${swell})`;
        } else {
          const settle = Math.max(0, 1 - (elapsed - 0.65) / 0.35);
          const pop = (1.08 - (1 - settle) * 0.06).toFixed(4);
          viewer360ChestStage.style.transform = `translateY(-14%) scale(${pop})`;
        }
      }

      if (viewer360ChestGlow) {
        const charge = Math.min(1, elapsed / 0.65);
        viewer360ChestGlow.style.animation = 'none';
        viewer360ChestGlow.style.opacity = (0.85 + charge * 0.15).toFixed(3);
        viewer360ChestGlow.style.transform = `translate(-50%, -50%) scale(${(1 + charge * 0.45).toFixed(3)})`;
      }

      if (viewer360ChestBurst) {
        if (elapsed >= 0.45 && elapsed < 1.35) {
          const bp = (elapsed - 0.45) / 0.9;
          const burstOp = bp < 0.25 ? (bp / 0.25) : Math.max(0, 1 - (bp - 0.25) / 0.75);
          const burstScale = 0.35 + bp * 1.75;
          viewer360ChestBurst.style.opacity = burstOp.toFixed(3);
          viewer360ChestBurst.style.transform = `translate(-50%, -50%) scale(${burstScale.toFixed(3)})`;
        } else if (elapsed >= 1.35) {
          viewer360ChestBurst.style.opacity = '0';
        }
      }

      if (!hasRevealedChestReward && viewer360ChestVideo) {
        const dur = viewer360ChestVideo.duration || 10.02;
        const vidProgress = viewer360ChestVideo.currentTime / dur;
        if (vidProgress >= 0.52) {
          revealChestCouponReward();
        }
      }

      const draw = initChestChroma();
      if (draw) draw();
      chestChromaRafId = requestAnimationFrame(renderChestChromaLoop);
    }

    function revealChestCouponReward() {
      if (hasRevealedChestReward) return;
      hasRevealedChestReward = true;
      if (viewer360ChestStage) viewer360ChestStage.classList.add('is-reward-shown');
      if (viewer360ChestReward) {
        viewer360ChestReward.classList.add('is-revealed');
        viewer360ChestReward.setAttribute('aria-hidden', 'false');
      }
      if (chestSettleTimer) clearTimeout(chestSettleTimer);
      chestSettleTimer = setTimeout(() => {
        if (viewer360ChestStage) viewer360ChestStage.classList.add('is-reward-gone');
        if (viewer360ChestReward) viewer360ChestReward.classList.add('is-settled');
        playDialogVoice('chest-congrats');
      }, 720);
    }

    function resetChestVisualEffects() {
      hasRevealedChestReward = false;
      if (chestSettleTimer) {
        clearTimeout(chestSettleTimer);
        chestSettleTimer = null;
      }
      if (viewer360ChestReward) {
        viewer360ChestReward.classList.remove('is-revealed', 'is-settled');
        viewer360ChestReward.setAttribute('aria-hidden', 'true');
      }
      if (viewer360ChestStage) {
        viewer360ChestStage.classList.remove('is-playing', 'is-reward-shown', 'is-reward-gone');
        viewer360ChestStage.style.transform = '';
      }
      if (viewer360ChestGlow) {
        viewer360ChestGlow.style.animation = '';
        viewer360ChestGlow.style.opacity = '';
        viewer360ChestGlow.style.transform = '';
      }
      if (viewer360ChestBurst) {
        viewer360ChestBurst.style.opacity = '0';
        viewer360ChestBurst.style.transform = 'translate(-50%, -50%) scale(0.2)';
      }
    }

    function openViewer360ChestModal() {
      if (!viewer360ChestModal) return;
      if (isChestQuestActive) {
        isChestQuestCompleted = true;
        isChestQuestActive = false;
        stopChestQuestTimer();
        updateTourProgressUI();
        if (mapFindChestBtn) mapFindChestBtn.hidden = true;
        if (arFindChestBtn) arFindChestBtn.hidden = true;
      }
      isChestAnimPlaying = false;
      if (chestChromaRafId) cancelAnimationFrame(chestChromaRafId);
      resetChestVisualEffects();
      if (viewer360ChestVideo) {
        viewer360ChestVideo.pause();
        viewer360ChestVideo.currentTime = 0;
        viewer360ChestVideo.playbackRate = 1.0;
      }
      viewer360ChestModal.classList.add('is-visible');
      viewer360ChestModal.setAttribute('aria-hidden', 'false');
      playGameSfx('assets/audio/chest-found.mp3', 0.85);
    }

    function closeViewer360ChestModal() {
      if (!viewer360ChestModal) return;
      stopDialogVoice();
      isChestAnimPlaying = false;
      if (chestChromaRafId) cancelAnimationFrame(chestChromaRafId);
      if (viewer360ChestVideo) {
        viewer360ChestVideo.pause();
        viewer360ChestVideo.currentTime = 0;
        viewer360ChestVideo.playbackRate = 1.0;
      }
      resetChestVisualEffects();
      viewer360ChestModal.classList.remove('is-visible');
      viewer360ChestModal.setAttribute('aria-hidden', 'true');
    }

    function playViewer360ChestAnimation() {
      if (!viewer360ChestVideo || !viewer360ChestStage || isChestAnimPlaying || hasRevealedChestReward) return;
      isChestAnimPlaying = true;
      hasRevealedChestReward = false;
      openedChestSites.add(String(current360SiteNum || '1'));
      positionNavArrowForSite(current360SiteNum);
      const picked = CHEST_COUPON_TIERS[Math.floor(Math.random() * CHEST_COUPON_TIERS.length)];
      activeRewardPct = picked.pct;
      activeRewardCode = generateDiscountCode(picked.pct);
      if (viewer360ChestCouponImg) {
        viewer360ChestCouponImg.src = encodeURI(picked.src);
      }
      if (viewer360ChestCodeInput) {
        viewer360ChestCodeInput.value = activeRewardCode;
      }
      chestAnimStartTime = performance.now();
      viewer360ChestStage.classList.add('is-playing');
      viewer360ChestVideo.currentTime = 0;
      viewer360ChestVideo.playbackRate = 0.85;
      viewer360ChestVideo.play().catch(() => {});
      playGameSfx('assets/audio/chest-open.mp3', 0.95);
      renderChestChromaLoop();
    }

    if (viewer360ChestStage) {
      viewer360ChestStage.addEventListener('click', (e) => {
        e.stopPropagation();
        triggerHaptic(30);
        playHoloClick('high');
        playViewer360ChestAnimation();
      });
    }

    if (viewer360ChestDownloadBtn) {
      viewer360ChestDownloadBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        triggerHaptic(25);
        playHoloClick('standard');
        downloadCustomCouponCard();
      });
    }

    if (viewer360ChestConfirmBtn) {
      viewer360ChestConfirmBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        triggerHaptic(25);
        playHoloClick('high');
        closeViewer360ChestModal();
      });
    }

    if (viewer360ChestReward) {
      viewer360ChestReward.addEventListener('click', (e) => {
        e.stopPropagation();
      });
    }

    if (viewer360ChestModal) {
      viewer360ChestModal.addEventListener('click', () => {
        if (isChestAnimPlaying || hasRevealedChestReward) return;
        triggerHaptic(20);
        closeViewer360ChestModal();
      });
    }

    if (viewer360ChestVideo) {
      viewer360ChestVideo.addEventListener('ended', () => {
        isChestAnimPlaying = false;
        if (chestChromaRafId) cancelAnimationFrame(chestChromaRafId);
        revealChestCouponReward();
      });
    }

    function getArrivalYawForTransition(fromSiteNum, toSiteNum, explicitYaw) {
      if (explicitYaw !== undefined) return explicitYaw;
      const toKey = String(toSiteNum);
      const fromKey = String(fromSiteNum);
      const destList = NAV_ARROW_CONFIG[toKey] || [];
      const reverseArrow = destList.find((item) => String(item.targetSite) === fromKey);
      if (reverseArrow && typeof reverseArrow.angle === 'number') {
        const twoPI = Math.PI * 2;
        return ((reverseArrow.angle + Math.PI) % twoPI + twoPI) % twoPI;
      }
      if (SCENE_DEFAULT_YAW[toKey] !== undefined) {
        return SCENE_DEFAULT_YAW[toKey];
      }
      return yaw360;
    }

    function startStreetViewTransition(targetSiteNum, targetSiteTitle, targetYaw, arrivalYaw) {
      mark360UserActivity();
      closeViewer360InfoModal();
      closeViewer360ChestModal();
      closeViewer360SceneVideoModal();
      const fromSiteNum = String(current360SiteNum || '1');
      const arrowCfg = (NAV_ARROW_CONFIG[fromSiteNum] || []).find((a) => String(a.targetSite) === String(targetSiteNum));
      if (arrowCfg && arrowCfg.isTeleport) {
        playGameSfx('assets/audio/teleport-beam.mp3', 0.85);
      } else if (arrowCfg && arrowCfg.isEnter) {
        playGameSfx('assets/audio/enter-building.mp3', 0.75);
      } else {
        playGameSfx('assets/audio/step-whoosh.mp3', 0.6);
      }
      const isVillageZoom = (fromSiteNum === '1' && String(targetSiteNum) === '2');
      const aimYaw = isVillageZoom ? 0.0 : targetYaw;
      const table = (currentMapTheme === 'night') ? PANORAMA_360_NIGHT_IMAGES : PANORAMA_360_IMAGES;
      const nextSrc = table[String(targetSiteNum)];
      if (nextSrc && !panoramaTextureCache[nextSrc] && typeof THREE !== 'undefined') {
        const tex = new THREE.TextureLoader().load(encodeURI(nextSrc));
        tex.generateMipmaps = false;
        tex.minFilter = THREE.LinearFilter;
        panoramaTextureCache[nextSrc] = tex;
      }
      let deltaYaw = aimYaw - yaw360;
      while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
      while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
      yawVelocity360 = 0;
      pitchVelocity360 = 0;
      streetViewTransition = {
        phase: 'out',
        startTime: performance.now(),
        outDuration: isVillageZoom ? 950 : 520,
        inDuration: isVillageZoom ? 560 : 460,
        isVillageZoom: isVillageZoom,
        startYaw: yaw360,
        deltaYaw: deltaYaw,
        startPitch: pitch360,
        fromSiteNum: fromSiteNum,
        targetSiteNum: String(targetSiteNum),
        targetSiteTitle: targetSiteTitle,
        arrivalYaw: arrivalYaw
      };
    }

    

    function drawWrappedCanvasText(ctx, text, x, y, maxWidth, lineHeight, isRtl) {
      const words = String(text || '').split(/\s+/);
      let line = '';
      let currY = y;
      for (let i = 0; i < words.length; i++) {
        const testLine = line ? line + ' ' + words[i] : words[i];
        if (ctx.measureText(testLine).width > maxWidth && line) {
          ctx.fillText(line, x, currY);
          line = words[i];
          currY += lineHeight;
        } else {
          line = testLine;
        }
      }
      if (line) ctx.fillText(line, x, currY);
    }

    function getWrappedCanvasLines(ctx, text, maxWidth) {
      const words = String(text || '').split(/\s+/).filter(Boolean);
      const lines = [];
      let line = '';
      for (let i = 0; i < words.length; i++) {
        const testLine = line ? line + ' ' + words[i] : words[i];
        if (ctx.measureText(testLine).width > maxWidth && line) {
          lines.push(line);
          line = words[i];
        } else {
          line = testLine;
        }
      }
      if (line) lines.push(line);
      return lines;
    }

    function build3DInfoCardTexture(cfg) {
      const lang = window.__STARWAY_LANG__ || 'fr';
      const isRtl = lang === 'ar';
      const content = (cfg.i18n && (cfg.i18n[lang] || cfg.i18n.fr)) || {};

      const pad = 18;
      const innerPad = 40; // Equal 40px inner padding on all 4 sides
      const cw = 1024;
      const hasCta = !!(cfg && (cfg.audioKey === 'arch' || cfg.sceneKey === 'market' || cfg.sceneKey === 'alleys'));
      const bodyFont = hasCta
        ? '500 30px Poppins, Outfit, Inter, Arial, sans-serif'
        : '500 33px Poppins, Outfit, Inter, Arial, sans-serif';
      const lineHeight = hasCta ? 42 : 48;
      const maxTextW = cw - (pad + innerPad) * 2;

      const measureCanvas = document.createElement('canvas');
      const mctx = measureCanvas.getContext('2d');
      mctx.font = bodyFont;
      const lines = getWrappedCanvasLines(mctx, content.text || '', maxTextW);

      const titleY = pad + innerPad + 34;
      const dividerY = titleY + 26;
      const textStartY = dividerY + 46;
      const lastLineBottom = lines.length > 0
        ? textStartY + (lines.length - 1) * lineHeight + 10
        : dividerY + 20;
      const btnW = 510;
      const btnH = 84;
      const btnY = lastLineBottom + 28;
      const contentBottom = hasCta ? (btnY + btnH) : lastLineBottom;
      const ch = Math.max(260, Math.ceil(contentBottom + innerPad + pad));

      const canvas = document.createElement('canvas');
      canvas.width = cw;
      canvas.height = ch;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, cw, ch);

      // Holographic card body with chopped top-right corner
      const w = cw - pad * 2;
      const h = ch - pad * 2;
      const cut = 46;

      ctx.beginPath();
      ctx.moveTo(pad, pad);
      ctx.lineTo(pad + w - cut, pad);
      ctx.lineTo(pad + w, pad + cut);
      ctx.lineTo(pad + w, pad + h);
      ctx.lineTo(pad, pad + h);
      ctx.closePath();

      const bgGrad = ctx.createLinearGradient(0, pad, 0, pad + h);
      bgGrad.addColorStop(0, 'rgba(0, 86, 110, 0.88)');
      bgGrad.addColorStop(1, 'rgba(0, 42, 58, 0.90)');

      ctx.save();
      ctx.shadowColor = 'rgba(0, 208, 255, 0.45)';
      ctx.shadowBlur = 22;
      ctx.fillStyle = bgGrad;
      ctx.fill();
      ctx.restore();

      ctx.lineWidth = 4;
      ctx.strokeStyle = '#00D0FF';
      ctx.stroke();

      // Text layout
      const textX = isRtl ? cw - (pad + innerPad) : (pad + innerPad);
      ctx.textAlign = isRtl ? 'right' : 'left';
      ctx.direction = isRtl ? 'rtl' : 'ltr';

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 42px Poppins, Outfit, Inter, Arial, sans-serif';
      ctx.fillText(content.title || '', textX, titleY);

      // Subtle divider line
      ctx.beginPath();
      ctx.moveTo(pad + innerPad, dividerY);
      ctx.lineTo(cw - (pad + innerPad), dividerY);
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(0, 208, 255, 0.35)';
      ctx.stroke();

      ctx.fillStyle = '#e6f6ff';
      ctx.font = bodyFont;
      lines.forEach((ln, idx) => {
        ctx.fillText(ln, textX, textStartY + idx * lineHeight);
      });

      if (hasCta) {
        const ctaLabels = {
          fr: 'Voir la Scène',
          en: 'Watch the Scene',
          ar: 'شاهد المشهد'
        };
        const ctaLabel = ctaLabels[lang] || ctaLabels.fr;
        const btnX = (cw - btnW) / 2;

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
        btnGrad.addColorStop(0, 'rgba(0, 205, 245, 0.38)');
        btnGrad.addColorStop(1, 'rgba(0, 125, 170, 0.48)');
        ctx.fillStyle = btnGrad;
        ctx.fill();
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = '#00E5FF';
        ctx.shadowColor = 'rgba(0, 229, 255, 0.6)';
        ctx.shadowBlur = 16;
        ctx.stroke();
        ctx.restore();

        // Play icon + CTA text
        ctx.save();
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 32px Poppins, Outfit, Inter, Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.direction = isRtl ? 'rtl' : 'ltr';
        ctx.fillText(`▶  ${ctaLabel}`, cw / 2, btnY + btnH / 2 + 1);
        ctx.restore();
      }

      const tex = new THREE.CanvasTexture(canvas);
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.userData = {
        canvasHeight: ch,
        btnUV: hasCta ? {
          uMin: ((cw - btnW) / 2) / cw,
          uMax: ((cw + btnW) / 2) / cw,
          vMin: 1 - (btnY + btnH) / ch,
          vMax: 1 - btnY / ch
        } : null
      };
      return tex;
    }

    const viewer360SceneVideoModal = document.getElementById('viewer360SceneVideoModal');
    const viewer360SceneVideoBox = document.getElementById('viewer360SceneVideoBox');
    const viewer360SceneVideoClose = document.getElementById('viewer360SceneVideoClose');
    const viewer360SceneVideoEl = document.getElementById('viewer360SceneVideoEl');
    if (viewer360SceneVideoEl) {
      ['play', 'pause', 'ended', 'volumechange'].forEach((evt) => {
        viewer360SceneVideoEl.addEventListener(evt, syncMusicDucking);
      });
    }
    

    let sceneVideoHudBuiltLang = null;

    function drawStaticSceneVideoHudFrame() {
      if (!sceneVideoHudCtx || !sceneVideoHudCanvas || !sceneVideoHudTexture) return;
      const lang = window.__STARWAY_LANG__ || 'fr';
      if (sceneVideoHudBuiltLang === lang) return;
      sceneVideoHudBuiltLang = lang;

      const ctx = sceneVideoHudCtx;
      const cw = sceneVideoHudCanvas.width;
      const ch = sceneVideoHudCanvas.height;
      ctx.clearRect(0, 0, cw, ch);

      const vx = 20;
      const vy = 18;
      const vw = cw - 40;
      const vh = 524;
      const vr = 22;

      // Dark backing & cyan outer glow border drawn ONCE (video plays on GPU VideoTexture mesh)
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(vx, vy, vw, vh, vr);
      ctx.fillStyle = 'rgba(0, 32, 48, 0.72)';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.90)';
      ctx.shadowColor = 'rgba(0, 229, 255, 0.65)';
      ctx.shadowBlur = 16;
      ctx.stroke();
      ctx.restore();

      // Large touch-friendly Fullscreen button OUTSIDE & UNDER the video HUD
      const fsLabels = {
        fr: 'Plein écran',
        en: 'Fullscreen',
        ar: 'ملء الشاشة'
      };
      const fsLabel = fsLabels[lang] || fsLabels.fr;
      const btnW = 390;
      const btnH = 82;
      const btnX = (cw - btnW) / 2;
      const btnY = vy + vh + 26;
      const btnR = 16;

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

      // Expand icon + Fullscreen label
      const fsCx = btnX + 54;
      const fsCy = btnY + btnH / 2;
      const fsR = 13;
      ctx.save();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(fsCx - fsR, fsCy - 5);
      ctx.lineTo(fsCx - fsR, fsCy - fsR);
      ctx.lineTo(fsCx - 5, fsCy - fsR);
      ctx.moveTo(fsCx + 5, fsCy - fsR);
      ctx.lineTo(fsCx + fsR, fsCy - fsR);
      ctx.lineTo(fsCx + fsR, fsCy - 5);
      ctx.moveTo(fsCx + fsR, fsCy + 5);
      ctx.lineTo(fsCx + fsR, fsCy + fsR);
      ctx.lineTo(fsCx + 5, fsCy + fsR);
      ctx.moveTo(fsCx - 5, fsCy + fsR);
      ctx.lineTo(fsCx - fsR, fsCy + fsR);
      ctx.lineTo(fsCx - fsR, fsCy + 5);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 31px Poppins, Outfit, Inter, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.direction = (lang === 'ar') ? 'rtl' : 'ltr';
      ctx.fillText(fsLabel, cw / 2 + 18, fsCy + 1);
      ctx.restore();

      sceneVideoHudTexture.needsUpdate = true;
    }

    function drawSceneVideoHudFrame() {
      drawStaticSceneVideoHudFrame();
      if (sceneVideoHud3DGroup && sceneVideoHud3DGroup.userData.videoMesh && sceneVideoHud3DGroup.userData.mesh) {
        const baseOp = sceneVideoHud3DGroup.userData.mesh.material.opacity;
        sceneVideoHud3DGroup.userData.videoMesh.material.opacity = baseOp * 0.96;
        if (sceneVideoHud3DGroup.userData.progressMesh && viewer360SceneVideoEl && viewer360SceneVideoEl.duration > 0) {
          const prog = Math.max(0.001, Math.min(1, viewer360SceneVideoEl.currentTime / viewer360SceneVideoEl.duration));
          sceneVideoHud3DGroup.userData.progressMesh.scale.x = prog;
          sceneVideoHud3DGroup.userData.progressMesh.position.x = -4.2 * (1 - prog);
          sceneVideoHud3DGroup.userData.progressMesh.material.opacity = baseOp;
        }
      }
    }

    function openViewer360SceneVideoModal(cfg) {
      if (!scene360 || typeof THREE === 'undefined' || !viewer360SceneVideoEl) return;
      const savedCfg = cfg || activeInfoConfig;
      closeViewer360InfoModal();
      playHoloOpen();

      // Smoothly pan camera to frame the 3D hologram video HUD
      const sceneId = savedCfg && (savedCfg.sceneKey || savedCfg.audioKey);
      const startYaw = yaw360;
      const startPitch = pitch360;
      let targetAngle;
      let deltaYaw;
      if (sceneId === 'market') {
        // Turn left to face Watto's house (angle 5.10)
        targetAngle = 5.10;
        deltaYaw = targetAngle - startYaw;
        while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
        while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
        if (deltaYaw > 0) deltaYaw -= Math.PI * 2; // force left turn
      } else if (sceneId === 'alleys') {
        deltaYaw = -0.80;
        targetAngle = startYaw + deltaYaw;
      } else {
        deltaYaw = 1.05;
        targetAngle = startYaw + deltaYaw;
      }
      const deltaPitch = -0.02 - startPitch;
      const panStart = performance.now();
      const panDuration = 580;
      function panStep(now) {
        if (!isViewer360Open) return;
        const p = Math.min(1, (now - panStart) / panDuration);
        const ease = 1 - Math.pow(1 - p, 3);
        yaw360 = startYaw + deltaYaw * ease;
        pitch360 = startPitch + deltaPitch * ease;
        if (p < 1) requestAnimationFrame(panStep);
      }
      requestAnimationFrame(panStep);

      if (!sceneVideoHud3DGroup) {
        sceneVideoHudCanvas = document.createElement('canvas');
        sceneVideoHudCanvas.width = 1024;
        sceneVideoHudCanvas.height = 680;
        sceneVideoHudCtx = sceneVideoHudCanvas.getContext('2d');
        sceneVideoHudTexture = new THREE.CanvasTexture(sceneVideoHudCanvas);
        sceneVideoHudTexture.minFilter = THREE.LinearFilter;
        sceneVideoHudTexture.magFilter = THREE.LinearFilter;

        const geo = new THREE.PlaneGeometry(9.2, 6.11);
        const mat = new THREE.MeshBasicMaterial({
          map: sceneVideoHudTexture,
          transparent: true,
          opacity: 0.0,
          side: THREE.DoubleSide,
          depthWrite: false,
          depthTest: false
        });
        const mesh = new THREE.Mesh(geo, mat);
        sceneVideoHud3DGroup = new THREE.Group();
        sceneVideoHud3DGroup.add(mesh);

        // GPU-accelerated VideoTexture plane inside the HUD frame
        const videoTex = new THREE.VideoTexture(viewer360SceneVideoEl);
        videoTex.minFilter = THREE.LinearFilter;
        videoTex.magFilter = THREE.LinearFilter;
        const videoGeo = new THREE.PlaneGeometry(8.84, 4.70);
        const videoMat = new THREE.MeshBasicMaterial({
          map: videoTex,
          transparent: true,
          opacity: 0.0,
          side: THREE.DoubleSide,
          depthWrite: false,
          depthTest: false
        });
        const videoMesh = new THREE.Mesh(videoGeo, videoMat);
        videoMesh.position.set(0, 0.54, 0.01);
        videoMesh.renderOrder = 12;
        sceneVideoHud3DGroup.add(videoMesh);

        // Lightweight GPU progress bar
        const progGeo = new THREE.PlaneGeometry(8.4, 0.06);
        const progMat = new THREE.MeshBasicMaterial({
          color: 0x00E5FF,
          transparent: true,
          opacity: 0.0,
          depthWrite: false,
          depthTest: false
        });
        const progressMesh = new THREE.Mesh(progGeo, progMat);
        progressMesh.position.set(0, -1.72, 0.02);
        progressMesh.renderOrder = 13;
        sceneVideoHud3DGroup.add(progressMesh);

        sceneVideoHud3DGroup.renderOrder = 11;
        sceneVideoHud3DGroup.userData.mesh = mesh;
        sceneVideoHud3DGroup.userData.videoMesh = videoMesh;
        sceneVideoHud3DGroup.userData.progressMesh = progressMesh;
        scene360.add(sceneVideoHud3DGroup);
        drawStaticSceneVideoHudFrame();
      }

      const src = (sceneId && INFO_SCENE_VIDEOS[sceneId]) || 'assets/videos/mos-espa-starship.mp4';
      if (viewer360SceneVideoEl.getAttribute('data-src') !== src) {
        viewer360SceneVideoEl.src = src;
        viewer360SceneVideoEl.setAttribute('data-src', src);
      }
      viewer360SceneVideoEl.currentTime = 0;
      viewer360SceneVideoEl.play().catch(() => {});

      const hudDist = 6.8;
      const camX = camera360 ? camera360.position.x : 0;
      const camZ = camera360 ? camera360.position.z : 0;
      sceneVideoHud3DGroup.position.set(
        camX + Math.sin(targetAngle) * hudDist,
        0.15,
        camZ - Math.cos(targetAngle) * hudDist
      );
      sceneVideoHud3DGroup.lookAt(camX, 0.15, camZ);
      sceneVideoHud3DGroup.scale.set(0.25, 0.04, 1.0);
      if (sceneVideoHud3DGroup.userData.mesh && sceneVideoHud3DGroup.userData.mesh.material) {
        sceneVideoHud3DGroup.userData.mesh.material.opacity = 0.0;
      }
      sceneVideoHud3DGroup.visible = true;
      sceneVideoHudRevealState = 'revealing';
      sceneVideoHudRevealStart = performance.now();
      drawSceneVideoHudFrame();
    }

    function closeViewer360SceneVideoModal() {
      if (viewer360SceneVideoModal && viewer360SceneVideoModal.classList.contains('is-visible')) {
        viewer360SceneVideoModal.classList.remove('is-visible');
        viewer360SceneVideoModal.setAttribute('aria-hidden', 'true');
        if (!isViewer360Open && viewer360SceneVideoEl) {
          viewer360SceneVideoEl.pause();
          viewer360SceneVideoEl.currentTime = 0;
          playHoloClose();
          syncMusicDucking();
        }
        return;
      }
      sceneVideoHudRevealState = 'idle';
      if (viewer360SceneVideoEl) {
        viewer360SceneVideoEl.pause();
        viewer360SceneVideoEl.currentTime = 0;
      }
      if (sceneVideoHud3DGroup && sceneVideoHud3DGroup.visible) {
        sceneVideoHud3DGroup.visible = false;
        playHoloClose();
      }
    }

    function openSceneVideoFullscreen() {
      if (!viewer360SceneVideoModal || !viewer360SceneVideoEl) return;
      viewer360SceneVideoModal.classList.add('is-visible');
      viewer360SceneVideoModal.setAttribute('aria-hidden', 'false');
      if (viewer360SceneVideoEl.paused) {
        viewer360SceneVideoEl.play().catch(() => {});
      }
    }

    if (viewer360SceneVideoClose) {
      viewer360SceneVideoClose.addEventListener('click', (e) => {
        e.stopPropagation();
        triggerHaptic(20);
        closeViewer360SceneVideoModal();
      });
    }
    if (viewer360SceneVideoBox) {
      viewer360SceneVideoBox.addEventListener('click', (e) => e.stopPropagation());
    }
    if (viewer360SceneVideoModal) {
      viewer360SceneVideoModal.addEventListener('click', () => {
        triggerHaptic(20);
        closeViewer360SceneVideoModal();
      });
    }

    function stop3DInfoMascotAnimation() {
      if (isViewer360Open && mapAvatarVideo) {
        mapAvatarVideo.pause();
        mapAvatarVideo.loop = false;
      }
    }

    function stop3DInfoVoice() {
      if (infoVoiceAudio) {
        infoVoiceAudio.onended = null;
        infoVoiceAudio.onerror = null;
        infoVoiceAudio.pause();
        infoVoiceAudio.currentTime = 0;
      }
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    }

    function speak3DInfoText(cfg) {
      if (!cfg) return;
      stop3DInfoVoice();
      const lang = window.__STARWAY_LANG__ || 'fr';
      const safeLang = (lang === 'en' || lang === 'ar') ? lang : 'fr';

      if (cfg.audioKey) {
        const src = `assets/audio/info/${cfg.audioKey}-${safeLang}.mp3`;
        if (!infoVoiceAudio) {
          infoVoiceAudio = new Audio();
        }
        infoVoiceAudio.onplay = syncMusicDucking;
        infoVoiceAudio.onended = () => {
          syncMusicDucking();
          if (activeInfoConfig === cfg) {
            stop3DInfoMascotAnimation();
          }
        };
        infoVoiceAudio.onerror = () => {
          syncMusicDucking();
          if (activeInfoConfig === cfg) {
            stop3DInfoMascotAnimation();
          }
        };
        infoVoiceAudio.src = src;
        infoVoiceAudio.currentTime = 0;
        infoVoiceAudio.volume = 1.0;
        const p = infoVoiceAudio.play();
        if (p !== undefined) {
          p.then(syncMusicDucking).catch(() => {
            syncMusicDucking();
            if (activeInfoConfig === cfg) {
              stop3DInfoMascotAnimation();
            }
          });
        }
        return;
      }

      if (!('speechSynthesis' in window)) {
        stop3DInfoMascotAnimation();
        return;
      }
      const content = (cfg.i18n && (cfg.i18n[lang] || cfg.i18n.fr)) || {};
      const text = content.text || '';
      if (!text) {
        stop3DInfoMascotAnimation();
        return;
      }

      const utterance = new SpeechSynthesisUtterance(text);
      const speechLangMap = { fr: 'fr-FR', en: 'en-US', ar: 'ar-SA' };
      const targetLang = speechLangMap[lang] || 'fr-FR';
      utterance.lang = targetLang;
      utterance.rate = 0.95;
      utterance.pitch = 1.05;

      const voices = window.speechSynthesis.getVoices();
      const matchedVoice = voices.find(v => v.lang === targetLang || v.lang.startsWith(lang));
      if (matchedVoice) utterance.voice = matchedVoice;

      utterance.onstart = syncMusicDucking;
      utterance.onend = () => {
        syncMusicDucking();
        if (activeInfoConfig === cfg) {
          stop3DInfoMascotAnimation();
        }
      };
      utterance.onerror = () => {
        syncMusicDucking();
        if (activeInfoConfig === cfg) {
          stop3DInfoMascotAnimation();
        }
      };

      window.speechSynthesis.speak(utterance);
      syncMusicDucking();
    }

    function refresh3DInfoCardTexture() {
      if (!infoCard3DGroup || !activeInfoConfig) return;
      const cardMesh = infoCard3DGroup.userData.cardMesh;
      if (cardMesh && cardMesh.material) {
        if (cardMesh.material.map) cardMesh.material.map.dispose();
        cardMesh.material.map = build3DInfoCardTexture(activeInfoConfig);
        cardMesh.material.needsUpdate = true;
      }
    }

    function openViewer360InfoModal(cfg, hotspotGroup) {
      if (!scene360 || typeof THREE === 'undefined' || !cfg) return;
      if (activeInfoHotspotGroup === hotspotGroup && infoCard3DGroup && infoCard3DGroup.visible) {
        closeViewer360InfoModal();
        closeViewer360ChestModal();
        return;
      }
      // Only one HUD at a time: close Guide HUD & Scene Video HUD if currently open
      if (guideHud3DGroup && guideHud3DGroup.visible) {
        guideHud3DGroup.visible = false;
        guideHudRevealState = 'idle';
      }
      closeViewer360SceneVideoModal();
      playHoloOpen();
      activeInfoHotspotGroup = hotspotGroup || null;
      activeInfoConfig = cfg;

      if (!infoCard3DGroup) {
        infoCard3DGroup = new THREE.Group();
        const geo = new THREE.PlaneGeometry(60, 33);
        const mat = new THREE.MeshBasicMaterial({
          transparent: true,
          opacity: 0.98,
          side: THREE.DoubleSide,
          depthWrite: false,
          depthTest: false
        });
        const mesh = new THREE.Mesh(geo, mat);
        infoCard3DGroup.add(mesh);
        infoCard3DGroup.renderOrder = 10;
        infoCard3DGroup.userData.cardMesh = mesh;
        scene360.add(infoCard3DGroup);
      }

      const cardMesh = infoCard3DGroup.userData.cardMesh;
      if (cardMesh && cardMesh.material) {
        if (cardMesh.material.map) cardMesh.material.map.dispose();
        const newTex = build3DInfoCardTexture(cfg);
        cardMesh.material.map = newTex;
        const ch = (newTex.userData && newTex.userData.canvasHeight) || 560;
        cardMesh.scale.set(1, (60 * (ch / 1024)) / 33, 1);
        cardMesh.material.needsUpdate = true;
      }

      const cardDist = 92;
      const cardAngle = cfg.angle + 0.22;
      const cardY = (cfg.y - 31.5) * (cardDist / 114.2);
      infoCard3DGroup.position.set(
        Math.sin(cardAngle) * cardDist,
        cardY,
        -Math.cos(cardAngle) * cardDist
      );
      infoCard3DGroup.lookAt(0, 0, 0);
      infoCard3DGroup.scale.set(0.25, 0.04, 1.0);
      if (cardMesh && cardMesh.material) cardMesh.material.opacity = 0.0;
      infoCard3DGroup.visible = true;

      // Holographic Mascot Video Panel right next to the info panel (square-fitted to video)
      if (!infoMascot3DGroup) {
        infoMascotCanvas = document.createElement('canvas');
        infoMascotCanvas.width = 360;
        infoMascotCanvas.height = 360;
        infoMascotCtx = infoMascotCanvas.getContext('2d');
        infoMascotTexture = new THREE.CanvasTexture(infoMascotCanvas);
        infoMascotTexture.minFilter = THREE.LinearFilter;
        infoMascotTexture.magFilter = THREE.LinearFilter;

        infoMascot3DGroup = new THREE.Group();
        const mGeo = new THREE.PlaneGeometry(25, 25);
        const mMat = new THREE.MeshBasicMaterial({
          map: infoMascotTexture,
          transparent: true,
          opacity: 0.98,
          side: THREE.DoubleSide,
          depthWrite: false,
          depthTest: false
        });
        const mMesh = new THREE.Mesh(mGeo, mMat);
        infoMascot3DGroup.add(mMesh);
        infoMascot3DGroup.renderOrder = 10;
        infoMascot3DGroup.userData.mesh = mMesh;
        scene360.add(infoMascot3DGroup);
      }

      const mascotAngle = cardAngle - 0.48;
      infoMascot3DGroup.position.set(
        Math.sin(mascotAngle) * cardDist,
        cardY,
        -Math.cos(mascotAngle) * cardDist
      );
      infoMascot3DGroup.lookAt(0, 0, 0);
      infoMascot3DGroup.scale.set(0.25, 0.04, 1.0);
      if (infoMascot3DGroup.userData.mesh && infoMascot3DGroup.userData.mesh.material) {
        infoMascot3DGroup.userData.mesh.material.opacity = 0.0;
      }
      infoMascot3DGroup.visible = true;
      infoHudRevealState = 'revealing';
      infoHudRevealStart = performance.now();

      if (mapAvatarVideo) {
        initMapAvatarChroma();
        mapAvatarVideo.muted = true;
        mapAvatarVideo.loop = true;
        mapAvatarVideo.currentTime = 0;
        const p = mapAvatarVideo.play();
        if (p !== undefined) p.catch(() => {});
      }
      update3DInfoMascotFrame();
      if (isInfoVoiceEnabled) {
        speak3DInfoText(cfg);
      } else {
        stop3DInfoVoice();
      }
      playHoloOpen();
    }

    function update3DInfoMascotFrame() {
      if (!infoMascot3DGroup || !infoMascot3DGroup.visible || !infoMascotCtx || !infoMascotTexture) return;
      if (mapAvatarChromaRenderer) {
        mapAvatarChromaRenderer();
      }
      const w = 360, h = 360, pad = 10, r = 14;
      const bw = w - pad * 2, bh = h - pad * 2;
      const ctx = infoMascotCtx;
      const t = performance.now() * 0.001;

      // Bandwidth drop burst every ~4.2s lasting 0.38s
      const cycle = t % 4.2;
      const isGlitching = cycle < 0.38;
      const flickerAlpha = isGlitching
        ? (0.58 + 0.34 * Math.abs(Math.sin(t * 58)))
        : (0.94 + 0.04 * Math.sin(t * 6.5));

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
      grad.addColorStop(0, 'rgba(0, 130, 165, 0.72)');
      grad.addColorStop(1, 'rgba(0, 42, 60, 0.84)');
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.save();
      ctx.clip();

      if (mapAvatarCanvas && mapAvatarCanvas.width > 0) {
        ctx.globalAlpha = flickerAlpha;
        ctx.drawImage(mapAvatarCanvas, pad, pad, bw, bh);

        // Bandwidth drop: horizontal slice displacement
        if (isGlitching) {
          const cw = mapAvatarCanvas.width;
          const ch = mapAvatarCanvas.height;
          for (let s = 0; s < 3; s++) {
            const bandFracY = ((s * 0.29 + (t * 3.7)) % 0.78) + 0.08;
            const bandFracH = 0.06 + (s % 2) * 0.04;
            const shiftX = Math.sin(t * 95 + s * 4.1) * (10 + s * 6);
            ctx.drawImage(
              mapAvatarCanvas,
              0, ch * bandFracY, cw, ch * bandFracH,
              pad + shiftX, pad + bh * bandFracY, bw, bh * bandFracH
            );
            ctx.fillStyle = 'rgba(0, 235, 255, 0.28)';
            ctx.fillRect(pad, pad + bh * bandFracY, bw, 2);
          }
        }
        ctx.globalAlpha = 1.0;

        // Subtle cyan hologram tint
        ctx.fillStyle = 'rgba(0, 208, 255, 0.14)';
        ctx.fillRect(pad, pad, bw, bh);
      }

      // Horizontal hologram scanlines
      ctx.fillStyle = 'rgba(0, 240, 255, 0.14)';
      for (let sy = pad; sy < pad + bh; sy += 4) {
        ctx.fillRect(pad, sy, bw, 1.5);
      }

      // Sweeping scanline beam
      const sweepY = pad + ((t * 95) % (bh + 40)) - 20;
      const beamGrad = ctx.createLinearGradient(0, sweepY - 18, 0, sweepY + 18);
      beamGrad.addColorStop(0, 'rgba(0, 240, 255, 0)');
      beamGrad.addColorStop(0.5, 'rgba(0, 240, 255, 0.28)');
      beamGrad.addColorStop(1, 'rgba(0, 240, 255, 0)');
      ctx.fillStyle = beamGrad;
      ctx.fillRect(pad, sweepY - 18, bw, 36);

      ctx.restore();

      ctx.lineWidth = 4;
      ctx.strokeStyle = isGlitching ? 'rgba(130, 245, 255, 0.95)' : '#00D0FF';
      ctx.stroke();

      infoMascotTexture.needsUpdate = true;
    }

    function closeViewer360InfoModal() {
      infoHudRevealState = 'idle';
      activeInfoHotspotGroup = null;
      activeInfoConfig = null;
      stop3DInfoVoice();
      if (infoCard3DGroup && infoCard3DGroup.visible) {
        infoCard3DGroup.visible = false;
        playHoloClose();
      }
      if (sceneVideoHud3DGroup && sceneVideoHud3DGroup.visible && camera360) {
        const t = performance.now() * 0.001;
        drawSceneVideoHudFrame();
        if (sceneVideoHudRevealState === 'revealing') {
          const done = stepHologramReveal(
            sceneVideoHud3DGroup,
            sceneVideoHud3DGroup.userData.mesh,
            sceneVideoHudRevealStart,
            0.96
          );
          if (done) {
            sceneVideoHudRevealState = 'revealed';
            sceneVideoHud3DGroup.scale.set(1, 1, 1);
            if (sceneVideoHud3DGroup.userData.mesh && sceneVideoHud3DGroup.userData.mesh.material) {
              sceneVideoHud3DGroup.userData.mesh.material.opacity = 0.96;
            }
          }
        }
        sceneVideoHud3DGroup.position.y = 0.15 + Math.sin(t * 2.0) * 0.04;
      }

      if (infoMascot3DGroup && infoMascot3DGroup.visible) {
        infoMascot3DGroup.visible = false;
      }
      if (isViewer360Open && mapAvatarVideo) {
        mapAvatarVideo.pause();
        mapAvatarVideo.loop = false;
      }
      if (viewer360InfoModal && viewer360InfoModal.classList.contains('visible')) {
        viewer360InfoModal.classList.remove('visible');
        viewer360InfoModal.setAttribute('aria-hidden', 'true');
      }
    }

    function getInfoHotspotTexture() {
      if (infoHotspotTexture || typeof THREE === 'undefined') return infoHotspotTexture;
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 512;
      const ctx = canvas.getContext('2d');
      const cx = 256, cy = 256, r = 186;

      ctx.clearRect(0, 0, 512, 512);

      // Translucent cyan-teal glass disc
      const grad = ctx.createRadialGradient(cx, cy - 30, 20, cx, cy, r);
      grad.addColorStop(0, 'rgba(32, 195, 220, 0.58)');
      grad.addColorStop(1, 'rgba(10, 95, 118, 0.62)');
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      // 4 segmented bright cyan arcs around the perimeter
      ctx.save();
      ctx.strokeStyle = '#00e5ff';
      ctx.lineWidth = 18;
      ctx.lineCap = 'round';
      ctx.shadowColor = 'rgba(0, 229, 255, 0.7)';
      ctx.shadowBlur = 14;
      const segLen = Math.PI * 0.34;
      for (let i = 0; i < 4; i++) {
        const start = i * (Math.PI / 2) + 0.25;
        ctx.beginPath();
        ctx.arc(cx, cy, r - 4, start, start + segLen);
        ctx.stroke();
      }
      ctx.restore();

      // Crisp white bold "i"
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 225px Poppins, Outfit, Inter, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
      ctx.shadowBlur = 8;
      ctx.fillText('i', cx, cy + 12);
      ctx.restore();

      infoHotspotTexture = new THREE.CanvasTexture(canvas);
      infoHotspotTexture.minFilter = THREE.LinearFilter;
      infoHotspotTexture.magFilter = THREE.LinearFilter;
      return infoHotspotTexture;
    }

    function createInfoHotspotGroup() {
      if (!scene360 || typeof THREE === 'undefined') return null;
      const group = new THREE.Group();
      const geo = new THREE.PlaneGeometry(17.4, 17.4);
      const mat = new THREE.MeshBasicMaterial({
        map: getInfoHotspotTexture(),
        transparent: true,
        opacity: 0.96,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(geo, mat);
      group.add(mesh);
      group.userData.hotspotMesh = mesh;
      scene360.add(group);
      return group;
    }

    

    function drawMiniArrowIcon(ctx, cx, cy, isBlue) {
      ctx.save();
      const grad = ctx.createLinearGradient(cx, cy - 34, cx, cy + 34);
      if (isBlue) {
        grad.addColorStop(0, 'rgba(0, 229, 255, 0.95)');
        grad.addColorStop(0.55, 'rgba(0, 165, 200, 0.68)');
        grad.addColorStop(1, 'rgba(10, 58, 76, 0.10)');
      } else {
        grad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
        grad.addColorStop(0.55, 'rgba(242, 246, 255, 0.62)');
        grad.addColorStop(1, 'rgba(235, 240, 255, 0.08)');
      }
      ctx.beginPath();
      ctx.moveTo(cx, cy - 34);
      ctx.lineTo(cx + 30, cy - 2);
      ctx.lineTo(cx + 12, cy - 2);
      ctx.lineTo(cx + 12, cy + 34);
      ctx.lineTo(cx - 12, cy + 34);
      ctx.lineTo(cx - 12, cy - 2);
      ctx.lineTo(cx - 30, cy - 2);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = isBlue ? 'rgba(205, 248, 255, 0.9)' : 'rgba(255, 255, 255, 0.85)';
      ctx.stroke();
      ctx.restore();
    }

    function drawMiniCircularEnterIcon(ctx, cx, cy) {
      ctx.save();
      const r = 34;
      const discGrad = ctx.createRadialGradient(cx, cy - 5, 4, cx, cy, r);
      discGrad.addColorStop(0, 'rgba(32, 195, 220, 0.62)');
      discGrad.addColorStop(1, 'rgba(10, 95, 118, 0.66)');
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = discGrad;
      ctx.fill();

      ctx.strokeStyle = '#00e5ff';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      const segLen = Math.PI * 0.34;
      for (let i = 0; i < 4; i++) {
        const start = i * (Math.PI / 2) + 0.25;
        ctx.beginPath();
        ctx.arc(cx, cy, r - 1, start, start + segLen);
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.moveTo(cx, cy - 20);
      ctx.lineTo(cx + 17, cy - 2);
      ctx.lineTo(cx + 7, cy - 2);
      ctx.lineTo(cx + 7, cy + 20);
      ctx.lineTo(cx - 7, cy + 20);
      ctx.lineTo(cx - 7, cy - 2);
      ctx.lineTo(cx - 17, cy - 2);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.restore();
    }

    function getGuideHudTexture(lang, selectedIdx, includeIntroPrompt) {
      const key = GUIDE_HUD_TEXTS[lang] ? lang : 'fr';
      const sel = (typeof selectedIdx === 'number' && selectedIdx >= 0 && selectedIdx <= 2) ? selectedIdx : -1;
      const withIntro = !!includeIntroPrompt;
      const cacheKey = `${key}_${sel}_${withIntro ? 'full' : 'compact'}`;
      if (guideHudTextures[cacheKey] || typeof THREE === 'undefined') return guideHudTextures[cacheKey];

      const dict = GUIDE_HUD_TEXTS[key];
      const canvasH = withIntro ? 540 : 400;
      const canvas = document.createElement('canvas');
      canvas.width = 1024;
      canvas.height = canvasH;
      const ctx = canvas.getContext('2d');
      const isRtl = key === 'ar';

      ctx.clearRect(0, 0, 1024, canvasH);

      // Same translucent cyan-teal gradient fill as the 3D info HUDs, chopped top-right corner
      const pad = 18;
      const w = 1024 - pad * 2;
      const h = canvasH - pad * 2;
      const cut = 46;
      ctx.beginPath();
      ctx.moveTo(pad, pad);
      ctx.lineTo(pad + w - cut, pad);
      ctx.lineTo(pad + w, pad + cut);
      ctx.lineTo(pad + w, pad + h);
      ctx.lineTo(pad, pad + h);
      ctx.closePath();
      const bgGrad = ctx.createLinearGradient(0, pad, 0, pad + h);
      bgGrad.addColorStop(0, 'rgba(0, 130, 165, 0.72)');
      bgGrad.addColorStop(1, 'rgba(0, 42, 60, 0.84)');
      ctx.fillStyle = bgGrad;
      ctx.fill();

      ctx.save();
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.88)';
      ctx.lineWidth = 4;
      ctx.shadowColor = 'rgba(0, 229, 255, 0.55)';
      ctx.shadowBlur = 16;
      ctx.stroke();
      ctx.restore();

      // Header
      ctx.save();
      ctx.fillStyle = '#7eeeff';
      ctx.font = '700 26px Poppins, Inter, Segoe UI, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('MOS ESPA • GUIDE', 512, withIntro ? 64 : 58);
      ctx.restore();

      if (withIntro) {
        // Main sentence + direction arrow (only in Site 2 Mos Espa entrance)
        ctx.save();
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 40px Poppins, Inter, Segoe UI, Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.direction = isRtl ? 'rtl' : 'ltr';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
        ctx.shadowBlur = 8;
        ctx.fillText(dict.main, 512, 124, 910);
        ctx.restore();

        ctx.save();
        ctx.strokeStyle = '#00e5ff';
        ctx.fillStyle = '#00e5ff';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.shadowColor = 'rgba(0, 229, 255, 0.7)';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.moveTo(590, 182);
        ctx.lineTo(434, 182);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(430, 182);
        ctx.lineTo(458, 166);
        ctx.lineTo(458, 198);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // 3 interactive indicator boxes
      const boxTop = withIntro ? 228 : 98;
      const boxH = 198;
      const boxW = 290;
      const gap = 28;
      const startX = (1024 - (boxW * 3 + gap * 2)) / 2;

      for (let i = 0; i < 3; i++) {
        const bx = startX + i * (boxW + gap);
        const isSel = sel === i;

        ctx.save();
        ctx.beginPath();
        ctx.rect(bx, boxTop, boxW, boxH);
        ctx.fillStyle = isSel ? 'rgba(0, 185, 225, 0.34)' : 'rgba(0, 32, 48, 0.45)';
        ctx.fill();
        ctx.lineWidth = isSel ? 4 : 2;
        ctx.strokeStyle = isSel ? '#00e5ff' : 'rgba(0, 229, 255, 0.42)';
        if (isSel) {
          ctx.shadowColor = 'rgba(0, 229, 255, 0.65)';
          ctx.shadowBlur = 12;
        }
        ctx.stroke();
        ctx.restore();

        const iconCx = bx + boxW / 2;
        const iconCy = boxTop + 74;
        if (i === 0) drawMiniArrowIcon(ctx, iconCx, iconCy, false);
        else if (i === 1) drawMiniArrowIcon(ctx, iconCx, iconCy, true);
        else drawMiniCircularEnterIcon(ctx, iconCx, iconCy);

        ctx.save();
        ctx.fillStyle = '#e8fbff';
        ctx.font = '700 26px Poppins, Inter, Segoe UI, Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.direction = isRtl ? 'rtl' : 'ltr';
        ctx.fillText(dict.boxes[i].tag, iconCx, boxTop + 158, boxW - 24);
        ctx.restore();
      }

      // Bottom description / hint bar
      ctx.save();
      ctx.fillStyle = sel >= 0 ? '#ffffff' : '#9eeeff';
      ctx.font = sel >= 0
        ? '700 28px Poppins, Inter, Segoe UI, Arial, sans-serif'
        : '500 24px Poppins, Inter, Segoe UI, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.direction = isRtl ? 'rtl' : 'ltr';
      const footerText = sel >= 0 ? dict.boxes[sel].desc : dict.hint;
      ctx.fillText(footerText, 512, withIntro ? 474 : 344, 910);
      ctx.restore();

      const tex = new THREE.CanvasTexture(canvas);
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      guideHudTextures[cacheKey] = tex;
      return tex;
    }

    function updateGuideHudAppearance(siteNum) {
      if (!guideHud3DGroup || !guideHud3DGroup.userData.mesh) return;
      const isSite2 = String(siteNum) === '2';
      const mesh = guideHud3DGroup.userData.mesh;
      const targetGeo = isSite2
        ? guideHud3DGroup.userData.fullGeo
        : guideHud3DGroup.userData.compactGeo;
      if (targetGeo && mesh.geometry !== targetGeo) {
        mesh.geometry = targetGeo;
      }
      if (mesh.material) {
        mesh.material.map = getGuideHudTexture(
          window.__STARWAY_LANG__ || 'fr',
          selectedGuideBoxIdx,
          isSite2
        );
        mesh.material.needsUpdate = true;
      }
    }

    function positionGuideHudForSite(siteNum, preserveRevealState) {
      if (!scene360 || typeof THREE === 'undefined') return;
      if (!guideHud3DGroup) {
        const fullGeo = new THREE.PlaneGeometry(5.8, 3.06);
        const compactGeo = new THREE.PlaneGeometry(5.8, 2.265);
        const mat = new THREE.MeshBasicMaterial({
          map: getGuideHudTexture(window.__STARWAY_LANG__ || 'fr', selectedGuideBoxIdx, String(siteNum) === '2'),
          transparent: true,
          opacity: 0.94,
          side: THREE.DoubleSide,
          depthWrite: false
        });
        const mesh = new THREE.Mesh(String(siteNum) === '2' ? fullGeo : compactGeo, mat);
        guideHud3DGroup = new THREE.Group();
        guideHud3DGroup.add(mesh);
        guideHud3DGroup.userData.mesh = mesh;
        guideHud3DGroup.userData.fullGeo = fullGeo;
        guideHud3DGroup.userData.compactGeo = compactGeo;
        scene360.add(guideHud3DGroup);
      }
      const isSite2 = String(siteNum) === '2';
      if (!isSite2) {
        guideHud3DGroup.visible = false;
        guideHudRevealState = 'idle';
        updateGuideHudAppearance(siteNum);
        return;
      }

      if (!preserveRevealState) {
        selectedGuideBoxIdx = -1;
        guideHudRevealState = 'waiting';
        guideHud3DGroup.visible = false;
      }

      const angle = 1.38;
      const dist = 6.5;
      guideHud3DGroup.position.set(
        Math.sin(angle) * dist,
        0.75,
        -Math.cos(angle) * dist
      );
      updateGuideHudAppearance(siteNum);
    }

    function positionInfoHotspotsForSite(siteNum) {
      positionGuideHudForSite(siteNum);
      if (!scene360 || typeof THREE === 'undefined') return;
      const list = INFO_HOTSPOT_CONFIG[String(siteNum || '1')] || [];
      while (infoHotspot3DGroups.length < list.length) {
        const g = createInfoHotspotGroup();
        if (!g) break;
        infoHotspot3DGroups.push(g);
      }
      infoHotspot3DGroups.forEach((group, idx) => {
        const cfg = list[idx];
        if (!cfg) {
          group.visible = false;
          return;
        }
        group.position.set(
          Math.sin(cfg.angle) * cfg.dist,
          cfg.y,
          -Math.cos(cfg.angle) * cfg.dist
        );
        group.userData.infoConfig = cfg;
        group.visible = true;
      });
    }

    function build3DNavArrow() {
      if (navArrow3DGroups.length === 0) {
        const g = createNavArrowGroup();
        if (g) navArrow3DGroups.push(g);
      }
      return navArrow3DGroups[0] || null;
    }

    // =========================================================================
    // THREE.JS 3D WORLD SIMULATION INITIALIZATION
    // Creates: 3D Sky Sphere with 360 Texture, 3D Physical Ground Plane on Sand,
    // Floating Atmospheric Dust Particles, and Floating 3D Emitter Anchors.
    // =========================================================================
    function initThree360() {
      if (renderer360) return true;
      if (!viewer360Canvas || typeof THREE === 'undefined') return false;

      const w = Math.max(10, viewer360Canvas.clientWidth || window.innerWidth);
      const h = Math.max(10, viewer360Canvas.clientHeight || window.innerHeight);

      // 1. Scene
      scene360 = new THREE.Scene();

      // 2. Camera (Origin first-person eye height)
      camera360 = new THREE.PerspectiveCamera(70, w / h, 0.1, 1500);
      camera360.position.set(0, 0, 0);

      // 3. WebGL Renderer
      renderer360 = new THREE.WebGLRenderer({
        canvas: viewer360Canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance'
      });
      renderer360.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer360.setSize(w, h, false);

      // 4. 3D Sky Sphere with 360 Equirectangular Panorama Texture
      const sphereGeo = new THREE.SphereGeometry(120, 64, 40);
      sphereGeo.scale(-1, 1, 1); // inverts geometry so interior faces camera
      const sphereMat = new THREE.MeshBasicMaterial({
        side: THREE.DoubleSide
      });
      skySphereMesh = new THREE.Mesh(sphereGeo, sphereMat);
      // Align initial horizon and Mos Espa leveling
      skySphereMesh.rotation.y = -Math.PI / 2;
      skySphereMesh.rotation.z = 0.045;
      scene360.add(skySphereMesh);
      setPanorama360Scene(current360SiteNum);

      // 5. 3D Transparent Ground Disc (at eye level y = -1.6m)
      const groundGeo = new THREE.CircleGeometry(40, 32);
      const groundMat = new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      groundMesh = new THREE.Mesh(groundGeo, groundMat);
      groundMesh.rotation.x = -Math.PI / 2;
      groundMesh.position.y = -1.6;
      scene360.add(groundMesh);

      // 6. Native 3D Volumetric Avatar Hologram
      build3DAvatarHologram();

      // 7. 3D Ground Navigation Arrow & Info Hotspots
      build3DNavArrow();
      positionInfoHotspotsForSite(current360SiteNum);

      return true;
    }

    function resizeViewer360() {
      if (!renderer360 || !viewer360Canvas || !camera360) return;
      const w = viewer360Canvas.clientWidth || 800;
      const h = viewer360Canvas.clientHeight || 450;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(w * dpr);
      const targetH = Math.round(h * dpr);
      if (viewer360Canvas.width !== targetW || viewer360Canvas.height !== targetH) {
        renderer360.setPixelRatio(dpr);
        renderer360.setSize(w, h, false);
        camera360.aspect = w / h;
        camera360.updateProjectionMatrix();
      }
    }

    function render360Loop() {
      if (!isViewer360Open || !renderer360 || !scene360 || !camera360) return;

      resizeViewer360();

      // Inertia & Auto-Rotation physics
      if (!isDragging360) {
        yaw360 += yawVelocity360;
        pitch360 += pitchVelocity360;

        yawVelocity360 *= 0.92;
        pitchVelocity360 *= 0.92;

        if (isAutoRotate360 && Math.abs(yawVelocity360) < 0.0004 && Math.abs(pitchVelocity360) < 0.0004) {
          yaw360 += 0.0016;
        }
      }

      // Clamping limits
      pitch360 = Math.max(-1.46, Math.min(1.46, pitch360));
      const twoPI = Math.PI * 2;
      yaw360 = (yaw360 % twoPI + twoPI) % twoPI;

      // Smooth 3D Camera Dolly Interpolation (or Street View stretched-zoom transition)
      if (streetViewTransition) {
        const now = performance.now();
        const elapsed = now - streetViewTransition.startTime;
        if (streetViewTransition.phase === 'out') {
          const p = Math.min(1, elapsed / streetViewTransition.outDuration);
          if (streetViewTransition.isVillageZoom) {
            const easeInOut = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
            const easeZoom = Math.pow(p, 2.2);
            const jumpPower = p > 0.5 ? Math.pow((p - 0.5) / 0.5, 2.0) : 0;
            yaw360 = streetViewTransition.startYaw + streetViewTransition.deltaYaw * easeInOut;
            pitch360 = streetViewTransition.startPitch * (1 - easeInOut);
            cameraDollyDist = easeZoom * 8.5;
            targetDollyDist = cameraDollyDist;
            fov360 = defaultFov360 * (1 - easeZoom * 0.62);
            viewer360Canvas.style.transform = `scale(${(1 + easeZoom * 0.16 + jumpPower * 0.08).toFixed(4)})`;
            viewer360Canvas.style.filter = `blur(${(jumpPower * 12).toFixed(2)}px) brightness(${(1 + jumpPower * 0.55).toFixed(3)}) saturate(${(1 + jumpPower * 0.35).toFixed(3)})`;
            if (viewer360TimeJumpFx) {
              viewer360TimeJumpFx.style.opacity = (jumpPower * 0.92).toFixed(3);
              viewer360TimeJumpFx.style.transform = `scale(${(0.92 + jumpPower * 0.45).toFixed(4)})`;
            }
          } else {
            const easeInOut = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
            const easeIn = p * p * p;
            yaw360 = streetViewTransition.startYaw + streetViewTransition.deltaYaw * easeInOut;
            pitch360 = streetViewTransition.startPitch * (1 - easeInOut);
            cameraDollyDist = easeIn * 6.5;
            targetDollyDist = cameraDollyDist;
            fov360 = defaultFov360 * (1 + easeIn * 0.38);
            viewer360Canvas.style.transform = `scale(${(1 + easeIn * 0.22).toFixed(4)})`;
            viewer360Canvas.style.filter = `blur(${(easeIn * 12).toFixed(2)}px) brightness(${(1 + easeIn * 0.55).toFixed(3)}) saturate(${(1 + easeIn * 0.35).toFixed(3)})`;
            if (viewer360TimeJumpFx) {
              viewer360TimeJumpFx.style.opacity = (easeIn * 0.92).toFixed(3);
              viewer360TimeJumpFx.style.transform = `scale(${(0.92 + easeIn * 0.45).toFixed(4)})`;
            }
          }

          if (p >= 1) {
            // Swap to destination panorama at peak stretch while keeping current view direction
            const nextNum = streetViewTransition.targetSiteNum;
            const nextTitle = streetViewTransition.targetSiteTitle;
            current360SiteNum = nextNum;
            current360SiteTitle = nextTitle;
            yaw360 = getArrivalYawForTransition(
              streetViewTransition.fromSiteNum,
              nextNum,
              streetViewTransition.arrivalYaw
            );
            pitch360 = 0.0;
            setPanorama360Scene(nextNum);
            positionNavArrowForSite(nextNum);
            markSiteVisited(nextNum);
            positionInfoHotspotsForSite(nextNum);

            if (avatar3DGroup) {
              const dist = 4.2;
              avatar3DGroup.position.set(Math.sin(yaw360 + 0.35) * dist, 0.0, -Math.cos(yaw360 + 0.35) * dist);
              avatar3DGroup.rotation.set(0, yaw360 + 2.85, 0);
            }
            if (viewer360SceneTitle) {
              setScene360TitleMarkup(nextNum, nextTitle);
            }

            streetViewTransition.phase = 'in';
            streetViewTransition.startTime = now;
          }
        } else {
          const p = Math.min(1, elapsed / streetViewTransition.inDuration);
          const easeOut = 1 - Math.pow(1 - p, 3);
          const remain = 1 - easeOut;
          cameraDollyDist = -3.2 * remain;
          targetDollyDist = cameraDollyDist;
          fov360 = defaultFov360 * (1 + remain * 0.28);
          viewer360Canvas.style.transform = `scale(${(1 + remain * 0.14).toFixed(4)})`;
          viewer360Canvas.style.filter = `blur(${(remain * 12).toFixed(2)}px) brightness(${(1 + remain * 0.55).toFixed(3)}) saturate(${(1 + remain * 0.35).toFixed(3)})`;
          if (viewer360TimeJumpFx) {
            viewer360TimeJumpFx.style.opacity = (remain * 0.92).toFixed(3);
            viewer360TimeJumpFx.style.transform = `scale(${(1 + remain * 0.37).toFixed(4)})`;
          }

          if (p >= 1) {
            const arrivedSite = streetViewTransition.targetSiteNum;
            cameraDollyDist = 0.0;
            targetDollyDist = 0.0;
            fov360 = defaultFov360;
            viewer360Canvas.style.transform = '';
            viewer360Canvas.style.filter = '';
            if (viewer360TimeJumpFx) {
              viewer360TimeJumpFx.style.opacity = '0';
              viewer360TimeJumpFx.style.transform = 'scale(0.9)';
            }
            streetViewTransition = null;
            if (String(arrivedSite) === '2' && viewer360SceneIntro) {
              clearTimeout(sceneIntroTimeout);
              viewer360SceneIntro.classList.remove('is-fading');
              viewer360SceneIntro.classList.add('is-visible');
              sceneIntroTimeout = setTimeout(() => {
                if (!viewer360SceneIntro || !isViewer360Open) return;
                viewer360SceneIntro.classList.remove('is-visible');
                viewer360SceneIntro.classList.add('is-fading');
              }, 2600);
            }
          }
        }
      } else {
        cameraDollyDist += (targetDollyDist - cameraDollyDist) * 0.12;
      }

      if (viewer360QuestPathArrow && !viewer360QuestPathArrow.hidden) {
        const targetAngle = getQuestPathTargetAngle();
        if (targetAngle !== null) {
          const twoPI = Math.PI * 2;
          const delta = (((targetAngle - yaw360) % twoPI + twoPI * 1.5) % twoPI) - Math.PI;
          const deg = (delta * 180) / Math.PI;
          viewer360QuestPathArrow.style.transform = `translateX(-50%) rotate(${deg.toFixed(1)}deg)`;
        }
      }

      // Camera Positioning & Look-At with true 3D spatial dolly
      const lookX = Math.sin(yaw360) * Math.cos(pitch360);
      const lookY = Math.sin(pitch360);
      const lookZ = -Math.cos(yaw360) * Math.cos(pitch360);

      // Dolly camera forward/backward along current view vector
      camera360.position.set(
        lookX * cameraDollyDist,
        lookY * cameraDollyDist * 0.35,
        lookZ * cameraDollyDist
      );
      camera360.lookAt(
        camera360.position.x + lookX,
        camera360.position.y + lookY,
        camera360.position.z + lookZ
      );

      camera360.fov = (fov360 * 180 / Math.PI) * 0.90;
      camera360.updateProjectionMatrix();

      // 3D Hologram Micro-Animations (Floating hover & glowing pulse)
      if (avatar3DGroup && avatar3DGroup.visible) {
        const t = performance.now() * 0.001;
        const capsule = avatar3DGroup.userData.capsuleGroup;
        if (capsule) {
          capsule.position.y = 0.15 + Math.sin(t * 2.0) * 0.04;
        }
        if (holoBackingMesh && holoBackingMesh.material) {
          holoBackingMesh.material.opacity = 0.40 + Math.sin(t * 3.5) * 0.06;
        }
      }

      if (navArrow3DGroups.length > 0 && camera360) {
        const t = performance.now() * 0.001;
        const pulse = 1.0 + Math.sin(t * 2.6) * 0.04;
        const op = 0.48 + Math.sin(t * 2.6) * 0.06;
        navArrow3DGroups.forEach((group) => {
          if (!group.visible) return;
          const cfg = group.userData.navConfig;
          if (cfg && typeof cfg.angle === 'number' && typeof cfg.dist === 'number' && !streetViewTransition) {
            const cfgY = typeof cfg.y === 'number' ? cfg.y : -1.55;
            group.position.set(
              camera360.position.x + Math.sin(cfg.angle) * cfg.dist,
              camera360.position.y + cfgY,
              camera360.position.z - Math.cos(cfg.angle) * cfg.dist
            );
          }
          if (cfg && cfg.isTeleport) {
            group.scale.set(1.0, 1.0, 1.0);
          } else {
            group.scale.set(pulse, 1.0, pulse);
          }
          const arrowMesh = group.userData.arrowMesh;
          if (arrowMesh && arrowMesh.visible && arrowMesh.material) {
            arrowMesh.material.opacity = op;
          }
          const enterBtnMesh = group.userData.enterBtnMesh;
          if (enterBtnMesh && enterBtnMesh.visible && enterBtnMesh.material) {
            enterBtnMesh.material.opacity = 0.55 + Math.sin(t * 2.6) * 0.06;
          }
          const tpGroup = group.userData.teleportGroup;
          if (tpGroup && tpGroup.visible) {
            if (tpGroup.userData.cylMesh) {
              tpGroup.userData.cylMesh.rotation.y = t * 0.45;
              tpGroup.userData.cylMesh.material.opacity = 0.08 + Math.sin(t * 2.2) * 0.03;
            }
            if (tpGroup.userData.ringMesh) {
              tpGroup.userData.ringMesh.material.opacity = 0.20 + Math.sin(t * 2.4) * 0.06;
            }
            if (tpGroup.userData.chestMesh) {
              tpGroup.userData.chestMesh.position.y = 0.31;
              if (tpGroup.userData.chestMesh.material) {
                tpGroup.userData.chestMesh.material.color.setHex(currentMapTheme === 'night' ? 0x9bb2cc : 0xebd9c3);
              }
              tpGroup.userData.chestMesh.lookAt(camera360.position);
            }
          }
        });
      }

      if (questHintHud3DGroup && questHintHud3DGroup.visible && camera360) {
        const hudDist = questHintHud3DGroup.userData.hudDist || 32;
        let hudAngle = typeof questHintHud3DGroup.userData.hudAngle === 'number'
          ? questHintHud3DGroup.userData.hudAngle
          : yaw360;
        const vFovHalf = THREE.MathUtils.degToRad(camera360.fov * 0.5);
        const hFovHalf = Math.atan(Math.tan(vFovHalf) * (camera360.aspect || 1.8));
        const hudHalfAngW = Math.atan((17.5 * 0.5) / hudDist);
        const hudHalfAngH = Math.atan((4.74 * 0.5) / hudDist);
        const maxDeltaYaw = hFovHalf + hudHalfAngW * 0.35;

        let diffYaw = hudAngle - yaw360;
        while (diffYaw > Math.PI) diffYaw -= Math.PI * 2;
        while (diffYaw < -Math.PI) diffYaw += Math.PI * 2;
        if (diffYaw > maxDeltaYaw) {
          hudAngle = (yaw360 + maxDeltaYaw + Math.PI * 2) % (Math.PI * 2);
        } else if (diffYaw < -maxDeltaYaw) {
          hudAngle = (yaw360 - maxDeltaYaw + Math.PI * 2) % (Math.PI * 2);
        }

        // Keep the quest hint HUD on the opposite side if the guide HUD is visible and would overlap
        if (guideHud3DGroup && guideHud3DGroup.visible) {
          const guideAngle = Math.atan2(guideHud3DGroup.position.x, -guideHud3DGroup.position.z);
          let diffGuide = hudAngle - guideAngle;
          while (diffGuide > Math.PI) diffGuide -= Math.PI * 2;
          while (diffGuide < -Math.PI) diffGuide += Math.PI * 2;
          if (Math.abs(diffGuide) < 0.78) {
            let guideRel = guideAngle - yaw360;
            while (guideRel > Math.PI) guideRel -= Math.PI * 2;
            while (guideRel < -Math.PI) guideRel += Math.PI * 2;
            const oppSign = guideRel >= 0 ? -1 : 1;
            hudAngle = (yaw360 + oppSign * maxDeltaYaw + Math.PI * 2) % (Math.PI * 2);
          }
        }
        questHintHud3DGroup.userData.hudAngle = hudAngle;

        const defaultHudPitch = Math.atan2(9.4, hudDist);
        const maxDeltaPitch = Math.max(0.15, vFovHalf + hudHalfAngH * 0.35);
        const hudPitch = Math.max(
          pitch360 - maxDeltaPitch,
          Math.min(pitch360 + maxDeltaPitch, defaultHudPitch)
        );
        const rHoriz = Math.cos(hudPitch) * hudDist;
        const yHud = Math.sin(hudPitch) * hudDist;

        questHintHud3DGroup.position.set(
          Math.sin(hudAngle) * rHoriz,
          yHud,
          -Math.cos(hudAngle) * rHoriz
        );
        questHintHud3DGroup.lookAt(0, 0, 0);
      }

      if (guideHud3DGroup && camera360) {
        const t = performance.now() * 0.001;
        if (String(current360SiteNum) === '2' && guideHudRevealState === 'waiting' && !streetViewTransition) {
          let dYaw = yaw360 - 1.38;
          while (dYaw > Math.PI) dYaw -= Math.PI * 2;
          while (dYaw < -Math.PI) dYaw += Math.PI * 2;
          if (Math.abs(dYaw) < 0.72) {
            closeViewer360InfoModal();
            guideHudRevealState = 'revealing';
            guideHudRevealStart = performance.now();
            guideHud3DGroup.visible = true;
            guideHud3DGroup.scale.set(0.25, 0.04, 1.0);
            if (guideHud3DGroup.userData.mesh && guideHud3DGroup.userData.mesh.material) {
              guideHud3DGroup.userData.mesh.material.opacity = 0.0;
            }
            hideViewer360TurnHint();
            playHoloClick('high');
          }
        }
        if (guideHud3DGroup.visible) {
          if (guideHudRevealState === 'revealing') {
            const done = stepHologramReveal(
              guideHud3DGroup,
              guideHud3DGroup.userData.mesh,
              guideHudRevealStart,
              0.94
            );
            if (done) {
              guideHudRevealState = 'revealed';
              guideHud3DGroup.scale.set(1, 1, 1);
              if (guideHud3DGroup.userData.mesh && guideHud3DGroup.userData.mesh.material) {
                guideHud3DGroup.userData.mesh.material.opacity = 0.94;
              }
            }
          }
          guideHud3DGroup.position.y = 0.75 + Math.sin(t * 2.0) * 0.05;
          guideHud3DGroup.lookAt(camera360.position);
        }
      }

      if (infoHudRevealState === 'revealing' && infoCard3DGroup && infoCard3DGroup.visible) {
        const doneCard = stepHologramReveal(
          infoCard3DGroup,
          infoCard3DGroup.userData.cardMesh,
          infoHudRevealStart,
          0.98
        );
        const doneMascot = infoMascot3DGroup && infoMascot3DGroup.visible
          ? stepHologramReveal(infoMascot3DGroup, infoMascot3DGroup.userData.mesh, infoHudRevealStart, 0.98)
          : true;
        if (doneCard && doneMascot) {
          infoHudRevealState = 'revealed';
          infoCard3DGroup.scale.set(1, 1, 1);
          if (infoCard3DGroup.userData.cardMesh && infoCard3DGroup.userData.cardMesh.material) {
            infoCard3DGroup.userData.cardMesh.material.opacity = 0.98;
          }
          if (infoMascot3DGroup) {
            infoMascot3DGroup.scale.set(1, 1, 1);
            if (infoMascot3DGroup.userData.mesh && infoMascot3DGroup.userData.mesh.material) {
              infoMascot3DGroup.userData.mesh.material.opacity = 0.98;
            }
          }
        }
      }

      if (infoHotspot3DGroups.length > 0 && camera360) {
        const t = performance.now() * 0.001;
        const pulse = 1.0 + Math.sin(t * 2.2) * 0.04;
        infoHotspot3DGroups.forEach((group) => {
          if (!group.visible) return;
          group.lookAt(camera360.position);
          group.scale.set(pulse, pulse, 1.0);
        });
      }

      if (sceneVideoHud3DGroup && sceneVideoHud3DGroup.visible && camera360) {
        const t = performance.now() * 0.001;
        drawSceneVideoHudFrame();
        if (sceneVideoHudRevealState === 'revealing') {
          const done = stepHologramReveal(
            sceneVideoHud3DGroup,
            sceneVideoHud3DGroup.userData.mesh,
            sceneVideoHudRevealStart,
            0.96
          );
          if (done) {
            sceneVideoHudRevealState = 'revealed';
            sceneVideoHud3DGroup.scale.set(1, 1, 1);
            if (sceneVideoHud3DGroup.userData.mesh && sceneVideoHud3DGroup.userData.mesh.material) {
              sceneVideoHud3DGroup.userData.mesh.material.opacity = 0.96;
            }
          }
        }
        sceneVideoHud3DGroup.position.y = 0.15 + Math.sin(t * 2.0) * 0.04;
      }

      if (infoMascot3DGroup && infoMascot3DGroup.visible) {
        update3DInfoMascotFrame();
      }

      hideViewer360TurnHint();

      // Render Three.js 3D World Simulation
      renderer360.render(scene360, camera360);

      animFrame360 = requestAnimationFrame(render360Loop);
    }

    
    
    const panoramaTextureCache = {};

    function setPanorama360Scene(siteNum) {
      if (!skySphereMesh || typeof THREE === 'undefined') return;
      const table = (currentMapTheme === 'night') ? PANORAMA_360_NIGHT_IMAGES : PANORAMA_360_IMAGES;
      const src = table[String(siteNum || '1')] || table['1'];
      if (!src) {
        skySphereMesh.visible = false;
        skySphereMesh.material.map = null;
        skySphereMesh.material.needsUpdate = true;
        isTextureLoaded = false;
        return;
      }
      skySphereMesh.visible = true;
      if (panoramaTextureCache[src]) {
        skySphereMesh.material.map = panoramaTextureCache[src];
        skySphereMesh.material.needsUpdate = true;
        isTextureLoaded = true;
        return;
      }
      isTextureLoaded = false;
      const texLoader = new THREE.TextureLoader();
      const tex = texLoader.load(encodeURI(src), () => {
        isTextureLoaded = true;
      });
      tex.generateMipmaps = false;
      tex.minFilter = THREE.LinearFilter;
      panoramaTextureCache[src] = tex;
      skySphereMesh.material.map = tex;
      skySphereMesh.material.needsUpdate = true;
    }

    function setScene360TitleMarkup(siteNum, siteTitle) {
      if (!viewer360SceneTitle) return;
      const num = String(siteNum || '1');
      if (viewer360SceneIntro) {
        viewer360SceneIntro.classList.toggle('is-hero', num === '1');
      }
      if (num === '1') {
        viewer360SceneTitle.innerHTML =
          '<span class="viewer-360-scene-subtitle">bienvenue sur</span>' +
          '<span class="viewer-360-scene-main">TATOOINE</span>';
      } else if (num === '2') {
        viewer360SceneTitle.innerHTML =
          '<span class="viewer-360-scene-subtitle">bienvenue à</span>' +
          '<span class="viewer-360-scene-main">MOS ESPA</span>';
      } else {
        let name = 'MOS ESPA';
        if (siteTitle) {
          const clean = siteTitle.replace(/\s*\([^)]*\)/g, '').trim();
          const parts = clean.split('•');
          const ext = (parts.length > 1 ? parts[1] : parts[0]).trim().toUpperCase();
          if (ext) {
            name = ext.replace(/^ENTRÉE DE\s+/i, '');
          }
        }
        viewer360SceneTitle.textContent = name;
      }
    }

    function openViewer360(siteNum, siteTitle) {
      if (!viewer360Screen) return;

      current360SiteNum = siteNum || '1';
      current360SiteTitle = siteTitle || 'Site 1 • Entrée de Mos Espa';
      has360DialogOpenedOnce = false;

      // Close prior 360 dialog cleanly if still visible
      if (viewer360DialogBox) {
        viewer360DialogBox.classList.remove('visible', 'is-closing');
        viewer360DialogBox.setAttribute('aria-hidden', 'true');
      }
      stop360VoiceReading();

      initThree360();
      setPanorama360Scene(current360SiteNum);
      markSiteVisited(current360SiteNum);

      isViewer360Open = true;
      mark360UserActivity();
      playGameSfx('assets/audio/step-whoosh.mp3', 0.55);
      viewer360Screen.classList.add('visible');
      viewer360Screen.setAttribute('aria-hidden', 'false');

      // Reset camera 3D dolly distance
      cameraDollyDist = 0.0;
      targetDollyDist = 0.0;

      // Physically anchor Lounis 3D Avatar in Mos Espa world space
      if (!avatar3DGroup) {
        build3DAvatarHologram();
      }
      if (avatar3DGroup) {
        const dist = 4.2;
        const gx = Math.sin(yaw360 + 0.35) * dist;
        const gz = -Math.cos(yaw360 + 0.35) * dist;
        avatar3DGroup.position.set(gx, 0.0, gz);
        // FIXED 3D WORLD ORIENTATION - Natural angle facing toward courtyard path (DOES NOT turn with viewer)
        avatar3DGroup.rotation.set(0, yaw360 + 2.85, 0);
        avatar3DGroup.visible = false;
      }

      // Position 3D Ground Navigation Arrow & Info Hotspots for current scene
      positionNavArrowForSite(siteNum);
      positionInfoHotspotsForSite(siteNum);

      // Centered Big Scene Title Intro
      setScene360TitleMarkup(current360SiteNum, siteTitle);

      if (viewer360SceneIntro) {
        clearTimeout(sceneIntroTimeout);
        clearTimeout(indicatorTimeout);
        clearTimeout(indicatorHideTimeout);
        clearTimeout(dialog360Timeout);
        if (viewer360Indicator) {
          viewer360Indicator.classList.remove('is-visible', 'is-fading');
        }
        hideViewer360TurnHint();
        viewer360SceneIntro.classList.remove('is-fading');
        viewer360SceneIntro.classList.add('is-visible');

        function trigger360Indicator() {
          clearTimeout(indicatorTimeout);
          if (isChestQuestActive) return;
          if (!viewer360Indicator || !isViewer360Open) return;
          if (viewer360Indicator.classList.contains('is-visible')) return;

          viewer360Indicator.classList.remove('is-fading');
          viewer360Indicator.classList.add('is-visible');

          // Stays visible for 2s or until the user drags, then fades out and summons Lounis guide avatar
          clearTimeout(indicatorHideTimeout);
          indicatorHideTimeout = setTimeout(() => {
            hideViewer360Indicator();
            schedule360Dialog(siteTitle);
          }, 2000);
        }

        // Scene name stays visible for 3 seconds, then begins fading out
        sceneIntroTimeout = setTimeout(() => {
          if (!viewer360SceneIntro || !isViewer360Open) return;

          viewer360SceneIntro.classList.remove('is-visible');
          viewer360SceneIntro.classList.add('is-fading');

          // When the fade-OUT transition finishes and scene name is gone, trigger 360 icon
          let indicatorTriggered = false;
          const onSceneFadeOutEnd = (e) => {
            if (e.target === viewer360SceneIntro && e.propertyName === 'opacity') {
              viewer360SceneIntro.removeEventListener('transitionend', onSceneFadeOutEnd);
              if (!indicatorTriggered) {
                indicatorTriggered = true;
                trigger360Indicator();
              }
            }
          };
          viewer360SceneIntro.addEventListener('transitionend', onSceneFadeOutEnd);

          // Direct timer fallback at end of fade-out in case transitionend is interrupted
          indicatorTimeout = setTimeout(() => {
            viewer360SceneIntro.removeEventListener('transitionend', onSceneFadeOutEnd);
            if (!indicatorTriggered) {
              indicatorTriggered = true;
              trigger360Indicator();
            }
          }, 1850);
        }, 3000);
      }

      if (viewer360Prompt) {
        viewer360Prompt.classList.remove('is-hidden');
        clearTimeout(promptHideTimeout);
        promptHideTimeout = setTimeout(() => {
          hideViewer360Prompt();
        }, 4500);
      }

      // Initial camera orientation per site
      const siteKey = String(siteNum || '1');
      yaw360 = (SCENE_DEFAULT_YAW[siteKey] !== undefined) ? SCENE_DEFAULT_YAW[siteKey] : 0.0;
      pitch360 = 0.0;
      fov360 = defaultFov360;
      yawVelocity360 = 0.0;
      pitchVelocity360 = 0.0;

      // Physically anchor Lounis permanently at a fixed spot in the 3D scene (never follows user)
      guideWorldLon = yaw360;
      guideWorldLat = -0.22;
      isGuideSpatialAnchored = true;

      if (animFrame360) cancelAnimationFrame(animFrame360);
      animFrame360 = requestAnimationFrame(render360Loop);
    }

    function closeViewer360() {
      if (!viewer360Screen || !isViewer360Open) return;

      clearTimeout(sceneIntroTimeout);
      clearTimeout(indicatorTimeout);
      clearTimeout(indicatorHideTimeout);
      clearTimeout(promptHideTimeout);
      clearTimeout(dialog360Timeout);
      collapseViewer360Dialog();
      stop360VoiceReading();

      if (viewer360SceneIntro) {
        viewer360SceneIntro.classList.remove('is-visible', 'is-fading');
      }
      if (viewer360Indicator) {
        viewer360Indicator.classList.remove('is-visible', 'is-fading');
      }
      hideViewer360TurnHint();
      if (viewer360Prompt) {
        viewer360Prompt.classList.add('is-hidden');
      }

      if (avatar3DGroup) {
        avatar3DGroup.visible = false;
      }
      cameraDollyDist = 0.0;
      targetDollyDist = 0.0;

      closeViewer360InfoModal();
      closeViewer360ChestModal();
      closeViewer360SceneVideoModal();
      isViewer360Open = false;
      viewer360Screen.classList.remove('visible');
      viewer360Screen.setAttribute('aria-hidden', 'true');

      // Keep animation frame running during the 0.35s smooth dissolve to avoid freezing
      const frameToCancel = animFrame360;
      setTimeout(() => {
        if (!isViewer360Open && animFrame360 === frameToCancel) {
          cancelAnimationFrame(animFrame360);
          animFrame360 = null;
        }
      }, 400);
    }

    // Pointer Dragging & Touch Handling on Canvas
    if (viewer360Canvas) {
      let pointerDownX = 0;
      let pointerDownY = 0;
      let activePointerId = null;

      const raycaster360 = new THREE.Raycaster();
      const pointer360Vec = new THREE.Vector2();

      viewer360Canvas.addEventListener('pointerdown', (e) => {
        if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
        isDragging360 = true;
        activePointerId = e.pointerId;
        mark360UserActivity();
        try {
          viewer360Canvas.setPointerCapture(e.pointerId);
        } catch (_) {}
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
        pointerDownX = e.clientX;
        pointerDownY = e.clientY;
        yawVelocity360 = 0.0;
        pitchVelocity360 = 0.0;
        hideViewer360Prompt();
        hideViewer360Indicator();
        hideViewer360TurnHint();
      });

      viewer360Canvas.addEventListener('pointermove', (e) => {
        if (!isDragging360) return;
        if (activePointerId !== null && e.pointerId !== activePointerId) return;
        const dx = e.clientX - lastPointerX;
        const dy = e.clientY - lastPointerY;
        const sensitivity = (fov360 / Math.max(200, viewer360Canvas.clientHeight)) * 1.05;

        yaw360 -= dx * sensitivity;
        pitch360 += dy * sensitivity;

        yawVelocity360 = -dx * sensitivity * 0.42;
        pitchVelocity360 = dy * sensitivity * 0.42;

        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
      });

      const onPointerEnd = (e) => {
        if (activePointerId !== null && e.pointerId !== activePointerId) return;
        if (isDragging360) {
          isDragging360 = false;
          activePointerId = null;
          try {
            viewer360Canvas.releasePointerCapture(e.pointerId);
          } catch (_) {}

          if (e.type === 'pointercancel') return;

          // Check if it was a tap/click on a 3D hotspot, card, guide HUD, or nav arrow (drag distance < 22px)
          const moveDist = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
          if (moveDist < 22 && camera360 && viewer360Canvas) {
            const rect = viewer360Canvas.getBoundingClientRect();
            pointer360Vec.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
            pointer360Vec.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
            camera360.updateMatrixWorld();
            raycaster360.setFromCamera(pointer360Vec, camera360);

            // 1. Check "Voir la Scène" CTA button on open Info Card first (Arch, Market & Alleys cards)
            if (!streetViewTransition && infoCard3DGroup && infoCard3DGroup.visible && activeInfoConfig && (activeInfoConfig.audioKey === 'arch' || activeInfoConfig.sceneKey === 'market' || activeInfoConfig.sceneKey === 'alleys')) {
              const cardHits = raycaster360.intersectObjects(infoCard3DGroup.children, true);
              if (cardHits.length > 0 && cardHits[0].uv) {
                const u = cardHits[0].uv.x;
                const v = cardHits[0].uv.y;
                const cardMesh = infoCard3DGroup.userData.cardMesh;
                const btnUV = cardMesh && cardMesh.material && cardMesh.material.map && cardMesh.material.map.userData && cardMesh.material.map.userData.btnUV;
                const inBtn = btnUV
                  ? (u >= btnUV.uMin && u <= btnUV.uMax && v >= btnUV.vMin && v <= btnUV.vMax)
                  : (u >= 0.24 && u <= 0.76 && v >= 0.07 && v <= 0.24);
                if (inBtn) {
                  triggerHaptic(30);
                  playHoloClick('high');
                  openViewer360SceneVideoModal(activeInfoConfig);
                  return;
                }
              }
            }

            // 2. Check Info Hotspots (i)
            if (!streetViewTransition && infoHotspot3DGroups.length > 0) {
              for (const group of infoHotspot3DGroups) {
                if (!group.visible) continue;
                const infoHits = raycaster360.intersectObjects(group.children, true);
                if (infoHits.length > 0 && group.userData.infoConfig) {
                  const cfg = group.userData.infoConfig;
                  triggerHaptic(30);
                  playHoloClick('high');
                  openViewer360InfoModal(cfg, group);
                  return;
                }
              }
            }

            // 3. Check 3D Nav Arrows / Enter Buttons / Chest Spot (closer than Info Card at dist 4.4m)
            if (!streetViewTransition && navArrow3DGroups.length > 0) {
              for (const group of navArrow3DGroups) {
                if (!group.visible) continue;
                const visibleChildren = group.children.filter((c) => c.visible);
                const arrowHits = raycaster360.intersectObjects(visibleChildren, true);
                if (arrowHits.length > 0 && group.userData.navConfig) {
                  const cfg = group.userData.navConfig;
                  triggerHaptic(30);
                  playHoloClick('high');
                  if (cfg.isTeleport) {
                    openViewer360ChestModal();
                  } else {
                    startStreetViewTransition(cfg.targetSite, cfg.targetTitle, cfg.angle);
                  }
                  return;
                }
              }
            }

            // 4. Check Guide HUD 3 interactive boxes
            if (!streetViewTransition && guideHud3DGroup && guideHud3DGroup.visible) {
              const hudHits = raycaster360.intersectObjects(guideHud3DGroup.children, true);
              if (hudHits.length > 0 && hudHits[0].uv) {
                const u = hudHits[0].uv.x;
                const v = hudHits[0].uv.y;
                const isSite2 = String(current360SiteNum) === '2';
                const vMin = isSite2 ? 0.16 : 0.22;
                const vMax = isSite2 ? 0.60 : 0.78;
                if (v >= vMin && v <= vMax) {
                  let boxIdx = 0;
                  if (u >= 0.66) boxIdx = 2;
                  else if (u >= 0.34) boxIdx = 1;
                  selectedGuideBoxIdx = (selectedGuideBoxIdx === boxIdx) ? -1 : boxIdx;
                  triggerHaptic(25);
                  playHoloClick('high');
                  updateGuideHudAppearance(current360SiteNum);
                  return;
                }
              }
            }

            // 4b. Check 3D Scene Video HUD (big Fullscreen button under video, or play/pause on video)
            if (!streetViewTransition && sceneVideoHud3DGroup && sceneVideoHud3DGroup.visible) {
              const vidHits = raycaster360.intersectObjects(sceneVideoHud3DGroup.children, true);
              if (vidHits.length > 0 && vidHits[0].uv) {
                const u = vidHits[0].uv.x;
                const v = vidHits[0].uv.y;
                // Fullscreen button sits under the video: y 568..650 of 680 => v: 0.04..0.17, u: 0.28..0.72
                if (v <= 0.20) {
                  if (u >= 0.26 && u <= 0.74) {
                    triggerHaptic(25);
                    playHoloClick('high');
                    openSceneVideoFullscreen();
                  }
                } else if (viewer360SceneVideoEl) {
                  triggerHaptic(20);
                  if (viewer360SceneVideoEl.paused) {
                    viewer360SceneVideoEl.play().catch(() => {});
                  } else {
                    viewer360SceneVideoEl.pause();
                  }
                }
                return;
              }
            }

            // 5. Clicking on Info Card / Mascot body keeps it open
            if (!streetViewTransition && infoCard3DGroup && infoCard3DGroup.visible) {
              const cardHits = raycaster360.intersectObjects(infoCard3DGroup.children, true);
              const mascotHits = (infoMascot3DGroup && infoMascot3DGroup.visible)
                ? raycaster360.intersectObjects(infoMascot3DGroup.children, true)
                : [];
              if (cardHits.length > 0 || mascotHits.length > 0) {
                return;
              }
            }

            // Clicking empty space closes any open Info Card or floating Video HUD
            if (!streetViewTransition && ((infoCard3DGroup && infoCard3DGroup.visible) || (sceneVideoHud3DGroup && sceneVideoHud3DGroup.visible))) {
              triggerHaptic(20);
              closeViewer360InfoModal();
              closeViewer360SceneVideoModal();
              return;
            }
          }
        }
      };

      viewer360Canvas.addEventListener('pointerup', onPointerEnd);
      viewer360Canvas.addEventListener('pointercancel', onPointerEnd);
      viewer360Canvas.addEventListener('lostpointercapture', () => {
        isDragging360 = false;
        activePointerId = null;
      });
      window.addEventListener('blur', () => {
        isDragging360 = false;
        activePointerId = null;
      });

      // Mouse Wheel: 3D Dolly + FOV Zoom Navigation
      viewer360Canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        mark360UserActivity();
        const zoomStep = e.deltaY * 0.007;
        targetDollyDist = Math.max(0.0, Math.min(8.5, targetDollyDist - zoomStep));
        fov360 = Math.max(0.38, Math.min(defaultFov360, fov360 + e.deltaY * 0.0008));
        hideViewer360Prompt();
        hideViewer360Indicator();
        hideViewer360TurnHint();
      }, { passive: false });

      // Double-click on canvas resets camera 3D dolly and FOV zoom to starting position
      viewer360Canvas.addEventListener('dblclick', () => {
        targetDollyDist = 0.0;
        fov360 = defaultFov360;
        triggerHaptic(20);
        playHoloClick('low');
      });
    }

    // Pinch-to-zoom on multi-touch mobile
    let initialPinchDist = 0;
    let initialPinchFov = defaultFov360;

    if (viewer360Canvas) {
      viewer360Canvas.addEventListener('touchstart', (e) => {
        if (e.touches.length === 2) {
          isDragging360 = false;
          const dx = e.touches[0].clientX - e.touches[1].clientX;
          const dy = e.touches[0].clientY - e.touches[1].clientY;
          initialPinchDist = Math.hypot(dx, dy);
          initialPinchFov = fov360;
          hideViewer360Prompt();
          hideViewer360Indicator();
        }
      }, { passive: true });

      viewer360Canvas.addEventListener('touchmove', (e) => {
        if (e.touches.length === 2 && initialPinchDist > 0) {
          e.preventDefault();
          isDragging360 = false;
          const dx = e.touches[0].clientX - e.touches[1].clientX;
          const dy = e.touches[0].clientY - e.touches[1].clientY;
          const currentDist = Math.hypot(dx, dy);
          const scale = initialPinchDist / Math.max(20, currentDist);
          fov360 = Math.max(0.38, Math.min(defaultFov360, initialPinchFov * scale));
          const delta = currentDist - initialPinchDist;
          targetDollyDist = Math.max(0.0, Math.min(8.5, targetDollyDist + delta * 0.015));
        }
      }, { passive: false });

      viewer360Canvas.addEventListener('touchend', (e) => {
        if (e.touches.length < 2) {
          initialPinchDist = 0;
        }
      }, { passive: true });
    }

    if (viewer360InfoClose) {
      viewer360InfoClose.addEventListener('click', (e) => {
        e.stopPropagation();
        triggerHaptic(20);
        closeViewer360InfoModal();
      closeViewer360ChestModal();
      closeViewer360SceneVideoModal();
      });
    }
    if (viewer360InfoModal) {
      viewer360InfoModal.addEventListener('click', (e) => {
        if (e.target === viewer360InfoModal) {
          closeViewer360InfoModal();
      closeViewer360ChestModal();
      closeViewer360SceneVideoModal();
        }
      });
    }

    // Top HUD Button Events
    if (viewer360BackBtn) {
      viewer360BackBtn.addEventListener('click', (e) => {
        triggerHaptic(25);
        e.stopPropagation();
        closeViewer360();
      });
      viewer360BackBtn.addEventListener('mouseenter', () => playHoloHover());
    }

    if (viewer360HomeBtn) {
      viewer360HomeBtn.addEventListener('click', (e) => {
        triggerHaptic(25);
        e.stopPropagation();
        closeViewer360();
        closeMapScreen();
      });
      viewer360HomeBtn.addEventListener('mouseenter', () => playHoloHover());
    }

    if (viewer360ThemeSwitch) {
      viewer360ThemeSwitch.addEventListener('click', (e) => {
        e.stopPropagation();
        setMapTheme(currentMapTheme === 'light' ? 'night' : 'light');
      });
      viewer360ThemeSwitch.addEventListener('mouseenter', () => playHoloHover());
    }

    if (viewer360SoundBtn) {
      viewer360SoundBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        playHoloClick('toggle');
        toggleAudio();
      });
      viewer360SoundBtn.addEventListener('mouseenter', () => playHoloHover());
    }

    if (viewer360SettingsBtn) {
      viewer360SettingsBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (holoSettingsModal && holoSettingsModal.classList.contains('visible')) {
          closeSettingsModal();
        } else {
          openSettingsModal();
        }
      });
      viewer360SettingsBtn.addEventListener('mouseenter', () => playHoloHover());
    }

    // =========================================
    // 360 GUIDE AVATAR DIALOG (LOUNIS COMPANION)
    // =========================================
    function schedule360Dialog(siteTitle) {
      clearTimeout(dialog360Timeout);
      dialog360Timeout = setTimeout(() => {
        if (isViewer360Open && !has360DialogOpenedOnce) {
          has360DialogOpenedOnce = true;
          openViewer360Dialog(siteTitle || current360SiteTitle);
        }
      }, 300);
    }

    function get360GuideSpeech(siteTitle) {
      let siteName = 'Mos Espa';
      if (siteTitle) {
        const clean = siteTitle.replace(/\s*\([^)]*\)/g, '').trim();
        const parts = clean.split('•');
        const ext = (parts.length > 1 ? parts[1] : parts[0]).trim();
        if (ext) {
          siteName = ext.replace(/^ENTRÉE DE\s+/i, '');
        }
      }

      const displayName = siteName.charAt(0).toUpperCase() + siteName.slice(1);

      if (/Mos Espa/i.test(displayName)) {
        return {
          text: "Te voilà au cœur de Mos Espa ! Glisse avec ton doigt ou ta souris pour regarder tout autour de toi à 360° et explorer les décors mythiques de Tatooine.",
          speech: "Te voilà au cœur de Mos Espa ! Glisse avec ton doigt ou ta souris pour regarder tout autour de toi à 360 degrés et explorer les décors mythiques de Tatooine."
        };
      } else {
        return {
          text: `Te voilà à ${displayName} ! Glisse avec ton doigt ou ta souris pour regarder à 360° et explorer les décors mythiques de Tatooine.`,
          speech: `Te voilà à ${displayName} ! Glisse avec ton doigt ou ta souris pour regarder tout autour de toi à 360 degrés et explorer les décors mythiques de Tatooine.`
        };
      }
    }

    // =========================================================================
    // 3D VR SPATIAL PROJECTION & PERSPECTIVE ROTATION ENGINE
    // Projects Lounis and the holographic dialog in true 3D world space,
    // synchronized directly with Three.js camera projection matrix and world coordinates.
    // =========================================================================
    function update360DialogSpatial3D() {
      if (!viewer360DialogBox || !viewer360DialogWrapper || !isViewer360Open || !camera360 || !guideSpatialGroup) return;
      if (!viewer360DialogBox.classList.contains('visible') && !viewer360DialogBox.classList.contains('is-closing')) return;

      const canvasW = viewer360Canvas ? viewer360Canvas.clientWidth : window.innerWidth;
      const canvasH = viewer360Canvas ? viewer360Canvas.clientHeight : window.innerHeight;
      if (canvasW <= 0 || canvasH <= 0) return;

      // Physically anchor Lounis in 3D world space
      const dist = 6.4;
      const gx = Math.sin(guideWorldLon) * dist;
      const gz = -Math.cos(guideWorldLon) * dist;
      const time = performance.now() * 0.001;
      const hoverFloat = Math.sin(time * 2.2) * 0.08;

      guideSpatialGroup.position.set(gx, hoverFloat, gz);

      // Project 3D anchor dummy point onto 2D screen coordinates using Three.js projection matrix
      const projPoint = guideSpatialGroup.position.clone();
      projPoint.y += 0.38; // Avatar vertical elevation relative to ground pad
      projPoint.project(camera360);

      // Check if behind the camera plane
      if (projPoint.z > 1.0) {
        viewer360DialogWrapper.style.opacity = '0';
        viewer360DialogWrapper.style.pointerEvents = 'none';
        return;
      }

      // Convert normalized device coordinates to screen pixels
      const screenCenterX = (projPoint.x * 0.5 + 0.5) * canvasW;
      const screenCenterY = (-projPoint.y * 0.5 + 0.5) * canvasH;

      // Unwarped Billboarding: Always face the camera cleanly without 360/perspective warping
      // Stereoscopic distance scaling
      const camDist = camera360.position.distanceTo(guideSpatialGroup.position);
      const depthScale = Math.max(0.68, Math.min(1.24, (6.8 / Math.max(camDist, 0.1)) * (camera360.fov / 70)));

      // Smooth edge fade as user turns away
      const edgeDist = Math.hypot(projPoint.x, projPoint.y);
      const edgeFade = Math.max(0.0, Math.min(1.0, (1.6 - edgeDist) * 2.0));

      // Wrapper dimensions
      const wrapperW = viewer360DialogWrapper.offsetWidth || 220;
      const wrapperH = viewer360DialogWrapper.offsetHeight || 230;

      const posX = screenCenterX - wrapperW * 0.5;
      const posY = screenCenterY - wrapperH * 0.6;

      viewer360DialogWrapper.style.transform = `translate3d(${posX.toFixed(1)}px, ${posY.toFixed(1)}px, 0px) scale(${depthScale.toFixed(3)})`;
      viewer360DialogWrapper.style.opacity = edgeFade.toFixed(2);
      viewer360DialogWrapper.style.pointerEvents = edgeFade > 0.25 ? 'auto' : 'none';
    }

    function openViewer360Dialog(siteTitle) {
      if (!viewer360DialogBox || !isViewer360Open) return;

      const guide = get360GuideSpeech(siteTitle || current360SiteTitle);
      if (viewer360SpeechBody) {
        viewer360SpeechBody.textContent = guide.text;
      }

      hideViewer360Prompt();

      // Physically anchor Lounis in 3D world space (initial orientation only)
      if (!isGuideSpatialAnchored) {
        guideWorldLon = yaw360;
        guideWorldLat = -0.22;
        isGuideSpatialAnchored = true;
      }

      viewer360DialogBox.classList.remove('is-closing');
      viewer360DialogBox.style.setProperty('display', 'block', 'important');
      void viewer360DialogBox.offsetWidth;
      update360DialogSpatial3D();

      requestAnimationFrame(() => {
        viewer360DialogBox.style.removeProperty('display');
        viewer360DialogBox.classList.add('visible');
        viewer360DialogBox.setAttribute('aria-hidden', 'false');
        update360DialogSpatial3D();
      });

      playHoloOpen();

      if (is360VoiceReadingEnabled) {
        speak360DialogText(guide.speech);
      }
    }

    function collapseViewer360Dialog() {
      if (!viewer360DialogBox || !viewer360DialogBox.classList.contains('visible')) return;
      stop360VoiceReading();
      playHoloClick('high');
      triggerHaptic(30);

      viewer360DialogBox.classList.remove('visible');
      viewer360DialogBox.classList.add('is-closing');
      viewer360DialogBox.setAttribute('aria-hidden', 'true');

      setTimeout(() => {
        if (viewer360DialogBox.classList.contains('is-closing')) {
          viewer360DialogBox.classList.remove('is-closing');
        }
      }, 620);
    }

    function stop360VoiceReading() {
      stopDialogVoice();
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      if (viewer360DialogVoiceBtn) {
        viewer360DialogVoiceBtn.classList.remove('speaking');
      }
      syncMusicDucking();
    }

    function speak360DialogText(textToSpeak) {
      if (viewer360DialogVoiceBtn) {
        viewer360DialogVoiceBtn.classList.add('speaking');
        viewer360DialogVoiceBtn.classList.remove('is-muted');
        viewer360DialogVoiceBtn.setAttribute('aria-label', 'Désactiver la lecture vocale');
        viewer360DialogVoiceBtn.setAttribute('title', 'Désactiver la lecture vocale');
      }
      playDialogVoice('viewer360-intro', () => {
        if (viewer360DialogVoiceBtn) {
          viewer360DialogVoiceBtn.classList.remove('speaking');
        }
      });
      return;
      if (!('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();

      const defaultText = "Te voilà au cœur de Mos Espa ! Glisse avec ton doigt pour regarder tout autour de toi à 360 degrés et explorer les décors mythiques de Tatooine.";
      const utterance = new SpeechSynthesisUtterance(textToSpeak || defaultText);
      viewer360VoiceUtterance = utterance;

      utterance.lang = 'fr-FR';
      utterance.rate = 0.95;
      utterance.pitch = 1.05;

      const voices = window.speechSynthesis.getVoices();
      const frVoice = voices.find(v => v.lang === 'fr-FR' || v.lang.startsWith('fr'));
      if (frVoice) {
        utterance.voice = frVoice;
      }

      utterance.onstart = () => {
        syncMusicDucking();
        if (viewer360DialogVoiceBtn) {
          viewer360DialogVoiceBtn.classList.add('speaking');
          viewer360DialogVoiceBtn.classList.remove('is-muted');
          viewer360DialogVoiceBtn.setAttribute('aria-label', 'Désactiver la lecture vocale');
          viewer360DialogVoiceBtn.setAttribute('title', 'Désactiver la lecture vocale');
        }
      };

      utterance.onend = () => {
        syncMusicDucking();
        if (viewer360DialogVoiceBtn) {
          viewer360DialogVoiceBtn.classList.remove('speaking');
        }
      };

      utterance.onerror = () => {
        syncMusicDucking();
        if (viewer360DialogVoiceBtn) {
          viewer360DialogVoiceBtn.classList.remove('speaking');
        }
      };

      window.speechSynthesis.speak(utterance);
    }

    function toggle360VoiceReading() {
      triggerHaptic(25);
      playHoloClick('high');

      if ('speechSynthesis' in window && window.speechSynthesis.speaking) {
        is360VoiceReadingEnabled = false;
        stop360VoiceReading();
        if (viewer360DialogVoiceBtn) {
          viewer360DialogVoiceBtn.classList.add('is-muted');
          viewer360DialogVoiceBtn.setAttribute('aria-label', 'Activer la lecture vocale');
          viewer360DialogVoiceBtn.setAttribute('title', 'Activer la lecture vocale');
        }
        return;
      }

      is360VoiceReadingEnabled = true;
      if (viewer360DialogVoiceBtn) {
        viewer360DialogVoiceBtn.classList.remove('is-muted');
      }
      const guide = get360GuideSpeech(current360SiteTitle);
      speak360DialogText(guide.speech);
    }

    // Dismiss 360 intro dialog with the triangle button on the bottom right
    if (viewer360DialogDismissBtn) {
      viewer360DialogDismissBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        collapseViewer360Dialog();
      });
      viewer360DialogDismissBtn.addEventListener('mouseenter', () => playHoloHover());
    }

    // Smoothly pan camera orientation to face Lounis at his fixed physical location
    function lookAtGuide() {
      if (!isViewer360Open) return;
      const targetYaw = guideWorldLon;
      const targetPitch = -0.05;

      let deltaY = (targetYaw - yaw360) % (Math.PI * 2);
      if (deltaY > Math.PI) deltaY -= Math.PI * 2;
      if (deltaY < -Math.PI) deltaY += Math.PI * 2;

      const deltaP = targetPitch - pitch360;
      const startTime = performance.now();
      const startYaw = yaw360;
      const startPitch = pitch360;
      const duration = 650;

      function panStep(now) {
        if (!isViewer360Open) return;
        const elapsed = now - startTime;
        const p = Math.min(1.0, elapsed / duration);
        const ease = 1 - Math.pow(1 - p, 3); // cubic ease out

        yaw360 = startYaw + deltaY * ease;
        pitch360 = startPitch + deltaP * ease;
        yawVelocity360 = 0.0;
        pitchVelocity360 = 0.0;

        if (p < 1.0) {
          requestAnimationFrame(panStep);
        }
      }
      requestAnimationFrame(panStep);
    }

    function toggleGuideHudInFront() {
      if (!scene360 || typeof THREE === 'undefined') return;
      if (!guideHud3DGroup) {
        positionGuideHudForSite(current360SiteNum, true);
      }
      if (!guideHud3DGroup) return;

      if (guideHud3DGroup.visible) {
        guideHud3DGroup.visible = false;
        guideHudRevealState = 'idle';
        hideViewer360TurnHint();
        playHoloClick('low');
        return;
      }

      // Only one HUD at a time: close any open Info HUD + mascot + voice + Scene Video HUD
      closeViewer360InfoModal();
      closeViewer360SceneVideoModal();

      const dist = 6.5;
      const camX = camera360 ? camera360.position.x : 0;
      const camZ = camera360 ? camera360.position.z : 0;
      guideHud3DGroup.position.set(
        camX + Math.sin(yaw360) * dist,
        0.75,
        camZ - Math.cos(yaw360) * dist
      );
      updateGuideHudAppearance(current360SiteNum);
      if (guideHud3DGroup.userData.mesh && guideHud3DGroup.userData.mesh.material) {
        guideHud3DGroup.userData.mesh.material.opacity = 0.0;
      }
      guideHudRevealState = 'revealing';
      guideHudRevealStart = performance.now();
      guideHud3DGroup.scale.set(0.25, 0.04, 1.0);
      guideHud3DGroup.visible = true;
      hideViewer360TurnHint();
      playHoloClick('high');
    }

    // Toggle the 3D Guide HUD in front of the user with the "?" button on the bottom right
    if (viewer360HelpBtn) {
      viewer360HelpBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        triggerHaptic(25);
        mark360UserActivity();
        toggleGuideHudInFront();
      });
      viewer360HelpBtn.addEventListener('mouseenter', () => playHoloHover());
    }



    // Avatar Capsule click zone: interactive holo reaction
    if (viewer360AvatarClickZone) {
      viewer360AvatarClickZone.addEventListener('click', (e) => {
        e.stopPropagation();
        triggerHaptic(30);
        playHoloClick('high');
        if (viewer360DialogWrapper) {
          viewer360DialogWrapper.style.transition = 'filter 0.2s ease, transform 0.2s ease';
          viewer360DialogWrapper.style.filter = 'drop-shadow(0 20px 42px rgba(0, 0, 0, 0.95)) drop-shadow(0 0 35px #00f0ff)';
          setTimeout(() => {
            if (viewer360DialogWrapper) {
              viewer360DialogWrapper.style.filter = '';
              viewer360DialogWrapper.style.transition = '';
            }
          }, 400);
        }
      });
      viewer360AvatarClickZone.addEventListener('mouseenter', () => playHoloHover());
    }

    // 360 Dialog Voice Narration Toggle
    if (viewer360DialogVoiceBtn) {
      viewer360DialogVoiceBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggle360VoiceReading();
      });
      viewer360DialogVoiceBtn.addEventListener('mouseenter', () => playHoloHover());
    }

    // Global Keyboard Shortcuts for 360 Viewer
    document.addEventListener('keydown', (e) => {
      if (!isViewer360Open) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        if ((infoCard3DGroup && infoCard3DGroup.visible) || (viewer360InfoModal && viewer360InfoModal.classList.contains('visible'))) {
          closeViewer360InfoModal();
      closeViewer360ChestModal();
      closeViewer360SceneVideoModal();
        } else {
          closeViewer360();
        }
      } else if (e.key === 'ArrowLeft') {
        yaw360 -= 0.05;
        hideViewer360Prompt();
      } else if (e.key === 'ArrowRight') {
        yaw360 += 0.05;
        hideViewer360Prompt();
      } else if (e.key === 'ArrowUp') {
        pitch360 = Math.min(1.46, pitch360 + 0.05);
        hideViewer360Prompt();
      } else if (e.key === 'ArrowDown') {
        pitch360 = Math.max(-1.46, pitch360 - 0.05);
        hideViewer360Prompt();
      } else if (e.key === '+' || e.key === '=') {
        fov360 = Math.max(0.38, fov360 - 0.08);
      } else if (e.key === '-' || e.key === '_') {
        fov360 = Math.min(defaultFov360, fov360 + 0.08);
      }
    });

    window.addEventListener('resize', () => {
      if (isViewer360Open) resizeViewer360();
    });

    // Map is locked: dragging and panning disabled
    // View stays fixed in position at all times

    function triggerUserActivity() {
      if (!hasStarted) return;
      toolbar.classList.add('visible');
      document.body.classList.remove('hide-cursor');
      clearTimeout(activityTimeout);
      activityTimeout = setTimeout(() => {
        toolbar.classList.remove('visible');
        document.body.classList.add('hide-cursor');
      }, 2500);
    }

    document.addEventListener('mousemove', triggerUserActivity);
    document.addEventListener('touchstart', triggerUserActivity);
    document.addEventListener('mousedown', triggerUserActivity);

    // =========================================================================
    // EXTERNAL DEV SKIP CONTROLLER (OUTSIDE PHONE FRAME)
    // Instantly bypasses any cinematic, video delay, splash screen, intro dialog,
    // or 360 title delay for rapid preview and testing.
    // Shortcut: Press "S" on keyboard
    // =========================================================================
    const devSkipBtn = document.getElementById('devSkipBtn');

    function skipCurrentAnimationOrCinematic() {
      triggerHaptic(25);
      playHoloClick('high');

      // 1. If inside 360 Panorama View
      if (typeof isViewer360Open !== 'undefined' && isViewer360Open) {
        let didFastForward360 = false;

        // Skip scene title intro ("MOS ESPA") if currently visible or fading
        if (viewer360SceneIntro && (viewer360SceneIntro.classList.contains('is-visible') || viewer360SceneIntro.classList.contains('is-fading'))) {
          clearTimeout(sceneIntroTimeout);
          clearTimeout(indicatorTimeout);
          viewer360SceneIntro.classList.remove('is-visible', 'is-fading');
          viewer360SceneIntro.style.opacity = '0';
          didFastForward360 = true;
        }

        // Skip 360 icon indicator if currently visible or fading
        if (viewer360Indicator && (viewer360Indicator.classList.contains('is-visible') || viewer360Indicator.classList.contains('is-fading'))) {
          clearTimeout(indicatorHideTimeout);
          viewer360Indicator.classList.remove('is-visible', 'is-fading');
          viewer360Indicator.style.opacity = '0';
          didFastForward360 = true;
        }

        hideViewer360Prompt();

        // If scene intro or indicator already skipped, skip returns cleanly to map
        closeViewer360();
        return;
        return;
      }

      // 2. If inside Map Screen
      if (typeof isMapOpen !== 'undefined' && isMapOpen) {
        // If map intro dialog is open, collapse it immediately and show pins
        if (mapDialogBox && (mapDialogBox.classList.contains('visible') || (mapPinsContainer && !mapPinsContainer.classList.contains('visible')))) {
          collapseMapIntroDialog();
          if (mapPinsContainer) {
            mapPinsContainer.classList.add('visible');
          }
          return;
        }

        // If already on map with pins visible, jump directly into 360 view (Site 1 Mos Espa)
        openViewer360('1', 'Site 1 • Entrée de Mos Espa');
        return;
      }

      // 3. If splash screen is still visible or app has not started
      if (splashScreen && splashScreen.style.display !== 'none') {
        clearTimeout(splashTimer);
        splashScreen.classList.remove('fade-out');
        splashScreen.style.display = 'none';
        startApp(true);
      }

      // 4. If video is playing before second 11, jump right to 11s so buttons appear immediately
      if (video && video.currentTime < 11.0) {
        video.currentTime = 11.05;
        if (tourActions && !tourActions.classList.contains('visible')) {
          tourActions.classList.add('visible');
        }
        if (leftContrastOverlay && !leftContrastOverlay.classList.contains('visible')) {
          leftContrastOverlay.classList.add('visible');
        }
        return;
      }

      // 5. If choice buttons are visible, jump directly into Map Screen
      if (tourActions && tourActions.classList.contains('visible')) {
        updateTourDescription(descVirtuelleText, btnVirtuelle, btnReelle);
        openMapScreen();
        return;
      }
    }

    if (devSkipBtn) {
      devSkipBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        skipCurrentAnimationOrCinematic();
      });
      devSkipBtn.addEventListener('mouseenter', () => playHoloHover());
    }

    // Global keyboard shortcut: Press "S" or "s" to skip
    document.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable)) {
        return;
      }
      if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        skipCurrentAnimationOrCinematic();
      }
    });

    // =========================================================================
    // 3-LANGUAGE INTERNATIONALIZATION (AR, FR, EN) + WELCOME & SETTINGS TABS
    // =========================================================================
    
    window.__STARWAY_I18N__ = TRANSLATIONS;

    const welcomeLangControl = document.getElementById('welcomeLangControl');
    const welcomeLangTrigger = document.getElementById('welcomeLangTrigger');
    const welcomeLangCode = document.getElementById('welcomeLangCode');
    const welcomeLangOpts = document.querySelectorAll('.welcome-lang-opt');
    const settingsLangTabs = document.querySelectorAll('.settings-lang-tab');
    const mapDialogHtmlText = document.getElementById('mapDialogHtmlText');

    function setLanguage(lang) {
      if (!TRANSLATIONS[lang]) lang = 'fr';
      window.__STARWAY_LANG__ = lang;
      if (isViewer360Open) {
        positionNavArrowForSite(current360SiteNum);
        updateGuideHudAppearance(current360SiteNum);
      }
      if (typeof updateTourProgressUI === 'function') {
        updateTourProgressUI();
      }
      try { localStorage.setItem('starway_lang', lang); } catch (e) {}
      document.documentElement.lang = lang;

      const dict = TRANSLATIONS[lang];
      const isRtl = lang === 'ar';

      // Update dynamic JS variables
      defaultPromptText = dict.hudPrompt;
      descVirtuelleText = dict.descVirtuelle;
      descReelleText = dict.descReelle;

      // Update all data-i18n text elements
      document.querySelectorAll('[data-i18n]').forEach((el) => {
        const key = el.getAttribute('data-i18n');
        if (dict[key]) {
          el.textContent = dict[key];
          el.classList.toggle('rtl-text', isRtl);
        }
      });

      document.querySelectorAll('[data-i18n-title]').forEach((el) => {
        const key = el.getAttribute('data-i18n-title');
        if (dict[key]) el.setAttribute('title', dict[key]);
      });

      document.querySelectorAll('[data-i18n-aria]').forEach((el) => {
        const key = el.getAttribute('data-i18n-aria');
        if (dict[key]) el.setAttribute('aria-label', dict[key]);
      });

      if (mapDialogHtmlText) mapDialogHtmlText.classList.toggle('rtl-text', isRtl);
      if (hudHeaderText) {
        hudHeaderText.classList.toggle('rtl-text', isRtl);
        const highlightedPrompt = dict.hudPrompt.replace(
          /(visite|tour|الزيارة)/i,
          '<span class="hud-visite-gradient">$1</span>'
        );
        hudHeaderText.innerHTML = highlightedPrompt;
      }
      if (hudDescText) {
        hudDescText.classList.toggle('rtl-text', isRtl);
        renderTourDescription(true);
      }

      // Sync Welcome Screen Language Dropdown (.starway-select-option.is-selected)
      if (welcomeLangCode) welcomeLangCode.textContent = lang.toUpperCase();
      welcomeLangOpts.forEach((btn) => {
        btn.classList.toggle('is-selected', btn.getAttribute('data-lang') === lang);
      });

      // Sync Settings 3 Language Tabs
      settingsLangTabs.forEach((tab) => {
        const active = tab.getAttribute('data-lang') === lang;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', active ? 'true' : 'false');
      });

      // Update iOS install description if currently in iOS mode
      updateInstallPromptText();
    }

    if (welcomeLangTrigger && welcomeLangControl) {
      welcomeLangTrigger.addEventListener('click', (e) => {
        e.stopPropagation();
        playHoloClick('standard');
        const isOpen = welcomeLangControl.classList.toggle('is-open');
        welcomeLangTrigger.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        playHoloClick('standard');
      });

      welcomeLangOpts.forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const chosen = btn.getAttribute('data-lang');
          setLanguage(chosen);
          welcomeLangControl.classList.remove('is-open');
          welcomeLangTrigger.setAttribute('aria-expanded', 'false');
          playHoloClick('high');
          triggerHaptic(20);
        });
      });

      document.addEventListener('click', (e) => {
        if (!welcomeLangControl.contains(e.target)) {
          welcomeLangControl.classList.remove('is-open');
          welcomeLangTrigger.setAttribute('aria-expanded', 'false');
        }
      });
    }

    settingsLangTabs.forEach((tab) => {
      tab.addEventListener('click', (e) => {
        e.stopPropagation();
        const chosen = tab.getAttribute('data-lang');
        setLanguage(chosen);
        playHoloClick('high');
        triggerHaptic(20);
      });
    });

    // =========================================================================
    // PWA SERVICE WORKER & HOME SCREEN INSTALL PROMPT (iOS & ANDROID)
    // =========================================================================
    const installPromptBanner = document.getElementById('installPromptBanner');
    const installPromptText = document.getElementById('installPromptText');
    const installActionBtn = document.getElementById('installActionBtn');
    const installDismissBtn = document.getElementById('installDismissBtn');

    let deferredInstallPrompt = null;
    const isIosSafari = /iPhone|iPad|iPod/i.test(navigator.userAgent || '') && !window.MSStream;
    const isStandaloneApp = window.matchMedia('(display-mode: standalone)').matches ||
                            window.matchMedia('(display-mode: fullscreen)').matches ||
                            window.navigator.standalone === true;

    function isInstallDismissed() {
      try { return localStorage.getItem('starway_install_dismissed') === '1'; } catch (e) { return false; }
    }

    function updateInstallPromptText() {
      if (!installPromptText) return;
      const lang = window.__STARWAY_LANG__ || 'fr';
      const dict = TRANSLATIONS[lang] || TRANSLATIONS.fr;
      installPromptText.textContent = isIosSafari ? dict.installIosDesc : dict.installAndroidDesc;
      installPromptText.classList.toggle('rtl-text', lang === 'ar');
    }

    function showInstallBanner(iosMode = false) {
      if (!installPromptBanner || isStandaloneApp || isInstallDismissed() || !isMobileDevice) return;
      updateInstallPromptText();
      if (installActionBtn) {
        installActionBtn.style.display = iosMode ? 'none' : 'inline-flex';
      }
      installPromptBanner.classList.add('visible');
      installPromptBanner.setAttribute('aria-hidden', 'false');
    }

    function hideInstallBanner(persist = true) {
      if (!installPromptBanner) return;
      installPromptBanner.classList.remove('visible');
      installPromptBanner.setAttribute('aria-hidden', 'true');
      if (persist) {
        try { localStorage.setItem('starway_install_dismissed', '1'); } catch (e) {}
      }
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      showInstallBanner(false);
    });

    if (installActionBtn) {
      installActionBtn.addEventListener('click', async () => {
        if (!deferredInstallPrompt) return;
        deferredInstallPrompt.prompt();
        try {
          await deferredInstallPrompt.userChoice;
        } catch (err) {}
        deferredInstallPrompt = null;
        hideInstallBanner(true);
      });
    }

    if (installDismissBtn) {
      installDismissBtn.addEventListener('click', () => {
        hideInstallBanner(true);
      });
    }

    if (isIosSafari && isMobileDevice && !isStandaloneApp && !isInstallDismissed()) {
      setTimeout(() => showInstallBanner(true), 1200);
    }

    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }

    // Initialize saved or default language
    let savedLang = 'fr';
    try {
      const stored = localStorage.getItem('starway_lang');
      if (stored && TRANSLATIONS[stored]) savedLang = stored;
    } catch (e) {}
    setLanguage(savedLang);
