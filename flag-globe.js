(function () {
    if (typeof THREE === "undefined") return;
    const wrap = document.getElementById("flag-globe-wrap");
    if (!wrap) return;

const tip=document.getElementById('flag-globe-tip');
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(45,1,0.1,300);
camera.position.set(0,3,17);camera.lookAt(0,-.1,0);   // looks at the middle of the scene, so it sits centred (a touch high) on screen
const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
wrap.insertBefore(renderer.domElement,wrap.firstChild);
renderer.setClearColor(0x000000,0);
renderer.outputEncoding=THREE.sRGBEncoding;
// second transparent canvas on top: draws only the selected flag, so the background can be blurred without blurring the flag
const renderer2=new THREE.WebGLRenderer({antialias:true,alpha:true});renderer2.setPixelRatio(Math.min(devicePixelRatio,2));renderer2.setClearColor(0x000000,0);renderer2.outputEncoding=THREE.sRGBEncoding;
wrap.appendChild(renderer2.domElement);Object.assign(renderer2.domElement.style,{position:'absolute',left:'0',top:'0',pointerEvents:'none'});
renderer.domElement.style.transition='filter .45s ease, opacity .45s ease';
const maxAniso=renderer.capabilities.getMaxAnisotropy();

/* ---------- Lights (soft, toy-like look) ---------- */
scene.add(new THREE.AmbientLight(0xffffff,0.35));
scene.add(new THREE.HemisphereLight(0xcdeeff,0x1b4f86,0.75));
const key=new THREE.DirectionalLight(0xffffff,1.25); key.position.set(-6,8,12); scene.add(key);
const rimL=new THREE.PointLight(0x66bbff,0.5,80); rimL.position.set(10,-4,-8); scene.add(rimL);

/* ---------- Stars ---------- */
(function(){
  const n=2600,pos=new Float32Array(n*3),col=new Float32Array(n*3);
  for(let i=0;i<n;i++){const r=110+Math.random()*80,t=Math.random()*6.283,p=Math.acos(2*Math.random()-1);
    pos[i*3]=r*Math.sin(p)*Math.cos(t);pos[i*3+1]=r*Math.cos(p);pos[i*3+2]=r*Math.sin(p)*Math.sin(t);
    const b=.55+Math.random()*.45;col[i*3]=b;col[i*3+1]=b*.92;col[i*3+2]=b;}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('color',new THREE.BufferAttribute(col,3));
  /* stars removed for the white background */
})();

const root=new THREE.Group(); scene.add(root);

/* ---------- Texture loading ---------- */
const loader=new THREE.TextureLoader(); loader.crossOrigin='anonymous';
function loadTry(urls,ok){let i=0;(function next(){ if(i>=urls.length)return;
  loader.load(urls[i++],t=>ok(t),undefined,next);})();}
const TJ='https://threejs.org/examples/textures/planets/';
const GH='https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/planets/';
const TG='https://cdn.jsdelivr.net/npm/three-globe@2.31.0/example/img/';

/* ---------- Stylised 3D-toy Earth: blue ocean + raised green continents ---------- */
const EW=2048,EH=1024;
function fallbackMask(){ // coarse hand-drawn continents (used only if the real map can't be downloaded)
  const c=document.createElement('canvas');c.width=EW;c.height=EH;const x=c.getContext('2d');
  x.fillStyle='#fff';x.fillRect(0,0,EW,EH);x.fillStyle='#000';
  const P=(lo,la)=>[(lo+180)/360*EW,(90-la)/180*EH];
  [
   [[-168,66],[-156,71],[-125,70],[-95,72],[-80,73],[-62,60],[-55,52],[-66,45],[-76,38],[-81,31],[-80,25],[-84,30],[-90,29],[-97,26],[-97,20],[-87,21],[-83,10],[-78,8],[-86,12],[-92,15],[-105,20],[-110,24],[-115,30],[-124,40],[-124,48],[-135,58],[-150,60],[-165,60]],
   [[-55,60],[-45,60],[-20,70],[-20,82],[-60,82],[-70,76]],
   [[-78,8],[-60,10],[-50,0],[-35,-6],[-40,-22],[-48,-28],[-58,-38],[-66,-46],[-70,-54],[-74,-48],[-72,-30],[-70,-18],[-81,-6],[-80,2]],
   [[-10,36],[-9,43],[-2,48],[2,51],[8,54],[10,58],[5,62],[15,69],[28,71],[40,67],[40,55],[30,46],[28,41],[22,37],[15,38],[8,44],[0,38]],
   [[-17,21],[-10,32],[-6,36],[10,37],[32,31],[34,28],[43,12],[51,12],[40,-4],[40,-15],[35,-25],[20,-35],[15,-28],[12,-10],[9,4],[-8,5],[-17,14]],
   [[28,41],[40,55],[40,67],[60,70],[100,78],[140,72],[170,68],[160,58],[142,52],[135,43],[122,40],[122,30],[110,20],[106,10],[100,2],[98,15],[92,22],[80,10],[72,20],[67,25],[57,25],[50,30],[44,12],[36,28],[34,31],[36,36]],
   [[114,-22],[122,-18],[131,-12],[142,-11],[146,-19],[153,-28],[150,-37],[140,-38],[130,-32],[115,-34]],
   [[-180,-72],[180,-72],[180,-90],[-180,-90]]
  ].forEach(poly=>{x.beginPath();poly.forEach((p,i)=>{const q=P(p[0],p[1]);i?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1]);});x.closePath();x.fill();});
  return c;
}
function maskFromImage(img){const c=document.createElement('canvas');c.width=EW;c.height=EH;c.getContext('2d').drawImage(img,0,0,EW,EH);return c;}

