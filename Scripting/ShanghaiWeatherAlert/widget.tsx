import {Widget,VStack,HStack,Text,Image,Spacer,Rectangle} from "scripting"
import {readRecord} from "./state"
import {viewModel,aqiCategory,chartTimeLabel,symbolFor,COLORS} from "./core"
const r=readRecord(),v=viewModel(r,r.weatherError,false,Date.now())
const family=Widget.family
const small=family==="systemSmall",medium=family==="systemMedium",large=family==="systemLarge"
const width=Widget.displaySize.width
const numberColor=v.cat?.color||"secondary"
function Warning({a,size=13}:{a:any,size?:number}){
  const color=a.level==="白色"?{light:"#666666",dark:"#FFFFFF"}:COLORS[a.level]||"primary"
  const spec=symbolFor(a.type)
  return <HStack spacing={4} alignment="center">
    <Image systemName={Array.isArray(spec)?spec[0]:spec} resizable frame={{width:size+2,height:size+2}} foregroundStyle={color}/>
    <Text font={size} fontWeight="semibold" foregroundStyle={color} lineLimit={1}>{a.area==="宝山区"?"宝山":"上海"} {a.type}{a.level.replace("色","")}</Text>
  </HStack>
}
function Warnings({max,size}:{max:number,size:number}){
  return <VStack alignment="leading" spacing={3}>
    {v.list.slice(0,max).map((a,i)=><Warning key={i} a={a} size={size}/>)}
    {v.list.length>max?<Text font={10} foregroundStyle="secondary">另 {v.list.length-max} 条</Text>:null}
    {!v.weatherOK?<Text font={10} foregroundStyle="secondary">预警获取异常</Text>:null}
  </VStack>
}
function Air({size,label=true}:{size:number,label?:boolean}){
  return <VStack alignment="leading" spacing={1}>
    {label?<Text font={12} fontWeight="medium" foregroundStyle="secondary">上海 · AQI</Text>:null}
    <HStack alignment="center" spacing={6}>
      <Text font={size} fontWeight="bold" foregroundStyle={numberColor} lineLimit={1}>{v.q===null?"—":String(v.q)}</Text>
      <VStack alignment="leading" spacing={2}>
        {!label?<Text font={10} foregroundStyle="secondary">AQI</Text>:null}
        <Text font={11} fontWeight="medium" foregroundStyle={numberColor} lineLimit={2}>{v.cat?.label||"暂无数据"}</Text>
      </VStack>
    </HStack>
  </VStack>
}
function Chart({count,height,compact=false}:{count:number,height:number,compact?:boolean}){
  const pts=v.forecast.slice(0,count),vals=pts.map(p=>p.value).filter(n=>n!==null)
  if(!vals.length)return <Text font={10} foregroundStyle="secondary">IQAir 预报暂无数据</Text>
  const peak=Math.max(...vals),scale=Math.max(100,peak),barWidth=Math.max(2,Math.floor((width-34-(count-1)*2)/count))
  let tickIndexes=count<=6?[0,Math.floor((pts.length-1)/2),pts.length-1]:[0,Math.floor((pts.length-1)/3),Math.floor((pts.length-1)*2/3),pts.length-1]
  tickIndexes=[...new Set(tickIndexes)]
  return <VStack alignment="leading" spacing={3}>
    {!compact?<HStack><Text font={11} fontWeight="medium" foregroundStyle="secondary">未来 {count}h · IQAir</Text><Spacer/><Text font={11} fontWeight="semibold" foregroundStyle={aqiCategory(peak)?.color}>峰值 {peak}</Text></HStack>:null}
    <HStack spacing={2} alignment="bottom">
      {pts.map((p,i)=><Rectangle key={i} foregroundStyle={p.value===null?"#8E8E9333":aqiCategory(p.value)?.color||"secondary"} frame={{width:barWidth,height:p.value===null?2:Math.max(4,Math.round(height*p.value/scale))}}/>)}
    </HStack>
    <HStack spacing={0}>{tickIndexes.map((i,j)=><HStack key={i} spacing={0}>{j>0?<Spacer/>:null}<Text font={9} foregroundStyle="secondary">{chartTimeLabel(pts[i].time,0,true)}</Text></HStack>)}</HStack>
  </VStack>
}
function Footer(){return <Text font={10} foregroundStyle="secondary">{r.at?"查询 "+chartTimeLabel(Math.floor(r.at/1000),0,true):"请先运行脚本"}</Text>}
function Small(){
  const many=v.list.length>=2
  return <VStack alignment="leading" spacing={4} frame={{maxWidth:"infinity",maxHeight:"infinity",alignment:"topLeading"}}>
    {v.list.length||!v.weatherOK?<Warnings max={3} size={many?11:14}/>:null}
    <Air size={many?29:42} label={!many}/>
    <Spacer minLength={0}/>
    {v.list.length<3?<Chart count={6} height={many?15:26} compact={many}/>:null}
    {!r.at?<Footer/>:null}
  </VStack>
}
function Medium(){return <VStack alignment="leading" spacing={5}>
  <HStack alignment="center" spacing={12}>
    {v.list.length||!v.weatherOK?<VStack frame={{maxWidth:"infinity",alignment:"leading"}}><Warnings max={4} size={13}/></VStack>:null}
    <VStack frame={{maxWidth:"infinity",alignment:"leading"}}><Air size={40} label={v.list.length<3}/></VStack>
  </HStack>
  <Spacer minLength={0}/>
  <Chart count={12} height={25} compact={v.list.length>2}/>
</VStack>}
function Large(){return <VStack alignment="leading" spacing={10} frame={{maxWidth:"infinity",maxHeight:"infinity",alignment:"topLeading"}}>
  {v.list.length||!v.weatherOK?<Warnings max={large?5:8} size={16}/>:null}
  <Air size={large?60:68} label={v.list.length<4}/>
  <Spacer minLength={0}/>
  <Chart count={large?24:48} height={large?65:100}/>
  <Footer/>
</VStack>}
function Accessory(){return <VStack spacing={2}>
  {v.list.length?<Warning a={v.list[0]} size={11}/>:null}
  <Text font={19} fontWeight="semibold" foregroundStyle={numberColor}>{v.q===null?"AQI —":"AQI "+v.q}</Text>
  {!v.weatherOK?<Text font={9}>预警待核实</Text>:null}
</VStack>}
Widget.present(family.startsWith("accessory")?<Accessory/>:small?<Small/>:medium?<Medium/>:<Large/>)
