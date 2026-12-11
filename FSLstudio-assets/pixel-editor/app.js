"use strict";
(() => {
  // src/core/document.ts
  function uid(prefix = "id") {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }
  function createLayer(width, height, name = "\u0421\u043B\u043E\u0439 1") {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.imageSmoothingEnabled = false;
    return { id: uid("layer"), name, canvas, ctx, visible: true, locked: false, opacity: 1, blend: "source-over" };
  }
  function activeLayer(state2) {
    return state2.layers.find((l) => l.id === state2.activeLayerId) ?? state2.layers.at(-1);
  }
  function createState(w = 16, h = 16) {
    const l = createLayer(w, h);
    return { projectId: uid("project"), projectName: "\u041D\u043E\u0432\u0430\u044F \u0442\u0435\u043A\u0441\u0442\u0443\u0440\u0430", width: w, height: h, createdAt: (/* @__PURE__ */ new Date()).toISOString(), layers: [l], activeLayerId: l.id, tool: "pencil", primary: "#72F06A", secondary: "#17211B", brushSize: 1, brushShape: "square", toneStrength: 20, toneSoftness: 0, toneAccumulate: false, noiseStrength:5,noiseDensity:100,noiseSoftness:0,noiseColor:false,noiseAccumulate:false,smoothStrength:35,smoothRadius:1,smoothSoftness:0,smoothMode:"blur",smoothAccumulate:false, symmetry: "none", wrapX: false, wrapY: false, grid: true, majorGrid: 8, zoom: 16, panX: 0, panY: 0, selection: null, dirty: false, lastAutosave: null, lastProjectSave: null, lastExport: null, recentColors:[], palette: ["#0B0F14", "#17211B", "#344C3D", "#72F06A", "#B6FF9B", "#FFFFFF", "#7A4D32", "#C28B52", "#5A7EA8", "#9FC7E8"] };
  }
  function composite(state2) {
    const c = document.createElement("canvas");
    c.width = state2.width;
    c.height = state2.height;
    const x = c.getContext("2d");
    x.imageSmoothingEnabled = false;
    for (const l of state2.layers) {
      if (!l.visible) continue;
      x.save();
      x.globalAlpha = l.opacity;
      x.globalCompositeOperation = l.blend;
      x.drawImage(l.canvas, 0, 0);
      x.restore();
    }
    return c;
  }
  async function serialize(state2) {
    const layers = state2.layers.map((l) => ({ id: l.id, name: l.name, visible: l.visible, locked: l.locked, opacity: l.opacity, blend: l.blend, dataUrl: l.canvas.toDataURL("image/png") }));
    return { schemaVersion: 4, id: state2.projectId, name: state2.projectName, width: state2.width, height: state2.height, createdAt: state2.createdAt, updatedAt: (/* @__PURE__ */ new Date()).toISOString(), layers, activeLayerId: state2.activeLayerId, palette: [...state2.palette], recentColors:[...state2.recentColors], settings: { grid: state2.grid, majorGrid: state2.majorGrid, symmetry: state2.symmetry, wrapX: state2.wrapX, wrapY: state2.wrapY, primary:state2.primary, secondary:state2.secondary, brushSize:state2.brushSize,brushShape:state2.brushShape,toneStrength:state2.toneStrength,toneSoftness:state2.toneSoftness,toneAccumulate:state2.toneAccumulate,noiseStrength:state2.noiseStrength,noiseDensity:state2.noiseDensity,noiseSoftness:state2.noiseSoftness,smoothSoftness:state2.smoothSoftness,noiseColor:state2.noiseColor,noiseAccumulate:state2.noiseAccumulate,smoothStrength:state2.smoothStrength,smoothRadius:state2.smoothRadius,smoothMode:state2.smoothMode,smoothAccumulate:state2.smoothAccumulate } };
  }
  async function deserialize(file) {
    const validId=x=>typeof x==="string"&&/^[a-zA-Z0-9_-]{1,120}$/.test(x);
    if(!file||!validId(file.id)||typeof file.name!=="string"||!Number.isInteger(file.width)||!Number.isInteger(file.height)||file.width<1||file.height<1||file.width>512||file.height>512||!Array.isArray(file.layers)||file.layers.length>128||file.width*file.height*file.layers.length>33554432)throw Error("Некорректный проект");
    if(new Set(file.layers.map(l=>l?.id)).size!==file.layers.length||file.layers.some(l=>!l||!validId(l.id)||typeof l.name!=="string"||typeof l.dataUrl!=="string"||!/^data:image\/png;base64,/.test(l.dataUrl)))throw Error("Некорректный слой");
    if (file.schemaVersion !== 4) throw new Error("\u041D\u0435\u043F\u043E\u0434\u0434\u0435\u0440\u0436\u0438\u0432\u0430\u0435\u043C\u0430\u044F \u0432\u0435\u0440\u0441\u0438\u044F \u043F\u0440\u043E\u0435\u043A\u0442\u0430");
    const state2 = createState(file.width, file.height);
    state2.projectId = file.id;
    state2.projectName = file.name;
    state2.createdAt = file.createdAt;
    state2.layers = [];
    for (const sl of file.layers) {
      const l = createLayer(file.width, file.height, sl.name);
      l.id = sl.id;
      l.visible = sl.visible!==false;
      l.locked = sl.locked===true;
      l.opacity = Math.max(0,Math.min(1,Number.isFinite(sl.opacity)?sl.opacity:1));
      l.blend = ["source-over","multiply","screen","overlay","lighter"].includes(sl.blend)?sl.blend:"source-over";
      const img = await loadImage(sl.dataUrl);
      if(img.width!==file.width||img.height!==file.height)throw Error("Размер слоя не соответствует холсту");
      l.ctx.drawImage(img, 0, 0);
      state2.layers.push(l);
    }
    if (!state2.layers.length) state2.layers = [createLayer(file.width, file.height)];
    state2.activeLayerId = state2.layers.some((l) => l.id === file.activeLayerId) ? file.activeLayerId : state2.layers.at(-1).id;
    const color=x=>typeof x==="string"&&/^#[0-9a-f]{6}$/i.test(x);
    if(Array.isArray(file.palette)){const p=file.palette.filter(color).slice(0,256);if(p.length)state2.palette=p;}
    if(Array.isArray(file.recentColors))state2.recentColors=[...new Set(file.recentColors.filter(color).map(x=>x.toUpperCase()))].slice(0,50);
    const v=file.settings||{};for(const k of ["grid","wrapX","wrapY"])if(typeof v[k]==="boolean")state2[k]=v[k];
    if([2,4,8,16].includes(v.majorGrid))state2.majorGrid=v.majorGrid;
    if(["none","x","y","xy"].includes(v.symmetry))state2.symmetry=v.symmetry;
    for(const k of ["primary","secondary"])if(color(v[k]))state2[k]=v[k];
    if(Number.isInteger(v.brushSize)&&v.brushSize>=1&&v.brushSize<=16)state2.brushSize=v.brushSize;
    if(["square","circle"].includes(v.brushShape))state2.brushShape=v.brushShape;
    if(Number.isFinite(v.toneStrength))state2.toneStrength=clamp(Math.round(v.toneStrength),1,100);
    if(Number.isFinite(v.toneSoftness))state2.toneSoftness=clamp(Math.round(v.toneSoftness),0,100);
    if(typeof v.toneAccumulate==="boolean")state2.toneAccumulate=v.toneAccumulate;
    for(const k of ['noiseStrength','noiseDensity','smoothStrength','noiseSoftness','smoothSoftness'])if(Number.isFinite(v[k]))state2[k]=clamp(Math.round(v[k]),0,100);
    if(Number.isFinite(v.smoothRadius))state2.smoothRadius=clamp(Math.round(v.smoothRadius),1,4);
    for(const k of ['noiseColor','noiseAccumulate','smoothAccumulate'])if(typeof v[k]==='boolean')state2[k]=v[k];
    if(['blur','smudge'].includes(v.smoothMode))state2.smoothMode=v.smoothMode;
    state2.dirty = false;
    return state2;
  }
  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0437\u0430\u0433\u0440\u0443\u0437\u0438\u0442\u044C \u0438\u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u0438\u0435"));
      img.src = src;
    });
  }

  // src/core/history.ts
  var PatchHistory = class {
    constructor(maxBytes = 128 * 1024 * 1024) {
      this.maxBytes = maxBytes;
    }
    maxBytes;
    entries = [];
    index = -1;
    bytes = 0;
    get canUndo() {
      return this.index >= 0;
    }
    get canRedo() {
      return this.index < this.entries.length - 1;
    }
    get usedBytes() {
      return this.bytes;
    }
    clear() {
      this.entries = [];
      this.index = -1;
      this.bytes = 0;
    }
    push(label, patches, uiBefore=null, uiAfter=null) {
      const useful = patches.filter((p) => !samePixels(p.before, p.after));
      if (!useful.length&&!uiBefore) return false;
      if (this.index < this.entries.length - 1) {
        const removed = this.entries.splice(this.index + 1);
        this.bytes -= removed.reduce((n, e) => n + e.bytes, 0);
      }
      const bytes = useful.reduce((n, p) => n + p.before.data.byteLength + p.after.data.byteLength, 0)+uiBytes21487(uiBefore)+uiBytes21487(uiAfter);
      this.entries.push({ label, patches: useful, uiBefore,uiAfter,bytes, time: Date.now() });
      this.index = this.entries.length - 1;
      this.bytes += bytes;
      while (this.bytes > this.maxBytes && this.entries.length > 1) {
        const first = this.entries.shift();
        this.bytes -= first.bytes;
        this.index--;
      }
      return true;
    }
    pushStructure(label,before,after) {
      const both=new Set([...before.layers,...after.layers]);
      const retained=[...both].filter(l=>!before.layers.includes(l)||!after.layers.includes(l));
      const bytes=retained.reduce((n,l)=>n+l.canvas.width*l.canvas.height*4,0)+256*(before.layers.length+after.layers.length);
      if(this.index<this.entries.length-1){const removed=this.entries.splice(this.index+1);this.bytes-=removed.reduce((n,e)=>n+e.bytes,0);}
      this.entries.push({label,before,after,bytes,time:Date.now()});this.index=this.entries.length-1;this.bytes+=bytes;
      while(this.bytes>this.maxBytes&&this.entries.length>1){this.bytes-=this.entries.shift().bytes;this.index--;}
    }
    undo(layers) {
      if (!this.canUndo) return null;
      const e = this.entries[this.index--];
      if(e.before)restoreStructure(e.before);else apply(e.patches, layers, false);if(e.uiBefore)restoreSelection21487(e.uiBefore);
      return e.label;
    }
    redo(layers) {
      if (!this.canRedo) return null;
      const e = this.entries[++this.index];
      if(e.after)restoreStructure(e.after);else apply(e.patches, layers, true);if(e.uiAfter)restoreSelection21487(e.uiAfter);
      return e.label;
    }
  };
  function samePixels(a, b) {
    if (a.width !== b.width || a.height !== b.height) return false;
    const x = a.data, y = b.data;
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
    return true;
  }
  function apply(patches, layers, after) {
    for (const p of patches) {
      const l = layers.find((x) => x.id === p.layerId);
      if (l) l.ctx.putImageData(after ? p.after : p.before, p.rect.x, p.rect.y);
    }
  }
  function normalizeRect(rect, w, h) {
    const x = Math.max(0, Math.floor(rect.x)), y = Math.max(0, Math.floor(rect.y));
    const x2 = Math.min(w, Math.ceil(rect.x + rect.w)), y2 = Math.min(h, Math.ceil(rect.y + rect.h));
    return { x, y, w: Math.max(0, x2 - x), h: Math.max(0, y2 - y) };
  }

  // src/core/color.ts
  function clamp(n, min = 0, max = 255) {
    return Math.max(min, Math.min(max, n));
  }
  function hexToRgba(hex) {
    const raw = hex.replace("#", "").trim();
    const full = raw.length === 3 ? raw.split("").map((c) => c + c).join("") : raw.padEnd(6, "0").slice(0, 6);
    return { r: parseInt(full.slice(0, 2), 16) || 0, g: parseInt(full.slice(2, 4), 16) || 0, b: parseInt(full.slice(4, 6), 16) || 0, a: 255 };
  }
  function rgbaToHex(r, g, b) {
    return "#" + [r, g, b].map((v) => clamp(Math.round(v)).toString(16).padStart(2, "0")).join("").toUpperCase();
  }
  function seeded(seed) {
    let s = seed >>> 0 || 1;
    return () => {
      s = s * 1664525 + 1013904223 >>> 0;
      return s / 4294967296;
    };
  }

  // src/core/tools.ts
  function symmetryPoints(state2, p) {
    const out = [p], add = (x, y) => {
      if (!out.some((q) => q.x === x && q.y === y)) out.push({ x, y });
    };
    if (state2.symmetry === "x" || state2.symmetry === "xy") add(state2.width - 1 - p.x, p.y);
    if (state2.symmetry === "y" || state2.symmetry === "xy") add(p.x, state2.height - 1 - p.y);
    if (state2.symmetry === "xy") add(state2.width - 1 - p.x, state2.height - 1 - p.y);
    return out;
  }
  function wrap(n, size) {
    return (n % size + size) % size;
  }
  function brushContains(state2, ox, oy) {
    if (state2.brushShape !== "circle") return true;
    const centerShift = state2.brushSize % 2 === 0 ? 0.5 : 0;
    return Math.hypot(ox + centerShift, oy + centerShift) <= Math.max(.75,(state2.brushSize-1)/2+.25)+1e-6;
  }
  function toneFalloff(state2, ox, oy) {
    const softness = clamp(Number(state2.toneSoftness) || 0, 0, 100) / 100;
    if (!softness || state2.brushSize <= 2) return 1;
    const centerShift = state2.brushSize % 2 === 0 ? 0.5 : 0;
    const cx = ox + centerShift, cy = oy + centerShift;
    const radius = Math.max(0.5, (state2.brushSize - 1) / 2);
    const edge = state2.brushShape === "circle"
      ? Math.hypot(cx, cy) / radius
      : Math.max(Math.abs(cx), Math.abs(cy)) / radius;
    const t = clamp((edge - 0.15) / 0.85, 0, 1);
    const smooth = t * t * (3 - 2 * t);
    return clamp(1 - softness * smooth, 0, 1);
  }
  function toneDelta(state2, mode, ox, oy) {
    const strength = clamp(Number(state2.toneStrength) || 100, 1, 100) / 100;
    const raw = 255 * strength * toneFalloff(state2, ox, oy);
    return raw <= 0.01 ? 0 : Math.max(1, Math.round(raw));
  }
  function toneRgb(r, g, b, mode, delta) {
    const target = mode === "lighten" ? 255 : 0, amount = clamp(delta,0,255)/255;
    return [r,g,b].map(v=>Math.round(v+(target-v)*amount));
  }
  function brushPoints(state2,p){
    const r=Math.floor(state2.brushSize/2),points=new Map();
    for(let oy=-r;oy<state2.brushSize-r;oy++)for(let ox=-r;ox<state2.brushSize-r;ox++){
      if(!brushContains(state2,ox,oy))continue;
      for(const sp of symmetryPoints(state2,{x:p.x+ox,y:p.y+oy})){
        const x=state2.wrapX?wrap(sp.x,state2.width):sp.x,y=state2.wrapY?wrap(sp.y,state2.height):sp.y;
        if(x<0||y<0||x>=state2.width||y>=state2.height||!selectionMask21486(state2.selection,x,y))continue;
        const key=x+":"+y,previous=points.get(key);
        if(!previous||Math.hypot(ox+(state2.brushSize%2?0:.5),oy+(state2.brushSize%2?0:.5))<Math.hypot(previous.ox+(state2.brushSize%2?0:.5),previous.oy+(state2.brushSize%2?0:.5)))points.set(key,{x,y,ox,oy,key});
      }
    }
    return points;
  }
  function effectFalloff21486(s,ox,oy,softness){if(!softness||s.brushSize<=2)return 1;const shift=s.brushSize%2?0:.5,r=(s.brushSize-1)/2,edge=s.brushShape==='circle'?Math.hypot(ox+shift,oy+shift)/r:Math.max(Math.abs(ox+shift),Math.abs(oy+shift))/r,t=clamp((edge-.15)/.85,0,1);return 1-softness/100*t*t*(3-2*t);}
  function drawBrush(state2, layer, p, color, erase=false, mode="normal"){
    const footprint=brushPoints(state2,p);
    if(mode==='noise'||mode==='smooth'){
      const acc=mode==='noise'?state2.noiseAccumulate:state2.smoothAccumulate,pts=[...footprint.values()].filter(q=>acc||!toneTouched?.has(q.key));if(!pts.length)return;
      const radius=mode==='smooth'?state2.smoothRadius:0,dx=mode==='smooth'&&state2.smoothMode==='smudge'?Math.sign(p.x-(lastPoint?.x??p.x)):0,dy=mode==='smooth'&&state2.smoothMode==='smudge'?Math.sign(p.y-(lastPoint?.y??p.y)):0;
      const minX=Math.max(0,Math.min(...pts.map(q=>q.x))-radius-1),minY=Math.max(0,Math.min(...pts.map(q=>q.y))-radius-1),maxX=Math.min(state2.width-1,Math.max(...pts.map(q=>q.x))+radius+1),maxY=Math.min(state2.height-1,Math.max(...pts.map(q=>q.y))+radius+1),w=maxX-minX+1,h=maxY-minY+1;
      const img=layer.ctx.getImageData(minX,minY,w,h),src=new Uint8ClampedArray(img.data),d=img.data;
      for(const q of pts){const x=q.x-minX,y=q.y-minY,i=(y*w+x)*4;if(!d[i+3]||(mode==='smooth'&&state2.smoothMode==='smudge'&&!dx&&!dy))continue;if(!acc)toneTouched?.add(q.key);
        if(mode==='noise'){if(Math.random()*100>=state2.noiseDensity)continue;const weight=effectFalloff21486(state2,q.ox,q.oy,state2.noiseSoftness),delta=()=>Math.round((Math.random()*2-1)*255*state2.noiseStrength/100*weight);const gray=delta();for(let c=0;c<3;c++)d[i+c]=clamp(src[i+c]+(state2.noiseColor?delta():gray));}
        else {let r=0,g=0,b=0,a=0;for(let yy=Math.max(0,y-dy-radius);yy<=Math.min(h-1,y-dy+radius);yy++)for(let xx=Math.max(0,x-dx-radius);xx<=Math.min(w-1,x-dx+radius);xx++){if(state2.smoothMode==='smudge'&&dx===0&&dy===0)continue;const k=(yy*w+xx)*4,weight=src[k+3]/255;r+=src[k]*weight;g+=src[k+1]*weight;b+=src[k+2]*weight;a+=weight;}if(a){const t=state2.smoothStrength/100*effectFalloff21486(state2,q.ox,q.oy,state2.smoothSoftness);d[i]=Math.round(src[i]+(r/a-src[i])*t);d[i+1]=Math.round(src[i+1]+(g/a-src[i+1])*t);d[i+2]=Math.round(src[i+2]+(b/a-src[i+2])*t);}}
      }layer.ctx.putImageData(img,minX,minY);return;
    }
    if(mode==="lighten"||mode==="darken"){
      const buckets=new Map();
      for(const q of footprint.values()){
        if(!state2.toneAccumulate&&toneTouched?.has(q.key))continue;
        const k=Math.floor(q.x/16)+":"+Math.floor(q.y/16);if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(q);
      }
      for(const points of buckets.values()){
        let minX=state2.width,minY=state2.height,maxX=-1,maxY=-1;
        for(const q of points){minX=Math.min(minX,q.x);minY=Math.min(minY,q.y);maxX=Math.max(maxX,q.x);maxY=Math.max(maxY,q.y);}
        const w=maxX-minX+1,h=maxY-minY+1,image=layer.ctx.getImageData(minX,minY,w,h),d=image.data;
        for(const q of points){const i=((q.y-minY)*w+q.x-minX)*4;if(!d[i+3])continue;const delta=toneDelta(state2,mode,q.ox,q.oy);if(!delta)continue;const rgb=toneRgb(d[i],d[i+1],d[i+2],mode,delta);d[i]=rgb[0];d[i+1]=rgb[1];d[i+2]=rgb[2];if(!state2.toneAccumulate)toneTouched?.add(q.key);}
        layer.ctx.putImageData(image,minX,minY);
      }
      return;
    }
    layer.ctx.fillStyle=color;
    for(const {x,y} of footprint.values()){
      if(erase){layer.ctx.clearRect(x,y,1,1);continue;}
      if(mode==="normal"){layer.ctx.fillRect(x,y,1,1);continue;}
      const d=layer.ctx.getImageData(x,y,1,1),a=d.data;if(!a[3])continue;
      const delta=Math.round((Math.random()-.5)*28);
      for(let j=0;j<3;j++)a[j]=clamp(a[j]+delta);
      layer.ctx.putImageData(d,x,y);
    }
  }
  function drawTonePreview(p){
    const layer=activeLayer(state);if(!layer||layer.locked||!layer.visible)return;
    const points=brushPoints(state,p);
    octx.save();octx.beginPath();
    for(const {x,y} of points.values())for(const [dx,dy,a,b,c,d] of [[-1,0,0,0,0,1],[1,0,1,0,1,1],[0,-1,0,0,1,0],[0,1,0,1,1,1]]){
      if(!points.has((x+dx)+":"+(y+dy))){octx.moveTo(x+a,y+b);octx.lineTo(x+c,y+d);}
    }
    octx.strokeStyle="rgba(0,0,0,.8)";octx.lineWidth=2/Math.max(1,state.zoom);octx.stroke();
    octx.strokeStyle="rgba(138,208,255,.9)";octx.lineWidth=1/Math.max(1,state.zoom);octx.stroke();octx.restore();
  }
  function bresenham(a, b, fn) {
    let x = a.x, y = a.y, dx = Math.abs(b.x - a.x), sx = a.x < b.x ? 1 : -1, dy = -Math.abs(b.y - a.y), sy = a.y < b.y ? 1 : -1, err = dx + dy;
    for (; ; ) {
      fn({ x, y });
      if (x === b.x && y === b.y) break;
      const e = 2 * err;
      if (e >= dy) {
        err += dy;
        x += sx;
      }
      if (e <= dx) {
        err += dx;
        y += sy;
      }
    }
  }
  let fillReference21491=false;
  function floodFill(state2,p,color){
    const l=activeLayer(state2);if(!l.visible||l.locked)return null;
    const w=state2.width,h=state2.height,img=l.ctx.getImageData(0,0,w,h),d=img.data,src=fillReference21491?composite(state2).getContext('2d').getImageData(0,0,w,h).data:new Uint8ClampedArray(d),c=hexToRgba(color);
    for(const seed of symmetryPoints(state2,p)){
      const start=seed.y*w+seed.x,j=start*4,target=src.slice(j,j+4);
      if(!fillReference21491&&target[0]===c.r&&target[1]===c.g&&target[2]===c.b&&target[3]===255)continue;
      const seen=new Uint8Array(w*h),queue=new Int32Array(w*h);let head=0,tail=0;
      const add=i=>{if(!seen[i]){seen[i]=1;queue[tail++]=i;}};add(start);
      while(head<tail){
        const i=queue[head++],k=i*4;
        if(!selectionMask21486(state2.selection,i%w,Math.floor(i/w))||src[k]!==target[0]||src[k+1]!==target[1]||src[k+2]!==target[2]||src[k+3]!==target[3])continue;
        d[k]=c.r;d[k+1]=c.g;d[k+2]=c.b;d[k+3]=255;
        const x=i%w,y=Math.floor(i/w);
        if(x>0)add(i-1);else if(state2.wrapX)add(i+w-1);
        if(x<w-1)add(i+1);else if(state2.wrapX)add(i-w+1);
        if(y>0)add(i-w);else if(state2.wrapY)add(i+(h-1)*w);
        if(y<h-1)add(i+w);else if(state2.wrapY)add(i-(h-1)*w);
      }
    }
    l.ctx.putImageData(img,0,0);return img;
  }
  function drawShape(state2, layer, tool, a, b, color) {
    layer.ctx.fillStyle = color;
    if (tool === "line") {
      bresenham(a, b, (p) => drawBrush(state2, layer, p, color));
      return;
    }
    const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y), w = Math.abs(b.x - a.x) + 1, h = Math.abs(b.y - a.y) + 1;
    if (tool === "rect") {
      for (let xx = x; xx < x + w; xx++) {
        drawBrush(state2, layer, { x: xx, y }, color);
        drawBrush(state2, layer, { x: xx, y: y + h - 1 }, color);
      }
      for (let yy = y; yy < y + h; yy++) {
        drawBrush(state2, layer, { x, y: yy }, color);
        drawBrush(state2, layer, { x: x + w - 1, y: yy }, color);
      }
      return;
    }
    const rx = (w - 1) / 2, ry = (h - 1) / 2, cx = x + rx, cy = y + ry, steps = Math.max(16, Math.ceil(Math.PI * (rx + ry) * 2));
    for (let i = 0; i < steps; i++) {
      const t = i / steps * Math.PI * 2;
      drawBrush(state2, layer, { x: Math.round(cx + Math.cos(t) * rx), y: Math.round(cy + Math.sin(t) * ry) }, color);
    }
  }
  function sample(layer, p) {
    const d = layer.ctx.getImageData(p.x, p.y, 1, 1).data;
    return d[3] ? rgbaToHex(d[0], d[1], d[2]) : null;
  }
  function smartRandomPaint(state2, seedValue, strength, density, colors) {
    const l = activeLayer(state2);
    if (l.locked) throw new Error("\u0410\u043A\u0442\u0438\u0432\u043D\u044B\u0439 \u0441\u043B\u043E\u0439 \u0437\u0430\u0431\u043B\u043E\u043A\u0438\u0440\u043E\u0432\u0430\u043D");
    const img = l.ctx.getImageData(0, 0, state2.width, state2.height), d = img.data, rnd = seeded(seedValue);
    const palette = colors.length ? colors : state2.palette;
    for (let y = 0; y < state2.height; y++) for (let x = 0; x < state2.width; x++) {
      const i = (y * state2.width + x) * 4;
      if (!d[i + 3] || rnd() > density) continue;
      let edge = false;
      for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const xx = x + ox, yy = y + oy;
        if (xx < 0 || yy < 0 || xx >= state2.width || yy >= state2.height || !d[(yy * state2.width + xx) * 4 + 3]) edge = true;
      }
      const baseLum = (d[i] + d[i + 1] + d[i + 2]) / 765;
      let index = Math.floor(baseLum * (palette.length - 1));
      index += Math.round((rnd() - 0.5) * strength * palette.length);
      if (edge) index = Math.min(index, Math.floor((palette.length - 1) * 0.25));
      index = Math.max(0, Math.min(palette.length - 1, index));
      const c = hexToRgba(palette[index]);
      d[i] = c.r;
      d[i + 1] = c.g;
      d[i + 2] = c.b;
    }
    l.ctx.putImageData(img, 0, 0);
    return img;
  }
  function rectFromPoints(a, b) {
    return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x) + 1, h: Math.abs(a.y - b.y) + 1 };
  }

  // src/core/storage.ts
  var DB = "pixelforge-v4";
  var STORE = "projects";
  function openDb() {
    return new Promise((resolve, reject) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
      };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  }
  async function saveProject(file) {
    if (embedded) return rpc("save", file);
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(file);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }
  async function listProjects() {
    if (embedded) return rpc("list", undefined);
    const db = await openDb();
    const out = await new Promise((resolve, reject) => {
      const r = db.transaction(STORE).objectStore(STORE).getAll();
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    db.close();
    return out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
  async function getProject(id) {
    if (embedded) return rpc("get", id);
    const db = await openDb();
    const out = await new Promise((resolve, reject) => {
      const r = db.transaction(STORE).objectStore(STORE).get(id);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    db.close();
    return out;
  }
  async function deleteProject(id) {
    if (embedded) return rpc("delete", id);
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }
  async function writeRecovery(file) {
    if (embedded) return rpc("draft", file);
    const next = JSON.stringify(file);
    try { localStorage.setItem("pixelforge-v4-recovery", next); }
    catch (e) { await saveProject(file); throw Error("Черновик сохранён как проект; локальная память заполнена"); }
  }
  async function readRecovery() {
    if (embedded) return rpc("recover");
    try { const raw=localStorage.getItem("pixelforge-v4-recovery"); return raw?JSON.parse(raw):null; } catch { return null; }
  }

  // src/core/zip.ts
  function crc32(bytes) {
    let c = 4294967295;
    for (const b of bytes) {
      c ^= b;
      for (let k = 0; k < 8; k++) c = c >>> 1 ^ (c & 1 ? 3988292384 : 0);
    }
    return (c ^ 4294967295) >>> 0;
  }
  function u16(n) {
    return new Uint8Array([n & 255, n >>> 8 & 255]);
  }
  function u32(n) {
    return new Uint8Array([n & 255, n >>> 8 & 255, n >>> 16 & 255, n >>> 24 & 255]);
  }
  function cat(parts) {
    const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    let o = 0;
    for (const p of parts) {
      out.set(p, o);
      o += p.length;
    }
    return out;
  }
  function makeZip(files) {
    const enc = new TextEncoder(), locals = [], centrals = [];
    let offset = 0;
    for (const f of files) {
      const name = enc.encode(f.name), crc = crc32(f.data);
      const local = cat([u32(67324752), u16(20), u16(0), u16(0), u16(0), u16(0), u32(crc), u32(f.data.length), u32(f.data.length), u16(name.length), u16(0), name, f.data]);
      locals.push(local);
      centrals.push(cat([u32(33639248), u16(20), u16(20), u16(0), u16(0), u16(0), u16(0), u32(crc), u32(f.data.length), u32(f.data.length), u16(name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(offset), name]));
      offset += local.length;
    }
    const central = cat(centrals);
    return new Blob([cat([...locals, central, u32(101010256), u16(0), u16(0), u16(files.length), u16(files.length), u32(central.length), u32(offset), u16(0)])], { type: "application/zip" });
  }

  // src/main.ts
  var qs = (s) => document.querySelector(s);
  var qsa = (s) => [...document.querySelectorAll(s)];
  var display = qs("#displayCanvas");
  var overlay = qs("#overlayCanvas");
  var dctx = display.getContext("2d", { willReadFrequently: true });
  var octx = overlay.getContext("2d");
  var viewport = qs("#viewport");
  var stage = qs("#stage");
  const ns21483='http://www.w3.org/2000/svg',hud21483=document.createElementNS(ns21483,'svg');
  hud21483.setAttribute('class','pf-pixel-hud21483');hud21483.setAttribute('aria-hidden','true');stage.append(hud21483);
  // One geometric grid in canvas coordinates, independent of fractional CSS zoom.
  const grid21492=document.createElementNS(ns21483,'svg');
  grid21492.setAttribute('class','pf-pixel-grid21492');grid21492.setAttribute('aria-hidden','true');grid21492.setAttribute('preserveAspectRatio','none');
  const gridMinor21492=document.createElementNS(ns21483,'path'),gridMajor21492=document.createElementNS(ns21483,'path');
  for(const [path,kind] of [[gridMinor21492,'minor'],[gridMajor21492,'major']]){path.setAttribute('class','pf-grid-'+kind+'21492');path.setAttribute('fill','none');path.setAttribute('vector-effect','non-scaling-stroke');grid21492.append(path);}
  stage.insertBefore(grid21492,hud21483);
  let gridKey21492='';
  function updateGrid21492(){
    if(!state.grid||state.zoom<4)return;
    const w=state.width,h=state.height,step=editorPrefs.majorLines?Math.max(1,Number(state.majorGrid)||1):0,key=[w,h,step].join(':');
    if(gridKey21492===key)return;gridKey21492=key;
    grid21492.setAttribute('viewBox','0 0 '+w+' '+h);
    const minor=[],major=[];
    for(let x=1;x<w;x++)(step&&x%step===0?major:minor).push('M'+x+' 0V'+h);
    for(let y=1;y<h;y++)(step&&y%step===0?major:minor).push('M0 '+y+'H'+w);
    gridMinor21492.setAttribute('d',minor.join(' '));gridMajor21492.setAttribute('d',major.join(' '));
  }
  const hudShape21483=(tag,attrs)=>{const e=document.createElementNS(ns21483,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));hud21483.append(e);return e;};
  let clipboard21483=null, clipboardMask21486=null;
  let selectionMode21486='rect',selectionOp21486='replace',wandTolerance21486=0,wandConnected21486=true,wandMerged21486=false;
  let selectionBase21486=null,lasso21486=[],selectionDragOp21486="replace",moveArmed21486=false,moveSession21486=null;
  const selectionMask21486=(s,x,y)=>!s||(x>=s.x&&y>=s.y&&x<s.x+s.w&&y<s.y+s.h&&(!s.mask||s.mask[(y-s.y)*s.w+x-s.x]));
  function selectionFromMask21486(m,w=state.width,h=state.height){
    let x=w,y=h,X=-1,Y=-1,count=0;
    for(let i=0;i<m.length;i++)if(m[i]){const a=i%w,b=Math.floor(i/w);x=Math.min(x,a);y=Math.min(y,b);X=Math.max(X,a);Y=Math.max(Y,b);count++;}
    if(!count)return null;
    const W=X-x+1,H=Y-y+1;if(count===W*H)return {x,y,w:W,h:H};
    const mask=new Uint8Array(W*H);for(let j=0;j<H;j++)mask.set(m.subarray((y+j)*w+x,(y+j)*w+x+W),j*W);
    return {x,y,w:W,h:H,mask};
  }
  function eachSelected21486(s,fn){if(!s)return;for(let y=0;y<s.h;y++)for(let x=0;x<s.w;x++)if(!s.mask||s.mask[y*s.w+x])fn(s.x+x,s.y+y,x,y);}
  function combineSelection21486(base,next,op){
    if(op==='replace')return next;
    const m=new Uint8Array(state.width*state.height);eachSelected21486(base,(x,y)=>m[y*state.width+x]=1);
    eachSelected21486(next,(x,y)=>m[y*state.width+x]=op==='add'?1:0);
    return selectionFromMask21486(m);
  }
  function lassoSelection21486(points){
    if(points.length<3)return rectFromPoints(points[0],points.at(-1));
    const w=state.width,h=state.height,m=new Uint8Array(w*h),minY=Math.max(0,Math.min(...points.map(p=>p.y))),maxY=Math.min(h-1,Math.max(...points.map(p=>p.y)));
    for(let y=minY;y<=maxY;y++){
      const cross=[];for(let i=0,j=points.length-1;i<points.length;j=i++){const a=points[i],b=points[j];if((a.y>y+.001)!==(b.y>y+.001))cross.push(a.x+(y+.001-a.y)*(b.x-a.x)/(b.y-a.y));}
      cross.sort((a,b)=>a-b);for(let i=0;i+1<cross.length;i+=2)for(let x=Math.max(0,Math.ceil(cross[i]));x<=Math.min(w-1,Math.floor(cross[i+1]));x++)m[y*w+x]=1;
    }
    for(let i=0;i<points.length;i++)bresenham(points[i],points[(i+1)%points.length],p=>{if(p.x>=0&&p.x<w&&p.y>=0&&p.y<h)m[p.y*w+p.x]=1;});
    return selectionFromMask21486(m);
  }
  function wandSelection21486(p){
    const w=state.width,h=state.height,d=(wandMerged21486?composite(state).getContext('2d'):activeLayer(state).ctx).getImageData(0,0,w,h).data,seed=(p.y*w+p.x)*4,t=wandTolerance21486*5.1;
    const match=i=>{const k=i*4;return Math.hypot((d[k]-d[seed])*Math.min(d[k+3],d[seed+3])/255,(d[k+1]-d[seed+1])*Math.min(d[k+3],d[seed+3])/255,(d[k+2]-d[seed+2])*Math.min(d[k+3],d[seed+3])/255,d[k+3]-d[seed+3])<=t;};
    const m=new Uint8Array(w*h);
    if(!wandConnected21486){for(let i=0;i<m.length;i++)if(match(i))m[i]=1;return selectionFromMask21486(m);}
    const seen=new Uint8Array(w*h),queue=new Int32Array(w*h);let head=0,tail=0;const add=i=>{if(!seen[i]){seen[i]=1;if(match(i)){m[i]=1;queue[tail++]=i;}}};add(seed/4);
    while(head<tail){const i=queue[head++],x=i%w,y=Math.floor(i/w);if(x)add(i-1);if(x<w-1)add(i+1);if(y)add(i-w);if(y<h-1)add(i+w);}
    return selectionFromMask21486(m);
  }
  function maskImage21486(img,s,original=null){
    if(s?.mask)for(let i=0;i<s.mask.length;i++)if(!s.mask[i]){const k=i*4;if(original)img.data.set(original.data.subarray(k,k+4),k);else img.data.fill(0,k,k+4);}
    return img;
  }
  function clearPixels21486(ctx,s){if(!s.mask){ctx.clearRect(s.x,s.y,s.w,s.h);return;}const img=ctx.getImageData(s.x,s.y,s.w,s.h);for(let i=0;i<s.mask.length;i++)if(s.mask[i])img.data.fill(0,i*4,i*4+4);ctx.putImageData(img,s.x,s.y);}
  function snapshotSelection21487(withClipboard=false){return {selection:state.selection, ...(withClipboard?{clipboard:clipboard21483,clipboardMask:clipboardMask21486}:{})};}
  function uiBytes21487(s){return s?128+(s.selection?.mask?.byteLength||0)+(s.clipboard?s.clipboard.width*s.clipboard.height*4:0)+(s.clipboardMask?.byteLength||0):0;}
  function restoreSelection21487(s){state.selection=s.selection;moveArmed21486=false;if('clipboard' in s){clipboard21483=s.clipboard;clipboardMask21486=s.clipboardMask;}if(state.selection||clipboard21483){state.tool='select';qsa('.tool').forEach(b=>b.classList.toggle('active',b.dataset.tool==='select'));}drawOverlay();}
  function sameSelection21487(a,b){if(a===b)return true;if(!a||!b||a.x!==b.x||a.y!==b.y||a.w!==b.w||a.h!==b.h)return false;if(!a.mask&&!b.mask)return true;if(!a.mask||!b.mask)return false;return a.mask.every((v,i)=>v===b.mask[i]);}
  function recordSelection21487(label,before,after=snapshotSelection21487()){if(sameSelection21487(before.selection,after.selection)&&before.clipboard===after.clipboard)return false;history.push(label,[],before,after);updateStatus();return true;}
  function deselect21487(){const before=snapshotSelection21487();state.selection=null;moveArmed21486=false;recordSelection21487('Снять выделение',before);drawOverlay();}
  function clearSelectionAll21486(){if(moveSession21486)cancelMove21486();const before=snapshotSelection21487(true);state.selection=null;clipboard21483=null;clipboardMask21486=null;moveArmed21486=false;recordSelection21487('Закрыть выделение и буфер',before,snapshotSelection21487(true));drawOverlay();}
  function moveSelectionToLayer21487(){
    const s=state.selection,l=activeLayer(state);if(!s||lockedGuard(l)||!canAddLayer())return;
    const img=maskImage21486(l.ctx.getImageData(s.x,s.y,s.w,s.h),s);
    if(!img.data.some((v,i)=>i%4===3&&v)){toast('В выделении нет пикселей активного слоя','warn');return;}
    const before=structure(),index=state.layers.indexOf(l),base=createLayer(state.width,state.height,l.name);
    Object.assign(base,{id:l.id,visible:l.visible,locked:l.locked,opacity:l.opacity,blend:l.blend});base.ctx.putImageData(l.ctx.getImageData(0,0,state.width,state.height),0,0);
    const moved=createLayer(state.width,state.height,l.name.slice(0,49)+' — выделение');moved.opacity=l.opacity;moved.blend=l.blend;moved.ctx.putImageData(img,s.x,s.y);clearPixels21486(base.ctx,s);
    state.layers.splice(index,1,base,moved);state.activeLayerId=moved.id;
    recordStructure('Перенос выделения на новый слой',before);markDirty();renderLayers();render();toast('Выделение перенесено на новый слой');
  }
  function startMove21486(p){const s=state.selection,l=activeLayer(state);if(!s||!selectionMask21486(s,p.x,p.y)||lockedGuard(l))return false;
    beginHistoryCapture();window.clearTimeout(autosaveTimer);
    const src=document.createElement('canvas');src.width=s.w;src.height=s.h;src.getContext('2d').putImageData(maskImage21486(l.ctx.getImageData(s.x,s.y,s.w,s.h),s),0,0);
    moveSession21486={s,layer:l,point:p,src,x:s.x,y:s.y};return true;}
  function resumeMoveAutosave21488(){if(state.dirty){window.clearTimeout(autosaveTimer);autosaveTimer=window.setTimeout(autosave,600);}}
  function clipMovedSelection21488(s){
    const r=normalizeRect(s,state.width,state.height);if(!r.w||!r.h)return null;
    if(!s.mask)return r;
    if(r.x===s.x&&r.y===s.y&&r.w===s.w&&r.h===s.h)return s;
    const mask=new Uint8Array(state.width*state.height);
    for(let y=r.y;y<r.y+r.h;y++)for(let x=r.x;x<r.x+r.w;x++)if(selectionMask21486(s,x,y))mask[y*state.width+x]=1;
    return selectionFromMask21486(mask);
  }
  function previewMove21486(p){const m=moveSession21486;if(!m)return;const s=m.s,x=s.x+p.x-m.point.x,y=s.y+p.y-m.point.y;
    if(x===m.x&&y===m.y)return;m.x=x;m.y=y;
    m.layer.ctx.putImageData(strokeBefore,0,0);if(x!==s.x||y!==s.y){clearPixels21486(m.layer.ctx,s);m.layer.ctx.drawImage(m.src,x,y);}
    state.selection={...s,x,y};render();}
  function finishMove21488(p){
    if(p)previewMove21486(p);
    state.selection=clipMovedSelection21488(state.selection);
    moveSession21486=null;moveArmed21486=false;commitHistory('Перенос выделения');resumeMoveAutosave21488();
  }
  function cancelMove21486(){const m=moveSession21486;if(!m)return;if(strokeBefore)m.layer.ctx.putImageData(strokeBefore,0,0);state.selection=m.s;moveSession21486=null;strokeBefore=strokeLayer=strokeBounds=strokeUI21487=pointerStart=lastPoint=null;drawing=false;resumeMoveAutosave21488();render();}
  function transformSelection21486(kind){
    const s=state.selection,l=activeLayer(state);if(!s||lockedGuard(l))return;
    const rotated=kind==='cw'||kind==='ccw',w=rotated?s.h:s.w,h=rotated?s.w:s.h;if(w>state.width||h>state.height){toast('Выделение не помещается на холсте','warn');return;}
    const X=clamp(Math.round(s.x+(s.w-w)/2),0,state.width-w),Y=clamp(Math.round(s.y+(s.h-h)/2),0,state.height-h),src=l.ctx.getImageData(s.x,s.y,s.w,s.h),out=new ImageData(w,h),mask=new Uint8Array(w*h);
    eachSelected21486(s,(_,__,x,y)=>{const a=kind==='x'?s.w-1-x:kind==='cw'?s.h-1-y:kind==='ccw'?y:x,b=kind==='y'?s.h-1-y:kind==='cw'?x:kind==='ccw'?s.w-1-x:y,i=y*s.w+x,j=b*w+a;mask[j]=1;out.data.set(src.data.subarray(i*4,i*4+4),j*4);});
    beginHistoryCapture();clearPixels21486(l.ctx,s);const transformed=document.createElement("canvas");transformed.width=w;transformed.height=h;transformed.getContext("2d").putImageData(out,0,0);l.ctx.drawImage(transformed,X,Y);
    state.selection={x:X,y:Y,w,h,...(mask.every(Boolean)?{}:{mask})};commitHistory('Преобразование выделения');drawOverlay();
  }
  function selectionOptions21486(){
    showModal('Выделение','<div class="pf-select-options86"><span class="pf-field-title86">Инструмент</span><div class="pf-segments86" id="pfSelectionModes86">'+[['rect','Рамка'],['wand','Палочка'],['lasso','Лассо']].map(([v,n])=>'<button data-selection-mode86="'+v+'" aria-pressed="'+(selectionMode21486===v)+'">'+n+'</button>').join('')+'</div><span class="pf-field-title86">Объединение областей</span><div class="pf-segments86" id="pfSelectionOps86">'+[['replace','Новое'],['add','Добавить'],['subtract','Вычесть']].map(([v,n])=>'<button data-selection-op86="'+v+'" aria-pressed="'+(selectionOp21486===v)+'">'+n+'</button>').join('')+'</div><section id="pfWandOptions86"><label class="pf-slider86">Допуск <input id="pfWandTolerance86" type="range" min="0" max="100" value="'+wandTolerance21486+'"><output id="pfWandOut86">'+wandTolerance21486+'%</output></label><label class="pf-brush-check"><input id="pfWandConnected86" type="checkbox" '+(wandConnected21486?'checked':'')+'> Только соседние пиксели</label><label class="pf-brush-check"><input id="pfWandMerged86" type="checkbox" '+(wandMerged21486?'checked':'')+'> По всем видимым слоям</label></section><p class="pf-help86" id="pfSelectionHelp86"></p></div>','<button id="modalCancel" class="accent">Готово</button>');
    const sync=()=>{qsa('[data-selection-mode86]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.selectionMode86===selectionMode21486)));qsa('[data-selection-op86]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.selectionOp86===selectionOp21486)));qs('#pfWandOptions86').hidden=selectionMode21486!=='wand';qs('#pfSelectionHelp86').textContent=selectionMode21486==='wand'?'Коснитесь цвета на холсте.':selectionMode21486==='lasso'?'Обведите нужные пиксели, отпустите для замыкания.':'Проведите рамку по холсту.';moveArmed21486=false;syncSelection21483();};
    qsa('[data-selection-mode86]').forEach(b=>b.onclick=()=>{selectionMode21486=b.dataset.selectionMode86;sync();});qsa('[data-selection-op86]').forEach(b=>b.onclick=()=>{selectionOp21486=b.dataset.selectionOp86;sync();});
    qs('#pfWandTolerance86').oninput=e=>{wandTolerance21486=+e.target.value;qs('#pfWandOut86').textContent=wandTolerance21486+'%';};qs('#pfWandConnected86').onchange=e=>wandConnected21486=e.target.checked;qs('#pfWandMerged86').onchange=e=>wandMerged21486=e.target.checked;qs('#modalCancel').onclick=closeModal;sync();
  }
  function selectionMore21486(){
    showModal('Действия с выделением','<div class="pf-select-actions86"><button id="pfNewLayer87" class="pf-new-layer87">Перенести на новый слой</button><button data-transform86="x">Отразить по горизонтали</button><button data-transform86="y">Отразить по вертикали</button><button data-transform86="cw">Повернуть на 90° вправо</button><button data-transform86="ccw">Повернуть на 90° влево</button><button id="pfInvert86">Инвертировать выделение</button><button id="pfAll86">Выделить весь холст</button><button id="pfDelete86">Удалить пиксели</button></div>','<button id="modalCancel" class="accent">Готово</button>');
    qs('#pfNewLayer87').disabled=!state.selection||activeLayer(state).locked||!activeLayer(state).visible;qs('#pfNewLayer87').onclick=()=>{closeModal();moveSelectionToLayer21487();};
    qsa('[data-transform86]').forEach(b=>{b.disabled=!state.selection;b.onclick=()=>{closeModal();transformSelection21486(b.dataset.transform86);};});
    qs('#pfInvert86').onclick=()=>{const before=snapshotSelection21487();const m=new Uint8Array(state.width*state.height).fill(1);eachSelected21486(state.selection,(x,y)=>m[y*state.width+x]=0);state.selection=selectionFromMask21486(m);recordSelection21487('Инверсия выделения',before);closeModal();drawOverlay();};
    qs('#pfAll86').onclick=()=>{const before=snapshotSelection21487();state.selection={x:0,y:0,w:state.width,h:state.height};recordSelection21487('Выделить весь холст',before);closeModal();drawOverlay();};qs('#pfDelete86').disabled=!state.selection;qs('#pfDelete86').onclick=()=>{closeModal();deleteSelection();};qs('#modalCancel').onclick=closeModal;
  }
  const selBar21483=document.createElement('div');selBar21483.className='pf-selection-actions21483';selBar21483.hidden=true;
  selBar21483.innerHTML='<span id="pfSelectionInfo21483" aria-live="polite"></span><button type="button" id="pfCopy21483" aria-label="Копировать выделение" title="Копировать">Копия</button><button type="button" id="pfCut21483" aria-label="Вырезать выделение" title="Вырезать">Вырез.</button><button type="button" id="pfPaste21483" aria-label="Вставить из буфера" title="Вставить">Встав.</button><button type="button" id="pfMove86" aria-label="Перенести" title="Перенести">Сдвиг</button><button type="button" id="pfFlip86" aria-label="Отразить по горизонтали" title="Отразить по горизонтали">Зерк.</button><button type="button" id="pfMore86" aria-label="Другие действия">Ещё</button><button type="button" id="pfClear21483" aria-label="Закрыть панель и очистить буфер">×</button>';
  qs("#workspace").append(selBar21483);
  for(const name of ['pointerdown','pointermove','pointerup','pointercancel'])selBar21483.addEventListener(name,e=>e.stopPropagation());
  selBar21483.querySelector('#pfCopy21483').onclick=()=>void copySelection();
  selBar21483.querySelector('#pfCut21483').onclick=()=>void copySelection(true);
  selBar21483.querySelector('#pfPaste21483').onclick=()=>pasteSelection21483();
  selBar21483.querySelector('#pfClear21483').onclick=clearSelectionAll21486;
  selBar21483.querySelector('#pfMove86').onclick=()=>{moveArmed21486=!moveArmed21486;syncSelection21483();if(moveArmed21486)toast('Перетащите выделение');};
  selBar21483.querySelector('#pfMore86').onclick=selectionMore21486;
  selBar21483.querySelector('#pfFlip86').onclick=()=>transformSelection21486('x');
  function syncSelection21483(){
    const s=state.selection,b=clipboard21483;
    const hide=state.tool!=="select"||panMode||(!s&&!b);
    // Keep the viewport geometry stable until the selection gesture finishes.
    // Once released, reserve real layout space; the action bar cannot cover pixels.
    if(!drawing&&selBar21483.hidden!==hide){
      const r=viewport.getBoundingClientRect(),z=Math.min((r.width-34)/state.width,(r.height-44)/state.height);
      const oldFit=clamp(z>=1?Math.floor(z):Math.floor(z*100)/100,.25,64);
      const wasFit=Math.abs(state.zoom-oldFit)<.001&&state.panX===0&&state.panY===0;
      selBar21483.hidden=hide;
      if(wasFit)fitCanvas(true);
    }
    qs('#pfSelectionInfo21483').textContent=s?((s.mask?s.mask.reduce((a,v)=>a+v,0)+' пикс. · ':'')+s.w+' × '+s.h+(b?' · копия':'')):b?'Буфер '+b.width+' × '+b.height:'';
    qs('#pfCopy21483').disabled=qs('#pfCut21483').disabled=qs('#pfMove86').disabled=qs('#pfFlip86').disabled=!s;
    qs('#pfClear21483').disabled=!s&&!b;qs('#pfMove86').setAttribute('aria-pressed',String(moveArmed21486));
    const selectButton=qs('[data-tool="select"]');if(selectButton){selectButton.title='Выделение — удержание 0,5 с / ПКМ: режим';const label=selectButton.querySelector('b');if(label)label.textContent=selectionMode21486==='wand'?'Палочка':selectionMode21486==='lasso'?'Лассо':'Выбор';}
    if(moveArmed21486&&s)qs('#pfSelectionInfo21483').textContent='Перетащите область · можно за край';
    qs('#pfPaste21483').disabled=!b;
    qs('#selectionPaste21483')?.toggleAttribute('disabled',!b);
  }
  function brushHud21483(p){
    const l=activeLayer(state);if(!p||panMode||panning||spaceDown||!l||l.locked||!l.visible)return;
    const points=brushPoints(state,p),segments=[];
    for(const {x,y} of points.values())for(const [dx,dy,a,b,c,d] of [[-1,0,0,0,0,1],[1,0,1,0,1,1],[0,-1,0,0,1,0],[0,1,0,1,1,1]])if(!points.has((x+dx)+':'+(y+dy)))segments.push('M'+(x+a)+' '+(y+b)+'L'+(x+c)+' '+(y+d));
    if(!segments.length)return;
    const attrs={d:segments.join(' '),fill:'none','vector-effect':'non-scaling-stroke','stroke-linejoin':'round'};
    hudShape21483('path',{...attrs,stroke:'#10151d','stroke-width':3});hudShape21483('path',{...attrs,stroke:'#9ad8ff','stroke-width':1.4});
  }
  function selectionHud21483(s){
    if(s.mask){
      if(s.mask.length>16384){const im=octx.createImageData(s.w,s.h);for(let y=0;y<s.h;y++)for(let x=0;x<s.w;x++){const i=y*s.w+x;if(!s.mask[i])continue;const edge=x===0||x===s.w-1||y===0||y===s.h-1||!s.mask[i-1]||!s.mask[i+1]||!s.mask[i-s.w]||!s.mask[i+s.w],k=i*4;im.data[k]=edge?199:86;im.data[k+1]=edge?231:170;im.data[k+2]=255;im.data[k+3]=edge?145:36;}const c=document.createElement('canvas');c.width=s.w;c.height=s.h;c.getContext('2d').putImageData(im,0,0);octx.drawImage(c,s.x,s.y);return;}
      const fills=[],edges=[];for(let y=0;y<s.h;y++){let start=-1;for(let x=0;x<=s.w;x++){const on=x<s.w&&s.mask[y*s.w+x];if(on&&start<0)start=x;if(!on&&start>=0){fills.push('M'+(s.x+start)+' '+(s.y+y)+'h'+(x-start)+'v1h-'+(x-start)+'z');start=-1;}}}
      eachSelected21486(s,(x,y)=>{for(const [dx,dy,a,b,c,d] of [[-1,0,0,0,0,1],[1,0,1,0,1,1],[0,-1,0,0,1,0],[0,1,0,1,1,1]])if(!selectionMask21486(s,x+dx,y+dy))edges.push('M'+(x+a)+' '+(y+b)+'L'+(x+c)+' '+(y+d));});
      hudShape21483('path',{d:fills.join(''),fill:'#56aaff','fill-opacity':.14});const attrs={d:edges.join(''),fill:'none','vector-effect':'non-scaling-stroke'};hudShape21483('path',{...attrs,stroke:'#10151d','stroke-width':3});hudShape21483('path',{...attrs,stroke:'#c7e7ff','stroke-width':1.5,'stroke-dasharray':'5 3'});return;
    }
    const attrs={x:s.x,y:s.y,width:s.w,height:s.h,'vector-effect':'non-scaling-stroke'};
    hudShape21483('rect',{...attrs,fill:'#56aaff','fill-opacity':.14,stroke:'#10151d','stroke-width':3});
    hudShape21483('rect',{...attrs,fill:'none',stroke:'#c7e7ff','stroke-width':1.5,'stroke-dasharray':'5 3'});
  }
  var history = new PatchHistory();
  var state = createState();
  var drawing = false;
  var panning = false;
  var spaceDown = false;
  var pointerStart = null;
  var lastPoint = null;
  var strokeBefore = null;
  var strokeBounds = null;
  var toneTouched = null;
  var toneHover = null;
  var tonePreviewFrame = 0;
  var tonePanelCache = "";
  var panStart = { x: 0, y: 0, panX: 0, panY: 0 };
  var autosaveTimer;
  var modalLastFocus = null;
  function liteNotice21500(){try{if(parent!==window&&parent.BFX?.LitePolicy){parent.BFX.LitePolicy.notice();return;}}catch(_){}toast("Доступно в PRO версии · Подробнее в ТГ — Fiatail27");}
  document.addEventListener("click",e=>{if(e.target.closest("[data-lite-pro]")){e.preventDefault();e.stopImmediatePropagation();liteNotice21500();}},true);
  function toast(text, type = "info") {
    const el = document.createElement("div");
    el.className = `toast ${type}`;
    el.textContent = text;
    const region=qs("#toastRegion");while(region.children.length>=2)region.firstElementChild.remove();region.append(el);
    setTimeout(() => el.remove(), 2200);
  }
  function showModal(title, body, footer = "") {
    stopFilterPreview?.();
    qs("#toastRegion")?.replaceChildren();
    if(!qs("#modalBackdrop").classList.contains("show"))modalLastFocus=document.activeElement;
    qs("#modalBackdrop").classList.remove("gallery-open");
    qs(".modal")?.classList.remove("gallery-modal");
    qs(".modal").onpointerdown=null;qs(".modal").onkeydown=null;
    qs("#modalClose").onclick=closeModal;
    qs("#modalTitle").textContent = title;
    const modal21491=qs('.modal'),head21491=modal21491.querySelector('header');
    modal21491.classList.toggle('pf-movable21491',['Быстрый перекрас','Обработка текстуры','Умная текстура','Выделение','Действия с выделением','Настройки слоя','Файл','Экспорт изображения','Свой размер'].includes(title)||title.startsWith('Настройки: '));
    modal21491._resize21499?.();modal21491._resize21499=null;
    modal21491.querySelector('.pf-modal-resize21499')?.remove();
    modal21491.classList.remove('pf-modal-floating21499');
    for(const k of ['left','top','width','height','position','margin','transform'])modal21491.style.removeProperty(k);
    head21491.onpointerdown=head21491.onpointermove=head21491.onpointerup=head21491.onpointercancel=head21491.onlostpointercapture=null;
    if(modal21491.classList.contains('pf-movable21491')){
      const grip=document.createElement('button');grip.type='button';grip.className='pf-modal-resize21499';grip.setAttribute('aria-label','Изменить размер окна');modal21491.append(grip);
      let gesture=null,aspect=0;
      const clamp21499=(n,l,h)=>Math.max(l,Math.min(h,n));
      function place21499(b){const cap=Math.min(innerWidth-12,(innerHeight-12)/aspect),min=Math.min(cap,Math.max(220,210/aspect)),width=clamp21499(b.width,min,cap),height=width*aspect;modal21491.classList.add('pf-modal-floating21499');Object.assign(modal21491.style,{position:'fixed',width:width+'px',height:height+'px',left:clamp21499(b.left,6,Math.max(6,innerWidth-width-6))+'px',top:clamp21499(b.top,6,Math.max(6,innerHeight-height-6))+'px',margin:'0',transform:'none'});}
      function bind21499(node,resizing){
        node.onpointerdown=e=>{if(gesture||e.button!==0||!resizing&&e.target.closest('button,input,select,textarea,a'))return;const r=modal21491.getBoundingClientRect();if(!aspect)aspect=r.height/Math.max(r.width,1);gesture={id:e.pointerId,x:e.clientX,y:e.clientY,b:{left:r.left,top:r.top,width:r.width,height:r.height}};e.preventDefault();try{node.setPointerCapture(e.pointerId);}catch(_){gesture=null;}};
        const end=e=>{if(gesture?.id!==e.pointerId)return;gesture=null;try{if(node.hasPointerCapture(e.pointerId))node.releasePointerCapture(e.pointerId);}catch(_){}};
        node.onpointermove=e=>{if(gesture?.id!==e.pointerId)return;if(e.pointerType==='mouse'&&!(e.buttons&1)){end(e);return;}const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y,b=gesture.b;if(Math.hypot(dx,dy)<5&&!modal21491.classList.contains('pf-modal-floating21499'))return;e.preventDefault();place21499(resizing?{...b,width:b.width+(dx+aspect*dy)/(1+aspect*aspect)}:{...b,left:b.left+dx,top:b.top+dy});};
        node.onpointerup=node.onpointercancel=node.onlostpointercapture=end;
      }
      bind21499(head21491,false);bind21499(grip,true);
      const onResize=()=>{gesture=null;if(aspect&&modal21491.classList.contains('pf-modal-floating21499')){const r=modal21491.getBoundingClientRect();place21499(r);}};
      window.addEventListener('resize',onResize);
      modal21491._resize21499=()=>window.removeEventListener('resize',onResize);
    }
    qs("#modalBody").innerHTML = body;
    qs("#modalFooter").innerHTML = footer;
    qs("#modalBackdrop").inert=false;qs("#app").inert=true;
    qs("#modalBackdrop").classList.add("show");
    qs("#modalBackdrop").setAttribute("aria-hidden", "false");
    setTimeout(() => { if(qs("#modalBackdrop").classList.contains("show")){const dialog=qs(".modal");dialog.setAttribute("tabindex","-1");dialog.focus({preventScroll:true});} }, 0);
  }
  function closeModal() {
    qs(".modal")._resize21499?.();qs(".modal")._resize21499=null;
    stopFilterPreview?.();
    const b = qs("#modalBackdrop");
    b.classList.remove("show", "gallery-open");
    qs(".modal")?.classList.remove("gallery-modal");
    b.setAttribute("aria-hidden", "true");
    b.inert=true;qs("#app").inert=false;
    if(modalLastFocus?.isConnected&&!modalLastFocus.closest("[inert]")&&modalLastFocus.getClientRects().length&&getComputedStyle(modalLastFocus).visibility!=="hidden")modalLastFocus.focus({preventScroll:true});
    modalLastFocus=null;
  }
  function confirmDialog(title, text, onOk, ok = "\u041F\u0440\u043E\u0434\u043E\u043B\u0436\u0438\u0442\u044C") {
    showModal(title, `<p>${text}</p>`, `<button id="modalCancel">\u041E\u0442\u043C\u0435\u043D\u0430</button><button id="modalOk" class="accent">${ok}</button>`);
    qs("#modalCancel").onclick = closeModal;
    qs("#modalOk").onclick = () => {
      closeModal();
      onOk();
    };
  }
  function sanitizeName(name) {
    return name.trim().replace(/[^a-zA-Z0-9а-яА-ЯёЁ_-]+/g, "_") || "texture";
  }
  function markDirty(label = "\u0415\u0441\u0442\u044C \u043D\u0435\u0441\u043E\u0445\u0440\u0430\u043D\u0451\u043D\u043D\u044B\u0435 \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u044F") {
    state.dirty = true;state.changeRev=(state.changeRev||0)+1;
    qs("#saveState").textContent = label;
    qs("#saveState").className = "save-state dirty";
    window.clearTimeout(autosaveTimer);
    autosaveTimer = window.setTimeout(autosave, 600);
    updateStatus();
  }
  async function autosave() {
    try {
      const project=state,rev=state.changeRev||0,file = await serialize(project);
      await writeRecovery(file);
      if(state!==project||(state.changeRev||0)!==rev)return;
      state.lastAutosave = (/* @__PURE__ */ new Date()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      if (state.dirty) qs("#saveState").textContent = `\u0415\u0441\u0442\u044C \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u044F \xB7 \u0430\u0432\u0442\u043E\u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u043E ${state.lastAutosave}`;
      updateStatus();
    } catch (e) {
      toast("\u0410\u0432\u0442\u043E\u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u0438\u0435 \u043D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C", "error");
    }
  }
  function markProjectSaved() {
    state.dirty = false;
    state.lastProjectSave = (/* @__PURE__ */ new Date()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    qs("#saveState").textContent = `\u041F\u0440\u043E\u0435\u043A\u0442 \u0441\u043E\u0445\u0440\u0430\u043D\u0451\u043D ${state.lastProjectSave}`;
    qs("#saveState").className = "save-state saved";
    updateStatus();
  }
  function markExported(format="PNG") {
    state.lastExport = (/* @__PURE__ */ new Date()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    qs("#saveState").textContent = state.dirty ? `\u0415\u0441\u0442\u044C \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u044F \xB7 ${format} \u044D\u043A\u0441\u043F\u043E\u0440\u0442\u0438\u0440\u043E\u0432\u0430\u043D ${state.lastExport}` : `\u041F\u0440\u043E\u0435\u043A\u0442 \u0441\u043E\u0445\u0440\u0430\u043D\u0451\u043D \xB7 ${format} \u044D\u043A\u0441\u043F\u043E\u0440\u0442\u0438\u0440\u043E\u0432\u0430\u043D ${state.lastExport}`;
    qs("#saveState").className = `save-state ${state.dirty ? "dirty" : "saved"}`;
  }
  function setupCanvas() {
    display.width = overlay.width = state.width;
    display.height = overlay.height = state.height;
    dctx.imageSmoothingEnabled = false;
    octx.imageSmoothingEnabled = false;
    render();
    fitCanvas();
    renderLayers();
    renderPalette();
  }
  function render() {
    dctx.clearRect(0, 0, state.width, state.height);
    dctx.drawImage(composite(state), 0, 0);
    drawOverlay();
    if(qs('[data-panel="minecraft"]').classList.contains("active")&&(innerWidth>760||qs("#inspector").classList.contains("open"))){renderTilePreview(display);validateTexture(display);}
    if(!drawing&&qs('[data-panel="layers"]').classList.contains("active"))refreshLayerThumbs21483();
    updateStatus();
  }
  function drawOverlay(preview) {
    qs("#statusCanvas").textContent=state.width+"×"+state.height+(state.selection?" · выделение "+state.selection.w+"×"+state.selection.h:"");
    for(const id of ["clearSelectionBtn","copyQuickBtn","selectionCopyBtn","selectionCutBtn","selectionDeleteBtn"])qs("#"+id)?.toggleAttribute("disabled",!state.selection);
    octx.clearRect(0, 0, state.width, state.height);
    hud21483.setAttribute('viewBox','0 0 '+state.width+' '+state.height);hud21483.replaceChildren();syncSelection21483();
    if (preview) {
      octx.save();
      octx.globalAlpha = 0.75;
      const temp = createLayer(state.width, state.height);
      drawShape(state, temp, preview.tool, preview.a, preview.b, preview.color);
      octx.drawImage(temp.canvas, 0, 0);
      octx.restore();
    }
    if(!preview&&toneHover&&["pencil","eraser","lighten","darken","noise","smooth"].includes(state.tool))brushHud21483(toneHover);
    stage.classList.toggle('pf-grid',state.grid&&state.zoom>=4);
    stage.classList.toggle('pf-major-grid',state.grid&&editorPrefs.majorLines&&state.zoom>=4);
    updateGrid21492();
    if (state.symmetry !== "none") {
      octx.save();
      octx.strokeStyle = "#ffda67";
      octx.lineWidth = 1.5 / state.zoom;
      octx.setLineDash([3 / state.zoom, 2 / state.zoom]);
      if (state.symmetry === "x" || state.symmetry === "xy") {
        octx.beginPath();
        octx.moveTo(state.width / 2, 0);
        octx.lineTo(state.width / 2, state.height);
        octx.stroke();
      }
      if (state.symmetry === "y" || state.symmetry === "xy") {
        octx.beginPath();
        octx.moveTo(0, state.height / 2);
        octx.lineTo(state.width, state.height / 2);
        octx.stroke();
      }
      octx.restore();
    }
    if(state.selection)selectionHud21483(state.selection);
  }
  function applyStage(skipOverlay=false) {
    stage.style.width = `${state.width * state.zoom}px`;
    stage.style.height = `${state.height * state.zoom}px`;
    stage.style.transform = `translate(calc(-50% + ${state.panX}px),calc(-50% + ${state.panY}px))`;
    for (const c of [display, overlay]) {
      c.style.width = `${state.width * state.zoom}px`;
      c.style.height = `${state.height * state.zoom}px`;
    }
    const zoomBox=qs("#zoomSelect"),value=String(state.zoom);
    zoomBox.querySelector('[data-custom-zoom]')?.remove();
    if(!Array.from(zoomBox.options).some(o=>o.value===value)){const opt=new Option(Math.round(state.zoom*100)+'%',value);opt.dataset.customZoom='1';zoomBox.append(opt);}
    zoomBox.value=value;
    qs("#statusZoom").textContent = `${Math.round(state.zoom * 100)}%`;
    if(skipOverlay!==true)drawOverlay();
  }
  function setZoom(next, anchor) {
    const z = Math.max(0.25, Math.min(64, next));
    if (z === state.zoom) return;
    if (anchor) {
      const rect = viewport.getBoundingClientRect();
      const oldX = (anchor.clientX - (rect.left + rect.width / 2) - state.panX) / state.zoom;
      const oldY = (anchor.clientY - (rect.top + rect.height / 2) - state.panY) / state.zoom;
      state.panX = anchor.clientX - (rect.left + rect.width / 2) - oldX * z;
      state.panY = anchor.clientY - (rect.top + rect.height / 2) - oldY * z;
    }
    state.zoom = z;
    applyStage();
  }
  function fitCanvas(skipOverlay=false) {
    const r = viewport.getBoundingClientRect();
    const z = Math.min((r.width - 34) / state.width, (r.height - 44) / state.height);
    state.zoom = clamp(z>=1?Math.floor(z):Math.floor(z*100)/100,.25,64);
    state.panX = 0;
    state.panY = 0;
    applyStage(skipOverlay===true);
  }
  function canvasPoint(e,allowOutside=false) {
    const r = display.getBoundingClientRect();
    const x = Math.floor((e.clientX - r.left) / r.width * state.width), y = Math.floor((e.clientY - r.top) / r.height * state.height);
    if (!allowOutside&&(x < 0 || y < 0 || x >= state.width || y >= state.height)) return null;
    return { x, y };
  }
  function expandBounds(p) {
    const pad = Math.max(1, state.brushSize);
    const r = { x: p.x - pad, y: p.y - pad, w: pad * 2 + 1, h: pad * 2 + 1 };
    if (!strokeBounds) strokeBounds = r;
    else {
      const x = Math.min(strokeBounds.x, r.x), y = Math.min(strokeBounds.y, r.y), x2 = Math.max(strokeBounds.x + strokeBounds.w, r.x + r.w), y2 = Math.max(strokeBounds.y + strokeBounds.h, r.y + r.h);
      strokeBounds = { x, y, w: x2 - x, h: y2 - y };
    }
  }
  function cropFromImageData(full, rect) {
    const out = new ImageData(rect.w, rect.h);
    for (let y = 0; y < rect.h; y++) {
      const from = ((rect.y + y) * full.width + rect.x) * 4;
      out.data.set(full.data.subarray(from, from + rect.w * 4), y * rect.w * 4);
    }
    return out;
  }
  let strokeLayer=null,strokeUI21487=null;
  function beginHistoryCapture() {
    const l = activeLayer(state);strokeLayer=l;strokeUI21487=snapshotSelection21487();
    strokeBefore = l.ctx.getImageData(0, 0, state.width, state.height);
    strokeBounds = null;
  }
  function commitHistory(label, bounds) {
    const l=strokeLayer,uiBefore=strokeUI21487;strokeLayer=null;strokeUI21487=null;
    if (!strokeBefore||!l||!state.layers.includes(l)){strokeBefore=null;strokeBounds=null;return;}
    const full=l.ctx.getImageData(0,0,state.width,state.height);let minX=state.width,minY=state.height,maxX=-1,maxY=-1;
    for(let i=0;i<full.data.length;i+=4){if(full.data[i]!==strokeBefore.data[i]||full.data[i+1]!==strokeBefore.data[i+1]||full.data[i+2]!==strokeBefore.data[i+2]||full.data[i+3]!==strokeBefore.data[i+3]){const xx=(i/4)%state.width,yy=Math.floor(i/4/state.width);minX=Math.min(minX,xx);minY=Math.min(minY,yy);maxX=Math.max(maxX,xx);maxY=Math.max(maxY,yy);}}
    const rect={x:minX,y:minY,w:Math.max(0,maxX-minX+1),h:Math.max(0,maxY-minY+1)};
    if (!rect.w || !rect.h) {
      strokeBefore = null;if(uiBefore)recordSelection21487(label,uiBefore);return;
    }
    const before = cropFromImageData(strokeBefore, rect), after = cropFromImageData(full,rect);
    const changed=uiBefore&&!sameSelection21487(uiBefore.selection,state.selection);if (history.push(label, [{ layerId: l.id, rect, before, after }],changed?uiBefore:null,changed?snapshotSelection21487():null)) markDirty();
    strokeBefore = null;
    strokeBounds = null;
    refreshLayerThumbs21483();render();
  }
  function lockedGuard(layer = activeLayer(state)) {
    if (!layer.visible) {toast('Слой скрыт. Включите видимость слоя.','warn');return true;}
    if (layer.locked) {
      toast("\u0421\u043B\u043E\u0439 \u0437\u0430\u0431\u043B\u043E\u043A\u0438\u0440\u043E\u0432\u0430\u043D", "warn");
      return true;
    }
    return false;
  }
  function drawAt(p, color) {
    const l = strokeLayer||activeLayer(state);
    if (lockedGuard(l)) return;
    const tool = state.tool;
    expandBounds(p);
    if (tool === "pencil") drawBrush(state, l, p, color);
    else if (tool === "eraser") drawBrush(state, l, p, color, true);
    else if (tool === "lighten") drawBrush(state, l, p, color, false, "lighten");
    else if (tool === "darken") drawBrush(state, l, p, color, false, "darken");
    else if (tool === "noise"||tool==="smooth") drawBrush(state,l,p,color,false,tool);
  }
  let strokeColor=null;
  function startPointer(e) {
    if(drawing||panning)return;
    if (spaceDown || panMode || e.button === 1) {
      panning = true;
      panStart = { id:e.pointerId,x: e.clientX, y: e.clientY, panX: state.panX, panY: state.panY };
      try{viewport.setPointerCapture(e.pointerId);}catch{}
      viewport.style.cursor = "grabbing";
      e.preventDefault();
      return;
    }
    const p = canvasPoint(e);
    if (!p) return;
    toneHover = ["pencil","eraser","lighten","darken","noise","smooth"].includes(state.tool)?p:null;
    if (["lighten","darken","noise","smooth"].includes(state.tool)) { toneTouched = new Set(); }
    else toneTouched = null;
    const l = activeLayer(state);
    const color = e.button === 2 ? state.secondary : state.primary;
    strokeColor=color;
    if (state.tool === "picker") {
      const c = sample({ctx:composite(state).getContext("2d")}, p);
      if (c) {
        if (e.button === 2) {
          chooseColor21487(c,"secondary");
        } else {
          chooseColor21487(c);
        }
        renderPalette();
        refreshQuick();
        markDirty();
        updateStatus();
      }
      e.preventDefault();
      return;
    }
    if (state.tool === "fill") {
      if (lockedGuard(l)) return;
      beginHistoryCapture();
      floodFill(state, p, color);
      commitHistory("\u0417\u0430\u043B\u0438\u0432\u043A\u0430", { x: 0, y: 0, w: state.width, h: state.height });
      return;
    }
    if(state.tool==="select"){
      if(moveArmed21486){if(!startMove21486(p))return;drawing=true;pointerStart=lastPoint=p;}
      else {selectionBase21486=state.selection;selectionDragOp21486=e.altKey?"subtract":e.shiftKey?"add":selectionOp21486;
        if(selectionMode21486==='wand'){state.selection=combineSelection21486(selectionBase21486,wandSelection21486(p),selectionDragOp21486);recordSelection21487("Выделение палочкой",{selection:selectionBase21486});drawOverlay();return;}
        drawing=true;pointerStart=lastPoint=p;lasso21486=[p];state.selection=combineSelection21486(selectionBase21486,{x:p.x,y:p.y,w:1,h:1},selectionDragOp21486);}
      if(e.pointerType!=='touch'){try{display.setPointerCapture(e.pointerId);}catch{}}
      drawOverlay();return;
    }
    if (["line", "rect", "ellipse"].includes(state.tool)) {
      if (lockedGuard(l)) return;
      drawing = true;
      pointerStart = p;
      lastPoint = p;
      beginHistoryCapture();
      if(e.pointerType!=='touch'){try{display.setPointerCapture(e.pointerId);}catch{}}
      return;
    }
    if (["pencil", "eraser", "lighten", "darken", "noise", "smooth"].includes(state.tool)) {
      if (lockedGuard(l)) return;
      drawing = true;
      pointerStart = p;
      lastPoint = p;
      beginHistoryCapture();
      drawAt(p, color);
      if(e.pointerType!=='touch'){try{display.setPointerCapture(e.pointerId);}catch{}}
      render();
      return;
    }
  }
  function movePointer(e) {
    if (panning) {
      if(e.pointerId!==panStart.id)return;
      state.panX = panStart.panX + e.clientX - panStart.x;
      state.panY = panStart.panY + e.clientY - panStart.y;
      applyStage();
      return;
    }
    const p = canvasPoint(e,!!moveSession21486);
    qs("#hoverInfo").textContent = p ? `x ${p.x} \xB7 y ${p.y}` : "x \u2014 \xB7 y \u2014";
    if (!drawing) {
      if (p && ["pencil","eraser","lighten","darken","noise","smooth"].includes(state.tool)) {
        if (!toneHover || toneHover.x !== p.x || toneHover.y !== p.y) {
          toneHover = p;
          if (!tonePreviewFrame) tonePreviewFrame = requestAnimationFrame(() => { tonePreviewFrame = 0; drawOverlay(); });
        }
      } else if (toneHover) {
        toneHover = null;
        drawOverlay();
      }
      return;
    }
    if (!p) {
      if (toneHover) { toneHover = null; drawOverlay(); }
      return;
    }
    const color = strokeColor||state.primary;
    if (state.tool === "select" && pointerStart) {
      lastPoint=p;if(moveSession21486){previewMove21486(p);return;}
      if(selectionMode21486==='lasso'){const last=lasso21486.at(-1);if(last.x!==p.x||last.y!==p.y)lasso21486.push(p);if(lasso21486.length>8192)lasso21486=lasso21486.filter((_,i)=>i%2===0||i===lasso21486.length-1);}
      state.selection=combineSelection21486(selectionBase21486,selectionMode21486==='lasso'?lassoSelection21486(lasso21486):rectFromPoints(pointerStart,p),selectionDragOp21486);
      drawOverlay();
      return;
    }
    if (["line", "rect", "ellipse"].includes(state.tool) && pointerStart) {
      lastPoint = p;
      drawOverlay({ tool: state.tool, a: pointerStart, b: p, color });
      return;
    }
    if (lastPoint && ["pencil", "eraser", "lighten", "darken", "noise", "smooth"].includes(state.tool)) {
      toneHover=p;
      const from = lastPoint;
      let first = true;
      bresenham(from, p, (q) => {
        if (first) {
          first = false;
          return;
        }
        drawAt(q, color);
      });
      lastPoint = p;
      if(!renderRequest)renderRequest=requestAnimationFrame(()=>{renderRequest=0;render();});
    }
  }
  function endPointer(e) {
    if (panning) {
      if(e.pointerId!==panStart.id)return;
      panning = false;
      viewport.style.cursor = spaceDown||panMode ? "grab" : "crosshair";
      try {
        viewport.releasePointerCapture(e.pointerId);
      } catch {
      }
      return;
    }
    if (!drawing) return;
    drawing = false;
    const p = canvasPoint(e,!!moveSession21486) || lastPoint;
    if (state.tool === "select") {
      if(moveSession21486)finishMove21488(p);
      else if(p&&pointerStart){if(selectionMode21486==='lasso')lasso21486.push(p);state.selection=combineSelection21486(selectionBase21486,selectionMode21486==='lasso'?lassoSelection21486(lasso21486):rectFromPoints(pointerStart,p),selectionDragOp21486);recordSelection21487('Выделение области',{selection:selectionBase21486});}
      pointerStart=lastPoint=null;
      drawOverlay();
      return;
    }
    if (p && pointerStart && ["line", "rect", "ellipse"].includes(state.tool)) {
      const color = strokeColor||state.primary;
      if(strokeLayer&&!lockedGuard(strokeLayer))drawShape(state,strokeLayer,state.tool,pointerStart,p,color);
      strokeBounds = rectFromPoints(pointerStart, p);
      commitHistory(state.tool === "line" ? "\u041B\u0438\u043D\u0438\u044F" : state.tool === "rect" ? "\u041F\u0440\u044F\u043C\u043E\u0443\u0433\u043E\u043B\u044C\u043D\u0438\u043A" : "\u042D\u043B\u043B\u0438\u043F\u0441", strokeBounds);
    } else commitHistory(state.tool === "darken" ? "Тень" : state.tool === "lighten" ? "Светлее" : state.tool==="smooth"?"Сглаживание":state.tool==="noise"?"Зерно":"Штрих");
    pointerStart = lastPoint = null;
    toneTouched = null;
    toneHover = e.pointerType!=="touch"&&p&&["pencil","eraser","lighten","darken","noise","smooth"].includes(state.tool)?p:null;
    drawOverlay();
  }
  function cancelPointer(e) {
    if(moveSession21486){cancelMove21486();return;}if(drawing&&state.tool==="select"){state.selection=selectionBase21486;drawing=false;pointerStart=lastPoint=null;drawOverlay();return;}
    const hadStroke = drawing && !!strokeBefore;
    drawing = false;
    panning = false;
    pointerStart = lastPoint = null;
    viewport.style.cursor = "crosshair";
    try {
      display.releasePointerCapture(e.pointerId);
    } catch {
    }
    if (hadStroke) commitHistory("\u041F\u0440\u0435\u0440\u0432\u0430\u043D\u043D\u044B\u0439 \u0448\u0442\u0440\u0438\u0445");
    else {
      strokeBefore = null;
      strokeBounds = null;
    }
    toneTouched = null;
    toneHover = null;
    drawOverlay();
  }
  function recentColors21487(){return [...new Set([...state.recentColors,...state.palette].map(c=>c.toUpperCase()))].slice(0,50);}
  function rememberColor21487(value){if(!/^#[0-9a-f]{6}$/i.test(value))return;const c=value.toUpperCase();state.recentColors=[c,...state.recentColors.filter(x=>x.toUpperCase()!==c)].slice(0,50);}
  function chooseColor21487(value,key='primary'){if(!/^#[0-9a-f]{6}$/i.test(value))return;state[key]=value;rememberColor21487(value);qs('#'+key+'Color').value=state[key];renderPalette();markDirty();}
  function renderPalette() {
    const p = qs("#palette");
    p.innerHTML = "";
    for (const color of recentColors21487()) {
      const b = document.createElement("button");
      b.className = "swatch";
      b.style.background = color;
      b.title = color;b.setAttribute("aria-label","Цвет "+color);b.classList.toggle("on",color.toLowerCase()===state.primary.toLowerCase());b.setAttribute("aria-pressed",String(color.toLowerCase()===state.primary.toLowerCase()));
      b.onclick = () => {
        chooseColor21487(color);
      };
      b.oncontextmenu = (e) => {
        e.preventDefault();
        chooseColor21487(color,"secondary");
      };
      p.append(b);
    }
  }
  function renderLayers() {
    const box = qs("#layersList");
    box.innerHTML = "";
    [...state.layers].reverse().forEach((l) => {
      const row = document.createElement("div");
      row.className = "layer-row" + (l.id === state.activeLayerId ? " active" : "");
      row.innerHTML = `<button class="mini eye" title="\u0412\u0438\u0434\u0438\u043C\u043E\u0441\u0442\u044C">${l.visible ? "\u25C9" : "\u25CB"}</button><button class="mini lock" title="\u0411\u043B\u043E\u043A\u0438\u0440\u043E\u0432\u043A\u0430">${l.locked ? "\u{1F512}" : "\u25C7"}</button><input value="${escapeHtml(l.name)}" aria-label="\u041D\u0430\u0437\u0432\u0430\u043D\u0438\u0435 \u0441\u043B\u043E\u044F">`;
      const thumb=document.createElement("canvas");thumb.width=thumb.height=48;thumb.className="pf-layer-thumb21483";row.prepend(thumb);
      const content=document.createElement("div");content.className="pf-layer-content21483";const nameInput=row.querySelector("input");content.append(nameInput);const meta=document.createElement("small");meta.className="pf-layer-meta21483";content.append(meta);row.insertBefore(content,row.querySelector(".eye"));
      row.dataset.layerId=l.id;
      nameInput.readOnly=true;nameInput.maxLength=64;nameInput.tabIndex=-1;
      const rename=document.createElement("button");rename.type="button";rename.className="mini rename21484";rename.title="Переименовать слой";rename.setAttribute("aria-label","Переименовать слой: "+l.name);rename.innerHTML=pfIcon("pencil");row.insertBefore(rename,row.querySelector(".eye"));
      rename.onclick=e=>{e.stopPropagation();state.activeLayerId=l.id;for(const rr of box.children)rr.classList.toggle("active",rr===row);syncLayerControls();markDirty();nameInput.readOnly=false;nameInput.tabIndex=0;nameInput.focus();nameInput.select();};
      const finishRename21484=(commit=true)=>{if(nameInput.readOnly)return;if(commit){const next=nameInput.value.trim().slice(0,64)||"Слой";if(next!==l.name){l.name=next;markDirty();updateStatus();}}nameInput.readOnly=true;nameInput.tabIndex=-1;nameInput.value=l.name;rename.setAttribute("aria-label","Переименовать слой: "+l.name);};
      nameInput.onblur=()=>finishRename21484();
      nameInput.onkeydown=e=>{if(e.key==="Enter"||e.key==="Escape"){e.preventDefault();e.stopPropagation();finishRename21484(e.key==="Enter");nameInput.blur();rename.focus();}};

      row.insertAdjacentHTML("beforeend", '<button class="mini more" type="button" title="Настройки слоя" aria-label="Настройки слоя">⋯</button>');
      row.onclick = (e) => {
        if (e.target.closest("button,input")) return;
        if(state.activeLayerId!==l.id){state.activeLayerId=l.id;markDirty();}
        renderLayers();
        syncLayerControls();
      };
      row.querySelector(".more").onclick = (e) => { e.stopPropagation(); openLayerSettings(l); };
      bindLayerReorder21484(row,box,l);
      row.addEventListener("contextmenu",e=>{e.preventDefault();if(e.pointerType==="mouse"&&!row.classList.contains("dragging21484"))openLayerSettings(l);});
      row.querySelector(".eye").setAttribute("aria-label","Видимость слоя: "+l.name);row.querySelector(".eye").setAttribute("aria-pressed",String(l.visible));
      row.querySelector(".lock").setAttribute("aria-label","Блокировка слоя: "+l.name);row.querySelector(".lock").setAttribute("aria-pressed",String(l.locked));
      row.querySelector(".eye").onclick = () => {
        l.visible = !l.visible;
        markDirty();
        renderLayers();
        render();
      };
      row.querySelector(".lock").onclick = () => {
        l.locked = !l.locked;
        markDirty();
        renderLayers();
        syncLayerControls();
      };
      const input = row.querySelector("input");
      input.onfocus=()=>{if(state.activeLayerId!==l.id){state.activeLayerId=l.id;for(const r of box.children)r.classList.toggle("active",r===row);syncLayerControls();markDirty();}};
      input.onchange = ()=>finishRename21484();
      box.append(row);
    });
    refreshLayerThumbs21483();syncLayerControls();for(const [i,row] of [...box.children].entries()){const l=[...state.layers].reverse()[i];row.querySelector(".eye").innerHTML=pfIcon(l.visible?"eye":"eyeoff");row.querySelector(".lock").innerHTML=pfIcon(l.locked?"lock":"unlock");}
  }
  function bindLayerReorder21484(row,box,layer){
    let gesture=null,suppressUntil=0;
    const panel=box.closest(".tab");
    const rows=()=>[...box.children].filter(x=>x!==row);
    const clearMarks=()=>{for(const x of box.children)x.classList.remove("drop-before21484","drop-after21484");};
    const locate=y=>{const others=rows();let target=others.findIndex(x=>{const b=x.getBoundingClientRect();return y<b.top+b.height/2;});if(target<0)target=others.length;clearMarks();if(others.length){const el=others[Math.min(target,others.length-1)];el.classList.add(target===others.length?"drop-after21484":"drop-before21484");}return target;};
    function frame(){
      if(!gesture?.drag)return;const b=panel.getBoundingClientRect(),y=gesture.y;const speed=y<b.top+32?-9:y>b.bottom-32?9:0;
      if(speed){panel.scrollTop+=speed;gesture.target=locate(y);}
      gesture.raf=requestAnimationFrame(frame);
    }
    const finish=(e,cancel=false)=>{
      if(!gesture||e.pointerId!==gesture.id)return;const g=gesture;gesture=null;clearTimeout(g.timer);cancelAnimationFrame(g.raf);clearMarks();row.classList.remove("dragging21484");box.classList.remove("reordering21484");
      if(g.drag||g.scroll){suppressUntil=performance.now()+700;}
      if(g.drag&&!cancel&&state.layers.includes(layer)&&row.isConnected){
        const ordered=[...state.layers].reverse().filter(v=>v!==layer);ordered.splice(Math.max(0,Math.min(ordered.length,g.target)),0,layer);
        const next=ordered.reverse(),before=structure();if(next.some((v,i)=>v!==state.layers[i])){state.layers=next;state.activeLayerId=layer.id;recordStructure("Перемещение слоя",before);markDirty();renderLayers();render();}
      }
    };
    row.addEventListener("click",e=>{if(performance.now()<suppressUntil){e.stopImmediatePropagation();e.preventDefault();}},{capture:true});
    row.addEventListener("pointerdown",e=>{
      if(gesture||e.button!==0||e.target.closest("button,input:not([readonly])")||!e.isPrimary)return;
      const g=gesture={id:e.pointerId,x:e.clientX,y:e.clientY,downY:e.clientY,lastY:e.clientY,drag:false,scroll:false,target:0,raf:0,touch:e.pointerType==="touch"};
      try{row.setPointerCapture(e.pointerId);}catch{}
      g.timer=setTimeout(()=>{if(gesture!==g||g.scroll||!row.isConnected)return;if(state.layers.length<2)return;g.drag=true;row.classList.add("dragging21484");box.classList.add("reordering21484");g.target=locate(g.y);g.raf=requestAnimationFrame(frame);},g.touch?380:180);
    });
    row.addEventListener("pointermove",e=>{
      const g=gesture;if(!g||e.pointerId!==g.id)return;const previous=g.lastY;g.y=e.clientY;g.lastY=g.y;
      if(!g.drag){if(g.scroll||Math.hypot(e.clientX-g.x,g.y-g.downY)>9){clearTimeout(g.timer);g.scroll=true;}if(g.scroll&&g.touch){panel.scrollTop+=previous-g.y;e.preventDefault();}}
      else{g.target=locate(g.y);e.preventDefault();}
    });
    row.addEventListener("pointerup",e=>finish(e));row.addEventListener("pointercancel",e=>finish(e,true));row.addEventListener("lostpointercapture",e=>finish(e,true));
  }
  function refreshLayerThumbs21483(){
    for(const row of qs("#layersList").children){const l=state.layers.find(v=>v.id===row.dataset.layerId);const cv=row.querySelector(".pf-layer-thumb21483");if(!l||!cv)continue;
      const ctx=cv.getContext("2d");ctx.clearRect(0,0,48,48);ctx.imageSmoothingEnabled=false;const k=Math.min(48/l.canvas.width,48/l.canvas.height),w=Math.max(1,Math.round(l.canvas.width*k)),h=Math.max(1,Math.round(l.canvas.height*k));ctx.drawImage(l.canvas,Math.floor((48-w)/2),Math.floor((48-h)/2),w,h);
      const d=ctx.getImageData(0,0,48,48).data;let empty=true;for(let i=3;i<d.length;i+=4)if(d[i]){empty=false;break;}
      // Downsampling can miss a lone opaque source pixel on a large texture.
      if(empty){const pixels=l.ctx.getImageData(0,0,l.canvas.width,l.canvas.height).data;for(let i=3;i<pixels.length;i+=4)if(pixels[i]){empty=false;break;}}
      row.querySelector(".pf-layer-meta21483").textContent=(empty?"Пустой":l.canvas.width+" × "+l.canvas.height)+(l.visible?"":" · скрыт")+(l.locked?" · замок":"");cv.title=empty?"Пустой слой":"Содержимое слоя";
    }
  }
  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[c]);
  }
  function syncLayerControls() {
    const l = activeLayer(state),i=state.layers.indexOf(l),below=state.layers[i-1];
    qs("#layerUpBtn").disabled=i>=state.layers.length-1;qs("#layerDownBtn").disabled=i<=0;qs("#mergeDownBtn").disabled=!below||below.locked||!below.visible||l.locked||!l.visible;qs("#deleteLayerBtn").disabled=state.layers.length<=1||l.locked;
    qs("#layerOpacity").value = String(Math.round(l.opacity * 100));
    qs("#layerOpacityOut").textContent = `${Math.round(l.opacity * 100)}%`;
    qs("#layerBlend").value = l.blend;syncBlend21485(qs("#layerBlend"));
    qs("#statusLayer").textContent = l.name;
  }
  const blendChoices21485=[["source-over","Обычный","Без смешивания"],["multiply","Умножение","Затемняет нижние слои"],["screen","Экран","Осветляет нижние слои"],["overlay","Перекрытие","Усиливает контраст"],["lighter","Сложение","Добавляет яркость"]];
  function syncBlend21485(select){
    const wrap=select?.parentElement;if(!wrap?.classList.contains("pf-blend21485"))return;
    const value=select.value,choice=blendChoices21485.find(x=>x[0]===value)||blendChoices21485[0];
    wrap.querySelector(".pf-blend-trigger21485 span").textContent=choice[1];
    for(const b of wrap.querySelectorAll("[data-blend21485]")){const on=b.dataset.blend21485===value;b.setAttribute("aria-checked",String(on));b.classList.toggle("selected",on);}
  }
  function bindBlend21485(select){
    if(!select||select.parentElement.classList.contains("pf-blend21485"))return;
    const wrap=document.createElement("div");wrap.className="pf-blend21485";select.before(wrap);wrap.append(select);
    select.hidden=true;select.tabIndex=-1;select.setAttribute("aria-hidden","true");
    const trigger=document.createElement("button");trigger.type="button";trigger.className="pf-blend-trigger21485";trigger.setAttribute("aria-expanded","false");trigger.setAttribute("aria-label","Режим наложения");trigger.innerHTML='<span></span><i aria-hidden="true">⌄</i>';wrap.append(trigger);
    const list=document.createElement("div");list.className="pf-blend-list21485";list.setAttribute("role","radiogroup");list.setAttribute("aria-label","Режим наложения");list.hidden=true;
    list.innerHTML=blendChoices21485.map(([v,n,desc])=>'<button type="button" role="radio" data-blend21485="'+v+'"><span><b>'+n+'</b><small>'+desc+'</small></span><i aria-hidden="true"></i></button>').join("");wrap.append(list);
    const close=()=>{list.hidden=true;trigger.setAttribute("aria-expanded","false");};trigger.onclick=()=>{if(!list.hidden)close();else{list.hidden=false;trigger.setAttribute("aria-expanded","true");requestAnimationFrame(()=>{if(!list.hidden&&list.isConnected)list.scrollIntoView({block:"nearest",inline:"nearest"});});}};
    for(const b of list.querySelectorAll("button"))b.onclick=()=>{select.value=b.dataset.blend21485;select.dispatchEvent(new Event("change",{bubbles:true}));syncBlend21485(select);close();trigger.focus({preventScroll:true});};
    wrap.addEventListener("keydown",e=>{if(e.key==="Escape"&&!list.hidden){e.preventDefault();e.stopPropagation();close();trigger.focus();}});
    select.addEventListener("change",()=>syncBlend21485(select));syncBlend21485(select);
  }
  document.addEventListener("pointerdown",e=>{for(const wrap of document.querySelectorAll(".pf-blend21485"))if(!wrap.contains(e.target)){wrap.querySelector(".pf-blend-list21485").hidden=true;wrap.querySelector(".pf-blend-trigger21485").setAttribute("aria-expanded","false");}},true);
  function openLayerSettings(layer) {
    state.activeLayerId=layer.id;
    const blends=[["source-over","Обычный"],["multiply","Multiply"],["screen","Screen"],["overlay","Overlay"],["lighter","Add"]];
    const body='<div class="pf-layer-settings"><label>Название слоя<input id="pfLayerName" type="text" maxlength="64" value="'+escapeHtml(layer.name)+'"></label><label>Непрозрачность <output id="pfLayerOpacityValue">'+Math.round(layer.opacity*100)+'%</output><input id="pfLayerOpacity" type="range" min="0" max="100" step="1" value="'+Math.round(layer.opacity*100)+'"></label><label>Режим наложения<select id="pfLayerBlend">'+blends.map(([v,n])=>'<option value="'+v+'" '+(layer.blend===v?'selected':'')+'>'+n+'</option>').join('')+'</select></label><div class="pf-layer-toggle-row"><label><input id="pfLayerVisible" type="checkbox" '+(layer.visible?'checked':'')+'> Видимый</label><label><input id="pfLayerLocked" type="checkbox" '+(layer.locked?'checked':'')+'> Заблокирован</label></div><div class="pf-layer-settings-note">Изменения применяются сразу и сохраняются автоматически.</div></div>';
    showModal("Настройки слоя",body,'<button id="pfLayerDone" class="accent">Готово</button>');
    const name=qs("#pfLayerName"),opacity=qs("#pfLayerOpacity"),opacityValue=qs("#pfLayerOpacityValue"),blend=qs("#pfLayerBlend"),visible=qs("#pfLayerVisible"),locked=qs("#pfLayerLocked");
    const apply=()=>{layer.name=name.value.trim()||"Слой";layer.opacity=Math.max(0,Math.min(1,Number(opacity.value)/100));layer.blend=blend.value;layer.visible=visible.checked;layer.locked=locked.checked;opacityValue.textContent=opacity.value+"%";markDirty();renderLayers();render();};
    for(const el of [name,opacity,blend,visible,locked])el.addEventListener(el===name||el===opacity?"input":"change",apply);
    bindBlend21485(blend);qs("#pfLayerDone").onclick=()=>{apply();closeModal();};
  }
  function drawToneBrushPreview(canvas = qs("#tonePreviewCanvas")) {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const w = canvas.width, h = canvas.height, size = state.brushSize, r = Math.floor(size / 2);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#252a32";
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) {
      if (((x / 8) + (y / 8)) % 2 === 0) { ctx.fillStyle = "#303741"; ctx.fillRect(x, y, 8, 8); }
    }
    const cell = Math.max(1, Math.floor(Math.min(w - 8, h - 8) / size));
    const span = size * cell, left = Math.floor((w - span) / 2), top = Math.floor((h - span) / 2);
    ctx.imageSmoothingEnabled = false;
    for (let iy = 0; iy < size; iy++) for (let ix = 0; ix < size; ix++) {
      const ox = ix - r, oy = iy - r;
      if (!brushContains(state, ox, oy)) continue;
      const delta = toneDelta(state, state.tool, ox, oy);
      const rgb = toneRgb(128, 128, 128, state.tool, delta);
      ctx.fillStyle = "rgb(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + ")";
      ctx.fillRect(left + ix * cell, top + iy * cell, cell, cell);
      if (cell > 1) { ctx.strokeStyle = "rgba(255,255,255,.18)"; ctx.lineWidth = 1; ctx.strokeRect(left + ix * cell + .5, top + iy * cell + .5, cell - 1, cell - 1); }
    }
  }
  function syncTonePanel() {
    const panel = qs("#toneControls");
    if (!panel) return;
    const active = state.tool === "lighten" || state.tool === "darken";
    panel.hidden = !active;
    if (!active) { tonePanelCache = ""; return; }
    const signature = [state.tool, state.toneStrength, state.toneSoftness, state.toneAccumulate, state.brushSize, state.brushShape].join("|");
    if (signature === tonePanelCache) return;
    tonePanelCache = signature;
    const dark = state.tool === "darken", delta = toneDelta(state, state.tool, 0, 0);
    const sign = dark ? "−" : "+";
    const strengthRange = qs("#toneStrengthRange"), strengthNumber = qs("#toneStrengthNumber");
    const softnessRange = qs("#toneSoftnessRange"), softnessNumber = qs("#toneSoftnessNumber");
    qs("#toneTitle").textContent = dark ? "Настройки тени" : "Настройки осветления";
    qs("#toneDeltaBadge").textContent = Math.round(delta/255*100) + "%";
    strengthRange.value = strengthNumber.value = String(state.toneStrength);
    softnessRange.value = softnessNumber.value = String(state.toneSoftness);
    qs("#toneAccumulate").checked = state.toneAccumulate;
    const rgb = toneRgb(128, 128, 128, state.tool, delta);
    const hex = "#" + rgb.map(v => Math.round(v).toString(16).padStart(2, "0")).join("").toUpperCase();
    qs("#tonePreviewText").textContent = "#808080 → " + hex + " · " + Math.round(delta/255*100) + "%";
    qs("#toneSoftnessHint").textContent = state.brushSize <= 2
      ? "При кисти 1–2 px мягкость не влияет на края."
      : "Мягкость края: " + state.toneSoftness + "% · " + (state.brushShape === "circle" ? "круглая" : "квадратная") + " кисть";
    drawToneBrushPreview();
  }
  function updateStatus() {
    const toolNames = { pencil: "\u041A\u0430\u0440\u0430\u043D\u0434\u0430\u0448", eraser: "\u041B\u0430\u0441\u0442\u0438\u043A", fill: "\u0417\u0430\u043B\u0438\u0432\u043A\u0430", picker: "\u041F\u0438\u043F\u0435\u0442\u043A\u0430", line: "\u041B\u0438\u043D\u0438\u044F", rect: "\u0420\u0430\u043C\u043A\u0430", ellipse: "\u042D\u043B\u043B\u0438\u043F\u0441", select: "\u0412\u044B\u0434\u0435\u043B\u0435\u043D\u0438\u0435", move: "\u041F\u0435\u0440\u0435\u043C\u0435\u0449\u0435\u043D\u0438\u0435", lighten: "\u041E\u0441\u0432\u0435\u0442\u043B\u0435\u043D\u0438\u0435", darken: "\u0417\u0430\u0442\u0435\u043C\u043D\u0435\u043D\u0438\u0435", noise: "\u0417\u0435\u0440\u043D\u043E" };
    toolNames.smooth="Сглаживание";
    const toneStatus = state.tool === "lighten" || state.tool === "darken" ? " \xB7 " + state.toneStrength + "%" : "";
    syncToolSelection21496();
    qs("#statusTool").textContent = toolNames[state.tool] + " \xB7 " + state.brushSize + " px" + toneStatus;
    qs("#canvasDims").textContent=state.width+" × "+state.height;
    qs("#statusCanvas").textContent = `${state.width}\xD7${state.height}${state.selection ? ` \xB7 \u0432\u044B\u0434\u0435\u043B\u0435\u043D\u0438\u0435 ${state.selection.w}\xD7${state.selection.h}` : ""}`;
    qs("#statusLayer").textContent = activeLayer(state).name;
    qs("#statusHistory").textContent = `\u0418\u0441\u0442\u043E\u0440\u0438\u044F ${(history.usedBytes / 1024 / 1024).toFixed(1)} MB`;
    qs("#undoBtn").toggleAttribute("disabled", !history.canUndo);
    qs("#redoBtn").toggleAttribute("disabled", !history.canRedo);refreshQuick();syncTonePanel();
  }
  function renderTilePreview(src=composite(state)) {
    const c = qs("#tilePreview"), x = c.getContext("2d");
    x.clearRect(0, 0, c.width, c.height);
    const cell = c.width / 3;
    x.imageSmoothingEnabled = false;
    for (let y = 0; y < 3; y++) for (let xx = 0; xx < 3; xx++) x.drawImage(src, xx * cell, y * cell, cell, cell);
  }
  function validateTexture(src=composite(state)) {
    const d = src.getContext("2d").getImageData(0, 0, state.width, state.height).data;
    let colors = /* @__PURE__ */ new Set(), semi = 0, opaque = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      opaque++;
      if (d[i + 3] !== 255) semi++;
      colors.add(`${d[i]},${d[i + 1]},${d[i + 2]},${d[i + 3]}`);
    }
    const power = (n) => (n & n - 1) === 0;
    const items = [power(state.width) && power(state.height) ? `<span class="ok">\u2713 \u0420\u0430\u0437\u043C\u0435\u0440 \u0441\u0442\u0435\u043F\u0435\u043D\u0438 2</span>` : `<span class="warn">! \u041D\u0435\u0441\u0442\u0430\u043D\u0434\u0430\u0440\u0442\u043D\u044B\u0439 \u0440\u0430\u0437\u043C\u0435\u0440</span>`, semi ? `<span class="warn">! \u041F\u043E\u043B\u0443\u043F\u0440\u043E\u0437\u0440\u0430\u0447\u043D\u044B\u0445 \u043F\u0438\u043A\u0441\u0435\u043B\u0435\u0439: ${semi}</span>` : `<span class="ok">\u2713 Alpha \u0447\u0438\u0441\u0442\u044B\u0439</span>`, `\u0426\u0432\u0435\u0442\u043E\u0432: ${colors.size} \xB7 \u043D\u0435\u043F\u0440\u043E\u0437\u0440\u0430\u0447\u043D\u044B\u0445: ${opaque}`];
    qs("#validator").innerHTML = items.join("<br>");
  }
  async function replaceState(next) {
    window.clearTimeout(autosaveTimer);moveSession21486=null;moveArmed21486=false;state = next;toneTouched=null;toneHover=null;tonePanelCache="";togglePan(false);
    history.clear();
    qs("#projectName").value = state.projectName;
    qs("#primaryColor").value = state.primary;
    qs("#secondaryColor").value = state.secondary;
    qs("#gridToggle").checked = state.grid;
    qs("#majorGrid").value = String(state.majorGrid);
    qs("#symmetry").value = state.symmetry;
    qs("#wrapX").checked = state.wrapX;
    qs("#wrapY").checked = state.wrapY;
    qs("#brushSize").value=state.brushSize;qs("#brushSizeOut").textContent=state.brushSize+" px";qs("#brushShape").value=state.brushShape;qsa(".tool").forEach(b=>b.classList.toggle("active",b.dataset.tool===state.tool));
    setupCanvas();
    autosaveTimer=window.setTimeout(autosave,600);
    qs("#saveState").textContent = "\u041F\u0440\u043E\u0435\u043A\u0442 \u043E\u0442\u043A\u0440\u044B\u0442";
    qs("#saveState").className = "save-state saved";
  }
  function newProjectDialog() {
    const sizes=[[16,16,"Предмет / блок"],[32,32,"Текстура HD"],[64,64,"Скин Java"],[64,32,"Скин Legacy"],[128,128,"Текстура HD"],[256,256,"Текстура HD"],[512,512,"Большой холст"]];
    showModal("Новый проект",'<div class="pf-new-sizes21485">'+sizes.map(([w,h,n])=>'<button data-size="'+w+','+h+'"><b>'+w+' × '+h+'</b><small>'+n+'</small></button>').join('')+'<button id="customSize"><b>Свой размер</b><small>1–512 px</small></button></div>','<button id="modalCancel">Отмена</button>');
    qs("#modalCancel").onclick = closeModal;
    qsa("[data-size]").forEach((b) => b.onclick = () => {
      const [w, h] = b.dataset.size.split(",").map(Number);
      createNew(w, h);
    });
    qs("#customSize").onclick = () => {
      showModal("\u0421\u0432\u043E\u0439 \u0440\u0430\u0437\u043C\u0435\u0440", `<div class="modal-form"><label>\u0428\u0438\u0440\u0438\u043D\u0430 <input id="newW" type="number" min="1" max="512" value="16"></label><label>\u0412\u044B\u0441\u043E\u0442\u0430 <input id="newH" type="number" min="1" max="512" value="16"></label></div>`, `<button id="modalCancel">\u041E\u0442\u043C\u0435\u043D\u0430</button><button id="createCustom" class="accent">\u0421\u043E\u0437\u0434\u0430\u0442\u044C</button>`);
      qs("#modalCancel").onclick = closeModal;
      qs("#createCustom").onclick = () => createNew(Number(qs("#newW").value), Number(qs("#newH").value));
    };
  }
  function createNew(w, h) {
    w = Math.max(1, Math.min(512, Math.round(Number(w)||16)));
    h = Math.max(1, Math.min(512, Math.round(Number(h)||16)));
    const go = async () => {
      closeModal();
      await replaceState(createState(w, h));
      toast(`\u0421\u043E\u0437\u0434\u0430\u043D \u0445\u043E\u043B\u0441\u0442 ${w}\xD7${h}`);
    };
    state.dirty ? confirmDialog("\u041D\u0435\u0441\u043E\u0445\u0440\u0430\u043D\u0451\u043D\u043D\u044B\u0435 \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u044F", "\u0422\u0435\u043A\u0443\u0449\u0438\u0439 \u043F\u0440\u043E\u0435\u043A\u0442 \u043D\u0435 \u0441\u043E\u0445\u0440\u0430\u043D\u0451\u043D \u0432 \u0440\u0435\u0434\u0430\u043A\u0442\u0438\u0440\u0443\u0435\u043C\u043E\u043C \u0444\u043E\u0440\u043C\u0430\u0442\u0435.", go, "\u0421\u043E\u0437\u0434\u0430\u0442\u044C \u043D\u043E\u0432\u044B\u0439") : go();
  }
  function makeGalleryThumbnailFromCanvas(source) {
    const max = 128, scale = Math.min(max / source.width, max / source.height, 1);
    const out = document.createElement("canvas");
    out.width = Math.max(1, Math.round(source.width * scale));
    out.height = Math.max(1, Math.round(source.height * scale));
    const x = out.getContext("2d");
    x.imageSmoothingEnabled = false;
    x.drawImage(source, 0, 0, out.width, out.height);
    return out.toDataURL("image/png");
  }
  function makeGalleryThumbnail(state2) {
    return makeGalleryThumbnailFromCanvas(composite(state2));
  }
  async function galleryProjectCanvas(file) {
    if (!file || !Array.isArray(file.layers)) throw new Error("Проект не найден");
    const c = document.createElement("canvas");
    c.width = file.width; c.height = file.height;
    const x = c.getContext("2d");
    x.imageSmoothingEnabled = false;
    for (const layer of file.layers) {
      if (layer.visible === false) continue;
      const img = await loadImage(layer.dataUrl);
      x.save();
      x.globalAlpha = Math.max(0, Math.min(1, Number.isFinite(layer.opacity) ? layer.opacity : 1));
      x.globalCompositeOperation = ["source-over","multiply","screen","overlay","lighter"].includes(layer.blend) ? layer.blend : "source-over";
      x.drawImage(img, 0, 0);
      x.restore();
    }
    return c;
  }
  async function exportGalleryPng(id,back) {
    try {
      const file=await getProject(id);
      if(!file)throw Error("Проект не найден");
      const w=file.width,h=file.height,long=Math.max(w,h);
      if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||long>512)throw Error("Некорректный размер проекта");
      const sizes=[[w,h,"Исходный размер"],...[16,32,64,128,256,512,1024,2048,4096].filter(n=>n>long).map(n=>[Math.max(1,Math.round(w*n/long)),Math.max(1,Math.round(h*n/long)),n===4096?"4K":n===2048?"2K":""])];
      let chosen=0,busy=false;
      showModal("Экспорт изображения",'<div class="pf-gallery-export21485"><p class="pf-export-name21485">'+escapeHtml(file.name||"Текстура")+'</p>'+imageExportControls21489()+'<div class="pf-png-grid21485" role="radiogroup" aria-label="Размер изображения">'+sizes.map(([W,H,n],i)=>'<button type="button" role="radio" aria-checked="'+(i===0)+'" data-png-size21485="'+i+'"><b>'+W+' × '+H+'</b>'+(n?'<small>'+n+'</small>':'')+'</button>').join("")+'</div><p class="pf-export-note21485">Без сглаживания · пропорции сохраняются</p></div>','<button id="galleryPngBack">Назад</button><button id="galleryPngSave" class="accent">Скачать PNG</button>');
      const getSettings=bindImageFormat21489(qs("#galleryPngSave"));qs("#galleryPngBack").onclick=back;
      qs("#modalClose").onclick=back;
      for(const b of qsa("[data-png-size21485]")){if(Math.max(...sizes[Number(b.dataset.pngSize21485)].slice(0,2))>1920){b.classList.add("pf-lite-locked");b.insertAdjacentHTML("afterbegin",'<img src="../lite/pro-lock.svg" alt="" class="pf-lite-lock">');}b.onclick=()=>{const i=Number(b.dataset.pngSize21485);if(Math.max(...sizes[i].slice(0,2))>1920){liteNotice21500();return;}chosen=i;for(const v of qsa("[data-png-size21485]"))v.setAttribute("aria-checked",String(v===b));};}
      qs("#galleryPngSave").onclick=async()=>{
        if(busy)return;busy=true;const button=qs("#galleryPngSave");button.disabled=true;button.textContent="Сохранение…";
        try{
          const settings=getSettings(),source=await galleryProjectCanvas(file),[W,H]=sizes[chosen];
          const blob=await imageBlob21489(source,W,H,settings);await downloadBlob(blob,imageExportName21489(file.name,W,H,settings.format));
          if(button.isConnected){await back();toast("Изображение подготовлено для сохранения на устройство");}
        }catch(e){if(button.isConnected){button.disabled=false;button.textContent="Скачать "+imageFormats21489[getSettings().format].label;toast(e.message||"Не удалось экспортировать изображение","error");}}finally{busy=false;}
      };
    }catch(e){toast(e.message||"Не удалось открыть экспорт изображения","error");}
  }
  async function exportGalleryProject(id) {
    try {
      const file = await getProject(id);
      if (!file) throw new Error("Проект не найден");
      const blob = new Blob([JSON.stringify(file, null, 2)], { type: "application/json" });
      await downloadBlob(blob, sanitizeName(file.name) + ".pforge.json");
      toast("Редактируемый проект подготовлен для сохранения");
    } catch (e) { toast(e.message || "Не удалось экспортировать проект", "error"); }
  }
  async function saveToGallery() {
    try {
      state.projectName = qs("#projectName").value.trim() || "Без названия";
      const project=state,rev=state.changeRev||0,file = await serialize(project);
      file.thumbnail = makeGalleryThumbnail(project);
      await saveProject(file);
      if(state===project&&(state.changeRev||0)===rev)markProjectSaved();
      toast("Сохранено в галерею на этом устройстве");
    } catch (e) {
      toast("Не удалось сохранить: " + (e.message || "ошибка хранилища"), "error");
    }
  }
  async function galleryDialog(view={}) {
    let projects = await listProjects();
    let query = view.query||"", sort = view.sort||"new", menuId = null, hydrating = false;
    showModal("Мои работы",
      '<div class="pf-gallery"><div class="pf-gallery-controls">' +
      '<label class="pf-gallery-search"><span aria-hidden="true">⌕</span><input id="gallerySearch" type="search" placeholder="Найти текстуру или проект" autocomplete="off"></label>' +
      '<select id="gallerySort" aria-label="Сортировка"><option value="new">Сначала новые</option><option value="old">Сначала старые</option><option value="name">По названию</option></select>' +
      '</div><div id="galleryCount" class="pf-gallery-count"></div><div id="galleryList" class="pf-gallery-scroll"></div></div>',
      '<span class="pf-gallery-local">Локально · без облачной загрузки</span><button id="galleryClose" class="accent">Готово</button>');
    qs("#modalBackdrop").classList.add("gallery-open");
    qs(".modal").classList.add("gallery-modal");
    qs("#galleryClose").onclick = closeModal;
    function dismissMenu(){if(menuId===null)return;menuId=null;qs(".pf-gallery-card-menu")?.remove();for(const b of qsa("[data-gallery-menu]"))b.setAttribute("aria-expanded","false");}
    qs(".modal").onpointerdown=e=>{if(!e.target.closest(".pf-gallery-card-menu,[data-gallery-menu]"))dismissMenu();};
    qs(".modal").onkeydown=e=>{if(e.key==="Escape"&&menuId!==null){e.preventDefault();e.stopPropagation();dismissMenu();}};
    async function hydrateThumbnails() {
      if (hydrating) return;
      hydrating = true;
      try {
        const missing = projects.filter(p => !p.thumbnail).slice(0, 12);
        for (const meta of missing) {
          try {
            const file = await getProject(meta.id);
            if (!file || !Array.isArray(file.layers)) continue;
            const source = await galleryProjectCanvas(file);
            file.thumbnail = makeGalleryThumbnailFromCanvas(source);
            await saveProject(file);
            meta.thumbnail = file.thumbnail;
            const target = qs('[data-gallery-thumb="' + meta.id + '"]');
            if (target) {
              if (target.tagName === "IMG") target.src = file.thumbnail;
              else {
                const img = document.createElement("img");
                img.dataset.galleryThumb = meta.id; img.src = file.thumbnail; img.alt = ""; img.loading = "lazy";
                target.replaceWith(img);
              }
            }
          } catch (e) { /* Keep fallback if an older project is damaged. */ }
        }
      } finally { hydrating = false; }
    }
    function render() {
      const q = query.trim().toLocaleLowerCase("ru");
      const filtered = projects.filter(p => String(p.name || "").toLocaleLowerCase("ru").includes(q));
      filtered.sort((a,b) => sort === "name" ? String(a.name).localeCompare(String(b.name),"ru") : sort === "old" ? String(a.updatedAt || a.createdAt).localeCompare(String(b.updatedAt || b.createdAt)) : String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt)));
      const plural = new Intl.PluralRules("ru").select(projects.length);
      const word = plural === "one" ? "\u0440\u0430\u0431\u043e\u0442\u0430" : plural === "few" ? "\u0440\u0430\u0431\u043e\u0442\u044b" : "\u0440\u0430\u0431\u043e\u0442";
      qs("#galleryCount").textContent = filtered.length + " из " + projects.length + " " + word;
      if (!filtered.length) {
        const heading = projects.length ? "Ничего не найдено" : "Здесь будут твои текстуры";
        const detail = projects.length ? "Измени поисковый запрос." : "Сохраняй рисунки сюда, чтобы продолжать редактирование позже. Черновики автоматически сохраняются отдельно.";
        qs("#galleryList").innerHTML = '<div class="pf-gallery-empty"><div class="pf-gallery-empty-icon">▧</div><b>' + heading + '</b><p>' + detail + '</p>' + (projects.length ? '' : '<button id="gallerySaveCurrent" class="accent">Сохранить текущую работу</button>') + '</div>';
        const save = qs("#gallerySaveCurrent");
        if (save) save.onclick = async () => { await saveToGallery(); projects = await listProjects(); render(); };
        return;
      }
      const cards = filtered.map(p => {
        const image = p.thumbnail || (p.layers || []).find(l => l.visible !== false)?.dataUrl || (p.layers || [])[0]?.dataUrl || "";
        const date = p.updatedAt || p.createdAt;
        const stamp = date && !Number.isNaN(Date.parse(date)) ? new Date(date).toLocaleDateString("ru-RU",{day:"numeric",month:"short",year:"numeric"}) : "Дата неизвестна";
        const menu = menuId === p.id ? '<div class="pf-gallery-card-menu">' +
          '<button data-gallery-action="png" data-id="' + p.id + '">Скачать изображение</button>' +
          '<button data-gallery-action="project" data-id="' + p.id + '">Скачать проект</button>' +
          '<button data-gallery-action="duplicate" data-id="' + p.id + '">Дублировать</button>' +
          '<button data-gallery-action="rename" data-id="' + p.id + '">Переименовать</button>' +
          '<button data-gallery-action="delete" data-id="' + p.id + '" class="danger">Удалить</button></div>' : '';
        return '<article class="pf-gallery-card">' +
          '<button class="pf-gallery-preview" data-gallery-action="open" data-id="' + p.id + '" aria-label="Открыть ' + escapeHtml(p.name || "") + '">' +
          (image ? '<img data-gallery-thumb="' + p.id + '" src="' + image + '" alt="" loading="lazy">' : '<span class="pf-gallery-no-preview" data-gallery-thumb="' + p.id + '">Preview</span>') +
          '<span class="pf-gallery-dim">' + p.width + ' × ' + p.height + '</span></button>' +
          '<div class="pf-gallery-meta"><div><b>' + escapeHtml(p.name || "Без названия") + '</b><small>' + p.width + ' × ' + p.height + ' px · ' + stamp + '</small></div>' +
          '<button class="pf-gallery-more" data-gallery-menu="' + p.id + '" aria-label="Действия с проектом" aria-expanded="' + String(menuId===p.id) + '">⋯</button></div>' +
          '<div class="pf-gallery-actions"><button data-gallery-action="open" data-id="' + p.id + '" class="pf-gallery-open">Открыть</button><button data-gallery-action="png" data-id="' + p.id + '" aria-label="Экспорт изображения" title="Экспорт изображения">Экспорт</button></div>' + menu + '</article>';
      }).join("");
      qs("#galleryList").innerHTML = '<div class="pf-gallery-grid">' + cards + '</div>';
      qsa("[data-gallery-menu]").forEach(b => b.onclick = () => { menuId = menuId === b.dataset.galleryMenu ? null : b.dataset.galleryMenu; render(); });
      qsa("[data-gallery-action]").forEach(b => b.onclick = async () => {
        const id = b.dataset.id, action = b.dataset.galleryAction,scroll=qs("#galleryList").scrollTop;dismissMenu();
        if (action === "open") {
          const open = async () => {
            const file = await getProject(id);
            if (!file) { toast("Проект больше не найден", "error"); return; }
            closeModal();
            await replaceState(await deserialize(file));
            toast("Проект открыт");
          };
          if (state.dirty) confirmDialog("Несохранённые изменения", "Открытие другой работы заменит текущий холст. Черновик останется в автосохранении.", () => void open(), "Открыть");
          else void open();
        } else if (action === "png") {
          await exportGalleryPng(id,()=>galleryDialog({query,sort,scroll}));
        } else if (action === "project") {
          await exportGalleryProject(id);
        } else if (action === "duplicate") {
          try {
            const file = await getProject(id);
            if (!file) throw new Error("Проект не найден");
            const now = new Date().toISOString();
            const copy = { ...file, id: uid("project"), name: (file.name || "Текстура") + " — копия", createdAt: now, updatedAt: now };
            await saveProject(copy);
            projects = await listProjects(); menuId = null; render(); toast("Копия добавлена в галерею");
          } catch (e) { toast(e.message || "Не удалось дублировать проект", "error"); }
        } else if (action === "rename") {
          const file = await getProject(id);
          if (!file) { toast("Проект не найден", "error"); return; }
          showModal("Переименовать работу", '<div class="modal-form"><label>Название <input id="galleryRename" maxlength="80" value="' + escapeHtml(file.name || "") + '"></label></div>',
            '<button id="galleryRenameCancel">Отмена</button><button id="galleryRenameApply" class="accent">Сохранить</button>');
          qs("#galleryRenameCancel").onclick = () => { closeModal(); void galleryDialog(); };
          qs("#galleryRenameApply").onclick = async () => {
            const nextName = qs("#galleryRename").value.trim();
            if (!nextName) { toast("Введите название", "warn"); return; }
            file.name = nextName; file.updatedAt = new Date().toISOString();
            await saveProject(file); closeModal(); toast("Название обновлено"); void galleryDialog();
          };
        } else if (action === "delete") {
          confirmDialog("Удалить работу?", "Работа будет удалена только из локальной галереи. Это действие нельзя отменить.", async () => {
            try { await deleteProject(id); closeModal(); toast("Работа удалена"); void galleryDialog(); }
            catch (e) { toast(e.message || "Не удалось удалить работу", "error"); }
          }, "Удалить");
        }
      });
    }
    qs("#gallerySearch").value=query;qs("#gallerySort").value=sort;
    qs("#gallerySearch").oninput = e => { dismissMenu();query = e.target.value; render(); void hydrateThumbnails(); };
    qs("#gallerySort").onchange = e => { dismissMenu();sort = e.target.value; render(); void hydrateThumbnails(); };
    qs("#galleryList").onscroll = () => { dismissMenu();const el = qs("#galleryList"); if (el.scrollTop + el.clientHeight >= el.scrollHeight - 160) void hydrateThumbnails(); };
    render();qs("#galleryList").scrollTop=view.scroll||0;
    void hydrateThumbnails();
  }
  const imageFormats21489={png:{label:'PNG',mime:'image/png',ext:'png'},webp:{label:'WebP',mime:'image/webp',ext:'webp'},jpeg:{label:'JPEG',mime:'image/jpeg',ext:'jpg'}};
  function imageExportControls21489(){
    return '<div class="pf-image-export89"><label class="pf-image-format-label89">Формат</label><div class="pf-segments86" role="group" aria-label="Формат изображения">'+Object.entries(imageFormats21489).map(([v,f])=>'<button type="button" data-image-format89="'+v+'" aria-pressed="'+(v==='png')+'">'+f.label+'</button>').join('')+'</div><label id="pfImageQualityRow89" class="pf-slider86" hidden>Качество <input id="pfImageQuality89" type="range" min="10" max="100" value="100"><output id="pfImageQualityOut89">100%</output></label><label id="pfImageBgRow89" class="pf-image-bg89" hidden>Фон JPEG <input type="color" id="pfImageBg89" value="#ffffff" aria-label="Цвет фона JPEG"></label><p class="pf-help86" id="pfImageFormatNote89"></p></div>';
  }
  function bindImageFormat21489(button,update=()=>{}){
    let format='png';
    const sync=()=>{for(const b of qsa('[data-image-format89]'))b.setAttribute('aria-pressed',String(b.dataset.imageFormat89===format));qs('#pfImageQualityRow89').hidden=format==='png';qs('#pfImageBgRow89').hidden=format!=='jpeg';qs('#pfImageQualityOut89').textContent=qs('#pfImageQuality89').value+'%';qs('#pfImageFormatNote89').textContent=format==='png'?'Без потерь · прозрачность сохраняется':format==='webp'?'Сжатие · прозрачность сохраняется':'Сжатие · прозрачность заменяется выбранным фоном';button.textContent='Скачать '+imageFormats21489[format].label;update(format);};
    for(const b of qsa('[data-image-format89]'))b.onclick=()=>{format=b.dataset.imageFormat89;sync();};qs('#pfImageQuality89').oninput=sync;sync();
    return ()=>({format,quality:+qs('#pfImageQuality89').value/100,background:qs('#pfImageBg89').value});
  }
  function imageBlob21489(source,w,h,settings){
    const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.imageSmoothingEnabled=false;
    const f=imageFormats21489[settings.format];if(!f)throw Error('Неизвестный формат');
    if(settings.format==='jpeg'){x.fillStyle=settings.background;x.fillRect(0,0,w,h);}x.drawImage(source,0,0,w,h);
    return new Promise((resolve,reject)=>c.toBlob(blob=>{if(!blob||blob.type!==f.mime)reject(Error('Устройство не поддерживает '+f.label+' — выберите PNG'));else resolve(blob);},f.mime,settings.quality));
  }
  function imageExportName21489(name,w,h,format){return sanitizeName(String(name).trim().replace(/\.(png|jpe?g|webp)$/i,''))+'_'+w+'x'+h+'.'+imageFormats21489[format].ext;}
  function exportDialog() {
    showModal("Экспорт изображения", `<div class="modal-form">${imageExportControls21489()}<label>\u041E\u0431\u043B\u0430\u0441\u0442\u044C <select id="exportScope"><option value="all">\u0412\u0435\u0441\u044C \u0445\u043E\u043B\u0441\u0442</option><option value="layer">\u0410\u043A\u0442\u0438\u0432\u043D\u044B\u0439 \u0441\u043B\u043E\u0439 \u043A\u0430\u043A \u043E\u0442\u043E\u0431\u0440\u0430\u0436\u0430\u0435\u0442\u0441\u044F</option><option value="rawLayer">\u0418\u0441\u0445\u043E\u0434\u043D\u044B\u0435 \u043F\u0438\u043A\u0441\u0435\u043B\u0438 \u0441\u043B\u043E\u044F</option><option value="selection">\u0412\u044B\u0434\u0435\u043B\u0435\u043D\u0438\u0435</option></select></label><label>\u041C\u0430\u0441\u0448\u0442\u0430\u0431 <select id="exportScale"><option>1</option><option>2</option><option>4</option><option>8</option><option>16</option></select></label><div class="pf-lite-quality"><button type="button" class="pf-lite-locked" data-lite-pro><img src="../lite/pro-lock.svg" alt="">2K</button><button type="button" class="pf-lite-locked" data-lite-pro><img src="../lite/pro-lock.svg" alt="">4K</button></div><div id="pfExportSize21481" class="pf-export-size21481" aria-live="polite"></div><label>\u0418\u043C\u044F <input id="exportName" value="${sanitizeName(state.projectName)}"></label></div>`, `<button id="modalCancel">\u041E\u0442\u043C\u0435\u043D\u0430</button><button id="doExport" class="accent">\u0421\u043A\u0430\u0447\u0430\u0442\u044C PNG</button>`);
    qs("#modalCancel").onclick = closeModal;
    const scope=qs("#exportScope"),scale=qs("#exportScale");let format="png";
    const update=()=>{const sel=scope.value==="selection"&&state.selection,w=sel?sel.w:state.width,h=sel?sel.h:state.height;for(const opt of scale.options){opt.setAttribute("value",opt.value);const [W,H]=exportDimensions21481(w,h,opt.value);opt.disabled=opt.value.startsWith("hd")||Math.max(W,H)>1920;opt.textContent=(opt.value.startsWith("hd")?(opt.value==="hd2048"?"2K":"4K"):"×"+opt.value)+" · "+W+" × "+H;}if(scale.selectedOptions[0]?.disabled)scale.value="1";const [W,H]=exportDimensions21481(w,h,scale.value);qs("#pfExportSize21481").textContent=W+" × "+H+" px · "+imageFormats21489[format].label+" · без сглаживания";};scale.onchange=update;
    scope.querySelector('option[value="selection"]').disabled=!state.selection;scope.onchange=update;update();
    const settings=bindImageFormat21489(qs("#doExport"),v=>{format=v;update();});qs("#doExport").onclick = () => void exportPng(settings());
  }
  function exportDimensions21481(w,h,value){const n=value==='hd2048'?2048:value==='hd4096'?4096:null,k=n?n/Math.max(w,h):Number(value);return [Math.max(1,Math.round(w*k)),Math.max(1,Math.round(h*k))];}
  function exportSource(scope) {
    if (scope === "selection") {
      if (!state.selection) throw new Error("\u0421\u043D\u0430\u0447\u0430\u043B\u0430 \u0441\u043E\u0437\u0434\u0430\u0439\u0442\u0435 \u0432\u044B\u0434\u0435\u043B\u0435\u043D\u0438\u0435");
      const s = state.selection, c = document.createElement("canvas");
      c.width = s.w;
      c.height = s.h;
      const x=c.getContext("2d");x.drawImage(composite(state),s.x,s.y,s.w,s.h,0,0,s.w,s.h);if(s.mask)x.putImageData(maskImage21486(x.getImageData(0,0,s.w,s.h),s),0,0);
      return c;
    }
    if (scope === "rawLayer") {
      return activeLayer(state).canvas;
    }
    if (scope === "layer") {
      const l = activeLayer(state);
      if (!l.visible && !confirm("\u0410\u043A\u0442\u0438\u0432\u043D\u044B\u0439 \u0441\u043B\u043E\u0439 \u0441\u043A\u0440\u044B\u0442. \u042D\u043A\u0441\u043F\u043E\u0440\u0442\u0438\u0440\u043E\u0432\u0430\u0442\u044C \u0435\u0433\u043E?")) throw new Error("\u042D\u043A\u0441\u043F\u043E\u0440\u0442 \u043E\u0442\u043C\u0435\u043D\u0451\u043D");
      const c = document.createElement("canvas");
      c.width = state.width;
      c.height = state.height;
      const x = c.getContext("2d");
      x.globalAlpha = l.opacity;
      x.globalCompositeOperation = l.blend;
      x.drawImage(l.canvas, 0, 0);
      return c;
    }
    return composite(state);
  }
  async function exportPng(settings) {
    const button=qs('#doExport');if(button.disabled)return;button.disabled=true;
    try {
      const scope=qs('#exportScope').value,scale=qs('#exportScale').value,name=qs('#exportName').value,src=exportSource(scope);
      const [W,H]=exportDimensions21481(src.width,src.height,scale);if(scale.startsWith("hd")||Math.max(W,H)>1920){liteNotice21500();return;}
      if(!["1","2","4","8","16","hd2048","hd4096"].includes(scale)||W>8192||H>8192||W*H>16777216)throw Error('Слишком большой размер. Выберите меньший масштаб.');
      const blob=await imageBlob21489(src,W,H,settings);
      await downloadBlob(blob,imageExportName21489(name,W,H,settings.format));
      if(button.isConnected){closeModal();markExported(imageFormats21489[settings.format].label);toast('Изображение экспортировано');}
    }catch(e){if(button.isConnected){button.disabled=false;toast(e.message,'error');}}
  }
  function canvasBlob(c) {
    return new Promise((resolve, reject) => c.toBlob((b) => b ? resolve(b) : reject(new Error("\u0411\u0440\u0430\u0443\u0437\u0435\u0440 \u043D\u0435 \u0441\u043E\u0437\u0434\u0430\u043B PNG")), "image/png"));
  }
  async function downloadBlob(blob, name) {
    if(embedded)return rpc("export",{blob,name});
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1e3);
    return {native:false,name};
  }
  async function importImage(file) {
    liteNotice21500();return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 30 * 1024 * 1024) {
      toast("\u041F\u043E\u0434\u0434\u0435\u0440\u0436\u0438\u0432\u0430\u044E\u0442\u0441\u044F PNG/JPEG/WEBP \u0434\u043E 30 MB", "error");
      return;
    }
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImage(url);
      if (img.width * img.height > 16e6) throw new Error("\u0418\u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u0438\u0435 \u0441\u043B\u0438\u0448\u043A\u043E\u043C \u0431\u043E\u043B\u044C\u0448\u043E\u0435");
      showModal("\u0418\u043C\u043F\u043E\u0440\u0442 \u0438\u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u0438\u044F", `<p>${escapeHtml(file.name)} \xB7 ${img.width}\xD7${img.height}</p><div class="modal-grid"><button id="importNew">\u041D\u043E\u0432\u044B\u0439 \u043F\u0440\u043E\u0435\u043A\u0442</button><button id="importLayer">\u041D\u043E\u0432\u044B\u043C \u0441\u043B\u043E\u0435\u043C</button><button id="importFit">\u0412\u043F\u0438\u0441\u0430\u0442\u044C \u0432 \u0441\u043B\u043E\u0439</button></div>`, `<button id="modalCancel">\u041E\u0442\u043C\u0435\u043D\u0430</button>`);
      qs("#modalCancel").onclick = closeModal;
      qs("#importNew").onclick = async () => {
        const create=async()=>{
        const ratio=Math.min(1,512/Math.max(img.width,img.height)),next=createState(Math.max(1,Math.round(img.width*ratio)),Math.max(1,Math.round(img.height*ratio)));
        const l = activeLayer(next);
        l.ctx.imageSmoothingEnabled = false;
        l.ctx.drawImage(img, 0, 0, img.width, img.height, 0, 0, next.width, next.height);
        next.dirty = true;
        closeModal();
        await replaceState(next);
        markDirty("Изображение импортировано · проект не сохранён");
        if(ratio<1)toast("Изображение уменьшено пропорционально до "+next.width+"×"+next.height);
        };
        if(state.dirty)confirmDialog("Заменить текущий проект?","Несохранённые изменения будут заменены импортом. Сохраните работу в галерею перед заменой.",()=>void create(),"Импортировать");else await create();
      };
      qs("#importLayer").onclick = () => {
        if(!canAddLayer())return;const before=structure();
        const l = createLayer(state.width, state.height, file.name.replace(/\.[^.]+$/, ""));
        const scale=Math.min(1,state.width/img.width,state.height/img.height),w=Math.max(1,Math.round(img.width*scale)),h=Math.max(1,Math.round(img.height*scale));
        l.ctx.drawImage(img,Math.floor((state.width-w)/2),Math.floor((state.height-h)/2),w,h);
        state.layers.push(l);
        state.activeLayerId = l.id;
        recordStructure("Импорт слоя",before);
        closeModal();
        markDirty();
        renderLayers();
        render();
      };
      qs("#importFit").onclick = () => {
        const l = activeLayer(state);
        if (lockedGuard(l)) return;
        beginHistoryCapture();
        const scale = Math.min(state.width / img.width, state.height / img.height), w = Math.max(1, Math.round(img.width * scale)), h = Math.max(1, Math.round(img.height * scale));
        l.ctx.imageSmoothingEnabled = false;
        l.ctx.drawImage(img, 0, 0, img.width, img.height, Math.floor((state.width - w) / 2), Math.floor((state.height - h) / 2), w, h);
        closeModal();
        commitHistory("\u0418\u043C\u043F\u043E\u0440\u0442 \u0438\u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u0438\u044F", { x: 0, y: 0, w: state.width, h: state.height });
      };
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 5e3);
    }
  }
  function smartPaintDialog() {
    if(lockedGuard())return;
    showModal("Умная текстура", `<div class="modal-form"><label>Случайное число <input id="spSeed" type="number" value="${Math.floor(Math.random() * 999999)}"></label><label>\u0421\u0438\u043B\u0430 <input id="spStrength" type="range" min="0" max="1" step="0.05" value="0.35"></label><label>\u041F\u043B\u043E\u0442\u043D\u043E\u0441\u0442\u044C <input id="spDensity" type="range" min="0" max="1" step="0.05" value="0.72"></label><label>\u041F\u0430\u043B\u0438\u0442\u0440\u0430 <select id="spPalette"><option value="current">\u0422\u0435\u043A\u0443\u0449\u0430\u044F \u043F\u0430\u043B\u0438\u0442\u0440\u0430</option><option value="stone">\u041A\u0430\u043C\u0435\u043D\u044C</option><option value="wood">\u0414\u0435\u0440\u0435\u0432\u043E</option><option value="crystal">\u041A\u0440\u0438\u0441\u0442\u0430\u043B\u043B</option><option value="nether">Nether</option></select></label></div><p>\u0424\u043E\u0440\u043C\u0430 \u0438 \u043F\u0440\u043E\u0437\u0440\u0430\u0447\u043D\u043E\u0441\u0442\u044C \u0441\u043E\u0445\u0440\u0430\u043D\u044F\u044E\u0442\u0441\u044F. \u041A\u0440\u0430\u044F \u0430\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u0447\u0435\u0441\u043A\u0438 \u043F\u043E\u043B\u0443\u0447\u0430\u044E\u0442 \u0431\u043E\u043B\u0435\u0435 \u0442\u0451\u043C\u043D\u044B\u0435 \u0440\u043E\u043B\u0438.</p>`, `<button id="modalCancel">\u041E\u0442\u043C\u0435\u043D\u0430</button><button id="doSmartPaint" class="accent">\u041F\u0440\u0438\u043C\u0435\u043D\u0438\u0442\u044C</button>`);
    qs("#modalCancel").onclick = closeModal;
    qs("#doSmartPaint").onclick = () => {
      if(lockedGuard())return;
      const presets = { stone: ["#171B20", "#2C333B", "#4A555F", "#687680", "#929FA8"], wood: ["#24150D", "#4B2A18", "#774527", "#A66A3B", "#D29A62"], crystal: ["#102533", "#174C62", "#1E829C", "#5CD1D3", "#C5FFF4"], nether: ["#200D14", "#4C1720", "#7A2630", "#B84B40", "#F0905C"] };
      const kind = qs("#spPalette").value, colors = kind === "current" ? state.palette : presets[kind];
      beginHistoryCapture();
      smartRandomPaint(state, Number(qs("#spSeed").value), Number(qs("#spStrength").value), Number(qs("#spDensity").value), colors);
      closeModal();
      commitHistory("Smart Random Paint", { x: 0, y: 0, w: state.width, h: state.height });
      toast("\u0423\u043C\u043D\u0430\u044F \u0442\u0435\u043A\u0441\u0442\u0443\u0440\u0430 \u0441\u043E\u0437\u0434\u0430\u043D\u0430 \u0434\u0435\u0442\u0435\u0440\u043C\u0438\u043D\u0438\u0440\u043E\u0432\u0430\u043D\u043D\u043E \u043F\u043E seed");
    };
  }
  function flip(axis) {
    const l = activeLayer(state);
    if (lockedGuard(l)) return;
    beginHistoryCapture();
    const temp = document.createElement("canvas");
    temp.width = state.width;
    temp.height = state.height;
    const x = temp.getContext("2d");
    x.translate(axis === "x" ? state.width : 0, axis === "y" ? state.height : 0);
    x.scale(axis === "x" ? -1 : 1, axis === "y" ? -1 : 1);
    x.drawImage(l.canvas, 0, 0);
    l.ctx.clearRect(0, 0, state.width, state.height);
    l.ctx.drawImage(temp, 0, 0);
    commitHistory(axis === "x" ? "\u041E\u0442\u0440\u0430\u0436\u0435\u043D\u0438\u0435 X" : "\u041E\u0442\u0440\u0430\u0436\u0435\u043D\u0438\u0435 Y", { x: 0, y: 0, w: state.width, h: state.height });
  }
  function createOutline() {
    if(!canAddLayer())return;const before=structure();
    const src = activeLayer(state);
    if (!src.visible) {
      toast("\u041D\u0435\u043B\u044C\u0437\u044F \u0441\u043E\u0437\u0434\u0430\u0442\u044C \u043E\u0431\u0432\u043E\u0434\u043A\u0443 \u0441\u043A\u0440\u044B\u0442\u043E\u0433\u043E \u0441\u043B\u043E\u044F", "warn");
      return;
    }
    const out = createLayer(state.width, state.height, `${src.name} \u2014 \u043E\u0431\u0432\u043E\u0434\u043A\u0430`), s = src.ctx.getImageData(0, 0, state.width, state.height), d = s.data, color = state.secondary;
    out.ctx.fillStyle = color;
    for (let y = 0; y < state.height; y++) for (let x = 0; x < state.width; x++) {
      const i = (y * state.width + x) * 4;
      if (d[i + 3]) continue;
      let near = false;
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
        if (!ox && !oy) continue;
        const xx = x + ox, yy = y + oy;
        if (xx >= 0 && yy >= 0 && xx < state.width && yy < state.height && d[(yy * state.width + xx) * 4 + 3]) near = true;
      }
      if (near) out.ctx.fillRect(x, y, 1, 1);
    }
    const idx = state.layers.indexOf(src);
    state.layers.splice(idx, 0, out);
    state.activeLayerId = out.id;
    recordStructure("Создание обводки",before);
    markDirty();
    renderLayers();
    render();
    toast("\u041E\u0431\u0432\u043E\u0434\u043A\u0430 \u0441\u043E\u0437\u0434\u0430\u043D\u0430 \u043D\u0430 \u043D\u043E\u0432\u043E\u043C \u0441\u043B\u043E\u0435");
  }
  function clearLayer() {
    const l = activeLayer(state);
    if (lockedGuard(l)) return;
    confirmDialog("\u041E\u0447\u0438\u0441\u0442\u0438\u0442\u044C \u0441\u043B\u043E\u0439?", "\u0411\u0443\u0434\u0443\u0442 \u0443\u0434\u0430\u043B\u0435\u043D\u044B \u0432\u0441\u0435 \u043F\u0438\u043A\u0441\u0435\u043B\u0438 \u0430\u043A\u0442\u0438\u0432\u043D\u043E\u0433\u043E \u0441\u043B\u043E\u044F.", () => {
      beginHistoryCapture();
      l.ctx.clearRect(0, 0, state.width, state.height);
      commitHistory("\u041E\u0447\u0438\u0441\u0442\u043A\u0430 \u0441\u043B\u043E\u044F", { x: 0, y: 0, w: state.width, h: state.height });
    }, "\u041E\u0447\u0438\u0441\u0442\u0438\u0442\u044C");
  }
  function structure(){return {layers:[...state.layers],active:state.activeLayerId};}
  function restoreStructure(s){state.layers=[...s.layers];state.activeLayerId=s.active;}
  function recordStructure(label,before){history.pushStructure(label,before,structure());}
  function canAddLayer(){if(state.layers.length>=128||state.width*state.height*(state.layers.length+1)>33554432){toast("Достигнут предел слоёв для этого холста","warn");return false;}return true;}
  function addLayer() {
    if(!canAddLayer())return;
    const before=structure();
    const l = createLayer(state.width, state.height, `\u0421\u043B\u043E\u0439 ${state.layers.length + 1}`);
    state.layers.push(l);
    state.activeLayerId = l.id;
    recordStructure("Добавление слоя",before);
    markDirty();
    renderLayers();
    render();
  }
  function duplicateLayer() {
    if(!canAddLayer())return;const before=structure();
    const src = activeLayer(state), l = createLayer(state.width, state.height, `${src.name} \u043A\u043E\u043F\u0438\u044F`);
    l.visible = src.visible;
    l.locked = src.locked;
    l.opacity = src.opacity;
    l.blend = src.blend;
    l.ctx.drawImage(src.canvas, 0, 0);
    const i = state.layers.indexOf(src);
    state.layers.splice(i + 1, 0, l);
    state.activeLayerId = l.id;
    recordStructure("Дублирование слоя",before);
    markDirty();
    renderLayers();
    render();
  }
  function deleteLayerAction() {
    if (state.layers.length === 1) {
      toast("\u0412 \u043F\u0440\u043E\u0435\u043A\u0442\u0435 \u0434\u043E\u043B\u0436\u0435\u043D \u043E\u0441\u0442\u0430\u0442\u044C\u0441\u044F \u0445\u043E\u0442\u044F \u0431\u044B \u043E\u0434\u0438\u043D \u0441\u043B\u043E\u0439", "warn");
      return;
    }
    const l = activeLayer(state);
    confirmDialog("\u0423\u0434\u0430\u043B\u0438\u0442\u044C \u0441\u043B\u043E\u0439?", `\u0421\u043B\u043E\u0439 \xAB${escapeHtml(l.name)}\xBB \u0431\u0443\u0434\u0435\u0442 \u0443\u0434\u0430\u043B\u0451\u043D.`, () => {
      const before=structure(),i = state.layers.indexOf(l);
      if(i<0||l.locked){toast("Слой заблокирован","warn");return;}
      state.layers.splice(i, 1);
      state.activeLayerId = state.layers[Math.max(0, i - 1)].id;
      recordStructure("Удаление слоя",before);
      markDirty();
      renderLayers();
      render();
    }, "\u0423\u0434\u0430\u043B\u0438\u0442\u044C");
  }
  function moveLayer(dir) {
    const l = activeLayer(state), i = state.layers.indexOf(l), j = i + dir;
    if (j < 0 || j >= state.layers.length) return;
    const before=structure();[state.layers[i], state.layers[j]] = [state.layers[j], state.layers[i]];
    recordStructure("Перемещение слоя",before);
    markDirty();
    renderLayers();
    render();
  }
  function mergeDown() {
    const top = activeLayer(state), i = state.layers.indexOf(top);
    if (i <= 0) {
      toast("\u041D\u0438\u0436\u0435 \u043D\u0435\u0442 \u0441\u043B\u043E\u044F", "warn");
      return;
    }
    const bottom = state.layers[i - 1];
    if(top.locked||!bottom.visible){toast("Оба слоя должны быть видимыми и разблокированными","warn");return;}
    if (bottom.locked) {
      toast("\u041D\u0438\u0436\u043D\u0438\u0439 \u0441\u043B\u043E\u0439 \u0437\u0430\u0431\u043B\u043E\u043A\u0438\u0440\u043E\u0432\u0430\u043D", "warn");
      return;
    }
    if (!top.visible) {
      toast("\u0421\u043A\u0440\u044B\u0442\u044B\u0439 \u0441\u043B\u043E\u0439 \u043D\u0435\u043B\u044C\u0437\u044F \u043D\u0435\u043E\u0436\u0438\u0434\u0430\u043D\u043D\u043E \u043E\u0431\u044A\u0435\u0434\u0438\u043D\u0438\u0442\u044C", "warn");
      return;
    }
    const out = createLayer(state.width, state.height, bottom.name);
    out.visible = bottom.visible;
    out.opacity = 1;
    out.blend = "source-over";
    out.ctx.save();
    out.ctx.globalAlpha = bottom.opacity;
    out.ctx.globalCompositeOperation = bottom.blend;
    out.ctx.drawImage(bottom.canvas, 0, 0);
    out.ctx.restore();
    out.ctx.save();
    out.ctx.globalAlpha = top.opacity;
    out.ctx.globalCompositeOperation = top.blend;
    out.ctx.drawImage(top.canvas, 0, 0);
    out.ctx.restore();
    const before=structure(),candidate=[...state.layers];candidate.splice(i-1,2,out);
    const get=layers=>composite({...state,layers}).getContext("2d").getImageData(0,0,state.width,state.height);
    if(!samePixels(get(before.layers),get(candidate))){toast("Режимы наложения зависят от нижних слоёв. Объединение изменит изображение.","warn");return;}
    state.layers=candidate;
    state.activeLayerId = out.id;
    recordStructure("Объединение слоёв",before);
    markDirty();
    renderLayers();
    render();
    toast("\u0421\u043B\u043E\u0438 \u043E\u0431\u044A\u0435\u0434\u0438\u043D\u0435\u043D\u044B \u0441 \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u0438\u0435\u043C \u0432\u0438\u0437\u0443\u0430\u043B\u044C\u043D\u043E\u0433\u043E \u0440\u0435\u0437\u0443\u043B\u044C\u0442\u0430\u0442\u0430");
  }
  async function downloadProject() {try{
    const project=state,rev=state.changeRev||0,file=await serialize(project),blob=new Blob([JSON.stringify(file,null,2)],{type:"application/json"});
    await downloadBlob(blob,sanitizeName(file.name)+".pforge.json");
    if(state===project&&(state.changeRev||0)===rev)markProjectSaved();
    toast("\u0420\u0435\u0434\u0430\u043A\u0442\u0438\u0440\u0443\u0435\u043C\u044B\u0439 \u043F\u0440\u043E\u0435\u043A\u0442 \u0441\u043A\u0430\u0447\u0430\u043D");}catch(e){toast(e.message,"error");}
  }
  async function openProjectFile(file) {
    try {
      if(file.size>128*1024*1024)throw Error("Проект слишком большой");
      const data = JSON.parse(await file.text());
      const next = await deserialize(data);
      const open = async () => {
        await replaceState(next);
        toast("\u041F\u0440\u043E\u0435\u043A\u0442 \u043E\u0442\u043A\u0440\u044B\u0442");
      };
      if (state.dirty) confirmDialog("\u041D\u0435\u0441\u043E\u0445\u0440\u0430\u043D\u0451\u043D\u043D\u044B\u0435 \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u044F", "\u041E\u0442\u043A\u0440\u044B\u0442\u0438\u0435 \u0444\u0430\u0439\u043B\u0430 \u0437\u0430\u043C\u0435\u043D\u0438\u0442 \u0442\u0435\u043A\u0443\u0449\u0438\u0439 \u043F\u0440\u043E\u0435\u043A\u0442.", () => void open(), "\u041E\u0442\u043A\u0440\u044B\u0442\u044C");
      else await open();
    } catch (e) {
      toast("\u0424\u0430\u0439\u043B \u043F\u0440\u043E\u0435\u043A\u0442\u0430 \u043F\u043E\u0432\u0440\u0435\u0436\u0434\u0451\u043D \u0438\u043B\u0438 \u043D\u0435\u0441\u043E\u0432\u043C\u0435\u0441\u0442\u0438\u043C", "error");
    }
  }
  async function resourcePack() {
    try {
      const path = qs("#resourcePath").value.trim().replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
      if (!/^[a-z0-9_./-]+$/.test(path)||path.split("/").some(x=>!x||x===".."||x===".")) throw new Error("\u041F\u0443\u0442\u044C: \u0442\u043E\u043B\u044C\u043A\u043E lowercase a-z, 0-9, _, -, /");
      const png = await canvasBlob(composite(state)), bytes = new Uint8Array(await png.arrayBuffer()), format = Number(qs("#packFormat").value) || 34, meta = new TextEncoder().encode(JSON.stringify({ pack: { pack_format: format, description: `PixelForge Pro: ${state.projectName}` } }, null, 2)), zip = makeZip([{ name: "pack.mcmeta", data: meta }, { name: `assets/minecraft/textures/${path}.png`, data: bytes }]);
      const filename=sanitizeName(state.projectName)+'_resource_pack.zip';
      const saved=await downloadBlob(zip,filename),location=saved?.path||saved?.uri;
      toast(location?'ZIP сохранён: '+location:saved?.native?'ZIP сохранён на устройстве: '+(saved.name||filename):'Скачивание ZIP начато: '+filename+'. Проверь папку «Загрузки».');
    } catch (e) {
      toast(e.message, "error");
    }
  }
  function deleteSelection() {
    const l = activeLayer(state);
    if (!state.selection) {
      toast("\u041D\u0435\u0442 \u0432\u044B\u0434\u0435\u043B\u0435\u043D\u0438\u044F. \u0421\u043B\u043E\u0439 \u043D\u0435 \u043E\u0447\u0438\u0449\u0435\u043D.", "warn");
      return;
    }
    if (lockedGuard(l)) return;
    beginHistoryCapture();
    const s = state.selection;
    clearPixels21486(l.ctx,s);
    commitHistory("\u0423\u0434\u0430\u043B\u0435\u043D\u0438\u0435 \u0432\u044B\u0434\u0435\u043B\u0435\u043D\u0438\u044F", s);
  }
  async function copySelection(cut=false) {
    if(!state.selection){toast("Сначала выделите область","warn");return false;}
    const project=state,layer=activeLayer(state),rect={...state.selection};
    if(cut&&lockedGuard(layer))return false;
    try{
      const src=cut?document.createElement("canvas"):exportSource("selection");
      let captured=null;
      if(cut){src.width=rect.w;src.height=rect.h;captured=layer.ctx.getImageData(rect.x,rect.y,rect.w,rect.h);src.getContext("2d").putImageData(maskImage21486(captured,rect),0,0);}
      clipboard21483=src;clipboardMask21486=rect.mask?.slice()||null;syncSelection21483();
      if(cut){
        if(state!==project||activeLayer(state)!==layer||layer.locked||!layer.visible)return false;
        beginHistoryCapture();clearPixels21486(layer.ctx,rect);commitHistory("Вырезание выделения",rect);
      }
      if(state.tool!=="select")toast(cut?"Выделение вырезано":"Скопировано "+rect.w+" × "+rect.h);
      // OS clipboard is a bonus; the internal copy is synchronous and reliable.
      try{if(navigator.clipboard?.write&&typeof ClipboardItem!=="undefined"){const pending=canvasBlob(src);void navigator.clipboard.write([new ClipboardItem({"image/png":pending})]).catch(()=>{});}}catch{}
      return true;
    }catch(e){toast(e.message,"error");return false;}
  }
  function pasteSelection21483(){
    const src=clipboard21483,l=activeLayer(state);if(!src){toast("Буфер пуст","warn");return false;}if(lockedGuard(l))return false;
    if(src.width>state.width||src.height>state.height){toast("Выделение больше холста. Увеличьте холст.","warn");return false;}
    const x=clamp(state.selection?.x??Math.floor((state.width-src.width)/2),0,state.width-src.width),y=clamp(state.selection?.y??Math.floor((state.height-src.height)/2),0,state.height-src.height);
    beginHistoryCapture();l.ctx.save();l.ctx.globalCompositeOperation="source-over";l.ctx.globalAlpha=1;l.ctx.imageSmoothingEnabled=false;l.ctx.drawImage(src,x,y);l.ctx.restore();
    state.selection={x,y,w:src.width,h:src.height,...(clipboardMask21486?{mask:clipboardMask21486.slice()}:{})};commitHistory("Вставка выделения",state.selection);drawOverlay();if(state.tool!=="select")toast("Вставлено "+src.width+" × "+src.height);return true;
  }
  function undo() {
    if(moveSession21486){cancelMove21486();return;}
    const label = history.undo(state.layers);
    if (label) {
      markDirty();
      qs("#saveState").textContent = `\u041E\u0442\u043C\u0435\u043D\u0435\u043D\u043E: ${label}`;
      qs("#saveState").className = "save-state dirty";
      renderLayers();render();
    }
  }
  function redo() {
    if(moveSession21486){cancelMove21486();return;}
    const label = history.redo(state.layers);
    if (label) {
      markDirty();
      qs("#saveState").textContent = `\u041F\u043E\u0432\u0442\u043E\u0440\u0435\u043D\u043E: ${label}`;
      qs("#saveState").className = "save-state dirty";
      renderLayers();render();
    }
  }
  const editorPrefs={tapUndo:true,tapRedo:true,majorLines:false,fillReference:false};
  try{const saved=JSON.parse(localStorage.getItem('fx.pixel.prefs')||'{}');for(const key of Object.keys(editorPrefs))if(typeof saved[key]==='boolean')editorPrefs[key]=saved[key];}catch{}
  fillReference21491=editorPrefs.fillReference;
  function bind() {
    // Tap gestures are recognized only over the drawing viewport, after all fingers
    // are released. A pinch, drag, long hold, cancellation or late finger is never Undo.
    const touches=new Map(),origins=new Map();
    let pending=null,gesture=null,suppressed=false,oldSelection=null,firstId=null,sequenceStart=0,maxContacts=0,moved=false,aborted=false,late=false,distinct=0;
    const pair=()=>Array.from(touches.values()).slice(0,2);
    function beginGesture(){
      if(strokeBefore&&drawing&&strokeLayer)strokeLayer.ctx.putImageData(strokeBefore,0,0);strokeLayer=null;
      if(moveSession21486)resumeMoveAutosave21488();moveSession21486=null;moveArmed21486=false;state.selection=oldSelection;drawing=false;panning=false;strokeBefore=strokeBounds=strokeUI21487=pointerStart=lastPoint=null;
      if(renderRequest){cancelAnimationFrame(renderRequest);renderRequest=0;}render();
      pending=null;suppressed=true;
      const [a,b]=pair(),x=(a.clientX+b.clientX)/2,y=(a.clientY+b.clientY)/2,rect=viewport.getBoundingClientRect();
      gesture={zoom:state.zoom,distance:Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)),ax:(x-rect.left-rect.width/2-state.panX)/state.zoom,ay:(y-rect.top-rect.height/2-state.panY)/state.zoom};
    }
    function navigate(){
      if(!gesture||touches.size!==2||maxContacts>2||!moved)return;
      const [a,b]=pair(),rect=viewport.getBoundingClientRect(),x=(a.clientX+b.clientX)/2,y=(a.clientY+b.clientY)/2;
      state.zoom=clamp(gesture.zoom*Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)/gesture.distance,.25,64);
      state.panX=x-rect.left-rect.width/2-gesture.ax*state.zoom;state.panY=y-rect.top-rect.height/2-gesture.ay*state.zoom;applyStage();
    }
    function touch(e){
      if(e.pointerType!=='touch'||e.target.closest?.('.pf-selection-actions21483'))return;
      if(e.type==='pointerdown'&&!touches.size&&!viewport.contains(e.target))return;
      if(e.type!=='pointerdown'&&!touches.has(e.pointerId))return;
      e.stopImmediatePropagation();e.preventDefault();
      if(e.type==='pointerdown'){
        if(!touches.size){sequenceStart=performance.now();maxContacts=0;distinct=0;moved=aborted=late=false;origins.clear();firstId=e.pointerId;oldSelection=state.selection?{...state.selection}:null;pending=e;suppressed=false;gesture=null;}
        else if(performance.now()-sequenceStart>160)late=true;
        touches.set(e.pointerId,e);origins.set(e.pointerId,{x:e.clientX,y:e.clientY});distinct++;maxContacts=Math.max(maxContacts,touches.size);
        try{viewport.setPointerCapture(e.pointerId);}catch{}
        if(touches.size===2&&!suppressed)beginGesture();
        else if(touches.size===2&&suppressed){late=true;beginGesture();}
        return;
      }
      const origin=origins.get(e.pointerId);
      if(origin&&Math.hypot(e.clientX-origin.x,e.clientY-origin.y)>9)moved=true;
      if(e.type==='pointermove'){
        touches.set(e.pointerId,e);if(suppressed){navigate();return;}
        if(pending&&Math.hypot(e.clientX-pending.clientX,e.clientY-pending.clientY)>4&&(panMode||!['picker','fill'].includes(state.tool)&&!(state.tool==='select'&&selectionMode21486==='wand'&&!moveArmed21486))){const p=pending;pending=null;startPointer(p);moved=true;}
        if(!pending)movePointer(e);return;
      }
      if(e.type==='pointercancel')aborted=true;
      if(!suppressed&&e.pointerId===firstId){
        if(e.type==='pointerup'){
          if(pending){if(!moved||(!panMode&&state.tool==="picker"))startPointer(!panMode&&state.tool==="picker"?e:pending);pending=null;}endPointer(e);
        }else if(!pending)cancelPointer(e);
      }
      touches.delete(e.pointerId);pending=null;
      if(!touches.size){
        const tap=suppressed&&!moved&&!aborted&&!late&&distinct===maxContacts&&performance.now()-sequenceStart<=320;
        if(tap&&maxContacts===2&&editorPrefs.tapUndo&&history.canUndo){undo();toast('Отменено');}
        if(tap&&maxContacts===3&&editorPrefs.tapRedo&&history.canRedo){redo();toast('Повторено');}
        gesture=null;suppressed=false;firstId=null;origins.clear();if(panning)endPointer(e);
      }
    }
    for(const type of ['pointerdown','pointermove','pointerup','pointercancel'])viewport.addEventListener(type,touch,{capture:true,passive:false});
    viewport.addEventListener('lostpointercapture',e=>{if(!touches.has(e.pointerId))return;touches.delete(e.pointerId);pending=null;aborted=true;if(panning&&e.pointerId===panStart.id)endPointer(e);if(drawing)cancelPointer(e);if(!touches.size){gesture=null;suppressed=false;firstId=null;origins.clear();}});

    display.addEventListener("pointerdown", startPointer);
    display.addEventListener("pointermove", movePointer);
    display.addEventListener("pointerleave", () => { if (!drawing && toneHover) { toneHover = null; drawOverlay(); } });
    display.addEventListener("pointerup", endPointer);
    display.addEventListener("pointercancel", cancelPointer);
    display.addEventListener("lostpointercapture", (e) => {
      if (drawing) cancelPointer(e);
    });
    display.addEventListener("contextmenu", (e) => e.preventDefault());
    viewport.addEventListener("pointerdown", (e) => {
      if ((spaceDown || panMode || e.button === 1) && e.target !== display) startPointer(e);
    });
    viewport.addEventListener("pointermove", (e) => {
      if (panning) movePointer(e);
    });
    viewport.addEventListener("pointerup", endPointer);
    viewport.addEventListener("pointercancel",e=>{if(panning&&e.pointerId===panStart.id)endPointer(e);});
    viewport.addEventListener("lostpointercapture",e=>{if(panning&&e.pointerId===panStart.id)endPointer(e);});
    viewport.addEventListener('blur',()=>viewport.classList.remove('pf-shortcut-focus21496'));
    viewport.addEventListener("wheel", (e) => {
      e.preventDefault();
      setZoom(state.zoom * (e.deltaY < 0 ? 2 : 0.5), { clientX: e.clientX, clientY: e.clientY });
    }, { passive: false });
    // Short tap selects a tool. A stationary 500 ms hold opens the same
    // brush settings as the size shortcut. No gesture is attached to the canvas.
    const configurable = new Set(["pencil","eraser","line","rect","ellipse","lighten","darken","noise","smooth","select"]);
    let brushHold = null, suppressToolClick = null;
    const selectTool = b => {
      state.tool = b.dataset.tool;
      if(state.tool!=='select')moveArmed21486=false;
      toneHover = null; toneTouched = null;
      togglePan(false);
      updateStatus();drawOverlay();
    };
    const clearHold = () => {
      if(!brushHold)return;
      clearTimeout(brushHold.timer);
      brushHold.button.classList.remove("pf-brush-holding");
      brushHold=null;
    };
    const openSettings = b => {
      selectTool(b);
      if(b.dataset.tool==="select")selectionOptions21486();else qs("#quickBrush").click();
    };
    const cancelBrushHoldPointer = e => {
      if(brushHold && e.pointerId===brushHold.id){
        const h=brushHold;clearHold();
        if(e.type==='pointerup'&&Math.hypot(e.clientX-h.x,e.clientY-h.y)<=9&&!h.button.disabled){
          selectTool(h.button);suppressToolClick={button:h.button,id:e.pointerId,until:performance.now()+500};
          if(e.cancelable)e.preventDefault();
        }
      }
      if(suppressToolClick?.id===e.pointerId){
        suppressToolClick.until=performance.now()+500;
        if(e.cancelable)e.preventDefault();
      }
    };
    document.addEventListener("pointermove",e=>{
      if(brushHold && e.pointerId===brushHold.id &&
         Math.hypot(e.clientX-brushHold.x,e.clientY-brushHold.y)>9)clearHold();
    },{capture:true,passive:true});
    document.addEventListener("pointerdown",e=>{
      // A new interaction is not the synthetic click following a hold.
      suppressToolClick=null;
      if(brushHold && e.pointerId!==brushHold.id)clearHold();
    },{capture:true,passive:true});
    document.addEventListener("pointerup",cancelBrushHoldPointer,{capture:true,passive:false});
    document.addEventListener("pointercancel",cancelBrushHoldPointer,{capture:true,passive:false});
    // Chromium can send compatibility mouse events after touchEnd. A native
    // select may open on mousedown, before a click handler can cancel it.
    const stopHeldMouse = e => {
      if(suppressToolClick && performance.now()<suppressToolClick.until && e.isTrusted && suppressToolClick.button.contains(e.target)){
        if(e.cancelable)e.preventDefault();
        e.stopImmediatePropagation();
        if(e.type==="click")suppressToolClick=null;
      }
    };
    for(const type of ["mousedown","mouseup","click"])
      document.addEventListener(type,stopHeldMouse,{capture:true,passive:false});
    document.addEventListener("touchend",e=>{
      if(suppressToolClick && performance.now()<suppressToolClick.until && suppressToolClick.button.contains(e.target) && e.cancelable)e.preventDefault();
    },{capture:true,passive:false});
    window.addEventListener("blur",clearHold);
    document.addEventListener("visibilitychange",()=>{if(document.hidden)clearHold();});
    qsa(".tool").forEach(b=>{
      b.onclick=e=>{
        if(suppressToolClick?.button===b && performance.now()<suppressToolClick.until && e.detail!==0){
          e.preventDefault();suppressToolClick=null;return;
        }
        selectTool(b);
      };
      if(!configurable.has(b.dataset.tool))return;
      b.dataset.brushSettings="true";
      b.addEventListener("pointerdown",e=>{
        if(e.button!==0||!e.isPrimary||e.pointerType!=='touch')return;
        // Suppress touch-to-mouse compatibility events at their source.
        if(e.pointerType==="touch" && e.cancelable)e.preventDefault();
        clearHold();suppressToolClick=null;
        const h={id:e.pointerId,x:e.clientX,y:e.clientY,button:b,timer:0};
        brushHold=h;b.classList.add("pf-brush-holding");
        h.timer=setTimeout(()=>{
          if(brushHold!==h)return;
          clearHold();
          suppressToolClick={button:b,id:e.pointerId,until:Infinity};
          // Hold the original target through release, preventing the release
          // from accidentally dismissing the modal or pressing its controls.
          try{b.setPointerCapture(e.pointerId);}catch{}
          openSettings(b);
        },500);
      },{passive:false});
      b.addEventListener("lostpointercapture",cancelBrushHoldPointer,{passive:false});
      b.addEventListener("contextmenu",e=>{
        e.preventDefault();
        if(e.pointerType==="touch"||brushHold||suppressToolClick?.button===b && performance.now()<suppressToolClick.until)return;
        clearHold();openSettings(b);
      });
      b.addEventListener("keydown",e=>{
        if(e.key==="ContextMenu"||(e.shiftKey&&e.key==="F10")){
          e.preventDefault();clearHold();openSettings(b);
        }
      });
    });
    qs("#undoBtn").onclick = undo;
    qs("#redoBtn").onclick = redo;
    qs("#newBtn").onclick = newProjectDialog;
    qs("#openBtn").onclick = () => liteNotice21500();
    qs("#galleryBtn").onclick = () => void galleryDialog();
    qs("#saveBtn").onclick = () => void saveToGallery();
    qs("#exportBtn").onclick = exportDialog;
    qs("#fitBtn").onclick = fitCanvas;
    qs("#zoom100Btn").onclick = () => setZoom(1);
    qs("#zoomSelect").onchange = (e) => setZoom(Number(e.target.value));
    qs("#imageInput").onchange = (e) => { e.target.value="";liteNotice21500();return;
      const f = e.target.files?.[0];
      if (f) liteNotice21500();
      e.target.value = "";
    };
    qs("#projectName").onchange = (e) => {
      state.projectName = e.target.value.trim() || "\u0411\u0435\u0437 \u043D\u0430\u0437\u0432\u0430\u043D\u0438\u044F";
      markDirty();
    };
    qs("#primaryColor").oninput = e=>{if(/^#[0-9a-f]{6}$/i.test(e.target.value)){chooseColor21487(e.target.value);}};
    qs("#secondaryColor").oninput = e=>{if(/^#[0-9a-f]{6}$/i.test(e.target.value)){chooseColor21487(e.target.value,"secondary");}};
    qs("#swapColorsBtn").onclick = () => {
      [state.primary, state.secondary] = [state.secondary, state.primary];rememberColor21487(state.primary);renderPalette();
      qs("#primaryColor").value = state.primary;
      qs("#secondaryColor").value = state.secondary;
      markDirty();
    };
    qs("#brushSize").oninput = (e) => {
      state.brushSize = Number(e.target.value);
      qs("#brushSizeOut").textContent = `${state.brushSize} px`;
      markDirty(); updateStatus(); drawOverlay();
    };
    qs("#brushShape").onchange = (e) => { state.brushShape = e.target.value; markDirty(); drawOverlay(); };
    qs("#symmetry").onchange = (e) => {
      state.symmetry = e.target.value;
      markDirty();
      drawOverlay();
    };
    qs("#wrapX").onchange = (e) => {
      state.wrapX = e.target.checked;
      markDirty();
    };
    qs("#wrapY").onchange = (e) => {
      state.wrapY = e.target.checked;
      markDirty();
    };
    qs("#gridToggle").onchange = (e) => {
      state.grid = e.target.checked;
      markDirty();drawOverlay();
    };
    qs("#majorGrid").onchange = (e) => {
      state.majorGrid = Number(e.target.value);
      markDirty();drawOverlay();
    };
    qs("#smartPaintBtn").onclick = smartPaintDialog;
    qs("#flipXBtn").onclick = () => flip("x");
    qs("#flipYBtn").onclick = () => flip("y");
    qs("#outlineBtn").onclick = createOutline;
    qs("#clearLayerBtn").onclick = clearLayer;
    qs("#clearSelectionBtn").onclick = () => {
      deselect21487();
    };
    qs("#addLayerBtn").onclick = addLayer;
    qs("#duplicateLayerBtn").onclick = duplicateLayer;
    qs("#deleteLayerBtn").onclick = deleteLayerAction;
    qs("#layerUpBtn").onclick = () => moveLayer(1);
    qs("#layerDownBtn").onclick = () => moveLayer(-1);
    qs("#mergeDownBtn").onclick = mergeDown;
    qs("#layerOpacity").oninput = (e) => {
      const l = activeLayer(state);
      l.opacity = Number(e.target.value) / 100;
      qs("#layerOpacityOut").textContent = `${Math.round(l.opacity * 100)}%`;
      markDirty();
      render();
    };
    bindBlend21485(qs("#layerBlend"));
    qs("#layerBlend").onchange = (e) => {
      activeLayer(state).blend = e.target.value;
      markDirty();
      render();
    };
    qs("#downloadProjectBtn").onclick = () => void downloadProject();
    qs("#openProjectBtn").onclick = () => liteNotice21500();
    qs("#projectFileInput").onchange = (e) => { e.target.value="";liteNotice21500();return;
      const f = e.target.files?.[0];
      if (f) void openProjectFile(f);
    };
    qs("#resourcePackBtn").onclick = () => void resourcePack();
    qs("#tabs").onclick = (e) => {
      const b = e.target.closest("button[data-tab]");
      if (!b) return;
      qsa("#tabs button").forEach(x=>{x.classList.toggle("active",x===b);x.setAttribute("aria-selected",String(x===b));});
      qsa(".tab").forEach((x) => x.classList.toggle("active", x.dataset.panel === b.dataset.tab));
    };
    qs("#menuBtn").onclick = () => {
      qs("#inspector").classList.add("open");
      qs("#drawerBackdrop").classList.add("show");if(qs('[data-panel="minecraft"]').classList.contains("active")){renderTilePreview(display);validateTexture(display);}
    };
    qs("#closeInspector").onclick = closeDrawer;
    qs("#drawerBackdrop").onclick = closeDrawer;
    qs("#modalClose").onclick = closeModal;
    qs("#modalBackdrop").onclick = (e) => {
      if (e.target === qs("#modalBackdrop")) closeModal();
    };
    window.addEventListener("keydown", (e) => {
      if(e.code==="Tab"&&qs("#modalBackdrop").classList.contains("show")){
        const dialog=qs(".modal"),items=[...dialog.querySelectorAll('button:not(:disabled),input:not(:disabled):not([type=hidden]),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]')].filter(x=>x.getClientRects().length&&getComputedStyle(x).visibility==="visible"&&x.tabIndex>=0);
        const first=items[0],last=items.at(-1),current=document.activeElement;
        if(!first){e.preventDefault();dialog.focus();return;}
        if(!items.includes(current)||(e.shiftKey?current===first:current===last)){e.preventDefault();(e.shiftKey?last:first).focus({preventScroll:true});}
        return;
      }
      if(e.code==="Escape"&&!qs("#modalBackdrop").classList.contains("show")&&qs("#inspector").classList.contains("open")){e.preventDefault();closeDrawer();return;}
      if(stopFilterPreview){
        if(e.code==="Escape"){e.preventDefault();closeModal();}
        // Inputs retain their own keyboard editing; editor shortcuts cannot reach layers.
        return;
      }
      if(e.code==='Tab')viewport.classList.remove('pf-shortcut-focus21496');
      const command = e.ctrlKey || e.metaKey;
      if(qs("#modalBackdrop").classList.contains("show")){if(e.code==="Escape"){e.preventDefault();if(qs(".pf-gallery-card-menu")){qs(".modal").onkeydown?.(e);}else closeModal();}return;}
      if(e.isComposing||e.altKey||e.getModifierState?.('AltGraph')||isTyping())return;
      if(e.defaultPrevented)return;
      if(e.code==="Escape"&&!command&&!e.shiftKey){
        if(moveSession21486){cancelMove21486();return;}
        closeModal();closeDrawer();clearSelectionAll21486();return;
      }
      if(drawing||panning||moveSession21486)return;
      if(qs('#inspector').classList.contains('open')&&!['F7','Comma','F1'].includes(e.code))return;
      const shortcut=shortcuts21495.find(k=>k.codes.includes(e.code)&&!!k.ctrl===command&&!!k.shift===e.shiftKey);
      if(!shortcut)return;
      e.preventDefault();
      if(e.repeat&&!shortcut.repeat)return;
      if(shortcut.group==='Инструменты'&&document.activeElement?.closest('.toolbar')){viewport.classList.add('pf-shortcut-focus21496');viewport.focus({preventScroll:true,focusVisible:false});}
      shortcut.run();

    });
    window.addEventListener("keyup", (e) => {
      if (e.code === "Space") {
        spaceDown = false;
        viewport.style.cursor = panMode?"grab":"crosshair";
      }
    });
    window.addEventListener("blur", () => {
      if(moveSession21486){cancelMove21486();return;}if(drawing&&state.tool==="select"){state.selection=selectionBase21486;drawing=false;pointerStart=lastPoint=null;drawOverlay();return;}
      spaceDown=false;viewport.style.cursor=panMode?"grab":"crosshair";
      const hadStroke = drawing && !!strokeBefore;
      drawing = false;
      panning = false;
      viewport.style.cursor = "crosshair";
      if (hadStroke) commitHistory("\u0428\u0442\u0440\u0438\u0445 \u0434\u043E \u043F\u043E\u0442\u0435\u0440\u0438 \u0444\u043E\u043A\u0443\u0441\u0430");
      else strokeBefore = null;
      toneTouched = null; toneHover = null; drawOverlay();
    });
    window.addEventListener("resize", () => applyStage());
    window.addEventListener("beforeunload", (e) => {
      if (!embedded&&state.dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    });
    window.addEventListener("dragover", (e) => {
      e.preventDefault();
    });
    window.addEventListener("drop", (e) => {
      e.preventDefault();if(stopFilterPreview)return;
      const f = e.dataTransfer?.files?.[0];
      if (f) liteNotice21500();
    });
  }
  function isTyping() {
    const e = document.activeElement;
    return !!e && (["INPUT", "SELECT", "TEXTAREA"].includes(e.tagName) || e.isContentEditable);
  }
  function closeDrawer() {
    qs("#inspector").classList.remove("open");
    qs("#drawerBackdrop").classList.remove("show");
    qs("#inspector").inert=true;
    const source=qs("#inspector").dataset.openedFrom;
    if(source)qs("#"+source)?.focus({preventScroll:true});
  }
  async function maybeRestore() {
    let rec;try { rec = await readRecovery(); } catch(e) { toast(e.message,"error");return; }
    if (!rec) return;
    showModal("\u041D\u0430\u0439\u0434\u0435\u043D\u043E \u0430\u0432\u0442\u043E\u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u0438\u0435", `<p>\u041B\u043E\u043A\u0430\u043B\u044C\u043D\u043E\u0435 \u0432\u043E\u0441\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D\u0438\u0435: <b>${escapeHtml(rec.name)}</b>, ${rec.width}\xD7${rec.height}.</p><p>\u041E\u0442\u043A\u0440\u044B\u0442\u044C \u0435\u0433\u043E \u0438\u043B\u0438 \u043D\u0430\u0447\u0430\u0442\u044C \u0441 \u0447\u0438\u0441\u0442\u043E\u0433\u043E \u043F\u0440\u043E\u0435\u043A\u0442\u0430?</p>`, `<button id="discardRecovery">\u041D\u0430\u0447\u0430\u0442\u044C \u0437\u0430\u043D\u043E\u0432\u043E</button><button id="restoreRecovery" class="accent">\u0412\u043E\u0441\u0441\u0442\u0430\u043D\u043E\u0432\u0438\u0442\u044C</button>`);
    qs("#discardRecovery").onclick = ()=>{closeModal();window.clearTimeout(autosaveTimer);autosaveTimer=window.setTimeout(autosave,0);};
    qs("#restoreRecovery").onclick = async () => {
      try {
        await replaceState(await deserialize(rec));
        state.dirty = true;
        qs("#saveState").textContent = "\u0412\u043E\u0441\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D\u043E \u0438\u0437 \u0430\u0432\u0442\u043E\u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u0438\u044F \xB7 \u0441\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u0435 \u043F\u0440\u043E\u0435\u043A\u0442";
        qs("#saveState").className = "save-state dirty";
        closeModal();
        toast("\u0410\u0432\u0442\u043E\u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u0438\u0435 \u0432\u043E\u0441\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D\u043E");
      } catch {
        toast("\u0410\u0432\u0442\u043E\u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u0438\u0435 \u043F\u043E\u0432\u0440\u0435\u0436\u0434\u0435\u043D\u043E", "error");
      }
    };
  }
  // Pixel Editor shell. PixelForge V4 algorithms and project format remain unchanged.
  const iconPaths={
    pencil:'M4 20l4-1 12-12-4-4L4 15z M14 5l4 4',eraser:'M4 14l9-10a2 2 0 0 1 3 0l5 5a2 2 0 0 1 0 3l-8 9H8z M9 9l8 8 M13 21h8',
    fill:'M4 10l8-7 8 7-8 7-8-7z M4 10l8 7 8-7 M17 15c-1.3 1.5-2 2.5-2 3.5a2 2 0 0 0 4 0c0-1-0.7-2-2-3.5z',picker:'M20.5 3.5a2.1 2.1 0 0 0-3 0L7 14l-1 5 5-1L21 8a2.1 2.1 0 0 0-.5-4.5z M14.5 6.5l3 3 M4 21l2-2',
    lighten:'M12 2v3 M12 19v3 M2 12h3 M19 12h3 M4.9 4.9l2 2 M17.1 17.1l2 2 M4.9 19.1l2-2 M17.1 6.9l2-2 M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0',
    darken:'M20 14A9 9 0 1 1 10 4a7 7 0 0 0 10 10z',noise:'M5 5h.01 M12 3h.01 M19 7h.01 M7 12h.01 M16 13h.01 M3 19h.01 M12 21h.01 M21 20h.01',
    line:'M4 20L20 4 M3 20h2 M19 4h2',rect:'M4 4h16v16H4z',ellipse:'M21 12a9 8 0 1 1-18 0 9 8 0 0 1 18 0',
    select:'M4 8V4h4 M11 4h2 M16 4h4v4 M20 11v2 M20 16v4h-4 M13 20h-2 M8 20H4v-4 M4 13v-2',clear:'M5 5l14 14 M19 5L5 19',
    hand:'M8 13V5a1.5 1.5 0 0 1 3 0v7-9a1.5 1.5 0 0 1 3 0v9-7a1.5 1.5 0 0 1 3 0v9-5a1.5 1.5 0 0 1 3 0v7c0 4-2 6-6 6h-1c-3 0-5-2-7-5l-2-3a2 2 0 0 1 3-2z',
    undo:'M9 5L4 10l5 5 M4 10h10a6 6 0 0 1 6 6v2',redo:'M15 5l5 5-5 5 M20 10H10a6 6 0 0 0-6 6v2',
    new:'M6 3h8l4 4v14H6z M14 3v5h5 M12 11v6 M9 14h6',open:'M3 6h7l2 3h9l-3 11H3z M3 6V3h8l2 3h6v3',
    folder:'M3 6h7l2 3h9v12H3z',save:'M4 3h14l3 3v15H3V3z M7 3v7h10V3 M7 21v-7h10v7',
    export:'M12 3v12 M7 10l5 5 5-5 M4 15v6h16v-6',back:'M15 5l-7 7 7 7',menu:'M5 6h14 M5 12h14 M5 18h14',
    more:'M5 12h.01 M12 12h.01 M19 12h.01',fx:'M12 3l2.5 6.5 6.5 2.5-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z',
    sliders:'M4 6h16 M4 12h16 M4 18h16 M8 3v6 M16 9v6 M10 15v6',
    recolor:'M3 8h15l-4-4 M21 16H6l4 4 M18 8l-4 4 M6 16l4-4',fit:'M9 4H4v5 M15 4h5v5 M20 15v5h-5 M4 15v5h5',
    layers:'M3 7l9-5 9 5-9 5z M3 12l9 5 9-5 M3 17l9 5 9-5',plus:'M12 4v16 M4 12h16',
    duplicate:'M8 8h13v13H8z M16 8V3H3v13h5',swap:'M3 7h17l-4-4 M20 17H3l4 4 M20 7l-4 4 M3 17l4-4',
    grid:'M3 3h18v18H3z M9 3v18 M15 3v18 M3 9h18 M3 15h18',
    eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
    eyeoff:'M3 3l18 18 M2 12s4-7 10-7 10 7 10 7-1 2-3 4 M15 19c-6 2-13-7-13-7',
    lock:'M6 10h12v11H6z M9 10V6a3 3 0 0 1 6 0v4',unlock:'M6 10h12v11H6z M9 10V6a3 3 0 0 1 6 0',
    pixel:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z'};
  iconPaths.smooth='M3 16c3-2 5-7 9-7s6 4 9 2 M3 20c4-2 7-5 11-5s5 2 7 1 M4 8l3-3 M15 5l3-2';
  function pfIcon(name){return '<svg class="pf-icon" viewBox="0 0 24 24" aria-hidden="true"><path '+(name==='noise'?'stroke-width="3" ':'')+'d="'+iconPaths[name]+'"/></svg>';}
  function iconButton(id,icon,label,show=true){const el=qs('#'+id);if(!el)return;el.innerHTML=pfIcon(icon)+(show?'<span class="pf-label">'+label+'</span>':'');el.setAttribute('aria-label',label);el.title=label;}
  let panMode=false,renderRequest=0;
  function refreshQuick(){
    const color=qs('#quickColor');if(!color)return;
    color.value=state.primary;
    const paint=(id,value)=>{const b=qs('#'+id);if(!b)return;b.style.setProperty('--swatch',value);const code=b.querySelector('code');if(code)code.textContent=value.toUpperCase();};
    paint('quickColorBtn',state.primary);paint('primaryColorBtn',state.primary);paint('secondaryColorBtn',state.secondary);syncLiveColor21492();
    qs('#quickBrush').textContent=state.brushSize+' px';
    const bar=qs('#quickPalette'),colors=recentColors21487();const sig=colors.join('|');
    if(bar.dataset.sig!==sig){bar.dataset.sig=sig;bar.replaceChildren();
      for(const value of colors){const b=document.createElement('button');b.type='button';b.style.background=value;b.title=value;b.setAttribute('aria-label','Цвет '+value);b.onclick=()=>chooseColor21487(value);b.oncontextmenu=e=>{e.preventDefault();chooseColor21487(value,'secondary');};bar.append(b);}bar.scrollLeft=0;
    }
    [...bar.children].forEach((b,i)=>{const selected=colors[i].toLowerCase()===state.primary.toLowerCase();b.classList.toggle('on',selected);b.setAttribute('aria-pressed',String(selected));});
    qsa('#palette .swatch').forEach((b,i)=>{const selected=colors[i]?.toLowerCase()===state.primary.toLowerCase();b.classList.toggle('on',selected);b.setAttribute('aria-pressed',String(selected));});
  }
  async function chooseEditorColor(inputId,label){
    const input=qs('#'+inputId);if(!input)return;
    if(embedded&&['primaryColor','secondaryColor'].includes(inputId)){try{await rpc('open-live-color',{value:input.value,label,target:inputId});liveColorTarget21492=inputId;liveColorLast21492=input.value.toUpperCase();}catch(e){toast(e.message,'error');}return;}
    const color=await pickColor(input.value,label);if(!color)return;
    input.value=color;input.dispatchEvent(new Event('input',{bubbles:true}));
    
    refreshQuick();
  }
  const previewModes=['checker','black','white','custom'],previewLabels={checker:'PNG',black:'Чёрный',white:'Белый',custom:'Свой'};
  let previewMode='checker',previewCustom='#202020',previewRequest21497=0;
  try{const savedMode=localStorage.getItem('fx.pixel.previewMode');previewMode=previewModes.includes(savedMode)?savedMode:'checker';const savedColor=localStorage.getItem('fx.pixel.previewCustom');previewCustom=/^#[0-9a-f]{6}$/i.test(savedColor||'')?savedColor:'#202020';}catch{}
  function applyPreviewBackground(){
    const canvas=qs('#displayCanvas'),cycle=qs('#backgroundCycleBtn'),custom=qs('#backgroundCustomBtn');
    if(!canvas||!cycle||!custom)return;
    // Preview backgrounds are visual only and never enter the exported pixel data.
    for(const prop of ['background','background-color','background-image','background-size','background-position','background-repeat'])canvas.style.removeProperty(prop);
    const stage=qs('#stage');
    stage.dataset.previewMode=previewMode;
    stage.style.setProperty('--pf-preview-custom',previewCustom);
    cycle.textContent=previewLabels[previewMode];cycle.title='Фон предпросмотра: '+previewLabels[previewMode];
    cycle.setAttribute('aria-label',cycle.title);custom.hidden=previewMode!=='custom';custom.style.setProperty('--swatch',previewCustom);
  }
  function savePreviewBackground(){try{localStorage.setItem('fx.pixel.previewMode',previewMode);localStorage.setItem('fx.pixel.previewCustom',previewCustom);}catch{}applyPreviewBackground();}
  function syncToolSelection21496(){
    for(const t of qsa('.tool')){const on=!panMode&&t.dataset.tool===state.tool;t.classList.toggle('active',on);t.setAttribute('aria-pressed',String(on));}
    const hand=qs('#panBtn');hand.classList.toggle('on',panMode);hand.setAttribute('aria-pressed',String(panMode));
  }
  function togglePan(on){if(panning){const id=panStart.id;panning=false;try{viewport.releasePointerCapture(id)}catch{}}panMode=on;toneHover=null;drawOverlay();syncToolSelection21496();viewport.style.cursor=on?'grab':'crosshair';}
  function setupSplitter21492(){
    const app=qs('#app'),dock=qs('#pfDock21492'),grip=qs('#pfSplit21492'),palette=qs('#quickPalette'),quick=dock.querySelector('.pf-quick');
    // Android has a stable tool layout; old saved splitter sizes are ignored.
    grip.hidden=true;grip.tabIndex=-1;grip.setAttribute('aria-hidden','true');
    app.style.removeProperty('--pf-side21492');app.style.removeProperty('--pf-bottom21492');
    app.dataset.paletteRows21492='1';app.classList.remove('pf-palette-expanded21492');
    palette.style.setProperty('--pf-palette-rows21492','1');
    window.addEventListener('resize',()=>requestAnimationFrame(()=>drawOverlay()));
    requestAnimationFrame(()=>fitCanvas());
  }
  function setupStudio(){
    qs("#modalBackdrop").inert=true;qs("#inspector").inert=true;
    qsa("#tabs button").forEach(b=>{b.setAttribute("aria-selected",String(b.classList.contains("active")));b.setAttribute("aria-controls","pf-panel-"+b.dataset.tab);});
    qsa("#inspector [data-panel]").forEach(b=>{b.id=b.id||"pf-panel-"+b.dataset.panel;b.setAttribute("role","tabpanel");});
    const shortLabels={pencil:"Кисть",eraser:"Ластик",fill:"Заливка",picker:"Пипетка",line:"Линия",rect:"Рамка",ellipse:"Эллипс",select:"Выбор",lighten:"Свет",darken:"Тень",noise:"Зерно",smooth:"Сглаж."};
    const labelNames={pencil:'Карандаш',eraser:'Ластик',fill:'Заливка',picker:'Пипетка',lighten:'Осветление',darken:'Затемнение',noise:'Зерно',smooth:'Сглаживание',line:'Линия',rect:'Рамка',ellipse:'Эллипс',select:'Выделение'};
    qsa('.tool').forEach(b=>{const k=b.dataset.tool;b.innerHTML=pfIcon(k)+'<b>'+shortLabels[k]+'</b>';b.setAttribute('aria-label',labelNames[k]);if(b.dataset.brushSettings){b.title=labelNames[k]+' — удержание 0,5 с: настройки';b.setAttribute('aria-description','Удерживайте полсекунды для настроек кисти');}b.addEventListener('click',()=>togglePan(false));});
    const bindTonePair=(rangeId,numberId,key,min,max)=>{
      const range=qs('#'+rangeId),number=qs('#'+numberId);
      const apply=value=>{
        if(String(value).trim()==='')return;
        const parsed=Number(value);if(!Number.isFinite(parsed))return;
        const next=clamp(Math.round(parsed),min,max);
        state[key]=next;range.value=number.value=String(next);tonePanelCache='';
        markDirty();drawOverlay();
      };
      range.addEventListener('input',()=>apply(range.value));
      number.addEventListener('input',()=>apply(number.value));
      number.addEventListener('change',()=>{if(number.value.trim()==='')number.value=String(state[key]);else apply(number.value);});
    };
    bindTonePair('toneStrengthRange','toneStrengthNumber','toneStrength',1,100);
    bindTonePair('toneSoftnessRange','toneSoftnessNumber','toneSoftness',0,100);
    qs('#toneAccumulate').addEventListener('change',()=>{
      state.toneAccumulate=qs('#toneAccumulate').checked;tonePanelCache='';markDirty();drawOverlay();
    });
    for(const [id,icon,label,show] of [['undoBtn','undo','Отменить',false],['redoBtn','redo','Повторить',false],['newBtn','new','Новый',true],['openBtn','open','Импорт',true],['galleryBtn','folder','Проекты',true],['saveBtn','save','Сохранить',true],['exportBtn','export','Экспорт',true],['menuBtn','sliders','Настройки',false],['fileBtn','menu','Файл',false],['backBtn','back','Назад в FXstudio',false],['panBtn','hand','Панорама холста',false],['recolorBtn','recolor','Перекрас',false],['clearSelectionBtn','clear','Снять выделение',false],['fitBtn','fit','Вписать',true],['swapColorsBtn','swap','Поменять цвета',false],['addLayerBtn','plus','Добавить слой',false],['duplicateLayerBtn','duplicate','Дублировать слой',false],['closeInspector','clear','Закрыть настройки',false]])iconButton(id,icon,label,show);
    qs('.logo').innerHTML=pfIcon('pixel');
    qs('#panBtn').onclick=()=>togglePan(!panMode);
    qs('#recolorBtn').onclick=fastRecolorDialog;qs('#fastRecolorBtn').onclick=fastRecolorDialog;qs('#filterBtn').onclick=qs('#filterPanelBtn').onclick=openFilters;iconButton('filterBtn','fx','Фильтры',true);

    for(const bar of [qs('#palette'),qs('#quickPalette')])bar.addEventListener('wheel',e=>{if(!e.deltaY&&!e.deltaX)return;e.preventDefault();const colors=recentColors21487();if(!colors.length)return;const i=colors.findIndex(c=>c.toUpperCase()===state.primary.toUpperCase()),step=(e.deltaY||e.deltaX)>0?1:-1;state.primary=colors[(Math.max(0,i)+step+colors.length)%colors.length];qs('#primaryColor').value=state.primary;refreshQuick();markDirty();const target=[...bar.children].find(b=>b.title?.toUpperCase()===state.primary.toUpperCase());if(target){const a=bar.getBoundingClientRect(),r=target.getBoundingClientRect();if(r.left<a.left)bar.scrollLeft+=r.left-a.left;else if(r.right>a.right)bar.scrollLeft+=r.right-a.right;if(r.top<a.top)bar.scrollTop+=r.top-a.top;else if(r.bottom>a.bottom)bar.scrollTop+=r.bottom-a.bottom;}},{passive:false});
    iconButton('layersQuickBtn','layers','Слои',true);iconButton('menuBtn','sliders','Настройки',true);
    iconButton('recolorBtn','recolor','Перекрас',true);iconButton('panBtn','hand','Холст',true);
    iconButton('clearSelectionBtn','clear','Снять',true);iconButton('copyQuickBtn','duplicate','Копия',true);
    iconButton('fileBtn','more','Файл',false);iconButton('modalClose','clear','Закрыть',false);
    qs('#copyQuickBtn').onclick=()=>void copySelection();
    const openPanel=tab=>{qs("#toastRegion")?.replaceChildren();const panel=qs('#inspector');panel.inert=false;panel.dataset.openedFrom=tab==='layers'?'layersQuickBtn':'menuBtn';qs('[data-tab="'+tab+'"]').click();panel.classList.add('open');qs('#drawerBackdrop').classList.add('show');};
    qs('#layersQuickBtn').onclick=()=>openPanel('layers');qs('#menuBtn').onclick=()=>openPanel('tool');
    for(const [id,key] of [['tapUndoToggle','tapUndo'],['tapRedoToggle','tapRedo'],['majorLinesToggle','majorLines'],['fillReferenceToggle21493','fillReference']]){
      const el=qs('#'+id);el.checked=editorPrefs[key];el.onchange=()=>{editorPrefs[key]=el.checked;fillReference21491=editorPrefs.fillReference;try{localStorage.setItem('fx.pixel.prefs',JSON.stringify(editorPrefs));}catch{}drawOverlay();updateGestureHint();};
    }
    const updateGestureHint=()=>{qs('#emptyHint').textContent=(editorPrefs.tapUndo?'Два пальца: отмена · ':'')+'Щипок: масштаб';};updateGestureHint();
    const gestureHint=qs('#emptyHint'),gestureHintKey='fx.pixel.gestureHintSeen.v1';
    try{if(localStorage.getItem(gestureHintKey)==='1')gestureHint.hidden=true;}catch{}
    const dismissGestureHint=()=>{if(gestureHint.hidden)return;gestureHint.hidden=true;try{localStorage.setItem(gestureHintKey,'1');}catch{}};
    document.addEventListener('pointerdown',dismissGestureHint,{capture:true,once:true});
    document.addEventListener('keydown',dismissGestureHint,{capture:true,once:true});
    qs('#viewport').setAttribute('aria-label','Холст. Два пальца — отмена, три — повтор, щипок — масштаб.');

    qs('#quickColor').oninput=e=>{if(/^#[0-9a-f]{6}$/i.test(e.target.value)){chooseColor21487(e.target.value);}};
    qs('#quickColorBtn').onclick=()=>void chooseEditorColor('primaryColor','Основной цвет');
    qs('#primaryColorBtn').onclick=()=>void chooseEditorColor('primaryColor','Основной цвет');
    qs('#secondaryColorBtn').onclick=()=>void chooseEditorColor('secondaryColor','Вторичный цвет');
    qs('#backgroundCycleBtn').onclick=()=>{++previewRequest21497;previewMode=previewModes[(previewModes.indexOf(previewMode)+1)%previewModes.length];savePreviewBackground();};
    qs('#backgroundCustomBtn').onclick=async()=>{const request=++previewRequest21497,value=await pickColor(previewCustom,'Цвет фона');if(request===previewRequest21497&&value&&/^#[0-9a-f]{6}$/i.test(value)){previewCustom=value;previewMode='custom';savePreviewBackground();}};
    applyPreviewBackground();
    qs('#modalBody').addEventListener('click',async e=>{
      const button=e.target.closest('[data-color-for]');if(!button)return;
      const input=qs('#'+button.dataset.colorFor);if(!input)return;
      button.disabled=true;
      try{const value=await pickColor(input.value,button.dataset.colorLabel||'Выбор цвета');if(!value)return;if(!input.isConnected)return;rememberColor21487(value);renderPalette();markDirty();input.value=value;button.style.setProperty('--swatch',value);const code=button.querySelector('code');if(code)code.textContent=value.toUpperCase();input.dispatchEvent(new Event('input',{bubbles:true}));}
      finally{button.disabled=false;}
    });
    qs('#quickBrush').onclick=()=>{
      if(state.tool==='select'){selectionOptions21486();return;}
      const tone=state.tool==='lighten'||state.tool==='darken',noise=state.tool==='noise',smooth=state.tool==='smooth';
      const names={pencil:'Кисть',eraser:'Ластик',line:'Линия',rect:'Рамка',ellipse:'Эллипс',lighten:'Осветление',darken:'Тень',noise:'Зерно',smooth:'Сглаживание'};
      const extraRange=(key,label,max,min=0)=>'<label class="pf-slider86">'+label+'<input id="brush86-'+key+'" type="range" min="'+min+'" max="'+max+'" value="'+state[key]+'"><output id="brushOut86-'+key+'">'+state[key]+(key==='smoothRadius'?' px':'%')+'</output></label>';
      const extraCheck=(key,label)=>'<label class="pf-brush-check"><input id="brush86-'+key+'" type="checkbox" '+(state[key]?'checked':'')+'>'+label+'</label>';
      const extra=noise?extraRange('noiseStrength','Сила',100)+extraRange('noiseDensity','Плотность',100)+extraRange('noiseSoftness','Мягкость',100)+extraCheck('noiseColor','Цветное зерно')+extraCheck('noiseAccumulate','Накопление за штрих'):smooth?'<label>Режим<select id="smoothMode86"><option value="blur">Сглаживание</option><option value="smudge">Растирание</option></select></label>'+extraRange('smoothStrength','Сила',100)+extraRange('smoothRadius','Радиус',4,1)+extraRange('smoothSoftness','Мягкость',100)+extraCheck('smoothAccumulate','Накопление за штрих')+'<p class="pf-help86">Цвет смешивается только внутри непрозрачных пикселей. Альфа сохраняется.</p>':'';
      const toneFields=tone?'<section class="pf-brush-tone"><label>Сила, %<div class="pf-filter-number"><input id="quickToneStrength" type="range" min="1" max="100" step="1" value="'+state.toneStrength+'"><input id="quickToneStrengthNumber" type="number" min="1" max="100" step="1" value="'+state.toneStrength+'" aria-label="Точная сила эффекта"></div></label><label>Мягкость края, %<div class="pf-filter-number"><input id="quickToneSoftness" type="range" min="0" max="100" step="1" value="'+state.toneSoftness+'"><input id="quickToneSoftnessNumber" type="number" min="0" max="100" step="1" value="'+state.toneSoftness+'" aria-label="Точная мягкость края"></div></label><label class="pf-brush-check"><input id="quickToneAccumulate" type="checkbox" '+(state.toneAccumulate?'checked':'')+'> Накопление при повторном нанесении</label><div class="pf-tone-preview"><canvas id="quickTonePreview" width="64" height="48" aria-label="Предпросмотр кисти"></canvas><div class="pf-tone-preview-copy"><strong>Предпросмотр</strong><span id="quickToneDelta"></span><small id="quickToneHint"></small></div></div></section>':'';
      showModal('Настройки: '+(names[state.tool]||'кисть'),'<div class="modal-form pf-brush-settings"><label>Размер, px<div class="pf-filter-number"><input id="quickSize" type="range" min="1" max="16" value="'+state.brushSize+'"><input id="quickSizeNumber" type="number" min="1" max="16" value="'+state.brushSize+'" aria-label="Точный размер кисти"></div></label><label>Форма<select id="quickShape"><option value="square">Квадрат</option><option value="circle">Круг</option></select></label>'+toneFields+extra+'<label>Симметрия<select id="quickSymmetry"><option value="none">Нет</option><option value="x">По вертикали</option><option value="y">По горизонтали</option><option value="xy">По обеим осям</option></select></label></div>','<button id="modalCancel" class="accent">Готово</button>');
      qs('#quickShape').value=state.brushShape;qs('#quickSymmetry').value=state.symmetry;
      function options21480(id,icons){
        const sel=qs('#'+id),group=document.createElement('div');group.className='pf-brush-options21480';group.setAttribute('role','group');group.setAttribute('aria-label',sel.parentElement.firstChild.textContent.trim());
        const sync=()=>[...group.children].forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.value===sel.value)));
        for(const [i,opt] of [...sel.options].entries()){
          const b=document.createElement('button');b.type='button';b.dataset.value=opt.value;b.innerHTML=icons[i]+'<span>'+opt.textContent+'</span>';
          b.onclick=()=>{sel.value=opt.value;sel.dispatchEvent(new Event('change',{bubbles:true}));sync();};group.append(b);
        }sel.hidden=true;sel.after(group);sync();sel.addEventListener('change',sync);
      }
      options21480('quickShape',[pfIcon('rect'),pfIcon('ellipse')]);
      options21480('quickSymmetry',['<span class="pf-brush-symbol">—</span>','<span class="pf-brush-symbol">↕</span>','<span class="pf-brush-symbol">↔</span>','<span class="pf-brush-symbol">+</span>']);
      const preview=()=>{
        if(!tone)return;
        drawToneBrushPreview(qs('#quickTonePreview'));
        const delta=toneDelta(state,state.tool,0,0);
        qs('#quickToneDelta').textContent=Math.round(delta/255*100)+'% к '+(state.tool==='darken'?'чёрному':'белому');
        qs('#quickToneHint').textContent=state.brushSize<=2?'Мягкость действует от 3 px.':'Мягкость: '+state.toneSoftness+'%';
      };
      const refresh=()=>{tonePanelCache='';markDirty();refreshQuick();drawOverlay();preview();};
      const pair=(rid,nid,key,min,max,after)=>{
        const range=qs('#'+rid),number=qs('#'+nid);
        const apply=v=>{
          if(String(v).trim()===''||!Number.isFinite(Number(v)))return;
          state[key]=clamp(Math.round(Number(v)),min,max);
          range.value=number.value=String(state[key]);
          after?.();refresh();
        };
        range.oninput=e=>apply(e.target.value);
        number.oninput=e=>apply(e.target.value);
        number.onchange=e=>{if(e.target.value.trim()==='')number.value=String(state[key]);else apply(e.target.value);};
      };
      pair('quickSize','quickSizeNumber','brushSize',1,16,()=>{
        qs('#brushSize').value=String(state.brushSize);
        qs('#brushSizeOut').textContent=state.brushSize+' px';
      });
      qs('#quickShape').onchange=e=>{state.brushShape=qs('#brushShape').value=e.target.value;refresh();};
      qs('#quickSymmetry').onchange=e=>{state.symmetry=qs('#symmetry').value=e.target.value;refresh();};
      if(tone){
        pair('quickToneStrength','quickToneStrengthNumber','toneStrength',1,100);
        pair('quickToneSoftness','quickToneSoftnessNumber','toneSoftness',0,100);
        qs('#quickToneAccumulate').onchange=e=>{state.toneAccumulate=e.target.checked;refresh();};
        preview();
      }
      for(const key of ['noiseStrength','noiseDensity','noiseSoftness','smoothStrength','smoothRadius','smoothSoftness','noiseColor','noiseAccumulate','smoothAccumulate']){const el=qs('#brush86-'+key);if(!el)continue;el.oninput=()=>{state[key]=el.type==='checkbox'?el.checked:+el.value;const out=qs('#brushOut86-'+key);if(out)out.textContent=state[key]+(key==='smoothRadius'?' px':'%');refresh();};}
      if(smooth){qs('#smoothMode86').value=state.smoothMode;qs('#smoothMode86').onchange=e=>{state.smoothMode=e.target.value;refresh();};}
      qs('#modalCancel').onclick=closeModal;
    };
    qs('#fileBtn').onclick=()=>{closeDrawer();fileMenu();};
    qs('#backBtn').onclick=requestExit;
    qs('#selectionCopyBtn').onclick=()=>void copySelection();qs('#selectionPaste21483').onclick=pasteSelection21483;
    qs('#selectionDeleteBtn').onclick=deleteSelection;
    qs('#selectionCutBtn').onclick=()=>void copySelection(true);
    qs('#libraryBtn').hidden=true;qs('#libraryBtn').style.setProperty('display','none','important');qs('#libraryBtn').onclick=()=>liteNotice21500();
    qs('#blockBtn').hidden=true;qs('#blockBtn').style.setProperty('display','none','important');qs('#blockBtn').onclick=()=>liteNotice21500();
    if(!embedded){qs('#backBtn').hidden=true;qs('#libraryBtn').hidden=true;qs('#libraryBtn').style.setProperty('display','none','important');qs('#libraryBtn').onclick=()=>liteNotice21500();qs('#blockBtn').hidden=true;qs('#blockBtn').style.setProperty('display','none','important');qs('#blockBtn').onclick=()=>liteNotice21500();}
    for(const id of ['primaryColor','secondaryColor','swapColorsBtn','brushSize'])qs('#'+id).addEventListener('input',refreshQuick);
    qs('#swapColorsBtn').addEventListener('click',refreshQuick);
    qs('#tabs').addEventListener('click',()=>{if(qs('[data-panel="minecraft"]').classList.contains('active')){renderTilePreview(display);validateTexture(display);}});
    let landscape=innerWidth>innerHeight;window.addEventListener('resize',()=>{if(drawing||panning)return;const next=innerWidth>innerHeight;if(next!==landscape){landscape=next;fitCanvas();}else applyStage();});
    refreshQuick();setupSplitter21492();setupShortcuts21495();
  }
  function fileMenu(){
    const rows=[['new','Новый проект','newBtn'],['open','Импорт изображения','openBtn'],['folder','Мои работы','galleryBtn'],['save','Сохранить в галерею','saveBtn'],['export','Экспорт изображения на устройство','exportBtn'],['export','Скачать проект (.pforge.json)','downloadProjectBtn'],['open','Открыть проект (.pforge.json)','openProjectBtn'],['layers','Ресурс-пак ZIP','resourcePackBtn']];
    // Lite: image export is external only.
    showModal('Файл','<div class="pf-file-grid">'+rows.map(([ic,label,id])=>'<button data-file-action="'+id+'">'+pfIcon(ic)+label+'</button>').join('')+'</div>','<button id="modalCancel">Закрыть</button>');
    qsa('[data-file-action]').forEach(b=>b.onclick=()=>{closeModal();qs('#'+b.dataset.fileAction).click();});qs('#modalCancel').onclick=closeModal;
  }
  function recolorData(data,from,to,mode,tolerance,selection=null){
    const src=hexToRgba(from),dst=hexToRgba(to),d=data.data,threshold=tolerance*4.41672956,lum=(r,g,b)=>.2126*r+.7152*g+.0722*b,dl=lum(dst.r,dst.g,dst.b),sl=lum(src.r,src.g,src.b);
    let count=0;
    for(let i=0;i<d.length;i+=4){if(!d[i+3]||(selection?.mask&&!selection.mask[i/4]))continue;const r=d[i],g=d[i+1],b=d[i+2];
      if(!['all','solid'].includes(mode)&&Math.hypot(r-src.r,g-src.g,b-src.b)>threshold)continue;
      let rr=dst.r,gg=dst.g,bb=dst.b;
      if(mode!=='exact'&&mode!=='solid'){const l=lum(r,g,b),target=clamp(mode==='all'?l+dl-128:l+dl-sl),delta=target-dl;rr=clamp(dst.r+delta);gg=clamp(dst.g+delta);bb=clamp(dst.b+delta);}
      rr=Math.round(rr);gg=Math.round(gg);bb=Math.round(bb);if(rr===r&&gg===g&&bb===b)continue;d[i]=rr;d[i+1]=gg;d[i+2]=bb;count++;
    }return count;
  }
  function themedSelect21487(select,descriptions={}){
    const wrapper=document.createElement('div');wrapper.className='pf-select87';select.before(wrapper);wrapper.append(select);select.hidden=true;select.tabIndex=-1;
    const trigger=document.createElement('button');trigger.type='button';trigger.className='pf-select-trigger87';trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-label',select.id==='recolorMode'?'Режим перекраса':'Область перекраса');trigger.innerHTML='<span></span><i aria-hidden="true">⌄</i>';wrapper.append(trigger);
    const list=document.createElement('div');list.className='pf-select-list87';list.hidden=true;list.setAttribute('role','radiogroup');list.setAttribute('aria-label',trigger.getAttribute('aria-label'));wrapper.append(list);
    for(const opt of select.options){const b=document.createElement('button');b.type='button';b.dataset.value=opt.value;b.setAttribute('role','radio');b.innerHTML='<span><b>'+escapeHtml(opt.textContent)+'</b>'+(descriptions[opt.value]?'<small>'+escapeHtml(descriptions[opt.value])+'</small>':'')+'</span><i></i>';b.onclick=()=>{select.value=opt.value;select.dispatchEvent(new Event('input',{bubbles:true}));select.dispatchEvent(new Event('change',{bubbles:true}));close();trigger.focus({preventScroll:true});};list.append(b);}
    const sync=()=>{trigger.querySelector('span').textContent=select.selectedOptions[0]?.textContent||'';for(const b of list.children)b.setAttribute('aria-checked',String(b.dataset.value===select.value));};
    const close=()=>{list.hidden=true;trigger.setAttribute('aria-expanded','false');};trigger.onclick=()=>{if(!list.hidden)close();else{document.querySelectorAll('.pf-select-list87').forEach(l=>{l.hidden=true;l.previousElementSibling.setAttribute('aria-expanded','false');});list.hidden=false;trigger.setAttribute('aria-expanded','true');requestAnimationFrame(()=>list.scrollIntoView({block:'nearest'}));}};
    wrapper.addEventListener('keydown',e=>{if(e.key==='Escape'&&!list.hidden){e.preventDefault();e.stopPropagation();close();trigger.focus();}});select.addEventListener('change',sync);select.addEventListener('input',sync);sync();
  }
  document.addEventListener('pointerdown',e=>{for(const w of qsa('.pf-select87'))if(!w.contains(e.target)){w.querySelector('.pf-select-list87').hidden=true;w.querySelector('.pf-select-trigger87').setAttribute('aria-expanded','false');}},true);
  function fastRecolorDialog(){
    const l=activeLayer(state);if(lockedGuard(l))return;
    const rect=state.selection?normalizeRect(state.selection,state.width,state.height):{x:0,y:0,w:state.width,h:state.height};
    if(!rect.w||!rect.h)return;
    const selected=state.selection?'Выделение · активный слой':'Активный слой';
    const selection=state.selection?{...rect,mask:Uint8Array.from({length:rect.w*rect.h},(_,i)=>selectionMask21486(state.selection,rect.x+i%rect.w,rect.y+Math.floor(i/rect.w))?1:0)}:null;
    showModal('Быстрый перекрас','<div class="pf-recolor-previews pf-recolor-previews86"><div><canvas id="recolorBefore"></canvas>До</div><div><canvas id="recolorAfter"></canvas>После</div></div><div class="pf-recolor-controls pf-recolor-controls86"><label>Режим<select id="recolorMode">'+(selection?'<option value="solid">Перекрасить выделение</option>':'')+'<option value="exact">Замена цвета</option><option value="shaded">Замена с оттенками</option><option value="all">Тонировать всё</option></select></label><label>Исходный цвет<div class="pf-color-picker-row"><input id="recolorFrom" type="text" value="'+state.primary+'" hidden><button type="button" class="pf-color-trigger" data-color-for="recolorFrom" data-color-label="Исходный цвет" style="--swatch:'+state.primary+'"><span></span><code>'+state.primary.toUpperCase()+'</code></button></div></label><label>Новый цвет<div class="pf-color-picker-row"><input id="recolorTo" type="text" value="'+(selection?state.primary:state.secondary)+'" hidden><button type="button" class="pf-color-trigger" data-color-for="recolorTo" data-color-label="Целевой цвет" style="--swatch:'+(selection?state.primary:state.secondary)+'"><span></span><code>'+(selection?state.primary:state.secondary).toUpperCase()+'</code></button></div></label><label>Допуск <span class="pf-inline-range86"><input id="recolorTolerance" type="range" min="0" max="100" value="0"><output id="recolorToleranceOut">0%</output></span></label><label>Область<select id="recolorScope"><option value="active">'+selected+'</option><option value="all">'+(selection?'Выделение · все доступные слои':'Все видимые незаблокированные слои')+'</option></select></label></div><div id="recolorCount" class="pf-recolor-count"></div>','<button id="modalCancel">Отмена</button><button id="applyRecolor" class="accent">Применить</button>');
    themedSelect21487(qs('#recolorMode'),{solid:'Все непрозрачные пиксели внутри выделения',exact:'Точная замена выбранного цвета',shaded:'С сохранением светлых и тёмных оттенков',all:'Тонирование всех непрозрачных пикселей'});themedSelect21487(qs('#recolorScope'));
    const sampleCanvas=document.createElement('canvas');sampleCanvas.id='pfRecolorSample88';sampleCanvas.hidden=true;sampleCanvas.width=state.width;sampleCanvas.height=state.height;qs('#modalBody').append(sampleCanvas);
    function updateSample88(){const ctx=sampleCanvas.getContext('2d');ctx.clearRect(0,0,state.width,state.height);ctx.drawImage(qs('#recolorScope').value==='all'?composite(state):l.canvas,0,0);}
    updateSample88();qs('#recolorScope').addEventListener('input',updateSample88);qs('#recolorScope').addEventListener('change',updateSample88);
    const a=qs('#recolorBefore'),b=qs('#recolorAfter');
    for(const c of [a,b]){c.width=rect.w;c.height=rect.h;}
    const options=()=>[qs('#recolorFrom').value,qs('#recolorTo').value,qs('#recolorMode').value,+qs('#recolorTolerance').value];
    const targets=()=>qs('#recolorScope').value==='all'?state.layers.filter(v=>v.visible&&!v.locked):[l];
    function changes(collect=false){
      const opts=options(),layers=targets(),patches=[];let count=0;
      const all=qs('#recolorScope').value==='all',beforeCtx=a.getContext('2d'),afterCtx=b.getContext('2d');
      if(!collect){beforeCtx.clearRect(0,0,rect.w,rect.h);afterCtx.clearRect(0,0,rect.w,rect.h);}
      const temp=document.createElement('canvas');temp.width=rect.w;temp.height=rect.h;const tx=temp.getContext('2d');
      for(const layer of (all?state.layers.filter(v=>v.visible):[l])){
        const before=layer.ctx.getImageData(rect.x,rect.y,rect.w,rect.h),after=new ImageData(new Uint8ClampedArray(before.data),rect.w,rect.h);
        const n=layers.includes(layer)?recolorData(after,...opts,selection):0;count+=n;
        if(collect){if(n)patches.push({layerId:layer.id,rect,before,after});continue;}
        for(const [ctx,img] of [[beforeCtx,before],[afterCtx,after]]){
          tx.putImageData(img,0,0);ctx.save();if(all){ctx.globalAlpha=layer.opacity;ctx.globalCompositeOperation=layer.blend;}ctx.drawImage(temp,0,0);ctx.restore();
        }
      }
      return {count,patches};
    }
    let raf=0;function preview(){raf=0;if(!b.isConnected)return;const {count}=changes();qs('#recolorCount').textContent=count+' пикс. изменится'+(selection?' · только выделение':'')+' · прозрачность сохранена';qs('#recolorToleranceOut').textContent=qs('#recolorTolerance').value+'%';const all=['all','solid'].includes(qs('#recolorMode').value);qs('#recolorFrom').disabled=qs('#recolorTolerance').disabled=all;qs('[data-color-for="recolorFrom"]').disabled=all;}
    for(const id of ['recolorFrom','recolorTo','recolorMode','recolorTolerance','recolorScope']){qs('#'+id).oninput=qs('#'+id).onchange=()=>{if(!raf)raf=requestAnimationFrame(preview);};}preview();
    qs('#modalCancel').onclick=closeModal;
    qs('#applyRecolor').onclick=()=>{const layers=targets();if(rect.w*rect.h*8*layers.length>history.maxBytes){toast('Слишком большой результат для истории','warn');return;}const {patches}=changes(true);if(!patches.length){toast('Подходящих пикселей нет');return;}apply(patches,state.layers,true);if(history.push('Быстрый перекрас',patches))markDirty();closeModal();render();toast('Перекрас применён');};
  }
  // Pixel-preserving, deterministic raster filters. Work on a copy until Apply.
  const filterCatalog={
    curves:{name:'Кривые яркости',group:'Цвет',fields:[['shadowLift','Тени',-64,64,15,''],['midLift','Полутона',-96,96,0,''],['lightLift','Свет',-64,64,-15,'']]},
    balance:{name:'Цветовой баланс',group:'Цвет',fields:[['red','Голубой / красный',-100,100,20],['green','Пурпурный / зелёный',-100,100,0],['blue','Жёлтый / синий',-100,100,-15],['preserve','Сохранение яркости',0,100,100]]},
    temperature:{name:'Температура и оттенок',group:'Цвет',fields:[['warm','Температура',-100,100,25],['tint','Оттенок',-100,100,0]]},
    threshold:{name:'Порог яркости',group:'Палитра',fields:[['threshold','Порог',0,255,128,''],['strength','Смешивание',0,100,100]]},
    sepia:{name:'Сепия',group:'Цвет',fields:[['strength','Смешивание',0,100,100]]},
    outlineFx:{name:'Внешний контур',group:'Стиль слоя',fields:[['ink','Цвет','color','#111827'],['radius','Толщина, px',1,8,1,''],['strength','Непрозрачность',0,100,100]]},
    shadowFx:{name:'Падающая тень',group:'Стиль слоя',fields:[['ink','Цвет','color','#111827'],['dx','Смещение X, px',-24,24,2,''],['dy','Смещение Y, px',-24,24,2,''],['radius','Мягкость, px',0,8,1,''],['strength','Непрозрачность',0,100,65]]},
    glowFx:{name:'Внешнее свечение',group:'Стиль слоя',fields:[['ink','Цвет','color','#62e0ff'],['radius','Радиус, px',1,8,3,''],['strength','Непрозрачность',0,100,75]]},

    color:{name:'Цветокоррекция',group:'Цвет',fields:[['brightness','Яркость',-100,100,0],['contrast','Контраст',-100,100,0],['saturation','Насыщенность',-100,100,0],['hue','Тон',-180,180,0,'°']]},
    levels:{name:'Уровни',group:'Цвет',fields:[['black','Чёрная точка',0,254,0,''],['white','Белая точка',1,255,255,''],['gamma','Гамма × 100',25,300,100,'']]},
    gradient:{name:'Карта градиента',group:'Цвет',fields:[['shadow','Цвет теней','color','#162b46'],['light','Цвет света','color','#9ee3d6'],['strength','Смешивание',0,100,100]]},
    poster:{name:'Постеризация',group:'Палитра',fields:[['levels','Градаций на канал',2,16,5,''],['dither','Дизеринг',0,100,0]]},
    palette:{name:'По палитре',group:'Палитра',fields:[['dither','Дизеринг',0,100,25],['strength','Смешивание',0,100,100]]},
    grayscale:{name:'Чёрно-белый',group:'Цвет',fields:[['strength','Смешивание',0,100,100]]},
    invert:{name:'Инверсия',group:'Цвет',fields:[['strength','Смешивание',0,100,100]]},
    sharpen:{name:'Резкость',group:'Детали',fields:[['strength','Интенсивность',0,100,35],['radius','Радиус, px',1,3,1,'']]},
    blur:{name:'Размытие по пикселям',group:'Детали',fields:[['strength','Смешивание',0,100,50],['radius','Радиус, px',1,4,1,'']]},
    bevel:{name:'Рельеф и свет',group:'Детали',fields:[['strength','Рельеф',0,100,45],['angle','Направление света',0,359,135,'°'],['radius','Глубина, px',1,3,1,'']]},
    grain:{name:'Зерно',group:'Детали',fields:[['strength','Интенсивность',0,100,18],['seed','Случайное число',1,9999,42,'']]},
    mosaic:{name:'Мозаика',group:'Детали',fields:[['size','Размер ячейки, px',1,16,2,''],['strength','Смешивание',0,100,100]]}
  };
  const filterLum=(r,g,b)=>.2126*r+.7152*g+.0722*b;
  const filterCopy=data=>new ImageData(new Uint8ClampedArray(data.data),data.width,data.height);
  // Exact disk dilation: monotonic sliding maxima on rows, then combine the
  // rows at the matching vertical offsets. Alpha bytes are not rounded twice.
  function diskAlpha(data,w,h,r){
    const out=new Uint8Array(w*h),row=new Uint8Array(w*h),q=new Int32Array(w);
    const groups=new Map();
    for(let dy=-r;dy<=r;dy++){const dx=Math.floor(Math.sqrt(r*r-dy*dy));if(!groups.has(dx))groups.set(dx,[]);groups.get(dx).push(dy);}
    for(const [dx,offsets] of groups){
      for(let y=0;y<h;y++){
        const base=y*w;let head=0,tail=0,end=-1;
        for(let x=0;x<w;x++){
          const right=Math.min(w-1,x+dx),left=x-dx;
          while(end<right){end++;const v=data[(base+end)*4+3];while(tail>head&&data[(base+q[tail-1])*4+3]<=v)tail--;q[tail++]=end;}
          while(tail>head&&q[head]<left)head++;
          row[base+x]=tail>head?data[(base+q[head])*4+3]:0;
        }
      }
      for(const dy of offsets)for(let y=Math.max(0,-dy);y<Math.min(h,h-dy);y++){
        const dst=y*w,src=(y+dy)*w;
        for(let x=0;x<w;x++)if(row[src+x]>out[dst+x])out[dst+x]=row[src+x];
      }
    }
    return out;
  }
  // Layer styles composite behind existing pixels and never erase the source.
  function styleFilter(source,id,p){
    const w=source.width,h=source.height,d=source.data,out=filterCopy(source),a=out.data;
    const c=hexToRgba(p.ink||'#111827'),strength=clamp(p.strength??100,0,100)/100;
    const radius=clamp(Math.round(p.radius??1),0,8),n=w*h;
    const alpha=(x,y)=>x>=0&&y>=0&&x<w&&y<h?d[(y*w+x)*4+3]/255:0;
    const disk=(id==='outlineFx'||id==='shadowFx')?diskAlpha(d,w,h,radius):null;
    let field=null;
    if(id==='glowFx'&&radius){
      const tmp=new Float32Array(n);field=new Float32Array(n);const span=radius*2+1;
      for(let y=0;y<h;y++){let sum=0;for(let x=-radius;x<=radius;x++)sum+=alpha(x,y);for(let x=0;x<w;x++){tmp[y*w+x]=sum/span;sum+=alpha(x+radius+1,y)-alpha(x-radius,y);}}
      const sample=(x,y)=>x>=0&&x<w&&y>=0&&y<h?tmp[y*w+x]:0;
      for(let x=0;x<w;x++){let sum=0;for(let y=-radius;y<=radius;y++)sum+=sample(x,y);for(let y=0;y<h;y++){field[y*w+x]=sum/span;sum+=sample(x,y+radius+1)-sample(x,y-radius);}}
    }
    const fieldAt=(x,y)=>x>=0&&x<w&&y>=0&&y<h?(field?field[y*w+x]:alpha(x,y)):0;
    let count=0;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=(y*w+x)*4,sa=d[i+3]/255;if(sa>=1)continue;
      let v=0;
      if(id==='outlineFx'){
        v=disk[y*w+x]/255;
      }else if(id==='shadowFx'){const sx=x-Math.round(p.dx||0),sy=y-Math.round(p.dy||0);v=sx>=0&&sy>=0&&sx<w&&sy<h?disk[sy*w+sx]/255:0;}
      else v=Math.min(1,fieldAt(x,y)*1.8);
      const ba=v*strength*(1-sa),oa=sa+ba;if(ba<.5/255)continue;
      a[i]=(d[i]*sa+c.r*ba)/oa;a[i+1]=(d[i+1]*sa+c.g*ba)/oa;a[i+2]=(d[i+2]*sa+c.b*ba)/oa;a[i+3]=255*oa;
      if(a[i]!==d[i]||a[i+1]!==d[i+1]||a[i+2]!==d[i+2]||a[i+3]!==d[i+3])count++;
    }
    return {image:out,count};
  }

  function filterHue(r,g,b,degrees){
    r/=255;g/=255;b/=255;const max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min,l=(max+min)/2;
    if(d===0)return [r*255,g*255,b*255];const s=d/(1-Math.abs(2*l-1));
    let h=max===r?((g-b)/d)%6:max===g?(b-r)/d+2:(r-g)/d+4;
    h=((h+degrees/60)%6+6)%6;const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs(h%2-1)),m=l-c/2;
    const a=h<1?[c,x,0]:h<2?[x,c,0]:h<3?[0,c,x]:h<4?[0,x,c]:h<5?[x,0,c]:[c,0,x];
    return a.map(v=>(v+m)*255);
  }
  function filterPixels(source,id,p,palette){
    if(['outlineFx','shadowFx','glowFx'].includes(id))return styleFilter(source,id,p);
    const out=filterCopy(source),d=source.data,target=out.data,w=source.width,h=source.height;
    const read=(x,y)=>{const k=(clamp(y,0,h-1)*w+clamp(x,0,w-1))*4;return [d[k],d[k+1],d[k+2],d[k+3]];};
    const bayer=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
    const colors=(palette||[]).filter(v=>/^#[0-9a-f]{6}$/i.test(v)).slice(0,256).map(v=>{const c=hexToRgba(v);return [c.r,c.g,c.b]});
    const shadow=hexToRgba(p.shadow||'#000000'),light=hexToRgba(p.light||'#ffffff'),strength=clamp(Number(p.strength??100),0,100)/100;
    const gamma=Math.max(.25,(p.gamma??100)/100),black=clamp(p.black??0,0,254),white=clamp(Math.max(black+1,p.white??255),1,255);
    if(id==='curves'||id==='levels'){
      const points=[0,clamp(64+p.shadowLift,0,128),clamp(128+p.midLift,32,224),clamp(192+p.lightLift,128,255),255];
      const lut=Uint8Array.from({length:256},(_,a)=>{const i=Math.min(3,Math.floor(a/64)),k=(a-i*64)/(i===3?63:64);return Math.round(clamp(id==='levels'?255*Math.pow(clamp((a-black)/(white-black),0,1),1/gamma):points[i]+(points[i+1]-points[i])*k));});
      let count=0;for(let i=0;i<d.length;i+=4){if(!d[i+3])continue;let changed=false;for(let j=0;j<3;j++){const v=lut[d[i+j]];changed||=v!==d[i+j];target[i+j]=v;}if(changed)count++;}
      return {image:out,count};
    }
    const radius=clamp(Math.round(p.radius||1),1,4),rad=(p.angle??135)*Math.PI/180,rx=Math.round(Math.cos(rad)*radius),ry=Math.round(-Math.sin(rad)*radius);
    const rng=seeded(p.seed||42),mosaic=Math.max(1,Math.round(p.size||1)),cells=new Map(),palCache=new Map();
    const stride=w+1,needAvg=['blur','sharpen','mosaic'].includes(id)&&!(id==='mosaic'&&mosaic===1),tables=needAvg?Array.from({length:4},()=>new Float64Array(stride*(h+1))):null;
    if(tables)for(let y=1;y<=h;y++){const sums=[0,0,0,0];for(let x=1;x<=w;x++){const i=((y-1)*w+x-1)*4,f=d[i+3]/255,k=y*stride+x;for(let j=0;j<4;j++){sums[j]+=j===3?f:d[i+j]*f;tables[j][k]=tables[j][k-stride]+sums[j];}}}
    function average(x0,y0,x1,y1){
      x0=Math.max(0,x0);y0=Math.max(0,y0);x1=Math.min(w,x1);y1=Math.min(h,y1);
      const sum=t=>t[y1*stride+x1]-t[y0*stride+x1]-t[y1*stride+x0]+t[y0*stride+x0],a=sum(tables[3]);
      return a>1e-8?tables.slice(0,3).map(t=>sum(t)/a):null;
    }
    let count=0;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=(y*w+x)*4;if(!d[i+3])continue;
      const r=d[i],g=d[i+1],b=d[i+2],l=filterLum(r,g,b);let v=[r,g,b],mix=strength;
      if(id==='color'){
        const s=1+(p.saturation||0)/100,c=p.contrast||0,k=c>=0?1+c/50:1+c/100,bright=(p.brightness||0)*2.55;
        v=v.map(a=>clamp((l+(a-l)*s-127.5)*k+127.5+bright));if(p.hue)v=filterHue(...v,p.hue);mix=1;
      }else if(id==='levels'){v=v.map(a=>255*Math.pow(clamp((a-black)/(white-black),0,1),1/gamma));mix=1;}
      else if(id==='gradient'){const k=l/255;v=[shadow.r+(light.r-shadow.r)*k,shadow.g+(light.g-shadow.g)*k,shadow.b+(light.b-shadow.b)*k];}
      else if(id==='curves'){
        const points=[0,clamp(64+p.shadowLift,0,128),clamp(128+p.midLift,32,224),clamp(192+p.lightLift,128,255),255];
        v=v.map(a=>{const i=Math.min(3,Math.floor(a/64)),k=(a-i*64)/(i===3?63:64);return points[i]+(points[i+1]-points[i])*k;});mix=1;
      }else if(id==='balance'){
        v=[r+p.red*1.6,g+p.green*1.6,b+p.blue*1.6];const shift=(filterLum(...v)-l)*p.preserve/100;v=v.map(a=>a-shift);mix=1;
      }else if(id==='temperature'){v=[r+p.warm*1.05+p.tint*.35,g-p.tint*.8,b-p.warm*1.05+p.tint*.35];mix=1;}
      else if(id==='threshold'){const a=l>=p.threshold?255:0;v=[a,a,a];}
      else if(id==='sepia'){v=[.393*r+.769*g+.189*b,.349*r+.686*g+.168*b,.272*r+.534*g+.131*b];}
      else if(id==='grayscale')v=[l,l,l];
      else if(id==='invert')v=[255-r,255-g,255-b];
      else if(id==='poster'){const n=clamp(Math.round(p.levels||5),2,16)-1,step=255/n,off=(bayer[(y%4)*4+x%4]/15-.5)*step*(p.dither||0)/100;v=v.map(a=>Math.round(clamp(a+off)/step)*step);mix=1;}
      else if(id==='palette'&&colors.length){
        const ditherIndex=p.dither?bayer[(y%4)*4+x%4]:0,off=(ditherIndex/15-.5)*64*(p.dither||0)/100,key=(r*65536+g*256+b)*16+ditherIndex;let best=Infinity;const hit=palCache.get(key);if(hit)v=hit;else{for(const c of colors){const k=(r+off-c[0])**2*.3+(g+off-c[1])**2*.59+(b+off-c[2])**2*.11;if(k<best){best=k;v=c;}}if(palCache.size<16384)palCache.set(key,v);}
      }else if(id==='sharpen'||id==='blur'){
        const avg=average(x-radius,y-radius,x+radius+1,y+radius+1);if(avg){v=id==='blur'?avg:v.map((a,j)=>a+(a-avg[j])*2);}
      }else if(id==='bevel'){
        const a=read(x+rx,y+ry),z=read(x-rx,y-ry);const A=a[3]?filterLum(...a):0,Z=z[3]?filterLum(...z):0;const shade=clamp((A-Z)*.8,-100,100);v=v.map(c=>c+shade);
      }else if(id==='grain'){const n=(rng()-.5)*100;v=v.map(c=>c+n);}
      else if(id==='mosaic'&&mosaic>1){const bx=Math.floor(x/mosaic)*mosaic,by=Math.floor(y/mosaic)*mosaic,key=by*w+bx;if(!cells.has(key))cells.set(key,average(bx,by,bx+mosaic,by+mosaic));v=cells.get(key)||v;}
      let changed=false;for(let j=0;j<3;j++){const val=Math.round(clamp(d[i+j]+(v[j]-d[i+j])*mix));changed||=val!==d[i+j];target[i+j]=val;}if(changed)count++;
    }
    return {image:out,count};
  }
  let stopFilterPreview=null;
  function openFilters(){
    const layer=activeLayer(state);if(lockedGuard(layer))return;
    const project=state,rect=state.selection?normalizeRect(state.selection,state.width,state.height):{x:0,y:0,w:state.width,h:state.height};
    if(!rect.w||!rect.h){toast('Выделение пустое','warn');return;}
    const source=layer.ctx.getImageData(rect.x,rect.y,rect.w,rect.h);
    const opts=Object.entries(filterCatalog),defaults=id=>Object.fromEntries(filterCatalog[id].fields.map(f=>[f[0],f[2]==='color'?f[3]:f[4]]));
    const groups=['Цвет','Палитра','Детали','Стиль слоя'];
    const previewHtml='<div class="pf-recolor-previews pf-filter-previews"><div><canvas id="filterBefore"></canvas>До</div><div><canvas id="filterAfter"></canvas>После</div></div>';
    const categoryHtml='<div class="pf-filter-select"><div class="pf-filter-tabs" role="tablist" aria-label="Категории фильтров">'+groups.map(group=>'<button type="button" role="tab" data-filter-category="'+group+'">'+group+'</button>').join('')+'</div>'+groups.map(group=>'<div class="pf-filter-chips" data-filter-group="'+group+'">'+opts.filter(([id,f])=>f.group===group).map(([id,f])=>'<button type="button" data-filter="'+id+'">'+f.name+'</button>').join('')+'</div>').join('')+'</div>';
    showModal('Обработка текстуры',previewHtml+categoryHtml+'<div class="pf-filter-stack-wrap"><div class="pf-filter-stack-head"><b>Цепочка обработки</b><button type="button" id="clearFilterStack">Очистить</button></div><div id="filterStack" class="pf-filter-stack" hidden></div><button type="button" id="addFilterEffect" class="pf-filter-add">Добавить эффект в обработку</button></div><div id="filterParams" class="pf-filter-params"></div><label class="pf-filter-scope">Область <select id="filterScope"><option value="active">'+(state.selection?'Выделение':'Активный слой')+'</option><option value="all">Все видимые незаблокированные слои</option></select></label><div id="filterCount" class="pf-recolor-count"></div>','<button id="resetFilter">Сбросить</button><button id="modalCancel">Отмена</button><button id="applyFilter" class="accent">Применить</button>');
    const before=qs('#filterBefore'),after=qs('#filterAfter'),params=qs('#filterParams');
    for(const c of [before,after]){c.width=rect.w;c.height=rect.h;}before.getContext('2d').putImageData(source,0,0);
    let id='color',p=defaults(id),raf=0,worker=null,workerFailed=false,busy=false,revision=0,closed=false,applying=false,applyWorker=null,pendingApply=null,stack=[],editingIndex=-1,draftActive=true,draftDirty=false;
    const valid=()=>!closed&&after.isConnected&&qs('#modalBackdrop').classList.contains('show')&&project===state;
    const status=()=>qs('#filterCount');
    function buildEffects(){
      const effects=stack.map(e=>({id:e.id,params:{...e.params}}));
      if(editingIndex>=0&&draftActive)effects[editingIndex]={id,params:{...p}};
      else if(editingIndex<0&&draftActive)effects.push({id,params:{...p}});
      return effects;
    }
    function countChanged(before,after){
      let count=0,a=before.data,b=after.data;
      for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2]||a[i+3]!==b[i+3])count++;
      return count;
    }
    function runEffects(input,effects,palette){
      let image=input;
      for(const effect of effects)image=filterPixels(image,effect.id,effect.params,palette).image;
      return {image,count:countChanged(input,image)};
    }
    function renderStack(){
      const box=qs('#filterStack');box.replaceChildren();
      stack.forEach((effect,index)=>{
        const item=document.createElement('div');item.className='pf-filter-stack-item';
        const select=document.createElement('button');select.type='button';select.className='pf-filter-stack-select'+(index===editingIndex?' on':'');
        select.textContent=(index+1)+'. '+filterCatalog[effect.id].name;
        select.onclick=()=>{
          if(editingIndex>=0)stack[editingIndex]={id,params:{...p}};
          else if(draftActive&&draftDirty)stack.push({id,params:{...p}});
          editingIndex=index;const selected=stack[index];id=selected.id;p={...selected.params};draftActive=true;draftDirty=false;controls();
        };
        const remove=document.createElement('button');remove.type='button';remove.className='pf-filter-stack-remove';remove.textContent='×';remove.setAttribute('aria-label','Удалить эффект');
        remove.onclick=()=>{
          stack.splice(index,1);
          if(editingIndex===index){editingIndex=-1;draftActive=false;draftDirty=false;id='color';p=defaults(id);controls();return;}
          if(editingIndex>index)editingIndex--;
          renderStack();queue();
        };
        item.append(select,remove);box.append(item);
      });
      box.hidden=!stack.length;
      qs('#addFilterEffect').textContent=editingIndex>=0?'Сохранить эффект':'Добавить эффект в обработку';
    }
    function selectEffect(next){
      if(editingIndex>=0)stack[editingIndex]={id,params:{...p}};
      editingIndex=-1;id=next;p=defaults(id);draftActive=true;draftDirty=false;controls();
    }
    function displayResult(r,filter,seq,background){
      if(!valid()||seq!==revision)return;
      maskImage21486(r.image,state.selection,source);r.count=countChanged(source,r.image);after.getContext('2d').putImageData(r.image,0,0);
      status().textContent=r.count+' пикселей изменено. '+(filterCatalog[filter].group==='Стиль слоя'?'Эффект может добавлять непрозрачность вокруг объекта.':'Альфа-канал сохранён.')+(qs('#filterScope').value==='all'?' Предпросмотр активного слоя.':'');
      after.dataset.processing=background?'worker':'local';
    }
    function dispose(){closed=true;if(raf)cancelAnimationFrame(raf);raf=0;worker?.terminate();worker=null;stopApplyWorker();qs('#app').inert=false;qs('#modalBackdrop').classList.remove('pf-filter-applying');qs('#modalBody').removeAttribute('aria-busy');stopFilterPreview=null;}
    stopFilterPreview=dispose;qs('#app').inert=true;
    function failWorker(){worker?.terminate();worker=null;workerFailed=true;busy=false;if(valid())queue();}
    function preview(){
      raf=0;if(!valid()||applying)return;const seq=revision,effects=buildEffects();
      if(!effects.length){displayResult({image:filterCopy(source),count:0},id,seq,false);return;}
      if(source.width*source.height>=65536&&!workerFailed&&typeof Worker==='function'){
        if(busy)return;
        if(!worker)try{
          worker=new Worker(new URL('filter-worker.js',location.href));
          worker.onerror=failWorker;worker.onmessageerror=failWorker;
          worker.onmessage=e=>{busy=false;if(!valid())return;const m=e.data;if(m.error){failWorker();return;}
            if(m.id!==revision){if(!raf)raf=requestAnimationFrame(preview);return;}
            displayResult({image:new ImageData(new Uint8ClampedArray(m.data),source.width,source.height),count:m.count},id,m.id,true);
          };
        }catch(e){workerFailed=true;worker=null;}
        if(worker){try{const bytes=new Uint8ClampedArray(source.data);busy=true;status().textContent='Предпросмотр цепочки эффектов…';worker.postMessage({id:seq,w:source.width,h:source.height,data:bytes.buffer,filters:effects,palette:[...state.palette]},[bytes.buffer]);return;}catch(e){worker?.terminate();worker=null;workerFailed=true;busy=false;}}
      }
      displayResult(runEffects(source,effects,state.palette),id,seq,false);
    }
    function queue(){if(applying)return;revision++;if(!raf)raf=requestAnimationFrame(preview);}

    function controls(){
      const group=filterCatalog[id].group;
      qsa('[data-filter-category]').forEach(b=>{const on=b.dataset.filterCategory===group;b.classList.toggle('on',on);b.setAttribute('aria-selected',String(on));});
      qsa('[data-filter-group]').forEach(b=>b.hidden=b.dataset.filterGroup!==group);
      qsa('[data-filter]').forEach(b=>{b.classList.toggle('on',b.dataset.filter===id);b.setAttribute('aria-pressed',String(b.dataset.filter===id));});
      const selected=qs('[data-filter="'+id+'"]'),strip=selected.parentElement;
      if(selected.offsetLeft<strip.scrollLeft||selected.offsetLeft+selected.offsetWidth>strip.scrollLeft+strip.clientWidth)strip.scrollLeft=Math.max(0,selected.offsetLeft-strip.clientWidth/3);
      params.replaceChildren();
      for(const f of filterCatalog[id].fields){
        const [key,label,min,max,def,unit='%']=f,row=document.createElement('label'),name=document.createElement('span');name.textContent=label;row.append(name);
        const input=document.createElement('input');input.setAttribute('aria-label',label);input.dataset.filterParam=key;
        if(min==='color'){
          const button=document.createElement('button');button.type='button';button.className='pf-color-trigger pf-filter-color';
          button.style.setProperty('--swatch',p[key]);button.innerHTML='<span></span><code>'+String(p[key]).toUpperCase()+'</code>';button.setAttribute('aria-label',label);
          button.onclick=async()=>{const value=await pickColor(p[key],label);if(!value)return;p[key]=value;draftActive=true;draftDirty=true;button.style.setProperty('--swatch',value);button.querySelector('code').textContent=value.toUpperCase();queue();};
          row.append(button);
        }else{
          input.type='range';input.min=min;input.max=max;input.step=1;input.value=p[key];
          const value=document.createElement('input');value.type='number';value.min=min;value.max=max;value.step=1;value.value=p[key];value.setAttribute('aria-label',label+' — точное значение');
          input.oninput=()=>{p[key]=+input.value;value.value=p[key];draftActive=true;draftDirty=true;queue();};
          value.onchange=()=>{p[key]=clamp(Number.isFinite(value.valueAsNumber)?value.valueAsNumber:def,min,max);input.value=value.value=p[key];draftActive=true;draftDirty=true;queue();};
          const line=document.createElement('div');line.className='pf-filter-number';line.append(input,value);row.append(line);
        }params.append(row);
      }renderStack();queue();
    }
    qsa('[data-filter]').forEach(b=>b.onclick=()=>{if(applying)return;selectEffect(b.dataset.filter);});
    qsa('[data-filter-category]').forEach(b=>b.onclick=()=>{if(applying)return;const next=opts.find(([_,f])=>f.group===b.dataset.filterCategory)?.[0];if(next&&filterCatalog[id].group!==b.dataset.filterCategory)selectEffect(next);});
    qs('#addFilterEffect').onclick=()=>{
      if(applying)return;
      if(editingIndex>=0)stack[editingIndex]={id,params:{...p}};
      else if(draftActive)stack.push({id,params:{...p}});
      editingIndex=-1;draftActive=false;draftDirty=false;renderStack();queue();
    };
    qs('#clearFilterStack').onclick=()=>{stack.length=0;editingIndex=-1;id='color';p=defaults(id);draftActive=false;draftDirty=false;controls();};
    qs('#resetFilter').onclick=()=>{stack.length=0;editingIndex=-1;id='color';p=defaults(id);draftActive=true;draftDirty=false;controls();};
    qs('#filterScope').onchange=queue;
    qs('#modalCancel').onclick=closeModal;
    // All layer results are staged before a single undoable commit.
    function setApplying(value){
      applying=value;
      const root=qs('#modalBackdrop');
      root.classList.toggle('pf-filter-applying',value);
      qs('#modalBody').setAttribute('aria-busy',String(value));
      for(const node of qsa('#modalBody button,#modalBody input,#modalBody select,#resetFilter,#applyFilter'))node.disabled=value;
      qs('#modalCancel').textContent=value?'Отменить обработку':'Отмена';
      if(value)qs('#modalCancel').focus();
    }
    function stopApplyWorker(){
      if(applyWorker){applyWorker.terminate();applyWorker=null;}
      if(pendingApply){const reject=pendingApply;pendingApply=null;reject(new Error('Обработка отменена'));}
    }
    function workerApply(source,filters,palette,seq){
      return new Promise((resolve,reject)=>{
        let timer=0,settled=false;
        const finish=(error,result)=>{
          if(settled)return;settled=true;clearTimeout(timer);pendingApply=null;
          if(error)reject(error);else resolve(result);
        };
        pendingApply=err=>finish(err);
        try{
          if(!applyWorker)applyWorker=new Worker(new URL('filter-worker.js',location.href));
          applyWorker.onmessage=e=>{
            const m=e.data;if(m.id!==seq)return;
            if(m.error){finish(Error(m.error));return;}
            try{finish(null,{image:new ImageData(new Uint8ClampedArray(m.data),source.width,source.height),count:m.count});}catch(err){finish(err);}
          };
          applyWorker.onerror=()=>finish(Error('Фоновый обработчик недоступен'));
          applyWorker.onmessageerror=()=>finish(Error('Ошибка передачи текстуры'));
          timer=setTimeout(()=>finish(Error('Превышено время обработки')),30000);
          const bytes=new Uint8ClampedArray(source.data);
          applyWorker.postMessage({id:seq,w:source.width,h:source.height,data:bytes.buffer,filters,palette},[bytes.buffer]);
        }catch(e){finish(e);}
      });
    }
    function commitBatch(jobs,patches,label,dimensions){
      if(!valid()||state.width!==dimensions[0]||state.height!==dimensions[1])return;
      // Do not overwrite a layer modified, deleted or locked during processing.
      for(const j of jobs){
        const l=state.layers.find(l=>l.id===j.layer.id);
        if(l!==j.layer||!l.visible||l.locked||!samePixels(j.before,l.ctx.getImageData(rect.x,rect.y,rect.w,rect.h)))throw Error('Слои изменились. Примените эффект ещё раз.');
      }
      const written=[];
      try{
        for(const patch of patches){const l=state.layers.find(l=>l.id===patch.layerId);l.ctx.putImageData(patch.after,rect.x,rect.y);written.push(patch);}
        if(history.push(label,patches))markDirty();
      }catch(e){for(const patch of written)state.layers.find(l=>l.id===patch.layerId)?.ctx.putImageData(patch.before,rect.x,rect.y);throw e;}
      closeModal();render();toast(patches.length?label+' применена':'Изменений нет');
    }
    qs('#applyFilter').onclick=async()=>{
      if(applying||!valid())return;
      const effects=buildEffects(),palette=[...state.palette],dimensions=[state.width,state.height];
      if(!effects.length){toast('Добавь эффект перед применением','warn');return;}
      const label=effects.map(e=>filterCatalog[e.id].name).join(' + ');
      const layers=qs('#filterScope').value==='all'?state.layers.filter(l=>l.visible&&!l.locked):[layer].filter(l=>l.visible&&!l.locked);
      const jobs=[],patches=[];
      if(!layers.length){toast('Нет доступных слоёв','warn');return;}
      if(rect.w*rect.h*8*layers.length>history.maxBytes){toast('Результат слишком большой для истории. Применяй эффекты к одному слою.','warn');return;}
      try{
        for(const l of layers)jobs.push({layer:l,before:l.ctx.getImageData(rect.x,rect.y,rect.w,rect.h)});
        const asynchronous=rect.w*rect.h*layers.length>=65536||layers.length>1;
        if(asynchronous){
          setApplying(true);
          if(raf)cancelAnimationFrame(raf);raf=0;worker?.terminate();worker=null;busy=false;
          status().textContent='Подготовка цепочки эффектов…';status().dataset.applyMode='worker';
          await new Promise(resolve=>setTimeout(resolve,0));
        }
        let fallback=typeof Worker!=='function';
        for(let i=0;i<jobs.length;i++){
          if(!valid())return;
          const j=jobs[i];let result;
          if(asynchronous){
            status().textContent='Обработка слоя '+(i+1)+' из '+jobs.length+'…';
            if(!fallback)try{result=await workerApply(j.before,effects,palette,i+1);}catch(e){if(!valid())return;stopApplyWorker();fallback=true;}
            if(!valid())return;
            if(fallback){status().dataset.applyMode='local';await new Promise(resolve=>setTimeout(resolve,0));if(!valid())return;result=runEffects(j.before,effects,palette);}
          }else result=runEffects(j.before,effects,palette);
          maskImage21486(result.image,state.selection,j.before);if(countChanged(j.before,result.image))patches.push({layerId:j.layer.id,rect,before:j.before,after:result.image});
        }
        if(!valid())return;
        if(asynchronous){status().textContent='Финальная проверка…';await new Promise(resolve=>setTimeout(resolve,0));if(!valid())return;}
        commitBatch(jobs,patches,label,dimensions);
      }catch(e){if(valid()){stopApplyWorker();setApplying(false);status().textContent=e.message;toast(e.message,'error');queue();}}
    };
    controls();preview();
  }

  const embedded=window.parent!==window&&new URLSearchParams(location.search).get('fx')==='1';
  const channel='fxstudio-pixel-editor-v1',pendingRPC=new Map();let sequence=0,exiting=false,liveColorTarget21492=null,liveColorLast21492='';
  function syncLiveColor21492(){if(!embedded||!liveColorTarget21492)return;const color=String(liveColorTarget21492==='primaryColor'?state.primary:state.secondary).toUpperCase();if(color===liveColorLast21492)return;liveColorLast21492=color;window.parent.postMessage({channel,op:'sync-live-color',target:liveColorTarget21492,color},'*');}
  function rpc(op,value){if(!embedded)return Promise.reject(Error('Нет связи с FXstudio'));return new Promise((resolve,reject)=>{const id=++sequence;const timer=setTimeout(()=>{pendingRPC.delete(id);reject(Error('FXstudio не ответил'));},op==='pick-color'?180000:60000);pendingRPC.set(id,{resolve,reject,timer});window.parent.postMessage({channel,id,op,value},'*');});}
  window.addEventListener('message',e=>{if(!embedded||e.source!==window.parent||e.data?.channel!==channel)return;const m=e.data;if(m.op==='live-color-closed'){if(liveColorTarget21492===m.target){liveColorTarget21492=null;liveColorLast21492='';}return;}if(['live-color','live-color-commit','live-color-cancel'].includes(m.op)){if(['primaryColor','secondaryColor'].includes(m.target)&&/^#[0-9a-f]{6}$/i.test(m.color||'')){const k=m.target==='primaryColor'?'primary':'secondary',color=m.color.toUpperCase(),input=qs('#'+m.target);if(input){const changed=state[k].toUpperCase()!==color;liveColorLast21492=color;state[k]=color;input.value=color;if(m.op==='live-color-commit'){rememberColor21487(color);renderPalette();markDirty();}else if(m.op==='live-color-cancel'&&changed){markDirty();}refreshQuick();}}return;}if(m.op==='request-close'){void requestExit();return;}const p=pendingRPC.get(m.id);if(!p)return;clearTimeout(p.timer);pendingRPC.delete(m.id);m.error?p.reject(Error(m.error)):p.resolve(m.result);});
  async function pickColor(value,label){
    if(!embedded){toast('Открой Pixel Editor из FXstudio для выбора цвета','warn');return null;}
    try{return await rpc('pick-color',{value,label,pixelRecolor:!!qs('#pfRecolorSample88')?.isConnected&&qs('#modalBackdrop').classList.contains('show')&&['Исходный цвет','Целевой цвет'].includes(label)});}
    catch(e){toast(e.message||'Не удалось открыть выбор цвета','error');return null;}
  }
  async function requestExit(){
    if(!embedded||exiting)return;
    exiting=true;
    if(stopFilterPreview)closeModal();if(moveSession21486)cancelMove21486();
    try{window.clearTimeout(autosaveTimer);await writeRecovery(await serialize(state));await rpc('exit');}
    catch(e){toast(e.message,'error');exiting=false;}
  }
  async function sendToLibrary(){try{const blob=await canvasBlob(composite(state));await rpc('image',{blob,name:sanitizeName(state.projectName)+'.png'});toast('Изображение добавлено в базу FXstudio');}catch(e){toast(e.message,'error');}}
  async function sendToBlock(){try{const blob=await canvasBlob(composite(state));await rpc('block',{blob,name:state.projectName});toast('Текстура добавлена в «Мои блоки»');}catch(e){toast(e.message,'error');}}


  // The key mapping, accessible names, tooltip and help all share one registry.
  const shortcuts21495=[];
  function registerShortcuts21495(){
    const click=id=>()=>{const el=qs('#'+id);if(el&&!el.disabled)el.click();};
    const add=(name,keys,codes,run,targets=[],opts={})=>shortcuts21495.push({name,keys,codes,run,targets,...opts});
    const tool=(name,key,id,detail='')=>add(name,key,['Key'+key],()=>qs('[data-tool="'+id+'"]').click(),['[data-tool="'+id+'"]'],{detail,group:'Инструменты'});
    const brushHint='ПКМ / удержание — настройки кисти';
    for(const [name,key,id,detail] of [['Кисть','B','pencil',brushHint],['Ластик','E','eraser',brushHint],['Заливка','G','fill'],['Пипетка','I','picker'],['Линия','L','line'],['Рамка','U','rect'],['Эллипс','O','ellipse'],['Выделение','M','select'],['Осветление','J','lighten',brushHint],['Затемнение','K','darken',brushHint],['Зерно','N','noise',brushHint]])tool(name,key,id,detail);
    add('Сглаживание','Shift + S',['KeyS'],()=>qs('[data-tool=smooth]').click(),['[data-tool=smooth]'],{shift:true,group:'Инструменты',detail:brushHint});
    add('Панорама холста','H',['KeyH'],()=>togglePan(true),['#panBtn'],{group:'Инструменты',detail:'Пробел — временная рука'});
    add('Временная панорама','Space',['Space'],()=>{spaceDown=true;viewport.style.cursor='grab';},[],{group:'Инструменты'});
    const button=(name,keys,codes,id,opts={},aliases=[])=>add(name,keys,codes,click(id),['#'+id,...aliases],opts);
    const panels={group:'Панели и цвет'},edit={group:'Редактирование',ctrl:true},file={group:'Файл',ctrl:true},view={group:'Холст'};
    button('Основной цвет','C',['KeyC'],'quickColorBtn',panels,['#primaryColorBtn']);
    button('Вторичный цвет','Shift + C',['KeyC'],'secondaryColorBtn',{...panels,shift:true});
    button('Поменять цвета','X',['KeyX'],'swapColorsBtn',panels);
    button('Слои','F7',['F7'],'layersQuickBtn',panels);
    button('Фильтры','F',['KeyF'],'filterBtn',panels,['#filterPanelBtn']);
    button('Перекрас','R',['KeyR'],'recolorBtn',panels,['#fastRecolorBtn']);
    button('Настройки',',',['Comma'],'menuBtn',panels);
    add('Горячие клавиши','F1',['F1'],()=>{click('menuBtn')();const list=qs('#pfKeysHelp21495');list.open=true;list.scrollIntoView({block:'nearest'});},['#pfKeysHelp21495>summary'],panels);
    button('Отменить','Ctrl + Z',['KeyZ'],'undoBtn',edit);
    button('Повторить','Ctrl + Y',['KeyY'],'redoBtn',edit);
    add('Повторить','Ctrl + Shift + Z',['KeyZ'],redo,[],{...edit,shift:true});
    add('Выделить весь холст','Ctrl + A',['KeyA'],()=>{const before=snapshotSelection21487();state.selection={x:0,y:0,w:state.width,h:state.height};recordSelection21487('Выделить весь холст',before);drawOverlay();},[],edit);
    button('Снять выделение','Ctrl + D',['KeyD'],'clearSelectionBtn',edit);
    button('Копировать выделение','Ctrl + C',['KeyC'],'selectionCopyBtn',edit,['#copyQuickBtn']);
    button('Вырезать выделение','Ctrl + X',['KeyX'],'selectionCutBtn',edit);
    add('Вставить выделение','Ctrl + V',['KeyV'],()=>{if(clipboard21483)pasteSelection21483();},['#selectionPaste21483'],edit);
    button('Удалить выделенные пиксели','Delete',['Delete','Backspace'],'selectionDeleteBtn',{group:'Редактирование'});
    add('Размер кисти −','[ / −',['BracketLeft','Minus'],()=>resizeBrush21495(-1),['#quickBrush'],{...view,repeat:true});
    add('Размер кисти +','] / =',['BracketRight','Equal'],()=>resizeBrush21495(1),['#quickBrush'],{...view,repeat:true});
    button('Вписать холст','0',['Digit0'],'fitBtn',view);
    button('Масштаб 100%','1',['Digit1'],'zoom100Btn',view);
    add('Масштаб 200%','2',['Digit2'],()=>setZoom(2),[],view);
    button('Сетка',"Ctrl + '",['Quote'],'gridToggle',{...view,ctrl:true},['label:has(#gridToggle)']);
    button('Сменить фон предпросмотра','Shift + B',['KeyB'],'backgroundCycleBtn',{...view,shift:true});
    button('Новый проект','Ctrl + N',['KeyN'],'newBtn',file);
    button('Импорт изображения','Ctrl + O',['KeyO'],'openBtn',file);
    button('Сохранить проект','Ctrl + S',['KeyS'],'saveBtn',file);
    button('Экспорт изображения','Ctrl + Shift + E',['KeyE'],'exportBtn',{...file,shift:true});
    button('Мои работы','Ctrl + Shift + O',['KeyO'],'galleryBtn',{...file,shift:true});
    button('Добавить слой','Ctrl + Shift + N',['KeyN'],'addLayerBtn',{...edit,shift:true});
    button('Дублировать слой','Ctrl + J',['KeyJ'],'duplicateLayerBtn',edit);
    // Escape is handled by the existing modal/selection lifecycle, not duplicated.
    add('Закрыть окно / снять выделение','Esc',[],()=>{},['#closeInspector','#modalClose'],{group:'Редактирование'});
  }
  function resizeBrush21495(delta){const el=qs('#brushSize');el.value=String(clamp(state.brushSize+delta,1,16));el.dispatchEvent(new Event('input',{bubbles:true}));}
  function setupShortcuts21495(){
    registerShortcuts21495();
    const registry=new Map();
    for(const k of shortcuts21495)for(const selector of k.targets){const el=qs(selector);if(!el)continue;const list=registry.get(el)||[];list.push(k);registry.set(el,list);}
    const tip=document.createElement('div');tip.id='pfShortcutTip21495';tip.className='pf-shortcut-tip21495';tip.setAttribute('role','tooltip');tip.hidden=true;document.body.append(tip);
    const describe=(el)=>registry.get(el)||(el.dataset.fileAction?registry.get(qs('#'+el.dataset.fileAction)):null);
    const match=target=>{if(!(target instanceof Element))return null;const el=target.closest('button,label,summary');return el&&describe(el)?el:null;};
    let hovered=null,timer=0,focused=null;
    const hide=()=>{clearTimeout(timer);tip.hidden=true;if(hovered)hovered.removeAttribute('aria-describedby');if(focused)focused.removeAttribute('aria-describedby');hovered=focused=null;};
    const show=el=>{
      const list=describe(el);if(!list||!el.isConnected||!el.getClientRects().length)return;
      const title=document.createElement('strong');title.textContent=el.id==='quickBrush'?'Размер кисти':list[0].name;
      const row=document.createElement('div');row.className='pf-tip-row21495';row.append(title);
      const key=document.createElement('kbd');key.textContent=list.map(x=>x.keys).join(' · ');row.append(key);tip.replaceChildren(row);
      if(list[0].detail){const detail=document.createElement('small');detail.textContent=list[0].detail;tip.append(detail);}
      tip.hidden=false;el.setAttribute('aria-describedby',tip.id);
      const r=el.getBoundingClientRect(),t=tip.getBoundingClientRect();
      let x=Math.max(8,Math.min(innerWidth-t.width-8,r.left+(r.width-t.width)/2)),y=r.bottom+8;
      if(y+t.height>innerHeight-8)y=Math.max(8,r.top-t.height-8);
      tip.style.left=x+'px';tip.style.top=y+'px';
    };
    for(const [el,list] of registry){
      el.removeAttribute('title');el.setAttribute('aria-keyshortcuts',list.flatMap(k=>k.codes.map(c=>(k.ctrl?'Control+':'')+(k.shift?'Shift+':'')+c.replace(/^Key|^Digit/,''))).join(' ').replace('BracketLeft','[').replace('BracketRight',']').replace('Comma',',').replace('Quote',"'").replace('Equal','=').replace('Minus','-'));
    }
    document.addEventListener('pointerover',e=>{if(e.pointerType!=='mouse'&&e.pointerType!=='pen')return;const el=match(e.target);if(!el||el===hovered)return;hide();hovered=el;timer=setTimeout(()=>show(el),350);});
    document.addEventListener('pointerout',e=>{if(hovered&&!hovered.contains(e.relatedTarget))hide();});
    document.addEventListener('focusin',e=>{const el=match(e.target);if(el&&el.matches(':focus-visible')){hide();focused=el;show(el);}});
    document.addEventListener('focusout',hide);document.addEventListener('pointerdown',hide,true);document.addEventListener('keydown',hide,true);document.addEventListener('scroll',hide,true);window.addEventListener('blur',hide);window.addEventListener('resize',hide);
    const help=qs('#pfKeysHelp21495');const groups=new Map();
    for(const k of shortcuts21495){const list=groups.get(k.group)||[];list.push(k);groups.set(k.group,list);}
    for(const [name,items] of groups){const section=document.createElement('section'),h=document.createElement('h4');h.textContent=name;section.append(h);for(const k of items){const row=document.createElement('div');row.className='pf-key-help-row21495';const text=document.createElement('span'),key=document.createElement('kbd');text.textContent=k.name;key.textContent=k.keys;row.append(text,key);section.append(row);}help.append(section);}
  }
  bind();setupStudio();setupCanvas();if(embedded)void rpc("ready").then(()=>maybeRestore()).catch(e=>toast(e.message,"error"));else void maybeRestore();
})();




;(()=>{const editable=e=>e instanceof Element&&!!e.closest('input:not([type=button]):not([type=checkbox]):not([type=range]):not([type=color]),textarea,[contenteditable=true]');document.addEventListener('selectstart',e=>{if(!editable(e.target))e.preventDefault();},true);document.addEventListener('contextmenu',e=>{if(!editable(e.target)&&!e.target.closest('.tool,.swatch,#quickPalette'))e.preventDefault();},true);})();
