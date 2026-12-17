const {insertTopK,workBudget}=require(process.argv[2]+'/construction.js')
const rows=[]
for(const k of [16,20])for(const curve of [[1,2,3,4],[1,1,2,3]]) {
 const passes=curve.map(level=>{
  let a=Array(k).fill(0)
  for(let n=1;n<=k;n++){
   a=insertTopK(a,36,workBudget(k,level))
   if(a[0])return n
  }
 })
 rows.push({k,curve,passes})
}
console.log(JSON.stringify(rows))
