import * as THREE from '../vendor/three.module.js';

export const KNOT_META = {
  FK: {
    code: 'FK',
    name: 'İleri Düğüm',
    arrowText: '↘',
    subtitle: '2 kez ileri yarım düğüm ("4" şekli)',
    swaps: true,
    swapLabel: 'İpler yer değiştirir',
    workingSide: 'left',
    h1Dir: 1,
    h2Dir: 1,
    mirrorX: false,
    ruleDesc: 'Soldaki aktif ip, sağdaki sabit ipin üzerine 2 kez ileri yarım düğüm atar ve sonunda sağa geçer.',
  },
  BK: {
    code: 'BK',
    name: 'Geri Düğüm',
    arrowText: '↙',
    subtitle: '2 kez geri yarım düğüm (ters "4")',
    swaps: true,
    swapLabel: 'İpler yer değiştirir',
    workingSide: 'right',
    h1Dir: -1,
    h2Dir: -1,
    mirrorX: true,
    ruleDesc: 'Sağdaki aktif ip, soldaki sabit ipin üzerine 2 kez ters "4" düğümü atar ve sonunda sola geçer.',
  },
  FBK: {
    code: 'FBK',
    name: 'İleri-Geri Düğüm',
    arrowText: '↘↙',
    subtitle: '1 ileri + 1 geri yarım düğüm (dönüşlü)',
    swaps: false,
    swapLabel: 'İpler yerinde kalır',
    workingSide: 'left',
    h1Dir: 1,
    h2Dir: -1,
    mirrorX: false,
    ruleDesc: 'Soldaki aktif ip önce ileri "4", ardından ters "4" atarak kendi tarafına geri döner.',
  },
  BFK: {
    code: 'BFK',
    name: 'Geri-İleri Düğüm',
    arrowText: '↙↘',
    subtitle: '1 geri + 1 ileri yarım düğüm (dönüşlü)',
    swaps: false,
    swapLabel: 'İpler yerinde kalır',
    workingSide: 'right',
    h1Dir: -1,
    h2Dir: 1,
    mirrorX: true,
    ruleDesc: 'Sağdaki aktif ip önce ters "4", ardından ileri "4" atarak kendi tarafına geri döner.',
  },
};

export function getKnotSteps(knotType) {
  const isMirrored = knotType === 'BK' || knotType === 'BFK';
  const sameDir = knotType === 'FK' || knotType === 'BK';

  const sideA = isMirrored ? 'Sağ' : 'Sol';
  const sideB = isMirrored ? 'sol' : 'sağ';
  const oppDirName = isMirrored ? 'ileri "4" (↘)' : 'ters "4" (↙)';
  const firstDirName = isMirrored ? 'ters "4" (↙)' : 'ileri "4" (↘)';
  const finalText = sameDir
    ? `İkinci düğüm de sıkılır; ${sideA.toLowerCase()} ip artık ${sideB} sıraya geçerek ipler yer değiştirir.`
    : `İkinci düğüm zıt yönde sıkılır; ${sideA.toLowerCase()} aktif ip başladığı tarafa geri döner.`;

  return [
    {
      index: 0,
      startU: 0.0,
      endU: 0.09,
      title: 'Başlangıç Konumu',
      desc: `${sideA}daki aktif ip düğümü atacak, ${sideB}daki gergin ip sabit eksen (çekirdek) olacak.`,
      badge: 'Hazırlık',
    },
    {
      index: 1,
      startU: 0.09,
      endU: 0.21,
      title: isMirrored ? '1. Ters "4" Şekli' : '1. "4" Şekli',
      desc: `Aktif ip sabit ipin ÖNÜNDEN geçirilerek belirgin bir ${firstDirName} halkası oluşturulur.`,
      badge: '1. Yarı',
    },
    {
      index: 2,
      startU: 0.21,
      endU: 0.31,
      title: '1. Arkadan Dolama',
      desc: 'Çapraz köprü önde kalırken ip ucu sabit ipin ARKASINDAN dolaştırılır.',
      badge: '1. Yarı',
    },
    {
      index: 3,
      startU: 0.31,
      endU: 0.43,
      title: '1. Halkadan Çıkarma',
      desc: 'İp ucu arkadan yukarı yükselip "4" penceresinden öne doğru geçirilir.',
      badge: '1. Yarı',
    },
    {
      index: 4,
      startU: 0.43,
      endU: 0.52,
      title: '1. Sıkıştırma',
      desc: 'İp ucu çekilerek ilk yarım düğüm sabit ipin üzerinde sıkıca oturtulur.',
      badge: '1. Yarı',
    },
    {
      index: 5,
      startU: 0.52,
      endU: 0.68,
      title: sameDir ? '2. "4" & Arkadan Dolama' : `2. ${oppDirName} Kurulumu`,
      desc: sameDir
        ? `Aynı yönde ikinci bir ${firstDirName} kurulup ip ucu sabit ipin arkasından dolaştırılır.`
        : `Aktif ip bu kez zıt tarafa geçerek ${oppDirName} şekli kurar ve arkadan dolaşır.`,
      badge: '2. Yarı',
    },
    {
      index: 6,
      startU: 0.68,
      endU: 0.81,
      title: '2. Halkadan Çıkarma',
      desc: 'İkinci düğümde de ip ucu arkadan yükselip açık pencereden öne çıkarılır.',
      badge: '2. Yarı',
    },
    {
      index: 7,
      startU: 0.81,
      endU: 1.0,
      title: sameDir ? 'Sıkma & Yer Değiştirme' : 'Sıkma & Geri Dönüş',
      desc: finalText,
      badge: 'Sonuç',
    },
  ];
}