function stylizeEarth(maskCanvas){
  const md=maskCanvas.getContext('2d').getImageData(0,0,EW,EH).data;
  const land=new Uint8Array(EW*EH);
  for(let i=0;i<EW*EH;i++){land[i]=md[i*4]<115?1:0;}
  let cnt=0;for(let i=0;i<EW*EH;i++)cnt+=land[i];
  if(cnt>EW*EH*.55)for(let i=0;i<EW*EH;i++)land[i]=land[i]?0:1;   // mask was the other way round
  const cc=document.createElement('canvas');cc.width=EW;cc.height=EH;const cx=cc.getContext('2d');
  const img=cx.createImageData(EW,EH),d=img.data;
  const DX=3,DY=5;
  for(let y=0;y<EH;y++){
    const lat=90-y/EH*180, t=y/EH;
    // ocean: lighter at top, deeper at bottom (like the reference)
    const oR=40-18*t|0, oG=170-70*t|0, oB=222-60*t|0;
    for(let x=0;x<EW;x++){
      const i=y*EW+x,p=i*4;
      const wall=(x>=DX&&y>=DY)?land[(y-DY)*EW+(x-DX)]:0;
      if(land[i]){
        {const g=Math.abs(lat)/90;d[p]=126+g*40|0;d[p+1]=190+g*10|0;d[p+2]=72+g*50|0;}
        d[p+3]=255;
      }else if(wall){
        {d[p]=52;d[p+1]=112;d[p+2]=44;}
        d[p+3]=255;
      }else{d[p]=oR;d[p+1]=oG;d[p+2]=oB;d[p+3]=255;}
    }
  }
  cx.putImageData(img,0,0);
  // height map for raised look
  const hc=document.createElement('canvas');hc.width=EW;hc.height=EH;const hx=hc.getContext('2d');
  const himg=hx.createImageData(EW,EH);
  for(let i=0;i<EW*EH;i++){const v=land[i]?255:0;himg.data[i*4]=v;himg.data[i*4+1]=v;himg.data[i*4+2]=v;himg.data[i*4+3]=255;}
  hx.putImageData(himg,0,0);
  const hb=document.createElement('canvas');hb.width=EW;hb.height=EH;const hbx=hb.getContext('2d');
  try{hbx.filter='blur(2.5px)';}catch(e){}
  hbx.drawImage(hc,0,0);
  const map=new THREE.CanvasTexture(cc),bump=new THREE.CanvasTexture(hb);
  map.anisotropy=maxAniso;map.encoding=THREE.sRGBEncoding;
  return {map,bump};
}

