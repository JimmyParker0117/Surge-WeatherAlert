import * as Scripting from "scripting"
import {Image,VStack} from "scripting"

type SymbolSpec={systemImage:string,color:string}

// Keep the full symbol inside the iOS circular avatar mask and away from the
// host-app badge in the lower-right corner. Transparent canvas, not a new disk.
export const ICON_CANVAS=96
export const ICON_GLYPH=54
export const ICON_BADGE_CLEARANCE=8
export async function notificationIcon(spec:SymbolSpec){
  try{
    const renderer=Scripting.ImageRenderer
    if(!renderer||typeof renderer.toUIImage!=="function")return spec
    const image=await renderer.toUIImage(
      <VStack spacing={0} alignment="center" frame={{width:ICON_CANVAS,height:ICON_CANVAS,alignment:"center"}}>
        <VStack spacing={0} padding={{trailing:ICON_BADGE_CLEARANCE,bottom:ICON_BADGE_CLEARANCE}}>
          <Image systemName={spec.systemImage} resizable scaleToFit symbolRenderingMode="monochrome"
            foregroundStyle={spec.color} frame={{width:ICON_GLYPH,height:ICON_GLYPH}}/>
        </VStack>
      </VStack>,
      {scale:3,opaque:false}
    )
    const data=image?.toPNGData()
    if(data)return data
  }catch(e){console.warn("通知图标留白渲染失败，使用系统符号："+String(e))}
  // Keep delivering the notification if rendering is unavailable in an intent.
  return spec
}
