import { LiveActivity, Widget, Script } from "scripting"
import { ACTIVITY_NAME, TestActivity, type ProbeState } from "./live_activity"
import { KEY, readRecord, type RecordState } from "./state"
async function check(url:string,label:string,headers:Record<string,string>={}) {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const controller = new AbortController()
    timer = setTimeout(()=>controller.abort(),15000)
    const r = await fetch(url,{headers,signal:controller.signal})
    const body = await r.text()
    return {label:label+" "+(r.ok&&body.length>0 ? "OK" : "HTTP "+r.status),detail:label+" HTTP "+r.status+" · "+body.length+" 字符"}
  } catch (e) { console.error(label,String(e)); return {label:label+"失败",detail:label+"错误："+String(e)} }
  finally { if(timer!==undefined)clearTimeout(timer) }
}
export async function runProbe(foreground:boolean):Promise<string> {
  const last=readRecord(), now=new Date()
  const time= [now.getHours(),now.getMinutes(),now.getSeconds()].map(n=>String(n).padStart(2,"0")).join(":")
  const rec:RecordState={...last,count:last.count+1,time,source:foreground?"前台":Script.env,shortcutRuns:foreground?0:last.shortcutRuns+1,at:now.getTime(),activity:"处理中",widget:"待请求"}
  Storage.set(KEY,rec)
  const [weatherResult,aqiResult]=await Promise.all([
    check("https://d1.weather.com.cn/shweather/alarm.json?callback=alarm_callback&_="+now.getTime(),"天气",{"Referer":"https://sh.weather.com.cn/","Cache-Control":"no-cache"}),
    check("https://www.iqair.cn/cn/air-quality/china/shanghai/shanghai","IQAir",{"Accept":"text/html","Accept-Language":"zh-CN,zh;q=0.9"})
  ])
  const weather=weatherResult.label,aqi=aqiResult.label
  rec.weather=weather;rec.aqi=aqi
  const state:ProbeState={count:rec.count,time:rec.time,source:rec.source,weather,aqi,activity:"测试"}
  let diagnostic=""
  try {
    const enabled=await LiveActivity.areActivitiesEnabled()
    diagnostic="实时活动权限："+String(enabled)
    if(!enabled)throw Error("系统未允许 Scripting 实时活动")
    const all=await LiveActivity.getAllActivities()
    diagnostic+="；现有活动："+all.length
    const own=rec.id?all.find(x=>x.id===rec.id&&(x.state==="active"||x.state==="stale")):undefined
    const activity=own?await LiveActivity.from(own.id,ACTIVITY_NAME):null
    if(own){
      diagnostic+="；恢复实例：update="+typeof activity?.update+", end="+typeof activity?.end
      if(!activity||typeof activity.update!=="function"||typeof activity.end!=="function")throw Error("无法恢复实时活动实例")
    }
    if(!foreground && (rec.shortcutRuns===2||rec.shortcutRuns>=4)){
      if(activity)await activity.end(state,{dismissTimeInterval:0})
      rec.id=null;rec.activity=activity?"已请求结束":"无测试活动"
    } else if(activity){
      await activity.update(state,{staleDate:Date.now()+20*60000})
      rec.activity="更新已请求"
    } else {
      rec.id=null
      const before=new Set(all.map(x=>x.id))
      const fresh=TestActivity()
      const ok=await fresh.start(state,{staleDate:Date.now()+20*60000})
      diagnostic+="；start 返回："+String(ok)
      if(ok){
        const ids=(await LiveActivity.getAllActivities()).filter(x=>!before.has(x.id)&&(x.state==="active"||x.state==="stale"))
        if(ids.length===1)rec.id=ids[0].id
        rec.activity=rec.id?"启动成功":"启动成功，ID 未确认"
      }else{rec.id=null;rec.activity="启动失败/受限"}
    }
  }catch(e){rec.activity="活动失败";diagnostic+="；错误："+String(e);console.error("LiveActivity",String(e))}
  rec.widget="已请求"
  Storage.set(KEY,rec)
  try{Widget.reloadAll()}catch(e){rec.widget="请求失败";Storage.set(KEY,rec);console.error("Widget",String(e))}
  const result="#"+rec.count+" "+rec.time+" "+rec.source+" | "+weather+" · "+aqi+" | "+rec.activity+" | 小组件"+rec.widget
  console.log(result,diagnostic)
  return result+"\n\n"+diagnostic+"\n"+weatherResult.detail+"\n"+aqiResult.detail
}
