import {Script,Intent} from "scripting"
import {refresh} from "./refresh"
async function main(){try{Script.exit(Intent.text(await refresh()))}catch(e){Script.exit(Intent.text("刷新失败："+String(e)))}}
void main()
