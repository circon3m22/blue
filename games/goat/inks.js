import * as T from 'three'

// Shared swatches for the night blues, terracotta, fruit, leaves and water.
// Precompute the nearest ink once; the GPU only samples one texel per pixel.
export function inkTable(winter=false){
 const inks=(winter?`
  191531 2a224e 49406d 61518a 9576ae c199c0 eebccb ffdcc2
  141732 242041 302d56 3d4266 50597e 676f98 828cb4 a5a8d1 c6c4df e0dded
  274266 355787 496d9e 6085b3 759ac4 91b4d7 a6c8e7 c3ddf2 d9eef8 edf8ff fffbed
  102937 164156 175765 19737d 2d9196 55b8bf 75d5d8 a4eded ddffff
  15323c 1c4a4b 246059 348473 63a591 97cbb3 bde1c4
  351e30 512b3d 703747 914642 b75440 d37243 eb9359 f8ae64 ffd87d ffeba7 fff7ce
  7f2438 b22c48 dd4250 f66051 ff9170 ffb689 fed9b1 fde9cf
  67517e 9776a7 c497bc f3b1bc f8cccb ffe4db
 `:`
  332047 583461 8b4973 ca5c77 f98575 fca874 ffd18f ffe9a6 fff6d2
  181730 302244 483259 5b466a 78618b 9180a3 b59db7 d6bbbf f8deca fff6d9
  262443 343860 505481 6d74a4 939bc2 b3c1d8 d7e4dc fffff0
  40233c 663047 933b52 c54a53 ec5e50 ff835e ffad7b ffc992 ffdfa5
  692f43 a13b63 dc5172 ff8291 ffa9aa ffd5b6
  502c42 733d42 9d5143 bf6947 d98551 e89e5d f2b872 f7ce8c fce2ac
  713d32 a65128 da7129 f99c31 ffc641 ffe571 fff6a1
  162e43 1c4352 205855 237359 348959 54a95d 7ec65f abd967 dce87c
  364657 466751 668442 8ba645 aec44d d5d95e f6eb88
  153756 164a69 216185 167f94 13a3aa 33bdad 6cd4b9 a9e8cc e4f7dc
  1b4058 1f596b 26777a 25958a 38b49a 62ceaa 96e6c1 c5f3d9
  27416a 305982 3d739b 4896ad 63b5c2 84d2d3 a6e3dd e0fbeb
  65505a 78605f 866965 977161 aa8977 b59481 c7a78a 744957 965960 b77a71 d69479 e9a983 f4c59b fbd8af ffe9bb
 `).trim().split(/\s+/).map(h=>[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)))
 const n=32,buf=new Uint8Array(n**3*4)
 for(let i=0;i<n**3;i++){
   const r=(i%32)*255/31,g=((i>>5)%32)*255/31,b=(i>>10)*255/31
   let best=Infinity,chosen
   for(const c of inks){
     const score=(r-c[0])**2*.9+(g-c[1])**2*1.35+(b-c[2])**2*.79
     if(score<best){best=score;chosen=c}
   }
   buf.set(chosen,i*4);buf[i*4+3]=255
 }
 const tex=new T.Data3DTexture(buf,n,n,n)
 tex.minFilter=tex.magFilter=T.LinearFilter;tex.format=T.RGBAFormat;tex.needsUpdate=true
 return tex
}
