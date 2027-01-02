import * as Scripting from "scripting"
import {Image,VStack} from "scripting"

type SymbolSpec={systemImage:string,color:string}

// Keep the entire centered symbol inside the iOS circular mask.
// Do not shift for the system app badge; equal transparent margins.
export const ICON_CANVAS=96
export const ICON_GLYPH=62
export async function notificationIcon(spec:SymbolSpec){
  try{
    const renderer=Scripting.ImageRenderer
    if(!renderer||typeof renderer.toUIImage!=="function")return spec
    const image=await renderer.toUIImage(
      <VStack spacing={0} alignment="center" frame={{width:ICON_CANVAS,height:ICON_CANVAS,alignment:"center"}}>
        <Image systemName={spec.systemImage} resizable scaleToFit symbolRenderingMode="monochrome"
          foregroundStyle={spec.color} frame={{width:ICON_GLYPH,height:ICON_GLYPH}}/>
      </VStack>,
      {scale:3,opaque:false}
    )
    const data=image?.toPNGData()
    if(data)return data
  }catch(e){console.warn("通知图标留白渲染失败，使用系统符号："+String(e))}
  // Keep delivering the notification if rendering is unavailable in an intent.
  return spec
}
