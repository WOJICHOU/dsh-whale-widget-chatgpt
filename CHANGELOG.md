# 更新日志

本项目是 **MeteorNOX** 的 **dsh-whale-widget** 的非官方改版，基于 `dsh-whale-widget@0.5.1`，不是原项目的官方版本。原作者与原版仓库：<https://github.com/MeteorNOX/DeepSeek-Balance-Whale-Widget>。原版 0.5.1 及更早版本的历史见上游仓库。

## 0.5.1-chatgpt.8 — 2027-01-01

首个可公开上传的 ChatGPT/Codex 限额完整改版。

### 新增

- 接入本机 Codex `sessions` 的 `rate_limits` 快照，读取 5 小时与每周窗口。
- 第一次点击气泡显示 ChatGPT 限额：大号 5 小时剩余比例、重置倒计时、每周剩余进度条。
- Host 新增 `chatgpt_codex` 额度适配，通过原版订阅额度 UI 显示本机限额，不读取登录令牌、不联网查询。
- 重置时间过期后自动显示待刷新，不继续显示过期百分比。
- 展示「任务结束 · ChatGPT 限额」气泡、系统通知与任务结束音，保留原版每轮结算提醒链路。
- 新增 `lib/chatgpt-quota.mjs` 与 7 项自动化测试，覆盖快照读取、跨文件取最新、大文件尾部读取、过期窗口、计划转换与提醒接线。

### 保留

- 权限确认、授权审批、提问等待提示仍走原版 `wait.json` 链路。
- 角色、气泡框、随机图文、声音、吸附翻转、资源管理、MOD 与桌面模式保留。
- 继续使用 `$DSH_HOME/whale-widget/` 下的原版角色、气泡与桌面位置数据。

### 调整

- 主菜单底部入口改为「ChatGPT 限额」，只保留固定的 ChatGPT 本机限额模型。
- 「任务结束提示」改为显示 ChatGPT 限额摘要，隐藏旧的 DeepSeek 费用内容编辑器。
- 隐藏 DeepSeek 钱包、余额预警、峰谷提示、联网校时、消费历史和 DSH token 统计入口。
- 自定义气泡调色板保留文本、随机图文、对话名、图片与 ChatGPT 额度模块，移除 DeepSeek 专属模块。
- 界面标题与桌面 Electron 窗口改为「小鲸鱼 ChatGPT 限额」。

### 验证

- 在 Windows DSH Desktop `0.4.0-rc.2` 上实际显示 GPT 限额气泡、原版菜单和 ChatGPT 限额子页。
- 自动化测试 7/7 通过。
- 原版 `dsh-whale-widget` 已停用；不要与本插件同时启用。
