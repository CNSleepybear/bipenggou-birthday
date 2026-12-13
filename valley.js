import * as T from './vendor/three.module.js';
import {meadow, birds, bake, postOffice, table} from './details.js';

const {sin, cos, PI, max, min, abs} = Math;
const clamp = T.MathUtils.clamp;
const V = (x,y,z) => new T.Vector3(x,y,z);
const paint = hex => new T.Color(hex);
const UP = V(0,1,0);
const plankY = .72;
const bend = s => 4.3 * sin(s*.129 - 1) + 2.9*sin(.22*s+.5);
const heading = s => -Math.atan((bend(s+.2)-bend(s-.2))/.4);
const point = (s,side=0,h=0) => V(bend(s)+side*cos(heading(s)),plankY+h,-s-side*sin(heading(s)));
const mod = (x,n) => x-n*Math.floor(x/n);
const shaderVertex = `
 varying vec3 pos;
 void main(){
   vec4 world = modelMatrix * vec4(position,1.);
   pos=world.xyz;
   gl_Position=projectionMatrix*viewMatrix*world;
 }`;

// The reflection camera looks up from the same distance below the lake.
const lakeFragment = `
 varying vec3 pos;
 uniform float time, dusk;
 uniform vec2 resolution;
 uniform sampler2D mirror;
 float hash(vec2 p){
   p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);
 }
 float noise(vec2 p){
   vec2 i=floor(p), f=fract(p);
   f=f*f*(3.-2.*f);
   return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
 }
 void main(){
   vec2 uv=gl_FragCoord.xy/resolution;
   vec2 p=pos.xz;
   float z=distance(cameraPosition,pos);
   float a=noise(p*vec2(1.,6.)+vec2(time*.3,-time*.55));
   float b=noise(p*vec2(1.8,15.)+vec2(time*.22,time*.48));
   float w=(a+b-1.)*.7;
   vec2 d=vec2(w*.01,w*.061)*min(1.,16./z);
   vec3 reflected=texture2D(mirror,clamp(vec2(uv.x,1.-uv.y)+d,.001,.999)).rgb;
   vec3 turquoise=mix(vec3(.036,.56,.51),vec3(.009,.305,.37),smoothstep(3.,19.,z));
   turquoise*=1.+w*.21+.15*sin(p.x*.62+p.y*.5);
   vec3 col=mix(turquoise*mix(vec3(1.),vec3(.28,.18,.27),dusk),reflected,.26+.5*smoothstep(4.,72.,z));
   float sparks=smoothstep(.81,.93,(a+b)*.5);
   col+=vec3(1.6,1.4,1.1)*(sparks+.035*smoothstep(.6,.65,b))*mix(1.,.28,dusk);
   gl_FragColor=vec4(col,1.);
   #include <colorspace_fragment>
 }`;
const peaksFragment = `
 varying vec3 pos;
 uniform sampler2D peaks;
 uniform float dusk;
 void main(){
   vec3 r=normalize(pos-cameraPosition);
   float x=atan(r.x,-r.z);
   float y=asin(r.y);
   vec2 uv=vec2(.417+x*.318309886+.106*sin(x),.067+y*2.76);
   vec3 a=texture2D(peaks,vec2(uv.x,clamp(uv.y,.055,.998))).rgb;
   a=mix(a,vec3(.19,.5,.88),smoothstep(.88,1.04,uv.y));
   a=mix(a,vec3(.08,.32,.39),1.-smoothstep(.01,.055,uv.y));
   float sunset=smoothstep(.15,.45,uv.y)*(1.-smoothstep(.62,1.25,uv.y));
   vec3 night=a*vec3(.06,.069,.18)+sunset*vec3(.095,.016,.023);
   night=mix(night,vec3(.011,.021,.10),smoothstep(.5,1.1,uv.y));
   gl_FragColor=vec4(mix(a,night,dusk),1.);
   #include <colorspace_fragment>
 }`;

