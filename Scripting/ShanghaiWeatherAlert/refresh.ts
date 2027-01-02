import {LiveActivity,Widget,Notification} from "scripting"
import {parse,parseIQAir,validAqi,timeLabel} from "./core"
import {readRecord,writeRecord,activityDecision} from "./state"
import {ACTIVITY_NAME,WeatherActivity} from "./live_activity"
import {weatherChanges,airNotice} from "./notice"
import {notificationIcon} from "./notification_icon"
const WEATHER="https://d1.weather.com.cn/shweather/alarm.json"
const IQAIR="https://www.iqair.cn/cn/air-quality/china/shanghai/shanghai"
async function fetchText(url:string,headers:Record<string,string>){
  const c=new AbortController(),timer=setTimeout(()=>c.abort(),15000)
  try{const r=await fetch(url,{headers,signal:c.signal});if(!r.ok)throw Error("HTTP "+r.status);const b=await r.text();if(!b.trim())throw Error("空响应");return b}
  finally{clearTimeout(timer)}
}
export async function refresh(){
  const r=readRecord(),now=Date.now(),oldAbnormal=r.aqi!==null&&r.aqi>100
  r.at=now;r.count++
  const results=await Promise.allSettled([
    fetchText(WEATHER+"?callback=alarm_callback&_="+now,{"Referer":"https://sh.weather.com.cn/","Cache-Control":"no-cache"}).then(parse),
    fetchText(IQAIR,{"Accept":"text/html","Accept-Language":"zh-CN,zh;q=0.9"}).then(b=>parseIQAir(b,Date.now()))
  ])
  const [weather,air]=results
  if(weather.status==="fulfilled"){r.active=weather.value.active;r.lastOK=Date.now();r.weatherError=""}
  else{r.weatherError=String(weather.reason);console.error(r.weatherError)}
  if(air.status==="fulfilled"){
    const a=air.value;r.aqi=a.value;r.aqiTime=a.time;r.aqiError=Number.isInteger(a.value)?"":"当前 AQI 缺失";
    r.forecast=a.forecast;r.forecastFetched=Date.now();r.forecastError=a.forecast.some(p=>p.value!==null)?"":"预报缺失"
  }else{r.aqiError=String(air.reason);r.forecastError=r.aqiError;console.error(r.aqiError)}
  writeRecord(r)
  // Notify independently of Live Activity success. Advance each notification
  // snapshot only on a confirmed successful fetch and successful scheduling.
  let noticeStatus="无变化"
  const errors:string[]=[],sent:string[]=[]
  async function send(notice:{title:string,subtitle:string,body:string,iconImageData:{systemImage:string,color:string}},threadIdentifier:string){
    const {title,subtitle,body,iconImageData}=notice
    const image=await notificationIcon(iconImageData)
    const result:unknown=await Notification.schedule({title,subtitle,body,iconImageData:image,threadIdentifier,silent:false})
    if(result===false)throw Error("通知未获准或安排失败")
  }
  if(air.status==="fulfilled"&&validAqi(r,Date.now())&&r.aqi!==null){
    try{
      const notice=airNotice(r.noticeAQI,r.aqi)
      if(notice){await send(notice,"sh-air-quality");sent.push("AQI")}
      r.noticeAQI=r.aqi;writeRecord(r)
    }catch(e){errors.push("AQI通知："+String(e))}
  }
  if(weather.status==="fulfilled"){
    try{
      const changes=weatherChanges(r.noticeWeather,r.active)
      // iOS usually puts newer notifications first, so submit lower-priority
      // notices first and Baoshan-only notices last. OS controls final display.
      let count=0
      for(const notice of changes.slice().reverse()){
        try{
          await send(notice,"sh-weather-alert")
          const delivered={...(r.noticeWeather||{})}
          for(const id of notice.ids){
            if(r.active[id])delivered[id]=r.active[id]
            else delete delivered[id]
          }
          r.noticeWeather=delivered;writeRecord(r);count++
        }catch(e){errors.push("气象通知："+String(e))}
      }
      if(count)sent.push("气象 "+count+" 条")
      if(count===changes.length){r.noticeWeather={...r.active};writeRecord(r)}
    }catch(e){errors.push("气象通知："+String(e))}
  }
  if(sent.length)noticeStatus="已请求 "+sent.join("、")
  if(errors.length){noticeStatus+="；"+errors.join("；");console.error(errors.join("；"))}
  const d=activityDecision(r,Date.now())
  try{
    const all=await LiveActivity.getAllActivities()
    const ids=all.filter(x=>x.state==="active"||x.state==="stale")
    const own=r.id?ids.find(x=>x.id===r.id):undefined
    if(r.untracked&&ids.length===0)r.untracked=false
    const activity=own?await LiveActivity.from(own.id,ACTIVITY_NAME):null
    if(own&&!activity)throw Error("无法恢复实时活动")
    if(!own)r.id=null
    if(d.show){
      if(activity){await activity.update(d.state,{staleDate:Date.now()+20*60000});r.activity="已更新"}
      else{
        if(r.untracked)throw Error("上次活动 ID 未确认；请先移除旧活动")
        if(!await LiveActivity.areActivitiesEnabled())throw Error("实时活动未授权")
        const before=new Set(all.map(x=>x.id))
        const fresh=WeatherActivity()
        const ok=await fresh.start(d.state,{staleDate:Date.now()+20*60000})
        if(!ok)throw Error("启动受限")
        const added=(await LiveActivity.getAllActivities()).filter(x=>!before.has(x.id)&&(x.state==="active"||x.state==="stale"))
        if(added.length===1){r.id=added[0].id;r.activity="已启动"}else{r.untracked=true;r.activity="已启动，ID 待确认"}
      }
    }else if(r.weatherError||(r.aqiError&&oldAbnormal)){r.activity="数据异常，暂不判定解除"}
    else if(activity){await activity.end(d.state,{dismissTimeInterval:0});r.id=null;r.activity="已结束"}
    else{r.activity="无需显示"}
  }catch(e){r.activity="活动异常："+String(e);console.error(r.activity)}
  r.widget="已请求";writeRecord(r)
  try{Widget.reloadAll()}catch(e){r.widget="请求失败";writeRecord(r);console.error(String(e))}
  const q=validAqi(r,Date.now())?r.aqi:"未知"
  const result="#"+r.count+" "+timeLabel(r.at)+" | "+(r.weatherError?(r.lastOK?"缓存预警 "+Object.keys(r.active).length+" 条（待确认）":"预警状态未知"):"预警 "+Object.keys(r.active).length+" 条")+" | AQI "+q+" | 预报 "+r.forecast.filter(p=>p.value!==null&&p.time>Date.now()/1000).length+"小时"+(r.forecastError?"（异常）":"")+" | "+r.activity+" | 小组件"+r.widget+" | 通知 "+noticeStatus
  console.log(result)
  return result+(r.weatherError?"\n天气："+r.weatherError:"")+(r.aqiError?"\nIQAir："+r.aqiError:"")+(r.forecastError&&!r.aqiError?"\nIQAir 预报："+r.forecastError:"")
}
