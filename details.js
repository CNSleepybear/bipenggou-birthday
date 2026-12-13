// Local coordinates use positive s along the path and negative Z in world space.
export function meadow(T,world,{height,bend,random,time,small,pebble}){
  const {sin,cos,PI}=Math;
  const color=new T.Color();
  const positions=[],tints=[],weights=[];
  function corner(x,y,z,light,wind){
    positions.push(x,y,z);tints.push(color.r*light,color.g*light,color.b*light);weights.push(wind);
  }
  const flowers=[];
  // Sample continuous contours in patches, letting individual blades run up to the water.
  const counts=small?19000:33000;
  for(let i=0;i<counts;i++){
    const x=random()*48-24,s=random()*73-10,y=height(x,s);
    if(y<.035||Math.abs(x-bend(s))<2.01)continue;
    const richness=sin(x*1.7+s*.95)*.26+sin(s*3.1-x*.34)*.16+sin(x*.96)*.42;
    const patch=random()+richness;
    if(patch<-.29)continue;
    const shades=richness>.43?[0xffae27,0xffcb4a,0xe37e17,0xffdc68]:richness>-.2?
      [0xcf9b28,0x8e9527,0xb8ad34,0xffc444]:[0x658524,0xa89828,0xb47c1e,0x779930];
    color.setHex(shades[Math.floor(random()*4)]);
    const length=.12+random()*.22+.085*richness;
    for(let j=0;j<6;j++){
      const a=random()*2*PI,r=random()*.22;
      const u=x+r*cos(a),v=-s+r*sin(a),w=.012+random()*.023,h=length*(.7+random()*.76);
      corner(u+w*sin(a),y-.116,v-w*cos(a),.28,0);
      corner(u-w*sin(a),y-.116,v+w*cos(a),.34,0);
      corner(u+h*.39*cos(a),y+h,v+h*.39*sin(a),1.3,h);
    }
    if(patch>.36&&sin(s*2.14+x*1.9)>.07&&random()<.24){
      flowers.push([x,y+length,-s,random()>.72?0xff8252:0xfff6cb]);
    }
  }
  const g=new T.BufferGeometry();
  const attr=(values,n=3)=>new T.Float32BufferAttribute(values,n);
  g.setAttribute('position',attr(positions));g.setAttribute('color',attr(tints));g.setAttribute('gust',attr(weights,1));
  const normals=new Float32Array(positions.length);
  for(let i=1;i<normals.length;i+=3)normals[i]=1;
  g.setAttribute('normal',new T.BufferAttribute(normals,3));
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  mat.onBeforeCompile=shader=>{
    shader.uniforms.breeze=time;
    shader.vertexShader='uniform float breeze; attribute float gust;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      vec3 transformed=position;
      float wind=sin(position.x*1.7+position.z*.56+breeze*1.9);
      transformed.x+=gust*(.18+.21*wind);
      transformed.z+=gust*.09*cos(wind+breeze*2.);
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal *= faceDirection;');
  };
  const grass=new T.Mesh(g,mat);grass.receiveShadow=true;world.add(grass);
  const bloom=new T.InstancedMesh(pebble,new T.MeshLambertMaterial(),flowers.length*6);
  const obj=new T.Object3D();
  for(const [i,[x,y,z,c]] of flowers.entries()){
    for(let j=0;j<6;j++){
      const a=j*PI*.4;
      obj.position.set(x+(j?.046*sin(a):0),y-(j?.009:0),z+(j?.046*cos(a):0));
      obj.scale.set(.029,.022,.033);
      obj.updateMatrix();bloom.setMatrixAt(i*6+j,obj.matrix);bloom.setColorAt(i*6+j,color.setHex(j?c:0xff9e17));
    }
  }
  bloom.receiveShadow=true;world.add(bloom);
}

