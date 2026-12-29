// Storage is an injected global in Scripting.
import type { ProbeState } from "./live_activity"
export const KEY = "refresh-probe-v1"
export type RecordState = ProbeState & { id: string | null; shortcutRuns: number; widget: string; at: number }
export function readRecord(): RecordState {
  return Storage.get<RecordState>(KEY) ?? {count:0,time:"--:--:--",source:"未运行",weather:"天气 —",aqi:"IQAir —",activity:"未启动",id:null,shortcutRuns:0,widget:"未请求",at:0}
}