export function getActiveStep(knotType, u) {
  const steps = getKnotSteps(knotType);
  const clamped = Math.max(0, Math.min(1, u));
  for (let i = steps.length - 1; i >= 0; i -= 1) {
    if (clamped >= steps[i].startU) {
      return steps[i];
    }
  }
  return steps[0];
}

export const WORK_RADIUS = 0.086;
export const CORE_RADIUS = 0.080;

const axis = 0.10;
const secondHeight = -.32;
const firstHeight = 0.78;

function smoothstep(x) {
  const t = THREE.MathUtils.clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
}

// Coordinates relative to the core and the front crossbar. Keep the same
// landmarks through tightening: entry, front, far side, back, window, exit.
const open = [
  [-1.03, .61, .09], [-1.17, .02, .14], [-.61, 0, .26],
  [0, 0, .32], [.57, 0, .24], [.74, -.12, .02],
];
const wrapped = [
  ...open, [.52, -.23, -.33], [.05, -.26, -.37], [-.39, -.18, -.34],
];
const threaded = [
  ...wrapped, [-.47, .15, -.32], [-.46, .40, -.08],
  [-.46, .41, .35], [-.47, .30, .61], [-.49, -.05, .62],
];
const seated = [
  [-.59, .54, .08], [-.66, .03, .14], [-.34, .01, .22],
  [0, 0, .20], [.17, -.05, .16], [.21, -.11, 0],
  [.16, -.15, -.17], [0, -.16, -.21], [-.23, -.10, -.21],
  [-.30, .12, -.18], [-.29, .28, .01], [-.28, .28, .30],
  [-.27, .19, .46], [-.26, -.05, .46],
];

function extend(points, count, end) {
  const result = points.slice();
  const last = points.at(-1);
  const steps = count - points.length;
  for (let i = 1; i <= steps; i++) {
    result.push(last.map((v, j) => THREE.MathUtils.lerp(v, end[j], i / steps)));
  }
  return result;
}

function position(points, height, dir) {
  return points.map(([x, y, z]) => [axis + dir * x, height + y, z]);
}