const earthMat=new THREE.MeshStandardMaterial({roughness:.55,metalness:0,bumpScale:5});
function applyEarth(maskCanvas){
  const s=stylizeEarth(maskCanvas);
  if(earthMat.map)earthMat.map.dispose();if(earthMat.bumpMap)earthMat.bumpMap.dispose();
  earthMat.map=s.map;earthMat.bumpMap=s.bump;earthMat.needsUpdate=true;
}
/* ---------- 3D logo coin (replaces the Earth) ---------- */
const LOGO=window.FLAG_GLOBE_COIN_LOGO||'pictur%20and%20video%20logo/flag-globe-coin-logo.png';
const CR=3.0,CT=0.62;                      // radius, thickness
const coin=new THREE.Group();scene.add(coin);   // coin lives outside root so it never tilts with the scene
const coinMeshes=[];
(function(){
  const gold=new THREE.MeshStandardMaterial({color:0xc9a04a,roughness:.38,metalness:.55,emissive:0x2a1d06});
  // reeded (milled) edge: fine vertical ridges, a polished band in the middle and bright beveled lips
  const RW=4096,RH=256,rc=document.createElement('canvas');rc.width=RW;rc.height=RH;const rx=rc.getContext('2d');
  const bc=document.createElement('canvas');bc.width=RW;bc.height=RH;const bx=bc.getContext('2d');
  const vg=rx.createLinearGradient(0,0,0,RH);
  [[0,'#7a5518'],[.08,'#fff1b8'],[.16,'#d8aa45'],[.42,'#b88a2c'],[.5,'#ffe9a0'],[.58,'#b88a2c'],[.84,'#d8aa45'],[.92,'#fff1b8'],[1,'#7a5518']].forEach(a=>vg.addColorStop(a[0],a[1]));
  rx.fillStyle=vg;rx.fillRect(0,0,RW,RH);
  bx.fillStyle='#808080';bx.fillRect(0,0,RW,RH);
  const N=360,step=RW/N,y0=RH*.17,y1=RH*.83;
  for(let i=0;i<N;i++){
    const x0=i*step;
    const rg=rx.createLinearGradient(x0,0,x0+step,0);
    rg.addColorStop(0,'rgba(70,45,10,.55)');rg.addColorStop(.35,'rgba(255,240,180,.55)');rg.addColorStop(.6,'rgba(255,225,140,.15)');rg.addColorStop(1,'rgba(70,45,10,.55)');
    rx.fillStyle=rg;rx.fillRect(x0,y0,step,RH*.25);rx.fillRect(x0,RH*.58,step,y1-RH*.58);
    const hg=bx.createLinearGradient(x0,0,x0+step,0);hg.addColorStop(0,'#202020');hg.addColorStop(.45,'#ffffff');hg.addColorStop(1,'#202020');
    bx.fillStyle=hg;bx.fillRect(x0,y0,step,RH*.25);bx.fillRect(x0,RH*.58,step,y1-RH*.58);
  }
  // middle band: small engraved diamonds
  for(let i=0;i<120;i++){const cx=(i+.5)*RW/120,cy=RH/2,w=RW/120*.32,h=RH*.045;
    rx.fillStyle='#8f6a24';bx.fillStyle='#303030';
    [rx,bx].forEach(c=>{c.beginPath();c.moveTo(cx-w,cy);c.lineTo(cx,cy-h);c.lineTo(cx+w,cy);c.lineTo(cx,cy+h);c.closePath();c.fill();});}
  rx.fillStyle='rgba(60,38,8,.8)';[y0-2,y1,RH*.42-2,RH*.58].forEach(y=>rx.fillRect(0,y,RW,3));
  const rimTex=new THREE.CanvasTexture(rc);rimTex.anisotropy=maxAniso;rimTex.encoding=THREE.sRGBEncoding;
  const rimBump=new THREE.CanvasTexture(bc);
  const rimMat=new THREE.MeshStandardMaterial({color:0xff8a48,map:rimTex,bumpMap:rimBump,bumpScale:.035,roughness:.28,metalness:.85,emissive:0x3a2808,emissiveIntensity:.6});
  const rim=new THREE.Mesh(new THREE.CylinderGeometry(CR,CR,CT,256,1,true),rimMat);
  rim.rotation.x=Math.PI/2;coin.add(rim);coinMeshes.push(rim);
  // polished beveled lips on both faces
  const lipMat=new THREE.MeshStandardMaterial({color:0xf08a3c,roughness:.2,metalness:.95,emissive:0x4a3208,emissiveIntensity:.5});
  [1,-1].forEach(sd=>{const lip=new THREE.Mesh(new THREE.TorusGeometry(CR-.02,.045,16,192),lipMat);lip.position.z=sd*CT/2;coin.add(lip);});
  // twisted three-strand gold rope border on a dark bronze backing
  class RopeCurve extends THREE.Curve{constructor(R,amp,tw,ph){super();this.R=R;this.amp=amp;this.tw=tw;this.ph=ph;}
    getPoint(t,out=new THREE.Vector3()){const a=t*Math.PI*2,k=a*this.tw+this.ph,r=this.R+this.amp*Math.cos(k);return out.set(Math.cos(a)*r,Math.sin(a)*r,this.amp*1.05*Math.sin(k));}}
  const backS=new THREE.Shape();backS.absarc(0,0,CR+.36,0,Math.PI*2,false);const backH=new THREE.Path();backH.absarc(0,0,CR-.04,0,Math.PI*2,true);backS.holes.push(backH);
  const backG=new THREE.ExtrudeGeometry(backS,{depth:CT*.7,bevelEnabled:true,bevelThickness:.03,bevelSize:.025,bevelSegments:3,curveSegments:160});backG.translate(0,0,-CT*.35);
  const backRing=new THREE.Mesh(backG,new THREE.MeshStandardMaterial({color:0x3a1d0d,roughness:.3,metalness:.8,emissive:0x140803,emissiveIntensity:.5}));
  coin.add(backRing);coinMeshes.push(backRing);
  [0xe8701a,0xb84a0a,0xf79a3e].forEach((c,i)=>{
    const tube=new THREE.Mesh(new THREE.TubeGeometry(new RopeCurve(CR+.2,.085,40,i*Math.PI*2/3),1200,.07,10,true),
      new THREE.MeshStandardMaterial({color:c,roughness:.22,metalness:.9,emissive:0x4a1c04,emissiveIntensity:.45}));
    coin.add(tube);coinMeshes.push(tube);});
  const edgeMat=new THREE.MeshStandardMaterial({color:0xf3b070,roughness:.15,metalness:1,emissive:0x4a2410,emissiveIntensity:.35});
  [[CR+.02,.04],[CR+.39,.045]].forEach(([r,t])=>{const tr=new THREE.Mesh(new THREE.TorusGeometry(r,t,14,220),edgeMat);coin.add(tr);});
  // extra detail: chocolate beads on the outer edge (both faces), orange studs on the inner edge, a thin chocolate band between
  const chocM=new THREE.MeshStandardMaterial({color:0x5a2a12,roughness:.2,metalness:.85,emissive:0x1c0c04,emissiveIntensity:.5});
  const studM=new THREE.MeshStandardMaterial({color:0xff9a45,roughness:.15,metalness:.95,emissive:0x6a2a08,emissiveIntensity:.5});
  const bG=new THREE.SphereGeometry(.065,14,10),sG=new THREE.SphereGeometry(.045,12,8);
  for(let k=0;k<72;k++){const a=k/72*Math.PI*2;[1,-1].forEach(sd=>{
    const b=new THREE.Mesh(bG,chocM);b.position.set(Math.cos(a)*(CR+.39),Math.sin(a)*(CR+.39),sd*(CT*.35+.05));coin.add(b);});}
  for(let k=0;k<48;k++){const a=k/48*Math.PI*2;[1,-1].forEach(sd=>{
    const b=new THREE.Mesh(sG,studM);b.position.set(Math.cos(a)*(CR+.02),Math.sin(a)*(CR+.02),sd*(CT*.35+.045));coin.add(b);});}
  [1,-1].forEach(sd=>{const tr=new THREE.Mesh(new THREE.TorusGeometry(CR+.3,.022,10,200),chocM);tr.position.z=sd*(CT*.35+.03);coin.add(tr);});
  const S=1024,cv=document.createElement('canvas');cv.width=cv.height=S;
  const tex=new THREE.CanvasTexture(cv);tex.anisotropy=maxAniso;tex.encoding=THREE.sRGBEncoding;
  function paint(img){
    const x=cv.getContext('2d');x.clearRect(0,0,S,S);
    x.fillStyle='#ffffff';x.fillRect(0,0,S,S);
    if(img){const h=S*.82,w=h*img.width/img.height;x.drawImage(img,(S-w)/2,(S-h)/2,w,h);}
    x.lineWidth=S*.024;x.strokeStyle='#d9b25a';x.beginPath();x.arc(S/2,S/2,S/2-S*.012,0,6.2832);x.stroke();
    x.lineWidth=S*.008;x.strokeStyle='#8f6a24';x.beginPath();x.arc(S/2,S/2,S/2-S*.027,0,6.2832);x.stroke();
    tex.needsUpdate=true;
  }
  paint(null);
  const im=new Image();im.onload=()=>paint(im);im.src=LOGO;
  const faceMat=new THREE.MeshStandardMaterial({map:tex,roughness:.5,metalness:.08,emissive:0xffffff,emissiveMap:tex,emissiveIntensity:.5});
  const fg=new THREE.CircleGeometry(CR,128);
  const front=new THREE.Mesh(fg,faceMat);front.position.z=CT/2+.004;
  const back=new THREE.Mesh(fg,faceMat);back.position.z=-(CT/2+.004);back.rotation.y=Math.PI;
  coin.add(front,back);coinMeshes.push(front,back);
  // (yellow glow behind the coin removed)
})();

