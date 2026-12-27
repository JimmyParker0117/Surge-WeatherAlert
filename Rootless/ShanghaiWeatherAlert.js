// Shanghai Weather Alert — Rootless v1.0 (based on Surge v3.7)
// Rootless 1.2.1+; see https://rootless.info/docs/liveactivity/
// Keep Surge notifications running by default to avoid duplicate notifications.
var PREVIEW = false;              // true = simulated warning, no real notification or state change
var LOCAL_NOTIFICATIONS = false;  // true only if you want Rootless to send notifications itself
var SHOW_AQI = true;
var URL = 'https://d1.weather.com.cn/shweather/alarm.json';
var AQI_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality?latitude=31.2304&longitude=121.4737&current=us_aqi&domains=cams_global&timeformat=unixtime';
var KEY = 'sh-weather-rootless-v1';
var TITLE = '上海气象预警';
var TEST_TITLE = '上海气象预警 · 测试';
var AREAS = ['宝山区','全市','上海市','上海全市','上海市全市'];
var COLORS = {'白色':'#D1D5DB','蓝色':'#60A5FA','黄色':'#FACC15','橙色':'#FB923C','红色':'#F87171'};
var ICONS = {'白色':'⚪','蓝色':'🔵','黄色':'🟡','橙色':'🟠','红色':'🔴'};
var RANK = {'白色':0,'蓝色':1,'黄色':2,'橙色':3,'红色':4};
function parse(body) {
  var s = String(body).trim().replace(/^\uFEFF/, '');
  var m = s.match(/^alarm_callback\s*\(([\s\S]*)\)\s*;?$/);
  var d = JSON.parse(m ? m[1] : s);
  if (!d || typeof d !== 'object' || Array.isArray(d)) throw Error('接口格式异常');
  var active = {};
  Object.keys(d).forEach(function(k) {
    var v = d[k];
    if (!v || typeof v.town !== 'string' || v.province !== '上海市' || v.city !== '上海市') throw Error('地区字段异常');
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
function request(url, headers) {
  var r = Http.get(url,{headers:headers || {},timeout:3});
  if (!r || !r.ok || r.stale || !r.text) throw Error('接口请求失败或缓存过期');
  return r.text;
}
function readAQI(now) {
  var d = JSON.parse(request(AQI_URL)).current || {};
  var age = now / 1000 - d.time;
  if (!Number.isInteger(d.us_aqi) || d.us_aqi < 0 || !Number.isInteger(d.time) || age < -900 || age > 7200) throw Error('AQI 数据无效或过期');
  return d.us_aqi;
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
function txt(s,size,color,bold,maxLines) {
  var opts={font:bold?Font.system(size,FontWeight.bold):Font.system(size)};
  if(color) opts.color=Color.hex(color);
  if(maxLines) opts.maxLines=maxLines;
  return Text(String(s),opts);
}
function display(state, err, preview) {
  var list=alerts(state), a=list[0], col=a?(COLORS[a.level]||'#FACC15'):'#34D399';
  var heading=preview?'测试 · 非真实预警':a?title(a):err?'暂无法确认预警':'暂无目标地区预警';
  var status=err?'检测失败 · 旧数据不可作为安全依据':preview?'模拟数据':(state.lastOK?'最近检测 '+timeLabel(state.lastOK):'尚未检测');
  if(!err && state.missing && Object.keys(state.missing).length) status='部分预警待确认结束 · '+timeLabel(state.lastOK);
  var header=txt(heading,16,col,true,1);
  var detail=a?txt(a.area+' · 共 '+list.length+' 条',12,null,false,1):txt('上海全市 / 宝山区',12,null,false,1);
  var body=a?txt(a.content.slice(0,96),12,null,false,3):null;
  var aq=SHOW_AQI&&Number.isInteger(state.aqi)&&!state.aqiError?txt('上海市中心美国 AQI '+state.aqi,11,null,false,1):null;
  var children=[header,detail]; if(body)children.push(body); if(aq)children.push(aq); children.push(txt(status,10,'#9CA3AF',false,2));
  return new Widget({padding:EdgeInsets.all(12),refreshInterval:Duration.minutes(10),child:Column({children:children})});
}
function activityOptions(state, err, preview) {
  var list=alerts(state), a=list[0], c=COLORS[a.level]||'#FACC15';
  var short=err?'过期':a.type.slice(0,3);
  var status=preview?'模拟数据':err?'检测异常 · 旧数据':'最近检测 '+timeLabel(state.lastOK);
  var pending=Object.keys(state.missing||{}).length>0;
  if(pending&&!err&&!preview)status='预警结束待确认';
  // Keep the trees small; full message stays in the widget and notifications.
  var panel=Column({children:[txt((preview?'测试 · ':'')+title(a),16,c,true,1),txt(a.area+' · '+list.length+' 条',12,null,false,1),txt(a.content.slice(0,80),12,null,false,2),txt(status,10,'#9CA3AF',false,1)]});
  return {content:panel,island:{compactLeading:txt(ICONS[a.level]||'⚠️',14,c,true,1),compactTrailing:txt(short,12,c,true,1),minimal:txt(ICONS[a.level]||'⚠️',13,c,true,1),expanded:{bottom:Column({children:[txt((preview?'测试 · ':'')+a.area+' '+title(a),14,c,true,1),txt(list.length+' 条 · '+status,11,null,false,1)]})}},staleAfter:Duration.minutes(30)};
}
function syncActivity(state, err, preview) {
  var name=preview?TEST_TITLE:TITLE;
  if(!LiveActivity.isAvailable || !LiveActivity.isAuthorized) {console.warn('设备不支持或未授权实时活动');return;}
  var list=LiveActivity.all().filter(function(x){return x.title===name&&(x.state==='active'||x.state==='stale');});
  if(!preview) {
    LiveActivity.all().filter(function(x){return x.title===TEST_TITLE&&(x.state==='active'||x.state==='stale');}).forEach(function(x){LiveActivity.end(x.id,{dismissAfter:Duration.seconds(0)});});
  }
  if(!alerts(state).length) {
    if(!err)list.forEach(function(x){LiveActivity.end(x.id,{content:Text('暂无目标地区有效预警'),dismissAfter:Duration.seconds(0)});});
    return;
  }
  var options=activityOptions(state,err,preview);
  // On a failed fetch, do not start or renew the stale timer of old information.
  if(err) {console.warn('保留已有活动，不刷新过期时间');return;}
  if(list.length) {
    LiveActivity.update(list[0].id,options);
    list.slice(1).forEach(function(x){LiveActivity.end(x.id,{dismissAfter:Duration.seconds(0)});});
  } else {
    options.title=name;
    try {LiveActivity.start(options);}
    catch(e) {console.warn('首次启动灵动岛需在 Rootless 前台运行: '+e);}
  }
}
function run() {
  var now=Date.now(), state=Storage.get(KEY)||{}, err=false;
  var preview=PREVIEW || (typeof Widget!=='undefined' && Widget.parameter==='demo');
  if(preview) {
    state={lastOK:now,active:{demo:{area:'宝山区',type:'低温',level:'蓝色',time:'20261216210000',content:'模拟：最低气温可能降至0℃以下，非实际气象预警。'}},missing:{}};
    try{syncActivity(state,false,true);}catch(e){console.warn('测试活动失败: '+e);}
    Script.setWidget(display(state,false,true)); return;
  }
  var events=[];
  try {
    var d=parse(request(URL+'?callback=alarm_callback&_='+now,{Referer:'https://sh.weather.com.cn/',Accept:'*/*','Cache-Control':'no-cache'}));
    events=advance(state,d.active,now);
    console.log('原始 '+d.total+' 条，目标 '+Object.keys(d.active).length+' 条，变化 '+events.length+' 条');
  } catch(e) {err=true;state.missing={};console.warn('天气接口异常，不判定解除: '+e);}
  if(SHOW_AQI) {
    // Widget processes have a short execution budget; refresh AQI no more than every 30 minutes.
    if(!state.aqiChecked || now-state.aqiChecked>=30*60000) {
      state.aqiChecked=now;
      try{
        var q=readAQI(now), before=state.aqiAbove, above=q>100;
        state.aqi=q;state.aqiAbove=above;state.aqiError=false;
        if(above&&before!==true)send('上海美国 AQI '+q,'空气质量','上海市中心估算 · Open-Meteo / CAMS Global');
      }catch(e){state.aqiError=true;console.warn('AQI: '+e);}
    }
  }
  Storage.set(KEY,state);
  if(!err)messageEvents(events);
  try {syncActivity(state,err,false);} catch(e){console.warn('实时活动: '+e);}
  Script.setWidget(display(state,err,false));
  Script.return({targetCount:alerts(state).length,weatherOK:!err,aqi:state.aqiError?null:state.aqi||null});
}
if(typeof module!=='undefined' && typeof Http==='undefined')module.exports={parse:parse,advance:advance,alerts:alerts}; else run();
