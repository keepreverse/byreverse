export const renderTextures = async (files) => {
 const result={}
 const miniatures={}
 const canvas=document.createElement('canvas'),c=canvas.getContext('2d')
 function capture(name,quality=.95){
    result[name]=canvas.toDataURL('image/webp',quality).split(',')[1]
 }
 function size(w,h){canvas.width=w;canvas.height=h}
 async function load(src) {const i=new Image;i.src=src;await i.decode();return i}
 const grit=await load(files.grain)
 const pattern=c.createPattern(grit,'repeat')
 for (let [name,src] of Object.entries(files)){
    if (name==='grain') continue
    const img=await load(src)
    size(img.width,img.height)
    c.drawImage(img,0,0)
    c.globalCompositeOperation='soft-light'
    c.globalAlpha=.29
    c.fillStyle=pattern
    c.fillRect(0,0,img.width,img.height)
    capture('previews/'+name,.91)
    // The inline representation fills a cold cache before the full-size decode.
    size(24,Math.round(24*img.height/img.width))
    c.drawImage(img,0,0,canvas.width,canvas.height)
    miniatures[name]=canvas.toDataURL('image/webp',.55)
 }
 // Preserve both original folds in a single opaque texture to avoid
 // blending multiple viewport-sized layers on every composite.
 const w=1720,h=1260
 size(w,h)
 c.fillStyle='#09090b'
 c.fillRect(0,0,w,h)
 for (let band=0;band<2;band++){
  const low=band===1
  c.globalCompositeOperation='lighter'
  const tint=c.createLinearGradient(0,0,w,0)
  for (const [x,color] of [[0,'#8a8a91'],[.18,'#bfbfc6'],[.45,'#696971'],[.7,'#9f9fa5'],[.9,'#d3d3dd'],[1,'#83838c']])tint.addColorStop(x,color)
  c.strokeStyle=tint
  const layers=46
  for(let i=-layers;i<=layers;i++){
    const u=i/layers,v=u*Math.abs(u),strength=Math.pow(1-Math.abs(u),1.65)
    const wave=.033*Math.sin(5*u)+.035*u
    const l=.19+.42*v+wave,r=.205+.29*v+.048+.065*Math.cos(4*u)
    const joint=.535+wave*1.5+.125*v,tangent=-.15+.35*v
    c.beginPath()
    if(!low){
     c.moveTo(-.16*w,(l+.39)*h)
     c.bezierCurveTo(.07*w,(l-.36)*h,.314*w,(joint-tangent)*h,.48*w,joint*h)
     c.bezierCurveTo(.646*w,(joint+tangent)*h,(.81+.11*v)*w,(r-.24*v+.08*Math.sin(3*u))*h,1.11*w,(-.13+v*.8)*h)
    }else{
     c.moveTo(-.1*w,(.99-.48*v)*h)
     c.bezierCurveTo(.18*w,(.435+.66*v)*h,.48*w,(1.36+.36*v+wave)*h,1.11*w,(.51+v*.5)*h)
    }
    const light=strength*(low ? .107 : .17)*(.8+.2*Math.sin(12*u))
    c.lineWidth=i%9===0?1.6:.97
    c.globalAlpha=light;c.stroke()
    if(i%6===0){c.lineWidth=26;c.globalAlpha=light*.105;c.stroke()}
  }
 }
 c.globalCompositeOperation='source-over'
 c.globalAlpha=.022
 c.fillStyle=pattern
 c.fillRect(0,0,w,h)
 let seed=782
 const random=()=> (seed=seed*16807%2147483647)/2147483647
 c.fillStyle='#e2e2ea'
 for (let i=0;i<375;i++){
   c.globalAlpha=.06+random()*.44
   c.beginPath()
   c.arc(w*random(),h*random(),.43+Math.pow(random(),4)*1.31,0,2*Math.PI)
   c.fill()
 }
 capture('atmosphere',.957)
 return {result,miniatures}
}