/* ---------- Flags (proper 3:2 designs) ---------- */
const FW=600,FH=400;
function rect(x,c,a,b,w,h){x.fillStyle=c;x.fillRect(a,b,w,h);}
function circ(x,cx,cy,r,c){x.fillStyle=c;x.beginPath();x.arc(cx,cy,r,0,6.2832);x.fill();}
function star(x,cx,cy,R,c,pts,rot){pts=pts||5;rot=rot==null?-Math.PI/2:rot;x.fillStyle=c;x.beginPath();
  const inner=pts===5?.382:.5;
  for(let i=0;i<pts*2;i++){const r=i%2?R*inner:R,a=rot+i*Math.PI/pts;x.lineTo(cx+r*Math.cos(a),cy+r*Math.sin(a));}x.closePath();x.fill();}
function crescent(x,cx,cy,R,c,bg,off,rr){x.fillStyle=c;x.beginPath();x.arc(cx,cy,R,0,6.2832);x.fill();x.fillStyle=bg;x.beginPath();x.arc(cx+off,cy,rr,0,6.2832);x.fill();}
function trigram(x,kind){
  const L=96,t=15,gap=11;
  const pat={geon:[1,1,1],gon:[0,0,0],gam:[0,1,0],ri:[1,0,1]}[kind];
  x.fillStyle='#000';
  pat.forEach((solid,i)=>{const px=(i-1)*(t+gap)-t/2;
    if(solid)x.fillRect(px,-L/2,t,L);else{x.fillRect(px,-L/2,t,L*.42);x.fillRect(px,L/2-L*.42,t,L*.42);}});
}
const flags=[
 {n:'Italy',t:'Full Compliance',d:x=>{rect(x,'#009246',0,0,FW/3+1,FH);rect(x,'#fff',FW/3,0,FW/3+1,FH);rect(x,'#ce2b37',2*FW/3,0,FW/3,FH);}},
 {n:'Germany',t:'Standard Format',d:x=>{rect(x,'#000',0,0,FW,FH/3+1);rect(x,'#dd0000',0,FH/3,FW,FH/3+1);rect(x,'#ffce00',0,2*FH/3,FW,FH/3);}},
 {n:'France',t:'Regional Style',d:x=>{rect(x,'#0055a4',0,0,FW/3+1,FH);rect(x,'#fff',FW/3,0,FW/3+1,FH);rect(x,'#ef4135',2*FW/3,0,FW/3,FH);}},
 {n:'Portugal',t:'European Standard',d:x=>{rect(x,'#046a38',0,0,FW*.4,FH);rect(x,'#da291c',FW*.4,0,FW*.6,FH);
   const cx=FW*.4,cy=FH/2;circ(x,cx,cy,70,'#ffe000');circ(x,cx,cy,58,'#da291c');
   x.strokeStyle='#ffe000';x.lineWidth=7;x.beginPath();x.arc(cx,cy,45,0,6.28);x.stroke();
   x.fillStyle='#fff';x.strokeStyle='#003399';x.lineWidth=5;x.beginPath();x.moveTo(cx-30,cy-32);x.lineTo(cx+30,cy-32);x.lineTo(cx+30,cy+6);x.quadraticCurveTo(cx+30,cy+36,cx,cy+44);x.quadraticCurveTo(cx-30,cy+36,cx-30,cy+6);x.closePath();x.fill();x.stroke();
   x.fillStyle='#003399';[[0,-18],[-15,-3],[15,-3],[0,-3],[0,12]].forEach(p=>x.fillRect(cx+p[0]-5,cy+p[1]-5,10,10));}},
 {n:'Denmark',t:'Standard Format',d:x=>{rect(x,'#c8102e',0,0,FW,FH);rect(x,'#fff',FW*.28,0,FH*.11,FH);rect(x,'#fff',0,FH*.445,FW,FH*.11);}},
 {n:'Austria',t:'Standard Format',d:x=>{rect(x,'#ed2939',0,0,FW,FH/3+1);rect(x,'#fff',0,FH/3,FW,FH/3+1);rect(x,'#ed2939',0,2*FH/3,FW,FH/3);}},
 {n:'Norway',t:'Standard Format',d:x=>{rect(x,'#ba0c2f',0,0,FW,FH);const vx=FW*.27,t1=FH*.17,t2=FH*.085;
   rect(x,'#fff',vx,0,t1,FH);rect(x,'#fff',0,FH/2-t1/2,FW,t1);
   rect(x,'#00205b',vx+(t1-t2)/2,0,t2,FH);rect(x,'#00205b',0,FH/2-t2/2,FW,t2);}},
 {n:'Japan',t:'CV Format',d:x=>{rect(x,'#fff',0,0,FW,FH);circ(x,FW/2,FH/2,FH*.3,'#bc002d');}},
 {n:'South Korea',t:'Standard Format',d:x=>{rect(x,'#fff',0,0,FW,FH);
   x.save();x.translate(FW/2,FH/2);x.rotate(-0.588);
   x.fillStyle='#cd2e3a';x.beginPath();x.arc(0,0,FH*.25,Math.PI,0);x.fill();
   x.fillStyle='#0047a0';x.beginPath();x.arc(0,0,FH*.25,0,Math.PI);x.fill();
   circ(x,-FH*.125,0,FH*.125,'#cd2e3a');circ(x,FH*.125,0,FH*.125,'#0047a0');x.restore();
   const cx=FW/2,cy=FH/2;
   [['geon',-1,-1],['gam',1,-1],['ri',-1,1],['gon',1,1]].forEach(([k,sx,sy])=>{
     x.save();x.translate(cx+sx*FW*.27,cy+sy*FH*.30);x.rotate(Math.atan2(sy*FH*.30,sx*FW*.27));trigram(x,k);x.restore();});}},
 {n:'Singapore',t:'ASEAN Hub',d:x=>{rect(x,'#ef3340',0,0,FW,FH/2+1);rect(x,'#fff',0,FH/2,FW,FH/2);
   crescent(x,FW*.17,FH*.25,FH*.17,'#fff','#ef3340',FH*.06,FH*.15);
   [-90,-18,54,126,198].forEach(d=>{const a=d*Math.PI/180;star(x,FW*.285+Math.cos(a)*FH*.115,FH*.245+Math.sin(a)*FH*.115,FH*.04,'#fff');});}},
 {n:'Bangladesh',t:'Regional Standard',d:x=>{rect(x,'#006a4e',0,0,FW,FH);circ(x,FW*.45,FH/2,FH*.3,'#f42a41');}},
 {n:'Russia',t:'Standard Format',d:x=>{rect(x,'#fff',0,0,FW,FH/3+1);rect(x,'#0039a6',0,FH/3,FW,FH/3+1);rect(x,'#d52b1e',0,2*FH/3,FW,FH/3);}},
 {n:'Malaysia',t:'Standard Format',d:x=>{for(let i=0;i<14;i++)rect(x,i%2?'#fff':'#cc0001',0,i*FH/14,FW,FH/14+1);
   rect(x,'#010066',0,0,FW*.5,FH*8/14);
   crescent(x,FW*.16,FH*.285,FH*.2,'#fc0','#010066',FH*.055,FH*.17);star(x,FW*.3,FH*.285,FH*.17,'#fc0',14,-Math.PI/2);}}
];

