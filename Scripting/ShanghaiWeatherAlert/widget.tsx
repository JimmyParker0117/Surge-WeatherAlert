import {Widget,Script,VStack,HStack,Text,Image,Spacer,Rectangle} from "scripting"
import {readRecord} from "./state"
import {viewModel,aqiCategory,chartTimeLabel,symbolFor,COLORS,timeLabel} from "./core"
import {plan} from "./layout"
import {labelTint} from "./palette"
const r=readRecord(), v=viewModel(r,r.weatherError,false,Date.now())
const family=Widget.family, n=v.list.length
const p=plan(family,Widget.displaySize.width,Widget.displaySize.height,n,v.weatherOK)
const numberColor=labelTint(v.cat?.color)
const smallStatus=v.cat?.rank===2?"敏感人群":v.cat?.rank===4?"很不健康":v.cat?.label||"暂无数据"
function Icon({spec,color,size}:{spec:any,color:any,size:number}){
  return Array.isArray(spec)?<HStack spacing={0} frame={{width:size,height:size}}>{spec.map((name,i)=><Image key={i} systemName={name} resizable scaleToFit symbolRenderingMode="monochrome" frame={{width:size/2,height:size}} foregroundStyle={color}/>)}</HStack>:<Image systemName={spec} resizable scaleToFit symbolRenderingMode="monochrome" frame={{width:size,height:size}} foregroundStyle={color}/>
}
function Warning({a,size=13,width}:{a:any,size?:number,width?:number}){
  const color=labelTint(COLORS[a.level])
  const spec=symbolFor(a.type),area=a.displayArea|| (a.area==="宝山区"?"宝山":"上海")
  // Keep the icon and severity visible; avoid scaling a long type beyond available width.
  const label=area+" "+a.type+a.level.replace("色","")
  const merged=area.includes("、")
  const font=merged?Math.min(size,Math.max(9,Math.floor(((width||p.innerW)-size-9)/(label.replace(/\s/g,"").length+.5)))):size
  return <HStack spacing={4} alignment="center" frame={width?{width,alignment:"leading"}:{maxWidth:"infinity",alignment:"leading"}}>
    <Icon spec={spec} color={color} size={size+1}/>
    <Text font={font} fontWeight="semibold" foregroundStyle={color} lineLimit={1}>{label}</Text>
  </HStack>
}
function Warnings({rows=p.rowN,size=p.warningFont,width,showUnknown=true}:{rows?:number,size?:number,width?:number,showUnknown?:boolean}){
  return <VStack alignment="leading" spacing={2}>
    {v.list.slice(0,rows).map((a,i)=><Warning key={i} a={a} size={size} width={width}/>)}
    {n>rows?<Text font={11} foregroundStyle="secondary">另 {n-rows} 条预警</Text>:null}
    {showUnknown&&!v.weatherOK?<Text font={11} foregroundStyle="secondary" lineLimit={1}>{n?"预警待核实":"预警状态未知"}</Text>:null}
  </VStack>
}
function Air({size,label=true,side=false,available=p.innerW}:{size:number,label?:boolean,side?:boolean,available?:number}){
  const q=v.q===null?"—":String(v.q)
  const fs=Math.min(size,Math.floor((available-(side?46:0))/Math.max(1,q.length*.64)))
  const canSide=side&&q.length*fs*.64+46<=available
  return <VStack alignment="leading" spacing={2}>
    {label?<Text font={11} fontWeight="medium" foregroundStyle="secondary" lineLimit={1}>上海 · AQI</Text>:null}
    <HStack alignment="center" spacing={5}>
      <Text font={fs} fontWeight="semibold" accessibilityLabel={v.q===null?"AQI 暂无数据":"上海 AQI "+q+"，"+(v.cat?.label||"")} foregroundStyle={numberColor} lineLimit={1} layoutPriority={1}>{q}</Text>
      {canSide?<VStack alignment="leading" spacing={1}>{!label?<Text font={11} foregroundStyle="secondary">AQI</Text>:null}<Text font={11} foregroundStyle={numberColor} lineLimit={1}>{smallStatus}</Text></VStack>:null}
      <Spacer minLength={0}/>
    </HStack>
    {!canSide?<Text font={11} fontWeight="medium" foregroundStyle={numberColor} lineLimit={1}>{label?"":"AQI · "}{p.small||p.medium?smallStatus:v.cat?.label||"暂无数据"}</Text>:null}
  </VStack>
}
function Chart({count,height,width,compact=false}:{count:number,height:number,width:number,compact?:boolean}){
  const pts=v.forecast.slice(0,count), vals=pts.map(x=>x.value).filter(x=>Number.isInteger(x))
  if(!vals.length)return <Text font={11} foregroundStyle="secondary" lineLimit={1}>IQAir 预报暂无数据</Text>
  const peak=Math.max(...vals),scale=Math.max(50,peak),g=p.small||count>=24?1:2
  const bw=Math.max(1,(width-(count-1)*g)/count)
  const ticks=[...new Set(count<=12?[0,Math.floor((pts.length-1)/2),pts.length-1]:[0,Math.floor((pts.length-1)/3),Math.floor((pts.length-1)*2/3),pts.length-1])]
  const labelSize=p.small&&width<145?10:11
  return <VStack alignment="leading" spacing={3} frame={{width,alignment:"leading"}}>
    {!compact?<HStack spacing={2}>
      <Text font={11} fontWeight="medium" foregroundStyle="secondary" lineLimit={1}>{width<155?"未来 "+count+"h":"未来 "+count+"h · IQAir"}</Text>
      <Spacer minLength={0}/>
      <Text font={11} fontWeight="semibold" foregroundStyle={labelTint(aqiCategory(peak)?.color)} lineLimit={1}>峰值 {peak}</Text>
    </HStack>:null}
    <HStack spacing={g} alignment="bottom" frame={{height,alignment:"bottom"}}>
      {pts.map((x,i)=><Rectangle key={i} foregroundStyle={x.value===null?"#8E8E9333":aqiCategory(x.value)?.color||"secondary"} frame={{width:bw,height:x.value===null?2:Math.max(3,Math.round(height*x.value/scale))}} accessibilityLabel={chartTimeLabel(x.time,0,true)+" AQI "+(x.value===null?"暂无数据":x.value)} clipShape={{type:"rect",cornerRadius:Math.min(3,bw/3)}}/>)}
    </HStack>
    <HStack spacing={0}>
      {ticks.map((i,j)=><Text key={i} font={labelSize} foregroundStyle="secondary" lineLimit={1} frame={{maxWidth:"infinity",alignment:j===0?"leading":j===ticks.length-1?"trailing":"center"}}>{chartTimeLabel(pts[i].time,0,true)}</Text>)}
    </HStack>
  </VStack>
}
function Footer(){return <Text font={11} foregroundStyle="secondary" lineLimit={1}>{r.at?"更新 "+chartTimeLabel(Math.floor(r.at/1000),0,true):"请先运行脚本"}</Text>}
function Small(){
  return <VStack alignment="leading" spacing={p.gap}>
    {n||!v.weatherOK?<Warnings/>:null}
    <Air size={p.airSize} label={n===0} side available={p.innerW}/>
    <Spacer minLength={0}/>
    {p.chart?<Chart count={p.count} height={p.forecastH} width={p.innerW} compact={p.compact}/>:null}
    {!r.at?<Footer/>:null}
  </VStack>
}
function Medium(){
  return <HStack alignment="center" spacing={p.gap}>
    <VStack alignment="leading" spacing={4} frame={{width:p.left,alignment:"leading"}}>
      {n||!v.weatherOK?<Warnings rows={p.rowN} width={p.left}/>:null}
      <Air size={p.airSize} label={n===0} side={n>0} available={p.left}/>
    </VStack>
    <VStack alignment="leading" spacing={5} frame={{width:p.right,alignment:"leading"}}>
      <Chart count={12} height={p.forecastH} width={p.right}/>
      <Footer/>
    </VStack>
  </HStack>
}
function Big(){
  const warningW=Math.floor((p.innerW-p.gap)*.56),airW=p.innerW-p.gap-warningW
  // The wide extra-large variant can comfortably fit a wider warning column.
  return <VStack alignment="leading" spacing={p.gap}>
    {n||!v.weatherOK?<HStack alignment="center" spacing={p.gap}>
      <VStack alignment="leading" frame={{width:warningW,alignment:"leading"}}><Warnings width={warningW}/></VStack>
      <VStack alignment="leading" frame={{width:airW,alignment:"leading"}}><Air size={p.airSize} available={airW}/></VStack>
    </HStack>:<Air size={p.airSize} available={p.innerW}/>}
    <Spacer minLength={0}/>
    <Chart count={p.count} height={p.forecastH} width={p.innerW}/>
    <Footer/>
  </VStack>
}
function Accessory(){
  const a=v.list[0]
  if(family==="accessoryInline")return <Text lineLimit={1}>{a?(a.displayArea||(a.area==="宝山区"?"宝山":"上海"))+a.type+a.level+"预警":v.q===null?"AQI 暂无数据":"上海 AQI "+v.q}{n>1?" +"+(n-1):""}</Text>
  if(family==="accessoryCircular")return <VStack alignment="center" spacing={1}>
    {a?<Icon spec={symbolFor(a.type)} color={labelTint(COLORS[a.level])} size={16}/>:null}
    <Text font={a?17:23} fontWeight="semibold" foregroundStyle={numberColor} lineLimit={1}>{v.q===null?"—":String(v.q)}</Text>
    {!a?<Text font={11}>AQI</Text>:n>1?<Text font={11}>+{n-1}</Text>:null}
  </VStack>
  return <VStack alignment="leading" spacing={2} padding={{horizontal:3,vertical:2}}>
    {a?<Warning a={a} size={11}/>:null}
    <HStack spacing={4}><Text font={20} fontWeight="semibold" foregroundStyle={numberColor} lineLimit={1}>{v.q===null?"—":String(v.q)}</Text><Text font={11} foregroundStyle="secondary">AQI</Text>{n>1?<Text font={11}>+{n-1}条</Text>:null}</HStack>
    {!v.weatherOK?<Text font={11} lineLimit={1}>预警待核实</Text>:null}
  </VStack>
}
const view=family.startsWith("accessory")?<Accessory/>:
  <VStack alignment="center" spacing={0} padding={p.pad}>
    <VStack alignment="leading" spacing={0} frame={{width:p.innerW,height:p.innerH,alignment:p.medium?"center":"topLeading"}}>
      {p.small?<Small/>:p.medium?<Medium/>:<Big/>}
    </VStack>
  </VStack>
Widget.present(view,{policy:"after",date:new Date(Date.now()+10*60000)})
Script.exit()
