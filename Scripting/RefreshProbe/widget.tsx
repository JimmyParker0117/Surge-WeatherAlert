import { Widget, VStack, HStack, Image, Text } from "scripting"
import { readRecord } from "./state"
const r=readRecord()
Widget.present(<VStack spacing={5}>
  <HStack spacing={5}><Image systemName="clock.arrow.circlepath" foregroundStyle="systemBlue"/><Text font="caption">刷新测试 · #{r.count}</Text></HStack>
  <Text font="title2">{r.time}</Text>
  <Text font="caption">{r.source} · {r.activity}</Text>
  <Text font="caption">{r.weather} · {r.aqi}</Text>
  <Text font="caption2" foregroundStyle="secondary">小组件{r.widget}</Text>
</VStack>)
