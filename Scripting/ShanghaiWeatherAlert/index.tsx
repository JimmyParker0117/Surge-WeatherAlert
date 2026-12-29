import {Script} from "scripting"
import {refresh} from "./refresh"
async function main(){try{await Dialog.alert({title:"上海气象预警",message:await refresh(),buttonLabel:"完成"})}catch(e){await Dialog.alert({title:"刷新失败",message:String(e),buttonLabel:"确定"})}finally{Script.exit()}}
void main()