function ballTexture(draw){
  // the flag is drawn once, undistorted; the ball projects it straight through (see UVs below)
  const f=document.createElement('canvas');f.width=FW*2;f.height=FH*2;const fx=f.getContext('2d');fx.scale(2,2);draw(fx);
  const t=new THREE.CanvasTexture(f);t.anisotropy=maxAniso;t.encoding=THREE.sRGBEncoding;
  t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;return t;
}
const Wd=new THREE.Vector3(),Wup=new THREE.Vector3();
const BALL_R=.68;   // bigger flags
const ballGeo=new THREE.SphereGeometry(BALL_R,64,64);
// planar projection: same flag on front and back with no seam, straight lines from the front, edge colours extend round the sides
(function(){const p=ballGeo.attributes.position,uv=ballGeo.attributes.uv;
  for(let i=0;i<p.count;i++)uv.setXY(i,.5+p.getX(i)/(1.8*BALL_R),.5+p.getY(i)/(1.2*BALL_R));
  uv.needsUpdate=true;})();
function haloTexture(){
  const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');
  const g=x.createRadialGradient(128,128,70,128,128,128);
  g.addColorStop(0,'rgba(255,220,120,0)');g.addColorStop(.35,'rgba(255,214,102,.30)');g.addColorStop(1,'rgba(255,214,102,0)');
  x.fillStyle=g;x.fillRect(0,0,256,256);
  x.strokeStyle='rgba(255,224,130,.95)';x.lineWidth=4;x.beginPath();x.arc(128,128,90,0,6.2832);x.stroke();
  return new THREE.CanvasTexture(c);
}
const haloTex=haloTexture();
function makeBall(f){
  const ft=ballTexture(f.d);
  // emissive copy of the flag evens out the lighting, so white stays white from every side
  const mat=new THREE.MeshPhysicalMaterial({map:ft,emissive:0xffffff,emissiveMap:ft,emissiveIntensity:.5,roughness:.38,metalness:0,clearcoat:.18,clearcoatRoughness:.45});
  const ball=new THREE.Mesh(ballGeo,mat);
  const holder=new THREE.Group();holder.add(ball);
  const spin=new THREE.Group();spin.add(holder);
  const halo=null;
  const lc=document.createElement('canvas');lc.width=1024;lc.height=256;const lx=lc.getContext('2d');
  const ltex=new THREE.CanvasTexture(lc);ltex.anisotropy=maxAniso;ltex.minFilter=THREE.LinearFilter;
  function drawLabel(){
    lx.clearRect(0,0,1024,256);
    let fs=148;lx.font='700 '+fs+'px Poppins,"Segoe UI",system-ui,sans-serif';
    while(lx.measureText(f.n).width>940&&fs>78){fs-=4;lx.font='700 '+fs+'px Poppins,"Segoe UI",system-ui,sans-serif';}
    lx.textAlign='center';lx.textBaseline='middle';lx.letterSpacing&&(lx.letterSpacing='2px');
    lx.lineJoin='round';lx.lineWidth=18;lx.strokeStyle='rgba(255,247,237,.95)';lx.strokeText(f.n,512,132);   // white halo keeps it readable
    lx.shadowColor='rgba(0,0,0,.25)';lx.shadowBlur=6;lx.fillStyle='#14161c';lx.fillText(f.n,512,132);
    ltex.needsUpdate=true;
  }
  drawLabel();if(document.fonts)document.fonts.load('700 100px Poppins').then(drawLabel,()=>{});
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:ltex,transparent:true,depthWrite:false,depthTest:true,opacity:0}));   // depth-tested: a name hidden behind the coin stays hidden
  sp.renderOrder=5;sp.scale.set(2.25,.56,1);spin.add(sp);
  spin.userData={flag:f,ball,holder,label:sp,halo};
  return spin;
}

