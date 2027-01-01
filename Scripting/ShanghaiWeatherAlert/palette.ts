// Preserve source palette for chart fills. For labels/symbols, use the same hue
// with the minimum luminance adjustment needed for text contrast.
// Standard/normal text target: 4.5:1 against typical native backgrounds.
function rgb(hex:string){return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))}
function luminance(hex:string){
  const [r,g,b]=rgb(hex).map(v=>{const x=v/255;return x<=0.04045?x/12.92:Math.pow((x+0.055)/1.055,2.4)})
  return 0.2126*r+0.7152*g+0.0722*b
}
export function contrast(a:string,b:string){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05)}
function adjust(hex:string,bg:string){
  if(contrast(hex,bg)>=4.5)return hex
  const [r,g,b]=rgb(hex),target=luminance(bg)>.5?0:255
  for(let i=1;i<=100;i++){
    const t=i/100, c="#"+[r,g,b].map(v=>Math.round(v+(target-v)*t).toString(16).padStart(2,"0")).join("").toUpperCase()
    if(contrast(c,bg)>=4.5)return c
  }
  return target===0?"#000000":"#FFFFFF"
}
export function labelTint(hex:string|undefined,island=false){
  if(!hex||!/^#[0-9A-Fa-f]{6}$/.test(hex))return "secondary"
  // Official warning blue remains unchanged in core; its rendered tint uses
  // Apple's increased-contrast blue reference (dark #5CB8FF, light #1E6EF4).
  // A system-blue token may resolve to light mode in the black island, so
  // explicitly select the dark reference there; further adjust light if needed.
  if(hex.toUpperCase()==="#3764FF"){
    return island?"#5CB8FF":{light:adjust("#1E6EF4","#F2F2F7"),dark:"#5CB8FF"}
  }
  return island?adjust(hex,"#000000"):{light:adjust(hex,"#F2F2F7"),dark:adjust(hex,"#1C1C1E")}
}
