import {displayAlerts,validAqi,forecastPoints} from "./core"
export const KEY="sh-weather-scripting-v1"
export type Warning={area:string,type:string,level:string,time:string,content:string}
export type RecordState={active:Record<string,Warning>,lastOK:number,weatherError:string,aqi:number|null,aqiTime:number,aqiError:string,forecast:{time:number,value:number|null}[],forecastFetched:number,forecastError:string,at:number,count:number,id:string|null,untracked?:boolean,activity:string,widget:string,noticeWeather?:Record<string,Warning>,noticeAQI?:number}
export function readRecord():RecordState {
  return Storage.get<RecordState>(KEY) || {active:{},lastOK:0,weatherError:"尚未查询",aqi:null,aqiTime:0,aqiError:"尚未查询",forecast:[],forecastFetched:0,forecastError:"尚未查询",at:0,count:0,id:null,activity:"未运行",widget:"未运行"}
}
export function writeRecord(r:RecordState){Storage.set(KEY,r)}
export function activityDecision(r:RecordState,now:number){
  const list=displayAlerts(r),q=validAqi(r,now)?r.aqi:null
  const future=q===null?[]:forecastPoints(r,now).slice(0,24).map(p=>({time:p.time,value:Number.isInteger(p.value)&&p.value>=0?p.value:null}))
  // A failed network request is not an all-clear.
  const uncertain=!!r.weatherError || !!r.aqiError
  return {show:list.length>0||(q!==null&&q>100),uncertain,
    state:{w:list.slice(0,3).map(a=>({a:a.displayArea,t:a.type,l:a.level})),n:list.length,q,stale:!!r.weatherError,f:future}}
}
