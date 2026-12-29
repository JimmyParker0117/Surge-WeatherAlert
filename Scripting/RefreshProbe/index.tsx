import { Script } from "scripting"
import { runProbe } from "./probe"
async function main(){
  try { await runProbe(true) } catch(e){ console.error(String(e)) }
  finally { Script.exit() }
}
void main()
