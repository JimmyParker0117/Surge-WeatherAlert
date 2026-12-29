import { Script, Intent } from "scripting"
import { runProbe } from "./probe"
async function main(){
  try { Script.exit(Intent.text(await runProbe(false))) }
  catch(e){ Script.exit(Intent.text("刷新测试失败："+String(e))) }
}
void main()
