// Load the browser scripts together in a fresh realm for each CPU scene.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
module.exports=function capeScene(){
  const context=vm.createContext({});
  for(const file of ['cape-wilds','cape-west','cape-east','cape-explore']){
    const filename=path.join(__dirname,'..',file+'.js');
    vm.runInContext(fs.readFileSync(filename,'utf8'),context,{filename});
  }
  // The CPU mesh collector has no GPU textures or Three.js raycaster.
  context.CapeWilds.weather=()=>{};
  context.CapeWilds.cameraRock=()=>{};
  return vm.runInContext('({CapeWest,CapeEast})',context);
};
