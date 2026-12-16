# 上海气象预警 · Surge iOS

在 Surge 的「模块」中通过 URL 安装：

```text
https://raw.githubusercontent.com/JimmyParker0117/Surge-WeatherAlert/main/ShanghaiWeatherAlert.sgmodule
```

如果你已经启用了本地版模块，请先关闭它，再启用远程版，避免重复运行。

模块每 10 分钟检查一次上海全市及宝山区气象灾害预警，也设置了每 600 秒检查远程脚本更新。首次发现预警或预警等级改变时通知一次，持续生效时静默。连续两次正常查询均未发现该预警后，提示预警已退出有效列表。是否正式解除以官方发布为准。
