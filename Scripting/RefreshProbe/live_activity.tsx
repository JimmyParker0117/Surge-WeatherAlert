import { LiveActivity, LiveActivityUI, LiveActivityUIExpandedBottom, HStack, VStack, Text, Image } from "scripting"
export const ACTIVITY_NAME = "WeatherRefreshProbe"
export type ProbeState = { count: number; time: string; source: string; weather: string; aqi: string; activity: string }
function Content({count,time,source,weather,aqi}:ProbeState) {
  return <VStack spacing={6}>
    <Text font="caption" foregroundStyle="secondary">刷新测试 · {source}</Text>
    <HStack spacing={16}>
      <VStack spacing={2}><Image systemName="clock.arrow.circlepath" foregroundStyle="systemBlue"/><Text font="headline">#{count}</Text></VStack>
      <VStack spacing={2}><Text font="title2">{time}</Text><Text font="caption">{weather} · {aqi}</Text></VStack>
    </HStack>
  </VStack>
}
export const TestActivity = LiveActivity.register<ProbeState>(ACTIVITY_NAME, state =>
  <LiveActivityUI content={<Content {...state}/>}
    compactLeading={<Image systemName="clock.arrow.circlepath" foregroundStyle="systemBlue"/>}
    compactTrailing={<Text>#{state.count}</Text>}
    minimal={<Image systemName="clock.arrow.circlepath"/>}>
    <LiveActivityUIExpandedBottom><Content {...state}/></LiveActivityUIExpandedBottom>
  </LiveActivityUI>
)
