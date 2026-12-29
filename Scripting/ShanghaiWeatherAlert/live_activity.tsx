import {LiveActivity,LiveActivityUI,LiveActivityUIExpandedBottom,HStack,VStack,Text,Image,EmptyView} from "scripting"
import {symbolFor,COLORS,aqiCategory} from "./core"
export const ACTIVITY_NAME="ShanghaiWeatherAlertScripting"
export type ActivityState={w:{a:string,t:string,l:string}[],n:number,q:number|null,stale:boolean}
function tint(l:string){return COLORS[l]||"#FFFFFF"}
function SymbolIcon({type,color,size}:{type:string,color:string,size:number}){
  const spec=symbolFor(type)
  return Array.isArray(spec)?<HStack spacing={0} frame={{width:size,height:size}}>{spec.map((name,i)=><Image key={i} systemName={name} foregroundStyle={color} resizable scaleToFit frame={{width:size/2,height:size}}/>)}</HStack>:<Image systemName={spec} foregroundStyle={color} resizable scaleToFit frame={{width:size,height:size}}/>
}
// Compact island: equal visual emphasis, not the expanded hero typography.
const COMPACT_FONT=16
const COMPACT_ICON=15
function CompactText({value,color}:{value:string,color:any}){
  return <Text font={COMPACT_FONT} fontWeight="regular" foregroundStyle={color} lineLimit={1}>{value}</Text>
}
function Warnings({s,large=false}:{s:ActivityState,large?:boolean}){
  return <VStack alignment="center" spacing={4}>
    {s.w.map((w,i)=><HStack key={i} spacing={4}><SymbolIcon type={w.t} color={tint(w.l)} size={large?16:15}/><Text foregroundStyle={tint(w.l)} font={large?16:15} fontWeight="semibold" lineLimit={1}>{w.a} {w.t}{w.l.replace("色","")}</Text></HStack>)}
    {s.n>s.w.length?<Text font={11} foregroundStyle="secondary">另 {s.n-s.w.length} 条</Text>:null}
    {s.stale?<Text font={10} foregroundStyle="secondary">预警待核实</Text>:null}
  </VStack>
}
function Air({q,large=false}:{q:number|null,large?:boolean}){
  const color=q===null?"secondary":aqiCategory(q)?.color||"secondary"
  return <VStack alignment="center" spacing={0}><Text font={large?14:13} fontWeight="regular" foregroundStyle="secondary">AQI</Text><Text font={large?36:32} fontWeight="semibold" foregroundStyle={color}>{q===null?"—":String(q)}</Text></VStack>
}
function Content({s,large=false}:{s:ActivityState,large?:boolean}) {
  const showW=s.n>0,showQ=s.q!==null
  return <HStack alignment="center" spacing={12} frame={{maxWidth:"infinity",alignment:"center"}} padding={{horizontal:large?16:12,vertical:large?10:5}}>
    {showW?<VStack frame={{maxWidth:"infinity",alignment:"center"}}><Warnings s={s} large={large}/></VStack>:null}
    {showQ?<VStack frame={{maxWidth:"infinity",alignment:"center"}}><Air q={s.q} large={large}/></VStack>:null}
  </HStack>
}
export const WeatherActivity=LiveActivity.register<ActivityState>(ACTIVITY_NAME,s=>{
  const w=s.w[0],q=s.q,abnormal=q!==null&&q>100,ac=abnormal?aqiCategory(q)?.color:"secondary"
  const icon=w?<SymbolIcon type={w.t} color={tint(w.l)} size={COMPACT_ICON}/>:<CompactText value="AQI" color={ac}/>
  // One short label only; longer warning types are represented by their symbol plus count.
  const warningLabel=w?(s.n>1?String(s.n)+"条":w.t.length<=3?w.t:"1条"):""
  return <LiveActivityUI content={<Content s={s} large/>}
    compactLeading={icon}
    compactTrailing={abnormal?<CompactText value={String(q)} color={ac}/>:w?<CompactText value={warningLabel} color={tint(w.l)}/>:<EmptyView/>}
    minimal={w?<SymbolIcon type={w.t} color={tint(w.l)} size={COMPACT_ICON}/>:abnormal?<CompactText value={String(q)} color={ac}/>:<EmptyView/>}>
    <LiveActivityUIExpandedBottom><Content s={s}/></LiveActivityUIExpandedBottom>
  </LiveActivityUI>
})
