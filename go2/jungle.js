// The south-west rain forest joins the mangroves. Each LOD uses the same
// trunk curve, crown centre, phyllotaxis and root collar.
const RainForest=(()=>{
  const {sin,cos,PI}=Math
  const contains=(x,z)=>z>2322+17*sin(x*.057)&&x<1069+15*sin(z*.049)
  const names=['coconut','kapok','banana','banyan','pandan']
  function tree({rod,bud,tri},k,h,lod){
    const tall=k===1||k===3,pandan=k===4
    const H=h*(tall?.68:.79),shift=h*(k===0?.125:.053)
    const spine=t=>[shift*(2*t-t*t),H*t,.28*sin(t*PI)]
    const n=[12,5,2][lod]
    for(let i=0;i<n;i++){
      const a=spine(i/n),b=spine((i+1)/n)
      if(!i)a[1]-=.46
      rod([0x5b4531,0x775842,0x664532][i%3],a,b,h*(tall?.037:.024)*(1.23-.58*i/n))
    }
    const [x,y,z]=spine(1)
    if(lod===0)for(let i=0;i<8;i++){
      const a=i*2.4,r=h*(pandan?.177:.117)
      const foot=[r*cos(a),-.28,r*sin(a)]
      if(tall)tri(0x64462f,spine(.42),foot,[0,0,0])
      rod(0x503b28,spine(pandan?.34:.17),foot,h*(pandan?.012:.017))
    }
    if(tall){
      for(let j=0;j<(lod===2?5:10);j++){
        const a=j*2.4+k,r=h*(.12+.099*sin(j*.92)),X=x+r*sin(a),Z=z+r*cos(a)
        const Y=y+h*(.12+.073*cos(j*1.73))
        if(lod<2)rod(0x64412e,spine(.66),[X,Y,Z],h*.019)
        bud([0x1d5241,0x347140,0x517e31,0x407636][j%4],X,Y,Z,h*.19,h*.118,h*.176,.13,a)
        if(!lod){
          bud(0x66923c,X,Y+.076*h,Z,h*.151,h*.067,h*.16,0,a)
          const length=(k===3?.62:.28)*h*(.57+.42*sin(j))
          for(let i=0;i<6;i++){
            const t=i/6,at=u=>[X+.22*sin(u*6+a),Y-u*length,Z+.17*sin(a+u*5)]
            rod(0x364728,at(t),at(t+1/6),.028)
            const [u,v,w]=at(t)
            tri(0x568b32,[u,v,w],[u+.18,v-.25,w-.05],[u-.114,v-.14,w+.13])
          }
        }
      }
    }
    const levels=lod===2?6:lod===1?10:15,steps=lod===2?2:lod===1?4:10
    for(let i=0;i<levels;i++){
      const a=i*2.399+k,c=cos(a),s=sin(a)
      const len=h*(tall?.135:pandan?.247:.373)*(1+.18*sin(a*7))
      const high=tall?.22*h:0,fall=.91-1.11*i/levels
      const leaf=(t,w,d)=>[x+c*t*len-s*w,y+high+len*(t*fall-.83*t*t)-d,z+s*t*len+c*w]
      for(let j=0;j<steps;j++){
        const t=j/steps,u=(j+1)/steps
        const width=len*(.035+(k===2?.158:pandan?.057:.118)*sin(PI*(t+u)*.5))
        const tint=(i+j)%3
        for(const m of [-1,1]){
          const A=leaf(t,0,0),B=leaf(u,0,0)
          const ragged=(!lod&&k===0)?.061:0
          const C=leaf(u+ragged,m*width,width*.52),D=leaf(t+ragged*1.73,m*width*.87,width*.46)
          tri([0x296745,0x49833e,0x6d9e36][tint],A,B,C)
          tri(m===1?0x316739:0x427e32,A,C,D)
        }
      }
      if(!lod&&i<6&&!tall)bud(k===2?0xa9a434:0x96602a,x+.27*c,y-.23,z+.27*s,.157,k===2?.34:.174,.16)
    }
    if(!lod)for(let j=0;j<3;j++){
      const a=j*2.4
      for(let i=0;i<7;i++){
        const b=i*.899,X=.91*cos(a),Z=.91*sin(a)
        tri(i%2?0x4b8a32:0x2d6839,[X,0,Z],[X+cos(b)*.6,.41,Z+.71*sin(b)],[X+.61*cos(b+.9),.67,Z+.6*sin(b+.9)])
      }
    }
  }
  return {contains,tree,names}
})()
