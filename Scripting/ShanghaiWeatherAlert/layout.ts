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
  const warningFont=small?(n>=2?11:13):medium?12:extra?16:14;
  const baseForecastH=small?(n>=3?12:n===2?18:n===1?23:32):medium?43:extra?Math.min(120,Math.floor(innerH*.30)):Math.min(74,Math.floor(innerH*.25));
  const rowN=small?(n>=4?2:Math.min(n,3)):medium?Math.min(n,innerH<115?2:3):Math.min(n,extra?10:6,Math.max(2,Math.floor((innerH-baseForecastH-80)/(warningFont+5))));
  const over=n>rowN;
  const airSize=small?Math.min(n>=3?29:n===2?34:n===1?37:43,innerH<120?35:43):medium?(n>=2?30:42):extra?67:57;
  const compact=small&&(n>=1||!weatherOK||innerH<130);
  const forecastH=small?Math.min(baseForecastH,innerH<120?16:baseForecastH):baseForecastH;
  // Very narrow small widgets need to omit forecast entirely before losing a warning.
  const chart=!(small&&(n>=4||(n>=3&&innerH<123)||(!weatherOK&&n>=2&&innerH<125)));
  return {small,medium,extra,w,h,pad,innerW,innerH,gap,left,right,count,barGap,barWidth,rowN,over,warningFont,airSize,forecastH,chart,compact};
}
