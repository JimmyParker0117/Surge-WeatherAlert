import {LiveActivity,LiveActivityUI,LiveActivityUIExpandedBottom,HStack,VStack,Text,Image,EmptyView} from "scripting"
import {symbolFor,COLORS,aqiCategory} from "./core"
export const ACTIVITY_NAME="ShanghaiWeatherAlertScripting"
export type ActivityState={w:{a:string,t:string,l:string}[],n:number,q:number|null,stale:boolean}
function tint(l:string){return COLORS[l]||"#FFFFFF"}
function SymbolIcon({type,color,size}:{type:string,color:string,size:number}){
  const spec=symbolFor(type)
  return Array.isArray(spec)?<HStack spacing={0} frame={{width:size,height:size}}>{spec.map((name,i)=><Image key={i} systemName={name} foregroundStyle={color} resizable scaleToFit frame={{width:size/2,height:size}}/>)}</HStack>:<Image systemName={spec} foregroundStyle={color} resizable scaleToFit frame={{width:size,height:size}}/>
}
function Warnings({s,large=false}:{s:ActivityState,large?:boolean}){
  return <VStack alignment="center" spacing={4}>
    {s.w.map((w,i)=><HStack key={i} spacing={4}><SymbolIcon type={w.t} color={tint(w.l)} size={large?18:16}/><Text foregroundStyle={tint(w.l)} font={large?15:13} fontWeight="semibold" lineLimit={1}>{w.a} {w.t}{w.l.replace("色","")}</Text></HStack>)}
    {s.n>s.w.length?<Text font={11} foregroundStyle="secondary">另 {s.n-s.w.length} 条</Text>:null}
    {s.stale?<Text font={10} foregroundStyle="secondary">预警待核实</Text>:null}
  </VStack>
}
function Air({q,large=false}:{q:number|null,large?:boolean}){
  const color=q===null?"secondary":aqiCategory(q)?.color||"secondary"
  return <VStack alignment="center" spacing={0}><Text font={11} foregroundStyle="secondary">AQI</Text><Text font={large?38:33} fontWeight="semibold" foregroundStyle={color}>{q===null?"—":String(q)}</Text></VStack>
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
  const icon=w?<SymbolIcon type={w.t} color={tint(w.l)} size={20}/>:<Text font={12} foregroundStyle={ac}>AQI</Text>
  return <LiveActivityUI content={<Content s={s} large/>}
    compactLeading={icon}
    compactTrailing={abnormal?<Text font={20} fontWeight="regular" foregroundStyle={ac}>{String(q)}</Text>:w?<Text font={13} fontWeight="regular" foregroundStyle={tint(w.l)}>{s.n>1?String(s.n)+"条":w.t}</Text>:<EmptyView/>}
    minimal={w?<SymbolIcon type={w.t} color={tint(w.l)} size={17}/>:<Text font={15} foregroundStyle={ac}>{String(q??"")}</Text>}>
    <LiveActivityUIExpandedBottom><Content s={s}/></LiveActivityUIExpandedBottom>
  </LiveActivityUI>
})
