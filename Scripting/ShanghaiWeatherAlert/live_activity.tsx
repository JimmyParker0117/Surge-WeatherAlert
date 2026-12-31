import {LiveActivity,LiveActivityUI,LiveActivityUIExpandedBottom,HStack,VStack,Text,Image,EmptyView,Rectangle} from "scripting"
import {symbolFor,COLORS,aqiCategory,chartTimeLabel} from "./core"
import {labelTint} from "./palette"
export const ACTIVITY_NAME="ShanghaiWeatherAlertScripting"
export type ActivityState={w:{a:string,t:string,l:string}[],n:number,q:number|null,stale:boolean,f?:{time:number,value:number|null}[]}
function tint(l:string,lock=false){return labelTint(COLORS[l]||"#FFFFFF",!lock)}
function SymbolIcon({type,color,size}:{type:string,color:any,size:number}){
  const spec=symbolFor(type)
  return Array.isArray(spec)?<HStack spacing={0} frame={{width:size,height:size}}>{spec.map((name,i)=><Image key={i} systemName={name} foregroundStyle={color} resizable scaleToFit symbolRenderingMode="monochrome" frame={{width:size/2,height:size}}/>)}</HStack>:<Image systemName={spec} foregroundStyle={color} resizable scaleToFit symbolRenderingMode="monochrome" frame={{width:size,height:size}}/>
}
// Compact island: equal visual emphasis, not the expanded hero typography.
const COMPACT_FONT=16
const COMPACT_ICON=15
function CompactText({value,color,label}:{value:string,color:any,label?:string}){
  // Equal default font; shorten/scale only when native constrained slots need it.
  const size=/^\d{4,}$/.test(value)?13:/[\u3400-\u9fff]/.test(value)?14:COMPACT_FONT
  return <Text font={size} fontWeight="regular" foregroundStyle={color} accessibilityLabel={label||value} lineLimit={1}>{value}</Text>
}
function Warnings({s,large=false,dense=false}:{s:ActivityState,large?:boolean,dense?:boolean}){
  const size=dense?13:large?16:15
  return <VStack alignment="center" spacing={dense?2:4}>
    {s.w.map((w,i)=>{
      const label=w.a+" "+w.t+w.l.replace("色",""),merged=w.a.includes("、")
      const font=merged?Math.min(size,Math.max(9,Math.floor(((large?130:126)-size-5)/(label.replace(/\s/g,"").length+.5)))):size
      return <HStack key={i} spacing={dense?3:4}><SymbolIcon type={w.t} color={tint(w.l,large)} size={size}/><Text foregroundStyle={tint(w.l,large)} font={font} fontWeight="semibold" lineLimit={merged?1:dense?2:1}>{label}</Text></HStack>
    })}
    {s.n>s.w.length?<Text font={11} foregroundStyle="secondary">另 {s.n-s.w.length} 条</Text>:null}
    {s.stale?<Text font={11} foregroundStyle="secondary">预警待核实</Text>:null}
  </VStack>
}
function Air({q,large=false}:{q:number|null,large?:boolean}){
  const color=labelTint(q===null?undefined:aqiCategory(q)?.color,!large)
  return <VStack alignment="center" spacing={0}><Text font={large?14:13} fontWeight="regular" foregroundStyle="secondary">AQI</Text><Text font={large?36:32} fontWeight="semibold" accessibilityLabel={q===null?"AQI 暂无数据":"AQI "+q+"，"+(aqiCategory(q)?.label||"")} foregroundStyle={color}>{q===null?"—":String(q)}</Text></VStack>
}
function Content({s,large=false}:{s:ActivityState,large?:boolean}) {
  const showW=s.n>0,showQ=s.q!==null
  // Expanded island is in the native bottom safe region; do not add a second top inset.
  return <HStack alignment="center" spacing={12} frame={{maxWidth:"infinity",alignment:large?"center":"top"}} padding={large?{horizontal:8,vertical:10}:{horizontal:4,top:0,bottom:0}}>
    {showW?<VStack frame={{maxWidth:"infinity",alignment:"center"}}><Warnings s={s} large={large}/></VStack>:null}
    {showQ?<VStack frame={{maxWidth:"infinity",alignment:"center"}}><Air q={s.q} large={large}/></VStack>:null}
  </HStack>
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
  const horizon="未来 "+points.length+"h"
  return <VStack spacing={3} alignment="center" frame={{maxWidth:"infinity",alignment:"center"}}>
    {!compact?<HStack spacing={4} frame={{maxWidth:"infinity",alignment:"center"}}>
      <Text font={11} foregroundStyle="secondary" frame={{maxWidth:"infinity",alignment:"leading"}}>{side?horizon:horizon+" · IQAir"}</Text>
      <Text font={11} foregroundStyle={labelTint(aqiCategory(peak)?.color,!lock)} fontWeight="medium">峰值 {peak}</Text>
    </HStack>:null}
    <HStack spacing={gap} alignment="bottom" frame={{maxWidth:"infinity",minHeight:height,maxHeight:height,alignment:"bottom"}}>
      {points.map((p,i)=><Rectangle key={i} foregroundStyle={p.value===null?"#666666":aqiCategory(p.value)?.color||"secondary"} frame={{maxWidth:"infinity",minHeight:p.value===null?2:Math.max(3,Math.round(height*p.value/max)),maxHeight:p.value===null?2:Math.max(3,Math.round(height*p.value/max))}} accessibilityLabel={chartTimeLabel(p.time,0,true)+" AQI "+(p.value===null?"暂无数据":p.value)} clipShape={{type:"rect",cornerRadius:dense?1.5:3}}/>)}
    </HStack>
    <HStack spacing={0} frame={{maxWidth:"infinity",alignment:"center"}}>
      {tickIndexes.map((i,j)=><Text key={i} font={11} lineLimit={1} foregroundStyle="secondary" frame={{maxWidth:"infinity",alignment:j===0?"leading":j===tickIndexes.length-1?"trailing":"center"}}>{chartTimeLabel(points[i].time,0,true)}</Text>)}
    </HStack>
  </VStack>
}
function Detail({s,lock=false}:{s:ActivityState,lock?:boolean}){
  if(s.q===null)return <Content s={s} large={lock}/>
  if(!s.n){
    const q=s.q,cat=aqiCategory(q),color=labelTint(cat?.color,!lock)
    const status=cat?.rank===2?"敏感人群":cat?.rank===4?"很不健康":cat?.label||""
    return <HStack alignment={lock?"center":"top"} spacing={12} frame={{maxWidth:"infinity",alignment:lock?"center":"top"}} padding={lock?{horizontal:8,vertical:10}:{horizontal:4,top:0,bottom:4}}>
      <VStack alignment="center" spacing={1} frame={{width:72,alignment:"center"}}>
        <Text font={13} foregroundStyle="secondary" fontWeight="regular">AQI</Text>
        <Text font={String(q).length>=4?27:36} fontWeight="semibold" foregroundStyle={color} lineLimit={1} accessibilityLabel={"AQI "+q+"，"+(cat?.label||"")}>{String(q)}</Text>
        <Text font={11} foregroundStyle={color} lineLimit={1}>{status}</Text>
      </VStack>
      <Trend s={s} side lock={lock}/>
    </HStack>
  }
  // Three or more displayed warning rows: warnings on the left, all AQI information on the right.
  if(s.n>=3){
    const q=s.q,cat=aqiCategory(q),color=labelTint(cat?.color,!lock)
    return <HStack alignment={lock?"center":"top"} spacing={10} frame={{maxWidth:"infinity",alignment:lock?"center":"top"}} padding={lock?{horizontal:8,vertical:10}:{horizontal:4,top:0,bottom:4}}>
      <VStack alignment="center" spacing={3} frame={{width:lock?130:126,alignment:"center"}}>
        <Warnings s={s} large={lock} dense/>
      </VStack>
      <VStack alignment="center" spacing={3} frame={{maxWidth:"infinity",alignment:lock?"center":"top"}}>
        <HStack alignment="center" spacing={4}>
          <Text font={11} foregroundStyle="secondary">AQI</Text>
          <Text font={String(q).length>=4?20:24} fontWeight="semibold" foregroundStyle={color} lineLimit={1} accessibilityLabel={"AQI "+q+"，"+(cat?.label||"")}>{String(q)}</Text>
          <Text font={11} foregroundStyle="secondary" lineLimit={1}>{(s.f||[]).length?((s.f||[]).slice(0,24).length+"h"):""}</Text>
        </HStack>
        <Trend s={s} side tall compact lock={lock}/>
      </VStack>
    </HStack>
  }
  return <VStack alignment="center" spacing={2} frame={{maxWidth:"infinity",alignment:lock?"center":"top"}} padding={lock?{horizontal:8,bottom:10}:{horizontal:4,top:0,bottom:2}}>
    <Content s={s} large={lock}/>
    <Trend s={s} compact={s.n>=2} lock={lock}/>
  </VStack>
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
