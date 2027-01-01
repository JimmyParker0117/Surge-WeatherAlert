import {LiveActivity,LiveActivityUI,LiveActivityUIExpandedBottom,HStack,VStack,Text,Image,EmptyView,Rectangle} from "scripting"
import {symbolFor,aqiCategory,chartTimeLabel} from "./core"
import {labelTint,warningTint} from "./palette"
import {activityWarningPlan,warningFontFor} from "./layout"
export const ACTIVITY_NAME="ShanghaiWeatherAlertScripting"
export type ActivityState={w:{a:string,t:string,l:string}[],n:number,q:number|null,stale:boolean,f?:{time:number,value:number|null}[]}
function tint(l:string,lock=false){return warningTint(l,!lock)}
function SymbolIcon({type,color,size}:{type:string,color:any,size:number}){
  const spec=symbolFor(type)
  return Array.isArray(spec)?<HStack spacing={0} frame={{width:size,height:size}}>{spec.map((name,i)=><Image key={i} systemName={name} foregroundStyle={color} resizable scaleToFit symbolRenderingMode="monochrome" frame={{width:size/2,height:size}}/>)}</HStack>:<Image systemName={spec} foregroundStyle={color} resizable scaleToFit symbolRenderingMode="monochrome" frame={{width:size,height:size}}/>
}
// Compact island: equal visual emphasis, not the expanded hero typography.
const COMPACT_FONT=16
const COMPACT_ICON=16
function CompactText({value,color,label}:{value:string,color:any,label?:string}){
  // Equal default font; shorten/scale only when native constrained slots need it.
  const size=/^\d{4,}$/.test(value)?13:/[\u3400-\u9fff]/.test(value)?15:COMPACT_FONT
  return <Text font={size} fontWeight="regular" foregroundStyle={color} accessibilityLabel={label||value} lineLimit={1}>{value}</Text>
}
function Warnings({s,lock=false}:{s:ActivityState,lock?:boolean}){
  const p=activityWarningPlan(s.n,lock)
  return <VStack alignment="center" spacing={p.spacing} frame={{maxWidth:"infinity",alignment:"center"}}>
    {s.w.map((w,i)=>{
      const label=w.a+" "+w.t+w.l.replace("色","")
      const font=warningFontFor(label,p.size,p.width)
      return <HStack key={i} alignment="center" spacing={4} frame={{maxWidth:"infinity",alignment:"center"}}><SymbolIcon type={w.t} color={tint(w.l,lock)} size={font+1}/><Text foregroundStyle={tint(w.l,lock)} font={font} fontWeight="semibold" lineLimit={1}>{label}</Text></HStack>
    })}
    {s.n>s.w.length?<Text font={12} foregroundStyle="secondary">另 {s.n-s.w.length} 条</Text>:null}
    {s.stale?<Text font={11} foregroundStyle="secondary">预警待核实</Text>:null}
  </VStack>
}
// Shared detail layout: expanded island and Lock Screen Live Activity.
function Trend({s,compact=false,side=false,lock=false,tall=false}:{s:ActivityState,compact?:boolean,side?:boolean,lock?:boolean,tall?:boolean}){
  const points=(s.f||[]).slice(0,24),valid=points.filter(p=>p.value!==null)
  if(!valid.length)return <Text font={11} foregroundStyle="secondary" frame={{maxWidth:"infinity",alignment:"center"}}>AQI 预报暂无数据</Text>
  // 24 hourly bars use narrow gutters, native equal-width columns and fewer labels on the side chart.
  const dense=points.length>12, gap=dense?1:(side?2:3)
  const peak=Math.max(...valid.map(p=>p.value as number)),max=Math.max(50,peak),height=tall?(lock?38:34):compact?16:lock?30:27
  const last=points.length-1
  const tickIndexes=[...new Set(side?[0,Math.round(last/2),last]:[0,Math.round(last/3),Math.round(last*2/3),last])]
  return <VStack spacing={3} alignment="center" frame={{maxWidth:"infinity",alignment:"center"}}>
    {!compact?<HStack spacing={4} frame={{maxWidth:"infinity",alignment:"center"}}>
      {!side?<Text font={11} foregroundStyle="secondary" frame={{maxWidth:"infinity",alignment:"leading"}}>IQAir</Text>:null}
      <Text font={11} foregroundStyle={labelTint(aqiCategory(peak)?.color,!lock)} fontWeight="medium" frame={{maxWidth:"infinity",alignment:"trailing"}}>峰值 {peak}</Text>
    </HStack>:null}
    <HStack spacing={gap} alignment="bottom" frame={{maxWidth:"infinity",minHeight:height,maxHeight:height,alignment:"bottom"}}>
      {points.map((p,i)=><Rectangle key={i} foregroundStyle={p.value===null?"#666666":aqiCategory(p.value)?.color||"secondary"} frame={{maxWidth:"infinity",minHeight:p.value===null?2:Math.max(3,Math.round(height*p.value/max)),maxHeight:p.value===null?2:Math.max(3,Math.round(height*p.value/max))}} accessibilityLabel={chartTimeLabel(p.time,0,true)+" AQI "+(p.value===null?"暂无数据":p.value)} clipShape={{type:"rect",cornerRadius:dense?1.5:3}}/>)}
    </HStack>
    <HStack spacing={0} frame={{maxWidth:"infinity",alignment:"center"}}>
      {tickIndexes.map((i,j)=><Text key={i} font={11} lineLimit={1} foregroundStyle="secondary" frame={{maxWidth:"infinity",alignment:j===0?"leading":j===tickIndexes.length-1?"trailing":"center"}}>{chartTimeLabel(points[i].time,0,true)}</Text>)}
    </HStack>
  </VStack>
}
// Same short Chinese AQI category labels as the home-screen widgets.
function rating(q:number|null){
  if(q===null)return "暂无数据"
  const cat=aqiCategory(q)
  return cat?.rank===2?"敏感人群":cat?.rank===4?"很不健康":cat?.label||"暂无数据"
}
function Detail({s,lock=false}:{s:ActivityState,lock?:boolean}){
  if(!s.n&&s.q===null)return <EmptyView/>
  if(!s.n){
    const q=s.q as number,cat=aqiCategory(q),color=labelTint(cat?.color,!lock)
    const status=rating(q)
    return <HStack alignment={lock?"center":"top"} spacing={12} frame={{maxWidth:"infinity",alignment:lock?"center":"top"}} padding={lock?{horizontal:8,vertical:10}:{horizontal:4,top:0,bottom:4}}>
      <VStack alignment="center" spacing={1} frame={{width:72,alignment:"center"}}>
        <Text font={13} foregroundStyle="secondary" fontWeight="regular">AQI</Text>
        <Text font={String(q).length>=4?27:36} fontWeight="semibold" foregroundStyle={color} lineLimit={1} accessibilityLabel={"AQI "+q+"，"+(cat?.label||"")}>{String(q)}</Text>
        <Text font={11} foregroundStyle={color} lineLimit={1}>{status}</Text>
      </VStack>
      <Trend s={s} side lock={lock}/>
    </HStack>
  }
  // One or more warnings: fixed left warning column and flexible AQI + 24-hour
  // chart column. The outer row sits at the expanded safe-area top, while both
  // columns align vertically to the same center (including single-row alerts).
  const p=activityWarningPlan(s.n,lock)
  const q=s.q,cat=q===null?null:aqiCategory(q),color=labelTint(cat?.color,!lock)
  return <HStack alignment="center" spacing={10} frame={{maxWidth:"infinity",alignment:lock?"center":"top"}} padding={lock?{horizontal:10,vertical:10}:{horizontal:4,top:0,bottom:4}}>
    <VStack alignment="center" spacing={0} frame={{width:p.width,alignment:"center"}}>
      <Warnings s={s} lock={lock}/>
    </VStack>
    <VStack alignment="center" spacing={4} frame={{maxWidth:"infinity",alignment:"center"}}>
      <HStack alignment="center" spacing={5}>
        <Text font={q!==null&&String(q).length>=4?23:s.n===1?30:28} fontWeight="semibold" foregroundStyle={color} lineLimit={1} accessibilityLabel={q===null?"AQI 暂无数据":"AQI "+q+"，"+(cat?.label||"")}>{q===null?"—":String(q)}</Text>
        <VStack alignment="leading" spacing={1}>
          <Text font={11} foregroundStyle="secondary">AQI</Text>
          <Text font={11} fontWeight="medium" foregroundStyle={color} lineLimit={1}>{rating(q)}</Text>
        </VStack>
      </HStack>
      <Trend s={s} side tall compact lock={lock}/>
    </VStack>
  </HStack>
}
export const WeatherActivity=LiveActivity.register<ActivityState>(ACTIVITY_NAME,s=>{
  const w=s.w[0],q=s.q,abnormal=q!==null&&q>100,ac=abnormal?labelTint(aqiCategory(q)?.color,true):"secondary"
  const icon=w?<SymbolIcon type={w.t} color={tint(w.l)} size={COMPACT_ICON}/>:<CompactText value="AQI" color={ac}/>
  // One short label only; longer warning types are represented by their symbol plus count.
  const warningLabel=w?(s.n>1?String(s.n)+"条":w.t.length<=2?w.t:"1条"):""
  return <LiveActivityUI content={<Detail s={s} lock/>}
    compactLeading={icon}
    compactTrailing={abnormal?<CompactText value={String(q)} color={ac} label={"AQI "+q+"，"+(aqiCategory(q)?.label||"")}/>:w?<CompactText value={warningLabel} color={tint(w.l)}/>:<EmptyView/>}
    minimal={w?<SymbolIcon type={w.t} color={tint(w.l)} size={COMPACT_ICON}/>:abnormal?<CompactText value={String(q)} color={ac}/>:<EmptyView/>}>
    <LiveActivityUIExpandedBottom><Detail s={s}/></LiveActivityUIExpandedBottom>
  </LiveActivityUI>
})
