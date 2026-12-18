# 上海气象预警 · Surge iOS

在 Surge 的「模块」中通过 URL 安装：

```text
https://raw.githubusercontent.com/JimmyParker0117/Surge-WeatherAlert/main/ShanghaiWeatherAlert.sgmodule
```

如果你已经启用了本地版模块，请先关闭它，再启用远程版，避免重复运行。

已安装远程版的用户，可以在 Surge iOS 5.9.0 或更新版本中长按「上海气象预警」，先选「检查更新」，再选「编辑参数」。`weather` 控制气象预警，`aqi` 控制美国 AQI 提醒。两项默认填 `1`（开启），填 `0` 即停止该项检测和提醒。

模块每 10 分钟检查一次上海全市及宝山区气象灾害预警，也设置了每 600 秒检查远程脚本更新。首次发现预警或预警等级改变时通知一次，持续生效时静默。连续两次正常查询均未发现该预警后，提示预警已退出有效列表。是否正式解除以官方发布为准。

气象通知按预警类型和等级选用 [NaTyphoon 气象预警图标总览](https://www.natyphoon.top/website/Viewer/?Read=WAS) 所列的 44 类、149 张标志。全部裁除留白并转为正方形 PNG 附件。未收录的组合使用方形通用图标，AQI 提醒也使用方形图标。地方性预警标志以当地气象台发布为准。

同一模块也检查上海市中心的美国 AQI。检测日志会显示数值。AQI 达到 101 时通知一次，通知包含 AQI 数字和等级。持续超过 100 时静默，回到 100 或以下后再次超过才提醒。

AQI 是 [Open-Meteo](https://open-meteo.com/en/docs/air-quality-api) 提供的 [CAMS Global](https://atmosphere.copernicus.eu/) 模型估算，代表上海市中心附近的网格点。等级参照 [美国 EPA 的 AirNow 指南](https://www.airnow.gov/aqi/aqi-basics/)。
