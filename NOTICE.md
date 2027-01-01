# NOTICE

> **重要署名与免责声明**
>
> 本仓库是 **MeteorNOX** 的 **dsh-whale-widget** 的非官方改版，基于其 `v0.5.1` 制作，不是原项目的官方版本。  
> 原作者：**MeteorNOX**（Copyright © 2026 MeteorNOX）  
> 原版仓库：<https://github.com/MeteorNOX/DeepSeek-Balance-Whale-Widget>  
> 本项目与 MeteorNOX、DeepSeek、OpenAI 均无隶属、赞助、授权或官方关联。

## 上游项目

本仓库是 **dsh-whale-widget** 的非官方社区改版，基于：

- 项目：`MeteorNOX/DeepSeek-Balance-Whale-Widget`
- 基线版本：`v0.5.1`
- 上游地址：<https://github.com/MeteorNOX/DeepSeek-Balance-Whale-Widget>
- 上游许可证：MIT，Copyright (c) 2026 MeteorNOX

## 本仓库修改

与上游 `v0.5.1` 相比，本仓库主要修改包括：

- 新增 `lib/chatgpt-quota.mjs`：读取本机 Codex 会话的 `rate_limits` 快照并转换为原版订阅额度结构。
- 在 Host 的模型列表中固定提供本机 ChatGPT 限额模型，不读取登录令牌，不发送额度网络请求。
- 将第一次点击气泡改为显示 ChatGPT 5 小时与每周限额。
- 将任务结束气泡、任务结束音与系统通知改为 ChatGPT 限额摘要。
- 权限确认、提问与授权等待提示沿用原版链路。
- 隐藏 DeepSeek 专属的钱包、峰谷、联网校时、费用内容编辑器、消费历史与 DSH token 统计入口。
- 新增自动化测试与 GitHub 发布文档。

## 素材许可说明

代码与本仓库中标注为 MIT 的角色图片、音效沿用上游 MIT 许可证。其他动图、音效、角色和第三方组件按 `PROVENANCE.md` 与各自 LICENSE 文件分发；它们不因收录在本仓库中而自动改为 MIT。上传、再分发或二次使用前请先阅读 `PROVENANCE.md`。

## 非官方声明

本项目与 OpenAI、DeepSeek、MeteorNOX 均无隶属、赞助或官方关联。`DeepSeek`、`ChatGPT`、`Codex`、`OpenAI` 等名称仅用于说明兼容对象与数据来源。`dsh-whale-widget-chatgpt` 不是官方 OpenAI 产品，也不是 DeepSeek Harness 的官方插件。

## 免责声明

- 本仓库仅提供对原版 `dsh-whale-widget` 的非官方修改与 ChatGPT/Codex 限额适配，不主张对原版项目名称、角色形象、图片、音效或其他原版素材拥有所有权。
- 原版代码与原版素材的版权归 MeteorNOX 及相应权利人所有；使用、复制或再分发时请遵守 `LICENSE`、`PROVENANCE.md`、各平台条款与适用法律。
- 限额数据来自本机 Codex 会话中最近一次保存的快照，仅用于个人参考，可能存在延迟、缺失或与 OpenAI 官方页面不一致；实际额度、重置时间和计费以 OpenAI 官方为准。
- 本改版按“现状”提供，不附带任何明示或默示担保；因使用、无法使用或依赖本插件导致的任何直接或间接损失，由使用者自行承担。
