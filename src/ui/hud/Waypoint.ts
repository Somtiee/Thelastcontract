// Where to go (Prompt 11 FINAL). An amber light column stands on the current objective's marker in the world,
// visible through rain and fog from across a district, and a screen marker sits over it with the distance.
// When the objective is behind the camera or off screen, the marker pins to the nearest screen edge and turns
// into an arrow pointing the way. Hidden while no marker applies (cutscenes, conversations, fights).

import * as THREE from 'three';
import './waypoint.css';

const AMBER = 0xffb547;

export class Waypoint {
  readonly root = new THREE.Group();
  private column: THREE.Mesh;
  private ring: THREE.Mesh;
  private el: HTMLDivElement;
  private arrow: HTMLDivElement;
  private label: HTMLDivElement;
  private v = new THREE.Vector3();
  private t = 0;

  constructor() {
    const colGeo = new THREE.CylinderGeometry(0.18, 0.5, 80, 16, 1, true);
    colGeo.translate(0, 40, 0);
    const colMat = new THREE.MeshBasicMaterial({
      color: AMBER, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false
    });
    this.column = new THREE.Mesh(colGeo, colMat);
    this.column.renderOrder = 10;
    const ringGeo = new THREE.RingGeometry(1.4, 1.75, 48);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({ color: AMBER, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    this.ring = new THREE.Mesh(ringGeo, ringMat);
    this.ring.position.y = 0.06;
    this.root.add(this.column, this.ring);
    this.root.visible = false;

    this.el = document.createElement('div');
    this.el.className = 'wp';
    this.arrow = document.createElement('div'); this.arrow.className = 'wp-arrow';
    this.label = document.createElement('div'); this.label.className = 'wp-label';
    this.el.append(this.arrow, this.label);
    document.body.append(this.el);
  }

  /** Per frame: target is the marker position (or null to hide). */
  update(dt: number, target: THREE.Vector3 | null, camera: THREE.PerspectiveCamera, player: THREE.Vector3): void {
    this.t += dt;
    if (!target) { this.root.visible = false; this.el.classList.remove('on'); return; }
    this.root.visible = true;
    this.root.position.copy(target);
    const pulse = 0.5 + 0.5 * Math.sin(this.t * 2.4);
    (this.column.material as THREE.MeshBasicMaterial).opacity = 0.14 + 0.12 * pulse;
    this.ring.scale.setScalar(1 + 0.15 * pulse);

    const dist = player.distanceTo(target);
    // Close up the column would fill the screen: fade it as Wraith arrives.
    (this.column.material as THREE.MeshBasicMaterial).opacity *= Math.min(1, Math.max(0.15, (dist - 2) / 12));

    // Screen marker: aim a little above the ground so it sits on the column.
    this.v.copy(target); this.v.y += 2.2;
    this.v.project(camera);
    const behind = this.v.z > 1;
    let x = this.v.x, y = this.v.y;
    if (behind) { x = -x; y = -y; }
    const W = window.innerWidth, H = window.innerHeight;
    const margin = 0.88;
    const off = behind || Math.abs(x) > margin || Math.abs(y) > margin;
    if (off) {
      // Pin to the edge along the direction from the screen centre.
      const k = margin / Math.max(Math.abs(x), Math.abs(y), 1e-4);
      x *= k; y *= k;
      if (behind && Math.abs(y) < 0.2) y = -margin;  // straight behind: show at the bottom
    }
    const px = (x * 0.5 + 0.5) * W, py = (-y * 0.5 + 0.5) * H;
    this.el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`;
    this.el.classList.add('on');
    this.el.classList.toggle('edge', off);
    const ang = Math.atan2(-y, x) * 180 / Math.PI + 90;
    this.arrow.style.transform = off ? `rotate(${ang.toFixed(1)}deg)` : '';
    this.label.textContent = `${Math.round(dist)} m`;
  }

  hide(): void { this.root.visible = false; this.el.classList.remove('on'); }

  dispose(): void {
    this.el.remove();
    this.column.geometry.dispose(); (this.column.material as THREE.Material).dispose();
    this.ring.geometry.dispose(); (this.ring.material as THREE.Material).dispose();
  }
}
