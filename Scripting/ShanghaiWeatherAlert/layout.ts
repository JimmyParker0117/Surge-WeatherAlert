// Pure geometry: all dimensions in points, with reserved exterior margins.
// Data-only function so small/medium/large/extra-large cases can be tested off-device.
export function plan(family:string,rawW:number,rawH:number,n:number,weatherOK:boolean){
  const small=family==="systemSmall",medium=family==="systemMedium",extra=family.startsWith("systemExtraLarge");
  const fallback=small?[155,155]:medium?[329,155]:extra?(family.includes("Portrait")?[300,628]:[628,300]):[329,345];
  const w=Number.isFinite(rawW)&&rawW>0?rawW:fallback[0],h=Number.isFinite(rawH)&&rawH>0?rawH:fallback[1];
  // HIG: 16pt for normal widgets; dense small widgets use tighter margins.
  const pad=small&&(w<155||n>0||!weatherOK)?12:16;
  // Reserve another 4pt for native rounding/measurement differences.
  const innerW=Math.max(40,Math.floor(w-2*pad-4)),innerH=Math.max(40,Math.floor(h-2*pad-4));
  const gap=medium?12:small?4:14;
  const left=medium?Math.floor((innerW-gap)*0.46):innerW,right=medium?innerW-gap-left:innerW;
  const count=small?12:medium?12:extra?48:24;
  const barGap=small||count>=24?1:2,barWidth=Math.max(1,(right-(count-1)*barGap)/count);
  const warningFont=small?(n>=3?13:n===2?15:17):medium?(n>=3?14:n===2?16:18):extra?(n>=5?17:n>=3?19:22):(n>=4?15:n>=2?17:20);
  const baseForecastH=small?(n>=3?12:n===2?18:n===1?23:32):medium?43:extra?Math.min(120,Math.floor(innerH*.30)):Math.min(74,Math.floor(innerH*.25));
  const rowN=small?(n>=4?Math.min(n,innerH>=138&&weatherOK?4:innerH>=120&&weatherOK?3:2):n===3&&innerH<125?2:Math.min(n,3)):medium?Math.min(n,innerH<115||!weatherOK?2:3):Math.min(n,extra?10:6,Math.max(2,Math.floor((innerH-baseForecastH-80)/(warningFont+5))));
  const over=n>rowN;
  const airSize=small?Math.min(n>=3?28:n===2?32:n===1?37:43,innerH<120?35:43):medium?(n>=3?29:n===2?34:42):extra?67:57;
  const compact=small&&(n>=1||!weatherOK||innerH<130);
  const forecastH=small?Math.min(baseForecastH,innerH<120?16:baseForecastH):baseForecastH;
  // Very narrow small widgets need to omit forecast entirely before losing a warning.
  const chart=!(small&&(n>=4||(n>=3&&innerH<131)||(!weatherOK&&n>=2&&innerH<132)));
  return {small,medium,extra,w,h,pad,innerW,innerH,gap,left,right,count,barGap,barWidth,rowN,over,warningFont,airSize,forecastH,chart,compact};
}

// Size a complete warning row, including its symbol and gap, using conservative
// CJK character widths; long merged city/district labels remain one row.
export function warningFontFor(label:string,preferred:number,width:number,gap=4){
  const units=Array.from(label).reduce((sum,c)=>sum+(/\s/.test(c) ? 0.35 : /[\u3400-\u9fff]/.test(c)?1:0.65),0);
  return Math.max(9,Math.min(preferred,Math.floor((width-gap-2)/(units+1.15))));
}
// Shared expanding / Lock Screen warning-column geometry.
export function activityWarningPlan(n:number,lock:boolean){
  return {width:lock?148:140,size:n<=1?(lock?21:20):n===2?(lock?18:17):(lock?16:15),spacing:n>=3?3:5};
}
