import {aqiCategory,compareDisplayWarnings} from "./core"
import type {Warning} from "./state"

// Compare only confirmed snapshots, not display grouping or request timestamps.
export function weatherChanges(previous:Record<string,Warning>|undefined,current:Record<string,Warning>){
  const groups=new Map<string,{text:string,areas:Set<string>,level:string,time:string}>()
  function add(a:Warning,text:string){
    let g=groups.get(text)
    if(!g){g={text,areas:new Set(),level:a.level,time:a.time};groups.set(text,g)}
    if(a.time>g.time)g.time=a.time
    g.areas.add(a.area==="宝山区"?"宝山":"上海")
  }
  for(const [id,a] of Object.entries(current)){
    const old=previous?.[id]
    if(!old)add(a,(previous===undefined?"当前：":"发布：")+a.type+a.level+"预警")
    else if(old.level!==a.level)add(a,"变更："+a.type+old.level+" → "+a.level+"预警")
  }
  for(const [id,a] of Object.entries(previous||{})){
    if(!current[id])add(a,"解除："+a.type+a.level+"预警")
  }
  return Array.from(groups.values()).map(g=>({...g,displayArea:["上海","宝山"].filter(x=>g.areas.has(x)).join("、")}))
    .sort(compareDisplayWarnings).map(g=>g.displayArea+" "+g.text)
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