function makeFrames(sameDir) {
  const frames = [];
  const anchor = [-.58, 2.35, 0];
  const first = [anchor, [-.61, 1.78, .04]];
  const locked = [...first, ...position(seated, firstHeight, 1)];
  const add = (u, points) => frames.push({ u, points });
  let count = locked.length + 3;
  add(0, extend([anchor], count, [-.58, -2.35, 0]));
  add(.09, extend([anchor], count, [-.68, -2.35, .05]));

  function hitch(prefix, height, dir, times) {
    const [swing, front, back, rise, through, pull] = times;
    const pose = (u, local, tip) => add(u, extend(
      [...prefix, ...position(local, height, dir)], count, tip,
    ));
    pose(swing, [...open.slice(0, 3), [-.20, -.09, .42], [0, -.29, .43]],
      [axis, -2.35, .43]);
    pose(front, open, [axis + dir * .80, -2.35, 0]);
    pose(back, wrapped, [axis - dir * 1.48, height - .88, -.62]);
    // Raise the tip behind the loop before bringing it toward the viewer.
    pose(rise, [...wrapped, [-.78, .10, -.54]], [axis - dir * .94, height + .70, -.52]);
    pose((rise + through) / 2, threaded.slice(0, 10), [axis - dir * .47, height + .40, -.08]);
    pose(through, threaded.slice(0, -1), [axis - dir * .48, height + .13, .89]);
    pose(pull, threaded, [axis - dir * .52, height - 1.15, .52]);
  }

  hitch(first, firstHeight, 1, [.14, .20, .29, .34, .385, .43]);
  const bridge = [...locked, [-.17, .50, .48]];
  const restingTip = [-.56, -2.35, .33];
  const resting = extend(bridge, count, restingTip);
  add(.52, resting);

  // Subdivide the straight tail for the next hitch, keeping the first fixed.
  count = bridge.length + seated.length + 2;
  add(.52, extend(resting.slice(0, -1), count, restingTip));

  const dir = sameDir ? 1 : -1;
  hitch(bridge, secondHeight, dir, [.57, .61, .68, .725, .765, .81]);
  const finished = [...bridge, ...position(seated, -.08, dir)];
  add(.91, [...finished, [axis, -.48, .48], [axis, -2.35, .44]]);
  add(1, [...finished, [axis + dir * .38, -.58, .30], [dir * .58, -2.35, 0]]);
  return frames.map(({u, points}) => ({u, points: points.map(p => new THREE.Vector3(...p))}));
}

const forward = makeFrames(true);
const reverse = makeFrames(false);

// Round control polygons with a uniform cubic B-spline. Its convex weights
// avoid overshoot at tight bends. Sample by distance for even tube rings.
function sample(points, samples) {
  const path = [points[0]];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[Math.max(0, i - 1)];
    const b = points[i];
    const c = points[i + 1];
    const d = points[Math.min(points.length - 1, i + 2)];
    for (let j = 0; j < 12; j++) {
      const t = j / 12;
      const s = 1 - t;
      path.push(new THREE.Vector3()
        .addScaledVector(a, s ** 3 / 6)
        .addScaledVector(b, (4 - 6*t*t + 3*t**3) / 6)
        .addScaledVector(c, (4 - 6*s*s + 3*s**3) / 6)
        .addScaledVector(d, t ** 3 / 6));
    }
  }
  path.push(points.at(-1));
  const lengths = [0];
  for (let i = 1; i < path.length; i++) {
    lengths.push(lengths[i-1] + path[i].distanceTo(path[i-1]));
  }
  let j = 1;
  samples.forEach((point, i) => {
    const distance = lengths.at(-1) * (i / (samples.length - 1));
    while (lengths[j] < distance) j++;
    point.lerpVectors(path[j-1], path[j], (distance - lengths[j-1]) / (lengths[j] - lengths[j-1]));
  });
}

export class KnotChoreographer {
  constructor(tubularSegments = 180) {
    this.tubularSegments = tubularSegments;
    this.workSamples = Array.from({ length: tubularSegments + 1 }, () => new THREE.Vector3());
    this.coreSamples = Array.from({ length: tubularSegments + 1 }, () => new THREE.Vector3());
  }

  evaluate(knotType, u) {
    const meta = KNOT_META[knotType] ?? KNOT_META.FK;
    const frames = meta.swaps ? forward : reverse;
    const time = THREE.MathUtils.clamp(u, 0, 1);
    const index = frames.findIndex((frame, i) => i > 0 && frame.u >= time);
    const a = frames[index - 1];
    const b = frames[index];
    const t = smoothstep((time - a.u) / (b.u - a.u));
    const work = a.points.map((point, i) => point.clone().lerp(b.points[i], t));
    const x = THREE.MathUtils.lerp(.58, axis, smoothstep(time / .09));
    const end = THREE.MathUtils.lerp(x, meta.swaps ? -.58 : .58, smoothstep((time - .91) / .09));
    const core = [
      new THREE.Vector3(.58, 2.35, 0), new THREE.Vector3(x, 1.58, 0),
      new THREE.Vector3(x, .96, 0), new THREE.Vector3(x, -.54, 0),
      new THREE.Vector3(end, -2.35, 0),
    ];
    sample(work, this.workSamples);
    sample(core, this.coreSamples);
    if (meta.mirrorX) {
      for (const p of this.workSamples) p.x *= -1;
      for (const p of this.coreSamples) p.x *= -1;
    }
    return { workSamples: this.workSamples, coreSamples: this.coreSamples, meta };
  }

