// @ts-nocheck
// Shanghai weather and IQAir parsers, migrated from Rootless 1.6.9.
var AREAS = ['宝山区','全市','上海市','上海全市','上海市全市'];
// GB/T 37230-2018 warning palette (RGB); white is kept legible on light backgrounds.
var COLORS = {'白色':'#FFFFFF','蓝色':'#3764FF','黄色':'#FAE600','橙色':'#F09614','红色':'#DC2828'};
var ICONS = {'白色':'⚪','蓝色':'🔵','黄色':'🟡','橙色':'🟠','红色':'🔴'};
var RANK = {'白色':0,'蓝色':1,'黄色':2,'橙色':3,'红色':4};
var WEATHER_SYMBOLS = {
  "台风": "hurricane",
  "暴雨": "cloud.heavyrain",
  "暴雪": "cloud.snow",
  "寒潮": "wind.snow",
  "大风": "wind",
  "低温": "thermometer.snowflake",
  "霜冻": "snowflake",
  "高温": "thermometer.sun",
  "雷电": "cloud.bolt",
  "冰雹": "cloud.hail",
  "大雾": "cloud.fog",
  "霾": "sun.haze",
  "道路结冰": [
    "car.side",
    "snowflake"
  ],
  "严寒": "thermometer.low",
  "低温冰冻": "thermometer.snowflake",
  "低温凝冻": "thermometer.snowflake",
  "低温雨雪冰冻": "cloud.sleet",
  "冰冻": "snowflake",
  "大雪": "cloud.snow",
  "寒冷": "thermometer.low",
  "干旱": "sun.max",
  "强季风": "wind",
  "强对流": "cloud.bolt.rain",
  "强降温": "thermometer.low",
  "强降雨": "cloud.heavyrain",
  "持续低温": "thermometer.snowflake",
  "沙尘暴": "sun.dust",
  "沙尘": "sun.dust",
  "海上大雾": "cloud.fog",
  "海上大风": "wind",
  "海上雷电": "cloud.bolt",
  "海上雷雨大风": "cloud.bolt.rain",
  "海区大雾": "cloud.fog",
  "海区大风": "wind",
  "灰霾": "sun.haze",
  "电线积冰": [
    "bolt",
    "snowflake"
  ],
  "道路冰雪": [
    "car.side",
    "snowflake"
  ],
  "降温": "thermometer.low",
  "雨雪": "cloud.sleet",
  "雪灾": "cloud.snow",
  "雷暴大风": "cloud.bolt.rain",
  "雷暴": "cloud.bolt.rain",
  "雷雨大风": "cloud.bolt.rain",
  "雷雨强风": "cloud.bolt.rain",
  "空气质量": "aqi.high",
  "龙卷风": "tornado",
  "森林火险": "flame",
  "森林火灾": "flame",
  "洪水": "water.waves",
  "山洪": "water.waves"
};
// SF Symbols are rendered at the requested point size in one severity tint.
function symbolFor(type) {
  var kind=String(type||'').trim().replace(/预警(?:信号)?$/, '');
  return Object.prototype.hasOwnProperty.call(WEATHER_SYMBOLS,kind)?WEATHER_SYMBOLS[kind]:'exclamationmark.triangle';
}
function parse(body) {
  var s = String(body).trim().replace(/^\uFEFF/, '');
  var m = s.match(/^alarm_callback\s*\(([\s\S]*)\)\s*;?$/);
  var d;
  function describe(value) {
    var shape = value === null ? 'null' : Array.isArray(value) ? '数组('+value.length+'项)' : typeof value;
    var excerpt = s.replace(/\s+/g,' ').slice(0,100);
    return '接口格式异常：'+shape+'；响应 '+s.length+' 字符；开头 '+excerpt;
  }
  try { d=JSON.parse(m ? m[1] : s); }
  catch(e) { throw Error('接口 JSON 解析失败；响应 '+s.length+' 字符；开头 '+s.replace(/\s+/g,' ').slice(0,100)); }
  // A valid, explicitly empty JSON list may represent the no-warning snapshot.
  // Never interpret null, strings, malformed JSON or nonempty unknown arrays as all-clear.
  if (Array.isArray(d) && d.length===0) return {total:0,active:{}};
  if (!d || typeof d !== 'object' || Array.isArray(d)) throw Error(describe(d));
  var active = {};
  Object.keys(d).forEach(function(k) {
    var v = d[k];
    // Shanghai's official feed distinguishes city-center alerts from citywide ones.
    // This known record is not a target; do not let it invalidate the whole snapshot.
    if (v && v.province === '上海市中心城区' && v.city === '上海市' && v.town === '上海市') return;
    if (!v || typeof v.town !== 'string' || v.province !== '上海市' || v.city !== '上海市') throw Error('地区字段异常: '+k+' (province='+String(v&&v.province)+', city='+String(v&&v.city)+', town='+String(v&&v.town)+')');
    var town = v.town.trim();
    if (!town) throw Error('地区字段为空');
    if (AREAS.indexOf(town) < 0) return;
    if (v.status !== '0' || !v.type || !v.level || !/^\d{14}$/.test(v.time) || typeof v.content !== 'string') throw Error('目标预警状态或字段未确认');
    var area = town === '宝山区' ? town : '上海全市';
    var id = JSON.stringify([area, v.type]);
    if (active[id]) throw Error('同类预警重复');
    active[id] = {area:area,type:v.type,level:v.level,time:v.time,content:v.content};
  });
  return {total:Object.keys(d).length,active:active};
}
function alerts(state) {
  return Object.values(state.active || {}).sort(function(a,b) {
    return (RANK[b.level] || 0) - (RANK[a.level] || 0) || b.time.localeCompare(a.time);
  });
}
// Prioritize district-only warnings, then merged region warnings, then citywide.
// Within each region group retain severity and newest-first ordering.
function warningAreaPriority(area) {
  return area==="宝山"?0:area==="上海、宝山"?1:2;
}
function compareDisplayWarnings(a,b) {
  return warningAreaPriority(a.displayArea)-warningAreaPriority(b.displayArea)
    || (RANK[b.level]||0)-(RANK[a.level]||0)
    || String(b.time||"").localeCompare(String(a.time||""));
}
// Display grouping only: retain separate city/district records for lifecycle and notification logic.
function displayAlerts(state) {
  var groups=new Map();
  alerts(state).forEach(function(a){
    var key=JSON.stringify([a.type,a.level]);
    var g=groups.get(key);
    if(!g){g={...a,areas:new Set()};groups.set(key,g);}
    g.areas.add(a.area==="宝山区"?"宝山":"上海");
  });
  return Array.from(groups.values()).map(function(g){
    var {areas,...a}=g;
    return {...a,displayArea:["上海","宝山"].filter(function(x){return areas.has(x);}).join("、")};
  }).sort(compareDisplayWarnings);
}
function title(a) { return a.type + a.level + '预警'; }
function timeLabel(t) {
  var d = new Date(t + 8*3600000);
  return String(d.getUTCHours()).padStart(2,'0') + ':' + String(d.getUTCMinutes()).padStart(2,'0');
}
function parseForecast(hourly,now) {
  var start=Math.floor(now/3600000)*3600+3600, values={};
  if(!hourly||!Array.isArray(hourly.time)||!Array.isArray(hourly.us_aqi))return [];
  hourly.time.forEach(function(t,i){
    var v=hourly.us_aqi[i];
    if(Number.isInteger(t)&&t>=start&&t<start+48*3600&&t%3600===0&&Number.isFinite(v)&&v>=0)values[t]=Math.round(v);
  });
  return Array.from({length:48},function(_,i){var t=start+i*3600;return {time:t,value:Object.prototype.hasOwnProperty.call(values,t)?values[t]:null};});
}
function forecastPoints(state,now) {
  if(!SHOW_AQI||state.forecastError||!Array.isArray(state.forecast)||!Number.isFinite(state.forecastFetched)||now-state.forecastFetched<0||now-state.forecastFetched>7200000)return [];
  return state.forecast.filter(function(p){return p&&Number.isInteger(p.time)&&p.time>now/1000;});
}
// IQAir public Shanghai page: read only the visible US AQI and hourly table.
// No undocumented endpoint, API key, browser session or external service needed.
function htmlText(s) {
  return String(s||'').replace(/<!--[\s\S]*?-->/g,'').replace(/<[^>]*>/g,'').replace(/&nbsp;|&#160;/gi,' ').replace(/&amp;/g,'&').trim();
}
function parseIQAir(html,now) {
  var headings=String(html).match(/<h2\b[^>]*>[\s\S]*?<\/h2>/gi)||[];
  var stamp=null;
  headings.some(function(h){
    var t=htmlText(h);
    if(!/上海市.*空气质量.*当地时间/.test(t))return false;
    var m=t.match(/(\d{1,2}):(\d{2})\s*[,，]?\s*(\d{1,2})月\s*(\d{1,2})日/);
    if(m){stamp=m;return true;}return false;
  });
  if(!stamp)throw Error('IQAir 上海数据时间无法识别');
  var hh=+stamp[1],mm=+stamp[2],mon=+stamp[3],day=+stamp[4];
  if(hh>23||mm!==0||mon<1||mon>12||day<1||day>31)throw Error('IQAir 数据时间无效');
  var year=new Date(now+8*3600000).getUTCFullYear();
  var candidates=[year-1,year,year+1].map(function(y){
    var local=Date.UTC(y,mon-1,day,hh,mm);
    return new Date(local).getUTCDate()===day?local-8*3600000:NaN;
  }).filter(Number.isFinite).sort(function(a,b){return Math.abs(a-now)-Math.abs(b-now);});
  var observed=candidates[0]/1000,age=now/1000-observed;
  if(!Number.isInteger(observed)||age< -900||age>7200)throw Error('IQAir 数据过期');
  var section=String(html).match(/<h2\b[^>]*>(?:(?!<\/h2>)[\s\S])*?每小时预报(?:(?!<\/h2>)[\s\S])*?<\/h2>[\s\S]*?<table\b[^>]*>([\s\S]*?)<\/table>/i);
  if(!section||!/美国\s*AQI/i.test(html.slice(0,section.index)))throw Error('IQAir 美国 AQI 小时表未找到');
  var cells=section[1].match(/<td\b[^>]*>[\s\S]*?<\/td>/gi)||[];
  var ticks=[],values=[],current=null,last=observed;
  cells.forEach(function(cell,i){
    var label=cell.match(/<p\b[^>]*class=["'][^"']*\bmax-w-12\b[^"']*["'][^>]*>([\s\S]*?)<\/p>/i);
    var q=cell.match(/<div\b[^>]*class=["'][^"']*\baqi-bg-[a-z-]+\b[^"']*["'][^>]*>\s*<p\b[^>]*>([\s\S]*?)<\/p>/i);
    var text=htmlText(label&&label[1]), val=htmlText(q&&q[1]);
    var v=/^\d{1,4}$/.test(val)?Number(val):null;
    if(i===0&&text==='现在'){current=v;return;}
    // IQAir's observation can lag behind its forecast clock. Resolve each
    // published local hour in chronological order, rather than using cell index.
    // Preserve omitted hours as null, including around midnight/year rollover.
    if(i===0)return;
    var clock=text.match(/^(\d{1,2}):00$/);
    if(!clock||+clock[1]>23)return;
    var previousHour=new Date((last+8*3600)*1000).getUTCHours();
    var step=(+clock[1]-previousHour+24)%24;
    // A duplicate, reversal or large unexplained jump is not a safe timestamp.
    if(step<1||step>(ticks.length?6:4))return;
    var t=last+step*3600;
    last=t;ticks.push(t);values.push(v);
  });
  if(!cells.length||!cells[0].includes('现在'))throw Error('IQAir 当前小时缺失');
  return {value:current,time:observed,forecast:parseForecast({time:ticks,us_aqi:values},now)};
}

var SHOW_AQI=true;
var IQAIR_COLORS=['#A8E05F','#FDD64B','#FF9B57','#FE6A69','#A97ABC','#A87383'];
function aqiCategory(q) {
  if(!Number.isInteger(q)||q<0)return null;
  var rank=q<=50?0:q<=100?1:q<=150?2:q<=200?3:q<=300?4:5;
  return {label:['良好','中等','敏感人群不健康','不健康','非常不健康','危险'][rank],color:IQAIR_COLORS[rank],rank:rank};
}
function validAqi(state,now) {
  return SHOW_AQI&&Number.isInteger(state.aqi)&&state.aqi>=0&&!state.aqiError&&
    Number.isInteger(state.aqiTime)&&now/1000-state.aqiTime>=-900&&now/1000-state.aqiTime<=7200;
}
function viewModel(state,err,preview,now) {
  var list=displayAlerts(state), a=list[0]||null;
  var q=validAqi(state,now)?state.aqi:null;
  var cat=aqiCategory(q);
  var abnormal=!!cat&&q>100;
  var weatherOK=!err&&Number.isFinite(state.lastOK)&&now-state.lastOK<=30*60000;
  var pending=Object.keys(state.missing||{}).length>0;
  return {list:list,a:a,q:q,cat:cat,abnormal:abnormal,weatherOK:weatherOK,pending:pending,preview:preview,forecast:forecastPoints(state,now),
    // Weather warning first; abnormal AQI first if no weather warning. If both normal, feature AQI.
    primary:a?'weather':abnormal?'aqi':!weatherOK?'weather':'aqi',
    status:preview?'模拟 · 非真实':!weatherOK?'预警获取异常':pending?'结束待确认':'天气 '+timeLabel(state.lastOK),
    aqTime:cat?'AQI '+timeLabel(state.aqiTime*1000):'AQI 暂无有效数据'};
}
function chartTimeLabel(t,dayOffset,compact) {
  var d=new Date((t+8*3600)*1000), h=d.getUTCHours();
  return (!compact&&dayOffset>0?'+'+dayOffset+'日 ':'')+(h%12||12)+(h<12?' am':' pm');
}

export {parse, alerts, displayAlerts, compareDisplayWarnings, symbolFor, parseIQAir, forecastPoints, aqiCategory, validAqi, viewModel, chartTimeLabel, timeLabel, COLORS, IQAIR_COLORS};
