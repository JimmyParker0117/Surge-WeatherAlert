# 上海气象预警 · Rootless v1.1

与 Surge 版独立，不覆盖主脚本。建议并行保留原来的 Surge 定时通知。

## 安装
1. 下载同目录 `ShanghaiWeatherAlert.js`，从文件 App 分享至 Rootless 或复制完整代码到 Rootless 新脚本。
2. 在 Rootless 前台运行。若有当前预警并获得系统许可，会启动实时活动；若无预警，只渲染小组件。
3. 测试：编辑脚本顶部 `PREVIEW = true`，手动运行，能显示标有测试的模拟预警（修改 `PREVIEW_TYPE` 和 `PREVIEW_LEVEL` 可逐个预览），不会写入真实状态或发送通知。测试后设回 false，再运行即可结束测试活动。
4. 可添加 Rootless 小组件并选中本脚本。它请求每 10 分钟刷新一次，但由 iOS 决定实际调度。也可通过系统快捷指令定时执行 Rootless 脚本。
5. 如需 Rootless 自身发送通知，将 `LOCAL_NOTIFICATIONS = true`。默认 false，避免与现有 Surge 通知重复。首次运行会把当前目标预警记为新事件。
6. iPhone 设置中允许 Rootless 的实时活动（以及需要时的通知）。

## 限制
- Rootless 官方 API 要求前台启动 Live Activity；后台运行仅可更新或结束已存在的活动，首次预警或 8 小时到期后不能保证自动启动。
- 只筛选明确的上海全市及宝山区，不纳入中心城区或其他区。解除按两次成功查询均缺失且间隔至少 9 分钟判断为退出有效列表，不冒充官方解除。
- 网络异常不判断解除；活动不续刷新，组件提示检测异常。AQI 使用上海市中心估算，与 Surge V3.7 同一数据源；最多每 30 分钟更新，阈值 >100。
- 灵动岛（紧凑、最小、展开）、锁屏和小组件使用统一 SF Symbols 单色线条图标；按官方等级着色，不使用网络图片。普通通知逻辑保持原样。
- 上海官方 13 类均有对应且互不相同的图标组合（台风、暴雨、暴雪、寒潮、大风、低温、霜冻、高温、雷电、冰雹、大雾、霾、道路结冰）；兼容 Surge 仓库全部 44 种预警名称及其他常见类型，未来未知类型使用通用警告三角形。图标为非官方视觉样式，不替代官方预警标志。
- 预览：`PREVIEW = true`，例如 `PREVIEW_TYPE = '暴雨'`、`PREVIEW_LEVEL = '橙色'`。用完将 PREVIEW 恢复 false。
- 无须 API Key 或自建服务。没有保证定时唤醒的后台权限；不可替代官方预警。
- 已通过 Node 语法检查、模拟预警数据与模拟 Rootless API 测试；仍需真机验证。
- 参考 https://rootless.info/docs/liveactivity/ 、 https://rootless.info/docs/http/ 、 https://rootless.info/docs/storage/ 。
