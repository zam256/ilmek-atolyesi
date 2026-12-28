// Loaded only when the 3D panel is open. Shares the tutorial's offline Three.js build.
import * as T from './dugum-rehberi/vendor/three.module.js';

const tau = 2 * Math.PI;
const { sin, cos, sqrt } = Math;
const fibers = {
  Muline:  [0.89, 0, 0.218, 0.85],
  Mumlu:   [0.46, 0, 0.211, 0.43],
  Naylon:  [0.29, 0, 0.199, 0.29],
  Metalik: [0.32, 0.56, 0.206, 0.62],
};

function surface(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// A seamless, twisted ply relief. The finer ridges follow each turn of yarn.
function relief(strength) {
  const ctx = surface(512, 128).getContext('2d');
  const img = ctx.createImageData(512, 128);
  for (let i = 0; i < 512 * 128; i++) {
    const u = (i % 512) / 512, v = Math.floor(i / 512) / 128;
    const t = tau * (v * 4 - u * 6);
    const twist = tau*(v*3-u*3) + .34*sin(tau*u*2);
    const strand = 1-Math.pow(.5+.5*cos(twist),4);
    const fiber = sin(6*twist + sin(tau*u*3)) + .7*sin(11*twist + tau*u) + .45*sin(19*t);
    const value = 249 - strength*(125*(1-strand) + 25 - 22*fiber);
    img.data.set([value, value, value, 255], i*4);
  }
  ctx.putImageData(img, 0, 0);
  const map = new T.CanvasTexture(ctx.canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  return map;
}

// Two oblique turns around a narrower core. Limit the axial envelope at
// cell boundaries so adjacent turns do not cut through the next knot.
function winding(direction, radius, detail) {
  const n = [8, 16, 24][detail], sides = [5, 8, 12][detail];
  const positions = [], normals = [], uv = [], indices = [], colors = [];
  for (let i = 0; i <= n; i++) {
    const a = tau*i/n;
    for (let j = 0; j <= sides; j++) {
      const b = j*tau/sides;
      const r = .267 + radius*cos(b);
      const x = r*sin(a), z = r*cos(a);
      const y = radius*sin(b) + direction*.029*sin(a);
      positions.push(x, y, z);
      normals.push(cos(b)*sin(a), sin(b), cos(b)*cos(a));
      const shade = .36 + .64*Math.max(0,cos(b));
      colors.push(shade,shade,shade);
      uv.push(i/n, j/sides);
      const f = i*(sides+1)+j;
      if (i < n && j < sides) indices.push(f, f+sides+1, f+1, f+1, f+sides+1, f+sides+2);
    }
  }
  const geo = new T.BufferGeometry();
  for (const [key, data] of Object.entries({position:positions, normal:normals, uv, color:colors}))
    geo.setAttribute(key, new T.Float32BufferAttribute(data, key === 'uv' ? 2 : 3));
  geo.setIndex(indices);
  return geo;
}

function bracelet(model, opt) {
  const group = new T.Group();
  const { width, rows, stitches, normal } = model;
  const circular = opt.form !== 'Düz';
  // Bound the tessellation cost of long multi-repeat Alpha charts.
  const detail = Math.min(['Düşük','Orta','Yüksek'].indexOf(opt.quality),
    stitches.length > 5500 ? 0 : stitches.length > 2300 ? 1 : 2);
  const [roughness, metalness, radius, strength] = fibers[opt.fiber];
  const map = relief(strength);
  const yarn = new T.MeshStandardMaterial({ vertexColors: true, roughness, metalness,
    map, bumpMap: map, bumpScale: strength*.24 });
  const base = new T.MeshStandardMaterial({ roughness: .92 });
  const make = (geometry, material, count) => {
    const mesh = new T.InstancedMesh(geometry, material, count);
    mesh.count = 0;
    group.add(mesh);
    return mesh;
  };
  const loops = [-1,1].map(sign => make(winding(sign, radius, detail), yarn, stitches.length*2));
  const core = make(new T.CylinderGeometry(.047,.047,1,6), base, stitches.length);
  // A recessed, flattened bed of yarn joins the diagonally adjacent cells.
  const seat = new T.BoxGeometry(.998,.998,.125);
  const backing = make(seat, base, stitches.length);
  const color = new T.Color();
  const matrix = new T.Matrix4();
  const axis = new T.Vector3(1,0,0), front = new T.Vector3(0,0,1);
  const q = new T.Quaternion(), turn = new T.Quaternion();
  const scale = new T.Vector3(), center = new T.Vector3(), pos = new T.Vector3();
  const factor = normal ? Math.SQRT2 : 1;
  const R = rows/tau;
  // Resample the ellipse by arc length so row spacing follows wrist curvature.
  const oval = opt.form === 'Bilekte' ? .81 : 1;
  const ry = R * 2 / (1+oval), rz = ry*oval;
  const arc = [0];
  for (let i=1; i<=1024; i++) {
    const t = tau*(i-.5)/1024;
    arc.push(arc[i-1]+Math.hypot(ry*cos(t),rz*sin(t)));
  }
  let cursor = 0;
  const angles = Array.from({length:rows},(_,i)=>{
    const distance = arc[1024]*(i+.5)/rows;
    while (arc[cursor+1] < distance) cursor++;
    return Math.PI - tau*(cursor+(distance-arc[cursor])/(arc[cursor+1]-arc[cursor]))/1024;
  });
  function place(mesh, y, hex, shade, depth=0) {
    pos.set(0,y*factor,depth).applyQuaternion(q).add(center);
    matrix.compose(pos,q,scale);
    mesh.setMatrixAt(mesh.count,matrix);
    mesh.setColorAt(mesh.count++,color.set(hex).multiplyScalar(shade));
  }
  for (const k of stitches) {
    const t = angles[k.row];
    if (circular) center.set(k.x, ry*sin(t), rz*cos(t));
    else center.set(k.x, (rows-1)/2-k.row, 0);
    q.setFromAxisAngle(axis, circular ? -Math.atan2(rz*sin(t),ry*cos(t)) : 0);
    q.multiply(turn.setFromAxisAngle(front,k.angle));
    scale.set(factor, factor, .89*factor);
    place(loops[(1+k.first)/2], .25, k.color, 1);
    place(loops[(1+k.second)/2], -.25, k.color, 1);
    place(core, 0, k.core, .78);
    // Recessed contact shade between the two faces of the woven band.
    place(backing, 0, k.color, .33);
  }
  if (opt.form === 'Bilekte') {
    const length = Math.max(R*7, width*2.7);
    const geom = new T.CylinderGeometry(1,1,length,72,72);
    geom.rotateZ(Math.PI/2);
    const verts = geom.attributes.position;
    const tones = [];
    for (let i=0;i<verts.count;i++) {
      const x=verts.getX(i), y=verts.getY(i), z=verts.getZ(i);
      const d=Math.max(0, Math.abs(x)-width/2)/R;
      const taper = 1 + (x<0 ? .16 : .08)*d + .065*Math.exp(-((d-.33)**2)/.036)*(1+y)*.5;
      const tendon = .012*sin(10*y+.5*x/R)*Math.max(0,z);
      verts.setXYZ(i,x,(ry-.83)*y*taper,(rz-.83)*z*(taper+tendon));
      const shade=1-.42*Math.exp(-6*d);
      tones.push(shade,shade,shade);
    }
    geom.setAttribute('color',new T.Float32BufferAttribute(tones,3));
    geom.computeVertexNormals();
    // CylinderGeometry duplicates its UV seam. Share the lighting normal
    // across both sides of the seam after shaping the underlying forearm.
    const normals = geom.attributes.normal;
    const a = new T.Vector3(), b = new T.Vector3();
    for (let i=0; i<=72; i++) {
      const first=i*73, last=first+72;
      a.fromBufferAttribute(normals,first).add(b.fromBufferAttribute(normals,last)).normalize();
      normals.setXYZ(first,a.x,a.y,a.z);
      normals.setXYZ(last,a.x,a.y,a.z);
    }
    const pores = surface(512,512).getContext('2d');
    const pixels = pores.createImageData(512,512);
    for(let i=0;i<512*512;i++) {
      const n=sin(i*971.17)*671.193;
      const value=237+18*(n-Math.floor(n));
      pixels.data.set([value,value,value,255],i*4);
    }
    pores.putImageData(pixels,0,0);
    const texture=new T.CanvasTexture(pores.canvas);
    texture.wrapS=texture.wrapT=T.RepeatWrapping;
    texture.repeat.set(3,4);
    const skin = new T.MeshStandardMaterial({color: opt.skin, vertexColors:true, roughness:.88,
      map:texture,bumpMap:texture,bumpScale:.15});
    group.add(new T.Mesh(geom,skin));
  }
  if (circular) {
    // Binding turns over the join, on the underside of the wrist.
    const edge = width/2 - (normal ? .08 : 0);
    const tie = new T.MeshStandardMaterial({color:stitches[0]?.color ?? '#d1b186', roughness, metalness,
      map, bumpMap:map, bumpScale:.08});
    for (let i=-2; i<=2; i++) {
      const y=i*.265, z=-rz;
      const points=[];
      for (const side of [1,-1]) {
        for (let j=0;j<=10;j++) {
          const a=Math.PI*(j/10-.5);
          points.push(new T.Vector3(side*(edge+.35*cos(a)),y,z-.045+side*.675*sin(a)));
        }
      }
      const curve = new T.CatmullRomCurve3(points,true,'catmullrom',.035);
      group.add(new T.Mesh(new T.TubeGeometry(curve,Math.max(80,width*6),.124,8,true),tie));
    }
  }
  if (!circular) {
    // Taper the free ends into ties, preserving strand order at each edge.
    for (const sign of [-1,1]) {
      const end = stitches.filter(k=>k.row === (sign===1 ? 0 : rows-1));
      for (const k of end) {
        const path = new T.CatmullRomCurve3([[1,0],[.95,1],[.28,4],[.18,5],[.24,7]].map(([s,y])=>
          new T.Vector3(k.x*s,sign*(rows/2+y),.08*sin(k.x))));
        const cord = new T.Mesh(new T.TubeGeometry(path,16,.085*factor,6,false),
          new T.MeshStandardMaterial({color:k.color,roughness}));
        group.add(cord);
      }
    }
  }
  return {group, span:circular ? 2*ry+2 : rows+15, width};
}

function background(w,h,style) {
  const ctx=surface(w,h).getContext('2d');
  if (style==='Şeffaf') return ctx.canvas;
  if (style==='Beyaz') {
    ctx.fillStyle='#fff';
    ctx.fillRect(0,0,w,h);
    return ctx.canvas;
  }
  const gradient=ctx.createRadialGradient(w*.37,h*.24,0,w*.45,h*.43,Math.hypot(w,h)*.63);
  const [a,b] = style==='Ahşap' ? ['#cf9963','#5b3525'] :
    style==='Kumaş' ? ['#e4d5bf','#938676'] : ['#48484b','#16171c'];
  gradient.addColorStop(0,a);
  gradient.addColorStop(1,b);
  ctx.fillStyle=gradient;
  ctx.fillRect(0,0,w,h);
  if (style==='Kumaş') {
    for(let i=0;i<Math.max(w,h);i+=3) {
      ctx.fillStyle='#4d381726';
      ctx.fillRect(i,0,1,h);
      ctx.fillStyle='#ffffff42';
      ctx.fillRect(0,i,w,1);
    }
  }
  if (style==='Ahşap') {
    for(let y=-60;y<h+60;y+=1.6){
      ctx.beginPath();
      ctx.strokeStyle=sin(14*y)>.1 ? '#46200926':'#ffdfad26';
      for(let x=0;x<=w+6;x+=6)
        ctx.lineTo(x,y+10*sin(.008*x+.017*y)+4*sin(.019*x+.024*y)+1.5*sin(y*15+x*.02));
      ctx.stroke();
    }
  }
  return ctx.canvas;
}

function release(group) {
  const resources = new Set();
  group.traverse(node=>{
    if(!node.isMesh) return;
    if (node.isInstancedMesh) node.dispose();
    resources.add(node.geometry);
    resources.add(node.material);
    if(node.material.bumpMap) resources.add(node.material.bumpMap);
  });
  resources.forEach(r=>r.dispose());
}

export function createViewer(canvas) {
  const renderer = new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1,1,1,-1,.1,8000);
  camera.position.z=4000;
  const light=(hex,intensity,x,y,z)=>{
    const l=new T.DirectionalLight(hex,intensity);
    l.position.set(x,y,z);
    scene.add(l);
  };
  scene.add(new T.HemisphereLight(0xfffaff,0xded1bf,1.14));
  light(0xfff4df,2.1,-4,6,6);
  light(0xd7eaff,1.12,5,2,3);
  light(0xffecd7,2,-3,1,-4);
  const ctx=canvas.getContext('2d');
  let object, currentModel, options, bg, frame=0, auto=false, start=0, drag, recording, dead=false;
  let zoom=1, dx=0, dy=0, yaw=0, pitch=0, roll=0;
  function draw() {
    if(!object || dead) return;
    const {group,span,width}=object;
    const w=canvas.width,h=canvas.height;
    const flat=options.form==='Düz', arm=options.form==='Bilekte';
    const horizontal=flat && w>h;
    const fit=flat ? Math.max(span/(horizontal?w:h),width/(horizontal?h:w))
      : Math.max((arm?Math.max(width*1.55,span*.95):span+width*.58)/w,Math.max(span,width*.58)/h);
    const unit=fit*(arm?1.15:1.21)/zoom;
    const x=w*unit, y=h*unit;
    camera.left=-x/2-dx*x;
    camera.right=x/2-dx*x;
    camera.top=y/2+dy*y;
    camera.bottom=-y/2+dy*y;
    camera.updateProjectionMatrix();
    group.rotation.set(pitch,yaw,roll+(horizontal?Math.PI/2:0),'YXZ');
    renderer.render(scene,camera);
    bg ??= background(w,h,options.backdrop);
    ctx.clearRect(0,0,w,h);
    ctx.drawImage(bg,0,0);
    if (options.backdrop!=='Şeffaf' && options.quality!=='Düşük') {
      ctx.shadowColor='rgba(15,7,2,.45)';
      ctx.shadowBlur=Math.min(w,h)*.038;
      ctx.shadowOffsetY=Math.min(w,h)*.027;
    }
    ctx.drawImage(renderer.domElement,0,0);
    ctx.shadowColor='transparent';
  }
  function resize(w,h) {
    if(!options || dead) return;
    const ratio={'Düşük':.8,'Orta':1.35,'Yüksek':2}[options.quality];
    canvas.width=w||Math.max(2,Math.round(canvas.clientWidth*ratio));
    canvas.height=h||Math.max(2,Math.round(canvas.clientHeight*ratio));
    renderer.setSize(canvas.width,canvas.height,false);
    bg=null;
    draw();
  }
  const observer=new ResizeObserver(()=>{if(!recording) resize()});
  observer.observe(canvas);
  function reset(redraw=true) {
    const flat=options.form==='Düz', arm=options.form==='Bilekte';
    zoom=1; dx=dy=0;
    pitch=flat?.06:-.16;
    yaw=flat?-.09:arm?-.18:-.72;
    roll=flat?0:arm?-.28:.44;
    if(redraw) draw();
  }
  function tick(now) {
    if(dead || !auto) return;
    if(start) yaw+=Math.min(80,now-start)*.00048;
    start=now;
    draw();
    frame=requestAnimationFrame(tick);
  }
  function spin(on) {
    cancelAnimationFrame(frame);
    auto=on;
    start=0;
    if(on) frame=requestAnimationFrame(tick);
  }
  function magnify(factor) {
    if(recording) return;
    zoom=Math.min(48,Math.max(.42,zoom*factor));
    draw();
  }
  canvas.onwheel=e=>{e.preventDefault(); magnify(Math.exp(-e.deltaY*.0013))};
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onpointerdown=e=>{
    if(recording) return;
    canvas.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,pan:e.shiftKey||e.button===2};
  };
  canvas.onlostpointercapture=()=>{drag=null};
  canvas.onpointermove=e=>{
    if(!drag || recording) return;
    const x=e.clientX-drag.x,y=e.clientY-drag.y;
    drag.x=e.clientX; drag.y=e.clientY;
    if(drag.pan){dx+=x/canvas.clientWidth;dy+=y/canvas.clientHeight}
    else { yaw+=x*.011; pitch+=y*.011 }
    draw();
  };
  function dimensions(size) {
    const w=canvas.clientWidth, h=canvas.clientHeight;
    return [w,h].map(n=>Math.max(2,2*Math.round(n*size/Math.max(w,h)/2)));
  }
  async function video() {
    const initial=yaw, wasAuto=auto;
    spin(false);
    let stream;
    try {
      resize(...dimensions(1080));
      stream=canvas.captureStream(24);
      const chunks=[];
      const recorder=new MediaRecorder(stream,{mimeType:'video/webm',videoBitsPerSecond:6000000});
      return await new Promise((resolve,reject)=>{
        recording={recorder,reject};
        recorder.ondataavailable=e=>{if(e.data.size) chunks.push(e.data)};
        recorder.onstop=()=>resolve(new Blob(chunks,{type:'video/webm'}));
        recorder.onerror=()=>reject(new Error('Video oluşturulamadı.'));
        recorder.start();
        const from=performance.now();
        function rotate(now) {
          if(dead || recorder.state!=='recording') return;
          const t=Math.min(1,(now-from)/8000);
          yaw=initial+tau*t;
          draw();
          if(t<1) frame=requestAnimationFrame(rotate);
          else recorder.stop();
        }
        frame=requestAnimationFrame(rotate);
      });
    } finally {
      stream?.getTracks().forEach(track=>track.stop());
      recording=null;
      yaw=initial;
      if(!dead){resize();spin(wasAuto)}
    }
  }
  return {
    update(model,opt) {
      if(dead || recording) return;
      if(currentModel===model && options===opt) return;
      const changed=opt.form!==options?.form;
      currentModel=model;
      if(object) {scene.remove(object.group);release(object.group)}
      options=opt;
      object=bracelet(model,opt);
      scene.add(object.group);
      if(changed) reset(false);
      resize();
    },
    reset, spin, zoom:magnify, video,
    async photo(){
      try {
        resize(...dimensions(2560));
        return await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('PNG oluşturulamadı.'))));
      } finally {resize()}
    },
    dispose(){
      dead=true;
      observer.disconnect();
      cancelAnimationFrame(frame);
      if(recording){
        recording.reject(new Error('Kayıt durduruldu.'));
        if(recording.recorder.state==='recording') recording.recorder.stop();
      }
      canvas.onwheel=canvas.onpointerdown=canvas.onpointermove=canvas.onlostpointercapture=canvas.oncontextmenu=null;
      if(object) release(object.group);
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
