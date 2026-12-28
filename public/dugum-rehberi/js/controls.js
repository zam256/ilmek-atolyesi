import * as THREE from '../vendor/three.module.js';

export class OrbitController {
  constructor(camera, domElement) {
    this.camera = camera;
    this.domElement = domElement;

    this.target = new THREE.Vector3(0, 0.25, 0);
    this.desiredTarget = this.target.clone();

    this.spherical = new THREE.Spherical();
    this.desiredSpherical = new THREE.Spherical();

    this.minDistance = 2.0;
    this.maxDistance = 12.0;
    this.minPolarAngle = 0.15;
    this.maxPolarAngle = Math.PI - 0.15;

    this.dampingFactor = 0.09;
    this.rotateSpeed = 0.0068;
    this.panSpeed = 0.0014;
    this.zoomSpeed = 0.0012;

    this._fly = null;
    this._pointers = new Map();
    this._lastPinchDist = null;
    this._lastPanMid = null;
    this._dragging = false;
    this._dragMode = 'orbit';

    this.syncFromCamera();
    this._bindEvents();
  }

  syncFromCamera() {
    const offset = this.camera.position.clone().sub(this.target);
    this.spherical.setFromVector3(offset);
    this.desiredSpherical.copy(this.spherical);
    this.desiredTarget.copy(this.target);
  }

  flyTo(posArr, targetArr, durationMs = 650) {
    const startPos = this.camera.position.clone();
    const startTarget = this.target.clone();
    const endPos = new THREE.Vector3(...posArr);
    const endTarget = new THREE.Vector3(...targetArr);
    if (durationMs <= 0) {
      this._fly = null;
      this.camera.position.copy(endPos);
      this.target.copy(endTarget);
      this.camera.lookAt(this.target);
      this.syncFromCamera();
      return;
    }
    this._fly = {
      startPos,
      startTarget,
      endPos,
      endTarget,
      startTime: performance.now(),
      durationMs,
    };
  }

  cancelFly() {
    if (this._fly) {
      this._fly = null;
      this.syncFromCamera();
    }
  }

  update(dtSec) {
    if (this._fly) {
      const elapsed = performance.now() - this._fly.startTime;
      const t = Math.min(1, elapsed / this._fly.durationMs);
      const ease = 1 - Math.pow(1 - t, 3);
      this.camera.position.lerpVectors(this._fly.startPos, this._fly.endPos, ease);
      this.target.lerpVectors(this._fly.startTarget, this._fly.endTarget, ease);
      this.camera.lookAt(this.target);
      if (t >= 1) {
        this._fly = null;
        this.syncFromCamera();
      }
      return;
    }

    const alpha = 1 - Math.exp(-this.dampingFactor * 60 * Math.min(dtSec, 0.05));
    this.spherical.radius += (this.desiredSpherical.radius - this.spherical.radius) * alpha;
    this.spherical.theta += (this.desiredSpherical.theta - this.spherical.theta) * alpha;
    this.spherical.phi += (this.desiredSpherical.phi - this.spherical.phi) * alpha;
    this.target.lerp(this.desiredTarget, alpha);

    this.spherical.makeSafe();
    const offset = new THREE.Vector3().setFromSpherical(this.spherical);
    this.camera.position.copy(this.target).add(offset);
    this.camera.lookAt(this.target);
  }

  _pan(dx, dy) {
    const dist = this.desiredSpherical.radius;
    const right = new THREE.Vector3();
    const up = new THREE.Vector3();
    this.camera.matrix.extractBasis(right, up, new THREE.Vector3());
    const scale = dist * this.panSpeed;
    this.desiredTarget.addScaledVector(right, -dx * scale);
    this.desiredTarget.addScaledVector(up, dy * scale);
    this.desiredTarget.x = THREE.MathUtils.clamp(this.desiredTarget.x, -2.5, 2.5);
    this.desiredTarget.y = THREE.MathUtils.clamp(this.desiredTarget.y, -2.0, 2.2);
  }

  _bindEvents() {
    const el = this.domElement;
    el.style.touchAction = 'none';

    el.addEventListener('contextmenu', (e) => e.preventDefault());

    el.addEventListener('pointerdown', (e) => {
      el.setPointerCapture?.(e.pointerId);
      this._pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.cancelFly();

      if (this._pointers.size === 1) {
        this._dragging = true;
        this._dragMode = e.button === 2 || e.button === 1 || e.shiftKey ? 'pan' : 'orbit';
      } else if (this._pointers.size === 2) {
        const pts = Array.from(this._pointers.values());
        this._lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        this._lastPanMid = { x: (pts[0].x + pts[1].x) * 0.5, y: (pts[0].y + pts[1].y) * 0.5 };
      }
    });

    el.addEventListener('pointermove', (e) => {
      const prev = this._pointers.get(e.pointerId);
      if (!prev) return;
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      prev.x = e.clientX;
      prev.y = e.clientY;

      if (this._pointers.size === 1 && this._dragging) {
        if (this._dragMode === 'pan') {
          this._pan(dx, dy);
        } else {
          this.desiredSpherical.theta -= dx * this.rotateSpeed;
          this.desiredSpherical.phi = THREE.MathUtils.clamp(
            this.desiredSpherical.phi - dy * this.rotateSpeed,
            this.minPolarAngle,
            this.maxPolarAngle,
          );
        }
      } else if (this._pointers.size === 2) {
        const pts = Array.from(this._pointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const mid = { x: (pts[0].x + pts[1].x) * 0.5, y: (pts[0].y + pts[1].y) * 0.5 };
        if (this._lastPinchDist !== null && dist > 1) {
          const delta = this._lastPinchDist / dist;
          this.desiredSpherical.radius = THREE.MathUtils.clamp(
            this.desiredSpherical.radius * delta,
            this.minDistance,
            this.maxDistance,
          );
        }
        if (this._lastPanMid !== null) {
          this._pan(mid.x - this._lastPanMid.x, mid.y - this._lastPanMid.y);
        }
        this._lastPinchDist = dist;
        this._lastPanMid = mid;
      }
    });

    const endPointer = (e) => {
      this._pointers.delete(e.pointerId);
      if (this._pointers.size < 2) {
        this._lastPinchDist = null;
        this._lastPanMid = null;
      }
      if (this._pointers.size === 0) {
        this._dragging = false;
      }
    };

    el.addEventListener('pointerup', endPointer);
    el.addEventListener('pointercancel', endPointer);

    el.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.cancelFly();
        const factor = Math.exp(e.deltaY * this.zoomSpeed);
        this.desiredSpherical.radius = THREE.MathUtils.clamp(
          this.desiredSpherical.radius * factor,
          this.minDistance,
          this.maxDistance,
        );
      },
      { passive: false },
    );
  }
}