/* rings — each ball moves on its own angle so one can be held still while the rest keep orbiting */
const cfg=[{r:5.9,tilt:.16,speed:.13,idx:[0,1,2,3,4,5,6,7,8,9,10,11,12]}];   // one single ring, all flags in a line
const balls=[];
cfg.forEach(c=>{
  const g=new THREE.Group();g.rotation.z=c.tilt;g.rotation.x=c.tilt*.3;root.add(g);
  const pts=[];for(let i=0;i<=160;i++){const a=i/160*6.2832;pts.push(new THREE.Vector3(Math.cos(a)*c.r,0,Math.sin(a)*c.r));}
  g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:0x111111,transparent:true,opacity:.75})));

  c.idx.forEach((fi,k)=>{
    const b=makeBall(flags[fi]);
    Object.assign(b.userData,{angle:k/c.idx.length*6.2832,r:c.r,speed:c.speed,phase:k*.5,scale:1,sel:0,spinX:0,spinY:0,tX:0,tY:0,w0X:0,w0Y:0,wAge:0,wD:0,idle:0,lay:0,wX:0,wY:0,spinAge:0});
    g.add(b);balls.push(b);
  });
});

/* ---------- Interaction ---------- */
let coinA=0,coinS=0,coinT=0;
const RING_BASE=.13;let ringV=RING_BASE,ringDir=1,ringS=0,ringT=0,ringLastDx=0;
let dragging=false,mode='scene',moved=0,px=0,py=0,velX=0,velY=0,rotX=0.5,rotY=0,selected=null,lastMoveT=0,sceneT=0,sampX=0,sampY=0;
const dom=renderer.domElement;
const ray=new THREE.Raycaster(),mouse=new THREE.Vector2(9,9);ray.layers.enable(1);let hovered=null;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function settle(b){if(!b)return;const u=b.userData;u.wX=0;u.wY=0;u.wD=0;
  u.spinY-=Math.round(u.spinY/6.2832)*6.2832;u.spinX-=Math.round(u.spinX/6.2832)*6.2832;}
function setMouse(e){const r=dom.getBoundingClientRect();
  mouse.x=((e.clientX-r.left)/r.width)*2-1;mouse.y=-((e.clientY-r.top)/r.height)*2+1;
  tip.style.left=(e.clientX-r.left)+'px';tip.style.top=(e.clientY-r.top)+'px';}
function pickCoin(){ray.setFromCamera(mouse,camera);return ray.intersectObjects(coinMeshes,false).length>0;}
function pick(){ray.setFromCamera(mouse,camera);
  const h=ray.intersectObjects(balls.map(b=>b.userData.ball),false);return h.length?h[0].object.parent.parent:null;}
