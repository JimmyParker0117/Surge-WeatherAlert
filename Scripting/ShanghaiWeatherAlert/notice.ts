import {aqiCategory,compareDisplayWarnings,symbolFor} from "./core"
import {warningTint,aqiTint} from "./palette"
import type {Warning} from "./state"

const dots:Record<string,string>={"白色":"⚪","蓝色":"🔵","黄色":"🟡","橙色":"🟠","红色":"🔴"}
type Change={id:string,a:Warning,kind:"current"|"publish"|"change"|"exit",oldLevel?:string}
export type WeatherNotice={title:string,subtitle:string,body:string,iconImageData:{systemImage:string,color:string},ids:string[]}

// Keep the raw warning keys for independent delivery and deduplication.
export function weatherChanges(previous:Record<string,Warning>|undefined,current:Record<string,Warning>):WeatherNotice[]{
  const groups=new Map<string,Change[]>()
  function add(change:Change){
    const {a,kind,oldLevel}=change
    const key=JSON.stringify([kind,a.type,a.level,oldLevel||""])
    const g=groups.get(key)||[]
    g.push(change);groups.set(key,g)
  }
  for(const [id,a] of Object.entries(current)){
    const old=previous?.[id]
    if(!old)add({id,a,kind:previous===undefined?"current":"publish"})
    else if(old.level!==a.level)add({id,a,kind:"change",oldLevel:old.level})
  }
  for(const [id,a] of Object.entries(previous||{})){
    if(!current[id])add({id,a,kind:"exit"})
  }
  const notices=Array.from(groups.values()).map(g=>{
    const {a,kind,oldLevel}=g[0]
    const district=g.some(x=>x.a.area==="宝山区"),city=g.some(x=>x.a.area!=="宝山区")
    const displayArea=district&&city?"上海、宝山":district?"宝山":"上海"
    const subtitle=district&&city?"上海、宝山":district?"宝山区":"上海全市"
    const base=a.type+a.level+"预警"
    const title=kind==="exit"?"🟢 "+base+" 已退出有效列表":
      (dots[a.level]||"⚪")+" "+base+(kind==="change"?"（等级变更）":"")
    const original=[...new Set(g.slice().sort((x,y)=>Number(y.a.area==="宝山区")-Number(x.a.area==="宝山区")).map(x=>x.a.content.trim()).filter(Boolean))]
    const body=kind==="exit"?"本次有效预警列表未发现该预警，可能已解除或到期；以官方发布为准。":
      (kind==="change"?"预警等级由"+oldLevel+"调整为"+a.level+"。\n":"")+(original.join("\n\n")||"请以气象台官方发布为准。")
    const spec=symbolFor(a.type)
    const iconImageData={systemImage:Array.isArray(spec)?spec[0]:spec,color:warningTint(a.level,true) as string}
    return {title,subtitle,body,iconImageData,ids:g.map(x=>x.id),displayArea,level:a.level,time:g.map(x=>x.a.time).sort().slice(-1)[0]}
  })
  return notices.sort(compareDisplayWarnings)
}
export function airChange(previous:number|undefined,current:number){
  const cat=aqiCategory(current)
  if(!cat)return ""
  const old=previous===undefined?null:aqiCategory(previous)
  if(current>100){
    if(!old||old.rank<2)return (old?"空气质量下降":"当前空气质量异常")+"：AQI "+current+" · "+cat.label
    if(old.rank!==cat.rank)return "空气质量"+(cat.rank>old.rank?"下降":"改善")+"："+old.label+" → "+cat.label+"（AQI "+current+"）"
  }else if(old&&old.rank>=2)return "空气质量改善：AQI "+current+" · "+cat.label
  return ""
}

export function airNotice(previous:number|undefined,current:number){
  const body=airChange(previous,current),cat=aqiCategory(current)
  if(!body||!cat)return null
  const dot=["🟢","🟡","🟠","🔴","🟣","🟤"][cat.rank]
  return {title:dot+" AQI "+current+" · "+cat.label,subtitle:"上海 · IQAir",body,
    iconImageData:{systemImage:"aqi.high",color:aqiTint(cat.color) as string}}
}
