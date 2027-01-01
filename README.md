# 小鲸鱼 ChatGPT 限额挂件

> [!IMPORTANT]
> **本项目是基于 [dsh-whale-widget](https://github.com/MeteorNOX/DeepSeek-Balance-Whale-Widget) 的非官方改版，不是原项目的官方版本，也不代表原作者发布。**
>
> **原项目：** dsh-whale-widget  
> **原作者：** MeteorNOX（Copyright © 2026 MeteorNOX）  
> **原版仓库：** <https://github.com/MeteorNOX/DeepSeek-Balance-Whale-Widget>  
> **本改版基线：** `dsh-whale-widget@0.5.1`  
> **本改版重点：** 保留原版挂件的角色、气泡、菜单、提醒、音效、MOD 与桌面模式，把主要显示数据改为本机 Codex 的 ChatGPT 5 小时 / 每周限额。

| 项目 | 信息 |
| --- | --- |
| 上游原版 | `dsh-whale-widget` |
| 原作者 | MeteorNOX |
| 原版链接 | <https://github.com/MeteorNOX/DeepSeek-Balance-Whale-Widget> |
| 基于版本 | `v0.5.1` |
| 本仓库性质 | 非官方社区改版，保留原版署名与素材说明 |
| 本改版包名 | `dsh-whale-widget-chatgpt` |
| 当前版本 | `0.5.1-chatgpt.9` |

> [!WARNING]
> **免责声明：** 本项目与 MeteorNOX、DeepSeek、OpenAI 均无隶属、赞助、授权或官方关联。`dsh-whale-widget`、小鲸鱼角色、相关图片、音效与标识的权利归原作者及相应权利人所有；本仓库仅提供基于原版的非官方修改与 GPT/Codex 限额适配，不主张对原版素材拥有所有权。额度数据仅为本机 Codex 快照的参考展示，请以 OpenAI 官方页面为准。本改版按“现状”提供，不保证适用于所有 DSH/Codex 版本，也不对使用或无法使用造成的损失承担责任；原版许可证与素材许可范围以 [LICENSE](LICENSE)、[PROVENANCE.md](PROVENANCE.md) 和 [NOTICE.md](NOTICE.md) 为准。

> **一句话介绍：** 原版 **dsh-whale-widget** 的 ChatGPT/Codex 限额改版：保留小鲸鱼、气泡、菜单、角色、音效、提醒、MOD 和桌面模式，把主要显示数据换成 ChatGPT 的 5 小时与每周限额。

[![Version](https://img.shields.io/badge/version-0.5.1--chatgpt.9-2f6fed?style=flat-square)](package.json)
[![License](https://img.shields.io/badge/license-MIT-219966?style=flat-square)](LICENSE)
[![Platform](https://img.shields.io/badge/DeepSeek%20Harness-0.4.0--rc.2-4b5563?style=flat-square)](package.json)

![DSH 中实际显示的小鲸鱼 ChatGPT 限额气泡](docs/chatgpt-bubble.png)

这是一个非官方社区改版，基于 [MeteorNOX/DeepSeek-Balance-Whale-Widget](https://github.com/MeteorNOX/DeepSeek-Balance-Whale-Widget) `v0.5.1` 的完整客户端与内核制作。它不是只显示数字的独立面板，而是从原版客户端直接移植并改造的完整挂件。

## 特性

### ChatGPT / Codex 限额

- 第一次点击小鲸鱼显示大号 **5 小时窗口剩余百分比**。
- 下方一行显示 5 小时窗口重置倒计时。
- 另一行用进度条显示 **每周窗口剩余百分比**，并显示重置倒计时。
- 窗口过了重置时间后会显示待刷新状态，不再把过期百分比当作当前值。
- 没有本机 Codex 记录、读取失败或额度窗口到期时都有明确提示。
- 固定为 ChatGPT 本机限额模型，不提供新增 DeepSeek 或其他厂商模型的入口。

### 原版交互与提醒能力

- 原版鲸鱼角色、冬装/普通款、表情和角色编辑保留。
- 点击气泡、随机语句/图片、气泡边框、分栏泡泡和自定义模块编辑器保留。
- 大小、透明度、音效与音量、气泡全局开关、吸附翻转、资源管理保留。
- **权限确认、授权审批、提问等待提示完整保留**：继续走原版 `wait.json → pollWaitState → 冒泡/音效/系统通知` 链路。
- **任务结束提示保留**：每轮结束时仍会触发气泡、任务结束音、桌面提醒和系统通知，内容改为 ChatGPT 限额摘要，不再显示 DeepSeek 金额。
- 手手打字、桌面模式、音频律动三个原版 MOD 与桌面位置保存保留。
- 继续使用 `$DSH_HOME/whale-widget/` 下的原版数据，升级后旧角色、音效、气泡与桌面位置可直接沿用。
- **插件切换自愈**：原版与本插件共用页面级鲸鱼内核；如果内核被其他插件实例卸载，本插件会在约 1 秒内把它重新挂载到自己的容器。仍不建议同时启用两版，自愈只是误操作后的恢复保护。

## 数据从哪里来

数据来自本机 Codex 最近一次写入会话的官方限额快照：

```text
~/.codex/sessions/**/*.jsonl
  -> payload.type == "token_count"
  -> payload.rate_limits.primary   (5 小时窗口)
  -> payload.rate_limits.secondary (每周窗口)
```

如果设置了 `CODEX_HOME`，插件会读取该目录下的 `sessions`。Host 只取尾部片段，不整文件加载大型会话。

- **不读取** `auth.json`、登录令牌、Cookie 或 API Key。
- **不发送** 额度查询请求，不需要 OpenAI API Key。
- **不上传** 提示词、会话内容或账号标识。
- 只在本机提取已用百分比、窗口长度、重置时间和额度状态。
- 本机 Codex 没有新的活动时快照不会更新；在另一台设备上使用 ChatGPT 不会实时同步到本机。
- 不包含 ChatGPT 网页版的聊天次数限制。

## 安装

### 环境要求

- DeepSeek Harness（DSH）`0.4.0-rc.2` 或兼容版本。当前在 Windows 桌面客户端的 DSH `0.4.0-rc.2` 上验证。
- 本机安装并登录过 Codex，至少使用过一次，让 Codex 写入本地限额快照。
- 本插件没有构建步骤和额外运行时依赖。

### 安装步骤

1. 在 GitHub 下载本仓库 ZIP，或克隆本仓库后取得 `dsh-whale-widget-chatgpt` 目录。
2. 在 DSH 的插件页先**停用原版 `dsh-whale-widget`**。
3. 在插件页选择「添加插件 / Add plugin」并指向本目录 `dsh-whale-widget-chatgpt`。
4. 确认插件「小鲸鱼 ChatGPT 限额挂件」已启用。
5. 如果页面没有立即显示，重新加载 DSH 页面；桌面模式需要已安装原版的桌面组件（Electron）。

> **不要同时启用 `dsh-whale-widget` 和本插件。** 两者使用相同的 `/dsh-whale/` 路由、`$DSH_HOME/whale-widget/` 数据目录和页面挂载标识，同时启用会互相覆盖。原版已安装的，只需要停用，不必删除。

## 使用

- **点击小鲸鱼**：查看最新 ChatGPT 限额气泡；再次点击进入原版随机语句/图片。
- **菜单按钮 / 右键角色**：打开原版菜单；底部按钮「ChatGPT 限额」打开额度子页，可点「刷新」重新读取本机 Codex 会话。
- **提示与音效设置**：按压音效、任务结束提示、提问提示、授权提示、系统通知与音量设置仍可使用。
- **任务结束**：DSH 一轮结束后会弹出「任务结束 · ChatGPT 限额」提醒，摘要包含 5 小时与每周剩余比例；是否冒泡、音量与任务结束音沿用原版设置。
- **刷新周期**：界面可见时约每 60 秒重新读取一次本机 Codex 记录。

## 与原版的差异

| 功能 | 本版行为 |
| --- | --- |
| 主余额数据 | 改为本机 Codex 的 ChatGPT 5 小时 / 每周限额 |
| 模型列表 | 固定为 ChatGPT 本机限额，不提供新增其他模型 |
| 权限 / 提问 / 授权等待提示 | 保留原版链路、冒泡、音效与系统通知 |
| 任务结束提示 | 保留气泡、声音与系统通知，内容改为 ChatGPT 限额摘要 |
| DeepSeek 钱包、余额预警、峰谷提示、联网校时 | 停用并从提示设置隐藏 |
| DeepSeek 每轮费用内容编辑 | 隐藏旧的费用内容编辑器，任务结束摘要由实时 GPT 限额生成 |
| 「小鲸鱼记账」子页 | 改为 ChatGPT 限额概览，不显示 DeepSeek 消费历史 |
| 自定义气泡调色板 | 保留文本、随机图文、对话名、图片与 ChatGPT 额度模块；隐藏 DeepSeek 余额、峰谷和 DSH token 统计模块 |
| 角色、音效、气泡框、MOD、桌面模式 | 保留原版功能与数据 |

## 隐私与安全

- 插件只读取本机 Codex 的 `sessions` JSONL 文件，不读取登录凭据。
- Host 路由返回的额度数据不含提示词、会话正文、账号 ID 或令牌。
- 不发起任何额度查询网络请求。
- 设置与素材存放在 `$DSH_HOME/whale-widget/`，仓库本身不包含任何用户数据。

## 常见问题

**没看到小鲸鱼？**  
先确认原版 `dsh-whale-widget` 已停用、本插件已启用，并重新加载 DSH 页面。若曾误开原版后再停用，`0.5.1-chatgpt.9` 会在约 1 秒内自动重新挂载内核；如果仍未出现，把本插件的开关停用再启用一次，或重启 DSH。若原版处于桌面模式，检查桌面进程是否已启动。

**显示「暂无记录」？**  
先用本机 Codex 发起或完成一次对话，再回到菜单点「刷新」。插件不会向 ChatGPT 服务端发请求；它只读取 Codex 已写入本机的记录。

**5 小时窗口显示「已重置 · 待刷新」？**  
本机快照的重置时间已经过去。实际额度窗口通常已经归零，但需要本机 Codex 再次活动后才会写入新的观测值。

**为什么看不到某些原版设置？**  
DeepSeek 专属的钱包、峰谷、校时、消费历史和 DSH token 统计不再适用，相关入口已隐藏。权限、提问、授权与任务结束提醒仍在。

**打开后额度一直是旧的？**  
在本机使用一次 Codex 后，快照才会更新；在别的设备上消耗额度不会立刻反映到本机快照。

## 开发与验证

```bash
# 语法检查
npm run check

# 运行 8 项自动化测试
npm test
```

测试覆盖：本机快照读取、跨文件取最新、大文件尾部读取、过期窗口、ChatGPT 额度计划转换、原版 UI 保留、权限/提问/授权等待与任务结束提示的接线、插件切换后的内核自动重挂载、清单与语言资源。

### 目录结构

```text
dsh-whale-widget-chatgpt/
├─ assets/                 # 原版客户端内核、角色、音效、MOD 与客户端入口
├─ docs/chatgpt-bubble.png # 实际运行截图
├─ lib/
│  ├─ index.js             # 在原版 Host 基础上接入 ChatGPT 本地限额
│  ├─ chatgpt-quota.mjs    # Codex JSONL 限额读取与计划转换
│  └─ desktop/             # 原版桌面模式 Supervisor、Electron 壳与组件
├─ locale/                 # 插件页中英文标题与说明
├─ tests/                  # Node.js 自动化测试
├─ index.js                # DSH 本地入口包装，转发到 lib/index.js
├─ cordis.patch.yml        # DSH bundle 挂载声明
├─ MOD-API.md              # 原版 MOD 开发接口文档
├─ PROVENANCE.md           # 原素材来源与许可范围
└─ package.json
```

## 贡献

欢迎提交 Issue 和 Pull Request，尤其是：

- 适配不同 DSH / Codex 版本；
- 改进 5 小时 / 每周限额解析与异常状态；
- 修复原版交互在 ChatGPT 数据下的边界问题；
- 为权限、任务结束等提醒链路补充跨平台验证。

提交前请先运行 `npm test`。请勿在 Issue 或截图中公开 `auth.json`、令牌、账号 ID 或私人会话内容。

## 许可证与素材

- 本项目代码基于 `dsh-whale-widget@0.5.1`，沿用 MIT 许可证，见 [LICENSE](LICENSE)。
- 原版素材的来源与许可范围见 [PROVENANCE.md](PROVENANCE.md)；其中角色图片、部分音效与第三方动图并非全部采用 MIT，分发时请保留该说明，不要将受限制素材单独再许可。
- 修改说明与非官方声明见 [NOTICE.md](NOTICE.md)。
- 本项目与 OpenAI、DeepSeek、MeteorNOX 均无隶属或官方关联。DeepSeek、ChatGPT、Codex、OpenAI 等名称仅用于说明兼容对象。

## English overview

**Whale ChatGPT Limits Widget** is an unofficial DeepSeek Harness plugin based on the full `dsh-whale-widget` v0.5.1 codebase. It keeps the original whale, speech bubbles, menu, characters, sounds, approval/question wait prompts, task-end reminders, MODs and desktop mode, while replacing the main balance view with the 5-hour and weekly ChatGPT limits found in local Codex session snapshots.

Original project: **dsh-whale-widget** by **MeteorNOX** — <https://github.com/MeteorNOX/DeepSeek-Balance-Whale-Widget>. This repository is a community fork and is not an official release by the original author.

- Reads only local Codex `rate_limits` snapshots; no tokens, API keys, or quota network requests.
- First click shows remaining 5-hour percentage, reset countdown, and a weekly remaining progress bar.
- Permission approvals, user questions, and task-end notifications remain active; task-end content now summarizes GPT limits instead of DeepSeek spend.
- Since `0.5.1-chatgpt.9`, the ChatGPT overlay automatically remounts the shared page-level kernel if another plugin instance unmounts it (for example, after the original plugin is toggled off again).
- Do not enable it together with `dsh-whale-widget`; both use the same routes and data directory.
- Requires DeepSeek Harness `0.4.0-rc.2`-compatible profile and a local Codex installation. Tested on Windows DSH Desktop.
- Code is MIT; asset licenses are described in [PROVENANCE.md](PROVENANCE.md). This is an unofficial community fork and is not affiliated with OpenAI or DeepSeek.

## 致谢

- 原版挂件：[MeteorNOX/DeepSeek-Balance-Whale-Widget](https://github.com/MeteorNOX/DeepSeek-Balance-Whale-Widget)
- ChatGPT/Codex 版思路与 Codex 小鲸鱼社区：[Yang-huai406/Codex-Whale-Public](https://github.com/Yang-huai406/Codex-Whale-Public)
- 所有原版角色、音效、MOD 与问题反馈的贡献者

本项目为非官方社区改版，与上述项目维护者及 OpenAI、DeepSeek 均无隶属关系。
