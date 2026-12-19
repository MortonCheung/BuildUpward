// Aggregate locally. Never persist raw heap snapshots or string contents.
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { writeFileSync } from 'node:fs'
const server = await createServer({server:{host:'127.0.0.1',port:5647,strictPort:true}})
await server.listen()
try {
  const b = await chromium.launch({channel:'chromium'})
  try {
    const p = await b.newPage({viewport:{width:1440,height:900}})
    await p.goto(server.resolvedUrls.local[0] + '?seed=41&lab=1&stage=5')
    await p.waitForSelector('main[data-phase=idle]')
    const c = await p.context().newCDPSession(p)
    const series = []
    for (const switches of [100,500,1000,1500]) {
      await p.evaluate(async n => {
        const frame = () => new Promise(r => requestAnimationFrame(r))
        for(let i=0;i<n;i++) {
          document.querySelector('[data-testid="focus-'+[0,2,4,5,6][i%5]+'"]').click()
          await frame()
          await frame()
        }
      }, switches - (series.at(-1)?.switches ?? 0))
      await p.waitForTimeout(1200)
      await c.send('HeapProfiler.collectGarbage')
      const heap = (await c.send('Runtime.getHeapUsage')).usedSize
      let chunks = []
      const receive = e => chunks.push(e.chunk)
      c.on('HeapProfiler.addHeapSnapshotChunk',receive)
      await c.send('HeapProfiler.takeHeapSnapshot')
      c.off('HeapProfiler.addHeapSnapshotChunk',receive)
      const {snapshot:{meta},nodes,strings}=JSON.parse(chunks.join(''))
      const groups = new Map()
      const fields=meta.node_fields
      for(let i=0;i<nodes.length;i+=fields.length) {
        const type=meta.node_types[0][nodes[i]]
        const name=type==='object'? strings[nodes[i+fields.indexOf('name')]] : type
        const row=groups.get(name)??{count:0,bytes:0}
        row.count++
        row.bytes+=nodes[i+fields.indexOf('self_size')]
        groups.set(name,row)
      }
      const stats=await p.evaluate(()=>window.__bu.stats())
      series.push({switches,heap,builds:stats.staticBuilds,objects:stats.objects,
        classes:Object.fromEntries([...groups].filter(([,r])=>r.count>=50||r.bytes>=10000))})
      writeFileSync('reports/revision/R08/perf/heap.json',JSON.stringify(series,null,2))
      console.log(switches,heap,stats.staticBuilds)
    }
  } finally {await b.close()}
} finally {await server.close()}
