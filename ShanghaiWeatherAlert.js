// Shanghai Weather Alert v3.4
const URL='https://d1.weather.com.cn/shweather/alarm.json';
const PAGE='https://sh.weather.com.cn/zhyj/';
const KEY='ShanghaiWeatherAlert.v3';
const AQI_KEY = 'ShanghaiWeatherAlert.usAqi';
// Shanghai city-center estimate from Open-Meteo and CAMS Global.
const AQI_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality?latitude=31.2304&longitude=121.4737&current=us_aqi&domains=cams_global&timeformat=unixtime';
const AQI_THRESHOLD = 100;
const areas=['宝山区','全市','上海市','上海全市','上海市全市'];

// Twemoji graphics by Twitter, Inc. and other contributors (CC BY 4.0).
// https://github.com/twitter/twemoji/tree/v14.0.2#license
const iconBase = 'https://raw.githubusercontent.com/twitter/twemoji/v14.0.2/assets/72x72/';
const warningIcons = new Map([
 ['低温', '❄'], ['寒潮', '❄'], ['霜冻', '❄'], ['暴雪', '🌨'],
 ['高温', '🌡'], ['暴雨', '🌧'], ['短时强降水', '🌧'],
 ['雷电', '⚡'], ['雷暴大风', '⛈'], ['大风', '💨'], ['台风', '🌀'],
 ['大雾', '🌫'], ['霾', '🌫'], ['沙尘暴', '🌫'], ['空气质量', '🌫'],
 ['道路结冰', '🧊'], ['冰雹', '🧊'], ['干旱', '☀'],
]);

function notify(title, subtitle, body, type, url = PAGE) {
 const icon = warningIcons.get(type) || '⚠';
 const filename = icon.codePointAt(0).toString(16) + '.png';
 $notification.post(title, subtitle, body, {url, 'media-url': iconBase + filename});
}

function parse(body){
 let s=String(body).trim().replace(/^\uFEFF/,'');const m=s.match(/^alarm_callback\s*\(([\s\S]*)\)\s*;?$/);if(m)s=m[1];
 const data=JSON.parse(s);if(!data||typeof data!=='object'||Array.isArray(data))throw Error('接口格式异常');
 const active={};
 for(const [key,v] of Object.entries(data)){
  if(!v||typeof v.town!=='string'||typeof v.status!=='string'||typeof v.type!=='string'||typeof v.level!=='string'||!/^\d{14}$/.test(v.time)||typeof v.content!=='string'||v.province!=='上海市'||v.city!=='上海市')throw Error('预警字段异常: '+key);
  const town=v.town.trim();if(!town)throw Error('无法确认预警范围: '+key);if(!areas.includes(town))continue;
  if(v.status!=='0')throw Error('目标地区出现未验证状态: '+v.status);
  const area=town==='宝山区'?'宝山区':'上海全市';const k=JSON.stringify([area,v.type]);
  if(active[k])throw Error('同类预警重复: '+k);
  active[k]={area,type:v.type,level:v.level,time:v.time,content:v.content,legacy:JSON.stringify([town,v.type,v.level,v.time])};
 }
 return {total:Object.keys(data).length,active};
}
function transition(state,current,now){
 const events=[];const old=state.active||{};const next={};const missing=state.missing||{};const seen=state.seen||{};
 for(const [k,a] of Object.entries(current)){
  const b=old[k];delete missing[k];next[k]=a;
  if(!b){if(state.initialized||!seen[a.legacy])events.push({kind:'new',a});}
  else if(b.level!==a.level)events.push({kind:'change',a,b});
 }
 for(const [k,b] of Object.entries(old))if(!current[k]){
  if(missing[k]&&now-missing[k]>=9*60000){events.push({kind:'end',a:b});delete missing[k];}
  else {if(!missing[k])missing[k]=now;next[k]=b;}
 }
 state.active=next;state.missing=missing;state.initialized=true;return events;
}
function checkWeather(done){
 let state={};try{state=JSON.parse($persistentStore.read(KEY)||'{}');if(!state||typeof state!=='object')throw Error('存储异常');}catch(e){console.log('读取状态失败: '+e);return done();}
 $httpClient.get({url:URL+'?callback=alarm_callback&_='+Date.now(),headers:{Referer:'https://sh.weather.com.cn/','Accept':'*/*','Cache-Control':'no-cache'},timeout:20},(err,res,body)=>{try{
  if(err||!res||Number(res.status)!==200||!body)throw Error('请求失败 '+(err||(res&&res.status)||''));
  const d=parse(body);const events=transition(state,d.active,Date.now());
  if(!$persistentStore.write(JSON.stringify(state),KEY))throw Error('状态保存失败');
  console.log('接口原始 '+d.total+' 条；目标地区 '+Object.keys(d.active).length+' 条；状态变化 '+events.length+' 条');
  const emoji={'蓝色':'🔵','黄色':'🟡','橙色':'🟠','红色':'🔴'};
  for(const e of events){const a=e.a;const title=a.type+a.level+'预警';
   if(e.kind==='end')notify('🟢 '+title+' 已退出有效列表',a.area,'连续两次查询未发现该预警，可能已解除或到期；以官方发布为准。',a.type);
   else if(e.kind==='change')notify((emoji[a.level]||'')+' '+title,a.area+' · '+e.b.level+' → '+a.level,a.content,a.type);
   else notify((emoji[a.level]||'')+' '+title,a.area,a.content,a.type);
  }
 }catch(e){console.log('检测异常（不判断解除）: '+e);if(state.missing&&Object.keys(state.missing).length){state.missing={};$persistentStore.write(JSON.stringify(state),KEY);}}finally{done();}});
}

