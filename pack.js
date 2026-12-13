// Build the same self-contained gift in the browser editor and from Node.
async function packGift(config) {
  const inNode = typeof window === 'undefined';
  async function read(path) {
    if(inNode) return require('node:fs/promises').readFile(require('node:path').join(__dirname,path));
    const response = await fetch(path);
    if(!response.ok) throw Error(path);
    return new Uint8Array(await response.arrayBuffer());
  }
  function base64(buffer){
    if(inNode)return Buffer.from(buffer).toString('base64');
    let text='';
    for(let i=0;i<buffer.length;i+=16384)text+=String.fromCharCode(...buffer.subarray(i,i+16384));
    return btoa(text);
  }
  const source=async path=>new TextDecoder().decode(await read(path));
  const moduleURL=src=>'data:text/javascript;base64,'+base64(new TextEncoder().encode(src));
  const [html,css,gift,scene,three,core,license,projectLicense]=await Promise.all([
    'index.html','gift.css','gift.js','valley.js','vendor/three.module.js','vendor/three.core.js','vendor/THREE-LICENSE.txt','LICENSE'
  ].map(source));
  const imports={
    'three-core':moduleURL(core),
    'three':moduleURL(three.replaceAll('./three.core.js','three-core'))
  };
  const paths=new Set((html+css+scene).match(/assets\/[\w/-]+\.(?:webp|woff2)/g));
  const urls=new Map();
  await Promise.all([...paths].map(async path=>{
    const mime=path.endsWith('.woff2')?'font/woff2':'image/webp';
    urls.set(path,'data:'+mime+';base64,'+base64(await read(path)));
  }));
  function embed(text){
    return text.replace(/assets\/[\w/-]+\.(?:webp|woff2)/g,key=>urls.get(key));
  }
  imports.details=moduleURL(await source('details.js'));
  imports.valley=moduleURL(embed(scene.replace('./vendor/three.module.js','three').replace('./details.js','details')));
  const boot=gift.replace("import('./valley.js')","import('valley')");
  const data=JSON.stringify(config).replaceAll('<','\\u003c');
  return embed(html)
    .replace('<link rel="stylesheet" href="gift.css">',()=>'<style>'+embed(css)+'</style>')
    .replace('<script src="config.js"></script>',()=>'<script id="gift-data">window.PACKED=true;window.GIFT_CONFIG='+data+';</script>')
    .replace('<script src="pack.js"></script>',()=>'<!-- '+projectLicense+' '+license+' -->\n<script type="importmap">'+JSON.stringify({imports})+'</script>')
    .replace('<script type="module" src="gift.js"></script>',()=>'<script type="module">'+boot+'</script>');
}
if(typeof window==='undefined'){
  const fs=require('node:fs');
  const config=JSON.parse(fs.readFileSync(__dirname+'/config.js','utf8').replace(/^[^=]*=/,'').trim().replace(/;$/,''));
  packGift(config).then(html=>{
    const output=__dirname+'/毕棚沟·和你再走一次.html';
    fs.writeFileSync(output,html);
    console.log(output,fs.statSync(output).size);
  });
}
