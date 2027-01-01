const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs')
const load=(file,name)=>vm.runInNewContext(fs.readFileSync(__dirname+'/../'+file+'.js','utf8')+';'+name)
const casino=load('cellar','RedAce')
test('the Black Tide is a separate house with a clear doorway on the east edge',()=>{
  const {homes,names}=load('bay','ShellBay'),[x,z,w,d]=homes[names.indexOf('Чёрный прилив')]
  assert(x>80&&x+w/2<94)
  for(const [u,v,a,b] of homes.slice(0,-1))assert(Math.abs(u-x)>(a+w)/2||Math.abs(v-z)>(b+d)/2)
})
test('exact pay tables including stake, for each possible player choice',()=>{
  for(const [id,n,count,choices,total] of [[0,4,3,1,56],[1,12,1,1,11],[2,6,2,2,30],[3,4,1,4,3]]){
    for(let choice=0;choice<choices;choice++){
      let sum=0
      for(let k=0;k<n**count;k++){
        let i=k
        const result=casino.roll(id,choice,()=>{const r=(i%n+.5)/n;i=Math.floor(i/n);return r})
        sum+=result.pay
      }
      assert.equal(sum,total)
      assert(sum<n**count)
    }
  }
})
test('settlement charges once and restores balance when persistence fails',()=>{
  let saves=0
  const wallet={Дублон:3},save=()=>saves++
  assert.equal(casino.settle(wallet,save,0,0,5),null)
  assert.equal(casino.settle(wallet,save,2,0,-1),null)
  assert.equal(saves,0)
  assert.throws(()=>casino.settle(wallet,()=>{throw Error('offline')},3,0,3,()=>0))
  assert.equal(wallet.Дублон,3)
  casino.settle(wallet,save,3,0,3,()=>0)
  assert.equal(wallet.Дублон,9)
  casino.settle(wallet,save,2,1,5,()=>0)
  assert.equal(wallet.Дублон,4);assert.equal(saves,2)
})