export async function createValley(canvas, stops, ui){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  const gl=renderer.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info');
  const software=debug&&/swiftshader|llvmpipe|basic render/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL));
  const small=software||navigator.deviceMemory<=4||navigator.hardwareConcurrency<=4;
  let pixelBudget=software?710000:small?1080000:2190000;
  const breathe=()=>new Promise(resolve=>setTimeout(resolve,0));
  const camera=new T.PerspectiveCamera(56,1,.06,460);
  const reflectCamera=camera.clone();
  const world=new T.Scene();
  const loader=new T.TextureLoader();
  const [peaks,trees]=await Promise.all([loader.loadAsync('assets/valley/peaks.webp'),loader.loadAsync('assets/valley/trees.webp')]);
  peaks.colorSpace=trees.colorSpace=T.SRGBColorSpace;
  peaks.wrapS=T.MirroredRepeatWrapping;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let seed=5653;
  function random(){seed=(seed*16807)%2147483647;return seed/2147483647}
  const vary=(a,b)=>a+random()*(b-a);
  const pick=a=>a[Math.floor(random()*a.length)];
  const group=(parent,x=0,y=0,z=0)=>{
    const g=new T.Group();
    parent.add(g);g.position.set(x,y,z);
    return g;
  };
  const box=new T.BoxGeometry(), ball=new T.SphereGeometry(1,16,12), tube=new T.CylinderGeometry(1,1,1,10);
  const pebble=new T.DodecahedronGeometry(1,0);
  const materials=new Map();
  function brush(color){
    if(color.isMaterial) return color;
    if(!materials.has(color))materials.set(color,new T.MeshLambertMaterial({color}));
    return materials.get(color);
  }
  function mesh(parent,geo,color,p,scale){
    const m=new T.Mesh(geo,brush(color));
    m.position.copy(p);m.scale.copy(scale);parent.add(m);
    m.castShadow=m.receiveShadow=true;
    return m;
  }
  const oval=(g,c,x,y,z,w,h,d)=>mesh(g,ball,c,V(x,y,z),V(w,h,d));
  const block=(g,c,x,y,z,w,h,d)=>mesh(g,box,c,V(x,y,z),V(w,h,d));
  const round=(g,c,x,y,z,rt,rb,h,n=20)=>mesh(g,new T.CylinderGeometry(rt,rb,h,n),c,V(x,y,z),V(1,1,1));
  // Collapse the stationary timber, rocks and understory into instanced draws.
  const batches=new Map(), matte=new T.MeshLambertMaterial();
  const temp=new T.Object3D();
  function instance(geometry,color,p,scale,yaw=0,material=matte){
    if(!batches.has(geometry))batches.set(geometry,{material,items:[]});
    temp.position.copy(p);temp.scale.copy(scale);
    if(typeof yaw==='number')temp.rotation.set(0,yaw,0);
    else temp.quaternion.copy(yaw);
    temp.updateMatrix();batches.get(geometry).items.push([temp.matrix.clone(),paint(color)]);
  }
  function rod(a,b,r,color){
    const axis=b.clone().sub(a);
    instance(tube,color,a.clone().lerp(b,.5),V(r,axis.length()+.006,r),new T.Quaternion().setFromUnitVectors(UP,axis.normalize()));
  }
  const ambient=new T.HemisphereLight(0xfff8ed,0xc8c1d9,1.92);
  const sun=new T.DirectionalLight(0xffe0b1,2.18);
  world.add(ambient,sun,sun.target);
  sun.castShadow=true;
  const shadow=sun.shadow;
  Object.assign(shadow.camera,{left:-16,right:16,top:16,bottom:-16,near:.2,far:78});
  shadow.normalBias=.018;shadow.bias=-.00028;
  shadow.mapSize.setScalar(small?768:1536);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  world.fog=new T.FogExp2(0xffe4cb,.013);
  const time={value:0},dusk={value:0},resolution={value:new T.Vector2()};
  const sky=new T.Mesh(new T.SphereGeometry(336,48,28),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{peaks:{value:peaks},dusk},
    vertexShader:shaderVertex,fragmentShader:peaksFragment
  }));
  sky.renderOrder=-10;world.add(sky);
  const mirror=new T.WebGLRenderTarget(720,420);
  const lake=new T.Mesh(new T.PlaneGeometry(510,510),new T.ShaderMaterial({
    uniforms:{time,dusk,mirror:{value:mirror.texture},resolution},vertexShader:shaderVertex,fragmentShader:lakeFragment
  }));
  lake.rotation.x=-PI/2;lake.position.z=-30;world.add(lake);

  // Grain follows each board, even around the S bends.
  const wood=document.createElement('canvas');wood.width=512;wood.height=96;
  const ctx=wood.getContext('2d');
  ctx.fillStyle='#ffebde';ctx.fillRect(0,0,512,96);
  for(let i=0;i<550;i++){
    const x=vary(-100,500),y=random()*96;
    ctx.strokeStyle=pick(['#642b2612','#fff8cc61','#84382d19','#53352a14']);
    ctx.lineWidth=vary(.4,3);ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+100,y+vary(-4,4),x+vary(25,300),y);ctx.stroke();
  }
  ctx.fillStyle='#6e3d2b74';ctx.fillRect(0,0,512,3);ctx.fillRect(0,94,512,2);
  ctx.fillStyle='#4c413c';
  for(const x of [34,478])for(const y of [19,77]){ctx.beginPath();ctx.arc(x,y,3,0,2*PI);ctx.fill()}
  const boards=new T.CanvasTexture(wood);boards.colorSpace=T.SRGBColorSpace;boards.anisotropy=4;
  const grain=new T.MeshLambertMaterial({map:boards});
  const plank=new T.BoxGeometry();
  const width=s=>1.68+.7*clamp((s-54)/3,0,1);
  for(let s=-9;s<61;s+=.30){
    const yaw=heading(s);
    // Taper the planks so neighboring outer corners meet.
    const step=.301/cos(yaw);
    const extra=Math.abs(heading(s+.15)-heading(s-.15))*width(s);
    instance(plank,pick([0xdfa16f,0xdfac81,0xdba475,0xd2976a,0xe9b17d]),point(s,0,-.085+vary(-.005,.005)),V(2*width(s)+vary(.02,.065),.17,step+extra),yaw,grain);
  }
  for(const side of [-1,1]){
    let prev;
    for(let s=-8;s<=61;s+=3){
      const base=point(s,(width(s)-.14)*side,0);
      instance(tube,0x694737,base.clone().add(V(0,-.4,0)),V(.09,2.46,.09));
      instance(tube,0xb5845e,base.clone().add(V(0,.838,0)),V(.093,.025,.093));
      for(let j=0;j<3;j++)instance(tube,0xe5b980,base.clone().add(V(0,.57+j*.043,0)),V(.102,.041,.102));
      if(prev){
        let a=prev.clone().add(V(0,.605,0));
        for(let j=1;j<=8;j++){
          const b=prev.clone().lerp(base,j/8).add(V(0,.605-.22*sin(j*PI/8),0));
          rod(a,b,.027,0xc8985b);a=b;
        }
        rod(prev.clone().add(V(0,-.21,0)),base.clone().add(V(0,-.21,0)),.114,0x53372e);
      }
      prev=base;
    }
  }

  // The banks narrow around the red shoals and open out into the last lake.
  const hills=[
    [14,9,13,15,3.1],[-13,3,10,15,1.7],[19,27,12,16,2.6],[-20,23,9,14,1.7],
    [8,43,8,9,1.8],[-16,47,10,9,2.1],[-34,73,18,11,3.1],[36,65,18,17,3.3],
    [-49,30,15,32,4.3],[53,27,18,35,6],[0,-25,47,13,2.6]
  ];
  function height(x,s){
    let y=-.62;
    for(const [cx,cs,rx,rs,h] of hills){
      const d=((x-cx)/rx)**2+((s-cs)/rs)**2;
      if(d<1.4)y=max(y,h*(1-d));
    }
    return min(y+.21*sin(x*1.3+s*.52)*sin(s*1.2)+.14*cos(x*3.7-s*1.4),.18+max(0,abs(x-bend(s))-2.4)*.6);
  }
  const island=new T.PlaneGeometry(160,150,175,175);island.rotateX(-PI/2);island.translate(0,0,-32);
  const attr=island.attributes.position, colors=[];
  for(let i=0;i<attr.count;i++){
    const x=attr.getX(i),s=-attr.getZ(i),y=height(x,s);attr.setY(i,y);
    const c=paint(y<.2?0x886646:y<1?0xbc7c39:0x6c7237).multiplyScalar(vary(.6,1.25));
    colors.push(c.r,c.g,c.b);
  }
  island.setAttribute('color',new T.Float32BufferAttribute(colors,3));island.computeVertexNormals();
  const land=new T.Mesh(island,new T.MeshLambertMaterial({vertexColors:true,flatShading:true}));land.receiveShadow=true;world.add(land);

  const firMat=new T.MeshBasicMaterial({map:trees,alphaTest:.37,side:T.DoubleSide});
  // Keep the two hikers visible when orbiting past a foreground branch.
  firMat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',`
      diffuseColor.a*=smoothstep(.8,2.85,gl_FragCoord.z/gl_FragCoord.w);
      #include <alphatest_fragment>
    `);
  };
  const species=[0,1,2].map(i=>{
    const g=new T.PlaneGeometry(1,1);g.translate(0,.485,0);
    const uv=g.attributes.uv;
    for(let j=0;j<uv.count;j++)uv.setX(j,(i+.008+.984*uv.getX(j))/3);
    return g;
  });
  await breathe();
  meadow(T,world,{height,bend,random,time,small,pebble});
  const fly=birds(T,world,random);
  await breathe();
  for(const [cx,cs,rx,rs] of hills){
    const nearby=abs(cx)<25&&cs>0;
    const count=nearby?45:69;
    for(let j=0;j<count;j++){
      const x=cx+vary(-rx,rx),s=cs+vary(-rs,rs),y=height(x,s);
      if(y<.14||abs(x-bend(s))<4.6)continue;
      const type=pick([0,0,0,1,1,1,1,2]),geo=species[type];
      const h=vary(3.6,10.8)*(type===2?.71:1),w=h*vary(.43,.64);
      const angle=vary(-.65,.65),tint=paint(pick([0xfff6e6,0xffeac5,0xfde6d7,0xd7dcff,0xd8dbef])).multiplyScalar(vary(.64,1.16));
      const pos=V(x,y-.13,-s);
      instance(geo,tint,pos,V(w,h,1),angle,firMat);
      instance(geo,tint,pos,V(w*.94,h*.99,1),angle+PI/2,firMat);
    }
    for(let j=0;j<(nearby?330:55);j++){
      const x=cx+vary(-rx,rx),s=cs+vary(-rs,rs),y=height(x,s);
      if(y<-.45||abs(x-bend(s))<2.15)continue;
      if(j%5===0||y<.11){
        const r=vary(.12,.86);
        instance(pebble,pick([0x736358,0x8c8175,0x706663,0x635e58,0xa49885]),V(x,y,-s),V(r,r*.8,r),random()*6);
      }
    }
  }
  for(let i=0;i<430;i++){
    const s=32+vary(-9,9),x=bend(s)+pick([-1,1])*vary(2.6,19);
    const size=vary(.19,1.38),p=V(x,vary(-.37,.03),-s);
    instance(pebble,pick([0xa84d34,0x913923,0xb84126,0x923622,0x6a5147,0x72615c]),p,V(size,size*.7,size*.92),random()*PI);
  }
  // Fallen leaves catch the light along the edges of the walkway.
  for(let j=0;j<540;j++){
    const s=vary(-4,61),x=pick([-1,1])*Math.pow(random(),.48)*1.61;
    instance(pebble,pick([0xe7521d,0xffcd49,0xc84316,0xff9221]),point(s,x,.013),V(vary(.028,.079),.009,vary(.02,.043)),random()*PI);
  }
  for(const [geo,{material,items}] of batches){
    const m=new T.InstancedMesh(geo,material,items.length);
    items.forEach(([mat,c],i)=>{m.setMatrixAt(i,mat);m.setColorAt(i,c)});
    m.castShadow=true;m.receiveShadow=material!==firMat;
    world.add(m);
  }
  batches.clear();
  await breathe();


  const couple=group(world);
  const hikers=[-1,1].map(side=>{
    const girl=side===1, g=group(couple,side*.393);
    const coat=girl?0xefcd99:0x243b5d, pants=girl?0x624336:0x404155;
    const hair=girl?0x48271f:0x302125,cream=0xffe7bb,boots=0x713d26,skin=0xffc399;
    const legs=[],arms=[];
    for(const sign of [-1,1]){
      const leg=group(g,sign*.117,.64,0);legs.push(leg);
      oval(leg,pants,0,-.24,0,.089,.31,.096);
      round(leg,boots,0,-.48,0,.099,.091,.17);
      oval(leg,0x492620,0,-.564,-.042,.104,.073,.154);
      oval(leg,boots,0,-.533,-.049,.103,.076,.151);
      const arm=group(g,.21*sign,1.057,0);
      arms.push(arm);arm.rotation.z=sign*(side===sign?.196:.409);
      oval(arm,coat,0,-.157,0,.094,.24,.111);
      round(arm,girl?cream:0x182b4e,0,-.338,0,.078,.078,.065);
      oval(arm,skin,0,-.403,0,.069,.088,.076);
    }
    round(g,coat,.0,.818,0,.224,girl?.293:.245,.53,24);
    oval(g,coat,0,1.046,0,.235,.127,.2);
    if(girl){
      round(g,0xffe4c9,0,.466,0,.239,.313,.41,32);
      for(let j=0;j<18;j++)oval(g,0xfaddbf,.277*sin(j*PI/9),.365,.277*cos(j*PI/9),.04,.122,.042);
    }else{
      oval(g,0x263657,0,1.1,.055,.307,.126,.255);
      for(const sign of [-1,1]){
        block(g,0x6b4428,sign*.155,.932,-.015,.057,.411,.437);
        oval(g,0xb5783b,sign*.21,.766,.22,.053,.12,.089);
      }
      block(g,0x8e512b,0,.864,.264,.393,.487,.212);
      oval(g,0xc48b49,0,1.066,.261,.22,.105,.133);
      block(g,0xc98849,0,.812,.369,.313,.245,.081);
      block(g,0xd49b55,0,.992,.373,.405,.133,.077);
      for(const sign of [-1,1]){
        oval(g,0xcf3821,sign*.017,.816,.42,.018,.034,.008).rotation.z=-sign*.69;
      }
      for(const sign of [-1,1]){
        block(g,0x663e2a,.118*sign,.925,.42,.034,.25,.026);
        block(g,0xe8b876,.118*sign,.901,.439,.052,.048,.011);
      }
    }
    const head=group(g,0,girl?1.34:1.47,0);
    oval(head,skin,0,0,-.033,.294,.292,.274);
    for(const sign of [-1,1]){
      oval(head,skin,.281*sign,-.047,-.01,.048,.059,.046);
      oval(head,0x2b1720,.119*sign,-.03,-.281,.023,.04,.018);
      oval(head,0xfa9477,.177*sign,-.073,-.246,.049,.028,.012);
    }
    oval(head,hair,0,.077,.049,.324,.325,.32);
    if(girl){
      oval(head,hair,0,-.171,.167,.308,.424,.18);
      for(let i=0;i<9;i++){
        const l=oval(head,i%3?hair:0x542e24,(i-4)*.071,-.236,.245-abs(i-4)*.023,.069,.37+random()*.064,.075);
        l.rotation.z=.076+.029*(i-4);
      }
      oval(head,cream,0,.236,.011,.333,.234,.34);
      round(head,0xffe6c2,0,.163,.015,.338,.349,.13,40);
      for(let j=0;j<34;j++)oval(head,cream,.337*sin(j*PI/17),.165,.015+.337*cos(j*PI/17),.021,.069,.021);
      oval(head,0xfff4d5,0,.487,.059,.097,.099,.097);
      oval(g,0xc82921,0,1.133,.026,.306,.109,.303);
    }else{
      for(let i=0;i<24;i++){
        const a=i*PI/12;
        const lock=oval(head,i%4?hair:0x392823,sin(a)*.242,.098+random()*.09,.04+cos(a)*.248,.091,vary(.15,.22),.091);
        lock.rotation.x=cos(a)*-.39;lock.rotation.z=.52+sin(a)*.32;
      }
      for(let i=0;i<7;i++){
        const lock=oval(head,hair,vary(-.16,.16),.315,vary(-.12,.16),.081,vary(.107,.164),.078);
        lock.rotation.z=vary(-1,.3);
      }
    }
    for(const part of [head,...arms,...legs])bake(T,part);
    return {g,head,arms,legs,side};
  });
  const scarf=new T.PlaneGeometry(1,1,24,1);
  const silk=new T.MeshLambertMaterial({color:0xe32916,side:T.DoubleSide});
  mesh(hikers[1].g,scarf,silk,V(.18,1.13,.23),V(1,1,1)).frustumCulled=false;
  function stride(t,motion){
    for(const {g,head,arms,legs,side} of hikers){
      const a=motion+side*.26;
      const swing=sin(a)*state.walk;
      g.position.y=.012+.041*abs(swing)+.006*sin(t*2);
      legs[0].rotation.x=swing*.54;legs[1].rotation.x=-swing*.54;
      arms[side===1?1:0].rotation.x=side*swing*.42;
      arms[side===1?0:1].rotation.x=.14*swing;
      head.rotation.y=.15*side+.124*sin(t*.64+side*.5);
      head.rotation.z=.068*side+.026*sin(a)*state.walk;
    }
    const attr=scarf.attributes.position;
    for(let j=0;j<attr.count;j++){
      const f=(j%25)/24;
      attr.setXYZ(j,f*.88, (j<25?.064:-.064)-f*.23+f*.089*sin(8*f-t*3),.383*f+.076*sin(f*10-t*2));
    }
    attr.needsUpdate=true;scarf.computeVertexNormals();
  }
  const boxes=stops.map((s,i)=>{
    const g=group(world);
    g.position.copy(point(s+1.7,i===1?-1.29:1.29));g.rotation.y=heading(s+1.7);
    block(g,0x644636,0,.56,0,.121,1.12,.125);
    block(g,0xa8663a,0,.937,0,.49,.09,.59);
    const red=0xd73520;
    block(g,red,0,1.136,0,.436,.318,.525);
    round(g,red,0,1.282,0,.218,.218,.532).rotation.x=PI/2;
    block(g,0x701f1c,0,1.302,.269,.309,.048,.018);
    block(g,0xffefd0,0,1.137,.272,.212,.113,.013);
    block(g,0xff9d47,.25,1.475,0,.038,.421,.033);
    block(g,red,.25,1.64,.084,.046,.117,.202);
    postOffice(g,i,{T,block,round,oval,mesh,V,group});
    return g;
  });

  const cake=group(world);
  cake.position.copy(point(59));cake.rotation.y=heading(59);
  const ivory=0xfff1cc;
  round(cake,ivory,0,.86,0,.821,.77,.088,56);
  round(cake,0xe19559,0,1.1,0,.64,.64,.421,56);
  round(cake,0xffd9ad,0,1.08,0,.646,.646,.06,56);
  round(cake,ivory,0,1.298,0,.666,.667,.18,56);
  for(let i=0;i<24;i++)oval(cake,ivory,sin(i*PI/12)*.593,1.224,cos(i*PI/12)*.593,.104,.116+.05*sin(i*4),.104);
  for(let i=0;i<12;i++){
    const x=sin(i*PI/6)*.501,z=cos(i*PI/6)*.501;
    oval(cake,i%2===0?0xd72e26:ivory,x,1.44,z,.097,.127,.097);
    if(i%2===0)oval(cake,0x3c8b4e,x,1.565,z,.078,.024,.044);
  }
  const flames=[];
  for(let j=-1;j<=1;j++){
    const x=j*.27,y=j?1.544:1.643;
    round(cake,j?0xd66454:0xffbf57,x,y,0,.034,.034,(y-1.37)*2,12);
    const f=oval(cake,new T.MeshBasicMaterial({color:0xffeb8d}),x,y*2-1.267,0,.055,.108,.055);
    flames.push(f);
  }
  const candle=new T.PointLight(0xff942c,3,4);
  candle.position.y=1.92;cake.add(candle);
  const glow=document.createElement('canvas');glow.width=glow.height=64;
  const pen=glow.getContext('2d'),gradient=pen.createRadialGradient(32,32,0,32,32,32);
  gradient.addColorStop(0,'#fff');gradient.addColorStop(.1,'#ffffffbe');gradient.addColorStop(.3,'#ffffff48');gradient.addColorStop(1,'#ffffff00');
  pen.fillStyle=gradient;pen.fillRect(0,0,64,64);
  const glowMap=new T.CanvasTexture(glow);
  await breathe();
  table(cake,{T,oval,block,round,mesh,V,group,random,glowMap});
  cake.visible=false;
  const shade=new T.MeshBasicMaterial({map:glowMap,color:0x26141d,transparent:true,depthWrite:false,opacity:.83});
  for(const x of [-.393,.393]){
    const contact=new T.Mesh(new T.PlaneGeometry(1.28,1.06),shade);
    contact.rotation.x=-PI/2;contact.position.set(x,.009,0);
    couple.add(contact);
  }
  const flare=new T.SpriteMaterial({map:glowMap,blending:T.AdditiveBlending,depthWrite:false,color:0xff9f3e});
  for(const f of flames){const sprite=new T.Sprite(flare);f.add(sprite);sprite.scale.set(22,11,22)}
  function fireflies(count,size){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(new Float32Array(count*3),3));
    const p=new T.Points(geo,new T.PointsMaterial({map:glowMap,size,color:0xffeba0,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false}));
    p.frustumCulled=false;world.add(p);return p;
  }
  const pollen=fireflies(220,.23),stars=fireflies(820,.78),burst=fireflies(160,.18);
  for(let i=0;i<820;i++){
    const a=vary(0,2*PI),h=vary(18,116);
    stars.geometry.attributes.position.setXYZ(i,100*sin(a),h,100*cos(a));
  }
  const state={s:0,lateral:0,goal:null,walk:0,orbit:0,lift:0,yaw:0,pitch:0,mode:'walk',active:false,out:false,night:0,first:false,view:0,heading:heading(0)};
  let last=0,phase=0,elapsed=0,explode=0;
  const keys=new Set();
  const aim=new T.Vector3();
  function resize(){
    const w=innerWidth,h=innerHeight;
    camera.aspect=w/h;camera.fov=camera.aspect<.8?65:56;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(min(devicePixelRatio,1.65,Math.sqrt(pixelBudget/(w*h))));
    renderer.setSize(w,h,false);
    renderer.getDrawingBufferSize(resolution.value);
    mirror.setSize(Math.ceil(resolution.value.x*.53),Math.ceil(resolution.value.y*.53));
  }
  resize();addEventListener('resize',resize);
  let previousMirror='',frames=0,period=0;
  function draw(){
    const yaw=camera.rotation.y,pitch=camera.rotation.x;
    reflectCamera.projectionMatrix.copy(camera.projectionMatrix);
    reflectCamera.position.copy(camera.position);reflectCamera.position.y*=-1;
    reflectCamera.rotation.set(-pitch,yaw,0,'YXZ');
    const key=[...camera.position.toArray(),yaw,pitch,camera.aspect,dusk.value].map(v=>v.toFixed(3)).join();
    if(key!==previousMirror){
      sky.position.copy(reflectCamera.position);
      lake.visible=false;
      renderer.setRenderTarget(mirror);renderer.render(world,reflectCamera);
      renderer.shadowMap.autoUpdate=false;
      previousMirror=key;
    }
    lake.visible=true;sky.position.copy(camera.position);
    renderer.setRenderTarget(null);renderer.render(world,camera);
    renderer.shadowMap.autoUpdate=true;
  }
  function update(dt){
    const a=state;
    const k=1-Math.exp(-dt*6);
    const old=a.s;
    const manual=Number(keys.has('ArrowUp')||keys.has('w'))-Number(keys.has('ArrowDown')||keys.has('s'));
    const turn=Number(keys.has('ArrowRight')||keys.has('d'))-Number(keys.has('ArrowLeft')||keys.has('a'));
    let arrived=null;
    if(a.mode==='walk'&&!ui.paused()){
      if(manual||turn){a.goal=null;if(!drag&&!a.first)center()}
      const multiplier=keys.has('Shift')?1.55:1;
      a.s=clamp(a.s+dt*manual*3.55*multiplier,0,59);
      a.lateral=clamp(a.lateral+turn*dt*1.7,-.61,.61);
      if(a.goal!==null){
        const delta=a.goal.s-a.s;
        const speed=a.goal.stop!=null?min(6.3,1.85+2*abs(delta)):4.1;
        a.s+=clamp(delta,-dt*speed,dt*speed);
        if(abs(a.goal.s-a.s)<.01){arrived=a.goal.stop;a.goal=null}
      }
    }
    const distance=abs(a.s-old)/cos(heading(a.s));
    const beat=Math.floor(phase/PI);
    phase+=min(distance*3.25,dt*13.8);
    if(Math.floor(phase/PI)!==beat)ui.foot();
    a.walk+=((a.s===old?0:1)-a.walk)*k;
    elapsed+=dt;time.value=elapsed;
    const t=reduced?0:elapsed;
    stride(t,phase);fly(t,a.s);
    couple.position.copy(point(a.s,a.lateral));
    couple.rotation.y=heading(a.s);
    a.yaw+=(a.orbit-a.yaw)*k;a.pitch+=(a.lift-a.pitch)*k;
    a.night+=((a.mode==='walk'?0:1)-a.night)*(1-Math.exp(-dt*2.5));
    dusk.value=a.night;
    const n=a.night;
    sun.intensity=2.27-1.79*n;ambient.intensity=1.94-1.01*n;
    sun.color.setRGB(1-.56*n,.779-.44*n,.53+.29*n);
    ambient.color.setRGB(1-.62*n,.95-.45*n,.95);
    firMat.color.setRGB(1-.93*n,1-.91*n,1-.78*n);
    world.fog.color.setRGB(1-.94*n,.802-.739*n,.66-.48*n);
    stars.material.opacity=n;stars.position.copy(couple.position);
    a.view+=((a.first?1:0)-a.view)*(reduced?1:1-Math.exp(-dt*7.5));
    a.heading+=(heading(a.s)-a.heading)*(1-Math.exp(-dt*4.6));
    const wish=a.mode!=='walk';cake.visible=wish;couple.visible=!wish&&a.view<.76;
    for(const b of boxes)b.visible=!wish;
    if(wish){
      const flicker=a.out?0:1+.06*sin(22*t);
      candle.intensity=3.5*flicker;
      for(const f of flames){f.visible=!a.out;f.scale.y=.108*flicker;f.rotation.z=.11*sin(t*10)}
      const dir=heading(59);
      const radius=camera.aspect<.75?4.34:3.58;
      camera.position.copy(cake.position).add(V(sin(dir)*radius,2.01,cos(dir)*radius));
      camera.rotation.set(-.08,dir,0,'YXZ');
    }else{
      const angle=a.heading*(.77+.23*a.view)+a.yaw;
      const dist=(camera.aspect<.87?6.3:6.27)*(1-a.view);
      const pitch=.058+a.pitch;
      const bob=reduced?0:a.walk*.023*sin(phase*2);
      camera.position.copy(couple.position).add(V(dist*sin(angle)*cos(pitch),1.91-.29*a.view+dist*sin(pitch)+bob*a.view,dist*cos(angle)*cos(pitch)));
      camera.position.y=max(camera.position.y,height(camera.position.x,-camera.position.z)+.72);
      camera.rotation.set(-pitch,angle,0,'YXZ');
    }
    sun.target.position.copy(couple.position);sun.position.copy(couple.position).add(V(-14,21,-9));
    const pp=pollen.geometry.attributes.position;
    for(let i=0;i<pp.count;i++){
      pp.setXYZ(i,12*sin(i*23)+sin(t*.53+i),.4+mod(i*5.711+t*(.087+n*.37),8),-a.s+mod(i*13.62+a.s,24)-19);
    }
    pp.needsUpdate=true;pollen.material.size=.176+n*.24;
    burst.visible=a.out;
    if(a.out){
      const f=min(1,(elapsed-explode)*1.15);
      const ps=burst.geometry.attributes.position;
      for(let i=0;i<ps.count;i++){
        const angle=i*PI/80;
        const x=sin(angle)**3,y=(13*cos(angle)-5*cos(2*angle)-2*cos(3*angle)-cos(4*angle))/16;
        const size=camera.aspect<.7?.71:.84;
        aim.set(x*f*size,1.8+y*size*f+f*.21,-.3).applyAxisAngle(UP,heading(59)).add(cake.position);
        ps.setXYZ(i,aim.x,aim.y,aim.z);
      }
      ps.needsUpdate=true;
    }
    camera.updateMatrixWorld();
    if(!wish){
      const idx=a.goal?.stop??ui.next(a.s);
      let screen=null;
      if(idx!=null){
        aim.copy(boxes[idx].position).add(V(0,2.3,0)).project(camera);
        if(aim.z<1&&aim.z>0&&abs(aim.x)<.86&&abs(aim.y)<.59)screen=[(1+aim.x)*innerWidth/2,(1-aim.y)*innerHeight/2];
      }
      ui.progress(a.s,idx,screen,a.goal?.stop);
    }
    draw();
    if(arrived!=null)ui.arrive(arrived);
  }
  function frame(now){
    if(!state.active)return;
    const dt=min(.16,(now-last)*.001);
    last=now;
    if(!document.hidden&&!ui.paused()){
      if(!software&&dt>0){
        period+=dt;frames++;
        if(period>3){
          if(frames/period<27&&pixelBudget>800000){
            pixelBudget=Math.max(750000,pixelBudget*.68);resize();
          }
          frames=period=0;
        }
      }
      update(dt);
    }
    if(!document.hidden)state.raf=requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange',()=>{
    cancelAnimationFrame(state.raf);keys.clear();drag=null;
    if(!document.hidden&&state.active){last=performance.now();state.raf=requestAnimationFrame(frame)}
  });
  function center(){
    state.yaw=Math.atan2(sin(state.yaw),cos(state.yaw));
    state.orbit=state.lift=0;
  }
  function go(i){center();state.lateral=0;keys.clear();state.goal={s:stops[i],stop:i}}
  function pause(){keys.clear();state.goal=null}
  const allowed=()=>state.active&&state.mode==='walk'&&!ui.paused();
  let drag;
  canvas.addEventListener('pointerdown',e=>{
    if(!allowed()||drag)return;
    canvas.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,orbit:state.orbit,lift:state.lift};
  });
  canvas.addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.id)return;
    state.orbit=drag.orbit+(e.clientX-drag.x)*4.8/innerWidth;
    state.lift=clamp(drag.lift-(e.clientY-drag.y)*1.8/innerHeight,-.22,.71);
  });
  canvas.addEventListener('pointercancel',()=>drag=null);
  canvas.addEventListener('pointerup',e=>{
    if(!drag||e.pointerId!==drag.id)return;
    if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<7){
      const ray=new T.Raycaster();
      ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-2*e.clientY/innerHeight},camera);
      const hit=ray.intersectObjects(boxes,true)[0];
      if(hit){go(boxes.indexOf(hit.object.parent))}
      else{
        const at=ray.ray.intersectPlane(new T.Plane(UP,-plankY),new T.Vector3());
        if(at)state.goal={s:clamp(-at.z,max(0,state.s-9),min(59,state.s+9))};
      }
    }
    drag=null;
  });
  canvas.addEventListener('wheel',e=>{
    if(!allowed())return;
    const pos=state.goal?.stop==null?state.goal?.s??state.s:state.s;
    state.goal={s:clamp(pos+clamp(e.deltaY*.018,-4,4),0,59)};
    e.preventDefault();
  },{passive:false});
  const keyOf=e=>e.key.length===1?e.key.toLowerCase():e.key;
  addEventListener('keydown',e=>{
    if(!allowed()||e.metaKey||e.ctrlKey||e.altKey)return;
    const key=keyOf(e);
    if(['w','a','s','d','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(key)){
      e.preventDefault();keys.add(key);
    }
  });
  addEventListener('keyup',e=>keys.delete(keyOf(e)));
  addEventListener('blur',()=>keys.clear());
  for(const map of [trees,peaks,boards,glowMap])renderer.initTexture(map);
  if(renderer.extensions.has('KHR_parallel_shader_compile'))await renderer.compileAsync(world,camera);
  return {
    bend,terrain:height,
    toggle(){center();state.first=!state.first;return state.first},
    go,center,pause,step(dir,down){const key=dir>0?'w':'s';if(down)keys.add(key);else keys.delete(key)},
    start(){
      pause();center();Object.assign(state,{mode:'walk',s:0,lateral:0,night:0,yaw:0,pitch:0,out:false,first:false,view:0,heading:heading(0)});
      if(!state.active){state.active=true;last=performance.now();frame(last)}
    },
    stop(){state.active=false;cancelAnimationFrame(state.raf);pause()},
    wish(){pause();state.mode='wish';state.s=59;state.out=false},
    blow(){state.out=true;explode=elapsed},
    snapshot(){draw();return canvas.toDataURL('image/jpeg',.94)}
  };
}

