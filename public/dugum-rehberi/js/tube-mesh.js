import * as THREE from '../vendor/three.module.js';

/**
 * Reusable zero-allocation YarnTube using a Parallel-Transport (Bishop) frame
 * so the cord never twists or pinches as it loops around the core strand.
 * Includes a rounded hemispherical tip cap on the free lower end.
 */
export class YarnTube {
  constructor({
    radius = 0.088,
    tubularSegments = 180,
    radialSegments = 14,
    capRings = 4,
    uvLengthScale = 4.2,
    material,
  }) {
    this.radius = radius;
    this.tubularSegments = tubularSegments;
    this.radialSegments = radialSegments;
    this.capRings = capRings;
    this.uvLengthScale = uvLengthScale;

    this.ringStride = radialSegments + 1;
    this.totalRings = tubularSegments + 1 + capRings;
    const vertexCount = this.totalRings * this.ringStride;

    this.positions = new Float32Array(vertexCount * 3);
    this.normals = new Float32Array(vertexCount * 3);
    this.uvs = new Float32Array(vertexCount * 2);

    const indices = [];
    for (let i = 0; i < this.totalRings - 1; i += 1) {
      for (let j = 0; j < radialSegments; j += 1) {
        const a = i * this.ringStride + j;
        const b = (i + 1) * this.ringStride + j;
        const c = (i + 1) * this.ringStride + (j + 1);
        const d = i * this.ringStride + (j + 1);
        indices.push(a, d, b);
        indices.push(d, c, b);
      }
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('normal', new THREE.BufferAttribute(this.normals, 3));
    this.geometry.setAttribute('uv', new THREE.BufferAttribute(this.uvs, 2));
    this.geometry.setIndex(indices);

    this.mesh = new THREE.Mesh(this.geometry, material);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;

    // Pre-allocated scratch buffers/vectors (zero GC per frame)
    this._tangents = Array.from({ length: tubularSegments + 1 }, () => new THREE.Vector3());
    this._normals = Array.from({ length: tubularSegments + 1 }, () => new THREE.Vector3());
    this._binormals = Array.from({ length: tubularSegments + 1 }, () => new THREE.Vector3());
    this._cumLen = new Float32Array(tubularSegments + 1);
    this._tmpN = new THREE.Vector3();
    this._tmpV = new THREE.Vector3();
    this._q = new THREE.Quaternion();
  }

  /**
   * Updates the tube geometry directly from an array of sampled THREE.Vector3 points
   * whose length must equal tubularSegments + 1.
   */
  updateFromSampledPoints(pts) {
    const N = this.tubularSegments;
    const R = this.radialSegments;
    const stride = this.ringStride;

    // Arc length & central-difference tangents
    this._cumLen[0] = 0;
    for (let i = 0; i <= N; i += 1) {
      if (i > 0) {
        this._cumLen[i] = this._cumLen[i - 1] + pts[i].distanceTo(pts[i - 1]);
      }
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(N, i + 1)];
      this._tangents[i].subVectors(next, prev);
      if (this._tangents[i].lengthSq() < 1e-10) {
        this._tangents[i].set(0, -1, 0);
      } else {
        this._tangents[i].normalize();
      }
    }

    // Initial Bishop frame normal perpendicular to T[0], projected from +Z
    const t0 = this._tangents[0];
    this._tmpN.set(0, 0, 1);
    if (Math.abs(t0.dot(this._tmpN)) > 0.92) {
      this._tmpN.set(1, 0, 0);
    }
    this._normals[0]
      .copy(this._tmpN)
      .addScaledVector(t0, -this._tmpN.dot(t0))
      .normalize();
    this._binormals[0].crossVectors(t0, this._normals[0]).normalize();

    // Propagate frame smoothly via minimal quaternion rotation
    for (let i = 1; i <= N; i += 1) {
      this._q.setFromUnitVectors(this._tangents[i - 1], this._tangents[i]);
      this._normals[i].copy(this._normals[i - 1]).applyQuaternion(this._q).normalize();
      // Re-orthogonalize against T[i]
      this._normals[i]
        .addScaledVector(this._tangents[i], -this._normals[i].dot(this._tangents[i]))
        .normalize();
      this._binormals[i].crossVectors(this._tangents[i], this._normals[i]).normalize();
    }

    // Write body rings
    const rad = this.radius;
    const uvScale = this.uvLengthScale;
    for (let i = 0; i <= N; i += 1) {
      const p = pts[i];
      const nVec = this._normals[i];
      const bVec = this._binormals[i];
      const u = this._cumLen[i] * uvScale;

      // Very slight natural taper right at the cut bottom edge
      const taper = i === N ? 0.98 : 1.0;
      const rRing = rad * taper;

      for (let j = 0; j <= R; j += 1) {
        const theta = (j / R) * Math.PI * 2;
        const cos = Math.cos(theta);
        const sin = Math.sin(theta);

        const nx = nVec.x * cos + bVec.x * sin;
        const ny = nVec.y * cos + bVec.y * sin;
        const nz = nVec.z * cos + bVec.z * sin;

        const vIdx = i * stride + j;
        const p3 = vIdx * 3;
        this.positions[p3] = p.x + rRing * nx;
        this.positions[p3 + 1] = p.y + rRing * ny;
        this.positions[p3 + 2] = p.z + rRing * nz;

        this.normals[p3] = nx;
        this.normals[p3 + 1] = ny;
        this.normals[p3 + 2] = nz;

        const u2 = vIdx * 2;
        this.uvs[u2] = u;
        this.uvs[u2 + 1] = (j / R) * 1.0;
      }
    }

    // Hemispherical end cap on bottom tail
    const pEnd = pts[N];
    const tEnd = this._tangents[N];
    const nEnd = this._normals[N];
    const bEnd = this._binormals[N];
    const uEnd = this._cumLen[N] * uvScale;
    const capLen = rad * 0.95;

    for (let c = 1; c <= this.capRings; c += 1) {
      const frac = c / this.capRings;
      const phi = frac * (Math.PI * 0.5);
      const rRing = rad * 0.98 * Math.cos(phi);
      const axial = capLen * Math.sin(phi);
      const sinPhi = Math.sin(phi);
      const cosPhi = Math.cos(phi);
      const ringIdx = N + c;

      for (let j = 0; j <= R; j += 1) {
        const theta = (j / R) * Math.PI * 2;
        const cos = Math.cos(theta);
        const sin = Math.sin(theta);

        const radX = nEnd.x * cos + bEnd.x * sin;
        const radY = nEnd.y * cos + bEnd.y * sin;
        const radZ = nEnd.z * cos + bEnd.z * sin;

        const nx = radX * cosPhi + tEnd.x * sinPhi;
        const ny = radY * cosPhi + tEnd.y * sinPhi;
        const nz = radZ * cosPhi + tEnd.z * sinPhi;

        const vIdx = ringIdx * stride + j;
        const p3 = vIdx * 3;
        this.positions[p3] = pEnd.x + tEnd.x * axial + rRing * radX;
        this.positions[p3 + 1] = pEnd.y + tEnd.y * axial + rRing * radY;
        this.positions[p3 + 2] = pEnd.z + tEnd.z * axial + rRing * radZ;

        this.normals[p3] = nx;
        this.normals[p3 + 1] = ny;
        this.normals[p3 + 2] = nz;

        const u2 = vIdx * 2;
        this.uvs[u2] = uEnd + axial * uvScale;
        this.uvs[u2 + 1] = (j / R) * 1.0;
      }
    }

    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.normal.needsUpdate = true;
    this.geometry.attributes.uv.needsUpdate = true;
  }

  dispose() {
    this.geometry.dispose();
  }
}
