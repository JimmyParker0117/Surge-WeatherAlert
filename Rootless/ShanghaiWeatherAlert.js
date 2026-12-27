// Shanghai Weather Alert — Rootless v1.6.6 (based on Surge v3.8)
// Rootless 1.2.1+; see https://rootless.info/docs/liveactivity/
// Keep Surge notifications running by default to avoid duplicate notifications.
var PREVIEW = false;              // true = simulated warning, no real notification or state change
var PREVIEW_TYPE = '低温';        // any supported warning type
var PREVIEW_LEVEL = '蓝色';       // 白色 / 蓝色 / 黄色 / 橙色 / 红色
var PREVIEW_AQI = 168;           // preview AQI value; null to hide
var PREVIEW_WEATHER = true;      // false tests AQI-only and no-warning layouts
var LOCAL_NOTIFICATIONS = false;  // true only if you want Rootless to send notifications itself
var SHOW_AQI = true;
var URL = 'https://d1.weather.com.cn/shweather/alarm.json';
var AQI_URL = 'https://www.iqair.cn/cn/air-quality/china/shanghai/shanghai';
var KEY = 'sh-weather-rootless-v1';
var TITLE = '上海气象预警';
var TEST_TITLE = '上海气象预警 · 测试';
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
function weatherIcon(type, color, size, island) {
  var spec=symbolFor(type);
  function image(name, n) { return Image.symbol(name,{font:Font.system(n),color:uiColor(color,island),renderingMode:'monochrome'}); }
  if(Array.isArray(spec)) return Row({children:[image(spec[0],size*0.64),image(spec[1],size*0.57)]});
  try {return image(spec,size);}catch(e){return image('exclamationmark.triangle',size);}
}
function parse(body) {
  var s = String(body).trim().replace(/^\uFEFF/, '');
  var m = s.match(/^alarm_callback\s*\(([\s\S]*)\)\s*;?$/);
  var d = JSON.parse(m ? m[1] : s);
  if (!d || typeof d !== 'object' || Array.isArray(d)) throw Error('接口格式异常');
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
function advance(state, current, now) {
  var previous = state.active || {}, missing = state.missing || {}, next = {}, events = [];
  Object.keys(current).forEach(function(k) {
    var a = current[k], b = previous[k]; delete missing[k]; next[k] = a;
    if (!b) events.push({kind:'new',a:a});
    else if (a.level !== b.level) events.push({kind:'change',a:a,b:b});
  });
  Object.keys(previous).forEach(function(k) {
    if (current[k]) return;
    if (missing[k] && now - missing[k] >= 9*60000) {
      events.push({kind:'end',a:previous[k]}); delete missing[k];
    } else {
      if (!missing[k]) missing[k] = now;
      next[k] = previous[k];
    }
  });
  state.active = next; state.missing = missing; state.lastOK = now;
  return events;
}
function alerts(state) {
  return Object.values(state.active || {}).sort(function(a,b) {
    return (RANK[b.level] || 0) - (RANK[a.level] || 0) || b.time.localeCompare(a.time);
  });
}
function title(a) { return a.type + a.level + '预警'; }
function timeLabel(t) {
  var d = new Date(t + 8*3600000);
  return String(d.getUTCHours()).padStart(2,'0') + ':' + String(d.getUTCMinutes()).padStart(2,'0');
}
function request(url, headers, timeout) {
  var r = Http.get(url,{headers:headers || {},timeout:timeout||3});
  if (!r || !r.ok || r.stale || !r.text) throw Error('接口请求失败或缓存过期');
  return r.text;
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
  var ticks=[],values=[],current=null;
  cells.forEach(function(cell,i){
    var label=cell.match(/<p\b[^>]*class=["'][^"']*\bmax-w-12\b[^"']*["'][^>]*>([\s\S]*?)<\/p>/i);
    var q=cell.match(/<div\b[^>]*class=["'][^"']*\baqi-bg-[a-z-]+\b[^"']*["'][^>]*>\s*<p\b[^>]*>([\s\S]*?)<\/p>/i);
    var text=htmlText(label&&label[1]), val=htmlText(q&&q[1]);
    var v=/^\d{1,4}$/.test(val)?Number(val):null;
    if(i===0&&text==='现在'){current=v;return;}
    var t=observed+i*3600;
    // The published table has one cell per hour, including its "now" cell.
    // Verify each time label before assigning the value; a changed layout cannot silently shift it.
    if(i>0&&text===timeLabel(t*1000)){ticks.push(t);values.push(v);}
  });
  if(!cells.length||!cells[0].includes('现在'))throw Error('IQAir 当前小时缺失');
  return {value:current,time:observed,forecast:parseForecast({time:ticks,us_aqi:values},now)};
}
function readAQI(now) {
  return parseIQAir(request(AQI_URL,{Accept:'text/html','Accept-Language':'zh-CN,zh;q=0.9'},8),now);
}
function send(titleText,subtitle,body) {
  if (!LOCAL_NOTIFICATIONS) return;
  try { Notification.schedule({title:titleText,subtitle:subtitle,body:body,sound:true,delay:Duration.seconds(1)}); }
  catch(e) { console.warn('通知失败: '+e); }
}
function messageEvents(events) {
  events.forEach(function(e) {
    var a=e.a, t=title(a);
    if(e.kind==='end') send('🟢 '+t+' 已退出有效列表',a.area,'连续两次有效查询未发现，可能已解除或到期，以官方为准。');
    else send((ICONS[a.level] || '⚠️')+' '+t,e.kind==='change'?a.area+' · '+e.b.level+' → '+a.level:a.area,a.content);
  });
}
function txt(s,size,color,bold,maxLines,island) {
  var opts={font:bold?Font.system(size,FontWeight.bold):Font.system(size),textAlign:'leading'};
  if(color) opts.color=uiColor(color,island);
  if(maxLines) opts.maxLines=maxLines;
  return Text(String(s),opts);
}
// Only neutral text/background adapt to the system. Warning hues follow GB/T 37230-2018.
// IQAir's public hourly chart uses its exact aqi-bg colors; no custom recoloring.
var INK='#F8FAFC', MUTED='#A9B8C8', BG='#101720';
var LIGHT_COLORS={'#F8FAFC':'#142033','#A9B8C8':'#536377','#101720':'#FFFFFF','#FFFFFF':'#667085','#596573':'#D9E0E8'};
var IQAIR_COLORS=['#A8E05F','#FDD64B','#FF9B57','#FE6A69','#A97ABC','#A87383'];
function uiColor(dark,island) {
  if(island)return Color.hex(dark);
  var light=LIGHT_COLORS[dark]||dark;
  return light===dark?Color.hex(dark):Color.dynamic(light,dark);
}
function barColor(color) {return Color.hex(color);}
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
  var list=alerts(state), a=list[0]||null;
  var q=validAqi(state,now)?state.aqi:null;
  var cat=aqiCategory(q);
  var abnormal=!!cat&&q>100;
  var weatherOK=!err&&Number.isFinite(state.lastOK)&&now-state.lastOK<=30*60000;
  var pending=Object.keys(state.missing||{}).length>0;
  return {list:list,a:a,q:q,cat:cat,abnormal:abnormal,weatherOK:weatherOK,pending:pending,preview:preview,forecast:forecastPoints(state,now),
    // Weather warning first; abnormal AQI first if no weather warning. If both normal, feature AQI.
    primary:a?'weather':abnormal?'aqi':!weatherOK?'weather':'aqi',
    status:preview?'模拟 · 非真实':!weatherOK?'预警检测异常':pending?'结束待确认':'天气 '+timeLabel(state.lastOK),
    aqTime:cat?'AQI '+timeLabel(state.aqiTime*1000):'AQI 暂无有效数据'};
}
function space(h){return SizedBox({height:h});}
function gap(w){return SizedBox({width:w});}
function col(children){return Column({crossAxisAlignment:'start',children:children});}
function hrow(children){return Row({crossAxisAlignment:'center',children:children});}
// Only a layout width, never a visible nested card or border.
function flat(child,width) {
  return Container({width:width,child:child});
}
function weatherLabel(m) {
  return m.a?title(m.a):m.weatherOK?'暂无气象预警':'预警状态未知';
}
function warningColor(a){return COLORS[a.level]||COLORS['黄色'];}
function weatherColor(m) {return m.a?warningColor(m.a):!m.weatherOK?COLORS['黄色']:'#48D597';}
function subtitle(m) {
  return m.a?m.a.area+' · '+m.list.length+' 条'+(!m.weatherOK?' · 旧数据':m.pending?' · 待确认':''):'全市 / 宝山区';
}
function weatherHeader(m,size,iconSize) {
  var color=weatherColor(m);
  var i=m.a?weatherIcon(m.a.type,color,iconSize):Image.symbol(m.weatherOK?'checkmark.shield':'exclamationmark.triangle',{font:Font.system(iconSize),color:uiColor(color)});
  return hrow([i,gap(6),txt(weatherLabel(m),size,color,true,m.a?2:1)]);
}
// Multiple simultaneous alerts are independently colored; the geographic scope is never merged.
function areaShort(a){return a.area==='宝山区'?'宝山':a.area==='上海全市'?'全市':a.area;}
function warningRows(m,limit,size,iconSize,compact,island) {
  if(!m.list.length)return weatherHeader(m,size,iconSize||12);
  var rows=m.list.slice(0,limit).map(function(a,i){
    var c=warningColor(a), tail=i===limit-1&&m.list.length>limit?'+'+(m.list.length-limit):'';
    var text=compact?areaShort(a)+' '+a.type+a.level.replace('色',''):title(a);
    var parts=[];
    if(iconSize)parts.push(Container({width:iconSize+3,child:weatherIcon(a.type,c,iconSize,island)}),gap(3));
    parts.push(txt(text,size,c,true,1,island));
    if(!compact)parts.push(Spacer(),txt(areaShort(a),10,MUTED,false,1,island));
    if(tail)parts.push(gap(3),txt(tail,10,MUTED,true,1,island));
    return hrow(parts);
  });
  return Column({crossAxisAlignment:compact?'start':'stretch',children:rows});
}
function aqiHero(m,numSize,compact,dense) {
  var c=m.cat?m.cat.color:MUTED;
  var label=txt(dense?'AQI':'上海 · AQI',compact?10:12,MUTED,true,1);
  return col([label,txt(m.q===null?'—':m.q,numSize,c,true,1),
    txt(m.cat?m.cat.label:'暂无有效数据',compact?11:14,c,true,1)]);
}
// Model forecast, one column per future hour. Missing hours leave a gap; never read as zero.
function chartTimeLabel(t,dayOffset,compact) {
  var d=new Date((t+8*3600)*1000), h=d.getUTCHours();
  return (!compact&&dayOffset>0?'+'+dayOffset+'日 ':'')+(h%12||12)+(h<12?' am':' pm');
}
function forecastChart(m,hours,width,plotH,compact,dense) {
  var p=m.forecast.slice(0,hours), available=p.filter(function(x){return aqiCategory(x.value);});
  var title=txt('未来 '+hours+'h · IQAir',compact?10:13,MUTED,true,1);
  if(!available.length)return dense?txt('预测暂无有效数据',10,MUTED,false,1):col([title,space(3),txt('预测暂无有效数据',compact?10:12,MUTED,false,1)]);
  var peak=Math.max.apply(null,available.map(function(x){return x.value;}));
  var scale=Math.max(100,Math.ceil(peak/50)*50), spacing=hours>24?2:3;
  var barW=Math.max(1,Math.floor((width-spacing*(hours-1))/hours));
  var bars=[];
  for(var i=0;i<hours;i++){
    var x=p[i], cat=x?aqiCategory(x.value):null;
    var bh=cat?Math.max(2,Math.round(plotH*x.value/scale)):0;
    if(i)bars.push(gap(spacing));
    bars.push(Container({width:barW,height:plotH,child:cat?col([space(plotH-bh),Container({width:barW,height:bh,cornerRadius:Math.min(3,barW/2),backgroundColor:barColor(cat.color),child:SizedBox({width:1,height:1})})]):SizedBox({width:barW,height:plotH})}));
  }
  var labels=[0,Math.floor((hours-1)/2),hours-1].map(function(i){
    var t=p[0].time+i*3600;
    var d=new Date((t+8*3600)*1000), start=new Date((p[0].time+8*3600)*1000);
    var offset=Math.round((Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate())-Date.UTC(start.getUTCFullYear(),start.getUTCMonth(),start.getUTCDate()))/86400000);
    return chartTimeLabel(t,offset,hours===6);
  });
  var header=hrow([title,Spacer(),txt('峰值 '+peak,compact?10:13,aqiCategory(peak).color,true,1)]);
  var graph=[hrow(bars),space(2),hrow([txt(labels[0],9,MUTED,false,1),Spacer(),txt(labels[1],9,MUTED,false,1),Spacer(),txt(labels[2],9,MUTED,false,1)])];
  return col(dense?graph:[header,space(3)].concat(graph));
}
function compactAqi(m,size,stacked,dense) {
  var c=m.cat?m.cat.color:MUTED;
  var label=txt(dense?'AQI':'上海 · AQI',10,MUTED,true,1);
  var number=txt(m.q===null?'—':m.q,size,c,true,1);
  var category=txt(m.cat?m.cat.label:'未知',10,c,true,1);
  // Label starts at the same left edge as the alert and forecast headings.
  if(dense)return hrow([label,gap(4),number,gap(4),category]);
  return stacked?col([label,hrow([number,gap(5),category])]):
    hrow([col([label,category]),Spacer(),number]);
}
function smallCard(m,dim) {
  var tight=dim.width<155||dim.height<150, pad=tight?10:12, multi=m.list.length>1,dense=m.list.length>=3;
  var head=m.preview?'测试 · 非真实':multi?(dense?'':'上海 · ')+m.list.length+'条预警':m.a?m.a.area+' · 预警':'上海 · 宝山';
  if(!m.preview&&m.a&&!m.weatherOK)head+=' · 旧';else if(!m.preview&&m.a&&m.pending)head+=' · 待确认';
  var h=txt(head,10,MUTED,true,1);
  var warn=multi?warningRows(m,dense?(tight?3:4):2,dense?10:11,dense?12:14,true,false):weatherHeader(m,m.primary==='weather'?13:10,m.primary==='weather'?17:12);
  var aq=compactAqi(m,m.primary==='weather'?(dense?22:multi?28:tight?25:28):(tight?34:40),false,dense);
  var content=[m.primary==='weather'?warn:aq,m.primary==='weather'?aq:warn,Spacer(),forecastChart(m,6,dim.width-2*pad,dense?14:multi?18:tight?20:26,true,dense)];
  return col(dense&&m.weatherOK&&!m.pending&&!m.preview?content:[h].concat(content));
}
function mediumCard(m,dim) {
  var half=Math.floor((dim.width-36)/2), small=dim.height<155,multi=m.list.length>1,dense=m.list.length>=4;
  var wp=flat(multi?warningRows(m,dense?(small?4:5):small?2:3,dense?11:small?11:12,dense?13:15,true,false):col([weatherHeader(m,small?14:16,20),space(2),txt(subtitle(m),11,MUTED,false,1)]),half);
  var ap=flat(dense?aqiHero(m,small?34:41,true,true):compactAqi(m,small?32:38),half);
  return col([hrow([txt(m.preview?'测试 · 非真实':'上海气象预警',12,INK,true,1),Spacer(),txt(m.preview?'模拟':m.status,10,MUTED,false,1)]),space(3),
    hrow(m.primary==='weather'?[wp,gap(12),ap]:[ap,gap(12),wp]),Spacer(),forecastChart(m,12,dim.width-24,dense?24:small?29:36,true,dense)]);
}
function largeCard(m,dim,extra) {
  var short=dim.height<320,wide=!!extra, half=Math.floor((dim.width-36)/2),multi=m.list.length>1,dense=m.list.length>=6;
  var wp=flat(multi?warningRows(m,wide?(dense?10:8):short?(dense?5:3):dense?7:5,dense?(wide?14:12):wide?16:14,dense?14:wide?19:15,false,false):col([weatherHeader(m,wide?23:19,wide?28:24),space(3),txt(subtitle(m),12,MUTED,false,1),space(5),
    m.a?txt(m.a.content,13,INK,false,short?2:3):txt(m.status,12,MUTED,false,1)]),half);
  var ap=flat(aqiHero(m,wide?68:56,false,dense),half);
  var children=[hrow([txt(m.preview?'测试 · 非真实':'上海气象预警',16,INK,true,1),Spacer(),txt(m.preview?'模拟':m.status,10,MUTED,false,1)]),space(7),
    Row({crossAxisAlignment:'start',children:m.primary==='weather'?[wp,gap(12),ap]:[ap,gap(12),wp]})];
  if(multi && m.list.length<=3 && !short) {
    children.push(space(6),txt(m.a.content,12,INK,false,2));
  }
  children.push(Spacer(),forecastChart(m,wide?48:24,dim.width-24,dense?short?45:65:short?60:88,false,dense));
  if(!dense)children.push(space(4),txt(m.aqTime+' · IQAir · 预测非实测',10,MUTED,false,1));
  return col(children);
}
function accessory(m,family) {
  var c=m.cat?m.cat.color:MUTED;
  var weather=m.primary==='weather';
  if(family==='accessoryInline')return Text(m.preview?'测试 · '+(weather?weatherLabel(m):'AQI '+(m.q===null?'—':m.q)):
    weather?weatherLabel(m)+(m.list.length>1?' +'+(m.list.length-1):'')+(m.q!==null?' · AQI '+m.q:''):'AQI '+(m.q===null?'—':m.q)+' · '+(m.cat?m.cat.label:'未知'));
  if(family==='accessoryCircular'){
    if(weather)return Column({crossAxisAlignment:'center',children:[m.a?weatherIcon(m.a.type,weatherColor(m),21):Image.symbol('exclamationmark.triangle',{font:Font.system(19),color:uiColor(weatherColor(m))}),txt(m.preview?'测试':m.list.length>1?m.list.length+'条':m.a?m.a.level:'未知',10,weatherColor(m),true,1)]});
    if(m.cat)return Gauge({value:Math.min(m.q,500),min:0,max:500,size:51,strokeWidth:3,trackColor:uiColor('#596573'),progressColor:uiColor(c),child:Column({crossAxisAlignment:'center',children:[txt(m.q,18,c,true,1),txt(m.preview?'测试':'AQI',8,null,true,1)]})});
    return txt('AQI —',13,null,true,1);
  }
  return col([m.preview?txt('测试 · 非真实',10,null,true,1):txt('上海 · 宝山',10,null,true,1),
    weather?(m.list.length>1?warningRows(m,2,11,13,true,false):weatherHeader(m,15,17)):hrow([txt(m.q===null?'—':m.q,25,c,true,1),gap(4),txt(m.cat?m.cat.label:'AQI 未知',12,c,true,1)]),
    weather?txt('美国 AQI '+(m.q===null?'—':m.q)+(m.cat?' · '+m.cat.label:''),11,c,true,1):txt(weatherLabel(m),11,weatherColor(m),true,1)]);
}
function display(state,err,preview) {
  var family=Widget.currentFamily||'medium', size=Widget.size||{};
  var dim={width:Number(size.width)|| (family==='small'?158:family==='extraLarge'?600:340),
    height:Number(size.height)||(family==='large'||family==='extraLarge'?340:158)};
  var m=viewModel(state,err,preview,Date.now());
  var opt={refreshInterval:Duration.minutes(10)};
  if(family.indexOf('accessory')===0){opt.child=accessory(m,family);return new Widget(opt);}
  opt.padding=EdgeInsets.all(family==='small'? (dim.width<155||dim.height<150?10:12):12);
  opt.backgroundColor=uiColor(BG);
  opt.child=family==='small'?smallCard(m,dim):family==='medium'?mediumCard(m,dim):largeCard(m,dim,family==='extraLarge');
  return new Widget(opt);
}
// Minimal activity-only alert row: avoid the extra wrappers used on Home Screen.
// ActivityKit measures the native encoded tree, not the JavaScript JSON size.
// Keep the island independent from the rich home-screen layout; progressively
// simplify only if the device reports its actual payload exceeds 4096 bytes.
function activityOptions(state,err,preview,mode) {
  mode=mode||0;
  var m=viewModel(state,err,preview,Date.now()), a=m.a;
  var weather=!!a, aqiRisk=m.abnormal,c=weather?warningColor(a):m.cat?m.cat.color:MUTED;
  var value=m.q===null?'—':String(m.q), qColor=m.cat?m.cat.color:MUTED;
  var icon=weather?a.type:'空气质量';
  var compactWeather=m.list.length>1?m.list.length+'条':a?(a.type.length<=2?a.type+a.level.replace('色',''):a.level):'—';
  var compactSize=value.length<=2?24:value.length===3?19:15;
  var bigSize=value.length<=2?32:value.length===3?27:22;
  function oneIcon(type,color,size) {
    var sym=symbolFor(type);if(Array.isArray(sym))sym=sym[0];
    try{return Image.symbol(sym,{font:Font.system(size),color:Color.hex(color),renderingMode:'monochrome'});}
    catch(e){return Image.symbol('exclamationmark.triangle',{font:Font.system(size),color:Color.hex(color)});}
  }
  function t(text,size,color,bold,align,lines) {
    var opts={font:bold?Font.system(size,FontWeight.bold):Font.system(size),color:Color.hex(color),maxLines:lines||1};
    if(align)opts.textAlign=align;
    return Text(String(text),opts);
  }
  // Include the scope in the alert row, not in an isolated edge header.
  function alertLabel(x,i,limit) {
    var extra=i===limit-1&&m.list.length>limit?' +'+(m.list.length-limit):'';
    return (preview&&i===0?'测试 ':'')+areaShort(x)+' '+x.type+x.level.replace('色','')+extra;
  }
  // Expanded island uses a centered two-column tree.
  // Never put a large number in the camera-flanking leading/trailing regions.
  // Tight width is intentional: native Rows fill their horizontal proposal.
  function paired(island,icons,level) {
    // The expanded island may show a valid AQI even when it is normal.
    var showAqi=aqiRisk||(island&&weather&&!!m.cat);
    var dual=weather&&showAqi;
    var limit=Math.min(island?3:2,m.list.length);
    if(level>=1)limit=Math.min(2,limit);
    var left=null,right=null;
    if(weather) {
      var selected=m.list.slice(0,limit), leftNodes=[];
      if(level>=3) {
        leftNodes=[t(selected.map(function(x,i){return alertLabel(x,i,limit);}).join('\n'),12,INK,true,'center',2)];
      } else {
        leftNodes=selected.map(function(x,i){
          var color=warningColor(x), name=alertLabel(x,i,limit);
          return icons?Row({mainAxisAlignment:'center',crossAxisAlignment:'center',children:[
            oneIcon(x.type,color,15),t(name,13,color,true,'center')
          ]}):t(name,13,color,true,'center');
        });
      }
      left=leftNodes.length===1?leftNodes[0]:Column({mainAxisAlignment:'center',crossAxisAlignment:'center',children:leftNodes});
    }
    if(showAqi) {
      right=level>=3?t('AQI\n'+value,value.length<=2?21:18,qColor,true,'center',2):
        Column({crossAxisAlignment:'center',children:[t('AQI',10,MUTED,false,'center'),t(value,bigSize,qColor,true,'center')]});
    }
    // Equal-width columns form two independently centered halves around
    // an invisible midpoint, regardless of the AQI digit count.
    if(dual&&level>=4)return Row({mainAxisAlignment:'center',crossAxisAlignment:'center',children:[Container({width:128,child:left}),gap(10),Container({width:128,child:right})]});
    if(dual)return Row({mainAxisAlignment:'center',crossAxisAlignment:'center',children:[
      Container({width:128,child:Row({mainAxisAlignment:'center',crossAxisAlignment:'center',children:[left]})}),
      gap(10),
      Container({width:128,child:Row({mainAxisAlignment:'center',crossAxisAlignment:'center',children:[right]})})
    ]});
    // In single-column cases, center the available content without reserving
    // a blank column for a missing or invalid reading.
    return Row({mainAxisAlignment:'center',crossAxisAlignment:'center',children:[left||right||t('暂无异常',12,MUTED,false,'center')]});
  }
  // Lock screen: a real, hierarchical alert banner, independent of island.
  // Keep one icon per visible warning even in size-reduction modes.
  function lockBanner(level) {
    var both=weather&&aqiRisk, children=[], limit=Math.min(m.list.length,2);
    if(weather) {
      var chosen=m.list.slice(0,limit);
      var sameArea=m.list.every(function(x){return x.area===a.area;});
      var showHeading=level===0;
      var nodes=[];
      if(showHeading) {
        var heading=(preview?'测试 · ':'')+(sameArea?areaShort(a):'上海')+' · '+m.list.length+'条预警';
        nodes.push(t(heading,12,INK,true,'leading'),space(4));
      }
      chosen.forEach(function(x,i){
        var tint=warningColor(x), extra=i===limit-1&&m.list.length>limit?' +'+(m.list.length-limit):'';
        var label=(showHeading&&sameArea?'':areaShort(x)+' ')+x.type+x.level+extra;
        if(preview&&!showHeading&&i===0)label='测试 '+label;
        // Dense cases retain the warning type, severity and area.
        var length=Array.from(label).length;
        var fontSize=both?(length>10?13:length>8?15:17):(length>12?15:18);
        if(i&&level===0)nodes.push(space(5));
        nodes.push(Row({mainAxisAlignment:'start',crossAxisAlignment:'center',children:[
          (level===0?Container({width:26,child:oneIcon(x.type,tint,22)}):oneIcon(x.type,tint,level>=3?18:22)),gap(6),t(label,fontSize,tint,true,'leading',2)
        ]}));
      });
      var block=Column({mainAxisAlignment:'center',crossAxisAlignment:'start',children:nodes});
      children.push(Container({width:both?180:220,child:block}));
    }
    if(aqiRisk) {
      if(both)children.push(gap(10));
      var aq=Column({mainAxisAlignment:'center',crossAxisAlignment:'center',children:[
        t('AQI',12,MUTED,true,'center'),
        t(value,value.length<=3?36:28,qColor,true,'center')
      ]});
      if(!both&&level<2)children.push(Row({mainAxisAlignment:'center',crossAxisAlignment:'center',children:[
        oneIcon('空气质量',qColor,24),gap(10),aq
      ]}));
      else children.push(Container({width:both?70:110,child:aq}));
    }
    if(!children.length)children.push(t('暂无异常',14,MUTED,true,'center'));
    // Use only explicit insets and a single centered row; avoid redundant
    // spacer/container trees that inflate the native ActivityKit payload.
    return Column({mainAxisAlignment:'center',crossAxisAlignment:'center',children:[
      space(level>=3?10:14),
      Row({mainAxisAlignment:'center',crossAxisAlignment:'center',children:[gap(16)].concat(children,[gap(16)])}),
      space(level>=3?10:14)
    ]});
  }
  var island={
    compactLeading:weather?(mode<4?oneIcon(icon,c,21):t('!',13,c,true)):t('AQI',13,qColor,false),
    compactTrailing:aqiRisk?t(value,compactSize,qColor,false):t(compactWeather,12,c,false),
    expanded:{bottom:mode>=5?t((weather?m.list.map(function(x,i){return i<2?alertLabel(x,i,Math.min(2,m.list.length)):'';}).filter(Boolean).join(' · '):'')+((aqiRisk||(weather&&m.cat))?(weather?'\n':'')+'AQI '+value:''),13,c,true,'center',3):paired(true,mode<2,mode)}
  };
  // Do not duplicate a minimal symbol: the system can use its default minimal presentation.
  // Keep the two surfaces independent; drop secondary headings and expanded
  // detail before removing weather icons from the lock screen.
  return {content:lockBanner(mode),island:island,staleAfter:Duration.minutes(30)};
}
function activitySizeError(e) {
  return /(?:\b4096\b|\b4\s*kb\b|(?:payload|content).*(?:too large|exceed|size limit)|live activity.*\d+\s*bytes)/i.test(String(e));
}
// Try the compact default. Only retry the explicit encoding-size error.
// Foreground/permission failures must not trigger repeated start attempts.
function writeActivity(state,err,preview,name,id) {
  for(var mode=0;mode<6;mode++) {
    var options=activityOptions(state,err,preview,mode);
    try {
      if(id)LiveActivity.update(id,options);
      else {options.title=name;var created=LiveActivity.start(options);if(!created){console.warn('灵动岛：启动未返回活动 ID');return false;}id=created;}
      console.log('灵动岛：成功，布局级别='+mode+'，ID='+id);return true;
    } catch(e) {
      if(!activitySizeError(e)||mode===5){console.warn('灵动岛'+(id?'更新':'启动')+'失败：'+String(e));return false;}
      console.warn('灵动岛原生数据超限，自动切换更精简的布局：'+String(e));
    }
  }
  return false;
}
function syncActivity(state, err, preview) {
  var name=preview?TEST_TITLE:TITLE;
  if(typeof LiveActivity==='undefined'){console.warn('灵动岛：此脚本环境未提供 LiveActivity');return;}
  console.log('灵动岛：设备支持='+LiveActivity.isAvailable+'，授权='+LiveActivity.isAuthorized+'，status='+LiveActivity.status);
  if(!LiveActivity.isAvailable || !LiveActivity.isAuthorized) {console.warn('灵动岛：设备不支持或未授权实时活动');return;}
  var all=LiveActivity.all();
  var list=all.filter(function(x){return x.title===name&&(x.state==='active'||x.state==='stale');});
  console.log('灵动岛：已有活动 '+list.length+' 条');
  if(!preview) {
    all.filter(function(x){return x.title===TEST_TITLE&&(x.state==='active'||x.state==='stale');}).forEach(function(x){LiveActivity.end(x.id,{dismissAfter:Duration.seconds(0)});});
  }
  var m=viewModel(state,err,preview,Date.now());
  console.log('灵动岛：目标预警 '+m.list.length+' 条；AQI '+(m.q===null?'未知':m.q)+'；天气接口 '+(err?'异常':'正常'));
  if(!m.a && !m.abnormal) {
    if(m.weatherOK && (!SHOW_AQI||m.cat))list.forEach(function(x){LiveActivity.end(x.id,{content:Text('暂无目标地区有效预警 · AQI 未超阈值'),dismissAfter:Duration.seconds(0)});});
    console.log('灵动岛：未发现有效预警，AQI 未确认超阈值，不启动新活动');
    return;
  }
  // On a failed fetch, do not start or renew the stale timer of old information.
  if(err) {console.warn('灵动岛：天气接口异常，保留已有活动，不刷新过期时间');return;}
  var id=list.length?list[0].id:null;
  if(writeActivity(state,err,preview,name,id)&&list.length) {
    list.slice(1).forEach(function(x){LiveActivity.end(x.id,{dismissAfter:Duration.seconds(0)});});
  }
}
function run() {
  var now=Date.now(), state=Storage.get(KEY)||{}, err=false;
  var preview=PREVIEW || (typeof Widget!=='undefined' && Widget.parameter==='demo');
  if(preview) {
    state={lastOK:now,active:PREVIEW_WEATHER?{demo:{area:'宝山区',type:PREVIEW_TYPE,level:PREVIEW_LEVEL,time:'20261216210000',content:'模拟：'+PREVIEW_TYPE+PREVIEW_LEVEL+'预警，非实际气象预警。'}}:{},missing:{},aqi:PREVIEW_AQI,aqiTime:Math.floor(now/1000),aqiError:false,forecastFetched:now,forecast:parseForecast({time:Array.from({length:48},function(_,i){return Math.floor(now/3600000)*3600+(i+1)*3600;}),us_aqi:Array.from({length:48},function(_,i){return [180,166,154,140,128,114,99,88,72,58,47,39,34,43,55,72,95,110,129,145,162,180,205,240][i%24];})},now)};
    try{syncActivity(state,false,true);}catch(e){console.warn('测试活动失败: '+e);}
    Script.setWidget(display(state,false,true)); return;
  }
  // Prevent cached Open-Meteo readings from being displayed under the IQAir label.
  if(state.aqiSource!=='IQAir'){
    ['aqi','aqiTime','aqiAbove','aqiChecked','aqiError','forecast','forecastFetched','forecastError'].forEach(function(k){delete state[k];});
    state.aqiSource='IQAir';
  }
  var events=[];
  try {
    var d=parse(request(URL+'?callback=alarm_callback&_='+now,{Referer:'https://sh.weather.com.cn/',Accept:'*/*','Cache-Control':'no-cache'}));
    events=advance(state,d.active,now);
    console.log('原始 '+d.total+' 条，目标 '+Object.keys(d.active).length+' 条，变化 '+events.length+' 条');
  } catch(e) {err=true;state.missing={};console.warn('天气接口异常，不判定解除: '+e);}
  if(SHOW_AQI) {
    // Widget processes have a short execution budget; refresh AQI no more than every 30 minutes.
    if(!state.aqiChecked || (!state.aqiTime&&!state.aqiError) || (!state.forecastFetched&&!state.forecastError) || now-state.aqiChecked>=30*60000) {
      state.aqiChecked=now;
      try{
        var reading=readAQI(now), q=reading.value, before=state.aqiAbove, above=q>100;
        state.forecast=reading.forecast;state.forecastFetched=now;
        state.forecastError=!reading.forecast.some(function(p){return p.value!==null;});
        state.aqiError=q===null;
        if(q!==null){
          state.aqi=q;state.aqiTime=reading.time;state.aqiAbove=above;
          if(above&&before!==true)send('上海美国 AQI '+q,'空气质量','上海 · IQAir 美国 AQI⁺');
        }
      }catch(e){state.aqiError=true;state.forecastError=true;console.warn('AQI: '+e);}
    }
  }
  Storage.set(KEY,state);
  if(!err)messageEvents(events);
  try {syncActivity(state,err,false);} catch(e){console.warn('实时活动: '+e);}
  Script.setWidget(display(state,err,false));
  Script.return({targetCount:alerts(state).length,weatherOK:!err,aqi:validAqi(state,now)?state.aqi:null});
}
if(typeof module!=='undefined' && typeof Http==='undefined')module.exports={parse:parse,advance:advance,alerts:alerts,symbolFor:symbolFor,weatherIcon:weatherIcon,aqiCategory:aqiCategory,viewModel:viewModel,parseIQAir:parseIQAir,parseForecast:parseForecast,forecastPoints:forecastPoints,forecastChart:forecastChart,display:display,activityOptions:activityOptions,syncActivity:syncActivity,activitySizeError:activitySizeError,writeActivity:writeActivity,chartTimeLabel:chartTimeLabel,warningColor:warningColor}; else run();