function checkAqi(done) {
 $httpClient.get({url: AQI_URL, timeout: 20}, (error, response, body) => {
  try {
   if (error || !response || Number(response.status) !== 200 || !body) {
    throw Error('空气质量接口请求失败');
   }
   const {current} = JSON.parse(body);
   const {us_aqi: aqi, time} = current || {};
   const age = Date.now() / 1000 - time;
   if (!Number.isInteger(aqi) || aqi < 0 || !Number.isInteger(time) || age < -900 || age > 7200) {
    throw Error('AQI 数值无效或数据时间超出范围');
   }
   console.log(`上海市中心美国 AQI：${aqi}（Open-Meteo / CAMS Global）`);
   const previous = $persistentStore.read(AQI_KEY);
   const above = aqi > AQI_THRESHOLD;
   const next = above ? 'above' : 'below';
   if (previous === next) return;
   if (!$persistentStore.write(next, AQI_KEY)) throw Error('AQI 状态保存失败');
   if (above) {
    let category = '🟠 对敏感人群不健康';
    if (aqi > 300) category = '🟤 危险';
    else if (aqi > 200) category = '🟣 非常不健康';
    else if (aqi > 150) category = '🔴 不健康';
    notify(`上海美国 AQI ${aqi}`, category, '上海市中心估算 · Open-Meteo / CAMS Global', '空气质量', AQI_URL);
   }
  } catch (e) {
   console.log('AQI 检测异常：' + e);
  } finally {
   done();
  }
 });
}

function run(){
 const argument = typeof $argument === 'string' ? $argument : '';
 if(argument==='test'){notify('🔵 低温蓝色预警 · 测试','上海气象预警','图标预览，非真实预警','低温');return $done();}
 const options = new Map(argument.split('&').map(part => part.split('=', 2)));
 const enabled = name => !/^(?:0|false)$/i.test((options.get(name) || '').trim());
 const checks = [];
 if (enabled('weather')) checks.push(checkWeather);
 if (enabled('aqi')) checks.push(checkAqi);
 let pending = checks.length;
 if (pending === 0) return $done();
 const done = () => { if (--pending === 0) $done(); };
 for (const check of checks) check(done);
}
if(typeof module!=='undefined'&&typeof $httpClient==='undefined')module.exports={parse,transition};else run();
