// Dedicated counter models. The same outlines and colours carry through to
// the small inventory icons. Local +Z faces the customer.
const StockArt=(()=>{
  const ink=0x241e32,iron=0x3e465f,rim=0x8493a3,sky=0xb9dcec,
    white=0xfff0cc,copper=0xc36a31,gold=0xffba39,lemon=0xffe185,
    oak=0x83412b,red=0xc43336,jade=0x2a977f,teal=0x13516a
  function model(key,{box,bud,pole,rod}){
    const sides=[-1,1]
    function ring(c,x,y,z,r,w){
      for(let j=0;j<10;j++){
        const point=i=>[x+Math.sin(i*.628319)*r,y+Math.cos(i*.628319)*r,z]
        rod(c,point(j),point(j+1),w)
      }
    }
    function stud(x,y,z,c=gold){
      box(ink,x,y,z,.055,.055,.025)
      box(c,x,y+.006,z+.016,.038,.038,.018)
      box(white,x-.009,y+.016,z+.025,.016,.014,.006)
    }
    function buckle(x,y,z){
      box(gold,x,y,z,.168,.104,.026)
      box(ink,x,y,z+.016,.117,.069,.021)
      box(lemon,x-.027,y,z+.031,.066,.015,.013)
    }
    if(key==='ammo'){
      // Open field box with staggered brass rounds, latch and stencilled 9.
      box(ink,0,.177,0,.75,.32,.412)
      box(0x37534c,0,.19,0,.721,.284,.429)
      for(const h of [.05,.31])box(0x6a8561,0,h,0,.742,.04,.447)
      for(const s of sides){
        box(iron,s*.302,.18,.22,.076,.304,.028)
        stud(s*.304,.26,.245)
      }
      buckle(0,.27,.249)
      box(white,0,.135,.222,.29,.118,.016)
      for(const [x,y,w,h] of [[-.044,.138,.059,.069],[-.015,.123,.02,.088],[.043,.133,.066,.017]])
        box(ink,x,y,.243,w,h,.014)
      box(white,-.044,.15,.252,.024,.021,.01)
      for(let i=0;i<5;i++){
        const x=i*.137-.274,y=.478+.046*Math.sin(i*1.52)
        pole(copper,x,.38,0,.063,.17,.063)
        pole(gold,x,y-.066,0,.061,.17,.061)
        pole(ink,x,y+.01,0,.062,.015,.062)
        bud(0xf17c41,x,y+.037,0,.057,.095,.057)
        box(lemon,x-.022,y-.069,.054,.018,.114,.014)
      }
    }else if(['frag','smoke','flash'].includes(key)){
      const frag=key==='frag',flash=key==='flash',r=frag?.27:.209
      const base=flash?0xeedbc0:frag?0x72873a:0x467aca
      const h=frag?.56:.603
      pole(ink,0,.055,0,r*.78,.077,r*.78)
      if(frag){
        bud(ink,0,.298,0,.269,.298,.269)
        for(let l=0;l<4;l++){
          const radius=[.172,.233,.233,.172][l]
          for(let j=0;j<10;j++){
            const a=j*.628319,x=Math.sin(a)*radius,z=Math.cos(a)*radius
            box(l===3?0x93a847:l===0?0x4a602f:base,x,.115+l*.123,z,radius*.55,.104,.069,0,a)
            box(0xafbd61,x,.153+l*.123,z,radius*.51,.013,.072,0,a)
          }
        }
      }else{
        pole(base,0,.312,0,r,.476,r)
        for(const y of [.062,.544]){
          pole(iron,0,y,0,r*1.05,.076,r*1.05)
          pole(rim,0,y+.021,0,r*1.06,.018,r*1.06)
        }
        if(flash){
          for(let j=0;j<10;j++){
            const a=j*.628319
            for(const y of [.177,.423])box(ink,r*Math.sin(a),y,r*Math.cos(a),.067,.113,.025,0,a)
          }
          pole(gold,0,.301,0,r*1.025,.103,r*1.025)
          for(const s of sides)box(ink,s*.063,.301,r,.04,.105,.029,0,0,-.43)
        }else{
          pole(white,0,.288,0,.218,.193,.218)
          for(let j=0;j<3;j++)bud(teal,(j-1)*.059,.282+.023*(j%2),.21,.046,.039,.018)
          pole(sky,0,.478,0,r*1.021,.038,r*1.021)
        }
      }
      pole(iron,0,h,0,.108,.13,.111)
      pole(gold,0,h+.075,0,.093,.027,.093)
      box(rim,.046,h+.094,0,.293,.051,.098)
      rod(ink,[.179,h+.082,.012],[r+.049,.423,.012],.041)
      rod(rim,[.179,h+.089,.065],[r+.049,.423,.065],.029)
      rod(iron,[r+.05,.426,0],[r+.009,.199,0],.039)
      ring(lemon,-.144,h+.047,.109,.105,.019)
    }else if(['pistol','uzi','volley','revolver','carbine','twin'].includes(key)){
      const auto=key==='uzi',rev=key==='revolver',triple=key==='volley'
      const l=triple?1.13:rev?1.01:.91
      // Grip scales, guard, hammer, port, sights and a bored muzzle.
      box(ink,-.246,.204,0,.213,.424,.163,0,0,-.29)
      for(const s of sides){
        box(auto?iron:oak,-.241,.208,s*.084,.159,.372,.042,0,0,-.29)
        for(let j=0;j<4;j++)box(auto?rim:copper,-.269+.026*j,.114+j*.058,s*.108,.131,.021,.012,0,0,-.14)
      }
      stud(-.283,.09,.118)
      box(ink,-.022,.221,0,.26,.036,.065)
      box(ink,.104,.284,0,.035,.157,.065)
      box(gold,-.034,.292,0,.038,.108,.056,0,0,.37)
      box(ink,.024,.423,0,.862,.194,.169)
      box(auto?iron:0x5c7393,.026,.477,0,.873,.143,.183)
      box(sky,.019,.545,0,.854,.033,.184)
      box(ink,-.283,.584,0,.092,.063,.095)
      box(red,.362,.579,0,.043,.049,.043)
      if(rev){
        pole(copper,-.127,.42,0,.139,.273,.139,Math.PI/2)
        ring(gold,-.127,.422,.142,.133,.024)
        for(let j=0;j<6;j++)bud(ink,-.127+.077*Math.sin(j*1.047),.422+.077*Math.cos(j*1.047),.14,.026,.026,.018)
        stud(-.127,.422,.158)
        box(gold,.252,.39,0,.471,.055,.171)
        box(iron,-.399,.573,0,.062,.13,.08,0,0,.61)
      }else{
        box(ink,.02,.465,.104,.246,.071,.023)
        box(gold,.024,.47,.12,.143,.052,.022)
        for(let i=0;i<4;i++)box(ink,-.339+i*.042,.472,.096,.018,.113,.019,0,0,-.19)
      }
      if(auto){
        box(ink,.216,.224,0,.139,.348,.12,0,0,.12)
        box(rim,.211,.201,.066,.091,.277,.024,0,0,.12)
        box(gold,.224,.064,0,.165,.04,.138)
        rod(iron,[-.33,.429,0],[-.586,.328,0],.03)
        box(ink,-.584,.319,0,.067,.233,.131)
      }
      if(key==='carbine'){
        box(oak,-.44,.36,0,.31,.16,.12,0,0,.23)
        box(iron,.048,.253,0,.12,.19,.115)
        rod(ink,[-.265,.658,0],[.177,.658,0],.062)
        box(iron,-.071,.575,0,.143,.1,.11)
        rod(iron,[.39,.454,0],[.72,.454,0],.041)
      }else if(key==='twin'){
        box(oak,.235,.318,0,.436,.116,.166)
        for(const y of [.4,.51])rod(iron,[.11,y,0],[.603,y,0],.054)
        box(gold,.374,.439,0,.044,.252,.204)
      }else if(triple){
        for(let j=-1;j<=1;j++){
          rod(iron,[.162,.431+j*.085,0],[.634,.431+j*.085,0],.053)
          rod(sky,[.205,.459+j*.085,.039],[.612,.459+j*.085,.039],.017)
        }
        box(copper,.328,.315,0,.39,.115,.18)
        for(const x of [.25,.557])box(gold,x,.441,0,.037,.293,.156)
      }else{
        rod(iron,[.43,.454,0],[l*.58,.454,0],.079)
        rod(ink,[l*.58,.454,0],[l*.58+.016,.454,0],.054)
      }
      // A low cradle holds the grip upright without hiding its silhouette.
      box(oak,.23,.041,0,.413,.067,.225)
      for(const s of sides)rod(copper,[.23+s*.15,.058,0],[.223,.329,-.076],.028)
    }else if(key==='tea'){
      pole(0x398300,0,.065,0,.195,.093,.195)
      pole(0x9dfa12,0,.31,0,.19,.46,.19)
      bud(0xbaff39,0,.53,0,.19,.14,.19)
      pole(0xbafa23,0,.66,0,.092,.19,.092)
      pole(0x203225,0,.78,0,.116,.085,.116)
      pole(0xc9ff53,0,.826,0,.111,.022,.111)
      pole(0x183127,0,.314,0,.197,.229,.197)
      for(const s of sides){
        rod(0xe4ff56,[.041,.435,s*.202],[-.045,.313,s*.202],.021)
        box(0xe4ff56,0,.312,s*.202,.105,.034,.02)
        rod(0xe4ff56,[.044,.316,s*.202],[-.04,.189,s*.202],.021)
      }
    }else if(key==='fire'){
      pole(0x793335,0,.287,0,.174,.47,.174)
      bud(0xb5472b,0,.49,0,.176,.153,.176)
      pole(0x91382b,0,.64,0,.082,.24,.082)
      pole(white,0,.279,0,.178,.211,.178)
      box(red,0,.279,.174,.121,.121,.019,0,0,.785)
      pole(gold,0,.699,0,.1,.049,.1)
      for(let i=0;i<5;i++)box(i%2?white:0xd9a571,.065*i,.792+.054*Math.sin(i*.84),0,.085,.097,.095,0,0,-.35*i)
      box(0xff9d55,-.071,.446,.151,.033,.092,.018)
    }else if(key==='c4'){
      for(let j=-1;j<=1;j++){
        pole(0xce3b34,j*.171,.332,0,.088,.595,.088)
        pole(copper,j*.171,.639,0,.088,.043,.088)
        box(0xf46d53,j*.171-.032,.342,.079,.023,.48,.012)
      }
      for(const h of [.168,.508])box(ink,0,h,0,.556,.08,.223)
      box(iron,0,.331,.122,.382,.243,.093)
      box(ink,0,.331,.175,.33,.182,.028)
      for(let j=0;j<4;j++)box(0x72ffac,j*.071-.107,.331,.191,.043,.091,.014)
      ring(gold,.101,.658,0,.107,.019)
    }else if(key==='cap'||key==='helm'){
      const cap=key==='cap',c=cap?jade:0x6786ba
      bud(c,0,.143,0,.423,.35,.377)
      pole(ink,0,.138,0,.442,.105,.39)
      pole(cap?0x289a77:rim,0,.175,0,.447,.041,.401)
      if(cap){
        bud(teal,0,.098,.304,.36,.061,.337)
        bud(jade,0,.126,.305,.361,.049,.331)
        pole(gold,0,.508,0,.053,.041,.053)
        for(const s of sides)rod(0x66d2ad,[s*.248,.193,.292],[s*.036,.481,.062],.015)
      }else{
        for(const s of sides){
          box(iron,.36*s,.066,.064,.109,.234,.31)
          box(gold,.36*s,-.013,.064,.12,.041,.32)
        }
        for(let j=-3;j<=3;j++)box(sky,0,.5-.023*j*j,.096*j,.083,.061,.115,-j*.31)
      }
      box(gold,0,.238,.377,.128,.129,.054,0,0,.785)
      box(white,0,.255,.409,.069,.068,.018,0,0,.785)
    }else if(key==='snow'||key==='boots'){
      const snow=key==='snow'
      for(const s of sides){
        const x=s*.199
        if(snow){
          for(const side of sides)box(gold,x+side*.155,.04,0,.046,.056,.73)
          for(let i=-3;i<=3;i++)box(white,x,.054,i*.103,.287,.038,.063)
        }
        bud(ink,x,.117,.056,.179,.086,.283)
        bud(snow?sky:oak,x,.187,.055,.172,.143,.275)
        pole(snow?teal:0x397952,x,.362,-.034,.16,.322,.16)
        pole(snow?white:0x74bc74,x,.529,-.034,.185,.092,.18)
        pole(ink,x,.581,-.034,.145,.016,.142)
        for(let j=0;j<3;j++)box(snow?gold:white,x,.29+j*.063,.128-j*.009,.187,.029,.035,0,0,j===1?.23:-.23)
        stud(x+.117,.433,.076)
      }
    }else if(['coat','hide','steel','gold'].includes(key)){
      const armored=key==='gold'||key==='steel'
      const c={gold:0xa0824f,steel:0x717b7f,hide:0x84502f,coat:0xa44432}[key]
      const light={gold:0xc2a66d,steel:0xb5bfc2,hide:0xc18b65,coat:0xcd805c}[key]
      box(ink,0,.366,0,.612,.588,.33)
      box(c,0,.391,.019,.586,.578,.356)
      for(const s of sides){
        box(c,s*.362,.49,0,.206,.388,.312,0,0,s*.276)
        box(light,s*.409,.363,0,.21,.066,.327,0,0,s*.276)
        if(armored){
          box(light,s*.339,.639,0,.289,.147,.372,0,0,-s*.191)
          stud(s*.364,.641,.201)
          for(let j=0;j<3;j++)box(j===0?light:rim,s*.142,.537-.107*j,.212,.27,.079,.038,0,0,s*.224)
        }else{
          box(light,s*.107,.577,.206,.071,.282,.061,0,0,-s*.59)
          for(let j=0;j<3;j++)stud(s*.102,.436-j*.074,.211)
        }
      }
      pole(ink,0,.705,0,.18,.093,.16)
      pole(light,0,.742,0,.195,.054,.173)
      pole(ink,0,.77,0,.138,.016,.123)
      box(ink,0,.222,.026,.621,.101,.391)
      buckle(0,.222,.228)
      box(key==='gold'?copper:ink,0,.077,.022,.658,.073,.359)
      if(key==='gold')box(red,0,.492,.264,.127,.127,.039,0,0,.785)
    }else throw new Error('Missing shop model '+key)
  }
  return {model}
})()