dom.addEventListener('touchstart',e=>{
  if(e.touches&&e.touches.length===1){
    setMouse(e.touches[0]);
    if(pick()||pickCoin())e.preventDefault();
  }
},{passive:false});
dom.addEventListener('pointerdown',e=>{
  setMouse(e);moved=0;px=e.clientX;py=e.clientY;
  const b=pick(),onCoin=!b&&pickCoin();
  if(b&&b===selected){
    mode='ball';dragging=true;dom.setPointerCapture(e.pointerId);
    const u=b.userData;u.wD=0;u.idle=0;sampX=0;sampY=0;lastMoveT=performance.now();
  }else if(b){
    mode='scene';dragging=true;dom.setPointerCapture(e.pointerId);
    ringS=0;ringLastDx=0;ringT=performance.now();
  }else if(onCoin){
    mode='coin';dragging=true;dom.setPointerCapture(e.pointerId);
    coinT=performance.now();
  }else if(selected){
    mode='dismiss';dragging=false;
  }else{
    mode=null;dragging=false;
  }
});
dom.addEventListener('pointermove',e=>{
  setMouse(e);
  if(!dragging)return;
  const dx=e.clientX-px,dy=e.clientY-py;moved+=Math.abs(dx)+Math.abs(dy);
  if(mode==='ball'&&selected){
    const u=selected.userData;u.tY+=dx*.012;u.tX+=dy*.012;
    const now=performance.now(),dtm=Math.max(.008,(now-lastMoveT)/1000);lastMoveT=now;
    sampY=sampY*.6+(dx*.012/dtm)*.4;sampX=sampX*.6+(dy*.012/dtm)*.4;
  }else if(mode==='coin'){
    const now=performance.now(),dtm=Math.max(.008,(now-coinT)/1000);coinT=now;
    coinA+=dx*.012;
  }else if(mode==='scene'&&moved>6){
    const now=performance.now(),dtm=Math.max(.008,(now-ringT)/1000);ringT=now;
    const da=dx*.008;balls.forEach(b=>b.userData.angle-=da);ringV=0;
    ringS=ringS*.6+(-da/dtm)*.4;if(dx)ringLastDx=dx;
    rotX=clamp(rotX+dy*.005,-1.35,1.35);
  }
  px=e.clientX;py=e.clientY;
});
dom.addEventListener('pointerup',e=>{
  setMouse(e);const wasMode=mode;dragging=false;mode=null;
  if(!wasMode)return;
  if(wasMode==='dismiss'){
    if(moved<=6){settle(selected);selected=null;}
    return;
  }
  if(wasMode==='scene'&&moved>6){
    const age=performance.now()-ringT;
    if(ringLastDx)ringDir=ringLastDx>0?-1:1;
    if(age<250&&Math.abs(ringS)>.5)ringV=clamp(ringS*1.3,-6,6);
    else ringV=ringDir*RING_BASE;
    if(ringV)ringDir=ringV>0?1:-1;
  }else if(wasMode==='coin'){
    if(selected&&moved<=6){settle(selected);selected=null;}
  }else if(wasMode==='ball'&&selected){
    const u=selected.userData,age=performance.now()-lastMoveT;
    if(moved>6&&age<250&&Math.hypot(sampX,sampY)>.5){
      u.w0Y=clamp(sampY*1.1,-26,26);u.w0X=clamp(sampX*1.1,-26,26);u.wAge=0;
      u.wD=clamp(Math.hypot(u.w0X,u.w0Y)/26*40,12,40);
    }else u.wD=0;
    u.idle=0;
  }else if(moved<=6){
    const b=pick();
    if(b&&b!==selected){settle(selected);selected=b;b.userData.wX=0;b.userData.wY=0;}
  }
});
dom.addEventListener('pointerleave',()=>{mouse.set(9,9);});
dom.addEventListener('wheel',e=>{if(e.ctrlKey)e.preventDefault();},{passive:false});
function resize(){const w=wrap.clientWidth||window.innerWidth,h=wrap.clientHeight||420;renderer.setSize(w,h,false);renderer2.setSize(w,h,false);camera.aspect=w/h;
  camera.position.z=Math.max(17.5,20.0/camera.aspect);   // phones: scene fills the width, ~12% bigger   // one fixed distance that always fits the whole ring
  camera.lookAt(0,-.1,0);camera.updateProjectionMatrix();}
addEventListener('resize',resize);resize();