export function birds(T,world,random){
  const wings=new T.BufferGeometry();
  const count=13;
  const geometry=new T.BufferAttribute(new Float32Array(count*27),3);
  const flock=Array.from({length:count},(_,i)=>({x:i*1.65,h:random()*1.6,z:Math.abs(i-5)*2+random(),beat:random()*6}));
  wings.setAttribute('position',geometry);
  const shape=new T.Mesh(wings,new T.MeshBasicMaterial({color:0x243e50,side:T.DoubleSide}));
  shape.frustumCulled=false;world.add(shape);
  return (t,s)=>{
    shape.position.set(21*Math.sin(.15*t-.62),11.4+1.8*Math.cos(.27*t),-s-38-9*Math.sin(.16*t));
    shape.rotation.y=-.83+.33*Math.sin(.3*t);
    flock.forEach(({x,h,z,beat},i)=>{
      const y=h+.27*Math.cos(1.26*t+beat);
      const k=i*9,flex=.29*Math.sin(t*5.24+beat);
      x-=10;
      for(const d of [-1,1]){
        const j=d>0?k:k+3;
        geometry.setXYZ(j,x,y,z-.1);
        geometry.setXYZ(j+1,x+d*.66,y+.1+flex,z+.03);
        geometry.setXYZ(j+2,x+d*.25,y+.04+flex*.3,z+.16);
      }
      geometry.setXYZ(k+6,x,y+.04,z-.25);
      geometry.setXYZ(k+7,x-.09,y,z+.23);
      geometry.setXYZ(k+8,x+.09,y,z+.23);
    });
    geometry.needsUpdate=true;
  };
}

// One material per family for small props. Bake transformations and colors,
// so intricate trim, flowers and ribbons do not each cost a draw call.
export function bake(T,root){
  root.updateWorldMatrix(true,true);
  const inverse=root.matrixWorld.clone().invert();
  const sets=new Map();
  root.traverse(m=>{
    if(!m.isMesh||m.material.map||m.material.transparent||m.material.isShaderMaterial)return;
    const key=m.material.type;
    if(!sets.has(key))sets.set(key,[]);
    sets.get(key).push(m);
  });
  for(const list of sets.values()){
    if(list.length<2)continue;
    const p=[],n=[],c=[],indices=[];
    for(const m of list){
      const geometry=m.geometry.clone().applyMatrix4(inverse.clone().multiply(m.matrixWorld));
      const offset=p.length/3;
      p.push(...geometry.attributes.position.array);n.push(...geometry.attributes.normal.array);
      const {r,g,b}=m.material.color;
      for(let j=0;j<geometry.attributes.position.count;j++)c.push(r,g,b);
      if(geometry.index)for(const j of geometry.index.array)indices.push(j+offset);
      else for(let j=0;j<geometry.attributes.position.count;j++)indices.push(j+offset);
      m.removeFromParent();geometry.dispose();
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(n,3));
    g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(indices);
    const material=list[0].material.clone();material.color.setHex(0xffffff);material.vertexColors=true;
    const batch=new T.Mesh(g,material);batch.castShadow=batch.receiveShadow=!material.isMeshBasicMaterial;root.add(batch);
  }
}


