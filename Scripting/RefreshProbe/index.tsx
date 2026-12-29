import { Script } from "scripting"
import { runProbe } from "./probe"
async function main(){
  try {
    const result=await runProbe(true)
    await Dialog.alert({title:"天气预警刷新测试",message:result,buttonLabel:"完成"})
  } catch(e){
    console.error(String(e))
    await Dialog.alert({title:"测试执行失败",message:String(e),buttonLabel:"确定"})
  } finally { Script.exit() }
}
void main()
