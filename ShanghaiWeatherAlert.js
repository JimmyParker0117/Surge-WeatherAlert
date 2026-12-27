// Shanghai Weather Alert v3.8
const URL='https://d1.weather.com.cn/shweather/alarm.json';
const PAGE='https://sh.weather.com.cn/zhyj/';
const KEY='ShanghaiWeatherAlert.v3';
const AQI_KEY = 'ShanghaiWeatherAlert.usAqi';
// Shanghai city-center estimate from Open-Meteo and CAMS Global.
const AQI_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality?latitude=31.2304&longitude=121.4737&current=us_aqi&domains=cams_global&timeformat=unixtime';
const AQI_THRESHOLD = 100;
const WEATHER_SIGNS_URL = 'https://raw.githubusercontent.com/JimmyParker0117/Surge-WeatherAlert/main/weather-signs/';
// These matching type and level combinations are available as PNGs in the repository.
const signLevels = new Map([
 ['严寒', '蓝黄橙'], ['低温冰冻', '蓝黄'], ['低温凝冻', '蓝黄橙红'], ['低温', '蓝黄橙红'],
 ['低温雨雪冰冻', '黄橙'], ['冰冻', '蓝黄橙红'], ['冰雹', '蓝黄橙红'], ['台风', '白蓝黄橙红'],
 ['大雪', '黄'], ['大雾', '蓝黄橙红'], ['大风', '蓝黄橙红'], ['寒冷', '蓝黄橙红'],
 ['寒潮', '蓝黄橙红'], ['干旱', '蓝黄橙红'], ['强季风', '蓝黄橙红'], ['强对流', '蓝黄橙红'],
 ['强降温', '蓝黄橙红'], ['强降雨', '蓝黄橙'], ['持续低温', '蓝黄'], ['暴雨', '蓝黄橙红'],
 ['暴雪', '蓝黄橙红'], ['沙尘暴', '蓝黄橙红'], ['沙尘', '蓝黄橙红'], ['海上大雾', '黄橙红'],
 ['海上大风', '蓝黄橙红'], ['海上雷电', '黄橙红'], ['海上雷雨大风', '蓝黄橙红'], ['海区大雾', '黄橙红'],
 ['海区大风', '黄橙红'], ['灰霾', '黄'], ['电线积冰', '黄橙'], ['道路冰雪', '蓝黄橙红'],
 ['道路结冰', '蓝黄橙红'], ['降温', '蓝黄橙红'], ['雨雪', '蓝'], ['雪灾', '黄橙红'],
 ['雷暴大风', '蓝黄橙红'], ['雷暴', '黄橙'], ['雷电', '蓝黄橙红'], ['雷雨大风', '蓝黄橙红'],
 ['雷雨强风', '黄橙红'], ['霜冻', '蓝黄橙'], ['霾', '蓝黄橙红'], ['高温', '蓝黄橙红'],
]);
const areas=['宝山区','全市','上海市','上海全市','上海市全市'];

function notify(title, subtitle, body, type, url = PAGE, level = '') {
 const kind = type.trim().replace(/预警(?:信号)?$/, '');
 const color = level.trim().replace(/色$/, '');
 const hasSign = color.length === 1 && signLevels.get(kind)?.includes(color);
 const fallback = kind === '空气质量' ? '空气质量' : '通用预警';
 const name = hasSign ? kind + color : fallback;
 const media = WEATHER_SIGNS_URL + encodeURIComponent(name) + '.png?v=3.7';
 $notification.post(title, subtitle, body, {url, 'media-url': media});
}

function parse(body){
 let s=String(body).trim().replace(/^\uFEFF/,'');const m=s.match(/^alarm_callback\s*\(([\s\S]*)\)\s*;?$/);if(m)s=m[1];
 const data=JSON.parse(s);if(!data||typeof data!=='object'||Array.isArray(data))throw Error('接口格式异常');
 const active={};
 for(const [key,v] of Object.entries(data)){
  // Explicit central-city alerts are not citywide alerts; ignore this known non-target record.
  if(v&&v.province==='上海市中心城区'&&v.city==='上海市'&&v.town==='上海市')continue;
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
  const emoji = {'白色':'⚪','蓝色':'🔵','黄色':'🟡','橙色':'🟠','红色':'🔴'};
  for (const {kind, a, b} of events) {
   const title = a.type + a.level + '预警';
   if (kind === 'end') {
    notify('🟢 ' + title + ' 已退出有效列表', a.area, '连续两次查询未发现该预警，可能已解除或到期；以官方发布为准。', a.type, PAGE, a.level);
   } else {
    const subtitle = kind === 'change' ? a.area + ' · ' + b.level + ' → ' + a.level : a.area;
    notify(((emoji[a.level] || '') + ' ' + title).trim(), subtitle, a.content, a.type, PAGE, a.level);
   }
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
 if (argument === 'test') {
  notify('🔵 低温蓝色预警 · 测试', '上海气象预警', '图标预览，非真实预警', '低温', PAGE, '蓝色');
  return $done();
 }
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