  getGuideVisuals(knotType, u) {
    const meta = KNOT_META[knotType] ?? KNOT_META.FK;
    const sameDir = knotType === 'FK' || knotType === 'BK';
    const sx = meta.mirrorX ? -1 : 1;

    let ring = null;
    if (u >= 0.14 && u <= 0.43) {
      const fade =
        u < 0.19 ? smoothstep((u - 0.14) / 0.05) : u > 0.39 ? 1 - smoothstep((u - 0.39) / 0.04) : 1;
      ring = {
        x: -0.35 * sx,
        y: 1.13,
        z: 0.06,
        radius: 0.19,
        opacity: fade,
        accent: 'amber',
      };
    } else if (u >= 0.55 && u <= 0.81) {
      const fade =
        u < 0.60 ? smoothstep((u - 0.55) / 0.05) : u > 0.77 ? 1 - smoothstep((u - 0.77) / 0.04) : 1;
      ring = {
        x: (axis - (sameDir ? .46 : -.46)) * sx,
        y: secondHeight + .40,
        z: 0.08,
        radius: 0.15,
        opacity: fade,
        accent: sameDir ? 'amber' : 'petrol',
      };
    }

    let pathPts = null;
    let arrowT = 0;
    let arrowColor = '#f2a900';

    if (u >= 0.09 && u < 0.21) {
      pathPts = [
        [-0.92 * sx, 0.88, 0.46],
        [-0.36 * sx, 0.80, 0.54],
        [0.10 * sx, 0.79, 0.58],
        [0.64 * sx, 0.76, 0.50],
      ];
      arrowT = smoothstep((u - 0.09) / 0.12);
    } else if (u >= 0.21 && u < 0.31) {
      pathPts = [
        [0.78 * sx, 0.66, 0.22],
        [0.84 * sx, 0.52, -0.28],
        [0.10 * sx, 0.46, -0.52],
        [-0.48 * sx, 0.56, -0.44],
      ];
      arrowT = smoothstep((u - 0.21) / 0.10);
    } else if (u >= 0.31 && u < 0.43) {
      pathPts = [
        [-0.42 * sx, 0.58, -0.44],
        [-0.38 * sx, 0.88, -0.38],
        [-0.37 * sx, 1.12, 0.08],
        [-0.42 * sx, 1.18, 0.60],
      ];
      arrowT = smoothstep((u - 0.31) / 0.12);
    } else if (u >= 0.43 && u < 0.52) {
      pathPts = [
        [-0.44 * sx, 1.10, 0.66],
        [-0.40 * sx, 0.76, 0.64],
        [-0.28 * sx, 0.29, 0.55],
      ];
      arrowT = smoothstep((u - 0.43) / 0.09);
    } else if (u >= 0.53 && u < 0.68) {
      arrowColor = sameDir ? '#f2a900' : '#5fa8b8';
      const s2 = sameDir ? sx : -sx;
      const cx = 0.10 * sx;
      pathPts = [
        [cx - 1.04 * s2, secondHeight + .14, .46],
        [cx, secondHeight, .58],
        [cx + .78 * s2, secondHeight - .12, .10],
        [cx, secondHeight - .26, -.52],
      ];
      arrowT = smoothstep((u - 0.53) / 0.15);
    } else if (u >= 0.68 && u < 0.81) {
      arrowColor = sameDir ? '#f2a900' : '#5fa8b8';
      const rx = sameDir ? -0.40 * sx : 0.58 * sx;
      pathPts = [
        [rx, secondHeight - .18, -.42],
        [rx, secondHeight + .15, -.36],
        [rx, secondHeight + .40, .12],
        [rx + (sameDir ? -0.08 : 0.08) * sx, secondHeight + .40, .66],
      ];
      arrowT = smoothstep((u - 0.68) / 0.13);
    } else if (u >= 0.89 && u <= 1.0) {
      const dir = sameDir ? sx : -sx;
      if (!sameDir) arrowColor = '#5fa8b8';
      pathPts = [
        [axis * sx - .26 * dir, -.12, .65],
        [axis * sx, -.42, .60],
        [.58 * dir, -.86, .48],
      ];
      arrowT = smoothstep((u - .89) / .11);
    }

    return {
      ring,
      pathPts,
      arrowT,
      arrowColor,
    };
  }
}
