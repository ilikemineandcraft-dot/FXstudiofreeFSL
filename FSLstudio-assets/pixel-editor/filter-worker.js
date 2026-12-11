  function clamp(n, min = 0, max = 255) {
    return Math.max(min, Math.min(max, n));
  }
  function hexToRgba(hex) {
    const raw = hex.replace("#", "").trim();
    const full = raw.length === 3 ? raw.split("").map((c) => c + c).join("") : raw.padEnd(6, "0").slice(0, 6);
    return { r: parseInt(full.slice(0, 2), 16) || 0, g: parseInt(full.slice(2, 4), 16) || 0, b: parseInt(full.slice(4, 6), 16) || 0, a: 255 };
  }
  function seeded(seed) {
    let s = seed >>> 0 || 1;
    return () => {
      s = s * 1664525 + 1013904223 >>> 0;
      return s / 4294967296;
    };
  }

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

self.onmessage=e=>{const m=e.data;try{
  const source=new ImageData(new Uint8ClampedArray(m.data),m.w,m.h);
  const filters=Array.isArray(m.filters)?m.filters:[{id:m.filter,params:m.params}];
  let image=source;
  for(const item of filters)image=filterPixels(image,item.id,item.params,m.palette).image;
  let count=0,a=source.data,b=image.data;
  for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2]||a[i+3]!==b[i+3])count++;
  self.postMessage({id:m.id,data:image.data.buffer,count},[image.data.buffer]);
}catch(e){self.postMessage({id:m.id,error:String(e.message||e)});}};
