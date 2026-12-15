import {useState} from 'react'
import {district} from './camera'
import {Game,type Building} from './core/game'
import {rules} from './core/config'
import type {Sound} from './audio'

const paths={
 power:'M5 26h22M7 21l18-4-18-4 18-4M16 8V2m-4 4 4-4 4 4',
 speed:'M2 10h7m-8 6h6m-4 6h6m3-16a11 11 0 1 1 0 20m4-10 6-6m-6 6h.1',
 work:'M2 26h28v-7H2zM5 19v-7h22v7M9 12V5h14v7M16 19v7M11 12v7m10-7v7',
 building:'M3 28h26M6 27V7h12v20m0-15h8v15M10 12h4m-4 5h4m-4 5h4M9 7V4h6v3',
 area:'M3 26h26M5 26V12h7v14m0 0V5h9v21m0-12h6v12M15 10h3m-3 5h3m-3 5h3',
 team:'M3 20h26M5 20v-2a11 11 0 0 1 22 0v2M13 14V5h6v9M6 24h20',
 arrow:'m10 13 6 6 6-6',
 volume:'M4 13h5l7-6v18l-7-6H4zM21 11a8 8 0 0 1 0 10m4-14a13 13 0 0 1 0 18',
 quiet:'M4 13h5l7-6v18l-7-6H4zM21 13l7 7m0-7-7 7'
}
export function Icon({name}:{name:keyof typeof paths}){
 return <svg aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>
}
function Coin(){
 return <svg className="coin" aria-hidden="true" viewBox="0 0 32 32">
 <circle cx="16" cy="17" r="14" fill="#bd741c" stroke="#3c3429" strokeWidth="2"/>
 <circle cx="16" cy="15" r="13.3" fill="#ffbb32" stroke="#3c3429" strokeWidth="1.7"/>
 <circle cx="16" cy="15" r="10" fill="#ffd865" stroke="#d38819" strokeWidth="1.4"/>
 <path d="M16 7 21 15 16 23 11 15Z" fill="#a96413"/>
 <path d="M6 10 Q8 5 14 4" fill="none" stroke="#fff8c0" strokeWidth="2.6" strokeLinecap="round"/>
 </svg>
}
function Mixer({sound}:{sound:Sound}){
 const [,rerender]=useState(0)
 function change(v:number,m=false){sound.set(v,m);rerender(n=>n+1)}
 return <div className="mixer">
 <button aria-label={sound.muted?'打开声音':'静音'} onClick={()=>change(sound.volume||.38,!sound.muted)}><Icon name={sound.muted||!sound.volume?'quiet':'volume'}/></button>
 <input aria-label="音量" type="range" min="0" max="1" step=".01" value={sound.muted?0:sound.volume} onChange={e=>change(Number(e.target.value))}/>
 </div>
}
function Skills({g}:{g:Game}){
 const [open,set]=useState(true)
 const tips=[`满蓄力高度 +${rules.powerPerLevel} 层`,`往返速度 +${Math.round(rules.speedPerLevel*100)}%`,`每趟高度成长 +${rules.growthPerLevel} 层`]
 return <aside className="global">
 <div className="balance" aria-label="金币"><Coin/><strong key={g.coins}>{g.coins.toLocaleString('en-US')}</strong></div>
 {g.view==='L1'&&<><button className="toggle" aria-expanded={open} onClick={()=>set(!open)}>全局技能<Icon name="arrow"/></button>
 <div className={'skills '+(open?'open':'')}><div>
 {(['power','speed','work'] as const).map((icon,i)=>{
 const name=['弹射力度','运行速度','施工效率'][i],cost=g.cost(i),capped=g.levels[i]>=g.cap(i)
 return <div key={i} className="skill" tabIndex={open?0:-1}>
 <Icon name={icon}/><span>{name}<small>Lv.{g.levels[i]}</small></span>
 <button data-testid={'upgrade-'+i} aria-label={'升级'+name} disabled={!open||capped||g.coins<cost} onClick={()=>g.buy(i)}>
 {capped?'已满':<><Coin/>{cost}</>}</button>
 <div className="detail">{capped?'已达当前等级上限':tips[i]}</div>
 </div>})}
 </div></div></>}
 </aside>
}
function status(b:Building){
 return b.delivered?'运营中':b.delivering?'交付通电中':b.auto?'自动施工':b.autoFlight?'本趟结束后交接':b.height?'手动施工':'待开工'
}
type Props={g:Game,sound:Sound,moving:boolean,navigate:(i:number|null)=>void}
export function Hud({g,sound,moving,navigate}:Props){
 const b=g.current
 const pct=b.progress*100
 return <>
 <Skills g={g}/>
 {g.view==='L1'?<aside className="local">
 <h1><Icon name="building"/>{b.spec.name}</h1>
 <div className="metrics"><span><b>{b.height}</b> / {b.spec.floors} 层</span><strong>{pct.toFixed(1)}%</strong></div>
 <div className="track" aria-label="施工进度"><i style={{width:pct+'%'}}/></div>
 <div className="status"><i/>{status(b)}</div>
 {b.delivered&&<div className="unlocked">已开放{b.spec.branches.map(i=>['弹射力度','运行速度','施工效率'][i]).join('、')}进阶</div>}
 {g.buildings.length>1&&<button data-testid="overview" className="overview" disabled={moving} onClick={()=>navigate(null)}><Icon name="area"/>查看建筑群</button>}
 </aside>:<nav aria-label="建筑群">
 {g.buildings.map((t,i)=><button key={i} data-testid={'site-'+i} disabled={moving||!t.unlocked}
 className="site" style={{left:district.centers[i]*100+'%'}} onClick={()=>navigate(i)}>
 <span><b>{t.spec.name}　›</b><small>{t.unlocked?status(t)+' · '+t.height+' / '+t.spec.floors+' 层 · '+(100*t.progress).toFixed(1)+'%':'未开放'}</small></span>
 </button>)}
 </nav>}
 <Mixer sound={sound}/>
 </>
}
