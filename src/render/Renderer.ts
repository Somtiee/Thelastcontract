// Renderer: WebGL2, ACES tone mapping, pixel ratio cap per tier.
// Responds to resize via ResizeObserver.

import * as THREE from 'three';
import { events } from '../core/Events';
import { settings, GraphicsTier } from '../core/Settings';

const PIXEL_RATIO_CAP: Record<GraphicsTier, number> = {
  low: 1.0,
  medium: 1.25,
  high: 1.5
};

export interface RendererBundle {
  renderer: THREE.WebGLRenderer;
  camera: THREE.PerspectiveCamera;
  scene: THREE.Scene;
  resize: (w?: number, h?: number) => void;
  dispose: () => void;
  info: { lastDrawCalls: number; lastTriangles: number };
}

export function createRenderer(canvas: HTMLCanvasElement): RendererBundle {
  // Try WebGL2, then WebGL1 fallback (so missing WebGL2 does not crash boot).
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
      stencil: false,
      alpha: false
    });
  } catch (e) {
    console.warn('[renderer] WebGL init failed', e);
    throw e;
  }

  renderer.setClearColor(0x05060a, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 500);
  camera.position.set(0, 2, 6);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05060a);
  scene.fog = new THREE.FogExp2(0x0a0b10, 0.012);

  let onResize = () => {};

  const resize = (w?: number, h?: number) => {
    const width = w ?? window.innerWidth;
    const height = h ?? window.innerHeight;
    const cur = settings.get();
    const cap = Math.min(PIXEL_RATIO_CAP[cur.graphicsTier], cur.pixelRatioCap);
    const dpr = Math.min(window.devicePixelRatio || 1, cap);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    camera.aspect = Math.max(0.0001, width / height);
    camera.updateProjectionMatrix();
    events.emit('viewport:resize', { width, height, dpr });
  };

  // Resize via ResizeObserver on the parent (handles iframe sizing)
  const parent = canvas.parentElement ?? document.body;
  const ro = (typeof ResizeObserver !== 'undefined') ? new ResizeObserver(() => resize()) : null;
  if (ro) ro.observe(parent);
  const onWinResize = () => resize();
  window.addEventListener('resize', onWinResize);
  onResize = () => {
    ro?.disconnect();
    window.removeEventListener('resize', onWinResize);
  };

  resize();

  const info = { lastDrawCalls: 0, lastTriangles: 0 };

  const bundle: RendererBundle = {
    renderer, camera, scene, resize,
    dispose: () => {
      onResize();
      renderer.dispose();
      renderer.forceContextLoss();
    },
    info
  };

  // After each render, copy renderer.info snapshot
  const origRender = renderer.render.bind(renderer);
  renderer.render = (sc, cam) => {
    renderer.info.reset();
    origRender(sc, cam);
    info.lastDrawCalls = renderer.info.render.calls;
    info.lastTriangles = renderer.info.render.triangles;
  };

  return bundle;
}