export function postOffice(g,id,{T,block,round,oval,mesh,V,group}){
  const side=id===1?-1:1;
  const wood=0x743820,metal=0xb97631,gold=0xffcf68;
  const stamp=new T.MeshBasicMaterial({color:0xffeda4});
  for(const y of [.07,.15,.83,.88])block(g,metal,0,y,0,.169,.037,.169);
  for(const d of [-1,1]){
    block(g,gold,d*.205,1.131,.268,.023,.308,.02);
    block(g,wood,d*.12,.813,0,.048,.324,.115).rotation.z=-d*.56;
  }
  for(const y of [1.015,1.244])block(g,gold,0,y,.27,.402,.019,.017);
  for(const d of [-1,1]){
    block(g,0xc88346,d*.052,1.16,.281,.122,.008,.009).rotation.z=.53*d;
    oval(g,0xed4231,d*.013,1.123,.29,.015,.022,.011).rotation.z=-d*.75;
  }
  for(const z of [-.28,.27]){
    const arch=new T.TorusGeometry(.221,.015,5,24,Math.PI);
    mesh(g,arch,gold,V(0,1.281,z),V(1,1,1));
  }
  const p=group(g,.49*side);
  block(p,wood,0,1.11,0,.09,2.18,.09);
  for(const y of [1.63,2.04,2.167])block(p,metal,0,y,0,.143,.046,.143);
  block(p,wood,-side*.305,2.155,0,.795,.092,.084);
  block(p,gold,-side*.31,2.18,.043,.78,.009,.007);
  block(p,wood,-side*.11,2.008,0,.056,.328,.055).rotation.z=.74*side;
  round(p,metal,0,2.264,0,.012,.125,.122,6);
  const lantern=group(p,-side*.544,1.872,0);
  round(lantern,wood,0,.227,0,.01,.01,.17,6);
  round(lantern,0x284f52,0,.128,0,.042,.173,.107,6);
  round(lantern,gold,0,.073,0,.168,.168,.019,6);
  round(lantern,stamp,0,-.016,0,.114,.081,.168,6);
  round(lantern,metal,0,-.113,0,.112,.043,.048,6);
  for(let j=0;j<6;j++){
    const a=j*Math.PI/3;
    const bar=block(lantern,wood,.1*Math.sin(a),-.017,.1*Math.cos(a),.016,.19,.016);
    bar.rotation.set(.16,a,0,'YXZ');
  }
  // An enamel sign hangs on each post.
  const sign=document.createElement('canvas');sign.width=512;sign.height=186;
  const ctx=sign.getContext('2d');
  ctx.fillStyle='#175259';ctx.fillRect(0,0,512,186);
  ctx.lineWidth=8;ctx.strokeStyle='#ffd98e';ctx.strokeRect(10,10,492,166);
  ctx.fillStyle='#fff1bd';ctx.font='bold 102px KaiTi, serif';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(['龙王海','红石滩','磐羊湖'][id],256,100);
  const label=new T.CanvasTexture(sign);label.colorSpace=T.SRGBColorSpace;label.anisotropy=4;
  block(g,wood,0,.677,0,.608,.244,.133);
  mesh(g,new T.PlaneGeometry(.582,.222),new T.MeshBasicMaterial({map:label}),V(0,.677,.069),V(1,1,1));
  bake(T,g);
}
export function table(cake,{T,oval,block,round,mesh,V,group,random,glowMap}){
  const {PI,cos,sin}=Math;
  const oak=0x78351d,gold=0xffbf52,pine=0x17604f,red=0xb42118;
  const warm=new T.MeshBasicMaterial({color:0xfff0b3});
  const g=group(cake);
  const ring=(parent,c,x,y,z,r,w)=>{const b=mesh(parent,new T.TorusGeometry(r,w,6,48),c,V(x,y,z),V(1,1,1));b.rotation.x=PI/2;return b};
  block(g,oak,0,.712,0,4.51,.159,2.01);
  block(g,0xb36a33,0,.8,0,4.6,.039,2.05);
  block(g,gold,0,.725,1.01,4.44,.018,.016);
  const weave=document.createElement('canvas');weave.width=weave.height=128;
  const ctx=weave.getContext('2d');ctx.fillStyle='#8b261a';ctx.fillRect(0,0,128,128);
  ctx.fillStyle='#fff2c04f';ctx.fillRect(0,0,64,128);ctx.fillRect(0,0,128,64);
  ctx.fillStyle='#f7cf754a';ctx.fillRect(77,0,4,128);ctx.fillRect(0,77,128,4);
  const plaid=new T.CanvasTexture(weave);plaid.wrapS=plaid.wrapT=T.RepeatWrapping;plaid.repeat.set(13,6);
  plaid.anisotropy=8;plaid.colorSpace=T.SRGBColorSpace;
  const runner=new T.MeshLambertMaterial({map:plaid});
  block(g,runner,0,.827,0,4.51,.016,2.07);
  block(g,runner,0,.539,1.021,4.51,.57,.024);
  for(const h of [.322,.37])block(g,gold,0,h,1.04,4.5,.017,.024);
  for(const d of [-1,1]){
    const mug=group(g,d*1.067,0,.37);
    const glaze=d===1?0x126256:0xb02816;
    round(mug,glaze,0,1.016,0,.162,.131,.363);
    round(mug,0x351711,0,1.204,0,.151,.151,.008);
    ring(mug,gold,0,1.206,0,.158,.011);
    ring(mug,gold,0,.912,0,.136,.006);
    const handle=ring(mug,glaze,.18*d,1.048,0,.097,.028);handle.rotation.x=0;handle.scale.x=.85;
    for(let j=0;j<2;j++)oval(mug,0xffe8c0,.021*(j?1:-1),1.047,.141,.025,.043,.011).rotation.z=(j?-1:1)*.71;
    for(let j=0;j<2;j++){
      const parcel=group(g,d*(1.576-.16*j),.838,(j?-.45:.35));
      parcel.rotation.y=d*(.35-.64*j);
      const h=j?.75:.41,w=j?.62:.52,c=j?pine:red;
      block(parcel,c,0,h/2,0,w,h,w);
      block(parcel,c,0,h,0,w+.032,.087,w+.032);
      block(parcel,gold,0,h-.046,0,w+.035,.011,w+.035);
      block(parcel,gold,0,h/2,0,.08,h+.11,w+.039);
      block(parcel,gold,0,h/2,0,w+.039,h+.11,.08);
      for(const side of [-1,1]){
        const bow=ring(parcel,gold,side*.078,h+.11,0,.075,.017);
        bow.rotation.set(PI/2,0,.44*side,'ZXY');bow.scale.set(1.29,1,.59);
      }
    }
    const x=d*2.08;
    block(g,oak,x,1.93,-1.35,.133,4.04,.12);
    block(g,oak,x,3.548,-1.18,.074,.07,.41);
    round(g,gold,x,3.945,-1.35,.093,.094,.08,12);
    for(const y of [.63,2.58,3.28])block(g,gold,x,y,-1.35,.158,.066,.162);
    for(let i=0;i<23;i++){
      const a=i*.98,y=.858+i*.111;
      oval(g,i%2?pine:0x497334,x+.098*sin(a),y,-1.29+.098*cos(a),.062,.113,.057).rotation.z=sin(a)*1.2;
      if(i%3===0)oval(g,red,x+.088*sin(a),y,-1.169,.036,.046,.034);
    }
  }
  const light=new T.SpriteMaterial({map:glowMap,color:0xffb33e,opacity:.88,depthWrite:false,blending:T.AdditiveBlending});
  for(let row=0;row<2;row++){
    const pts=[];
    for(let j=0;j<=28;j++){
      const u=j/28,x=(u-.5)*4.23;
      const y=3.938-row*.395-(.39-row*.12)*sin(u*PI);
      const z=-1.33+.33*row;
      pts.push(V(x,y,z));
      if(j%2===row){
        round(g,oak,x,y-.045,z,.026,.025,.089,6);
        oval(g,warm,x,y-.12,z,.045,.063,.045);
        const halo=new T.Sprite(light);halo.position.set(x,y-.12,z+.021);halo.scale.setScalar(.72);g.add(halo);
      }
    }
    mesh(g,new T.TubeGeometry(new T.CatmullRomCurve3(pts),42,.009,5),oak,V(0,0,0),V(1,1,1));
  }
  // Piping, seeds and the trim around the plate.
  ring(g,0xe4a948,0,.905,0,.791,.009);
  for(let j=0;j<52;j++){
    const a=j*2*PI/52;
    oval(g,0xffdda9,.631*cos(a),.939,.631*sin(a),.047,.051,.047);
    if(j%2===0)oval(g,gold,.654*cos(a),1.077,.654*sin(a),.017,.017,.017);
  }
  for(let j=0;j<6;j++)for(let i=0;i<10;i++){
    const a=j*PI/3,theta=i*PI/5;
    oval(g,0xffc283,sin(a)*.501+.096*sin(theta),1.446+.034*(i%2),cos(a)*.501+.096*cos(theta),.005,.011,.005);
  }
  for(let i=0;i<26;i++){
    const x=1.87-random()*3.74,z=.64+random()*.35;
    if(Math.hypot(x,z)>.85)oval(g,i%3?gold:red,x,.849,z,.038,.011,.017).rotation.y=i;
  }
  bake(T,g);
  const fill=new T.PointLight(0xffbd81,3.6,5);
  fill.position.set(-1.2,2.3,1.55);g.add(fill);
  const fill2=new T.PointLight(0xff963b,2.6,5);fill2.position.set(1.6,1.9,.9);g.add(fill2);
}