/* ---------- Loop ---------- */
const clock=new THREE.Clock(),Lo=new THREE.Vector3(),Wo=new THREE.Vector3(),Wt=new THREE.Vector3(),Wp=new THREE.Vector3();
const ease=x=>x*x*x*(x*(x*6-15)+10);
const TAU=6.2832,SPIN_T=60;   // a flick keeps the flag spinning for ~60 seconds
function frame(){
  const dt=Math.min(clock.getDelta(),.05),t=clock.elapsedTime;
  root.rotation.set(rotX,rotY,0);          // the coin turns on its own; drag the background to look around
  if(!(dragging&&mode==='coin')){coinA+=(Math.round(coinA/TAU)*TAU-coinA)*Math.min(1,dt*4);}   // released: return to the front face
  coin.rotation.set(0,coinA,0);
  if(!(dragging&&mode==='scene')){rotX+=(0.5-rotX)*Math.min(1,dt*1.8);rotY+=(0-rotY)*Math.min(1,dt*1.8);ringV+=(ringDir*RING_BASE-ringV)*(1-Math.exp(-dt/3.5));}
  root.updateMatrixWorld(true);

  const h=dragging?null:pick(),hc=!dragging&&!h&&pickCoin();
if(h!==hovered){hovered=h;
  if(h&&h!==selected){tip.innerHTML='<b>'+h.userData.flag.n+'</b> · '+h.userData.flag.t;tip.style.opacity=1;}
  else{tip.style.opacity=0;}}
if(hovered&&hovered===selected)tip.style.opacity=0;
dom.style.cursor=dragging?(mode==='ball'||mode==='coin'||mode==='scene'?'grabbing':''):(h&&h!==selected?'pointer':(h||hc?'grab':''));

  camera.getWorldDirection(Wd);Wt.copy(camera.position).addScaledVector(Wd,7.5);
  const phone=camera.aspect<1;   // selected flag flies to the exact middle of the screen
  balls.forEach(b=>{
    const u=b.userData,isSel=b===selected;
    u.angle+=ringV*dt;                                     // its slot in the ring keeps moving, so it can rejoin in order
    Lo.set(Math.cos(u.angle)*u.r,0,Math.sin(u.angle)*u.r);
    u.sel=clamp(u.sel+(isSel?1:-1)*dt/.75,0,1);   // faster fly-in / fly-back
    const e=ease(clamp(u.sel,0,1));
    Wo.copy(Lo);b.parent.localToWorld(Wo);
    const d=Wo.distanceTo(camera.position);
    const depth=clamp(1.28-(d-10)/16,.75,1.25);
    if(e>.001){Wp.lerpVectors(Wo,Wt,e);b.position.copy(b.parent.worldToLocal(Wp));}
    else b.position.copy(Lo);
    const base=depth*(b===hovered&&!isSel?1.25:1);
    const selS=phone?1.15:1.55;const target=base+(Math.max(selS,base)-base)*e;
    u.scale+=(target-u.scale)*.15;b.scale.setScalar(u.scale);
    {const L=u.sel>.001?1:0;if(u.lay!==L){u.lay=L;b.traverse(o=>o.layers.set(L));}}   // flying/open flag is drawn on the sharp top canvas
    b.updateMatrixWorld(true);
    // name always sits straight above the ball's centre, whatever the ring's tilt
    b.getWorldPosition(Wp);Wp.y+=BALL_R*u.scale+.54;u.label.position.copy(b.worldToLocal(Wp));

    // spin physics: flick speed → spin speed, eases out over SPIN_T seconds, holding stops it
    if(isSel){
      if(dragging&&mode==='ball'){           // follow the finger smoothly instead of jumping
        const k=Math.min(1,dt*16);u.spinY+=(u.tY-u.spinY)*k;u.spinX+=(u.tX-u.spinX)*k;
      }else{
        if(u.wD>0){                          // flick: spins on, slowing smoothly over its whole duration
          u.wAge+=dt;const f=1-u.wAge/u.wD;
          if(f<=0){u.wD=0;u.idle=0;}
          else{const m=f*f;u.spinY+=u.w0Y*m*dt;u.spinX+=u.w0X*m*dt;}
        }else{                               // finished (or just dragged): glide back to the flag's normal upright pose
          u.idle=(u.idle||0)+dt;
          if(u.idle>.5){const k=Math.min(1,dt*2.6),T=6.2832;
            u.spinY+=(Math.round(u.spinY/T)*T-u.spinY)*k;u.spinX+=(Math.round(u.spinX/T)*T-u.spinX)*k;}
        }
        u.tY=u.spinY;u.tX=u.spinX;
      }
    }else{ // ease the flag back to upright once released
      u.wX=0;u.wY=0;
      u.spinY+=(Math.round(u.spinY/6.2832)*6.2832-u.spinY)*Math.min(1,dt*4);
      u.spinX+=(Math.round(u.spinX/6.2832)*6.2832-u.spinX)*Math.min(1,dt*4);
    }
    const sw=0;   // flags hold still in their slot: no sway or wobble
    u.holder.lookAt(camera.position);
    u.holder.rotateY(Math.sin(t*.9+u.phase)*sw+u.spinY);
    u.holder.rotateX(Math.sin(t*.7+u.phase)*sw*.3+u.spinX);

    const lab=u.label.material;
    const want=u.sel>.05?0:1;   // ring names always shown; the open flag gets the big gold title instead
    lab.opacity+=(want-lab.opacity)*.12;
    if(u.halo){u.halo.material.opacity+=((isSel?1:.7)-u.halo.material.opacity)*.12;}
  });
  // gold title under the open flag
  {const titleEl=document.getElementById('flag-globe-title'),txt=document.getElementById('flag-globe-title-txt');
   if(selected){const u=selected.userData;if(txt.textContent!==u.flag.n)txt.textContent=u.flag.n;
     const H=wrap.clientHeight,pxu=(H/2)/(Math.tan(camera.fov*Math.PI/360)*7.5);
     titleEl.style.top=(H/2+BALL_R*u.scale*pxu+18)+'px';titleEl.classList.toggle('on',u.sel>.85);}
   else titleEl.classList.remove('on');}
  // blur + fade the world behind while a flag is open; the flag itself (layer 1) stays sharp on the top canvas
  const wantBlur=selected?'blur(11px)':'none',wantOp=selected?'.45':'1';
  if(dom.style.filter!==wantBlur){dom.style.filter=wantBlur;dom.style.opacity=wantOp;}
  camera.layers.set(0);renderer.render(scene,camera);
  camera.layers.set(1);renderer2.render(scene,camera);camera.layers.set(0);
  requestAnimationFrame(frame);
}
scene.traverse(o=>{if(o.isLight)o.layers.enable(1);});
frame();

    if (typeof ResizeObserver !== "undefined") { new ResizeObserver(resize).observe(wrap); }
})();
