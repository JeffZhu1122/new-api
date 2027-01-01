# new-api 二开功能说明（Fork Features）

本文档记录本仓库（`JeffZhu1122/new-api`）相对上游 `QuantumNous/new-api` 所做的全部二次开发内容，供团队成员理解每个功能的动机、实现位置、配置方式和已知限制，并作为后续与上游同步时的冲突排查索引。

| 项目 | 值 |
|---|---|
| 上游基线（merge-base） | `080997bf2` — 2026-12-03 `fix(relay): Claude 流开始输出后不再换渠道重试，上游 error 转给客户端 (#8550)`（`v1.0.0-rc.52`） |
| 最近一次同步 | 2026-12-04，rebase 到 `080997bf2`，冲突与适配见 §19.4 |
| fork 专有提交数 | 92 个（含本文档相关提交） |
| 变更规模 | 502 个文件，+54512 / −3080 行（不含本文档） |

同步策略：fork 采用 **rebase 到上游 main** 的方式跟进，因此 `git log 080997bf2..HEAD` 得到的提交就是全部二开内容，提交的作者日期保留了原始开发时间（2026-08-15 起）。注意中间提交不保证独立可编译（例如 `20d115227` 调用了下一个提交才定义的 `AddFailedChannel`），所有描述以 HEAD 代码为准。

---

## 目录

1. [功能总览](#1-功能总览)
2. [基础设施：两张侧表](#2-基础设施两张侧表)
3. [重试：400 关键词重试](#3-重试400-关键词重试)
4. [重试：避开本次请求已失败的渠道](#4-重试避开本次请求已失败的渠道)
5. [渠道级超时](#5-渠道级超时)
6. [免费 token 计数端点（count_tokens / input_tokens）](#6-免费-token-计数端点count_tokens--input_tokens)
7. [用户 × 模型 RPM/TPM 限流](#7-用户--模型-rpmtpm-限流)
8. [渠道级 RPM/TPM 上限](#8-渠道级-rpmtpm-上限)
9. [分组 / 用户模型折扣](#9-分组--用户模型折扣)
10. [渠道输入 token 边界（min/max input tokens）](#10-渠道输入-token-边界minmax-input-tokens)
11. [Anthropic 渠道认证模式](#11-anthropic-渠道认证模式)
12. [新建 / 复制渠道默认禁用](#12-新建--复制渠道默认禁用)
13. [API Key 主分组 + 有序备用分组](#13-api-key-主分组--有序备用分组)
14. [渠道响应头过滤（黑名单 / 白名单）](#14-渠道响应头过滤黑名单--白名单)
15. [渠道额度上限与成本倍率（达上限自动禁用）](#15-渠道额度上限与成本倍率达上限自动禁用)
16. [渠道可用时段（时段外不参与选路）](#16-渠道可用时段时段外不参与选路)
17. [实时 RPM 与 TPM 统计](#17-实时-rpm-与-tpm-统计)
18. [仓库维护类变更](#18-仓库维护类变更)
19. [与上游同步的注意事项](#19-与上游同步的注意事项)
20. [已知限制与测试缺口汇总](#20-已知限制与测试缺口汇总)
21. [附录](#21-附录)
22. [品牌主题层（Aurora Glass）](#22-品牌主题层aurora-glass)
23. [定时清理服务器日志文件](#23-定时清理服务器日志文件)
24. [渠道「出错一律重试」开关](#24-渠道出错一律重试开关)
25. [分组可用模型一览](#25-分组可用模型一览)
26. [root 管理用户的 API 密钥](#26-root-管理用户的-api-密钥)
27. [跨站复制渠道完整配置](#27-跨站复制渠道完整配置)
28. [使用日志：模型名模糊搜索与多渠道筛选](#28-使用日志模型名模糊搜索与多渠道筛选)
29. [使用日志：按输入 / 输出 token 数范围筛选](#29-使用日志按输入--输出-token-数范围筛选)
30. [使用日志：按消耗时长、TTFT 与 HTTP 状态码筛选](#30-使用日志按消耗时长ttft-与-http-状态码筛选)
31. [渠道「零输出时报错」开关](#31-渠道零输出时报错开关)
32. [渠道模型数量与 API 密钥可调用模型](#32-渠道模型数量与-api-密钥可调用模型)
33. [使用日志：按流式 / 非流式筛选](#33-使用日志按流式--非流式筛选)
34. [报错时服务器日志输出上游请求 ID](#34-报错时服务器日志输出上游请求-id)
35. [服务器日志的请求汇总行与报错行中的渠道](#35-服务器日志的请求汇总行与报错行中的渠道)
36. [渠道测试：选择 max_tokens 或 max_completion_tokens](#36-渠道测试选择-max_tokens-或-max_completion_tokens)
37. [渠道报错行带模型名](#37-渠道报错行带模型名)
38. [素材库管理（火山方舟私域素材库）](#38-素材库管理火山方舟私域素材库)
39. [渠道级出站指纹与 HTTP/3](#39-渠道级出站指纹与-http3)
40. [Gemini 原生响应省略 null 字段](#40-gemini-原生响应省略-null-字段)
41. [生图接口接受表单与缺 Content-Type 的请求体](#41-生图接口接受表单与缺-content-type-的请求体)
42. [Kling 插件：路径式模型、4K 与 HDR 计费](#42-kling-插件路径式模型4k-与-hdr-计费)
43. [使用日志：按响应模型与响应模型不一致筛选](#43-使用日志按响应模型与响应模型不一致筛选)
44. [豆包插件：BytePlus 的 Dreamina Seedance 模型名](#44-豆包插件byteplus-的-dreamina-seedance-模型名)
45. [缓存大于输入：识别、记录与用量校正](#45-缓存大于输入识别记录与用量校正)
46. [请求插件：jev 过滤与提问翻译](#46-请求插件jev-过滤与提问翻译)
47. [使用日志：按请求处理记录与插件规则筛选](#47-使用日志按请求处理记录与插件规则筛选)
48. [任务插件：MAGI-2（DMC）](#48-任务插件magi-2dmc)
49. [渠道：响应中的模型名](#49-渠道响应中的模型名)
50. [首页样式、默认界面语言与关闭中文](#50-首页样式默认界面语言与关闭中文)
51. [API 报错的错误类型名](#51-api-报错的错误类型名)
52. [关闭首页或跳转到链接](#52-关闭首页或跳转到链接)
53. [渠道「拒收图片 / 视频」与「记录图片 / 视频请求」开关](#53-渠道拒收图片--视频与记录图片--视频请求开关)
54. [视频插件：HappyWan Prime、Seedance 2.6 与 2.5 的 4K](#54-视频插件happywan-primeseedance-26-与-25-的-4k)
55. [多个服务器地址](#55-多个服务器地址)
56. [特殊域名（空白页）](#56-特殊域名空白页)
58. [访客看到的网页不带原项目标识](#58-访客看到的网页不带原项目标识)（57 是 `feat/multi-region-backends` 分支上的多地区部署）
59. [隐藏公开状态接口](#59-隐藏公开状态接口)
60. [请求 ID 响应头的名字](#60-请求-id-响应头的名字)
61. [两套页面布局：经典与牛皮](#61-两套页面布局经典与牛皮)
62. [按令牌 ID 查看日志](#62-按令牌-id-查看日志)
63. [越权修复：指定渠道的限制与兑换码、套餐权限](#63-越权修复指定渠道的限制与兑换码套餐权限)
64. [渠道「转发厂商扩展参数」开关](#64-渠道转发厂商扩展参数开关)
65. [Claude Messages 报错的类型](#65-claude-messages-报错的类型)

---

## 1. 功能总览

| # | 功能 | 主要提交 | 默认状态 | 存储位置 | 主要影响面 |
|---|---|---|---|---|---|
| 3 | 400 关键词重试 | `20d115227` `5f22a93b0` | 关闭 | options 表（2 个 key） | 重试决策 |
| 4 | 避开已失败渠道 | `274d26fe0` `5f22a93b0` | 关闭 | options 表（3 个 key） | 重试 + 渠道选择 |
| 5 | 渠道级超时 | `c7ed417aa` | 0 = 继承全局 | `channel_extend` | 上游 HTTP 请求 / 流式 |
| 6 | count_tokens / input_tokens 免费端点 | `746188d58` `ce0dca5c8` | 渠道开关默认关 | 渠道 settings JSON | 路由、计费跳过 |
| 7 | 用户 × 模型 RPM/TPM | `3bde0f328` `55673f314` `b7c5bbd2e` | 关闭 | options 表 + `user_extend` | 中间件 |
| 8 | 渠道级 RPM/TPM | `09ac2e64d` | 0 = 不限 | `channel_extend` | 渠道选择 |
| 9 | 分组 / 用户模型折扣 | `6104962f2` `5b114b6cf` | 空 = 1.0 | options 表 + `user_extend` | 计费倍率 |
| 10 | 渠道输入 token 边界 | `e65956272` `0fe0e61f5` | 0 = 不限 | `channel_extend` | 渠道选择 |
| 11 | Anthropic 认证模式 | `455ec8282` | api_key | `channel_extend` | Claude 适配器请求头 |
| 12 | 新建 / 复制默认禁用 | `168dbbafc` | 始终生效 | 无 | 渠道管理 |
| 13 | Key 主分组 + 备用分组 | `f69683a02` | 无变化 | tokens 表既有列 | 鉴权、路由、计费 |
| 14 | 渠道响应头过滤（黑 / 白名单） | `b0a715551` | 关闭 = 复制全部 | `channel_extend` | 上游响应头回传 |
| 15 | 渠道额度上限 + 成本倍率（达上限自动禁用） | 与本文档同一提交 | 0 = 不限 | `channel_extend` | 结算后置状态、渠道启用路径、渠道列表 |
| 16 | 渠道可用时段（时段外不参与选路） | 与本文档同一提交 | 空 = 全天可用 | `channel_extend` | 渠道选择（HTTP + Responses WebSocket）、渠道列表 |
| 17 | 实时 RPM 与 TPM 统计 | 与本文档同一提交 | 开启（`RPM_STATS_ENABLED`），只计数 | Redis（无 Redis 时进程内存） | 分发与结算计数、渠道 / 用户列表、使用日志页统计条 |
| 18 | 移除 GitHub workflows | `a034e98b3` | — | `.github/workflows/` | CI |
| 22 | 品牌主题层（Aurora Glass） | 与本文档同一提交 | 默认预设即生效，其他预设只叠加结构效果 | `web/src/styles/brand.css` + 前端组件 class | 首页、认证页、定价页、控制台、错误页的外观 |
| 23 | 定时清理服务器日志文件 | 与本文档同一提交 | 关闭 | options 表（`log_file_cleanup_setting.*`，7 个 key） | 后台定时任务（每个节点）、日志维护设置页 |
| 24 | 渠道「出错一律重试」开关 | 与本文档同一提交 | 关闭 | `channel_extend` | 重试决策、重试耗尽时返回的错误 |
| 25 | 分组可用模型一览 | 与本文档同一提交 | 始终可用（只读） | 无 | 新增只读接口、API 密钥页 |
| 26 | root 管理用户的 API 密钥 | 与本文档同一提交 | 仅 root 可用 | 无（复用 tokens 表） | 新增 root 接口、二次验证 scope、审计、用户管理与 API 密钥页 |
| 27 | 跨站复制渠道完整配置 | 与本文档同一提交 | 复制仅 root 且需 2FA；粘贴需新建渠道权限 | 无 | 新增 root 接口、只认 2FA 的二次验证 scope、审计、渠道页 |
| 28 | 使用日志：模型名模糊搜索与多渠道筛选 | 与本文档同一提交 | 始终生效 | 无 | 使用日志列表与统计接口的 `channel` 参数、实时 RPM/TPM 过滤、日志页筛选框 |
| 29 | 使用日志：按输入 / 输出 token 数范围筛选 | 与本文档同一提交 | 不填即不过滤 | 无 | 使用日志列表与统计接口（管理员与用户自己）、日志页筛选框 |
| 30 | 使用日志：按消耗时长、TTFT 与 HTTP 状态码筛选 | 与本文档同一提交 | 不填即不过滤 | `logs.first_response_ms`（新列） | 消费日志写入、日志表迁移（含 ClickHouse）、使用日志列表与统计接口、日志页筛选框 |
| 31 | 渠道「零输出时报错」开关 | 与本文档同一提交 | 关闭 | `channel_extend` | 文本生成请求的响应写出、重试与退款、渠道编辑抽屉 |
| 32 | 渠道模型数量与 API 密钥可调用模型 | 与本文档同一提交 | 始终生效（只读） | 无 | `/v1/models` 的模型计算（拆出共用函数）、新增两个只读接口、渠道列表模型列（改为默认显示）、API 密钥模型列 |
| 33 | 使用日志：按流式 / 非流式筛选 | 与本文档同一提交 | 默认「全部」，即不过滤 | 无（用已有的 `logs.is_stream`） | 使用日志列表、统计与导出接口、日志页筛选框 |
| 34 | 报错时服务器日志输出上游请求 ID | 与本文档同一提交 | 始终生效 | 无（用已有的 `logs.upstream_request_id`） | 上游请求 ID 的识别（更多响应头）、每次尝试的重置、服务器日志的报错行 |
| 35 | 服务器日志的请求汇总行与报错行中的渠道 | 与本文档同一提交 | 始终生效 | 无 | 服务器日志文件：每个结算的请求多一行 INFO，报错行带渠道名与分组 |
| 36 | 渠道测试：选择 max_tokens 或 max_completion_tokens | 与本文档同一提交 | 「自动」，即原来按模型名选择 | 无 | 渠道测试接口的 `max_tokens_param` 参数、测试弹窗的选择框 |
| 37 | 渠道报错行带模型名 | 与本文档同一提交 | 始终生效 | 无 | 服务器日志文件的 `channel error` 行末尾多一个 `model` 字段 |
| 38 | 素材库管理（火山方舟私域素材库） | 与本文档同一提交（分 7 步） | 关闭（关闭时默认不拦截 `asset://`） | `asset_library_accounts` / `asset_library_groups` / `asset_library_assets` / `asset_library_verifications`（新表）、`channel_extend.asset_library_account_id`、`user_extend.asset_library`、`asset_library_setting.*` | 新增设置项、火山账号管理、与方舟一致的 `/volc` 接口；上传写入任务日志；转发时校验 `asset://` 并只选绑定了该账号的渠道；「素材库管理」页面（本人的素材组与素材，管理员看全部用户）与权限资源 `asset_library`；未开白账号的真人人像组走刷脸认证；可选把视频请求里的 URL 参考素材自动传入虚拟人像库；管理员可在「编辑用户」里按用户覆盖每用户素材组 / 素材上限 |
| 39 | 渠道级出站指纹与 HTTP/3 | 与本文档同一提交 | 关闭（渠道不选指纹配置、协议不选 HTTP/3、不填测试消息时与原来相同；全局总开关默认开，但没有渠道选用配置时不改变任何请求） | `fingerprint_setting.enabled` / `fingerprint_setting.profiles`；渠道 `setting` 的 `fingerprint_profile` / `http_protocol = "http3"` / `test_message` / `test_max_tokens` | 系统设置「出站指纹」一节；渠道编辑的「指纹配置」、`HTTP/3 (QUIC)`、「测试消息」「测试最大 Tokens」；`GET /api/channel/fingerprint_profiles`；选了配置的渠道的 HTTP 与 Realtime WebSocket 出站连接（TLS ClientHello、HTTP/2 参数、请求头顺序、默认 User-Agent）；新依赖 utls / req / quic-go |
| 40 | Gemini 原生响应省略 null 字段 | 与本文档同一提交 | 关闭（渠道开关；转换路径的修正没有开关） | 渠道 `setting.gemini_omit_null_fields` | Gemini / Vertex AI 渠道的原生生成响应；其他格式转成 Gemini 格式的响应不再写出 `null` |
| 41 | 生图接口接受表单与缺 Content-Type 的请求体 | 与本文档同一提交（分 2 步） | 始终生效 | 无 | `POST /v1/images/generations`：multipart / urlencoded 表单与没有 `Content-Type` 的 JSON 按 JSON 请求处理；上传文件的表单与仍读不到模型的请求返回 400，不再报「分组下模型 dall-e 无可用渠道」 |
| 42 | Kling 插件：路径式模型、4K 与 HDR 计费 | 与本文档同一提交（1.3.0、1.3.1 两步） | 始终生效 | 无 | 内置 `kling` 插件：路径式接口的 2.5 Turbo 到 4.0 Flash 共 7 个模型；kling-4.0 的 4K 与 HDR 按官方价格预扣和结算，不支持的分辨率 / 动态范围在提交前拒绝；Base URL 已以 `/kling` 结尾时不再重复追加 |
| 43 | 使用日志：按响应模型与响应模型不一致筛选 | 与本文档同一提交 | 不填即不过滤 | `logs.response_model`、`logs.response_model_mismatch`（新列）；`options.log_response_model_backfill`（回填完成标记）；系统任务 `log_response_model_backfill` | 消费 / 错误日志写入、日志表迁移（含 ClickHouse）、旧日志回填任务与日志维护页、使用日志列表、统计与导出接口、日志页筛选框 |
| 44 | 豆包插件：BytePlus 的 Dreamina Seedance 模型名 | 与本文档同一提交 | 始终生效 | 无 | 内置 `doubao` 插件 1.6.0 / 1.6.1：声明 BytePlus ModelArk 的 5 个 `dreamina-seedance-*` 模型和火山方舟的 `doubao-seedance-2-5-flash-261115`，可以直接定价和调用；按旧版倍率计价时，各档位用 BytePlus 的 token 单价比例，渠道映射到 ep 时也按声明的模型取比例 |
| 45 | 缓存大于输入：识别、记录与用量校正 | 与本文档同一提交 | 识别与记录始终生效；用量校正为渠道开关，默认关闭 | `channel_extend.usage_correction`（新列） | 文本结算：输入包含缓存的口径下缓存读写超过输入时记 `admin_info.usage_anomaly`，汇总行加 `usage_semantic` / `cache_overflow_tokens` / `usage_anomaly`；开了用量校正的渠道把缓存压到输入以内计费 |
| 46 | 请求插件：jev 过滤与提问翻译 | 与本文档同一提交 | 不建实例、不绑定渠道就不生效 | 请求插件实例（`options` 里的请求插件设置）；渠道 `setting.request_plugins` | 新增内置请求插件 `jev-filter`、`prompt-translate`：绑定的渠道上，新提问先经翻译渠道翻成英文，再由 Jev 按八类（涉未成年人色情、生化放核武器、露骨色情、恶意网络攻击、越狱、其他有害、套取思维链、蒸馏）和大批量蒸馏判断，每一类可单独关闭、记录或拦截；出错时按原请求发送 |
| 47 | 使用日志：按请求处理记录与插件规则筛选 | 与本文档同一提交 | 不选即不过滤 | 无（读已有的 `logs.other`） | 使用日志列表、统计与导出接口的筛选参数；日志页「展开」里的「请求处理」下拉框和管理员的「请求处理规则」输入框 |
| 48 | 任务插件：MAGI-2（DMC） | 与本文档同一提交 | 不绑定渠道就不生效 | 任务插件渠道（类型 61）的 `task_plugin_key` | 新增内置任务插件 `miga`：原生路由 `POST /miga/v2/generations`、`GET /miga/v2/generations/:task_id`，按请求时长计费 |
| 49 | 渠道：响应中的模型名 | 与本文档同一提交 | 不设置即保持上游返回的名字（渠道级，默认不设置） | 渠道 `setting.response_model_rewrite` | 文本生成响应（Chat、Completions、Responses、Claude、Gemini，流式与非流式）发给客户端之前，把其中的模型名换成客户端请求的名字或模型映射后的名字；使用日志仍记上游返回的名字 |
| 50 | 首页样式、默认界面语言与关闭中文 | 与本文档同一提交 | 默认经典首页、跟随浏览器语言、中文开启 | 选项 `interface.home_page_style`、`interface.default_language`、`interface.chinese_disabled`；环境变量 `DISABLE_CHINESE` | 系统设置 →「站点与品牌」→「界面」；`/api/status` 新增 4 个字段；新增「现代」「牛皮」两种内置首页，选它们时认证页、控制台和其他页面也换成同一风格；语言切换、个人设置与登录后的语言按站点规则选择 |
| 51 | API 报错的错误类型名 | 与本文档同一提交 | 不设置即保持 `new_api_error` | 选项 `api_error.type_name` | 系统设置 →「站点与品牌」→「API 报错」；网关自己生成、返回给 API 调用方的报错里，`type` 从 `new_api_error` 换成设置的名字 |
| 52 | 关闭首页或跳转到链接 | 与本文档同一提交 | 显示首页 | 选项 `interface.home_page_disabled`、`interface.home_page_link` | 系统设置 →「站点与品牌」→「界面」→「首页」：显示首页、打开登录页或跳转到链接；`/api/status` 新增 2 个字段 |
| 53 | 渠道「拒收图片 / 视频」与「记录图片 / 视频请求」开关 | 与本文档同一提交 | 三个开关都关闭 | `channel_extend.reject_image_input` / `reject_video_input` / `log_media_input`（新列） | Chat Completions、Responses（HTTP 与 WebSocket）、Claude Messages 请求的渠道选择（随机、令牌指定、会话亲和、重试）；WebSocket 锁定渠道的每一轮；服务器日志每次选中渠道多一行 INFO |
| 54 | 视频插件：HappyWan Prime、Seedance 2.6 与 2.5 的 4K | 与本文档同一提交 | 始终生效 | 无 | 内置 `alibaba` 插件 1.5.2：新增 `happywan-prime`（多 4K 与 HDR，输入视频与输出视频分开计价）；内置 `doubao` 插件 1.7.0：新增 `doubao-seedance-2-6-261215`（720p、1080p、4K），`doubao-seedance-2-5-260628` 增加 4K。规格与价格都按大陆站点的官方文档 |
| 55 | 多个服务器地址 | 与本文档同一提交 | 只有一个地址，与原来相同 | 选项 `ExtraServerAddresses` | 系统设置 →「站点与品牌」→「系统信息」→「其他服务器地址」；登录回调、重置密码链接、付款返回、页面显示的 API 地址、登录会话的来源校验 |
| 56 | 特殊域名（空白页） | 与本文档同一提交 | 没有特殊域名 | 选项 `SpecialDomains` | 系统设置 →「站点与品牌」→「特殊域名」；网页路由最前面的一个处理函数 |
| 58 | 访客看到的网页不带原项目标识 | 与本文档同一提交 | 始终生效 | 无 | 网页源码、JS、CSS；登录 Cookie 与浏览器存储的名字；默认「关于」页、`/500` 页和页脚；更新检查的地址改由管理员接口提供 |
| 59 | 隐藏公开状态接口 | 与本文档同一提交 | 关闭，与原来相同 | 选项 `interface.status_api_hidden` | 系统设置 →「站点与品牌」→「界面」；直接访问 `GET /api/status` 时返回 404，返回内容不带版本号和启动时间；`GET /api/status/update_source` 多返回这两项 |
| 60 | 请求 ID 响应头的名字 | 与本文档同一提交 | 不设置即保持 `X-Oneapi-Request-Id` | 选项 `RequestIdHeader` | 系统设置 →「站点与品牌」→「API 报错」；所有响应里带请求 ID 的响应头换成设置的名字，上游的同名响应头不再转给客户 |
| 61 | 两套页面布局：经典与牛皮 | 与本文档同一提交 | **牛皮布局**（与上游的排布不同） | 选项 `interface.page_layout` | 系统设置 →「站点与品牌」→「界面」→「页面布局」，对全站生效；`/api/status` 新增 `page_layout`；控制台外壳、模型广场、排行榜和所有普通用户页面 |
| 62 | 按令牌 ID 查看日志 | 与本文档同一提交 | 始终生效；不填令牌 ID 即不过滤 | 无（用已有的 `logs.token_id`） | API 密钥页的 ID 列和行菜单「查看日志」；使用日志列表、统计与导出接口的 `token_id` 参数，日志页「令牌 ID」筛选框与日志详情；实时 RPM / TPM 的统计键 |
| 63 | 越权修复：指定渠道的限制与兑换码、套餐权限 | 与本文档同一提交 | 始终生效；兑换码和套餐管理默认仅 root，其他管理员由 root 授权 | 无 | 指定渠道的请求也受令牌模型限制和分组约束；用户编辑页的管理员权限新增「兑换码」「订阅套餐」 |
| 64 | 渠道「转发厂商扩展参数」开关 | 与本文档同一提交 | 按渠道开启，默认关闭 | 无（渠道 `settings` JSON 的 `allow_vendor_params`） | 渠道编辑页「其他设置」；Chat 的 `partial`、Responses 的 `thinking`、Responses 与 Messages 的 `n`、Messages 的 `max_tokens: 0` |
| 65 | Claude Messages 报错的类型 | 与本文档同一提交 | 始终生效，所有渠道 | 无 | Messages 格式的报错：上游没有给错误码时，`error.type` 用上游的类型，不再是 `<nil>` 或缺失 |

所有功能均**默认保持上游行为**：开关默认关闭、数值默认 0、JSON 默认为空，因此把 fork 部署到现有环境不会改变任何既有请求的处理结果（第 12 节"新建默认禁用"是唯一的例外，它只影响新建和复制操作；第 17 节实时统计默认开启，但只计数，不改变请求的处理结果；它改变了使用日志页 RPM / TPM 的口径，见该节"兼容性"；第 22 节品牌主题层对默认预设直接生效，但只改变前端外观，不改变任何功能、接口与数据；第 61 节的页面布局默认是牛皮布局，要用原来的排布需选「经典布局」）。

---

## 2. 基础设施：两张侧表

fork 的原则是**不修改上游 `channels` / `users` 表结构**，所有 fork 专有的按渠道、按用户配置放在两张独立的侧表里，无行即表示"全部继承全局配置"。这样上游对主表做 AutoMigrate 变更时不会产生冲突。

### 2.1 `channel_extend`

- 模型：`model/channel_extend.go`（`ChannelExtend`），迁移：`model/main.go` `migrateDB()` 中的 `DB.AutoMigrate(&Channel{}, &ChannelExtend{}, …)`，纯 GORM AutoMigrate。
- 传输 DTO：`relaykit/dto/channel_extend_settings.go`（`ChannelExtendSettings`），JSON 字段与列同名、全部 `omitempty`。
- 挂载点：`model.Channel.ExtendConfig *dto.ChannelExtendSettings`，标记 `json:"extend_config,omitempty" gorm:"-"`，只作 API 载体不落主表。

| 列 | 类型 | 默认 | 含义 | 所属功能 |
|---|---|---|---|---|
| `channel_id` | int, PK | — | 渠道 ID | — |
| `relay_timeout` | int | 0 | 单次上游请求总超时（秒），0 = 全局 `RELAY_TIMEOUT` | §5 |
| `streaming_timeout` | int | 0 | 流式事件间空闲超时（秒），0 = 全局 `STREAMING_TIMEOUT` | §5 |
| `min_input_tokens` | int | 0 | 估算输入 token 必须 **>** 此值 | §10 |
| `max_input_tokens` | int | 0 | 估算输入 token 必须 **≤** 此值 | §10 |
| `rpm_limit` | int | 0 | 渠道整体每分钟请求上限 | §8 |
| `tpm_limit` | int | 0 | 渠道整体每分钟 token 上限 | §8 |
| `claude_auth_mode` | varchar(16) | `''` | `""` / `api_key` / `oauth` / `auto` | §11 |
| `response_header_mode` | varchar(16) | `''` | `""`（复制全部）/ `blacklist` / `whitelist` | §14 |
| `response_headers` | text | 无 | JSON 字符串数组，过滤涉及的响应头名称 | §14 |
| `cost_ratio` | double | 0 | 成本倍率：每计费 $1 站内额度实际付给上游的美元数，仅用于成本展示 | §15 |
| `quota_limit` | bigint | 0 | 额度上限（quota 单位，`QuotaPerUnit` = $1），累计 `used_quota` 达到即自动禁用，0 = 不限 | §15 |
| `schedule` | text | 无 | JSON `dto.ChannelSchedule`，每周可用时段规则；空 = 全天可用 | §16 |
| `force_retry` | bool | 无（NULL 视为关） | 此渠道的任何报错都重试，跳过状态码 / 错误码 / 关键词规则 | §24 |
| `empty_output_error` | bool | 无（NULL 视为关） | 文本生成回复完全没有输出时视为 `empty_response` 错误 | §31 |
| `usage_correction` | bool | 无（NULL 视为关） | 上游缓存读写超过输入（输入包含缓存的口径）时，缓存最多按输入计费 | §45 |
| `reject_image_input` | bool | 无（NULL 视为关） | 带图片的 Chat Completions / Responses / Claude Messages 请求不进这个渠道 | §53 |
| `reject_video_input` | bool | 无（NULL 视为关） | 带视频的请求不进这个渠道 | §53 |
| `log_media_input` | bool | 无（NULL 视为关） | 带图片或视频的请求发到这个渠道时写一行服务器日志 | §53 |

关键方法与行为：

- `ChannelExtendSettings.Validate()`：超时 `[0, 86400]`，RPM/TPM `[0, MaxInt32]`，输入 token `[0, 10_000_000]` 且两者都 >0 时要求 `max > min`，auth mode 必须是枚举值，成本倍率为 `[0, 1000]` 内的有限数，额度上限 `[0, 2^53 − 1]`（quota 单位），可用时段规则见 §16。`controller/channel.go` `validateChannel()` 调用它，Add/Update/批量接口共用。
- `ChannelExtendSettings.IsZero()`：所有数值为 0（含成本倍率、额度上限）、响应头过滤为空、无时段规则且 auth mode 为 `""` 或 `api_key` 时为真。
- `UpsertChannelExtend(tx, channelId, settings)`：`IsZero()` → 删除该行；否则 `ON CONFLICT(channel_id) DO UPDATE` 全列。`Channel.SaveExtendConfig(tx)` 在 `Channel.Insert()` 和 `BatchInsertChannels` 中调用；`ExtendConfig == nil` 时不动已有行。
- 级联删除：`DeleteChannelExtendByIds` 在 `Channel.Delete()`、`BatchDeleteChannels`、以及新增的 `deleteChannelsWhere`（供 `DeleteChannelByStatus` / `DeleteDisabledChannel` 使用）中调用。
- 读取：`GetChannelExtend(id)` 无行返回零值且 `err == nil`；`GetChannelExtendsByIds(ids)` 按 id 批量读取，供渠道列表 / 搜索接口附带 `extend_config`。
- 缓存：`model/channel_cache.go` 的 `channelExtendIDM map[int]ChannelExtendSettings` 在 `InitChannelCache()` 整表加载，并预填到缓存的 `Channel.ExtendConfig`（渠道选择在持锁路径中读取，避免锁内查库）。`GetChannelExtendSettings(id)`：内存缓存开启时查 map，否则查库。
- 请求链路：`middleware/distributor.go` `SetupContextForSelectedChannel` 写入 `constant.ContextKeyChannelExtendSetting` → `relay/common/relay_info.go` `InitChannelMeta` 拷入 `ChannelMeta.ChannelExtendSetting`，适配器由此读取。
- 管理 API：`GET /api/channel/:id` 与列表 / 搜索接口（`GetAllChannels` / `SearchChannels`）的每一行仅在非零时附带 `extend_config`；`PUT /api/channel/` 仅在请求 JSON **显式包含** `extend_config` 键时写入（显式 `null` 视为清除，缺键则不改）；`CopyChannel` 单独读取并随克隆写入。
- 权限：`controller/channel_authz.go` `channelHasSensitiveChanges` 把 `extend_config` 的任何变化视为敏感变更，需要 `authz.ChannelSensitiveWrite` 权限；原值读取失败时 fail-closed。
- 前端：`web/src/features/channels/lib/channel-form.ts` `buildExtendConfig()` 在 create 与 update payload 中总是携带 `extend_config`（全零即清除）；`transformChannelToFormDefaults` 从 `channel.extend_config?.*` 回填。字段在编辑抽屉 `other` 页签的 **"渠道额外设置（Channel Extra Settings）"** 卡片中，任一值 > 0 时卡片自动展开。

测试：`model/channel_extend_test.go`（生命周期、限流列持久化、无内存缓存时回退查库、单删 / 批删级联）、`relaykit/dto/channel_extend_settings_test.go`（Validate / IsZero）、`controller/channel_authz_test.go`（extend 变化敏感 / 原样回传不敏感 / null 清除敏感）。

### 2.2 `user_extend`

- 模型：`model/user_extend.go`（`UserExtend`），主键 `user_id`，`model/main.go` 已加入 AutoMigrate。

| 列 | 类型 | 含义 | 所属功能 |
|---|---|---|---|
| `user_id` | int, PK | 用户 ID | — |
| `rate_limit` | text | JSON `dto.RateLimitOverride`，用户级 RPM/TPM 覆盖 | §7 |
| `model_discount` | text | JSON `map[string]float64`，用户级模型折扣 | §9 |
| `asset_library` | text | JSON `model.AssetLibraryLimits`，用户级素材库上限覆盖 | §38 |

- 写入：`UpdateUserRateLimitOverride` / `UpdateUserModelDiscount` / `UpdateUserAssetLibraryLimits` 用 `clause.OnConflict` 按 `user_id` upsert 且只更新各自的列；内容为空时清空该列，并在**所有覆盖列都为空**时删除整行（`deleteEmptyUserExtend`）。
  - 后加的列在已有行里是 NULL（MySQL 的 TEXT 列不能设默认值），所以判空用 `COALESCE(列, '') = ''`。否则 §38 加列前写入的行，在清掉其他覆盖后永远删不掉。
- 缓存：Redis key `user_extend_rl:<userId>` / `user_extend_md:<userId>` / `user_extend_al:<userId>`，TTL `common.RedisKeyCacheSeconds()`，写穿透，`"null"` 作负缓存。
- 传输：`model.User` 上新增 `RateLimit *dto.RateLimitOverride`（`json:"rate_limit"`）、`ModelDiscount map[string]float64`（`json:"model_discount,omitempty"`）与 `AssetLibraryLimits *model.AssetLibraryLimits`（`json:"asset_library_limits,omitempty"`），均 `gorm:"-:all"`，只作 `GET/PUT /api/user/` 的载体。更新语义：字段缺省 `nil` = 不改动，`{}` = 清除。

测试：`model/user_extend_test.go`（前两列各自 round-trip、清一列不影响另一列、全部清空才删行）；`asset_library` 列见 §38 第 7 步的测试。

---

## 3. 重试：400 关键词重试

### 动机

上游默认可重试状态码为 `100-199,300-399,401-407,409-499,500-503,505-523,525-599`（`setting/operation_setting/status_code_ranges.go`），**400 被有意排除**。但部分上游厂商会把"换一个渠道就能成功"的错误（内容策略拦截、invalid prompt、某些模型参数不兼容）以 400 返回。本功能允许运营配置关键词，当 400 错误文本命中时强制重试到其他渠道。

### 实现

- 判定位置：`service/relay_error.go` `DecideRelayRetry(c, err, retryTimes)`。判定顺序为：err==nil → strict session → pinned channel → `IsChannelError` → `IsSkipRetryError` → **`retryTimes <= 0` 停止** → 2xx → 状态码越界 → always-skip（504/524、`ErrorCodeBadResponseBody`）→ **fork 插入点** → `ShouldRetryByStatusCode`。

  ```go
  if code == http.StatusBadRequest && operation_setting.AutomaticRetryKeywordsEnabled && len(operation_setting.AutomaticRetryKeywords) > 0 {
      if matched, _ := AcSearch(strings.ToLower(err.Error()), operation_setting.AutomaticRetryKeywords, true); matched {
          return PolicyDecision{Action: "retry", Reason: "retry_keyword_matched", Source: "global"}
      }
  }
  ```

- 匹配规则：匹配对象是 `err.Error()` 的完整错误文本；关键词存储时已 `ToLower`，文本也 `ToLower`，因此**不区分大小写**；`AcSearch`（`service/str.go`）是 Aho-Corasick 多模式**子串**匹配。
- 受最大重试次数约束（`retryTimes <= 0` 的检查在关键词之前）。本地生成、带 `ErrOptionWithSkipRetry` 的 400 会先被 `IsSkipRetryError` 拦下，不走关键词重试。
- 解析：`setting/operation_setting/operation_setting.go` `AutomaticRetryKeywordsFromString/ToString`，共用新抽出的 `parseKeywordLines`（按 `\n` 切分、TrimSpace、ToLower、丢弃空行），`AutomaticDisableKeywordsFromString` 也改为复用此函数。

### 配置

| option key | 类型 | 默认 |
|---|---|---|
| `AutomaticRetryKeywordsEnabled` | bool | `false` |
| `AutomaticRetryKeywords` | 换行分隔字符串 | `""` |

两者缺一不生效。可通过通用 `GET/PUT /api/option/` 或请求策略接口 `GET/PATCH /api/option/request_policy` 读写（后者是 UI 实际使用的；`model/request_policy.go` 的 `IsRequestPolicyOption` / `requestPolicyDefaultOptions` / `BuildRequestPolicy` 已加入这两个 key）。

### 前端

系统设置 → 请求策略 → **会话与重试**（`/system-settings/request-policies/routing`），`web/src/features/system-settings/request-policies/retry-section.tsx`，紧接上游的"最大重试次数 / 自动重试状态码"之后：

- Switch **按关键词重试 400 错误**（Retry 400 errors by keywords）——总开关。
- Textarea **400 错误重试关键词**（Retry keywords for 400 errors），每行一个。

### 测试

`setting/operation_setting/operation_setting_test.go`：`TestAutomaticRetryKeywordsFromString`、`TestAutomaticRetryKeywordsRoundTrip`。**缺口**：`service/relay_error_test.go` 没有 `retry_keyword_matched` 分支的用例。

---

## 4. 重试：避开本次请求已失败的渠道

### 动机

上游重试语义是按 retry 序号逐级"降优先级层"，同层内按权重随机，可能反复选到本次请求中已经失败的渠道。开启后，重试时排除本请求已失败的渠道，不再按序号降层，而是在**剩余渠道中取最高优先级层**。多 key 渠道不排除（重选同渠道会轮换 key）。全部渠道失败后返回可配置的状态码与错误信息。

### 实现

- 排除集合：`service/channel_select.go` `RetryParam` 新增 `ExcludeChannelIds map[int]bool`（nil = 未启用）与 `AddFailedChannel(channelId)`（惰性建 map）。集合挂在指针上，随 `retryParam` 贯穿整个请求的重试循环。
- 收集时机：`controller/relay.go` `Relay` 循环中，失败后 `DecideRelayRetry` → `RecordPolicyFailure` → `processChannelError` → `if RetryAvoidFailedChannelsEnabled && !ContextKeyChannelIsMultiKey { retryParam.AddFailedChannel(channel.Id) }`。任务提交路径 `executeTaskSubmissionWith` 同样收集（非 `LocalError` 时）。
- 传递：`cacheGetRandomSatisfiedChannelOnce` 在 auto 分组与普通分组两处均把 `param.ExcludeChannelIds` 传入 `model.GetRandomSatisfiedChannel`；auto 分组下当前分组剩余为空 → 返回 nil → 推进下一分组。上游的 `SelectChannelForRequest` 内部仍调用 `CacheGetRandomSatisfiedChannel(retry)`，无需改动即继承。
- 选择器：`model/channel_cache.go` `GetRandomSatisfiedChannel(group, model, retry, filters, excludeChannelIds)`——内存缓存路径过滤候选 ID，剩余为空返回 `(nil, nil)`，否则 **`retry = 0`**（放弃按序号降层，取剩余最高优先级层后按权重随机）。`model/ability.go` `GetChannel(..., excludeChannelIds)` DB 路径同样排除并 `retry = 0`，`getChannelQuery` 用 `channel_id NOT IN (?)` + `MAX(priority)` 子查询。
- 耗尽处理：`controller/relay.go` `getChannel` 中 `channel == nil && len(ExcludeChannelIds) > 0` → 返回 `RetryAvoidFailedChannelsHTTPStatusCode()` + `RetryAvoidFailedChannelsMessage(model)`，带 `ErrOptionWithSkipRetry`，循环结束。
- **未覆盖的路径**：`relay/responses_websocket.go` 的 WebSocket 重试循环调用 `DecideRelayRetry` 但未调用 `AddFailedChannel`，Responses WebSocket 不参与此功能。

### 配置

| option key | 类型 | 默认 |
|---|---|---|
| `RetryAvoidFailedChannelsEnabled` | bool | `false` |
| `RetryAvoidFailedChannelsStatusCode` | int，100-599 | `429` |
| `RetryAvoidFailedChannelsErrorMessage` | 字符串，支持 `{model}` 占位符 | `all available channels for model {model} have failed in this request, no channels left to retry` |

`RetryAvoidFailedChannelsHTTPStatusCode()` 在值不在 100-599 时回退 429；`RetryAvoidFailedChannelsMessage(model)` 在 TrimSpace 后为空时回退默认串。状态码校验在 `controller/option.go` 与 `BuildRequestPolicy` 两处。

### 前端

同 §3 的会话与重试卡片：

- Switch **重试时避开失败渠道**（Avoid failed channels on retry）。
- Input(100-599) **所有渠道失败时的状态码**。
- Textarea **所有渠道失败时的错误信息**（支持 `{model}`，留空用默认）。

表单逻辑在 `routing-form.ts`（zod schema、bool 字符串转换、`\r\n → \n`）与 `defaults.ts`。

### 注意事项

- **`ExcludeChannelIds` 与 §8 渠道级 RPM/TPM 限流共用**：限流饱和的渠道也会被 `AddFailedChannel`。因此即使本开关关闭，限流导致候选耗尽时，也会返回上面配置的状态码与信息（默认 429）。
- 上游其他调用 `GetRandomSatisfiedChannel` / `GetChannel` 的位置传 `nil`，签名变化是与上游合并时的固定冲突点。

### 测试

`model/channel_cache_exclude_test.go`（排除 / 不降层取剩余最高优先级 / 全部排除返回 nil / 未排除保持原降层语义 / DB 路径）、`service/channel_select_exclude_test.go`（排除后选另一渠道、auto 分组推进）、`setting/operation_setting/operation_setting_test.go`（状态码回退、占位符替换）。**缺口**：controller `getChannel` 耗尽返回可配置状态码的路径没有测试。

---

## 5. 渠道级超时

### 动机

允许单个渠道覆盖全局 `RELAY_TIMEOUT`（整体请求）与 `STREAMING_TIMEOUT`（流式事件间空闲）：慢模型可以放宽，劣质渠道可以收紧，而不用改全局环境变量。

### 存储

`channel_extend.relay_timeout` / `channel_extend.streaming_timeout`，单位秒，0 = 继承全局，范围 `[0, 86400]`。全局值来源：`common.RelayTimeout`（env `RELAY_TIMEOUT`，默认 0，在 `service/http_client.go` 设为 `http.Client.Timeout`）；`constant.StreamingTimeout`（env `STREAMING_TIMEOUT`，默认 300）。

### 实现

- **整体超时**：`relay/channel/api_request.go` `doRequest()`。若 `info.ChannelExtendSetting.RelayTimeout > 0`，在缓存 client 的浅拷贝上把 `Timeout` 置 0（消除全局值），改用 `context.WithTimeout(req.Context(), t)` 替换请求 context。deadline 覆盖连接、响应头和**完整 body 读取**（含流式）；cancel 不在函数内 defer，而是包进 `cancelOnCloseBody` 随 `resp.Body.Close()` 释放，`Do` 出错或 resp 为 nil 时立即 cancel。渠道值**完全替代**全局值（可长可短）。覆盖 `DoApiRequest`、`DoFormRequest`、`DoRequest`、`DoTaskApiRequest`；`DoWssRequest` 不经 `doRequest`，不受影响。
- **流式空闲超时**：`relay/helper/stream_scanner.go` `StreamScannerHandler` 中 `streamingTimeout` 先取全局，`ChannelExtendSetting.StreamingTimeout > 0` 则覆盖；作为 ticker 周期，每收到事件 `ticker.Reset`，到期设 `StreamEndReasonTimeout`。
- **AWS/Bedrock**：`relay/channel/aws/relay-aws.go` 新增 `newAwsInvokeContext(parent, info)`：`timeout := common.RelayTimeout`，渠道值 > 0 则覆盖；≤ 0 用 `WithCancel`。`awsHandler`、`awsStreamHandler`、`handleNovaRequest` 使用。AWS 流式走 SDK 事件流，不经 `StreamScannerHandler`，`streaming_timeout` 对其无效。
- 上下文键：`constant/context_key.go` 新增 `ContextKeyChannelExtendSetting`；`relay/common/relay_info.go` `ChannelMeta` 新增 `ChannelExtendSetting` 字段。

### 前端

渠道编辑抽屉 → 渠道额外设置：

- **转发超时（秒）**（Relay Timeout (seconds)）："该渠道单次上游请求的最长耗时（含完整响应体读取）。0 表示使用全局 RELAY_TIMEOUT。设置过短可能导致慢模型触发自动禁用。"
- **流式空闲超时（秒）**（Streaming Idle Timeout (seconds)）："该渠道流式响应两个事件之间的最长空闲时间。0 表示使用全局 STREAMING_TIMEOUT。"
- 校验文案：渠道超时必须在 0 到 86400 秒之间（`constants.ts ERROR_MESSAGES.INVALID_CHANNEL_TIMEOUT`）。两字段属敏感字段（`SENSITIVE_FORM_FIELDS`）。

### 测试

`relay/channel/aws/relay_aws_test.go` `TestNewAwsInvokeContextInheritsParent`（无全局 / 有全局 / 仅渠道值 / 渠道覆盖全局并继承父 cancel）。**缺口**：`doRequest` 的 deadline、`cancelOnCloseBody`、`StreamScannerHandler` 覆盖逻辑没有直接测试。

---

## 6. 免费 token 计数端点（count_tokens / input_tokens）

### 动机

Claude Code / Anthropic SDK 在发送前用 `/v1/messages/count_tokens` 估算上下文占用（决定是否压缩、是否超窗）；Codex / OpenAI SDK 对 Responses API 用 `/v1/responses/input_tokens` 做同样的事。上游 new-api 只有一个基于本地 tokenizer 的 `controller.CountClaudeTokens`，且路由已被注释禁用，客户端拿不到厂商精确值。fork 把这两个请求**原样透传给真实上游**，返回厂商计数。厂商本身不对这两个端点计费，响应也不含可结算 usage，因此网关侧完全跳过计费链，只留一条零额审计日志。

### 新增端点

| 路径 | RelayFormat | RelayMode | 允许渠道类型 |
|---|---|---|---|
| `POST /v1/messages/count_tokens` | `RelayFormatClaude` | `RelayModeClaudeCountTokens` | 仅 Anthropic（type 14） |
| `POST /v1/responses/input_tokens` | `RelayFormatOpenAIResponsesInputTokens`（新增） | `RelayModeResponsesInputTokens` | 仅 OpenAI（type 1） |

- 路由：`router/relay-router.go`，均在 `middleware.Distribute()` 之后。`Path2RelayMode` 中 `/v1/responses/input_tokens` 判断置于 `/v1/responses` 前缀之前。
- 常量：`constant/count_tokens.go`（`ClaudeCountTokensPath`、`OpenAIInputTokensPath`、`IsClaudeCountTokensPath`、`IsOpenAIInputTokensPath`、`IsCountTokensPath`）。
- 分派：`controller/relay.go` `Relay()` 按路径 / RelayFormat 分派到 `relay.ClaudeCountTokensHelper` / `relay.OpenAIInputTokensHelper`，二者都调用 `relay/count_tokens_handler.go` 的 `countTokensPassthrough(c, info, allowedChannelType, endpoint)`。
- 上游 URL：Claude 在 `relay/channel/claude/adaptor.go` `GetRequestURL` 中 `RelayModeClaudeCountTokens` → `{base}/v1/messages/count_tokens`（`claude_beta_query` 开启则追加 `?beta=true`）；OpenAI 适配器未改动，走默认分支得到 `{base}/v1/responses/input_tokens`。
- Azure、Bedrock/Vertex 上的 Claude、其他 OpenAI 兼容类型均不可用；handler 内 `info.ChannelType != allowedChannelType` → 503 作纵深防御。

### 渠道开关

- 字段：`relaykit/dto/channel_settings.go` `ChannelOtherSettings.CountTokensEnabled`，JSON key `count_tokens_enabled`，存于渠道 settings JSON，默认 `false`。
- 过滤：`model/channel_constraint.go` `channelMatchesFilter` 在 `IsCountTokensPath(path)` 时要求 `CountTokensEnabled` 且类型匹配。该判定同时作用于内存缓存路径（`filterCandidateIDs`）、DB 直查路径（`filterAbilitiesByConstraints`）、亲和渠道与令牌指定渠道（`ChannelSatisfiesFilters`）。
- 无可用渠道：随机选择返回 nil → `SelectChannelForRequest` 返回 503 通用"分组 X 下模型 Y 无可用渠道"，不提示开关；仅令牌指定渠道路径有专门 403 文案 "token counting is only available on channels with count_tokens enabled …"。
- `distributor.go`：计数路径成功后不调用 `RecordChannelAffinity`，避免影响正式流量粘性。

### 计费

- `relay/request_billing.go` `PrepareRequestBilling`：relay mode 为 count_tokens / input_tokens 时一开始就 `return nil`，跳过 `EstimateRequestToken`、`ModelPriceHelper`、`PreConsumeBilling`。**不预扣**，`info.Billing` 为 nil，模型无价格配置也能用。`controller/relay.go` 中 `!isCountTokens` 才执行 `PrepareTieredBillingForSelectedGroup`。
- 日志：`service/text_quota.go` `PostCountTokensLog(ctx, info, inputTokens, endpoint)` 仅在上游 200 时写 `RecordConsumeLog`：`Quota: 0`、`PromptTokens` = 上游响应的 `input_tokens`、`Content: "<endpoint> 调用，不计费"`、`Other.endpoint = "count_tokens" | "input_tokens"`。不触碰用户 / 令牌 / 渠道额度。

### 请求校验与透传

- Claude：复用 `helper.GetAndValidateClaudeRequest`（messages 非空、model 必填、`max_tokens` 上界）。
- OpenAI：新增 `relay/helper/valid_request.go` `GetAndValidateResponsesInputTokensRequest`，只要求 `model`（`input` 可缺，允许 `previous_response_id` / `conversation`）；`relay/common/relay_info.go` 新增 `GenRelayInfoResponsesInputTokens`。
- 透传：`ModelMappedHelper` 解析映射名；若映射则用 `sjson.SetBytes` 只改原始字节的 `model` 字段，否则原样转发；不经 DTO 重建。响应非 200 → `RelayErrorHandler` 进入常规重试；200 → 逐字节返回并复制上游头。无流式。

### 前端

渠道编辑抽屉，字段透传设置区（与 `allow_service_tier`、`claude_beta_query` 同组），`currentType === 14 || 1` 时显示 Switch **允许 count_tokens 端点**，描述按类型："此渠道可处理 /v1/messages/count_tokens 请求（免费，不计费）" / "此渠道可处理 /v1/responses/input_tokens 请求（免费，不计费）"。`channel-form.ts` `buildSettingsJSON` 仅类型 14/1 写入该 key。

### 测试

`middleware/count_tokens_channel_test.go`、`model/count_tokens_channel_filter_test.go`（双路径、无合格渠道）、`relay/channel/claude/count_tokens_url_test.go`、`relay/channel/openai/input_tokens_url_test.go`、`relay/helper/responses_input_tokens_request_test.go`、`relay/constant/relay_mode_test.go`、`web/.../__tests__/count-tokens-setting.test.ts`。**缺口**：`countTokensPassthrough` 本体、`PostCountTokensLog`、`PrepareRequestBilling` 的跳过分支。

### 注意事项

- 上游遗留的 `controller.CountClaudeTokens` 及其测试仍在但未路由。
- 敏感词检查仍生效：上游从 2026-11 起把敏感词改为「请求过滤」请求插件，在 `controller/relay.go` 入口（`requestplugin.Ingress`）对所有请求执行，计数请求同样经过；`PrepareRequestBilling` 里不再有敏感词检查。
- 计数请求会占用 §8 渠道 RPM/TPM 槽位；上游非 200 会走 `processChannelError`，可能触发渠道自动禁用。
- Claude 校验沿用 `/v1/messages` 规则，`max_tokens` 越界会 400，尽管该字段对 count_tokens 无意义。

---

## 7. 用户 × 模型 RPM/TPM 限流

### 动机

上游只有分组级请求数限流（`ModelRequestRateLimit`）。本功能新增按 **(用户, 分组, 模型)** 粒度的 RPM（每分钟请求数）与 TPM（每分钟 token 数）限制，支持全局 / 分组 / 模型多层规则和用户级覆盖。代码注释明确其定位为"配额管理而非安全边界"，因此 Redis 故障时 **fail-open** 放行。

### 规则存储与匹配

- Option key：`ModelRateLimitEnabled`（bool 总开关）、`ModelRateLimitRules`（JSON 字符串）。`model/option.go` 注册、`setting.CheckModelRateLimitRules` 校验、`setting.UpdateModelRateLimitRulesByJSONString` 生效。
- JSON 结构（`setting/model_rate_limit.go` `ModelRateLimitRulesConfig`）：

  ```json
  {
    "default": {"rpm": 60, "tpm": 200000},
    "models":  {"claude-sonnet-5": {"rpm": 20, "tpm": 80000}},
    "groups":  {"vip": {"default": {"rpm": 120, "tpm": 500000}, "models": {"gpt-4o": {"rpm": 30}}}}
  }
  ```

  叶子类型 `dto.RateLimitValues{Rpm *int; Tpm *int}`（`relaykit/dto/user_settings.go`）：nil = 未设置继续回退，**0 = 明确不限**。取值范围 `[0, 2147483647]`。
- 匹配：`ResolveModelRateLimit(group, model, userOverride)` 对模型名做 **精确匹配**，无前缀 / 通配符。模型名取客户端原始请求名（映射前）；分组取令牌分组，为空回退用户分组；auto 令牌（含 §13 多分组 key）用字面量 `"auto"`。候选顺序：用户覆盖.models[model] > 用户覆盖.default > groups[group].models[model] > groups[group].default > models[model] > default；**RPM 与 TPM 各自独立取第一个非 nil 值**。
- 用户覆盖：`user_extend.rate_limit`，JSON `dto.RateLimitOverride{Default *RateLimitValues; Models map[string]RateLimitValues}`。覆盖是**优先级替换**而非"取更严格"。

### 计数实现

- 窗口：固定 60 秒。
- RPM：Redis 用 Lua 脚本 `common.RedisFixedWindowTake`（`common/redis_fixed_window.go`，INCR+EXPIRE+TTL 原子执行，从 `middleware/rate-limit.go` 抽出，后者现仅委托），键 `rateLimit:v2:mrpm:<userId>:<group>:<model>`。**请求前 +1**，失败请求不退还。无 Redis 时用 `middleware.inMemoryRateLimiter`（单实例）。
- TPM：键 `rateLimit:v2:mtpm:<userId>:<group>:<model>:<unixMinute>`。中间件只读 GET 当前分钟累计，`used >= tpm` 即拒绝；**计入的是真实用量**，由 `service.RecordModelTokensUsed`（`service/model_rate_limit_tokens.go`）在结算时 IncrBy + Expire 3 分钟写入。调用点：`PostTextConsumeQuota`、`PostWssConsumeQuota`、`PostAudioConsumeQuota`。Playground 请求不计入用户 TPM。因事后记账，窗口内最后一个请求可能超冲。无 Redis 时用 `common.ModelTpmMemoryCounter`。
- 超限：HTTP **429**，OpenAI 风格错误体，附 `Retry-After`。文案硬编码中文："您已达到模型请求频率限制(RPM=%d),请 %d 秒后重试" / "您已达到模型 token 用量限制(TPM=%d),请 %d 秒后重试"。`userId == 0` 返回 401。
- Redis 错误：记日志后放行。
- 不影响计费。

### 中间件挂载

`router/relay-router.go`：`/v1` 组 `TokenAuth → ModelRequestRateLimit → ModelRpmTpmRateLimit → Distribute`；`/v1beta` Gemini 组同样顺序。未挂载在 `/pg`、`/mj`、`/v1/models`。

### 管理 API

- 全局规则：现有 option 接口写 `ModelRateLimitEnabled` / `ModelRateLimitRules`。
- 用户覆盖：`controller/user.go` `GetUser` 返回 `rate_limit`；`UpdateUser` 接收 `rate_limit`，经 `setting.CheckRateLimitOverride` 校验后写入。`nil` = 不改动，`{}` = 清除。

### 前端

- 系统设置 → 安全设置 → **模型 RPM/TPM 限流**（`security/section-registry.tsx` id `model-rate-limit`，位于"限流"与"SSRF 防护"之间）。
- `request-limits/model-rate-limit-section.tsx`：总开关 + 规则字段，可在**可视化模式 / JSON 模式**切换。JSON 模式用 `JsonCodeEditor`，zod 只允许 default/models/groups 键。`b7c5bbd2e` 修复了字段跨栏（`data-settings-form-span='full'`）。
- `model-rate-limit-visual-editor.tsx`：把 JSON 展平为 (Group, Model, RPM, TPM) 行表格，支持搜索、增删改，显示 Inherit / Unlimited。
- `model-rate-limit-dialog.tsx`：Group（空 = 全局）、Model（空 = 作用域默认）、RPM、TPM，至少填一项；编辑时作用域不可改。
- 用户编辑抽屉 **限流覆盖**（Rate Limit Override）区块（仅编辑模式）：默认 RPM / 默认 TPM 输入框 + 按模型 JSON 文本域。`user-form.ts` `buildRateLimitOverride` 在更新时总是发送 `rate_limit`。

### 测试

`setting/model_rate_limit_test.go`（优先级、显式 0 禁用、无规则、校验）、`middleware/model_rpm_tpm_limit_test.go`（miniredis：RPM 拒绝与恢复、按模型隔离、TPM、记账键与检查键一致、用户覆盖优先、Redis 错误 fail-open、内存回退、解析失败仍计数、关闭直通）、`model/user_extend_test.go`、前端 `rules-field-layout.test.tsx`。

---

## 8. 渠道级 RPM/TPM 上限

### 动机

为单个渠道设置全渠道（跨所有用户、密钥、模型）的 RPM/TPM 上限，达到上限的渠道在**选路时被跳过**，流量自动转移到其他渠道。用途是贴合上游供应商配额（建议设为略低于上游限额）。独立于 §7 的用户级总开关。

### 存储

`channel_extend.rpm_limit` / `channel_extend.tpm_limit`，0 = 不限，范围 `[0, MaxInt32]`。`model/channel_cache.go` `InitChannelCache` 维护 `anyChannelRateLimit` 标志；`HasAnyChannelRateLimit()` 内存模式读标志，DB 模式按 `rpm_limit > 0 OR tpm_limit > 0` 计数并缓存 1 分钟（出错 fail-open 返回 true）。

### 实现

- `service/channel_rate_limit.go` `TakeChannelRateLimit(c, channel) bool`：**先查 TPM**（只读 GET `rateLimit:v2:ctpm:<channelId>:<minute>`，`used >= tpm` 即饱和，避免浪费 RPM 计数），**再取 RPM**（`RedisFixedWindowTake` 于 `rateLimit:v2:crpm:<channelId>`，60 秒固定窗口，选路时 +1）。Redis 出错 fail-open；饱和仅 `LogWarn`，不暴露给 API 用户。
- `service/channel_select.go` `CacheGetRandomSatisfiedChannel` 改为循环：选出渠道后 `TakeChannelRateLimit`，饱和则 `param.AddFailedChannel(channel.Id)` 后重选，候选集严格收缩，直到选择器返回 nil。含防御性断路（选择器返回已排除渠道则记错误并返回 nil）。
- `SelectChannelForRequest`：**指定渠道**饱和 → 503 `MsgDistributorNoAvailableChannel`；**亲和渠道**在确认分组资格后才 `TakeChannelRateLimit`，饱和则放弃亲和走常规选择。
- TPM 记账：`RecordModelTokensUsed` 渠道侧按 `relayInfo.GetChannelID()` 查 `TpmLimit > 0` 后写 `ChannelTpmRedisKey`（Expire 3 分钟）。**不依赖 `ModelRateLimitEnabled`**，Playground 请求也计入渠道 TPM。
- 与重试关系：每次选路尝试（含重试）都会消耗目标渠道一个 RPM 槽位，失败不退还；饱和渠道在本请求剩余重试中被排除（见 §4 注意事项）。

### 前端

渠道编辑抽屉 → 渠道额外设置，紧随"最大输入 Tokens"：

- **渠道 RPM 上限**："每分钟最多路由到本渠道的请求数（跨所有用户和密钥）… 0 表示不限。"
- **渠道 TPM 上限**："每分钟计入本渠道的最大 token 数。用量在计费结算后记账，建议设置为略低于上游限额。"
- 校验：`渠道 RPM/TPM 上限必须在 0 到 2147483647 之间`。

### 测试

`service/channel_rate_limit_test.go`（内存 RPM/TPM、高优先级渠道饱和后转移到下一渠道、11 个饱和渠道后仍能到达健康渠道、用户级开关关闭时渠道侧仍记账）、`model/channel_extend_test.go` `TestUpsertChannelExtendPersistsRateLimits`、`relaykit/dto/channel_extend_settings_test.go`。**缺口**：前端无针对渠道 rpm/tpm 字段的测试。

---

## 9. 分组 / 用户模型折扣

### 动机

上游只有两种分组维度倍率：`GroupRatio`（按计费分组）和 `GroupGroupRatio`（用户分组 × 计费分组的"专属倍率"），两者都与模型无关。fork 新增"模型"维度：**分组 × 模型折扣**与**用户 × 模型折扣**，作为乘数叠加进最终生效的 `GroupRatio`，不替代上游任何倍率。让管理员对特定分组 / 特定用户的某些模型做定向让价（或加价），且所有结算路径无需改动——它们本来就读 `PriceData.GroupRatioInfo.GroupRatio`。

### 分组级折扣

- Option key：`GroupModelDiscount`，默认 `{}`。`model/option.go` 注册与分发，`controller/option.go` 保存时调 `CheckGroupModelDiscount`。
- 实现：`setting/ratio_setting/group_model_discount.go`，内存结构 `RWMap[string, map[string]float64]`。
- JSON：`{分组: {模型名: 折扣}}`，例如 `{"default": {"gpt-4o": 0.9, "*": 0.95}}`。扁平 map 会被拒绝。
- 匹配：`GetGroupModelDiscount(usingGroup, modelName)` 用 `relayInfo.UsingGroup`（auto 分组解析后的**实际计费分组**）取条目；模型名经 `FormatMatchingModelName` 归一化后由 `MatchModelDiscount`：**精确匹配优先，其次 `"*"` 兜底**，否则 1.0。无前缀 / glob。
- 校验：每个值须在 `(0, 10]`；NaN、≤ 0、> 10 报错。

### 用户级折扣

- 存储：`user_extend.model_discount`，JSON `map[string]float64`（如 `{"gpt-4o": 0.8, "*": 0.9}`）。
- API：`model.User.ModelDiscount`（`json:"model_discount,omitempty"`）；`GetUser` 回填，`UpdateUser` 校验后写入，`nil` = 不改，`{}` = 清除。
- **叠加方式：乘积**。`discountMultiplier = GroupModelDiscount × UserModelDiscount`。读库失败时按 1 处理并记 `SysError`（注释："宁多收不少收"）。

### 计费链路

- 入口：`relay/helper/price.go` `HandleGroupRatio(ctx, relayInfo)`。算出基础分组倍率后：`BaseGroupRatio = GroupRatio`（折前），写入 `GroupModelDiscount`、`UserModelDiscount`，然后 `GroupRatio *= multiplier`；若 `HasSpecialRatio` 则 `GroupSpecialRatio *= multiplier`。
- 受影响字段：只有 `types/price_data.go` `GroupRatioInfo` 中的字段（新增 `BaseGroupRatio`、`GroupModelDiscount`、`UserModelDiscount`）。`ModelRatio`、`CompletionRatio`、`CacheRatio`、`ModelPrice` 等均不变。由于所有额度公式都以 `GroupRatio` 作整体乘数，折扣对输入、输出、缓存读写、图片、音频 token 一律等比生效；**按次计费**与 **tiered_expr** 同样生效。
- 预扣与结算一致：预扣 `tokens × modelRatio × GroupRatio`（含折扣）；结算路径 `service/text_quota.go`、`service/quota.go`、`service/image_billing.go`、`service/tiered_settle.go` 都读 `PriceData.GroupRatioInfo.GroupRatio`。本功能还把 `PreWssConsumeQuota` 从"用 `ratio_setting` 重算倍率"改为读 `relayInfo.PriceData`，否则 realtime 预扣会绕过折扣。
- 任务计费：`relay/relay_task.go` 用 `groupRatioInfo.GroupRatio`；`service/task_billing.go` `LogTaskConsumption` 写折后 `group_ratio` 并调 `appendModelDiscountInfo`。
- 重试换分组后 `controller/relay.go` 重新装配，折扣跟随新分组。
- 折扣以客户端请求的 `OriginModelName` 为 key，而非计费模型名。

### 日志展示

`service/log_info_generate.go` `appendModelDiscountInfo`：仅当值 `!= 1 && != 0` 时写 `other.group_model_discount` / `other.user_model_discount`（public，用户可见）。日志中 `group_ratio` 已是折后值。前端 `usage-logs/.../details-dialog.tsx` 在"分组倍率 / 用户专属倍率"行之后追加"分组模型折扣 / 用户模型折扣"行，仅 ≠ 1 时显示。

### 前端

- 系统设置 → 计费 → **分组定价**（Group Pricing）→ `group-ratio-form.tsx`。可视化编辑器 `group-ratio-visual-editor.tsx`（`5b114b6cf`）增加 **"分组模型折扣"** 标签页：按分组添加（不在定价表内的分组显示警告），每组一张表（模型 / 折扣），对话框输入模型名（提示 `"*"` 匹配该分组所有模型）与折扣（`(0, 10]` 才可保存）；删掉最后一个模型时连带删组。JSON 模式为 `JsonCodeEditor`。
- 用户编辑抽屉（仅编辑态）**模型折扣覆盖**（Model Discount Override）Textarea，`user-form.ts` 校验：空串通过；非数组对象；每个值有限且 `(0, 10]`。
- 文案：分组模型折扣、用户模型折扣、"0.9 = 九折。取值范围 (0, 10]。"、"与该分组的分组倍率相乘生效。`*` 作为该分组下所有模型的兜底折扣"。

### 边界

- 折扣 **0 不允许**（免费必须由显式的 GroupRatio / 模型倍率决定）；**> 1 允许**（最多 10，可当加价系数）；> 10 拒绝以拦截百分数式误填（如 80）。前后端范围一致。
- 空配置 / 无 `user_extend` 行 → 1.0，旧日志与其他路径不受影响。

### 测试

`setting/ratio_setting/group_model_discount_test.go`、`relay/helper/price_test.go` `TestHandleGroupRatioAppliesModelDiscounts`（2×0.5、通配、专属倍率也打折、预扣金额）、`model/user_extend_test.go`、`service/wss_quota_test.go` `TestPreWssConsumeQuotaUsesAssembledPriceData`、前端 `model-discount-validation.test.ts`。

---

## 10. 渠道输入 token 边界（min/max input tokens）

### 动机

每个渠道可配置 `min_input_tokens` / `max_input_tokens`，请求在分发时先估算输入 token，只有估算值落在 **(min, max]** 区间的渠道才可入选。语义为 **min 排他下界（须严格大于）、max 包含上界（须小于等于）**，目的是让两个渠道以同一边界值划分流量而"无缝隙、无重叠"。典型场景：短提示走廉价渠道（设 max）、长上下文走长窗口渠道（设 min）。

### 存储与校验

`channel_extend.min_input_tokens` / `max_input_tokens`，0 = 不限，范围 `[0, 10_000_000]`，两者都 > 0 时要求 `max > min`（`max == min` 也拒绝）。前端 `channel-form.ts` `superRefine` 做同样校验。

### 估算实现

- `service/input_tokens_estimate.go` `EstimateInputTokens(c, modelName) (int, bool)`。
- 支持路径：`/chat/completions`（含 `/pg/`）、`/v1/messages`、`/v1/responses`、`/v1/responses/compact`、含 `:generateContent` / `:streamGenerateContent` 的 Gemini 路径。embeddings、audio、images、任务、count_tokens 探测均不支持 → 不挂过滤器（fail-open）。要求 `Content-Type` 以 `application/json` 开头。
- 估算内容：用 gjson 读取顶层 `messages, system, instructions, input, contents, systemInstruction, system_instruction`，递归（深度 ≤ 8）收集字符串及 `text/content/parts` 下的文本。**不计** tools 定义、图片 / 音频等非文本 part、角色 / JSON 结构开销。
- Tokenizer：`EstimateTokenByModel`（`service/token_estimator.go`）按模型名选权重，调用启发式 `EstimateToken`，**非 tiktoken**，为近似值。
- 位置：`middleware/distributor.go` `Distribute()`，`getModelRequest` 之后、选渠道之前；仅当 `model.HasAnyInputTokensLimit()` 为真才估算；结果作为 `dto.ChannelFilter{Kind: FilterInputTokens, InputTokens}` 写入 `service.GetChannelConstraints(c)`。
- 估算值**不复用于计费预扣**，与计费是两套 token 计数。

### 选择逻辑

- 谓词：`model/channel_constraint.go` `channelMatchesFilter` `case dto.FilterInputTokens`：`ExtendConfig == nil` 放行；`min > 0 && est <= min` 拒；`max > 0 && est > max` 拒。过滤顺序：request_path（含 count_tokens 门控）→ task_plugin_identity → **input_tokens** → responses_websocket。
- 内存缓存模式：`GetRandomSatisfiedChannel` → `filterCandidateIDs`。DB 模式：`filterAbilitiesByConstraints`（`model/ability.go`）批量加载 `channel_extend` 回填后用同一谓词，查询失败 fail-open。`HasAnyInputTokensLimit` DB 模式 1 分钟 TTL 计数。
- 全部被过滤：指定渠道路径返回 400 通用"无可用渠道"；随机选择返回 503 同一消息；distributor 记日志 `no available channel with input_tokens filter active … estimated_input_tokens=%d`。客户端无法区分被输入范围拒绝。
- **Responses WebSocket（`GET /v1/responses`）不经 `Distribute()`，未挂 FilterInputTokens，即 WS 路径不做输入范围门控。**
- 重试：复用首次估算，不重算。

### 前端

渠道编辑抽屉 → 渠道额外设置，位于超时字段之后、RPM/TPM 之前：**最小输入 Tokens** / **最大输入 Tokens**。描述："仅当请求的估算输入 Tokens 大于 / 不超过该值时才会路由到此渠道。估算为近似值，仅对文本类请求生效。0 表示不限制。请为每个模型至少保留一个未设置最小 / 最大输入的渠道。"校验文案：`最小/最大输入 Tokens 必须在 0 到 10000000 之间`、`最大输入 Tokens 必须大于最小输入 Tokens`。两字段属敏感字段。

### 测试

`model/input_tokens_channel_filter_test.go`（双模式边界 100/101/5000/5001、无合格渠道、`HasAnyInputTokensLimit` 及其失效）、`service/input_tokens_estimate_test.go`（各格式文本提取、图片 part 忽略、路径白名单）、`relaykit/dto/channel_extend_settings_test.go`、`controller/channel_authz_test.go`。**缺口**：无前端测试，无 distributor 端到端测试。

---

## 11. Anthropic 渠道认证模式

### 动机

Anthropic 组织 OAuth access token（`sk-ant-oat…`）必须用 `Authorization: Bearer` + `anthropic-beta: oauth-2025-04-20`，普通 key（`sk-ant-api…`）用 `x-api-key`，用错即被拒。本功能让渠道选择方案，或按 key 前缀自动判断，从而支持多 key 渠道混用两类凭据。

### 存储

`channel_extend.claude_auth_mode varchar(16)`。枚举（`relaykit/dto`）：`ClaudeAuthModeApiKey = "api_key"`、`ClaudeAuthModeOAuth = "oauth"`、`ClaudeAuthModeAuto = "auto"`；`""` 等同 `api_key`。`IsZero` 把 `""` 与 `api_key` 都视为零值。

### 实现

- 判定 `dto.ResolveClaudeAuthMode(mode, key)`：`oauth` → oauth；`auto` → key TrimSpace 后以 `sk-ant-oat` 开头则 oauth，否则 api_key；其他 → api_key。只检测 oat 前缀。
- `relay/channel/claude/adaptor.go` `SetupRequestHeader`：在 `CommonClaudeHeadersOperation` **之后**执行。`authMode` **仅当 `info.ChannelType == constant.ChannelTypeAnthropic`（14）** 时取 `ChannelExtendSetting.ClaudeAuthMode`，否则为 `""`——因为 DeepSeek、Moonshot 等类型复用本适配器，须始终 x-api-key。
- `SetClaudeAuthHeader(req, mode, key)`：非 oauth → `Del("Authorization")`、`Set("x-api-key", key)`；oauth → `Del("x-api-key")`、`Set("Authorization", "Bearer "+key)`，`anthropic-beta` 重写为 `oauth-2025-04-20` 置首 + 原有各项（逗号拆分、trim、去重）。常量 `ClaudeOAuthBeta = "oauth-2025-04-20"`。
- 模型列表：`controller/channel.go` `buildFetchModelsHeaders` 对类型 14 先设默认 Claude 头，再 `SetClaudeAuthHeader(&headers, fetchModelsClaudeAuthMode(channel), key)`；`fetchModelsClaudeAuthMode` 优先取请求体 `ExtendConfig`（未保存的表单预览），否则查 `GetChannelExtendSettings`；结果为 `""` 时**回退为 auto**（oat token 用 x-api-key 必失败，前缀检测只会把必败变成可成功）。

### API

`extend_config.claude_auth_mode`：`"api_key" | "oauth" | "auto"`。前端 `buildExtendConfig` 仅当 `type === 14 && mode !== 'api_key'` 时发送。

### 前端

渠道编辑抽屉，类型专属设置区（`currentType === 14`），Select **Claude 鉴权方式**，默认 `api_key`，选项：

- **标准 API 密钥（x-api-key）**："适用于 sk-ant-api01- / sk-ant-api03- 密钥：以 x-api-key 请求头发送"
- **组织访问令牌（Bearer）**："适用于 sk-ant-oat01- / sk-ant-oat03- 令牌：以 Authorization: Bearer 发送，并附加 oauth anthropic-beta 标识"
- **按密钥前缀自动识别**："以 sk-ant-oat 开头的密钥使用 Bearer，其余使用 x-api-key；支持多密钥渠道混用两类凭据"

`parseClaudeAuthMode` 非法值回退 api_key。属敏感字段。

### 兼容性

无行 / `""` → 转发与上游完全一致（x-api-key）；唯一差异是模型列表请求默认 auto。

### 测试

`relay/channel/claude/auth_mode_test.go`：`TestSetClaudeAuthHeader`（6 例，含 beta 合并顺序与互斥头删除）、`TestSetClaudeAuthHeaderAddsOAuthBetaWhenAbsent`、`TestSetupRequestHeaderAppliesAuthModeOnlyForAnthropic`（14 用 Bearer、DeepSeek 用 x-api-key）。

---

## 12. 新建 / 复制渠道默认禁用

### 动机

新建或复制的渠道未经测试，不应承接流量，需管理员测试后显式启用。

### 实现

- 状态值（`common/constants.go`）：`ChannelStatusEnabled = 1`、`ChannelStatusManuallyDisabled = 2`、`ChannelStatusAutoDisabled = 3`。
- **新建**：后端 `AddChannel` 不强制状态，沿用请求体 `status`。默认来自前端 `channel-form.ts` `CHANNEL_FORM_DEFAULT_VALUES.status = CHANNEL_STATUS.MANUAL_DISABLED`（上游为 ENABLED）；管理员可在保存前把开关切回启用。直接调 API 的客户端仍可传 `status = 1`。
- **复制**：后端 `CopyChannel`（`controller/channel.go`）无条件 `clone.Status = ChannelStatusManuallyDisabled`（上游沿用源渠道状态），无参数可关闭。上游从 2026-11 起复制插件渠道时丢弃登录凭据（`service.DropPluginCredentials`）：凭据全被丢掉的副本改为自动禁用、原因为需要登录，登录后自动恢复；还留有静态 Key 的副本保持手动禁用。上游测试 `TestCopyChannelDropsCredentials` 的最后一个断言按此改为手动禁用。
- **ability 跟随**：`model/ability.go` `AddAbilities` 写入 `Enabled: channel.Status == ChannelStatusEnabled`，因此禁用渠道的 ability 行全部 `enabled = false`，选路不会命中。后续启用走 `UpdateChannelStatus` / `BatchUpdateChannelStatus`。
- **新建后直接启用（修复）**：开了内存缓存时（例如配置了 Redis），`AddChannel` 只写库、不刷新渠道缓存，而 `model.UpdateChannelStatus` 原来发现渠道不在缓存里就直接返回「未改变」：接口回 `success: true, data: false`，前端提示已启用，渠道却还是禁用，要进渠道点一次保存（`UpdateChannel` 会刷新缓存）才能启用。现在渠道不在缓存里时跳过缓存那一步，照常改数据库和 ability，接口随后刷新缓存。多节点部署中，其他节点的缓存在下一次同步前同样没有这个渠道，也由此修复。上游从 2026-11 起不让请求失败把手动禁用改成自动禁用（`ada15c050`）：缓存命中时这个判断在缓存分支里做，缓存里没有这个渠道时由数据库那一步的同一判断兜底。

### 前端

渠道抽屉基本信息区的 `status` 开关（仅新建时显示），描述由"启用或禁用此渠道"改为 **"新渠道默认禁用，测试通过后再启用。"**（en/fr/ja/ru/vi/zh-TW 同步翻译）。

### 测试

`controller/channel_test_internal_test.go` `TestCopyChannelCreatesManuallyDisabledClone`（clone 状态 2、ability 全部禁用、源渠道不变）、`model/channel_status_test.go` `TestUpdateChannelStatusEnablesAChannelTheCacheDoesNotHoldYet`（开内存缓存、渠道在缓存同步后新增：收到自动禁用时保持手动禁用；启用成功，状态和 ability 都改为启用；修复前失败）、`web/.../__tests__/channel-form-defaults.test.ts`（默认值、create payload、显式 status=1 可覆盖）。

---

## 13. API Key 主分组 + 有序备用分组

### 动机

上游只有两种令牌分组模式：单个普通分组（严格只走该分组）和 `auto` 伪分组（按管理员配置的全局 Auto 顺序或令牌自定义快照依次尝试）。fork 新增第三种**多分组令牌**：普通分组作为**主分组**，`auto_groups` 列表作为**有序备用分组**，主分组先试，失败或无渠道时按顺序回退。解决的问题：用户想让某个 key 主要走 vip、耗尽后再走 default，而不需要管理员把 `auto` 加入 UserUsableGroups；顺序由用户自己决定。实现上完全复用上游 auto 路径，**未改动 `service/channel_select.go`**。

### 数据模型

无 schema 变更。复用 `tokens` 表既有列：`group`（主分组）、`auto_groups`（text，JSON 字符串数组）、`cross_group_retry`。上游该列仅在 `group = "auto"` 时有意义，普通分组会被控制器清空；fork 让它在普通分组下承载备用分组。

- `(*Token).IsMultiGroup()`：`Group != ""` 且 `Group != "auto"` 且 `AutoGroups` 可解析为非空数组。
- `(*Token).GetRoutingGroups()`：返回 `[主分组, 备用1, 备用2, …]`，去掉与主分组重复的项；非多分组返回 nil。

### 创建 / 更新校验（`controller/token.go`）

`applyTokenGroupBinding(c, token, input, previousGroup)` 被 `AddToken` 与 `UpdateToken` 调用：

- `Group == "auto"`：走原 `setTokenAutoGroups`，与上游一致。
- 普通分组且请求带 `auto_groups`：为空 / null → 清空列表并强制 `CrossGroupRetry = false`；非空 → `setTokenFallbackGroups`。
- 普通分组且**未传** `auto_groups`：若 previousGroup 也是普通分组，沿用库中已存备用分组并剔除新主分组；若从 `auto` 切到普通分组，视为无备用分组。

`setTokenFallbackGroups` 校验：数量 `len(fallbacks) + 1 > MaxTokenAutoGroups` 报错（**主分组计入上限**，选项键 `MaxTokenAutoGroups` 默认 5）；主分组必须 `IsUserSelectableGroup`；每个备用分组不能等于主分组、不能重复、必须可选。i18n 常量在 `i18n/keys.go`（5 个），文案在 `i18n/locales/{en,zh-CN,zh-TW}.yaml`，例如"每个令牌最多可设置 {{.Max}} 个备用分组"、"备用分组 {{.Group}} 已是主分组"。

### 请求时行为（`middleware/auth.go`）

- `TokenAuth`：若 `IsMultiGroup()`，不再做上游的"tokenGroup 必须在 UserUsableGroups 中"严格检查，而是 `FilterUserTokenAutoGroups(userGroup, GetRoutingGroups())` 为空才 403；只要主分组或任一备用分组仍可选，请求放行，`ContextKeyUsingGroup = "auto"`。**主分组被管理员撤销时仍可靠备用分组路由。**
- `SetupContextForToken`：多分组时 `ContextKeyTokenGroup = "auto"`，`ContextKeyTokenAutoGroups = GetRoutingGroups()`；`CrossGroupRetry` 照常写入。纯 auto 令牌与单分组令牌走原分支不变。
- 由此复用的上游 auto 路径：渠道选择 `cacheGetRandomSatisfiedChannelOnce` **按顺序**遍历分组（非随机），无渠道则切下一组；跨分组重试 `crossGroupRetry && priorityRetry >= RetryTimes` 时切换下一组；计费选中分组写入 `ContextKeyAutoGroup`，`HandleGroupRatio` 按实际分组取倍率，日志记录该分组；模型列表 `getModelListGroups` 返回主分组 + 备用分组模型的并集；会话亲和在路由列表中找首个包含该渠道的分组。
- 副作用：§7 的 RPM/TPM 限流读到的分组为 `"auto"`，与纯 auto 令牌一致，而非主分组的限流配置。

### 与 auto 分组开关的关系

上游要求管理员把 `auto` 加入 UserUsableGroups 才能使用 auto 令牌。多分组令牌绕过这一检查，仅要求绑定分组本身可用，所以 "auto 伪分组不必为用户开放"；前端在 `auto` 未开放时依然显示备用分组编辑器。

### 前端（`web/src/features/keys/`）

- `fallback-group-order-editor.tsx`：新组件 `FallbackGroupOrderEditor`，复用 `AutoGroupOrderItem` + `Reorder.Group` 拖拽排序、上下移动、删除；候选项排除 `auto`、主分组和已选项；显示 "{{count}} / {{max}} 个备用分组"，达上限禁用。
- `api-keys-mutate-drawer.tsx`：`maxFallbackGroups = maxAutoGroups − 1`；选中普通分组且上限 > 0 时显示编辑器；切换主分组时从备用列表剔除新主分组，若剩余为空则关闭 `cross_group_retry`，首次添加备用分组时自动开启。
- `api-key-form.ts`：schema 新增 `fallback_groups`，校验数量、重复、含主分组；`transformFormDataToPayload` 把备用分组写入同一 `auto_groups` 字段；回填时按 `group` 是否为 auto 分流到 `auto_groups` 或 `fallback_groups`。
- `api-key-group-cell.tsx` + `api-keys-columns.tsx`：非 auto 且有备用分组时显示 `GroupBadge` + **"+N"** 徽标，tooltip "回退顺序：vip → default → svip"。
- 文案：备用分组、添加备用分组、暂无备用分组、回退顺序，及三条校验消息（en/zh/zh-TW）。

### 兼容性

无迁移。上游控制器对普通分组一律清空 `auto_groups`，因此存量普通分组行 `IsMultiGroup()` 为 false，走原单分组分支；纯 auto 令牌被 `IsMultiGroup` 排除，逻辑与上游等价。`auto_groups` 解析失败时多分组判定为 false，退回主分组单分组语义。

### 测试

`controller/token_fallback_groups_test.go`（新，约 300 行：创建 / 更新的全部场景、`TestTokenAuthRoutesMultiGroupTokensWithoutAutoGroup` 走真实 `TokenAuth`）、`controller/token_auto_groups_test.go`（调整）、`middleware/token_auto_groups_context_test.go`（归一化、去重、坏 JSON 回退、auto 字面量保留）、前端 `api-keys-mutate-drawer.test.tsx`、`auto-group-form.test.ts`。

---

## 14. 渠道响应头过滤（黑名单 / 白名单）

### 动机

上游只有一条硬编码规则：`service/http.go` 的 ShouldCopyUpstreamHeader 除 `Content-Length` 与 `X-Oneapi-Request-Id` 外**全部复制**上游响应头。非流式透传路径因此会把 `openai-organization`、`x-ratelimit-*`、`anthropic-ratelimit-*`、`cf-ray`、`set-cookie` 等直接透给客户端，而流式路径则一律不复制。本功能允许按渠道决定哪些上游响应头可以回传：**黑名单**丢弃列出的头，**白名单**只保留列出的头。

### 存储与校验

- 列：`channel_extend.response_header_mode varchar(16)`，取值 `""`（关闭，复制全部）/ `blacklist` / `whitelist`；`channel_extend.response_headers text`，JSON 字符串数组。
- DTO：`extend_config.response_header_mode`、`extend_config.response_headers`（`relaykit/dto/channel_extend_settings.go`），常量 `ResponseHeaderModeBlacklist` / `ResponseHeaderModeWhitelist`、`MaxChannelResponseHeaderRules = 64`、`MaxChannelResponseHeaderNameLength = 128`。
- `Validate()`：模式必须是枚举值；有模式必须至少列出一个名称，无模式不能携带名称；最多 64 个，每个 1-128 字符，仅允许 RFC 7230 token 字符，不区分大小写去重。`IsZero()` 把两字段纳入判断，只配置了过滤的行不会被当作全零删除。
- 模型层 `model/channel_extend.go` 用 `common.Marshal` / `common.Unmarshal` 在 `[]string` 与 text 列之间转换；解码失败记 `SysError` 并按空列表处理。
- `[]string` 使 DTO 结构体不可直接比较，`controller/channel_authz.go` 的敏感变更判定改为比较两侧的 JSON 序列化结果（`omitempty` 使 nil 与空数组等价）。

### 过滤实现

- `relaykit/dto` 新增方法 `ChannelExtendSettings.AllowsResponseHeader(name)`：无模式放行；`Content-Type`、`Content-Encoding` **始终放行**（丢掉它们会让响应体不可解释）；黑名单未列出才放行；白名单列出才放行；名称匹配 TrimSpace 且不区分大小写。
- `service/http.go` ShouldCopyUpstreamHeader 在原有两条固定规则之后，从 gin 上下文 `ContextKeyChannelExtendSetting` 读取选中渠道的设置并调用该方法；上下文中没有设置时保持原行为。
- 生效范围是所有经 ShouldCopyUpstreamHeader 的复制点：`IOCopyBytesGracefully`（24 处非流式透传，含 count_tokens）、`copyCodexSSEHeaders`（流式路径仅复制的两个 Codex 头）、`relay/channel/openai/audio.go`、`relay/channel/minimax/tts.go`。只设置 Content-Type 后重新序列化 JSON 的适配器本来就不复制上游头，不受影响。

### 前端

渠道编辑抽屉 → 渠道额外设置，位于"渠道 TPM 上限"之后：Select **响应头过滤**（关闭 / 黑名单 / 白名单，随选项显示说明文案），选择非关闭时显示 Textarea **过滤的响应头**（每行一个名称，逗号亦可）。表单校验对应四条文案：至少一个名称、最多 64 个、名称字符非法、名称重复。两字段列入敏感字段与"渠道额外设置"的已配置标记。`buildExtendConfig` 在关闭时不发送这两个字段，后端视为清除。

### 兼容性

无行或模式为空时行为与上游完全一致。新增两列由 AutoMigrate 添加，text 列不设默认值。

### 测试

`relaykit/dto/channel_extend_settings_test.go`（Validate 新增 9 例、IsZero、`TestChannelExtendSettingsAllowsResponseHeader`）、`model/channel_extend_test.go` `TestUpsertChannelExtendPersistsResponseHeaderFilter`（往返、原地覆盖、关闭后清空、二次 AutoMigrate 幂等）、`service/http_test.go`（新增，覆盖 ShouldCopyUpstreamHeader 与 IOCopyBytesGracefully 端到端过滤）、`controller/channel_authz_test.go`（过滤变更属敏感、空数组等价于未配置）、前端 `lib/__tests__/response-header-filter.test.ts`（名称解析、四条校验、payload 映射、编辑回填）。

### 数据库验证

SQLite（glebarez/sqlite v1.11.0，modernc.org/sqlite v1.40.1，GORM v1.25.12）通过模型测试验证，含二次 AutoMigrate。**MySQL 与 PostgreSQL 本机没有实例，尚未验证**，部署前需在这两种数据库上确认 AutoMigrate 新增两列并重复启动无重复 ALTER。

---

## 15. 渠道额度上限与成本倍率（达上限自动禁用）

### 动机

预付费 / 折扣渠道通常按"买了多少美元额度"计量。上游只维护 `channels.used_quota` 累计消耗，没有"消耗到多少就停"的能力，也没有成本口径。本功能为渠道增加三项：**成本倍率**（每计费 $1 站内额度实际付给上游多少美元）、**额度上限**（累计消耗达到即自动禁用）、以及由前两者算出的**按倍率成本**（只展示，不落库）。上限比较的对象是站内计费消耗 `used_quota`，不是折算成本。

### 存储与校验

- 列：`channel_extend.cost_ratio double`（0 = 未设置）、`channel_extend.quota_limit bigint`（quota 单位，`common.QuotaPerUnit` = $1，0 = 不限）。以 quota 单位存储是为了与 `used_quota` 同单位比较，管理员修改 `QuotaPerUnit` 后判定不漂移。
- DTO：`extend_config.cost_ratio`、`extend_config.quota_limit`（`relaykit/dto/channel_extend_settings.go`），常量 `MaxChannelCostRatio = 1000`、`MaxChannelQuotaLimit = 2^53 − 1`（JS 安全整数）。
- `Validate()`：成本倍率必须是 `[0, 1000]` 内的有限数（拒绝 NaN / ±Inf），上限 `[0, 2^53 − 1]`。`IsZero()` 纳入两字段。
- 新方法 `ChannelExtendSettings.QuotaLimitReached(used int64) bool`：`quota_limit > 0 && used >= quota_limit`，包含边界。`model.Channel.QuotaLimitReached()` 读取渠道设置后调用它，所有启用路径共用。

### 判定与禁用（`model/channel.go`）

- 检查挂在 `updateChannelUsedQuota` 内。它是所有结算调用点（`service/quota.go`、`service/text_quota.go`、`service/task_billing.go`、`service/violation_fee.go`、`service/midjourney.go`、`relay/mjproxy_handler.go`）与批量更新刷盘（`model/utils.go` `batchUpdate`）的共同出口，因此不改任何计费文件，直写模式与 `BATCH_UPDATE_ENABLED` 模式都覆盖。
- 流程 `enforceChannelQuotaLimit(id)`：增量 ≤ 0（退款 / 差额回减）直接返回；`GetChannelExtendSettings(id)` 无上限时零开销返回；有上限则**读回**数据库中的 `status` 与 `used_quota`（多副本与批量刷盘都以持久化值为准）；渠道已非启用状态则返回；达到上限 → `UpdateChannelStatus(id, "", ChannelStatusAutoDisabled, reason)`，reason 形如 `额度已达上限：已用 $12.3456，上限 $10.0000`（前缀常量 `ChannelStatusReasonQuotaLimitReached`）。`UpdateChannelStatus` 自身负责内存缓存与 abilities 同步，状态未变化时返回 false，天然去重。
- 通知：model 不能导入 service，故通过钩子 `model.ChannelQuotaLimitReachedHandler` 由 `service/channel.go` 的 `init()` 注册 `notifyChannelQuotaLimitReached`：关闭该渠道的活动 WebSocket（与 `DisableChannel` 一致），`NotifyChannelWatchers(channel_update_<id>_3, …)` 发送含已用 / 上限 / 折算成本的通知。接收者与上游的渠道通知相同（上游 rc.45 起）：打开了渠道通知的管理员，root 未设置时默认接收；通知文字为固定中文，不随接收者语言变化。
- **不受**渠道"自动禁用"开关（`auto_ban`）与全局 `AutomaticDisableChannelEnabled` 约束：上限是管理员显式设置的。

### 防止被重新启用

已耗尽渠道在管理员调高上限前不得回到启用状态，五条启用路径全部加了守卫：

| 路径 | 行为 |
|---|---|
| 定时测试自动启用（`controller/channel-test.go` → `service.ShouldEnableChannel`） | 签名改为接收 `*model.Channel`，`QuotaLimitReached()` 为真时返回 false |
| 单个启用（`controller.UpdateChannelStatus`） | 目标为启用且渠道已耗尽 → `success:false`，消息 `channel.quota_limit_reached`（"该渠道已达额度上限，请先调高额度上限再启用"） |
| 批量启用（`controller.BatchUpdateChannelStatus`） | 跳过已耗尽渠道，不计入 `data`；有跳过时 `message` 为 `channel.quota_limit_skipped`（"N 个渠道已达额度上限，保持禁用"） |
| 标签启用（`model.EnableChannelByTag` → `controller.EnableTagChannels`） | 返回值改为 `([]int, error)`，已耗尽渠道不更新状态并把其 abilities 重新置为禁用；控制器在有跳过时返回同一条消息 |
| 插件定时任务（上游 2026-11 的 provider 插件 `scheduled` 钩子，`service/provider_plugin_scheduled.go` `runScheduledPlugin`） | 钩子返回 `keyStatus: "enabled"` 时，在 `UpdateScheduledChannelLocked` 事务**之前**读一次 `QuotaLimitReached()`，已耗尽则不改 Key / 渠道状态（凭据、余额等其他结果照常写入）。不能放进事务里的 `SetScheduledChannelKeyStatus`：SQLite 单连接下事务内再查 `channel_extend` 会互相等待 |

`restoreMultiKeyChannelIfAvailable` 只恢复原因为 `All keys are disabled` 的渠道，不会误恢复。多 Key 渠道以整渠道维度禁用（`usingKey` 为空即写渠道级状态与原因）。后端 i18n 新增 `channel.quota_limit_reached` / `channel.quota_limit_skipped`（en / zh-CN / zh-TW）。

### 前端

- 渠道编辑抽屉 → 渠道额外设置，紧随"渠道 TPM 上限"：**渠道成本倍率**（number，step any）与**渠道额度上限（USD）**（标签随货币显示模式变化；输入用 `parseQuotaFromDollars` / `quotaUnitsToEditableAmount` 与 quota 单位互转）。编辑已有渠道时帮助文案追加"当前累计已用 X"与"按倍率折算的累计成本 Y"。表单字段名分别为 `cost_ratio`、`quota_limit_amount`（显示货币金额）。
- 校验文案：`渠道成本倍率必须在 0 到 1000 之间`、`渠道额度上限必须为 0 或正数`（含超出安全整数范围）。两字段列入敏感字段与"渠道额外设置"已配置标记。
- 渠道列表 `BalanceCell`：设置了上限的渠道"已用"徽标变为 `已用 · 83%`，≥ 90% 为 warning、≥ 100% 为 danger；悬浮提示追加"额度上限：$Y (83%)"与"折算成本：$Z (×0.2)"。为此列表 / 搜索接口的每一行现在附带非零 `extend_config`（`controller.attachChannelExtendConfigs`，一次 `WHERE channel_id IN (...)`）。标签聚合行不显示上限与成本。
- 被自动禁用后，状态列的原因提示直接显示上述 reason 文本。

### 兼容性

无行或两字段为 0 时行为与上游完全一致。两列由 AutoMigrate 添加并带默认值 0，旧行读出为"未设置"。`used_quota` 是渠道建立以来的累计值，续费时需把上限调高（上限 = 旧上限 + 新充值），而不是填"剩余额度"；不提供重新计数。任务退款会让 `used_quota` 回落，已禁用的渠道不会因此自动恢复。

### 测试

`relaykit/dto/channel_extend_settings_test.go`（Validate 新增 8 例、IsZero、`TestChannelExtendSettingsQuotaLimitReached`）、`model/channel_extend_test.go`（`TestUpsertChannelExtendPersistsQuotaLimit` 含二次 AutoMigrate 与 `GetChannelExtendsByIds`；`TestUpdateChannelUsedQuotaDisablesChannelAtQuotaLimit` 覆盖未达 / 恰好达到 / 禁用后继续结算不重复通知 / 无上限渠道不受影响；`TestUpdateChannelUsedQuotaRefundNeverDisables`；`TestEnableChannelByTagKeepsExhaustedChannelsDisabled` 含 abilities 断言）、`service/provider_plugin_test.go` `TestScheduledKeepsChannelAtQuotaLimitDisabled`（定时钩子报告 Key 可用：已用等于上限的渠道保持自动禁用，低于上限的恢复启用；去掉守卫时失败）、前端 `lib/__tests__/channel-quota-limit.test.ts`（倍率与上限校验、显示货币 → quota 单位换算、编辑回填）。

### 数据库验证

SQLite（glebarez/sqlite，GORM）通过模型测试验证，含二次 AutoMigrate。**MySQL 与 PostgreSQL 本机没有实例，尚未验证**，部署前需确认 AutoMigrate 新增 `cost_ratio`（double）与 `quota_limit`（bigint）两列且重复启动无重复 ALTER。

---

## 16. 渠道可用时段（时段外不参与选路）

### 动机

某些渠道只在特定时段可用或划算（供应商优惠时段、账号限制、备用线路只在夜间兜底）。上游选路只看分组、模型、状态、优先级和权重，没有任何读取时间的逻辑。本功能为渠道配置一组按周几加时分的可用窗口：**时段外的渠道不参与选路**，流量自动转到其他渠道；渠道状态不变，不发通知，窗口一到自动恢复参与。已确认的三个决策：粒度为周几 + HH:MM；指定渠道在时段外视同渠道不可用；时段外完全不可用，不做降级兜底。

### 存储与校验

- 列：`channel_extend.schedule text`，JSON 形如 `{"timezone":"Asia/Shanghai","windows":[{"days":[1,2,3,4,5],"start":"09:00","end":"18:00"},{"start":"22:00","end":"06:00"}]}`；空 = 全天可用。
- DTO：`extend_config.schedule`，类型 `dto.ChannelSchedule{Timezone, Windows []ChannelScheduleWindow{Days, Start, End}}`（`relaykit/dto/channel_extend_settings.go`），常量 `MaxChannelScheduleWindows = 16`。`Days` 用 0（周日）到 6（周六），空 = 每天。
- `Validate()`：时区必填且可通过 `time.LoadLocation` 加载（进程内 `sync.Map` 缓存，避免每次选路重新解析 tzdata）；窗口 1 到 16 个；`Start` / `End` 必须是严格的 `HH:MM`；开始不能等于结束；星期在 0 到 6 且不重复。`IsZero()` 纳入该字段，敏感变更判定沿用现有的 JSON 比较。
- `ChannelSchedule.Contains(at)`：把时刻换算到规则时区后按分钟比较。开始含、结束不含；`End <= Start` 表示跨午夜，归属开始的那一天（周五 22:00 到 06:00 覆盖周六 05:59，不覆盖周六 23:00）；多个窗口取并集。时区在运行时加载失败按"规则不生效、全天可用"处理（校验阶段已拒绝未知时区，这只在缺 tzdata 的镜像里发生）。`ChannelExtendSettings.AvailableAt(at)` 是选路谓词的入口。

### 选路接入

- 新过滤种类 `dto.FilterChannelSchedule`（`dto/channel_constraints.go`），携带 `At time.Time`。`model/channel_constraint.go` `channelMatchesFilter`：`ExtendConfig == nil` 放行，否则 `AvailableAt(filter.At)`；评估顺序排在 `input_tokens` 之后。新增 `model.FiltersReadExtendConfig(filters)`，DB 模式的 `filterAbilitiesByConstraints` 与指定 / 亲和渠道的 `fillExtendConfigForFilters`（原 `fillExtendConfigForInputFilter`）都用它决定是否回填 `channel_extend`。
- 挂载点在 `service/channel_select.go` `SelectChannelForRequest` 开头：`HasAnyChannelSchedule()` 为真且本请求尚未挂载时附加过滤器，`At` 取 `ContextKeyRequestStartTime`（缺省 `time.Now()`），同一请求的所有重试复用同一时刻。HTTP distributor 与 Responses WebSocket 都经由该函数，两条路径同时生效（顺带补上了 §10 输入 token 边界未覆盖 WebSocket 的缺口，但仅限时段过滤）。
- `HasAnyChannelSchedule()`（`model/channel_cache.go`）：内存模式由 `InitChannelCache` 维护 `anyChannelSchedule`；DB 模式按 `schedule <> ''` 计数并缓存一分钟，`InitChannelCache` 使其立即失效。无渠道配置时段时零开销。
- 指定渠道（token pin，还要满足 §63 的模型和分组限制）在时段外：视同渠道不可用，返回 403 `distributor.channel_disabled`，规则本身只进日志（`pinned channel N is outside its availability schedule`）。`origin_task` pin（任务轮询 / 取结果必须回到创建任务的渠道）**豁免**时段过滤。亲和渠道在时段外：放弃亲和走常规选择。候选全部时段外：503 通用"无可用渠道"，distributor 记 `no available channel with channel_schedule filter active`。
- 渠道状态不变、不通知；时段过滤在候选集阶段剔除，不进入 RPM/TPM 循环，不消耗 RPM 槽位。
- 健康检查（2026-12-22 修正）：渠道在时段外可能是故意拒绝请求（例如账号只在某些时段可用），这时的测试结果不代表渠道坏了。定时测试（`runChannelTestTask` 的 mode 为空）跳过时段外的渠道；手动「测试全部」照常测试，但不会因为失败或超时禁用它（测试成功时仍会照常自动启用）。每个渠道在开始测试前和收到结果后各判断一次：结果回来时窗口已经关闭的，同样不禁用，因为失败可能是时段造成的。单个渠道的手动测试本来就不禁用渠道。`runChannelTestTask` 用 `attachChannelExtendConfigs` 一次查询取回各渠道的时段。修正前，开了自动测试和自动禁用时，时段外拒绝请求的渠道会被禁用；没开自动启用的话，窗口到了也不会恢复。
- Responses WebSocket 已锁定渠道的连接（2026-12-22 修正）：`restoreConnectionContext` 每一轮检查锁定渠道的时段。进行中的回答不打断；窗口结束后的下一轮返回 403（`access_denied`，消息与渠道被禁用时相同："This channel has been disabled"），随后网关以 1008 关闭连接，客户端重连时选路会换到时段内的渠道。时段本身只写日志：`locked channel %d is outside its availability schedule; closing the connection`。修正前，连接会一直使用原渠道。实测 Codex CLI 0.179.0（自定义 provider，`supports_websockets = true`）：收到 403 后记一条 `retrying response stream … http_status_code=403` 警告，约 1 秒内重新连接，发送完整对话（不带 `previous_response_id`），在另一个渠道上把任务做完，退出码 0。

### 前端

- 渠道编辑抽屉 → 渠道额外设置末尾：**可用时段** Switch；开启后显示 **时段时区**（`Combobox`，候选来自 `@/lib/timezones` 的 `COMMON_TIMEZONES`，该列表自 pricing 迁出并在 `billing-expr.ts` 保留 re-export；允许输入其他 IANA 名称）与 **可用时间窗口** 列表（每行星期 `MultiSelect` + 开始 / 结束 `Input type="time"` + 删除按钮；"添加时段"最多 16 条）。表单字段 `schedule_enabled` / `schedule_timezone` / `schedule_windows`，列入敏感字段与已配置标记；`buildExtendConfig` 关闭时不发送 `schedule`。
- 校验文案：需要指定时区；至少一个时段或关闭；最多 16 个；HH:MM 格式；开始结束不能相同。
- 渠道列表：状态列对"启用但当前时段外"的渠道追加中性徽标 **时段外**，悬浮显示时区与各窗口（星期名按界面语言本地化）。卡片视图原本对启用渠道隐藏状态徽标，时段外时改为显示。浏览器端判定 `isInsideChannelSchedule`（`lib/channel-utils.ts`）用 `Intl.DateTimeFormat` 按规则时区换算，与后端同规则。

### 兼容性

无行或 `schedule` 为空时行为与上游完全一致。新列由 AutoMigrate 添加，text 无默认值，旧行 NULL 视为无规则。多副本各自以本机时钟判定，依赖 NTP；内存缓存模式下管理端保存立即刷新本副本，其他副本最长 `SYNC_FREQUENCY` 后生效。

### 测试

`relaykit/dto/channel_extend_settings_test.go`（Validate 新增 11 例、IsZero、`TestChannelScheduleContains` 覆盖边界含 / 不含、周末、跨午夜归属、多窗口、时区换算、时区加载失败）、`model/channel_extend_test.go` `TestUpsertChannelExtendPersistsSchedule`、新文件 `model/channel_schedule_filter_test.go`（内存缓存 / DB 双模式窗口过滤、跨午夜次日凌晨、无合格渠道、`HasAnyChannelSchedule` 及 DB 模式 TTL 失效）、`service/channel_select_exclude_test.go`（时段外渠道被剔除、时段内两渠道都参与、同一请求过滤器只挂一次、token pin 时段外 403、origin_task pin 豁免、时段内 pin 正常）、前端 `lib/__tests__/channel-schedule.test.ts`（时段判定、校验、payload、编辑回填）。本地端到端：DB 模式与 `MEMORY_CACHE_ENABLED=true` 各一轮（两渠道分流 → 一个设为时段外后 20 次请求全部转移 → 改回时段内恢复分流 → 两个都时段外返回 503 且状态仍为启用）；Chrome 界面检查抽屉编辑器与"时段外"徽标。

2026-12-22 修正补充：`controller/channel_test_internal_test.go` `TestChannelTestTaskRespectsAvailabilitySchedule` 真实运行定时测试与手动测试，模拟上游返回 401：定时测试只测时段内的渠道并把它禁用，时段外的渠道没有收到请求；手动测试测到时段外的渠道，但不禁用它；最后一段用可替换的时钟 `channelTestNow` 在请求途中把时间拨过窗口结束，渠道不被禁用。禁用在后台执行，所以测试断言本次运行的统计，并等待状态变化。`relay/responses_websocket_test.go` `TestRestoreConnectionContextEndsConnectionOutsideSchedule`：时段内的一轮通过，时段外的一轮返回 403，错误里不提时段，日志写明原因。三处修正分别去掉后，对应测试都会失败。

本地端到端用模拟上游，五种配置全部通过：SQLite 不开内存缓存、SQLite 开内存缓存、MySQL 8.0 + Redis + 两个节点、PostgreSQL 16 两个节点不开内存缓存、PostgreSQL 16 + Redis + 两个节点。Redis 用的是仓库测试所用的 miniredis；配置了 Redis 时网关会强制打开内存缓存。两个节点时，管理接口发到主节点，转发请求发到从节点。
- 健康检查：覆盖返回 401、响应超过 `ChannelDisableThreshold`、多密钥渠道（按密钥禁用）和关闭自动禁用的渠道。三种自动测试方式（全部、只测开了自动禁用的、只测已自动禁用的）都跳过时段外的渠道。手动「测试全部」测到时段外的渠道但不禁用，多密钥渠道的密钥也不禁用。已自动禁用、在时段外、上游已恢复的渠道，由手动测试重新启用。测试在窗口内开始、30 秒后窗口已过才返回 401 的渠道，不被禁用。
- Responses WebSocket：窗口自然结束、令牌指定渠道、auto 分组、多密钥渠道、连接途中管理员把时段改到现在之外，这五种情况的下一轮都返回 403 并以 1008 关闭。重连后都换到了另一个渠道，auto 分组落到 default 分组。令牌指定的渠道在时段外时，重连后第一轮返回 403 `get_channel_failed` 并关闭。
- 真实 Codex CLI：结果见上。

对照：同一套脚本跑第一次修正之前的代码，有 8 项失败；只去掉「收到结果后再判断一次」，只有窗口途中关闭的那一项失败。

### 数据库验证

SQLite（glebarez/sqlite，GORM）通过模型测试验证，含二次 AutoMigrate。**MySQL 与 PostgreSQL 本机没有实例，尚未验证**，部署前需确认 AutoMigrate 新增 `schedule` text 列且重复启动无重复 ALTER。

---

## 17. 实时 RPM 与 TPM 统计

### 动机

上游的 RPM / TPM 只在使用日志页显示，每次查看都对 logs 表执行"最近 60 秒消费日志的条数和 token 之和"：一次只能按当前筛选看一组数，依赖消费日志开关，而且 `prompt_tokens` 的口径随上游格式变化（OpenAI 格式含缓存，Claude 格式不含），缓存多的 Claude 流量 TPM 明显偏低，也无法细分缓存。本功能用 Redis 统计两类实时数据：渠道 / 用户列表上的 RPM、TPM 及其明细，以及使用日志页的 RPM、TPM 和四项细分。

### 口径

- **分发次数**（渠道 / 用户列表的 RPM）：计数点是 `RequestPolicyState.BeginAttempt`（`service/request_policy.go`），普通转发、Responses WebSocket 每一轮、异步任务提交、Midjourney 都经过它。渠道 RPM 按每次分发计，重试与失败都计；用户 RPM 只在请求首次分发时计一次。用户 ID 在请求策略状态创建时记录，此时已完成鉴权。
- **结算请求与 token**（TPM 与使用日志页的 RPM）：在写消费日志的同一处计数（`RecordSettledUsage`），记录的用户名、令牌名、模型名、渠道、分组与那条日志完全一致。覆盖文本（含 Responses）、音频、实时语音、异步任务、Midjourney；渠道测试、违规扣费、免费 count_tokens 不是真实流量，不计。
- **四项 token**：输入（不含缓存）、缓存读取、缓存写入、输出；TPM 是四项之和。OpenAI 格式的输入数包含缓存读取与写入，减掉后按 0 封底（缓存写入上报的前缀计数可能重叠）；Claude 格式、旧版 Claude 转 OpenAI 用量、OpenRouter 的 Claude 计费，输入本来就不含缓存。判定规则与计费一致（`settledTextTokens`、`settledOpenAITokens`，`service/token_stats.go`）。只读取计费已算好的汇总，不改变扣费。
- 不计入：渠道测试、自动健康检查、任务轮询，以及未选到渠道就被拒绝的请求。

### 实现（`service/rpm_stats.go`、`service/token_stats.go`）

- 事件只在进程内存累加；有 Redis 时后台每 2 秒用一个 pipeline 批量写入，所有键 120 秒过期。Redis 写入次数只与实例数有关，多个实例写同一组键自然相加；写入失败丢弃该批（每分钟最多一条错误日志），不重试。
- 10 秒一个桶，读取时取结束时间早于"当前时间减 4 秒"的最近 6 个桶，正好一分钟；数字比当前时刻晚 4 到 14 秒，但不会读到写了一半的桶。
- 键名 `rpmstat:<kind>[:<owner>]:<bucket>`（`bucket` = unix 秒 / 10）：
  - 分发次数：`ch`（字段渠道 ID）、`u`（用户 ID）、`cu:<channelId>`（用户 ID）、`uc:<userId>`（渠道 ID）。
  - 结算统计，字段为"指标 \x1f 值"，指标为 `req` / `in` / `cr` / `cw` / `out`：汇总层 `s:all`、`s:ch`、`s:u`、`s:m`（模型）、`s:g`（分组）、`s:t`（令牌名）、`s:ti`（令牌 ID，§62）、`s:cu:<channelId>`；明细层 `s:d:<userId>`，值为"令牌名 \x1f 模型 \x1f 渠道 \x1f 分组 \x1f 令牌 ID"；`s:users` 记录用户 ID → 用户名，供用户名筛选使用，不查用户表。
- 使用日志页的读取（`LogRate`）：无筛选、单一精确条件（渠道 / 用户名 / 模型 / 分组 / 令牌名 / 令牌 ID）、渠道 + 用户名直接读汇总层；其余组合（含 `%` 模糊匹配）读匹配用户的明细层再过滤，普通用户查看自己的日志只读本人明细。筛选语义与原 SQL 一致：精确匹配，或最多 2 个 `%` 的模糊匹配（关键词至少 2 个字符，`_` 按字面），模糊匹配不区分大小写；不合法的模式返回与原查询相同的错误。
- 无 Redis：桶留在进程内存直接读取，只统计本实例，返回 `source: memory`。Redis 读取失败时日志页返回 `rate_source: unavailable`，额度照常返回。
- 开关：环境变量 `RPM_STATS_ENABLED`，默认 `true`；关闭后返回 `source: disabled`。
- 专用 Redis：设置 `RPM_STATS_REDIS_CONN_STRING`（格式同 `REDIS_CONN_STRING`；连接池 `RPM_STATS_REDIS_POOL_SIZE`，默认 10）后，全部统计键改写到这个 Redis，主 Redis 不再承担统计的写入、内存和明细扫描；主 Redis 未开启时也能单独使用。启动时连不上只记日志并自动重连，期间统计少计、读取显示不可用，网关照常转发；连接串格式错误时退回本实例内存统计，绝不改用主 Redis。统计数据可丢，专用 Redis 不需要持久化，建议设置内存上限并使用 `allkeys-lru`。

### 接口

| 端点 | 权限 | 返回 |
|---|---|---|
| `GET /api/channel/rpm?ids=1,2,3` | 管理员 + 渠道读权限 | 各渠道 RPM（`items`）与 token 统计（`tokens`），一次最多 200 个 ID |
| `GET /api/channel/:id/rpm/users?limit=20` | 管理员 + 渠道读权限 | 该渠道下的用户，每行含 RPM 与 token 统计；`limit` 最大 100 |
| `GET /api/user/rpm?ids=1,2,3` | 管理员 | 各用户 RPM 与 token 统计 |
| `GET /api/user/:id/rpm/channels?limit=20` | 管理员 | 该用户在各渠道的 RPM 与 token 统计（渠道拆分取自该用户的明细层） |
| `GET /api/log/stat`、`GET /api/log/self/stat` | 原权限不变 | `quota` 仍按所选时间段查 logs 表；`rpm`、`tpm` 改为实时统计，新增 `tpm_input`、`tpm_cache_read`、`tpm_cache_write`、`tpm_output`、`rate_source`、`rate_window_start`、`rate_window_end`；带 `rate_only=true` 时跳过额度查询 |

token 统计的字段为 `requests`、`input`、`cache_read`、`cache_write`、`output`。明细接口另返回 `total`（RPM 之和）与 `total_tokens`，不受 `limit` 截断。`model.SumUsedQuota` 不再执行 RPM / TPM 的那条 SQL，只算额度。

### 前端

- 共享组件 `web/src/components/live-rpm.tsx`：`useLiveRpmTotals` 按当前页 ID 每 10 秒轮询（页面不可见时暂停，失败时显示"-"而不是旧数字）；`LiveRpmCell` 点开为懒加载的明细弹层，每行显示 RPM 与 TPM；`LiveTpmCell` 显示 TPM，点开为四项细分。`QuotaDetailsPopover` 兼容扩展了可选的 `onOpenChange`。
- 渠道列表与卡片视图、用户列表：新增 RPM、TPM 两列；标签聚合行显示其下渠道之和；隐藏敏感信息时明细只隐藏用户名。
- 使用日志页统计条：额度、RPM、TPM、输入 TPM、缓存读取 TPM、缓存写入 TPM、输出 TPM。RPM / TPM 用 `rate_only` 请求单独每 10 秒刷新，不重复执行额度 SQL；`memory` 时标注"仅统计当前服务实例"，不可用时显示"-"。
- 额度按所选时间段汇总 logs 表，范围长、日志多时可能要几分钟。换了时间段或其他筛选后，算完之前显示"加载中..."，查询失败显示"-"，不沿用上一次查询的数字，也不显示 $0；RPM / TPM 不受影响。两套页面布局相同。
- 7 种语言新增 14 条文案。

### 兼容性

不改表结构。默认开启，但只计数，不改变请求处理与扣费；`RPM_STATS_ENABLED=false` 可完全关闭。使用日志页 RPM / TPM 的口径有三处变化：窗口改为"最近一个完整分钟"（原为实时的最近 60 秒）；TPM 统一包含缓存（Claude 流量会变大）；不再计入渠道测试、违规扣费与 count_tokens。

### 测试

`service/rpm_stats_test.go`：经 `BeginAttempt` 的重试计数口径；miniredis 下两个实例写同一个 Redis 后相加（分发次数与结算 token），窗口只含已结算的完整一分钟，所有键都带过期；关闭时返回 `disabled`；配置专用 Redis 后统计键只落在专用 Redis、主 Redis 不增加任何键，连接串错误时退回内存而不是主 Redis；四种用量格式的输入去缓存规则（OpenAI、重叠封底、Claude、Claude 拆分写入、旧版 Claude 转换）与实时语音；使用日志页 14 种筛选组合在内存与 Redis 两种模式下结果相同，非法模式返回错误。前端 `components/__tests__/live-rpm.test.tsx`（明细行 RPM 与 TPM、标签行 TPM 求和与细分弹层、缺数据显示"-"等）与 `features/usage-logs/components/__tests__/live-rate-stats.test.tsx`（细分徽标、`rate_only` 轮询带同样的筛选、不可用显示"-"、仅本实例提示；两套布局下换时间段后额度先显示"加载中..."再显示新数字、查询失败显示"-"）。

本地端到端（专用 Redis）：主 Redis 与统计 Redis 分别是两个 miniredis，两个网关实例都配置 `RPM_STATS_REDIS_CONN_STRING`。上述 11 种日志页筛选组合全部与预期一致，主 Redis 上的 `rpmstat:*` 键数量不变，新键全部出现在统计 Redis。统计 Redis 停掉后重启网关：启动日志提示 ping 失败，转发正常，日志页额度照常、RPM / TPM 显示不可用；统计 Redis 恢复后无需重启即恢复。

### 数据库验证

没有表结构变更，也没有新增 SQL；`SumUsedQuota` 只删除了 RPM / TPM 那条查询，额度查询不变，不涉及三库验证。miniredis 不等同于真实 Redis，集群模式与内存占用需在测试环境确认。

---

## 18. 仓库维护类变更

### 18.1 移除 GitHub workflows（`a034e98b3`）

删除 `.github/workflows/` 下全部 6 个文件：`ci.yml`、`docker-build.yml`、`docker-image-branch.yml`、`electron-build.yml`、`release.yml`、`sync-release-to-gitcode.yml`。目的是避免 fork 在 GitHub 上触发上游的构建、发版和镜像同步流水线。`.github/` 下的 issue / PR 模板、`CODE_OF_CONDUCT.md`、`FUNDING.yml`、`SECURITY.md` 保留。

### 18.2 移植提交（`5f22a93b0`）

上游在基线之前重构了四个接缝（seam）：重试判定抽到 `service.DecideRelayRetry`；渠道选择抽到 `service.SelectChannelForRequest`（HTTP distributor 与 Responses WebSocket 共用）；计费准备抽到 `relay.PrepareRequestBilling`；重试设置 UI 迁到 request-policies 页并经 `/api/option/request_policy` 整体校验。该提交把 fork 功能 re-home 到这些接缝上：

- 400 关键词判断移入 `DecideRelayRetry`，5 个重试相关 option key 加入 request-policy 白名单与校验，前端字段从 `SecuritySettings` 移到 `request-policies/`。
- 输入 token 边界、渠道 RPM/TPM、count_tokens 门控在 `SelectChannelForRequest` 内生效（因此 Responses WebSocket 也继承渠道过滤，但见 §4 / §10 中 WS 未覆盖的两点）。
- count_tokens / input_tokens 免费路径进入 `PrepareRequestBilling`。
- 分组模型折扣成为分组设置编辑器的一个标签页。
- 上游测试适配 `GetRandomSatisfiedChannel` 新签名、`channel_extend` 表与新 option。
- 同时把 `channel.ExtendConfig.Validate()` 在 `validateChannel` 中的位置前移；`go.mod` 中 `github.com/fxamacker/cbor/v2` 从 indirect 变为直接依赖。

---

## 19. 与上游同步的注意事项

### 19.1 流程

1. `git fetch https://github.com/QuantumNous/new-api.git main`
2. `git rebase FETCH_HEAD`（fork 提交线性重放）
3. 解决冲突后跑 Go 与前端测试，重点是下面列出的热点文件。
   - 前端 7 个语言文件：上游从 `e2321a5a9` 起按 `localeCompare` 给 key 排序，fork 几乎每个前端提交都会在这里冲突。按 key 做三方合并：以当前（上游 + 已重放的提交）为准，套用被重放提交相对其父提交新增 / 修改 / 删除的 key；上游已有 key 的顺序不动，新 key 插在第一个排在它后面的 key 之前。2026-10-30 与 2026-11-10 的同步都用一个 git merge driver 自动完成了这一步（按行处理，保留 `a` 这类转义；脚本没有放进仓库）。合并后检查每种语言：fork 的 key 都在、上游改动没丢、上游 key 的顺序没变。
4. 如上游再次重构接缝，参照 `5f22a93b0` 的做法把 fork 逻辑挪到新接缝，而不是在旧位置硬保留。

### 19.2 高频冲突文件

| 文件 | 原因 |
|---|---|
| `service/channel_select.go` | 渠道 RPM/TPM 循环、`ExcludeChannelIds`、指定 / 亲和渠道的 `TakeChannelRateLimit`；上游 2026-11 重写了 `CacheGetRandomSatisfiedChannel`（按分组记 `lookupErr`，全部分组都没有该模型时报 404），fork 把上游函数体改名为 `cacheGetRandomSatisfiedChannelOnce`、外层仍是限流重选循环，两处 `GetRandomSatisfiedChannel` 都传 `ExcludeChannelIds` |
| `model/channel_cache.go` | `channelExtendIDM`、`GetRandomSatisfiedChannel` 新增 `excludeChannelIds` 参数、多个 `HasAny*` 标志 |
| `model/ability.go` | `GetChannel` 新参数、`filterAbilitiesByConstraints` 回填 extend；上游 rc.45 的 @ 修饰符回退查找在 fork 的排除已失败渠道之前 |
| `model/channel_constraint.go` | count_tokens 与 input_tokens 谓词 |
| `service/relay_error.go` | `DecideRelayRetry` 中的关键词分支、渠道强制重试分支；§34 / §35 / §37 `ProcessChannelError` 的报错行带上游请求 ID、渠道名、分组与模型（模型必须在括号内最后） |
| `controller/token.go` | `AddToken` / `UpdateToken` 拆出 `addTokenFor` / `updateTokenFor`（按归属用户 id），供 §26 复用 |
| `service/security_verification.go` / `service/access_token_scope.go` | §26 新增的 `admin.user.token.read`、§27 新增的只认 2FA 的 `channel.config.copy` 二次验证 scope |
| `model/log.go` | 上游 rc.44 把列表查询改为 `LogFilter` 结构体：§28 把它的 `Channel int` 改为 `Channels []int`（`channel_id IN ?`），§29 / §30 / §33 加了 `Metrics LogMetricsFilter` 字段并在 `apply` 里生效（§33 的 `Stream` 也在其中）；`SumUsedQuota` 仍是参数形式，渠道参数为 `[]int`、末尾加 `LogMetricsFilter`；§30 给 `Log` 加了 `first_response_ms` 列；§35 `RecordConsumeLog` 开头调用 `logRequestSummary`；§43 给 `Log` 加了 `response_model` / `response_model_mismatch` 列（`RecordConsumeLog` 与 `RecordErrorLog` 都写），`LogMetricsFilter` 加 `ResponseModel` / `ResponseModelMismatch`，`applyTo` 改为返回 error；§47 `LogMetricsFilter` 加 `RequestPlugin` / `RequestPluginRule`，`applyTo` 对 `other` 加 LIKE 条件 |
| `controller/log.go` | `logFilterFromQuery` 改为返回 error（解析渠道列表与指标筛选），列表、用户列表与导出三处调用都检查；统计接口仍逐个解析参数；§47 `parseLogMetricsFilter` 加 `admin` 参数，只有管理员接口读请求处理规则 |
| `service/log_info_generate.go` / `model/log_other.go` | §43 上游的 `AppendResponseModelLogInfo` 开头加一行 `other.SetResponseModel(...)`（在上游「与请求相同就不记」的提前返回之前）；`LogOther` 末尾加两个不进 JSON 的私有字段和 `SetResponseModel` |
| `model/main.go` | §30 / §43 ClickHouse 日志表建表语句加 `first_response_ms`、`response_model`、`response_model_mismatch`，`clickHouseLogAddedColumns` 给已有表补列；§38 `migrateDB` 的 AutoMigrate 列表末尾加素材库的四张表（`AssetLibraryAccount`、`AssetLibraryGroup`、`AssetLibraryAsset`、`AssetLibraryVerification`） |
| `middleware/secure_verification.go` | §27 给 `SecureVerificationRequired` 加了 scope 参数，`ErrTwoFANotEnabled` 归为 `SECURITY_PROOF_METHOD_MISMATCH` |
| `web/src/features/channels/components/drawers/channel-mutate-drawer.tsx` | §27 新建抽屉接受 `initialValues`（粘贴的配置） |
| `web/src/features/keys/*` | §26 的归属用户上下文（API、表格、抽屉、行操作、provider 都按 owner 分支） |
| `controller/model.go` | §32 把 `ListModels` 计算模型名的部分拆成 `listableModels`，`/v1/models` 与 Key 可调用模型接口共用；上游改 `ListModels` 的过滤规则时要改在 `listableModels` 里（2026-12-19 上游新增的 `modelListPolicy` 就放在这里） |
| `web/src/features/channels/components/channels-columns.tsx` / `channel-card.tsx` | §32 模型列改为数量 + `ModelListPopover`，卡片底部分组旁显示同一单元格 |
| `web/src/features/keys/components/api-keys-cells.tsx` | §32 `ModelLimitsCell` 改为打开时加载可调用模型的 `ModelListPopover`（IP 限制单元格不变） |
| `controller/relay.go` | `AddFailedChannel`、count_tokens 分派、耗尽错误、强制重试换不到渠道时返回上一次错误；§31 错误已写进流时不再追加 JSON 错误；§34 每次尝试先清空上游请求 ID；§34 / §35 最终的 relay error 行带渠道名、分组与上游请求 ID |
| `relay/compatible_handler.go` / `relay/claude_handler.go` / `relay/gemini_handler.go` / `relay/responses_handler.go` | §31 在 `DoResponse` 前后接入 `service.GuardEmptyOutput` / `Finish`；§49 紧接着守卫接入 `service.RewriteResponseModel`，它的 `Finish` 在守卫的 `Finish` 之前（改写在守卫之上，顺序不能反）；上游 2026-12 的 `WaiveEmptyStreamFailure`（渠道「无输出失败不计费」）放在守卫的 `Finish` 之后、且只在没有错误时调用 |
| `relay/helper/common.go`（`FlushWriter`） | 上游 #7956 起 `FlushWriter` 顺着 `Unwrap` 链找第一个有 `FlushError` 的 writer 并调用它，没有就一直找到连接本身。fork 里会暂存输出的 writer 必须自己实现 `FlushError`（§31 的守卫已实现），否则 flush 会直接发出 200 状态行。上游改这段查找逻辑时要重跑 `TestStreamHelpersKeepAHeldEmptyOutputResponseUnsent` |
| `controller/channel.go` | `extend_config` 读写、`CopyChannel` 状态、`buildFetchModelsHeaders` |
| `relay/helper/price.go` | `HandleGroupRatio` 折扣乘法 |
| `service/http.go` / `relay/channel/api_request.go` | `ShouldCopyUpstreamHeader` 响应头过滤；§34 `UpstreamRequestIdFromHeader`（`DoRequest` 用它取上游请求 ID，取代只认 `X-Oneapi-Request-Id`）；§60 两个函数都多认一个设置的名字；§5 渠道超时用到 `context`，上游自己的代码不再需要它时会删掉 import（2026-10-30 同步时发生过，文本能合并但编译失败） |
| `dto/channel_constraints.go` | §10 的 `FilterInputTokens` 常量与 `ChannelFilter.InputTokens` 字段，紧挨上游的 `FilterTaskPluginEndpoint` / `TaskPluginRelayOnly` |
| `web/src/hooks/use-sidebar-data.ts` / `__tests__/sidebar-config.test.tsx` | §38 素材库入口（按 `asset_library_enabled` 显示）与其测试；上游给 `useSidebarData` 加了 `badges` 参数和模型定价角标测试 |
| `web/src/features/dashboard/components/models/log-stat-cards.tsx` | §22 品牌外框 `brand-surface rounded-2xl`；列数跟随上游（缓存用量卡片加入后为 `lg:grid-cols-7`） |
| `web/src/features/usage-logs/components/dialogs/details-dialog.tsx` | §9 折扣明细两行放在缓存明细之前；缓存明细的显示条件跟随上游（`isClaude || hasCacheWrite12h`） |
| `relay/request_billing.go` / `service/text_quota.go` / `service/quota.go` | 免费路径、TPM 记账、realtime 预扣读 PriceData |
| `middleware/distributor.go` | 输入 token 估算、extend setting 注入、count_tokens 不记亲和 |
| `middleware/auth.go` | 多分组 key 归一化 |
| `controller/token.go` | `applyTokenGroupBinding` |
| `model/option.go` / `model/request_policy.go` / `controller/option.go` | 新 option key |
| `router/relay-router.go` | 两个新路由、`ModelRpmTpmRateLimit` 挂载 |
| `relaykit/dto/channel_extend_settings.go` / `channel_settings.go` / `user_settings.go` | DTO |
| `web/src/features/channels/components/drawers/channel-mutate-drawer.tsx` | 大量新增字段 |
| `web/src/features/channels/lib/channel-form.ts` | extend_config 与 count_tokens 映射；`setting` 的读写里上游的 `no_charge_empty_failure` 在前，fork 的字段（从 `gemini_omit_null_fields` 起）在后 |
| `service/request_policy.go` | `BeginAttempt` 中的实时 RPM 计数、`userID` 字段 |
| `service/text_quota.go` | §45 `PostTextConsumeQuota` 在 `effectiveBillingUsage` 和渠道亲和记录之后识别缓存超出、按渠道开关替换 `billingUsage`，生成 `other` 之后调用 `recordUsageCacheOverflow` |
| `service/text_quota.go` / `service/quota.go` / `service/task_billing.go` / `relay/mjproxy_handler.go` | 消费日志参数改为先赋给 `logParams`，再调用 `RecordSettledUsage` 与 `RecordConsumeLog` |
| `model/log.go` / `controller/log.go` | `SumUsedQuota` 只算额度、`ValidateLogTextPattern`；日志统计接口改读 `service.LogRate`；个人统计 `GetLogsSelfStat` 开头用上游的登录用户 ID 检查，额度与 RPM / TPM 都按这个 ID 查 |
| `web/src/features/channels/components/channels-table.tsx` / `web/src/features/users/components/users-table.tsx` | RPM 轮询与 `LiveRpmContext` 包裹（渠道表包在上游 rc.45 拖拽排序的 `ChannelPriorityContext` 外层）；§32 去掉渠道表 `initialColumnVisibility` 中的 `models: false` |
| `controller/user.go` | `GetUser` 读取、`UpdateUser` 校验和写入 `rate_limit` / `model_discount` / `asset_library_limits`，写入紧挨上游的审计调用 |
| `model/user.go` | `User` 结构体末尾的 `RateLimit` / `ModelDiscount` / `AssetLibraryLimits` 传输字段（`gorm:"-:all"`） |
| `web/src/features/users/components/users-mutate-drawer.tsx` / `lib/user-form.ts` / `types.ts` | 编辑用户抽屉里的限流、折扣、素材库上限三个覆盖分区，以及对应的表单字段和载荷转换 |
| `middleware/access_token_routes.go` | fork 新增的管理接口若不经 `RequirePermission`，必须在这里声明访问令牌权限，否则上游的覆盖测试失败、令牌被拒；§38 的账号接口用 `option:read` / `option:write` |
| `web/src/features/users/api.ts` | 文件头 import |
| `web/src/i18n/locales/*.json` | 新增文案 |
| `web/src/components/ui/button.tsx` | `data-variant` / `data-size` 两个属性，是 `brand.css` 按钮钩子的契约（§22） |
| `web/src/styles/index.css` | Geist / Geist Mono 字体与 `brand.css` 的 import 顺序（必须在 `theme-presets.css` 之后） |
| `web/package.json` / `web/bun.lock` | `@fontsource-variable/geist`、`@fontsource-variable/geist-mono` 依赖 |
| `web/src/components/config-drawer.tsx` | 默认预设色块改为极光渐变 |
| `web/src/features/auth/auth-layout.tsx` | 认证页外壳整体重排：`data-slot='auth-card'` 玻璃卡片（`max-w-[480px]`）、品牌面板、lg 起背景层的边缘渐显与 mesh 峰值位置 |
| `web/src/features/auth/components/oauth-providers.tsx` / `oauth-callback-screen.tsx` | "Or continue with"分隔线改为 flex 行，提供方按钮去掉 `h-11`；回调页图标底块与加载图标颜色 |
| `web/src/components/layout/components/public-header.tsx` / `footer.tsx` | 滚动后整条全宽玻璃页头（本地 `--glass-bg` 覆盖，取代上游的悬浮胶囊）、激活链接下划线、登录按钮、移动菜单背景层与 CTA；页脚默认分支的渐变分隔线、文字 class 与列表 key |
| `web/index.html` | `<title>` 与 `<meta name="title">` 由上游的 `New API` 改为 `MaaS`（2026-12-23）：首次打开、站点名还没从 `/api/status` 读到时，浏览器标签页显示它；读到后由 `web/src/main.tsx` 换成后台设置的站点名。合并时保留 `MaaS` |
| `controller/misc.go` / `controller/return_path.go` / `controller/{topup,topup_stripe,topup_waffo,subscription_payment_epay,subscription_payment_stripe}.go` | §55 `server_address`、重置密码链接、付款返回地址按访客所在的地址取（`system_setting.ServerAddressFor(c.Request.Host)`）；`paymentReturnPath` 多一个 `c` 参数。上游新增用到 `system_setting.ServerAddress` 的地方时，要判断它有没有访客：有就换成 `ServerAddressFor`，没有（通知、后台任务）就保持 |
| `oauth/{oidc,discord,generic,github,linuxdo,telegram}.go` / `controller/oauth.go` / `service/provider_plugin_login.go` / `controller/provider_plugin.go` | §55 换取令牌时的 `redirect_uri` 用访客所在的地址；`NewTelegramOAuthFlow`、`PluginLoginRedirectURI` 多一个地址参数 |
| `middleware/auth_origin.go` | §55 `isAllowedSessionOrigin` 最后多认一种来源：配置了其他地址时，https 的服务器地址请求它自己 |
| `router/web-router.go` / `router/main.go` | §56 `serveSpecialDomain` 必须在 `ServeFrontendFiles` 和 `FRONTEND_BASE_URL` 跳转之前；`setFrontendRedirect` 从 `SetRouter` 里拆出来，便于测试 |
| `model/option.go` / `controller/option.go` | §55 / §56 两个选项的默认值、保存前校验、加载；`UpdateOption` 拒绝把正在使用的域名设为特殊域名 |
| `web/src/lib/oauth.ts` / `web/src/features/system-settings/auth/{oauth-callback-url.ts,oauth-section.tsx,custom-oauth/**}` / `general/system-info-section.tsx` / `site/section-registry.tsx` | §55 GitHub、LINUX DO 在其他地址上登录时带 `redirect_uri`；回调地址每个服务器地址列一条；「其他服务器地址」与 §56「特殊域名」设置 |
| `web/src/features/home/index.tsx`（仅默认首页分支的区块顺序）/ `components/sections/{hero,stats,features,how-it-works,cta}.tsx` / `hero-terminal-demo.tsx` | 首页整体重排为与上游不同的版式（居中 hero + 光地平线 + 统计读数 + 应用条、步骤与终端并排的产品演示、左侧粘性标题的功能区、全宽收尾 CTA）；终端是夜岛（`class="dark"` + `data-brand-island`），标签按钮 `type='button'`、代码行 key 改为内容 |
| `web/src/features/pricing/index.tsx` / `components/{search-bar,pricing-toolbar,pricing-sidebar,loading-skeleton}.tsx` | 定价页头部与 `data-brand-page='pricing'`；搜索框尺寸与内边距；工具栏框体、切换按钮 `h-8`、移动筛选抽屉的 `data-brand-page` 与侧栏 `bg-none`；侧栏框体；加载骨架与新头部同尺寸 |
| `web/src/features/pricing/__tests__/pricing-controls.test.tsx` | 上游测试文件，新增 2 个用例（切换按钮 `h-8`、移动筛选抽屉的品牌作用域） |
| `web/src/features/rankings/index.tsx` | 头部背景层；三态渲染由嵌套三元改为 `if / else` 赋给 `rankingsContent`（结构改写，合并时注意上游对这段的修改）；骨架与错误框圆角 |
| `web/src/features/rankings/components/{rankings-hero,models-section,market-share-section,pulse-section,model-leaderboard,growth-text}.tsx` | 标题渐变字与标签下划线、区块改用 `brand-surface`、`text-muted-foreground/80` 去掉透明度 |
| `web/src/components/layout/components/section-page-layout.tsx` | 控制台页面的 `data-slot='section-page-*'` 钩子与标题 class；标题容器 `flex-auto`（上游为 `flex-1`），右侧操作区放不下时换行而不是把标题挤没 |
| `web/src/components/data-table/layout/data-table-page.tsx` | 固定高度的卡片网格与移动端列表滚动容器加 `data-slot='data-table-scroll'` 钩子（仅属性） |
| `controller/performance.go` | 日志文件列表与清理逻辑移到 `service/log_file_cleanup.go`（`LogFileInfo` 改为类型别名），手动清理接口的参数校验与响应不变 |
| `controller/option.go` | `log_file_cleanup_setting.*` 与 §38 `asset_library_setting.*` 保存前的校验块 |
| `web/src/features/system-settings/maintenance/log-settings-section.tsx` / `server-log-files.tsx` | 表单 schema / 默认值 / 保存逻辑加入定时清理字段（`scheduleDefaults` 可省略）；`ServerLogFiles` 加了 `renderSchedule` 插槽，在手动清理下方渲染定时清理组件 |
| `relay/constant/relay_mode.go` / `relaykit/types/relay_format.go` | 双方都在末尾追加常量（fork：count_tokens / input_tokens，上游：tools search / fetch），合并时都保留；relay mode 的数值只在请求上下文里使用，不持久化，顺序变化无影响 |
| `service/channel.go` | §15 达上限通知改用上游 rc.45 的 `NotifyChannelWatchers` |
| `web/src/features/system-settings/operations/{index,section-registry}.tsx` / `types.ts` / `api.ts` | 定时清理 option 默认值、传参、类型与状态接口；§38 「素材库」一节（`asset-library`）的默认值、传参与类型 |
| `controller/misc.go` | §38 `/api/status` 多一个 `asset_library_enabled` |
| `middleware/distributor.go` | §38 `getModelRequest` 之后调用 `service.CheckAssetLibraryReferences`，拒绝或加 `FilterAssetLibraryAccount`；选不到渠道时多一条服务端日志 |
| `service/channel_select.go` | §38 `SelectChannelForRequest` 末尾的过滤复核前先 `fillExtendConfigForFilters`（DB 直查路径返回的渠道不带 channel_extend） |
| `model/channel_constraint.go` / `dto/channel_constraints.go` | §38 新过滤类型 `asset_library_account`（加入 `filterEvalOrder` 和 `FiltersReadExtendConfig`） |
| `model/channel_extend.go` / `relaykit/dto/channel_extend_settings.go` | §38 `asset_library_account_id`（列、`ToSettings`、upsert 的列清单、`IsZero`、校验） |
| `web/src/features/channels/{api.ts,types.ts,lib/channel-form*.ts,lib/channel-configuration.ts,components/drawers/channel-mutate-drawer.tsx}` | §38 渠道「素材库账号」选择（extend_config 映射、表单、抽屉字段） |
| `model/task.go` | §38 `GetAllUnFinishSyncTasks`、`GetTimedOutUnfinishedTasks`、`HasUnfinishedSyncTasks` 加 `platform <> asset_library`，素材上传任务由素材库自己同步 |
| `router/main.go` / `main.go` / `constant/task.go` | §38 `SetAssetLibraryRouter`（`/volc`）、主节点启动 `StartAssetLibrarySync`、`TaskPlatformAssetLibrary` |
| `web/src/features/usage-logs/{constants.ts,lib/task-artifacts.ts,components/task-artifacts.tsx}` | §38 任务动作 `CreateAsset`、`CreateVisualValidateSession` 的名称；素材库任务不提供产物查看（`none` 模式在单元格里显示「-」） |
| `router/api-router.go` | §38 `/api/asset-library/accounts` 路由组（RootAuth），放在 `/plugin/task` 之前；页面用的 `/api/asset-library/openapi`、`/config` 与 `admin/*`（`handlePermissionRoute` 挂 `authz.AssetLibraryRead` / `Write`）；刷脸认证的匿名回跳接口 `/verification/callback`（`CriticalRateLimit`） |
| `service/authz/authz_test.go` | §38 `TestSetUserPermissionsStoresOnlyOverrides` 的管理员有效权限期望表（两处）加入 `asset_library` |
| `web/src/hooks/use-sidebar-data.ts` / `web/src/lib/admin-permissions.ts` | §38 侧边栏「素材库管理」（`asset_library_enabled` 时显示，在任务日志之后）；权限资源常量 `ASSET_LIBRARY` |
| `web/src/routeTree.gen.ts` | §38 新路由 `/_authenticated/asset-library/` 和匿名的 `/asset-library-verification`（构建时生成，冲突时重新生成即可） |
| `model/channel.go` | §12 `UpdateChannelStatus`：开内存缓存时渠道不在缓存里不再直接返回 false，照常改数据库（新建的禁用渠道可以直接启用）；上游的「请求失败不覆盖手动禁用」判断放在缓存命中的分支里，数据库侧的同一判断保留 |
| `controller/channel_create_test.go` | 上游测试只迁移上游的表；fork 的 `BatchDeleteChannels` 会删 `channel_extend`，初始化里要有 `ChannelExtend`。上游新增的直接调 `AddChannel` / `BatchDeleteChannels` 的测试同理 |
| `controller/relay.go` | §38 `executeTaskSubmissionWith` 重试循环里，选定渠道并 `AppendUsedChannel` 之后、读请求体之前，调用 `middleware.AutoUploadAssetLibraryReferences(c, channel.Id)`（自动入库，失败即结束请求） |
| `router/access_token_scope_test.go` | §38 匿名的 `POST /api/asset-library/verification/callback` 加入 `accessTokenExemptRoutes` |
| `web/src/i18n/static-keys.ts` | §38 素材库的任务名和网关写入的失败原因（运行时才传给 `t()`） |
| `web/src/components/search.tsx` | 顶栏搜索按钮 class |
| `web/src/features/dashboard/components/overview/{overview-dashboard,summary-cards,performance-health-panel,api-info-item}.tsx` / `components/ui/{panel-wrapper,stat-card}.tsx` | 概览面板改用 `brand-surface`、设置引导背景层、余额面板深色渐变、API 地址行截断规则、说明文字去掉透明度 |
| `web/src/features/dashboard/components/{models/{log-stat-cards,performance-overview,consumption-distribution-chart,model-charts},flow/flow-charts,users/user-charts}.tsx` | 数据看板各标签页外框改为 `brand-surface rounded-2xl` |
| `controller/channel-test.go` | §36 `testChannel` 末尾加 `maxTokensParam` 参数（`TestChannel` 解析 `max_tokens_param`，定时测试传空串）；`applyTestMaxTokensParam` 在 `ConvertOpenAIRequest` 之后、序列化之前调用 |
| `web/src/features/channels/components/dialogs/channel-test-dialog.tsx` / `lib/channel-actions.ts` / `api.ts` | §36 端点为 Chat Completions 时多一个「最大 Token 参数」选择框；`handleTestChannel` 与 `testChannel` 多一个参数 |
| `web/src/features/errors/{not-found-error,unauthorized-error,forbidden,maintenance-error,general-error}.tsx` | 错误页背景层；状态码改为渐变字，外包 `relative isolate` 的 div 并加 `BrandGlow` |
| `service/http_client.go` / `service/http_transport_policy.go` | §39 `newHTTPClientFromPolicy` 开头的 HTTP/3 与指纹分流，`getOrCreateDirectClient` 里指纹或 HTTP/3 客户端建不出来时不退回原生传输；`HTTPTransportPolicy` 的 `Fingerprint` / `FingerprintRevision`、`cacheKeyPart` 追加的指纹段、`NormalizeHTTPTransportPolicy` 接受 `http3` |
| `relay/channel/api_request.go` | §39 `DoWssRequest` 在拨号前调用 `service.ConfigureFingerprintWebSocketDialer` |
| `relaykit/dto/channel_settings.go` / `model/channel.go` | §39 `ChannelSettings` 的 `fingerprint_profile` / `test_message` / `test_max_tokens`，`ValidateHTTPTransport` 的 `http3` 分支，`ValidateTestRequest`；`ValidateSettings` 调用它并检查所选指纹配置存在 |
| `controller/channel-test.go` | §39 `buildTestRequest` 开头取渠道的测试消息与上限，各格式的 `hi` 与固定上限换成 `message` / `cmp.Or(maxTokens, …)`，Responses 格式多 `MaxOutputTokens`（与 §36 的改动在同一个文件） |
| `controller/option.go` / `model/option.go` | §39 `UpdateOption` 里 `fingerprint_setting.*` 的校验块；`handleConfigUpdate` 的 `fingerprint_setting` 分支调用 `fingerprint_setting.Refresh()` |
| `controller/channel.go` / `router/channel-router.go` / `router/channel_router_test.go` | §39 `GetChannelFingerprintProfiles` 与 `channelPermissionRoutes` 里的 `/fingerprint_profiles`（`authz.ChannelRead`）及其权限断言 |
| `go.mod` / `go.sum` / `THIRD-PARTY-LICENSES.md` | §39 新依赖 `refraction-networking/utls`、`imroc/req/v3`、`quic-go/quic-go`，连带升级 `golang.org/x/{crypto,net,sync,sys,text}`、`andybalholm/brotli`、`klauspost/compress`；上游升级这些依赖时取较新的版本，再跑 `go mod tidy` |
| `web/src/features/channels/{api.ts,types.ts,constants.ts,lib/channel-form*.ts,lib/channel-configuration.ts,lib/channel-actions.ts,components/drawers/channel-mutate-drawer.tsx}` | §39 渠道的「指纹配置」选择、HTTP 协议的 `HTTP/3 (QUIC)` 选项与它的组合校验、「测试消息」「测试最大 Tokens」（`setting` JSON 的读写、表单、抽屉字段、查询键） |
| `web/src/features/system-settings/operations/{index,section-registry}.tsx` / `types.ts` | §39 「出站指纹」一节（`fingerprint`）的默认值、传参与类型 |
| `web/src/i18n/locales/*.json` | §39 出站指纹、HTTP/3、测试请求的文案（7 个语言文件，按行插入） |
| `model/option.go` / `model/request_policy.go` / `web/src/features/system-settings/{types.ts,security/index.tsx}` | 上游 2026-11 删掉了 5 个敏感词 / 流缓存 option（迁移到请求插件），fork 的新 key 紧挨着它们，每个改到这几处的提交都会冲突：保留 fork 的 key，去掉敏感词那几行 |
| `relay/request_billing.go` | §6 免费路径：relay mode 为计数时一开始就返回；上游删掉了这里的敏感词检查，fork 不要再加回 |
| `service/task_billing.go` | 上游在消费日志前加了 `request_plugins` 管理员字段与 `appendRequestPluginRecord`，放在 fork 的 `logParams` 之前 |
| `model/task.go` | 上游去掉了 `progress != 100%` 条件（进度 100% 但未结束的任务继续轮询），2026-12 又把未完成条件改为 `unfinishedTasks` scope（FAILURE / SUCCESS 两侧的状态区间，走状态索引）；§38 的 `platform <> asset_library` 接在 scope 之后（GORM 会给 scope 的 OR 加括号，`model/task_cas_test.go` 的三库矩阵测试覆盖素材库任务） |
| `model/channel.go` / `service/channel.go` | 上游把渠道状态写入改为 `UpdateChannelOtherInfo`（删掉了 `saveStatusState` 与 `Save`），`shouldCloseActiveWebSocketsAfterDisable` 改为返回 `(bool, *Channel)`；§15 的 `QuotaLimitReached` 放在 `ErrChannelOtherInfoBusy` 之前，`EnableChannelByTag` 在状态更新成功后 `defer BumpSyncTopic` |
| `service/provider_plugin_scheduled.go` | §15 插件定时钩子的启用守卫（事务之前读） |
| `pkg/jsplugin/host.go` / `pluginkit/host.go` | §38 `reservedRouteNamespaces`（上游 2026-11 从 `routing.go` 移到 `pkg/jsplugin/host.go`）加 `/asset-library`、`/asset-library-verification`；独立模块 `pluginkit` 的 `newAPIReservedKeys` 同样加这两个 key：根模块测试 `TestNewAPIReservedKeysMatchHostRoutes` 按路由推出这张表，两边必须一致 |
| `middleware/rate-limit.go` | 固定窗口脚本与 `redisFixedWindowTake` 的实现在 fork 里移到 `common/redis_fixed_window.go`（渠道限流共用）；上游 2026-12 新增的「客户端取消时返回 499」（`requestCanceledByClient`）保留，`errors` import 要留着 |
| `common/verification.go` / `controller/misc.go` / `model/user.go` | 安全加固两边都改：上游的 `ConsumeCodeWithKey`（原子校验并作废）、重置邮件只发存档地址并在投递失败时作废、精确邮箱匹配；fork 的错误次数上限、Redis 存储、用户自选新密码、`LoginCandidates`（密码在多个候选账号间决定）。合并方式见 §19.4 的 2026-12-04 记录。2026-12-19 起邮件投递用上游的 `dispatchAccountEmail`（最多 32 封在途，满了返回 503），fork 的每邮箱限次 `takeMailboxMail` 在它之前，投递失败用 `RevokeCodeWithKey` 只作废这一个码 |
| `relay/channel/claude/relay-claude.go` / `relay_responses.go` | 上游 2026-12 起按「已送达的输出」决定 Claude 流能否重试（`Stream.Finish` 与 `ClaudeResponsesStreamHandler`）。fork 在两处把「流已开始」的判断改为 `!started \|\| !c.Writer.Written()`：§31 空输出保护会先扣住事件，客户端没收到任何字节时仍可换渠道重试。`relay_claude_test.go` 的回归测试同时覆盖 Claude 原生格式与 Responses 格式 |
| `controller/topup_stripe.go` / `controller/subscription_payment_stripe.go` | 上游 2026-12 起 Stripe 订单号由 Checkout Session ID 派生（`stripeTradeNo`），新建会话不再带 `client_reference_id`。fork 只保留一段兼容：`ref_` / `sub_ref_` 开头的引用，且 metadata `new_api_trade_no` 与之相同时，按旧订单号完成（升级前已创建、尚未支付的会话）；订阅的支付链接生成用上游的 |
| `controller/user.go`（`Register`） | 上游的验证码原子兑换（`ConsumeCodeWithKey`）取代 fork 注册成功后删码；fork 的「用户名不能含 @」检查放在邮箱验证之前 |
| `plugins/tasks/doubao/plugin.js` | 上游与 fork 都会改版本号和模型表，合并后取较大的版本号再加一（2026-12-22 为 1.7.0） |
| `plugins/tasks/alibaba/plugin.js` | §54 同上，版本号取较大的再加一（2026-12-23 为 1.5.2）。上游 2026-12-22 发布的 1.6.0（`a301bc17d`，Qwen 语音转写）没有 `happywan-prime`，合并后版本号要大于 1.6.0；上游若也加了 `happywan-prime`，比对计价字段名：改名会让已保存的价格表达式失效 |
| `relay/helper/stream_scanner.go` | §5 渠道流式超时读 `info.ChannelExtendSetting` 前先判 `info.ChannelMeta != nil`（上游测试会构造不带渠道的 RelayInfo） |
| `controller/provider_plugin_test.go` / `model/channel_plugin_credential_test.go` | 上游测试只迁移上游的表，补 `ChannelExtend`；直接调 `GetChannel` / `GetRandomSatisfiedChannel` 的地方补 `nil` |
| `middleware/distributor.go` | 上游给插件渠道加了 provider 插件上下文（`ContextKeyProviderPlugin`），fork 的 `ContextKeyChannelExtendSetting` 放在它之前；§41 `getModelRequest` 里 `/v1/images/generations` 分支不再默认 `dall-e`，读不到模型时返回错误 |
| `router/task-plugin-protocol-router.go` | §41 `openai_image.generate` / `edit` 的中间件链在 `TokenAuth` 之后插入 `middleware.NormalizeImageGenerationBody()`（必须在 `ModelRequestRateLimit` 与 `RouteTaskPluginEndpoint` 读模型之前；对 edits 不做任何事） |
| `relaykit/dto/channel_settings.go` / `model/channel.go` | §49 `ChannelSettings.ResponseModelRewrite` 与两个常量；`ValidateSettings` 在 `ValidateTestRequest` 之后检查取值 |
| `web/src/features/channels/{types.ts,lib/channel-form.ts,lib/channel-form-errors.ts,lib/channel-configuration.ts,components/drawers/channel-mutate-drawer.tsx}` | §49「响应中的模型名」：表单读取与保存、「请求处理」已配置标记、抽屉里的 `responseModelFields`（放在 `geminiNullFieldsFields` 之后） |
| `web/src/i18n/locales/*.json` | §49 响应中的模型名的 5 个 key |

### 19.3 上游签名变化的传染点

- `model.GetRandomSatisfiedChannel(group, model, retry, filters, excludeChannelIds)` 与 `model.GetChannel(..., excludeChannelIds)`：上游新增调用点需补传 `nil`（2026-11-24 同步时上游新测试 `model/channel_plugin_credential_test.go` 有 7 处，2026-12-04 又多 1 处）。
- 上游 2026-11 把 `service.PreWssConsumeQuota` 改为返回 `(int, error)`（扣了多少额度），fork 的 `service/wss_quota_test.go` 随之改为同时断言返回值。
- `relaykit/` 必须独立可编译：改动 `relaykit/dto/*` 后运行 `cd relaykit && GOWORK=off go build ./...`。
- 日志查询（上游 rc.44 起）：`model.GetAllLogs` / `GetUserLogs` / `StreamAllLogs` / `StreamUserLogs` 都接收 `model.LogFilter`；fork 的渠道列表与指标筛选是它的字段，新增调用点用 `logFilterFromQuery` 构造。
- 通知（上游 rc.45 起）：`NotifyRootUser` 已删除，渠道类通知用 `NotifyChannelWatchers(notifyType, func(lang) (subject, content))`。
- 访问令牌按接口授权（上游 2026-09 起）：新增管理接口时，经 `channelPermissionRoutes` 等 `handlePermissionRoute` 注册的会自动声明；其余（如 `adminRoute.GET(...)`）要在 `accessTokenRouteRules` 里补规则，`router/access_token_scope_test.go` 会检查。

### 19.4 同步记录

- **2026-12-19，rebase 到 `014325359`**（上游 35 个提交，含 2 个安全公告的合并，2026-12-04 至 12-17）：
  - 安全：
    - 账号邮件（`1e7d0932f`）：注册验证码只在「允许注册 + 密码注册 + 邮箱验证」都开启时发送，找回密码只在允许密码登录时发送；任何地址得到的响应都一样，不能用来探测邮箱是否已注册；邮件在后台限量投递，最多 32 封在途，满了返回 503。
    - Stripe（`e9f1bef02`）：订单号改由 Checkout Session ID 派生（`stripe_` 加哈希），新建会话不再把订单号写进 `client_reference_id`，充值与订阅都是。
    - 错误脱敏（`fc1800b39` 合并，含 `2802c7a9e`）：返回给客户端的错误和存下来的失败原因里，不再带网络诊断细节（地址、请求 URL、其中可能的凭据），旧记录读出时同样处理；数据库连接错误也做了脱敏。
    - 个人用量统计按登录用户 ID 查询（`db1ea6e96`）；自定义页脚 HTML 改走 `HtmlContent` 消毒渲染（`6e40d9a63`）。
  - 中继：
    - Claude / Bedrock 流按「已送达客户端的输出」决定能否重试和怎么计费（`f895c2e77`）。
    - 渠道新开关「无输出失败不计费」（`no_charge_empty_failure`，`d05ada256`）：上游一个事件都没发就结束的流记为失败并退款，错误里带上游发来的文本。
    - Chat 与 Responses 互转支持 OpenAI custom tools 和扁平写法的 tools / tool_choice（`f165fba68`、`dcd91be65`）；gpt-6.3-astra 按 GPT-6 处理；高级自定义渠道改写 Gemini 原生流的 URL。
  - 插件：插件并发数、等待上限、空闲实例数可用环境变量配置（`PLUGIN_CONCURRENCY` / `PLUGIN_MAX_PARKED` / `PLUGIN_IDLE_POOL_SIZE`，默认值有变化，见部署注意）；任务路由可收集未命中、透传错误；插件可声明只读 GET 路由；豆包视频单张参考图丢失、百炼图片模型映射失败的修复；豆包草稿任务声明对 OpenAI 视频协议的依赖；Vidu 结果优先给带水印的视频地址；阿里 HappyWan 视频模型。
  - 其他：低额度提醒按结算后的钱包余额判断；价格同步保留分页；API Key 页 AstrLink 一键导入；俄语、越南语、中日文词条修正；依赖升级：Go 1.26.12、brotli 1.2.7（CVE）、klauspost/compress 1.20.2、`golang.org/x/*`，前端 `@hookform/resolvers` 7、oxlint 1.93、`@hugeicons/core-free-icons` 4.4 等。
  - 冲突（在各自的 fork 提交里解决）：
    - `controller/misc.go`、`controller/user.go`、`controller/email_delivery_test.go`（账号邮件）：邮件投递用上游的 `dispatchAccountEmail` 与 `WaitForAccountEmails`，代替 fork 的 gopool 异步投递；保留 fork 的每邮箱限次（`takeMailboxMail`，在投递之前）、投递失败只作废这一个码（`RevokeCodeWithKey`）、码存不进去就不发信、用户自选新密码；注册用上游的原子兑换，去掉 fork 注册后删码的一步，「用户名不能含 @」放在邮箱验证之前。
    - `controller/topup_stripe.go`、`controller/subscription_payment_stripe.go`（Stripe）：用上游的会话 ID 订单号，fork 只留旧订单的兼容分支（见 §19.2），订阅支付链接用上游的实现。
    - `web/src/components/html-content.tsx`、`footer.tsx`：上游新增的 `embedded` 变体取代 fork 为页脚加的 `plain` 变体；fork 的页脚测试（去掉脚本、事件属性和 `javascript:` 链接，保留 `target`，补 `rel="noopener"`）照常通过。
    - `relay/channel/claude/relay-claude.go` 与四个 relay handler：见 §19.2（§31 守卫与上游「按已送达输出重试」、「无输出失败不计费」的先后顺序）。
    - `controller/model.go`（`modelListPolicy` 放进 `listableModels`）、`controller/log.go` 与 `model/log.go`（个人统计的用户 ID 检查、错误脱敏）、`plugins/tasks/doubao/plugin.js`（版本 1.6.2：上游的单张参考图修复加 fork 的 Dreamina 与 2.5 flash 模型）。
    - 前端渠道表单（`channel-form.ts`、`types.ts`、`channel-mutate-drawer.tsx`、`channel-configuration.test.tsx`）与 `keys/components/data-table-row-actions.tsx`：两边新增的字段、菜单项都保留。
    - `go.mod` / `go.sum` / `THIRD-PARTY-LICENSES.md`：取两边较新的版本后 `go mod tidy`；`web/package.json` / `web/bun.lock`：用上游的版本，fork 的依赖都还在。
    - 7 个语言文件：merge driver 按 key 合并（仍未放进仓库），没有两边同时改的 key。
  - 没有文本冲突、但需要适配的地方（已并入对应的原提交）：
    - `relay/channel/claude/relay_responses.go`：Responses 格式的 Claude 流同样按 `!started || !c.Writer.Written()` 判断，§31 守卫扣住事件时仍可换渠道；`relay_claude_test.go` 的回归测试改为同时覆盖两种格式。
    - `controller/auth_flow_test.go`：fork 的每邮箱限次测试先打开上游现在要求的注册、邮箱验证、密码登录开关，清理时等后台邮件发完。
    - `controller/email_delivery_test.go`：新增「注册码只能用一次、投递失败即作废、注册后同一地址的请求看起来一样但新码被拒」的测试；上游测试每次运行用不同地址。
    - `controller/payment_webhook_availability_test.go`：fork 的「支付完成必须对应订单」测试改用会话 ID 订单号，新增两个子测试（按会话 ID 完成；支付链接即使在引用和 metadata 里写了新格式订单号也不完成）。
    - `controller/log_export_test.go`（个人统计的期望值）、`controller/network_error_test.go`（初始化 HTTP 客户端、微信登录带上浏览器 cookie）；`common/log_text.zh-CN.json` 删掉一条不再使用的 Stripe 文案。
  - 保留检查：对比 rebase 前的备份分支 `backup/main-before-upstream-014325359`：
    - fork 改过、上游没改过的 423 个文件中，只有上面两个测试适配（`controller/auth_flow_test.go`、`controller/payment_webhook_availability_test.go`）与备份不同。
    - 只有上游改过的 162 个文件中，与上游不同的 3 个都是上面的适配：`controller/log_export_test.go`、`controller/network_error_test.go`、`relay/channel/claude/relay_responses.go`。
    - 两边都改过的 80 个文件，fork 与上游新增的每一行都在，缺的行都是上面列出的有意合并。
    - fixup 并入后共 92 个 fork 提交，代码树与并入前完全相同。
  - 验证：
    - Go：`go build ./...`、`go vet ./...` 无输出，fork 改过的 Go 文件 `gofmt -l` 无输出，`go test ./... -count=1` 52 个包全部通过；relaykit、tokenkit、pluginkit 用 `GOWORK=off` 构建、vet、测试通过。
    - 前端（上游改了依赖，在仓库外的副本里按 `bun.lock` 的版本装依赖）：`tsgo -b` 无错误；Vitest 289 个文件、3341 项通过；`rsbuild build` 通过。oxlint 升到 1.93 后多了 React Compiler 一类规则：fork 改过的 230 个前端文件报 27 个 error、4 个 warning，其中 18 个 error 和 4 个 warning 在上游自己的代码行上，9 个在 fork 的代码行上（`set-state-in-effect`、`incompatible-library`、`purity`、`prefer-string-replace-all`），都是写法提示，没有改；整个前端上游代码共报 291 个 error。oxfmt 报格式问题的 22 个文件也都是上游的代码行。
    - 数据库（MySQL 5.7.44、PostgreSQL 9.6.24，`go test -p 1 ./model/ ./controller/ ./service/...`）：只有 `TestDeleteRedemptionBatch` 失败。它要求空库，同包其他测试会先建表；单独运行时又依赖同包其他测试先跑，三种库都失败，纯上游 `014325359` 单独运行结果一样，fork 没有改过它和兑换码代码。
    - 端到端（新构建的二进制，SQLite 新库，Python 模拟上游、SMTP 和 Stripe 签名，38 项全部通过）：
      - §31：空回复返回错误、不计费；有备用渠道时换渠道，客户端只收到一份流；与「无输出失败不计费」同时开启时同样换渠道。
      - Claude 原生与 Responses 格式在 §31 守卫后遇到上游 error 事件时换渠道，客户端只收到一个 `message_start` / `response.created`，看不到被丢弃的错误。
      - 「无输出失败不计费」：不扣费，错误日志带上游原文；处理器已发出结束块时不再重试（上游的设计）。
      - 邮件：关闭邮箱验证时不发注册码；注册码投递、注册、码只能用一次、用户名含 @ 被拒；同一邮箱 10 分钟内第 4 次请求返回 429 并带 `Retry-After`（与 IP 无关）；找回密码自选新密码、旧密码失效、令牌只能用一次、未注册地址响应相同且不发信。
      - Stripe：按会话 ID 的订单完成并入账，重放不重复入账，升级前的 `ref_` 订单（带 metadata）仍能完成，没有 metadata 的保持待支付，签名错误被拒。
      - 个人用量统计带 `rate_source`；服务端日志没有 panic，`[ERR]` 行都是测试有意触发的情形或同步前就有的日志。
  - 部署注意：
    - 没有表结构变化，也没有迁移。
    - Stripe 新订单号是 `stripe_…`。升级前已创建、尚未支付的 Checkout 会话仍按旧订单号完成。
    - 插件并发默认值从固定 8 改为按 `GOMAXPROCS` 取 8–32，等待上限从 8 改为 `max(64, 并发数 × 4)`。要保持原来的行为，设置 `PLUGIN_CONCURRENCY=8`、`PLUGIN_MAX_PARKED=8`。
    - 注册验证码只在开启邮箱验证注册时发送；在途邮件满 32 封时，发信接口返回 503。
    - 返回给客户端的网络错误不再带地址等细节，排查要看服务端日志。
    - Vidu 任务结果优先返回带水印的视频地址。
    - 构建需要 Go 1.26.12；前端依赖有变化，构建前重新 `bun install`。

- **2026-12-04，rebase 到 `080997bf2`**（上游 29 个提交，2026-11-24 至 12-03，含 `v1.0.0-rc.50`–`rc.52`）：
  - 安全（`00056f5db`）：找回密码只认精确邮箱（MySQL 不区分重音的排序规则下，形似地址不再命中别人的账号），重置邮件发到账号存档地址，链接里的地址与令牌做 URL 转义，投递失败作废令牌，令牌原子校验并作废；邮箱登录同样精确匹配。
  - 插件：插件 API v1 拆成独立 Go 模块 `pluginkit`（`pkg/jsplugin` 的大部分文件移过去，文档在 `pluginkit/v1.md`）；插件渠道可按渠道开关提供商插件的路由；插件响应与 JSON 克隆的大小上限放宽；Kling 1.2.1；海螺 MiniMax-H3-Max。
  - 中继：Claude 流开始输出后不再换渠道重试，上游 error 事件转给客户端，已送达的输出照常计费；路由转换支持 OpenAI Responses 转 Anthropic Messages；Gemini 流只在单独的结束块里给 `finish_reason`；Claude `input_schema` 顶层 oneOf / anyOf / allOf 展平；Claude `thinking_tokens` 记为 reasoning tokens；缺 usage 时 Gemini 音频按时长计费；首字时间记在第一段非空输出上；Playground 的 `/pg/` 路径按 `/v1/` 匹配路由；所有可用分组都没有该模型时返回 404。
  - 计费：订阅结算超出剩余额度时扣到上限为止（以前整笔拒绝，之后的小额预扣请求一直免费，也切不到第二个订阅）。
  - 其他：未完成任务的查询改为状态区间，走状态索引（每 15 秒一次的检查不再扫全部已完成任务）；Redis 限流检查遇到客户端取消返回 499；匿名请求公开分组接口不查用户分组；模型广场的推荐顺序与按用量排序；火山引擎渠道可拉取上游模型列表；otel 依赖升级。
  - 冲突（11 个文件，在各自的提交里解决）：
    - `.github/workflows/ci.yml`：保持删除。
    - `service/channel_select.go`（2 次）、`middleware/rate-limit.go`、`model/task.go`、`pkg/jsplugin/routing.go`（2 次）：见 §19.2。
    - `plugins/tasks/kling/plugin.js`：版本号取 fork 的 1.3.0（之后的提交升到 1.3.1）；上游的 1.2.1 只改了版本号。
    - `web/src/features/pricing/__tests__/pricing-controls.test.tsx`：两边新增的用例都保留。
    - 安全相关 4 个文件（`common/verification.go`、`controller/misc.go`、`model/user.go`、`model/user_update_test.go`）在 fork 的两个安全提交里各冲突一次：
      - 验证码：`VerifyCodeWithKey` 保留 fork 的错误次数上限；上游的 `ConsumeCodeWithKey` 用同样的计数。Redis 存储下先按 fork 的脚本计数并比对，再用「仍是这个码才删除」的脚本作废，并发兑换只有一个成功。新增 `RevokeCodeWithKey`，供投递失败时使用：只作废这一个码，不算一次猜测，期间注册的新码保留。
      - 找回密码：上游的存档地址匹配、URL 转义、按存档拼写投递、失败作废，加上 fork 的每邮箱限次、异步投递（`runPasswordResetDelivery`，测试里换成同步执行）、令牌存不进去就不发信。`ResetPassword` 先校验新密码策略，再原子兑换令牌（不再「先验证、成功后删除」），保留安全审计。
      - 登录：保留 fork 的 `LoginCandidates`（用户名或邮箱命中的最多 4 个账号，由密码决定）。邮箱改为按 `LOWER(email)` 不区分大小写匹配，查到后在 Go 里再比一次：用户名不区分大小写比较，邮箱按 `NormalizeEmail` 比较，由不区分重音的排序规则带出的形似账号被剔除。上游测试里「同一地址有两个账号就拒绝登录」改为 fork 的规则：密码对应的那个账号登录成功。
    - 7 个语言文件：merge driver 按 key 合并（这次的 driver 处理 `translation` 下一层的对象，仍未放进仓库），没有两边同时改的 key。
  - 没有文本冲突、但需要适配的地方（已并入对应的原提交）：
    - 上游新测试里的 `GetChannel` 补 `nil`。
    - `pluginkit` 的保留 key 加素材库的两个页面。
    - §5 流式超时先判断 `ChannelMeta` 是否为空。
    - §31 空输出保护与上游「流已开始就不重试」的配合，见 §19.2，带回归测试。
    - 上游的重置邮件测试：
      - 改为用户自选新密码。
      - 每次运行用不同地址，因为 fork 的每邮箱限次是进程级的。
      - 清理时先删码，再恢复 Redis 开关。
    - `model/task_cas_test.go` 的三库矩阵测试加入素材库任务。
  - 保留检查：对比 rebase 前的备份分支 `backup/main-before-upstream-080997bf2`：
    - fork 改过、上游没改过的 443 个文件中，只有 `common/verification_test.go`（新增兑换与作废用例）与备份不同。
    - 只有上游改过的 162 个文件中，与上游不同的 5 个都是上面列出的适配：`controller/email_delivery_test.go`（测试适配）、`pkg/jsplugin/host.go` 与 `pluginkit/host.go`（保留路径与 key）、`relay/channel/claude/relay-claude.go` 与 `relay_claude_test.go`（§31 的配合与回归测试）。
    - 两边都改过的 53 个文件，fork 与上游新增的每一行都在，缺的行都是上面列出的有意合并（含 `relay/helper/stream_scanner.go` 流式超时的判空改写）。
  - 备份之后 main 上的提交：2026-12-05 的 §31 修复（守卫实现 `FlushError`，开了空输出报错的渠道不再在流开始时发出 200，见 §31）作为单独的提交带过来，放在本文档提交之前。它让 `service/empty_output_guard.go` 与备份不同，`relay/helper/stream_scanner_test.go` 变成两边都改过的文件；上面的保留检查是带它之前做的。该测试文件在 import 和文件末尾冲突：import 取两边的并集，上游新增的 `TestStreamScannerHandler_WithFirstResponsePredicate` 与 fork 的回归测试都保留。
  - 之后 main 上又加了 2026-12-05 的 §49（渠道的「响应中的模型名」），同样作为单独的提交放在本文档提交之前，没有冲突。
  - 2026-12-05 把 main 指向本分支（旧 main `f20e19c7f` 备份为 `backup/main-before-upstream-080997bf2-f20e19c7f`）之前的检查与重跑：
    - 保留检查：旧 main 与本分支之间，上游没改过的文件只有本文档和 `common/verification_test.go` 不同（上面已说明）；§49 的提交与 main 上的补丁一致（patch-id 相同），§31 修复只差测试文件的冲突合并。
    - Go：`go build ./...`、`go vet ./...` 无输出，fork 改过的 Go 文件 `gofmt -l` 无输出，`go test ./... -count=1` 52 个包全部通过；relaykit、tokenkit、pluginkit 用 `GOWORK=off` 构建、vet、测试通过。
    - 前端：`tsgo -b` 无错误；Vitest 284 个文件、3286 项通过；fork 改过的 230 个前端文件 oxlint 0 error（4 个 warning，与上次相同）；`rsbuild build` 通过。
    - 数据库（MySQL 5.7.44、PostgreSQL 9.6.24，`go test -p 1 ./model/ ./controller/ ./service/...`）：mysql 201、postgres 203 个子测试通过，14 个因缺少审计库等专用 DSN 跳过；只有 `TestDeleteRedemptionBatch` 失败。它要求空库（共用的测试库里已有别的测试建的表），单独运行时又依赖同包其他测试先跑（否则 401）；纯上游 `080997bf2` 单独运行时三种库失败得一样，fork 没有改过它和兑换码代码。
    - 端到端（新构建的二进制，SQLite 新库，Python 模拟上游）：§49 的 12 项（OpenAI Chat、Claude 原生、OpenAI 转 Claude、Responses，流式与非流式，请求名 / 映射名 / 不设置）；§31 空流与空响应体在发出任何字节前返回 500，Claude 格式同样；重试 2 次时守卫渠道的空回复换到另一个渠道，开启 §4 后 8 次都避开失败渠道返回 200（关闭时三次都选中同一渠道会返回 500，`retry: 8->8->8`）；1 秒保活 ping 下的三种情况与 §31「已知限制」一致；消费日志的响应模型都是上游声明的名字；服务端日志没有 `superfluous response.WriteHeader`。
  - 验证：
    - Go：`go build ./...`、`go vet ./...` 无输出，改动文件 `gofmt -l` 无输出，`go test ./...` 全部通过；relaykit、tokenkit、pluginkit 用 `GOWORK=off` 独立构建，vet 与测试通过。
    - 前端（上游没改依赖，用已有的 `web/node_modules`）：`tsgo -b` 无类型错误；`rsbuild build` 通过；Vitest 284 个文件、3284 个用例全部通过；fork 改过的 231 个前端文件 oxlint 0 error（4 个 warning）。
    - 数据库：SQLite 3.50.4、MySQL 5.7.44、PostgreSQL 9.6.24：
      - 没有表结构变化，没有做启动迁移检查；这次涉及数据库的是查询（未完成任务的状态区间、订阅结算的行锁事务、按用量排序的汇总、邮箱查找与登录候选）。
      - `model`、`controller`、`service` 三个包带 `TEST_MYSQL_DSN` / `TEST_POSTGRES_DSN` 运行（PostgreSQL 的 DSN 要用 `postgres://` 形式，测试按前缀选驱动）：只有 `TestDeleteRedemptionBatch` 的 mysql / postgres 子测试失败，纯上游代码在同样条件下失败得一样（与上次同步记录的情况相同），其余全部通过，其中包括 `TestUnfinishedTaskQueriesDatabaseMatrix`（含素材库任务）与 `TestExactAccountEmailLookup`（合并后的登录查找）。
      - 上游新增的 `SettleUserSubscriptionDelta`（超额扣到上限、退款不低于 0、无限额度）与 `GetModelUsageTotals` 用一个临时测试在三种库上跑过，结果一致；临时测试没有留在仓库里。
  - 部署注意：
    - 没有表结构变化，也没有迁移。
    - 用邮箱登录改为不区分大小写（MySQL 本来就不区分，PostgreSQL 与 SQLite 以前区分）。
    - Claude 流在开始输出后遇到上游错误不再换渠道，客户端会在流里收到 error 事件；开了「空输出报错」的渠道，在客户端还没收到任何字节时仍会换渠道。
    - 订阅结算超额时扣到上限，超出部分记日志。
    - 仓库新增独立模块 `pluginkit/`，Dockerfile 已随上游处理。

- **2026-11-24，rebase 到 `cb074d31e`**（上游 42 个提交，2026-11-10 至 11-24：
  - 插件（#8271 及后续）：provider 插件（渠道类型 61 上按模型名选插件、插件登录凭据、`scheduled` 定时钩子可自动禁用 / 恢复 Key）、请求插件（6 个内置：请求过滤、参数覆盖、请求脱敏、内容审核、图片压缩、自动推理；可声明作用范围，管理员确认一次后自动覆盖）、社区插件市场与 newapi.pro 镜像、批量更新已安装的市场插件；多节点改用 `system_tasks` 里的 `sync_*` 任务同步配置。
  - 敏感词：5 个旧 option（`CheckSensitiveEnabled`、`CheckSensitiveOnPromptEnabled`、`StopOnSensitiveEnabled`、`SensitiveWords`、`StreamCacheQueueLength`）在首次启动时删除，词表迁到一个全局「请求过滤」实例，两个检查开关都开着时才启用；不检查回复（旧的 `StopOnSensitiveEnabled` 在旧代码里本来就没有生效）。
  - 依赖：JSON 改用 `MoeForge/moego/json`，正则统一为 `moego/regexp`（moego v0.1.0-alpha.5，alpha.3 修复了无 AVX 的 x86-64 CPU 上的 SIGILL），moejs 迁到 `MoeForge/moejs` v0.1.0，请求体按需流式读取；前端依赖批量升级（motion 13、nanoid 6、jsdom 30 等）。
  - 修复：请求本身导致的错误不再禁用渠道；已删除用户的 Key 返回 401；进度 100% 但未结束的任务继续轮询；私有渠道的任务媒体下载；模型广场按访问者分组过滤（不再显示私有分组）；DeepSeek developer 角色与端点元数据；Gemini 4 思考级别；GPT-6.2 参数规则；批量改标签在事务内读取。
  - 其他：易支付 RSA 签名（默认仍是 MD5）与 RSA 回调的商户号校验；Kling 4.0 的 4:3 / 3:4；doubao-seedream-5-5；vertex-ai 1.3.1；密码强度提示。
  - 冲突（43 个文件，在各自的提交里解决）：
    - 7 个语言文件：按 §19.1 的 key 级合并（merge driver 重写，仍未放进仓库）。合并后 7 种语言各 8260 个 key（上游 7796 个），fork 新增与修改的 key 都在，上游 key 的顺序没变；上游有 5 个 key 不在：是 fork 的安全修复删掉的重置密码提示，代码里已没有引用。两边都新增的 key 只有俄语 `Off`，用 fork 的「Выкл.」。
    - `.github/workflows/` 2 个：保持删除。
    - 敏感词相关 4 个文件（`model/option.go`、`model/request_policy.go`、前端 `types.ts`、`security/index.tsx`）：见 §19.2，fork 的 key 保留，敏感词行跟上游删除。
    - `relay/request_billing.go`（计费入口）：§6 免费路径改为一开始返回，不再带敏感词检查。
    - `service/task_billing.go`、`model/log.go`：上游的请求插件记录与 fork 的 `logParams` / `logRequestSummary` 并存。
    - `model/channel.go`（5 处）、`service/channel.go`、`model/channel_cache.go`（每个改到 `InitChannelCache` 开头的提交各冲突一次）、`middleware/distributor.go`、`relay/channel/api_request.go`（fork 的 `cancelTimeout` + 上游不再打印带凭据的 URL）、`model/task.go`、`router/api-router.go`、`controller/relay.go`：两边都保留，细节见 §19.2。
    - `relaykit/dto/channel_settings.go`（含测试）、`go.mod`、`THIRD-PARTY-LICENSES.md`：两边的字段都保留；`klauspost/compress` 取 fork 的 v1.19.2，加上上游新增的 `ledongthuc/pdf`；测试的正则改用 `moego/regexp`。
    - 前端：`package.json` / `bun.lock` 取上游的版本号再加回 Geist 字体；`routeTree.gen.ts` 用路由生成器重新生成；`channel-mutate-drawer.tsx`、`channels-columns.tsx`、`channels/api.ts`、日志维护与运营设置几个文件两边都保留。
    - 支付：`controller/payment_webhook_availability_test.go` 上游的 RSA 测试与 fork 的「支付完成必须对应订单」测试都保留；`common/log_text.zh-CN.json` 保留上游新增的商户号不匹配文案，收到请求那一行用 fork 不带参数的版本。
    - Kling：fork 的 1.3.0 与上游的 4:3 / 3:4 自动合并。
  - 没有文本冲突、但需要适配的地方（已并入对应的原提交）：§15 插件定时钩子的启用守卫与其测试；§12 复制插件渠道的测试断言；§38 插件保留路径；上游新测试补 `ChannelExtend` 与 `nil` 参数；`PreWssConsumeQuota` 新签名；日志维护测试补上游新增的 `system_task_setting.retention_days`。
  - 保留检查：对比 rebase 前的备份分支 `backup/main-before-upstream-cb074d31e`，fork 改过的 464 个文件中，上游没改过的 363 个除两个测试的签名适配外与备份逐字节相同；两边都改过的 101 个保留了 fork 新增的每一行，只有 6 处是上面列出的有意改写（敏感词行删除、免费路径改为提前返回、新签名、依赖数组换行）；只有上游改过的 423 个文件除上面 5 处适配外与上游相同。
  - 验证：
    - Go：`go build ./...`、`go vet ./...`、`gofmt -l` 无输出、`go test ./...` 全部通过（52 个包）；relaykit、tokenkit 用 `GOWORK=off` 独立构建、vet 与测试通过。
    - 前端（本机没有 Bun，用 npm 在临时副本里按 `bun.lock` 的版本安装）：`tsgo -b` 无类型错误；`rsbuild build` 通过；Vitest 281 个文件 3239 个用例全部通过；fork 改过的 227 个前端文件 oxlint 0 error（4 个 warning）；oxfmt 只有 2 个文件不过，不过的行都是上游自己写的，未改动。
    - 数据库：SQLite 3.50.4、MySQL 5.7.44、PostgreSQL 9.6.24：
      - `model`、`controller`、`service` 三个包带 `TEST_MYSQL_DSN` / `TEST_POSTGRES_DSN` 运行：只有 `TestDeleteRedemptionBatch` 的 mysql / postgres 子测试失败，纯上游代码在同样条件下失败得一样（这个测试单独运行时在上游、同步前的 fork 上也都失败，依赖别的测试留下的全局状态），其余全部通过。
      - 全新库连续启动两次，第二次没有任何 DDL；同步前的 fork 建的库（预置渠道、`channel_extend`、`user_extend` 各一行和 5 个敏感词 option）用新版本启动两次：第一次只建了上游新的组合索引 `idx_system_tasks_type_id`，第二次没有任何 DDL（MySQL 查 general log，PostgreSQL 开 `log_statement=ddl`，SQLite 比对 schema）；敏感词 option 全部删除，迁成一个启用的全局请求过滤实例，词表完整；预置数据原样保留；行数只有 `options`、`system_tasks` 变化。升级库与全新库唯一的差别是 `system_tasks` 上遗留的旧索引 `idx_system_tasks_type`：上游把它换成了组合索引但不删旧的，三种库一样，不影响功能。
  - 部署注意：
    - 升级前备份数据库（至少 `options` 表）：敏感词 option 在首次启动时删除，退回旧版本后敏感词检查会失效。
    - 用过敏感词且需要检查模型回复的站点，升级后到请求插件里打开该实例的「检查回复」。
    - 没有新表；`system_tasks` 自动加一个索引。
    - JSON / 正则换了实现（moego alpha 版），x86-64 服务器的 CPU 不带 AVX 时也能运行（alpha.3 起）；上线前建议先在预发环境跑一轮真实流量。
    - 前端按 `bun.lock` 构建（Docker 构建会自动安装）；本地开发需要 Bun 1.4.4。

- **2026-11-10，rebase 到 `bd6bb5301`**（上游 33 个提交，2026-10-30 至 11-09：
  - 任务插件（#8117 及后续）：插件按厂商官方路径提供服务，每条路由另有 `/{插件 key}` 副本；原生路径的请求体原样发给厂商，回复格式与状态码跟厂商一致；Ark、Kling、Vidu、MiniMax 拒绝 `callback_url`；即梦改用官方 Bearer API，删除 `/jimeng/` 与 MiniMax 的 `GET /v1/files/{id}` 占位；Seedream / Wan 原生流式，推流后不再退款；Kling 4.0；Vertex AI 上的 Gemini Omni 视频（按 token 计费，含 1.2 flash）；上传安装的插件恢复顶层 `/v1` 路径；插件冲突时 `force` 不再跳过检查；9 个内置插件升小版本（doubao 1.4.0、kling 1.2.0 等）。
  - 性能（#8148）：请求 JSON 改用 moego/ojson 原地修改，保留客户端的字段顺序（`go.mod`、`relaykit/go.mod` 变化）。
  - 计费：xAI 流式保留 cached_tokens；Gemini embedding 按 usageMetadata 计费；Kling 4.0 现金计费优先用 list_price。
  - 鉴权：2FA 锁定期满后重新计数；Redis 鉴权缓存完整性校验与修复；Redis Cluster 跨槽修复（fence / version key 带上缓存 key 的 hash tag，缓存 key 名不变）；OAuth 新用户记录邀请人。
  - 渠道：创建接口返回新渠道 ID 与对应的输入序号；Vertex 按渠道切 v1beta1，service-account token 缓存到过期前；请求失败不再把手动禁用改成自动禁用；多 key 全部失败后启用一个 key 即恢复渠道；可选 HTTP/2 健康探测（`RELAY_HTTP2_PING_IDLE_TIMEOUT` / `RELAY_HTTP2_PING_TIMEOUT`）；DeepSeek Responses 补全工具历史的 reasoning；高级自定义渠道的 DeepSeek 搜索 / 抓取路径；gpt-image-2.6 透传 complexity / markup；Gemini Argon 字段；删除 AWS 未用到的 api_key 分支。
  - 其他：`SQLITE_PATH` 只写路径时保留 WAL、busy timeout 等默认参数；`HOST` 环境变量设置监听地址；模型定价保存前列出新旧价格并确认；会话缓存可按规则清除；登录页条款文案翻译）。
  - 冲突（共 9 个文件，在各自的提交里解决）：
    - 7 个语言文件：按 §19.1 的 key 级合并。合并后 7 种语言各 7808 个 key（上游 7403 个），fork 新增与修改的 key 都在，上游改动一个没丢，上游 key 的顺序没变；上游这次没有删除 key。
    - `model/channel.go` 与 `model/channel_status_test.go`（在 `fix(channels): enable a channel the cache does not hold yet` 中解决）：保留 fork 的「缓存里没有的渠道照常改数据库」，上游「请求失败不覆盖手动禁用」的缓存侧判断放进缓存命中的分支，数据库侧判断原样保留；两边的测试都保留，fork 的测试多一步：缓存里没有的手动禁用渠道收到自动禁用时保持手动禁用。
  - 没有文本冲突、但需要适配的地方（已并入对应的原提交）：上游新增的 `controller/channel_create_test.go` 只迁移上游的表，fork 的 `BatchDeleteChannels` 会删 `channel_extend` 而失败，初始化补上 `ChannelExtend`（并入 `add channel relay timeout`）。
  - 保留检查：对比 rebase 前的备份分支 `backup/pre-sync-20261110`，fork 改过的 397 个文件中，上游没改过的 366 个与备份逐字节相同，两边都改过的 31 个保留了 fork 新增的每一行；只有上游改过的 169 个文件除上面那一行适配外与上游逐字节相同。
  - 验证：
    - Go：`go build ./...`、`go vet ./...`、`go test ./...` 全部通过（49 个有测试的包）；relaykit、tokenkit 用 `GOWORK=off` 独立构建、vet 与测试通过。
    - 前端：上游这次没改 `package.json` / `bun.lock`，用已安装的依赖检查（本机没有 Bun）：`tsgo -b` 无类型错误；Vitest 5（Node 22）246 个文件 2794 个用例全部通过；fork 改过的 212 个前端文件 oxlint 无 error（5 个 warning）。
    - 数据库：SQLite 3.50.4、MySQL 5.7.44、PostgreSQL 9.6.24：
      - `TestAddChannelReturnsCreatedIDs`、多 key 渠道测试，以及合并后 `UpdateChannelStatus` 的 8 个场景（缓存开 / 关 × 缓存里有 / 没有 × 自动禁用 / 启用）在三种库上都通过；
      - 全新库连续启动两次；同步前 fork 建的库（预置 `channel_extend`、`user_extend` 各一行）用新版本启动两次。升级与第二次启动都没有任何 DDL（MySQL 查 general log，PostgreSQL 开 `log_statement=ddl`，SQLite 比对 schema；同一方法在空库首次启动时分别抓到 44 条、210 条），表结构与同步前一致，全新库与升级库的定义相同，预置数据原样保留，各表行数不变。
    - 本地端到端（临时 Go 测试，未提交）：豆包插件新的原生路由 `POST /api/v3/contents/generations/tasks` 上，开启自动入库后 URL 参考素材传入模拟方舟，请求以 `asset://` 发到上游，其余字段按客户端原样转发；优先级更高但没绑定素材库账号的渠道被跳过。
  - 部署注意：
    - 原生插件路径的请求体不再补默认值；Ark、Kling、Vidu、MiniMax 的 `callback_url` 会被拒绝；`/jimeng/` 路由已删除。
    - 新的可选环境变量：`HOST`（监听地址，默认所有网卡）、`RELAY_HTTP2_PING_IDLE_TIMEOUT` / `RELAY_HTTP2_PING_TIMEOUT`（默认关闭）。
    - Redis Cluster 部署：鉴权缓存的 fence / version key 改名，按上游 #8218 的说明滚动升级。
    - 没有表结构变化。

- **2026-10-30，rebase 到 `37d23dcc8`（上游 `v1.0.0-rc.47` 之后 26 个提交）**（上游 75 个提交，含 rc.46、rc.47：
  - 安全：Go 升到 1.26.10（CVE-2026-111943）；报错遮盖的 URL 处理避免被构造的报错耗尽 CPU；zstd 请求解压限制解码器内存，且不在鉴权前读取请求体；数据看板流向图提示框不再把 token 名当 HTML 渲染；访问日志隐藏 URL 里的凭据；任务轮询跟随跳转时只把凭据发给允许的主机。
  - 任务插件：任务超时默认从 24 小时改为 72 小时（`TASK_TIMEOUT_MINUTES` 默认 4320）；重试换渠道时重新计价并先补预扣；网关不再从请求里读计费数量，交给插件自己校验；普通渠道可与插件渠道竞争 `/v1/images/*`、`/v1/videos`、`/v1/responses`；原生路由接受 multipart；插件能拿到客户端请求头；渠道的请求头覆盖对提交和轮询都生效；插件改动后列出它没法计费的模型并在模型定价里标「价格需处理」。内置插件只有可灵有改动。
  - 计费：OpenAI 12 小时提示词缓存写入单独计价（表达式新增 `cc12h`）；Claude 缓存写入没有 5 分钟 / 1 小时拆分时也计费；`prompt_tokens_details` 里报告的缓存写入计费；同步上游价格时可按站点汇率换算；按次动态计费的分类修正。
  - 转发：Claude 流式请求在准备和重试期间保活；慢速客户端下载大事件时不再被 30 秒写超时断开；Responses 流结束不再误报断开；精确匹配 `[DONE]` 结束流；非流式请求在上下文取消后仍计入统计；亲和失败回退从最高优先级开始；Azure 可开启 Responses WebSocket；GPT-6.1 sol / terra 套用 GPT-6 的参数规则；Bedrock Invoke 请求保留 `safeguards` 字段；Cloudflare 向量结果不再丢失；协议转换修了 Claude 工具调用合并、工具参数数字、Gemini 文本与工具调用并存、`imageConfig`、非字符串 `stop`；JSON Schema 保持字段顺序；参数覆盖的正则不再每次请求重新编译。
  - 其他：Resend 邮件；看板显示缓存用量（`quota_data` 加两列）；`qwen3-vl-embedding`；可灵单 Key；使用日志详情可复制模型名；DeepSeek 美元余额为 0 时查人民币；任务即时成功计入模型性能指标；审计日志排序加组合索引；Redis 清空后限流脚本自动恢复；通知限流窗口不再每小时重置；编辑抽屉切换记录不再显示旧值；退出登录时卸载控制台布局；Turnstile 先保存密钥再启用；日志轮转后 gin 的访问日志写到新文件；个人设置遵守全局侧边栏可见性。
  - 前端工具链：包管理器固定为 Bun 1.4.4（`packageManager`），类型检查改为 `bun check -b`（去掉 `tsgo`），vitest 4 → 5，依赖批量升级；语言文件 key 统一排序。
  - 冲突（共 12 个文件，在各自的提交里解决）：
    - 7 个语言文件：按 §19.1 的 key 级合并。合并后 7 种语言各 7772 个 key，fork 新增与修改的 key 都在，上游改动一个没丢，上游 key 的顺序没变，没有两边都改过的 key。
    - `.github/workflows/` 3 个：保持删除。
    - `controller/relay.go`：上游的 Claude 流保活与 fork 的 count_tokens 判断都保留，保活在前。
    - `dto/channel_constraints.go`：两边新增的过滤类型与字段都保留。
    - `web/src/features/usage-logs/components/dialogs/details-dialog.tsx`：fork 的折扣明细在前，缓存明细采用上游新条件。
    - `web/src/features/dashboard/components/models/log-stat-cards.tsx`：保留 fork 的品牌外框，列数采用上游的 7 列。
    - `web/src/hooks/use-sidebar-data.ts` 与 `__tests__/sidebar-config.test.tsx`：上游的 `badges` 参数与 fork 的素材库入口并存，两边的测试都保留。
  - 没有文本冲突、但需要适配的地方（已并入对应的原提交）：上游从 `relay/channel/api_request.go` 删掉了 `context` import，§5 渠道超时仍要用，补回（并入 `add channel relay timeout`）。
  - 保留检查：对比 rebase 前的备份分支，fork 改过的 397 个文件中：
    - 上游没改过的 337 个与备份逐字节相同；
    - 两边都改过的 60 个中，50 个保留了 fork 新增的每一行；另外 7 个语言文件只差在末尾逗号（按 key 检查全部在），3 个 workflow 保持删除；
    - fork 删除的 6 个 workflow 仍为删除。
  - 验证：
    - Go：`go build ./...`、`go vet ./...`、`go test ./...` 全部通过（49 个有测试的包）；relaykit（9 个包）、tokenkit 独立构建、vet 与测试通过。
    - 前端：用 Bun 1.4.4 按合并后的 `bun.lock` 冻结安装通过（锁文件与 `package.json` 一致）；`bun check -b` 1489 个文件无类型错误；Vitest 5 共 244 个文件 2758 个用例全部通过（以前因本机 katex 旧版失败的 `markdown.test.tsx` 也通过）；fork 改过的 212 个前端文件 lint 无错误；格式检查只有 2 个文件不过，不过的都是上游自己写的行，上游的文件同样不过，未改动。
    - 数据库：SQLite 3.50.4、MySQL 5.7.44、PostgreSQL 9.6.24 各 4 种起点：全新库、官方 rc.47（源码编译）建的库、官方 rc.46 镜像建的库、上一版 fork 建且有数据的库（`user_extend` 一行三种覆盖、`quota_data` 一行用量）。同步后的版本各启动两次都正常。
      - 第一次启动给 `quota_data` 加 `cache_read_tokens` / `cache_creation_tokens`，给 `audit_logs` 建 `idx_audit_time_event`；
      - 第二次启动没有任何建表、改表、建索引语句；
      - fork 的 6 张表齐全，旧数据原样保留，新列为 0。
    - 本地端到端（实例 C，用同步前的数据库升级）：URL 自动入库 10 项（豆包插件、模拟方舟）全部通过；Seedance 2.5 带 10 张参考图全部入库并以 `asset://` 发到上游；按用户覆盖素材库上限的读写与生效；带 `cc12h` 的计费表达式能保存（同步前会被拒）。浏览器检查没有做：之前的浏览器脚本被系统的临时目录清理删掉了，页面行为由前端组件测试覆盖。
  - 部署注意：
    - 前端改用 Bun 1.4.4 构建（Docker 构建按 `bun.lock` 安装）；本地开发需要 Bun 1.4.4，类型检查命令是 `bun run typecheck`（`bun check -b`）。
    - 任务超时默认变成 72 小时。之前设置过 `TASK_TIMEOUT_MINUTES` 的站点不受影响；没设过的，真正卡住的任务要 72 小时后才退款。
    - 表结构变化：`quota_data` 加两列、`audit_logs` 加一个索引，都由自动迁移完成。
    - 计费表达式可以使用 `cc12h`；不写时 12 小时缓存写入按 `cc` 的 2 倍计费。

- **2026-10-18，rebase 到 `6cf0d90b5`（上游 `v1.0.0-rc.45`）**（上游 79 个提交，含 rc.43–rc.45：
  - 使用日志导出 CSV；日志维护页拆成 4 个模块，新增「允许用户导出」与「日志最长时间范围」（默认 365 天，普通用户的日志搜索也受此限制）；
  - 渠道拖拽调整优先级、单渠道跳过上游 TLS 校验；
  - Key「允许查询用户额度」开关（`tokens` 表新列）、按类型开关通知、分组限流按组单独计数；
  - DeepSeek V4.1 / Search / Fetch、AWS Mantle；
  - 敏感词过滤默认关闭、错误信息只遮盖上游地址、过载保护改用容器口径；
  - 前端依赖升级，oxfmt 升到 0.72）。
  - 冲突（共 23 个文件，在各自的提交里解决）：
    - `model/ability.go`：上游 @ 修饰符按路由名回退查找，fork 排除已失败渠道；两段都保留，回退在前。
    - 渠道表单 4 个文件（`channel-mutate-drawer.tsx`、`channel-form.ts`、`channel-form-errors.ts`、`channel-configuration.ts`）：上游新字段（`tls_insecure_skip_verify`、`aws_api_type`）与 fork 字段并列；「渠道额外设置」的已配置判断合并两边条件。
    - `relay/constant/relay_mode.go`（含测试）、`relaykit/types/relay_format.go`：两边新增的常量都保留。
    - `.github/workflows/ci.yml`：保持删除。上游新增的 `.github/dependabot.yml` 不是 workflow，保留。
    - `web/src/features/keys/lib/__tests__/auto-group-form.test.ts`：fork 的备用分组用例与上游的额度查询用例都保留。
    - `channels-table.tsx`：采用上游拖拽排序的新结构，fork 的 `LiveRpmContext` 包在最外层。
    - 日志 5 个文件（`model/log.go`、`controller/log.go` 与 3 个测试）：上游把列表查询改为 `LogFilter` 结构体并新增导出。§28–§30 的渠道列表与指标筛选移到 `LogFilter` 的 `Channels` / `Metrics` 字段，由 `logFilterFromQuery` 统一解析，列表、用户列表与导出都生效。
    - `section-page-layout.tsx`、`general-error.tsx`（§22）：保留品牌样式，采用上游的 `max-w-full` 与「状态码未知时不显示数字」。
    - 日志维护页 4 个文件（§23）：见 §23「前端」。
    - `service/relay_error_test.go`、`controller/relay.go`（§31）：两边都保留。错误已写进流时提前返回，放在计算上游地址之前。
  - 没有文本冲突、但需要适配的地方（已并入对应的原提交）：
    - §15 达上限通知：`NotifyRootUser` 改为 `NotifyChannelWatchers`。
    - 上游新测试调用 `GetRandomSatisfiedChannel` 时补 `nil`（§4）。
    - §22 状态码标题测试改为传入带 500 状态的错误。
    - 上游导出测试的模型参数按 §28 改为 `%gpt-4o%`。
    - §23 的测试按新页面结构查找「时间」字段。
  - 保留检查：对比 rebase 前的备份分支，fork 改过的 330 个文件中：
    - 上游没改过的 240 个中，238 个与备份逐字节相同，另 2 个是 §23 的适配（定时清理默认值常量、测试）；
    - 两边都改过的 84 个中，76 个保留了 fork 新增的每一行，其余 8 个的差异都是上面列出的移植与适配；
    - fork 删除的 6 个 workflow 仍为删除；
    - 没有 fork 删除的代码被合并带回。
  - 验证：
    - Go：`go build ./...`、`go vet ./...`、`go test ./...` 全部通过（46 个有测试的包）；relaykit、tokenkit 独立构建与测试通过。
    - 前端：
      - 类型检查通过；fork 改过的 183 个文件 lint 无错误，并通过上游锁定的 oxfmt 0.72 格式检查。
      - Vitest 236 个文件 2624 个用例中 2623 个通过。唯一的失败（`markdown.test.tsx` 数学公式）在纯上游代码上同样失败，原因是本机 `node_modules` 仍是旧版 katex 0.17（上游要求 0.18），执行 `bun install` 后会消失。
    - 本地端到端（SQLite，用 rebase 前的数据库升级启动两次）：
      - 迁移：`tokens.allow_user_quota_query` 自动加列，第二次启动无报错。
      - 日志筛选 20 项：§28–§30 的每种筛选，在管理员与用户自己的列表和导出上，结果都与直接查询 SQLite 一致；非法参数在列表与导出上都被拒绝。
      - Key 可调用模型 5 项；token 区间 8 项；零输出 16 + 8 项；跨站复制 10 项。
      - 浏览器 9 项：渠道卡片 / 表格同时有拖拽、模型数量与 RPM/TPM；渠道抽屉里上游 TLS 开关与 fork 设置并存；导出请求带上 fork 筛选；日志维护页的定时清理位于服务器日志模块；无页面报错。
      - §2–§17 只由 Go 与前端测试覆盖：之前同步用的端到端脚本不在本机。
    - 数据库：只在 SQLite 上验证。上游新增的 `tokens.allow_user_quota_query` 列，以及拖拽排序的事务行锁，未在 MySQL / PostgreSQL 上验证（本机没有）。
  - 部署注意：
    - 前端依赖有升级，构建前执行 `bun install`（Docker 构建会按 `bun.lock` 安装）。
    - 敏感词过滤默认改为关闭、默认词表清空：从没在设置里保存过该选项的站点，升级后过滤变为关闭。
    - 普通用户的日志查询与导出受「日志最长时间范围」限制（默认 365 天）。
    - 表结构变化只有 `tokens.allow_user_quota_query`（自动迁移），旧 Key 默认不允许查询用户额度。
    - Playground 改为按账号保存，升级后旧的历史记录会被清空一次。
    - 渠道通知改为发给打开了渠道通知的管理员（root 默认接收），§15 的达上限通知也一样。
- **2026-10-10，rebase 到 `1d4328e97`**（上游 22 个提交：全面国际化 #7712、token 计数移入独立模块 `tokenkit` 并重新校准、联网搜索按渠道编码与按厂商上报计费 #7690、Gemini 谷歌搜索按查询 / 带搜索请求计费、relaykit v0.3.0 协议转换修复、静态文件单独限流、高级参数覆盖支持正则、用户列表按分组筛选、Grok Imagine 视频插件等；`go.mod` 升到 Go 1.26，新增 `tokenkit/` 子模块）。
  - 冲突（共 24 个文件）：前端 7 个语言文件（按 key 做三方合并，保留上游全部改动并加回 fork 新增 key）；`.github/workflows/` 3 个（保持删除）；`controller/relay.go`（重试耗尽的可配置状态码分支 + 上游多语言默认文案）；`relay/channel/api_request.go`（渠道超时的 `cancelTimeout` + 上游 `LogText`）；`service/quota.go` / `service/task_billing_test.go`（import 与测试初始化两侧并存）；`service/relay_error.go`（只保留仍在使用的 import）；`web/src/features/keys/components/api-key-group-cell.tsx`（保留主分组 + 备用分组结构，并采用上游 `GroupBadge type='text'` 防截断）；`web/src/features/users/components/users-table.tsx`（`getGroups` 与 `getUserRpm` 并存）；`model/log.go`（RPM/TPM 改走 Redis，删除上游仍在维护的 SQL 统计块）；`model/channel.go`（上游 `LogText` + fork 额度上限禁用逻辑）；`controller/performance.go`（采用上游多语言的部分失败文案，计数取自共用的 `service.CleanupServerLogFiles` 结果）；`i18n/keys.go` 与 3 个 yaml（取上游）。
  - 适配上游国际化：上游把控制台接口的提示从后端翻译 key 改为英文原文 + 参数（`common.ApiErrorT` / `ApiSuccessT` / `common.NewMessage`），由前端在 7 种语言中翻译；后端 `i18n/keys.go` 只保留给 AI 客户端、邮件与通知的文案。fork 的多分组令牌校验（§13）、渠道额度上限提示（§15）、用户 / RPM 接口的参数错误改用新方式，对应翻译加在前端语言文件中；免费 count_tokens 日志（§6）的 content 改为 `common.Message`。
  - 适配 tokenkit：§6 / §10 的输入 token 估算由已删除的 `EstimateTokenByModel` 改用 `tokenkit.Count`（GPT 模型为精确计数，其他模型用上游重新校准的估算），估算值与以前会有差异。
  - 其他：上游把复制渠道的默认后缀从 `_复制` 改为 `_copy`，fork 测试随之调整。
  - 验证：`go build ./...`、`go vet`、`go test ./...` 全部通过，relaykit 与 tokenkit 独立构建通过；前端类型检查、lint、格式检查通过，203 个测试文件 2349 个用例全部通过；本地端到端 38 项（§2–§17 与访问令牌 scope）全部通过，定时清理日志端到端 17 项全部通过；生产构建在浏览器中检查首页、登录、定价、控制台各页、使用日志 RPM/TPM、日志维护定时清理，无控制台报错。
  - 部署注意：本地编译需要 Go 1.26（`GOTOOLCHAIN=auto` 会自动下载）；Docker 构建镜像本来就是 golang 1.26.1，Dockerfile 新增 `tokenkit/go.mod` 与 PGO 编译参数；上游新增环境变量 `DEFAULT_LANGUAGE`（后端翻译的默认语言）与 `GLOBAL_STATIC_RATE_LIMIT*`（静态文件单独限流，默认关闭）；无数据库表结构变更。
- **2026-10-06，rebase 到 `b48b74ab7`**（上游 21 个提交：可授权访问令牌、管理员操作用户需二次验证、任务插件改用 moejs、Responses 自定义工具修复等）。
  - 冲突：`controller/user.go`（保留 fork 的 `rate_limit` / `model_discount` 写入，审计改用上游的 `auditParams`）；`web/src/features/users/api.ts`（两侧 import 并存）。
  - 合并后补充：`GET /api/user/rpm`、`GET /api/user/:id/rpm/channels` 声明 `user:read`；`LiveRpmCell` 在统计数据缺少 `items` 时显示"-"而不是让整张渠道表崩溃（上游新增的渠道表刷新测试暴露）；修正 fork 文件里遗留的 2 个 lint 错误与 8 处格式漂移。
  - 验证：`go vet ./...` 与 `go test ./...` 全部通过，relaykit 独立构建与测试通过；前端类型检查、182 个测试文件 2237 个用例全部通过；本地端到端 38 项（覆盖 §2 到 §17 与上游访问令牌在 fork 接口上的授权）全部通过；Chrome 检查渠道表、渠道编辑抽屉各标签页、用户与令牌页、日志统计条、请求策略、模型限流、分组模型折扣与访问令牌页，无控制台错误。
  - 部署注意：上游新表 `user_access_tokens` 由自动迁移创建；旧的管理令牌升级后只能再用 30 天，依赖它的脚本（如 channel-inspector）需改用带相应权限的新令牌；管理员编辑用户时若提交了 `admin_permissions` 或密码，需要先做二次验证。

---

## 20. 已知限制与测试缺口汇总

### 功能限制

- **Responses WebSocket 路径**：不参与"避开已失败渠道"（§4），也不做输入 token 边界过滤（§10）。
- **RPM/TPM 与排除集合耦合**：渠道限流饱和会写入 `ExcludeChannelIds`，导致即使 §4 开关关闭，候选耗尽时也返回 §4 配置的状态码（默认 429）。
- **限流计数语义**：RPM 在请求前 +1 且失败不退还；TPM 事后记账，窗口最后一个请求可能超冲。用户级 RPM/TPM 的超限文案为硬编码中文。
- **输入 token 估算**：启发式、不计 tools / 图片 / 结构开销；非 JSON 或非白名单路径（embeddings、audio、images、任务）完全绕过边界；估算值不复用于计费。
- **count_tokens**：严格限定渠道类型 14 与 1；仍会占用渠道 RPM/TPM 槽位；上游非 200 可能触发渠道自动禁用；Claude 校验沿用 `/v1/messages` 的 `max_tokens` 上界。
- **模型折扣**：模型名匹配仅精确 + `*`，无前缀 / glob；以客户端请求模型名为 key。
- **渠道超时**：`streaming_timeout` 对 AWS/Bedrock 事件流无效；`DoWssRequest` 不受渠道 `relay_timeout` 影响。
- **多分组 key**：用户级 RPM/TPM 限流读到的分组为 `"auto"`，而非主分组。
- **新建默认禁用**：只影响前端表单默认值，直接调 API 仍可创建启用状态的渠道；复制则由后端强制禁用。
- **响应头过滤**：只作用于会复制上游头的路径（非流式透传、Codex 流式两个头、audio / minimax tts）；流式 SSE 其他头本来不复制，白名单也无法让它们回传；`Content-Type`、`Content-Encoding` 不可被黑名单丢弃。MySQL / PostgreSQL 上的新列迁移尚未实机验证。
- **渠道额度上限**：判定在结算之后，禁用前已在飞的请求仍会结算，`BATCH_UPDATE_ENABLED` 下还会多出一个刷盘间隔（默认 5 秒）的流量；多副本各自以数据库值判定，其他副本的内存缓存最长 `SYNC_FREQUENCY`（默认 60 秒）后感知禁用；预扣费不参与判定。折算成本 = 站内计费额度 × 成本倍率，是估算值而非上游账单。MySQL / PostgreSQL 上的新列迁移尚未实机验证。
- **渠道可用时段**：判定基于各副本本机时钟；窗口边界处进行中的流式响应不会被中断，只影响新请求；Responses WebSocket 连接在窗口结束后的下一轮被关闭，客户端需要重连（Codex CLI 实测会自动重连）；自动测试选「只测已自动禁用的渠道」时，时段外的渠道要等窗口开了才会被测试和恢复；会话亲和在时段外会被放弃，该会话可能换渠道；全部渠道时段外时客户端只看到通用 503；时区运行时加载失败按全天可用处理；粒度只到周几 + 分钟，没有日期范围。MySQL / PostgreSQL 上的新列迁移尚未实机验证。
- **实时 RPM / TPM 统计**：数字比当前时刻晚 4 到 14 秒；token 在请求结算时一次性计入（长流式请求的 token 全部落在结束那一分钟）；Redis 故障期间少计，实例崩溃会丢失最近 2 秒的计数；各实例按本机时钟分桶，时钟偏差超过 10 秒会明显失真；没有 Redis 的多实例部署只能看到本实例；列表只能在当前页查看，不能按 RPM / TPM 给全部渠道或用户排序；列表 RPM 按分发次数、日志页 RPM 按结算请求，两者口径不同。使用日志页不指定用户、又用多个条件或模糊匹配时，要读窗口内所有活跃用户的明细，流量很大时较慢；精确匹配区分大小写，模糊匹配不区分。
- **root 管理用户的 API 密钥**：root 能看到任何用户的完整密钥，root 账号失守即所有用户密钥失守；用 root 查看到的密钥发起的调用记在用户名下，日志无法区分是谁调用的；只对单个密钥逐一二次验证，没有批量查看 / 批量删除；用户只在使用日志里看到"管理员做了什么"，看不到是哪位管理员。
- **分组可用模型一览**：列表来自已启用渠道的能力表，不反映渠道的可用时段、限流、额度上限或自动禁用前的实时状态；auto 分组按全局 auto 顺序展示，不反映单个密钥自定义的 auto 顺序；不显示价格。
- **渠道出错一律重试**：只看刚失败的那个渠道的开关；重试次数仍受全局 `RetryTimes` 限制；异步任务提交与 Responses WebSocket 不受影响；用户自身原因的错误（参数错误、上下文超长）也会被重试，等待时间与上游请求量随之放大；上游对失败请求收费时，重复调用的成本由站点承担。MySQL / PostgreSQL 上的新列迁移尚未实机验证。
- **渠道拒收图片 / 视频**：不检查 Gemini 原生格式；Responses 用 `previous_response_id` 时只看本次请求体；只有 `file_id` 的文件无法判断；会话亲和按原逻辑在拒收时改到另一个渠道，图片时有时无的会话会来回切换（§53）。
- **品牌主题层**：只有默认预设使用完整的极光配色，其他预设保留原配色、只叠加结构效果；图表（VChart）配色未替换；控制台页面内部不用真玻璃（`backdrop-filter`），`AnimatedOutlet` 的 `filter` 终态也会让它失效；夜岛在命名预设下使用 `theme.css` 的经典深色 token。

### 测试缺口

- `DecideRelayRetry` 的 `retry_keyword_matched` 分支。
- `controller/relay.go` `getChannel` 候选耗尽返回可配置状态码的路径。
- `doRequest` 的渠道级 deadline、`cancelOnCloseBody`、`StreamScannerHandler` 的超时覆盖。
- `countTokensPassthrough`、`PostCountTokensLog`、`PrepareRequestBilling` 的跳过分支。
- 渠道 RPM/TPM 与输入 token 边界的前端字段测试；distributor 端到端。
- 控制器层"启用已耗尽渠道被拒绝 / 跳过"（单个 / 批量 / 标签）只有本地端到端验证，没有 Go 单测；前端无渠道成本倍率 / 额度上限字段的组件测试。
- 渠道可用时段：前端无时段编辑器的组件测试。
- 实时 RPM / TPM 统计：Midjourney、异步任务提交、实时语音、音频与 Responses WebSocket 路径只靠共用计数点的单元覆盖，没有这几条路径的端到端；真实 Redis（含集群模式）未验证。
- 渠道出错一律重试：「已开始输出后不重试」只有单元测试（`c.Writer.Written()`），没有真实流式中断的端到端；没有测试多 key 渠道在避开失败渠道开启时重复命中同一渠道的情况。
- 品牌主题层：vitest 不处理 CSS，测试只覆盖 DOM 契约（`aria-hidden`、`data-*` 钩子、DOM 顺序、链接与按钮）和关键布局 class（标题字号上限、换行与截断 class、控件高度、骨架尺寸），不验证实际渲染的尺寸与颜色；各预设、深浅色、移动端、减少动态效果 / 透明度、高对比度、强制颜色、RTL 以及 Safari / Firefox 下的视觉效果只能人工检查，没有视觉回归测试。玻璃条折射在 Chromium 中是否还有横向接缝尚未复查。

---

## 21. 附录

### 21.1 新增 option key 一览

| key | 类型 | 默认 | 所属 |
|---|---|---|---|
| `AutomaticRetryKeywordsEnabled` | bool | `false` | §3 |
| `AutomaticRetryKeywords` | 换行分隔字符串 | `""` | §3 |
| `RetryAvoidFailedChannelsEnabled` | bool | `false` | §4 |
| `RetryAvoidFailedChannelsStatusCode` | int 100-599 | `429` | §4 |
| `RetryAvoidFailedChannelsErrorMessage` | 字符串（`{model}`） | 见 §4 | §4 |
| `ModelRateLimitEnabled` | bool | `false` | §7 |
| `ModelRateLimitRules` | JSON 字符串 | `""` | §7 |
| `GroupModelDiscount` | JSON 字符串 | `{}` | §9 |

以上 8 个 key 都通过 `GET/PUT /api/option/` 读写；前 5 个另可经 `GET/PATCH /api/option/request_policy` 读写。

### 21.2 新增 HTTP 端点

| 端点 | 说明 |
|---|---|
| `POST /v1/messages/count_tokens` | Anthropic token 计数透传，免费 |
| `POST /v1/responses/input_tokens` | OpenAI Responses 输入 token 计数透传，免费 |
| `GET /api/channel/rpm`、`GET /api/channel/:id/rpm/users` | 渠道实时 RPM / TPM 与按用户明细（§17） |
| `GET /api/user/rpm`、`GET /api/user/:id/rpm/channels` | 用户实时 RPM / TPM 与按渠道明细（§17） |

### 21.3 管理 API 新增字段

| 资源 | 字段 | 说明 |
|---|---|---|
| Channel | `extend_config.{relay_timeout, streaming_timeout, min_input_tokens, max_input_tokens, rpm_limit, tpm_limit, claude_auth_mode, response_header_mode, response_headers, cost_ratio, quota_limit, schedule}` | §2.1，PUT 缺键不改、`null` 清除；列表 / 搜索接口每行也附带非零值（§15） |
| Channel | 指定渠道在可用时段外 | §16，返回 403 `distributor.channel_disabled`；`origin_task` 固定路由豁免；Responses WebSocket 锁定的渠道在时段外：下一轮返回 403 并关闭连接 |
| Channel | 启用接口（`UpdateChannelStatus` / `BatchUpdateChannelStatus` / `EnableTagChannels`） | §15，已耗尽渠道：单个返回 `channel.quota_limit_reached`，批量 / 标签跳过并以 `channel.quota_limit_skipped` 作为 `message` |
| Channel | `settings.count_tokens_enabled` | §6 |
| User | `rate_limit` | §7，`nil` 不改、`{}` 清除 |
| User | `model_discount` | §9，同上 |
| Token | `auto_groups`（普通分组下） | §13，作为备用分组 |
| 日志统计 | `/api/log/stat` 与 `/api/log/self/stat` 新增 `tpm_input`、`tpm_cache_read`、`tpm_cache_write`、`tpm_output`、`rate_source`、`rate_window_start`、`rate_window_end`，参数 `rate_only` | §17，`rpm` / `tpm` 改为实时统计 |

### 21.4 Redis key 一览

| key | 用途 |
|---|---|
| `rateLimit:v2:mrpm:<userId>:<group>:<model>` | 用户 × 模型 RPM 固定窗口 |
| `rateLimit:v2:mtpm:<userId>:<group>:<model>:<unixMinute>` | 用户 × 模型 TPM 分钟桶 |
| `rateLimit:v2:crpm:<channelId>` | 渠道 RPM 固定窗口 |
| `rateLimit:v2:ctpm:<channelId>:<unixMinute>` | 渠道 TPM 分钟桶 |
| `user_extend_rl:<userId>` | 用户限流覆盖缓存 |
| `user_extend_md:<userId>` | 用户模型折扣缓存 |
| `rpmstat:ch:<bucket>` / `rpmstat:u:<bucket>` | 实时 RPM：各渠道分发次数 / 各用户请求数，10 秒一桶，120 秒过期（§17） |
| `rpmstat:cu:<channelId>:<bucket>` / `rpmstat:uc:<userId>:<bucket>` | 实时 RPM 明细：渠道下各用户 / 用户在各渠道 |
| `rpmstat:s:{all,ch,u,m,g,t,ti}:<bucket>` / `rpmstat:s:cu:<channelId>:<bucket>` | 结算请求数与四项 token 的汇总（§17） |
| `rpmstat:s:d:<userId>:<bucket>` / `rpmstat:s:users:<bucket>` | 每用户的结算明细（令牌名、模型、渠道、分组、令牌 ID）/ 用户 ID → 用户名 |

`rpmstat:*` 在配置了 `RPM_STATS_REDIS_CONN_STRING` 时位于专用统计 Redis，否则位于主 Redis。

### 21.5 消费日志 `other` 新增键

| 键 | 含义 |
|---|---|
| `group_model_discount` | 分组模型折扣（≠ 1 时写入） |
| `user_model_discount` | 用户模型折扣（≠ 1 时写入） |
| `endpoint` | `count_tokens` / `input_tokens`，标记零额计数日志 |

### 21.6 fork 提交列表（按时间）

| 提交 | 日期 | 标题 |
|---|---|---|
| `20d115227` | 2026-08-15 | add 400 retry option |
| `274d26fe0` | 2026-08-15 | retry without tried channels |
| `c7ed417aa` | 2026-08-16 | add channel relay timeout |
| `746188d58` | 2026-08-20 | add anthropic token count |
| `3bde0f328` | 2026-08-29 | add rate limited control |
| `55673f314` | 2026-08-30 | add rate limit control gui |
| `a034e98b3` | 2026-08-30 | chore: remove github workflows on fork |
| `6104962f2` | 2026-08-30 | add discount control |
| `b7c5bbd2e` | 2026-08-30 | fix rpm limit control gui |
| `5b114b6cf` | 2026-08-30 | fix rpm discount gui |
| `e65956272` | 2026-08-31 | add min input channel config |
| `0fe0e61f5` | 2026-08-31 | add max input channel config |
| `09ac2e64d` | 2026-08-31 | add channel tpm rpm limit |
| `ce0dca5c8` | 2026-09-12 | add openai responses input_tokens count tokens endpoint |
| `455ec8282` | 2026-09-24 | add anthropic channel auth mode |
| `5f22a93b0` | 2026-09-24 | port fork features onto upstream request-policy and channel-selection refactors |
| `168dbbafc` | 2026-09-24 | feat(channels): create and copy channels as manually disabled |
| `f69683a02` | 2026-09-26 | feat(tokens): bind a key to a primary group plus ordered fallback groups |
| `b0a715551` | 2026-09-27 | feat(channels): filter upstream response headers per channel (blacklist / whitelist) |

---

## 22. 品牌主题层（Aurora Glass）

### 动机

上游前端的外观来自 `theme.css` 的默认配色和 `theme-presets.css` 的命名预设，没有自己的品牌视觉。本功能为 fork 建立一套品牌主题"极光琉璃（Aurora Glass）"：弥散网格渐变（mesh）、带涟漪的玻璃、光晕，用在首页、认证页（登录、注册、忘记密码、重置密码、二次验证、OAuth 回调）、模型广场（定价页）、排行榜、控制台和错误页。

**只改样式与布局**：不新增或修改任何路由、条件、文案、i18n key、事件处理、`role` / `aria-*` 与数据请求，也不新增 i18n key；新增的只有样式钩子属性（`data-slot`、`data-brand-*`、`data-variant` / `data-size`）、`aria-hidden` 的装饰节点、布局用的包裹元素，以及认证页 lg 起显示的品牌面板（根节点是 `aria-hidden` 的 `<div>`，不是 `<aside>`，不增加地标，也没有可聚焦元素，读屏内容与改版前一致；文案复用首页既有 key）；首页的 `landing-animate-*` 与 `opacity-0` 成对保留。管理后台的配置页面保持原布局，只随 token 换色。为通过 oxlint 做的少量非样式改动见"改动的既有文件"末条。

### 设计约束

- **光在后，玻璃在上，数据区保持平面。** 品牌只体现在颜色、光与质感上，不写死任何文字标识；管理员配置的 Logo 位于涟漪中心。
- 真玻璃（`backdrop-filter`）只用于：公共页头滚动后的胶囊、移动端菜单遮罩、认证卡片、认证页 hub 圆盘（96px）、popover / dropdown / select 弹层、CTA 区的折射玻璃条。表格、卡片网格、图表、对话框、聊天流、滚动容器里的吸顶面板以及控制台页面内部一律不用；这些位置用 `brand-surface`（不透明卡片 + 光泽 + 发丝线）。控制台页面渲染在 `AnimatedOutlet`（`components/page-transition.tsx`，由 `authenticated-layout.tsx` 挂载）内，它的动画 `MOTION_VARIANTS.pageEnter` 终态是 `filter: blur(0px)`；非 `none` 的 filter 让该节点成为 backdrop root，页面内的真玻璃只能模糊页面自身的内容（减少动态效果时 `AnimatedOutlet` 渲染普通 div，没有 filter）。`PageTransition` 用同一个 `pageEnter`，只包裹公共的定价页与排行榜内容。
- 每个视口最多一个漂移 mesh、一条边框光束（`brand-beam`）；每页最多一个带动画的渐变文字（`brand-text-aurora--flow`）。
- 文字区下方 mesh 的叠加 alpha：浅色不超过 16%，深色不超过 30%，以保证正文对比度不低于 4.5:1；mesh 峰值放在终端、hub、角落等非文字对象后面，首页 hero 的文案列另有一层 veil 提亮。`brand-text-aurora` 只用于 24px 以上的展示文字。
- 中日韩换行：`brand-display` 行高 1.1、`text-wrap: balance`，并设 `word-break: keep-all` 与 `overflow-wrap: break-word`，只在空格与标点处换行，过长的无空格串仍会折行。首页 hero 副标题用 `break-keep wrap-break-word`，认证面板说明用 `break-keep wrap-anywhere`，首页步骤与小功能说明用 `text-pretty break-keep wrap-break-word`，定价页说明用 `text-balance`，认证卡片内的 `<p>` 用 `text-pretty`，避免单字成行。

### 新增文件

| 文件 | 内容 |
|---|---|
| `web/src/styles/brand.css` | 全部品牌 token、效果类（`brand-*`）、共享组件的 `data-slot` 钩子、无障碍与环境降级 |
| `web/src/components/brand/brand-backdrop.tsx` | `BrandBackdrop`：装饰性光层（mesh、漂移 mesh、veil、网格、噪点，可选静态环 `rings='static'`、声呐涟漪 `rings='sonar'`、两侧折射玻璃条 `flutes`）。8 个 variant：`hero`、`hero-center`（居中首页 hero）、`band`、`pricing`、`auth`、`auth-panel`、`panel`、`dawn`。根节点 `aria-hidden`，不含可聚焦元素；父元素必须是层叠上下文（`relative isolate` 或带 z-index 的定位元素） |
| `web/src/components/brand/brand-glow.tsx` | `BrandGlow`：焦点对象背后的光晕，用 `[--glow-inset:…]` 调整大小 |
| `web/src/components/brand/brand-pulse.tsx` | `BrandPulse`：6px 呼吸点，总是与可见文字搭配 |
| `web/src/components/brand/index.ts` | 统一导出 |
| `web/src/features/auth/components/auth-brand-panel.tsx` | 认证页 lg 及以上的品牌面板。根节点是 `aria-hidden='true'`、`data-slot='auth-brand-panel'` 的 `<div>`（纯装饰，不产生 complementary 地标，读屏不会在表单之后朗读首页标语）。hub 圆盘与协议轨道（Chat / Responses / Claude / Gemini）在 `aria-hidden` 的 `data-slot='auth-brand-hub'` 区域内；该区域在文档流中、位于文案之前，是尺寸容器（`@container-size`，`flex-1`），轨道（`data-slot='auth-brand-orbit'`）尺寸为 `min(30vw, 420px, 100cqh - 56px)`，容器高度不超过 255px 时隐藏，所以任何语言、任何视口高度下都不会压到文案；声呐涟漪用 `--sonar-y`（lg `calc(50% - 60px)`、xl `calc(50% - 108px)`）对准 hub 中心。文案（`data-slot='auth-brand-copy'`，`max-w-xl`，说明 `max-w-md`）复用首页既有 key，只用 `<p>`，不增加标题 |

玻璃、渐变文字、发丝线等做成 class 而不是包裹组件：它们装饰的是既有元素（Button、卡片、标题、页头 `<nav>`），包裹组件会在受测试约束的 DOM 之间插入节点（定价卡片网格父节点、标题列表、label / value 兄弟节点）。常用 class：`brand-glass`、`brand-surface`、`brand-bezel`、`brand-terminal`、`brand-hairline`、`brand-beam`、`brand-cta`、`brand-sheen`、`brand-display`、`brand-text-aurora`、`brand-eyebrow`、`brand-chip`、`brand-icon-tile`、`brand-rule`、`brand-connector`、`brand-dots`、`brand-orbit`；Tailwind 颜色 `border-hairline`、`border-hairline-strong`、`bg-glass`、`bg-glass-strong`、`bg-brand-a/…` 与字体 `font-display` 由 `brand.css` 的 `@theme` 注册。

### 改动的既有文件

基础项写完整路径，其余路径相对 `web/src/`。

- **基础**：`web/src/styles/index.css`（3 行 import）、`web/src/components/ui/button.tsx`（`data-variant` / `data-size`）、`web/src/components/config-drawer.tsx`（默认预设色块）、`web/package.json` / `web/bun.lock`（字体依赖）。
- **公共页**：
  - `components/layout/components/public-header.tsx`：滚动后不再收成悬浮胶囊，而是整条 `<header>` 变为全宽玻璃条（`brand-glass` + 底部细线阴影，内容仍是 `max-w-7xl`，导航文字不再被截断，页面内容也不会从胶囊两侧露出），并在本地把 `--glass-bg` 指向 `--glass-bg-strong`（浅色 88%、深色 84% 卡片色；`simple-large` 与高对比度下仍为实色）；激活链接加极光下划线；桌面登录按钮与移动菜单 CTA 用 `brand-cta`；移动菜单遮罩加 `<BrandBackdrop variant='dawn' />`。滚动判定、链接、菜单开关与滚动锁定不变。
  - `components/layout/components/footer.tsx`：只改默认分支（渐变分隔线、底部光晕、文字去掉透明度）；`footerHtml` 分支、`LegalLinks` 不变（`ProjectAttribution` 后来按 §58 删除）。
  - 首页版式（刻意与上游不同）：`features/home/index.tsx` 默认分支的区块顺序改为 Hero → HowItWorks → Features → CTA → Footer（统计在 Hero 内渲染），自定义首页的 iframe / HTML / Markdown 分支与上游一致、不加背景。`hero.tsx` 为居中标题栈（`<BrandBackdrop variant='hero-center' rings='sonar' flutes />`，标题 `text-[clamp(2.5rem,6.2vw,4.75rem)]`），下方是 `.brand-horizon` 光地平线，统计读数（`stats.tsx`，无卡片、细线分隔）与常用应用条放在地平线上；`how-it-works.tsx` 左侧为竖向步骤轨道（`.brand-connector--y` 流光），右侧为 lg 起粘性的 API 终端（原 hero 右栏的终端移到这里，内容与交互不变）；`features.tsx` 左侧粘性标题与 4 项小功能列表，右侧 2×2 等宽功能卡（去掉 bento 跨列）；`cta.tsx` 改为全宽区块，背景上下边缘渐隐。其余：副标题与说明 `break-keep wrap-break-word text-pretty`；CTA 与 hero 按钮行 `flex-wrap`；终端页脚 `flex-wrap`，"stream · sse"不换行并靠右；步骤编号徽标 `bg-primary` 加光晕；功能卡片编号在 DOM 中仍位于标题之前（视觉上靠右）。
- **认证**：
  - `features/auth/auth-layout.tsx` 是全部认证页的唯一入口，DOM 顺序为"首页链接 → 表单卡片 → 品牌面板"（栅格把面板放在视觉左侧；面板 `aria-hidden` 且无可聚焦元素，键盘与读屏只经过表单）；`h-svh` 改为 `min-h-svh`，卡片不加 `overflow-hidden`，375px 下 Turnstile 不被裁切。卡片 `max-w-[480px]`，在 `sm:p-8` 下恢复原 `sm:w-[480px]` 的 416px 文字宽度；卡片内 `<p>` 用零特异性的 `[:where(&_p)]:text-pretty`，以后 `<p>` 上的 `truncate` / `whitespace-nowrap` 仍能覆盖它。lg 起页面背景层只铺右半页（`lg:start-1/2`，起点在品牌面板下面），用 80px 渐显遮罩消除中线接缝，并把 mesh 峰值移到卡片右上角后面（`--mesh-p1` / `--mesh-s1`，mesh 不透明度 100%），让卡片的玻璃有颜色可模糊。
  - 表单文件（登录、注册、忘记 / 重置密码、OTP、`SecureVerificationDialog`、`PasskeyDomainSelector`）均未改，卡片内 44px 输入框与按钮（含重置密码页的 outline 图标复制按钮）和极光提交按钮来自 `brand.css` 的 `[data-slot='auth-card']` 作用域规则；各页标题 h2 在卡片内统一左对齐、使用展示字体，也由该作用域的非分层规则覆盖页面文件里移动端的 `text-center`（页面文件保持上游原样）。
  - `components/oauth-providers.tsx` 只改"Or continue with"分隔线（两段 `aria-hidden` 线 + 文字的 flex 行），并去掉提供方按钮上原有的 `h-11`（保持默认尺寸，由卡片的 44px 控件规则统一高度，任何改 `--spacing` 的预设下都与输入框同高），`components/oauth-callback-screen.tsx` 只改图标底块（`brand-icon-tile`）与加载图标颜色。认证逻辑、顺序、门控与 autocomplete 均未变动。
- **定价与排行榜**：
  - `features/pricing/index.tsx`：外层 `relative isolate` 加 `data-brand-page='pricing'`、`<BrandBackdrop variant='pricing' rings='static' />`；标题 `brand-display brand-text-aurora mx-auto w-fit`（渐变按文字宽度铺开）；模型计数改为带 `BrandPulse` 的 chip；说明 `text-balance`。
  - `components/search-bar.tsx`：48px 高、`rounded-2xl`、玻璃底色；右内边距 `pr-11 sm:pr-16`（⌘K 提示只在 sm 起显示，390px 下占位文字不被截断）。
  - `components/pricing-toolbar.tsx`：框体 `brand-surface rounded-2xl`；4 个 `ToggleGroupItem` 加 `h-8`，与排序按钮同高；"/ 总数"去掉透明度；移动筛选抽屉的 `SheetContent` 加 `data-brand-page='pricing'`（抽屉 portal 到 `body`，需要自带作用域），传给侧栏的 class 加 `bg-none` 去掉光泽。
  - `components/pricing-sidebar.tsx`：框体一个 class 字符串。
  - `components/loading-skeleton.tsx`：头部骨架与新头部同尺寸（标题字号与行高、计数 chip、说明 sm 以下 2 行 / sm 起 1 行、48px 搜索框），侧栏与工具栏占位改为 `brand-surface rounded-2xl`，工具栏占位 `h-8`；按视图模式区分的结构不变。
  - `features/rankings/index.tsx`：背景层 `<BrandBackdrop variant='pricing' />`；加载 / 错误 / 数据三态原为嵌套三元表达式，改为 `if / else` 先赋给 `rankingsContent` 再渲染，分支条件与内容不变；加载骨架与错误框改为 `rounded-2xl`。
  - `features/rankings/components/rankings-hero.tsx`：标题 `brand-display brand-text-aurora w-fit`，激活标签的下划线改为极光渐变加光晕（`role='tab'`、`aria-selected`、`onClick` 不变）。`{models-section,market-share-section,pulse-section}.tsx` 的区块改为 `brand-surface rounded-2xl`。这三个文件与 `{model-leaderboard,growth-text}.tsx` 中共 17 处 `text-muted-foreground/80`（加上 hero 副标题共 18 处）改为不透明的 `text-muted-foreground`。
  - 模型卡片、详情、表格与列定义未改，靠 token 和 `[data-brand-page='pricing']` 作用域钩子着色。计费展示逻辑未动。
- **控制台**：
  - `components/layout/components/section-page-layout.tsx`：`data-slot='section-page-header|title|actions|content|footer'` 钩子；标题 `font-display font-semibold`，前面的渐变短竖线由 CSS 画在 `::before` 上并绝对定位（`ps-[calc(0.5rem+3px)]` 预留位置），块级或 inline-flex 的标题子元素仍能在 `truncate` 的 h2 内截断；页脚分隔线 `border-hairline`；标题容器由 `flex-1` 改为 `flex-auto`，按内容宽度参与换行，约 1024px 宽时右侧操作按钮换到下一行，标题不再被挤成只剩竖线。
  - `components/data-table/layout/data-table-page.tsx`：固定高度卡片视图与移动端列表的滚动容器加 `data-slot='data-table-scroll'`。`brand.css` 用滚动驱动动画（`animation-timeline: scroll(self)`，注册属性 `--brand-scroll-fade`）在列表滚动后给顶部 1.25rem 加渐隐遮罩，卡片在工具栏下方淡出而不是被硬切；静止时布局与点击区域不变，不支持滚动时间线的浏览器保持原样。
  - `components/search.tsx`：顶栏搜索按钮改为玻璃色胶囊，`dark:border-hairline-strong` 用来压过 outline 变体的 `dark:border-input`。
  - `features/dashboard/components/overview/`：`overview-dashboard.tsx`（设置引导背景改为 `<BrandBackdrop variant='panel' />`，展开时带静态环；三个 `CardStaggerItem` 改用 `brand-surface`）、`summary-cards.tsx`（外框 `brand-surface`；余额面板浅色渐变的固定色值改为 `var(--brand-c)`，另加以卡片色为底的深色渐变 `dark:bg-[…]`；余额数字 `font-display tabular-nums`）、`performance-health-panel.tsx`（外框）、`api-info-item.tsx`（路由名 `max-w-full shrink-0 break-keep wrap-break-word`，不被说明挤压，过长时按词换行、始终完整可读；说明与 URL 用 `min-w-0 truncate` 先截断；两者去掉透明度）。
  - `features/dashboard/components/ui/panel-wrapper.tsx`（外框）、`ui/stat-card.tsx`（两处说明去掉透明度）。
  - 数据看板各标签页：`features/dashboard/components/models/{log-stat-cards,performance-overview,consumption-distribution-chart,model-charts}.tsx`、`flow/flow-charts.tsx`、`users/user-charts.tsx` 的外框由 `overflow-hidden rounded-lg border` 改为 `brand-surface overflow-hidden rounded-2xl`（`performance-overview` 的空状态条同样处理），`log-stat-cards` 两处说明去掉透明度。VChart 规格本身是透明背景，未改。
  - 其余由 `brand.css` 的全局钩子完成，不改组件文件：侧栏画布光晕只在 inset 布局生效（`[data-slot='sidebar-wrapper']:has([data-slot='sidebar'][data-variant='inset'])`）；md 及以上内容面板有发丝线、顶部高光、阴影、1px 极光顶边（`--panel-rim`）和顶部 dawn 渐变；768px 以下 dawn 在外壳与内容区上连续绘制（内容区按 `--app-header-height` 偏移）；移动端导航抽屉（`data-mobile='true'`）带画布光晕并保持不透明；激活项光条与页面标题短竖线从 `--tick-from` 渐变到 `--brand-a`；卡片光泽、表头着色、对话框顶部光晕、弹层玻璃。
- **错误页**：`features/errors/{not-found-error,unauthorized-error,forbidden,maintenance-error,general-error}.tsx` 根节点加 `relative isolate` 与 `<BrandBackdrop variant='auth' />`；状态码 `<h1>` 改为 `brand-display brand-text-aurora`，外包 `<div className='relative isolate'>`，以 `<BrandGlow className='[--glow-inset:-35%]' />` 作为第一个子元素。`general-error` 在 `minimal` 模式下不渲染背景、光晕、`relative isolate` 与状态码。按钮与跳转（返回上一页、回到首页、报告问题）不变。
- **为通过 oxlint 的非样式改动**（改动文件按 `.oxlintrc.json` 检查时暴露的既有问题，渲染结果不变）：`footer.tsx` 与 `hero-terminal-demo.tsx` 的列表 key 由下标改为内容（`column.title`、`link.href`、代码行文本、匹配位置；`react/no-array-index-key`）；终端标签按钮加 `type='button'`（`react/button-has-type`，按钮不在表单内）；`rankings/index.tsx` 的嵌套三元改为 `if / else`（`no-nested-ternary`）；`panel-wrapper.tsx` 改为 `import type { ReactNode }`（`typescript/consistent-type-imports`）。

### 作用范围与预设

| 预设 | 外观 |
|---|---|
| 默认（`body` 上无 `data-theme-preset` 属性） | 完整极光配色 + 全部效果，`--radius` 0.75rem，标题与等宽字体为 Geist / Geist Mono；现有默认用户直接看到新外观 |
| 7 个配色预设（forest-whisper、lake-view、lavender-dream、ocean-breeze、rose-garden、sunset-glow、underground） | 配色保持原样；玻璃、发丝线、mesh、涟漪、光晕、按钮质感用预设自己的 `--primary` / `--chart-3` / `--chart-2` 着色；CTA 退化为纯色 primary，渐变文字退化为纯色；呼吸点改用 `--primary`（`--chart-2` 在部分预设的 primary 色 chip 上看不清）；侧栏激活项与页面标题的短竖线为单一色相 |
| `anthropic` | 效果强度 50%，光晕颜色减半（`--glow-color` 25%），控制台无画布光晕、dawn 渐变与面板顶边 |
| `simple-large` | 关闭全部氛围效果：背景层与渐变发丝线隐藏，光晕透明，玻璃（含弹层）改为实色，卡片 hover 沿用 `index.css` 原样（无障碍预设） |

用户轴（圆角、字体、缩放、内容布局）照常覆盖；serif 字体轴同时把 `--font-display` 切为衬线。

### 层叠规则（修改 `brand.css` 前必读）

- `index.css` 中的导入顺序为 `theme.css` → `theme-presets.css` → `brand.css`。`theme.css` 在 `html` 上声明 token（`:root`、`.dark`，特异性均为 0,1,0）；预设在 `body` 上声明（`[data-theme-preset='x']` 0,1,0，`.dark [data-theme-preset='x']` 0,2,0）；用户轴在 `body` 上声明（`[data-theme-font|radius|scale]` 0,1,0）。
- `brand.css` 的 token 分 6 块：

| 块 | 选择器 | 特异性 | 内容 |
|---|---|---|---|
| B1 | `:where(body, body .dark)` | 0 | 所有预设的结构 token（浅色值，夜岛也匹配），含控制台的 `--console-canvas`、`--panel-dawn-image`、`--panel-rim` 与短竖线起始色 `--tick-from` |
| B2 | `:where(html.dark body, body .dark)` | 0 | 结构 token 的深色值（夜岛也匹配），按顺序胜过 B1 |
| B3 | `:where(body:not([data-theme-preset]), body[data-theme-preset='default'])` | 0 | 极光浅色核心：全部 `theme.css` token、品牌色、字体、`--radius`；`--tick-from: var(--brand-c)` 在 `body` 上求值，深色时取 B4 的青色（B2 不声明 `--tick-from`） |
| B4 | `:where(html.dark) :is(<默认 body>)`、`:is(<默认 body>) .dark` | 0,1,1 / 0,2,1 | 极光深色核心 + 默认预设下的夜岛 |
| B5 | `[data-brand-island]` | 0,1,0 | 夜岛文字颜色与 `color-scheme: dark` |
| B6 | `[data-theme-preset='anthropic' \| 'simple-large']` | 0,1,0 | 各预设的效果强度（`--fx`）、`--glow-color`，以及控制台画布 / dawn / 顶边的开关 |

- 不变式（也写在 `brand.css` 文件头）：
  1. B3 可以设 `--radius`、`--font-display`、`--font-mono`，用户轴（0,1,0）仍然胜出。
  2. **B4 不得设** `--radius`、`--font-*`、`--text-*`、`--spacing`、`--max-content-width`，否则会压过用户轴。
  3. **B2 与 B3 不得出现同一属性**：B3 在后、特异性相同，会把浅色值漏进深色模式。
  4. 用 `var()` 推导的 token 要在其输入变化的每一处重新声明（`var()` 在声明它的元素上求值），所以 B3 / B4 重复声明 `--accent`、`--sidebar*`、`--table-*`、`--overview-accent-*`，B1 也匹配 `body .dark`。
  5. 默认预设不写 `data-theme-preset` 属性，`PRESET_DEFAULT_FONT.default` 仍为 `'sans'`；`context/__tests__/theme-preferences.test.tsx` 依赖这两点。
- 效果类与全局钩子都在 `@layer components` 内，调用处的 Tailwind utility 仍然胜出；全局钩子用 `:where()` 保持 0 特异性，品牌 class 与调用处 class 可以覆盖它们。
- **`:root body` 前缀**：CSS `@import` 会被提升，`brand.css` 的未分层规则在源码顺序上排在 `index.css` 自身的未分层规则之前。需要压过 `index.css` 的规则时，必须加 `:root body` 前缀提高特异性，不要靠调整顺序。目前只有卡片 hover 阴影：`index.css` 的选择器为 0,4,0，`brand.css` 写作 `:root body:not([data-theme-preset='simple-large']) …`，特异性 0,5,1（定价页卡片 0,6,1），`simple-large` 因此沿用 `index.css` 的 hover。
- **层内顺序**：认证卡片的按钮规则必须排在全局按钮质感规则之后（特异性相同）；`simple-large` 弹层实色规则排在 `@supports` 弹层玻璃规则之后；`prefers-reduced-transparency` 块必须是全局钩子层的最后一块。
- **贴着内阴影画 1px 线**：卡片与内容面板的 `inset 0 1px 0` 高光会盖住第 0 行，定价卡片顶边与内容面板顶边（`--panel-rim`）都放在 `background-position` 的 `0 1px`。
- `brand.css` 只由主题层维护者修改；各页面通过 `className` 使用 `brand-*` class，不在功能目录里写自定义 CSS。

### 夜岛（night island）

- 首页的 API 终端（位于"工作流程"区块右栏）在浅色、深色模式下都显示为深色"仪表"：外层 div 同时加 `class="dark"` 与 `data-brand-island=""`。`.dark` 是普通类选择器，`theme.css` 的深色 token、所有 `dark:` 变体以及 B2 / B4 都会作用到这棵子树；B5 设置文字颜色与 `color-scheme: dark`。
- 目前只有这一处夜岛。新增夜岛时两个属性必须同时加；在命名预设下夜岛使用 `theme.css` 的经典深色 token。

### 字体依赖

- `@fontsource-variable/geist`、`@fontsource-variable/geist-mono`（`^5.3.0`，OFL-1.1），随构建自托管，不走 CDN；在 `index.css` 中紧随 `@fontsource-variable/lora` 导入。
- 只有默认预设把 `--font-display` / `--font-mono` 指向 Geist / Geist Mono（B3），并带中日韩回退字体；构建产物多出 Geist 系 woff2 文件，按需加载。`font-display` 工具类由 `brand.css` 的非 inline `@theme` 注册，输出 `var(--font-display)`，因此默认预设与 serif 轴的 `body` 级覆盖能生效。

### Button 数据属性

`components/ui/button.tsx` 在 `data-slot='button'` 之后、`{...props}` 之前新增 `data-variant={variant ?? 'default'}` 与 `data-size={size ?? 'default'}`，其他不变。`brand.css` 的按钮质感（默认按钮的高光、阴影、hover 加深 / 提亮）、认证卡片 44px 控件与极光提交按钮都依赖这两个属性。副作用排查：既有选择器中只有 ItemGroup 的 `has-data-[size=sm]` / `has-data-[size=xs]` 间距规则可能匹配 Button，它只在 API Keys 页"API 地址"弹层中使用，那里的 item 为 `xs`，间距不变；没有 JavaScript 读取这两个属性。

### 无障碍与降级

- 所有装饰层 `aria-hidden`、`pointer-events: none`，不新增 i18n key。
- 动效全部受 `prefers-reduced-motion: no-preference` 门控；漂移 mesh 与声呐涟漪还要求视口 ≥ 768px。减少动态效果时没有漂移、声呐、光束、渐变平移、呼吸点、连接线流光与轨道旋转，光束改为静态渐变；静态渐变字按 140% 宽显示完整的三段色，只有 `--flow` 动画时用 220%。动画只用 transform / opacity / scale / rotate / translate（光束与 hero 渐变文字平移除外），装饰层不用 `filter: blur()`，`.brand-backdrop` 带 `contain: layout paint style`。
- 浅色下紧贴渐变展示字的光晕（`.brand-glow:has(+ .brand-text-aurora)`，即错误页状态码）核心降到 30%：渐变字最浅一档的对比度为 3.27:1，核心 40% 时只有 2.86:1，低于大字 3:1。其余光晕（首页、统计条、步骤、认证 hub）核心 40%；深色光晕不变。
- 两侧玻璃条在竖向与朝内容方向两个遮罩相交后渐隐，不留硬边；`[dir='rtl']` 下朝内方向随之翻转。折射只用 `blur(6px)`。
- `prefers-reduced-transparency`：玻璃与弹层改为实色，玻璃条隐藏。`prefers-contrast: more`：发丝线加深，玻璃改实色，渐变文字改为前景色。`forced-colors`：隐藏装饰层（背景层、光晕、点阵、连接线、发丝线、光束、光泽），玻璃 / 卡面 / 终端加实线边框，渐变文字用 `CanvasText`。打印时隐藏背景层、光晕与点阵。不支持 `background-clip: text` 时渐变文字退化为纯色。

### 兼容性

- 不涉及后端、接口、数据库与 i18n 文件。
- 默认预设用户的外观会变化（配色、圆角、标题与等宽字体）；选择命名预设的用户配色不变，只多出结构效果；`simple-large` 关闭全部氛围效果，是最接近原有观感的选择。
- 与上游同步时，`brand.css` 与 `components/brand/` 是 fork 独有文件，不会冲突；§19.2 列出的页面文件如果上游改了 class 或结构，先采纳上游版本，再按本节规则把 `brand-*` class、装饰层与 `data-slot` 钩子补回。`button.tsx` 的两个属性是 CSS 契约，合并时不能丢。

### 测试

- `web/src/components/brand/__tests__/brand-backdrop.test.tsx`：7 个 variant 的根节点都是 `aria-hidden`、`data-brand-backdrop` 与 variant 一致、无可聚焦子元素；`rings='sonar'` 渲染 3 个环、`rings='static'` 渲染一个 `.brand-rings`、默认无环；`flutes` 渲染 2 条、`'refract'` 加 `brand-flutes--refract`、默认无。
- `web/src/components/ui/__tests__/button-attributes.test.tsx`：`data-variant` / `data-size` 默认为 `default`，反映 `variant='outline' size='sm'`，`render={<a href='/x' />}` 时仍然存在且 role 保持 `button`。
- `web/src/components/layout/components/__tests__/section-page-layout.test.tsx`：5 个 `data-slot` 钩子各出现一次；只有一个标题且位于标题钩子上；标题含块级子元素时短竖线不占标题文档流；未传送内容时页脚容器为空，`PageFooterPortal` 传送内容后可见；只有传入 Actions 时才渲染操作区。
- `web/src/components/layout/components/__tests__/public-header.test.tsx`：桌面导航链接的目标；只有当前路径的链接处于激活态；未登录时登录按钮指向 `/sign-in`；滚动后胶囊使用 `[--glass-bg:var(--glass-bg-strong)]`；汉堡按钮（"Toggle navigation menu"）打开可交互的遮罩并锁定页面滚动；未登录时移动菜单 CTA 指向 `/sign-in`，点击后关闭菜单、解除滚动锁定；遮罩里的背景层 `aria-hidden`。
- `web/src/components/layout/components/__tests__/footer.test.tsx`：默认页脚的项目署名链接在新窗口打开；按状态开关显示或隐藏用户协议与隐私政策链接。
- `web/src/features/home/__tests__/landing.test.tsx`：未登录时 hero 与 CTA 的"Get Started"指向 `/sign-up`、"View Pricing"指向 `/pricing`；`docs_link` 以 `http` 开头时渲染新窗口外链，否则渲染路由链接；登录后"Go to Dashboard"指向 `/dashboard` 且 CTA 区不渲染；hero（`hero-center`）与 CTA 背景层 `aria-hidden`；终端有 4 个协议标签，点击后切换接口路径。布局回归：hero 标题栈居中，统计读数与 `aria-hidden` 的光地平线在 hero 区块内；终端与三个步骤同在"工作流程"区块；副标题带 `break-keep wrap-break-word`；CTA 按钮行 `flex-wrap`；终端页脚 `flex-wrap`、"stream · sse"不换行；统计标签 `font-sans`；步骤与小功能说明 `break-keep wrap-break-word text-pretty`；功能卡片编号在阅读顺序上位于标题之前。
- `web/src/features/auth/__tests__/auth-layout.test.tsx`：子内容渲染在 `[data-slot='auth-card']` 内；首页链接 `href='/'` 且包含站点名，Logo 的 alt 为"Logo"；加载中显示骨架；品牌面板（`[data-slot='auth-brand-panel']`）在 DOM 中位于卡片之后，不含标题，根节点带 `hidden` 与 `lg:flex`；面板根节点 `aria-hidden`、无可聚焦子元素、页面没有 complementary 地标；卡片 `max-w-[480px]` 且 `<p>` 用 `text-pretty`；所有背景层 `aria-hidden`。
- `web/src/features/auth/__tests__/oauth-providers.test.tsx`：无提供方时不渲染；启用 GitHub 时显示"Or continue with"，需要同意条款而未勾选时按钮禁用；提供方按钮是默认尺寸的 outline 按钮、不带 `h-11`，由卡片的 44px 规则定高。
- `web/src/features/auth/__tests__/auth-brand-panel.test.tsx`：hub 是位于文案之前、在文档流中的尺寸容器（不是绝对定位）；空间过矮时隐藏轨道；文案 `max-w-xl`、说明 `max-w-md`；说明的中日韩换行 class。
- `web/src/features/pricing/__tests__/search-bar.test.tsx`：Ctrl+K / Meta+K 聚焦、Escape 失焦、输入经 `onChange` 上报、空值时显示快捷键提示而非清除按钮、宽右内边距只从 sm 起生效、有值时清除按钮清空。
- `web/src/features/pricing/__tests__/loading-skeleton.test.tsx`：搜索框占位与真实搜索框同高同圆角；区域 `aria-busy`，卡片视图 6 个卡片占位，表格视图显示行占位。
- `web/src/features/pricing/__tests__/pricing-header.test.tsx`：加载中显示 `aria-busy` 骨架而非头部；标题 `w-fit`、说明 `text-balance`。
- `web/src/features/pricing/__tests__/pricing-controls.test.tsx`（既有文件，新增 2 个用例）：Standard / Recharge / `/1M` / `/1K` 与排序按钮都是 `h-8`；移动筛选抽屉带 `data-brand-page='pricing'`，其中的侧栏为 `bg-transparent bg-none shadow-none`。
- `web/src/features/rankings/__tests__/rankings-states.test.tsx`：在 TanStack 内存路由的 `/rankings` 下渲染真实的 `<Rankings />`，只 mock `api.get` 并替换 VChart；覆盖加载（3 个占位，无数据、无错误）、业务失败（显示"Unable to load rankings"与服务端原因）、有数据（Top Models、Market Share、上升 / 下降标题与模型链接）三态，锁定 `rankings/index.tsx` 的 `if / else` 改写。
- `web/src/features/rankings/__tests__/rankings-hero.test.tsx`：只有当前周期标签 `aria-selected`，点击其他标签上报新周期；标题 `w-fit`。
- `web/src/features/errors/__tests__/status-heading.test.tsx`：401 / 403 / 404 / 500 / 503 页各只有一个 h1 且内容为状态码，光晕只有一个且 `aria-hidden`；`general-error` 的 `minimal` 模式没有 h1、光晕与背景层。
- `web/src/features/dashboard/components/overview/__tests__/api-info-item-layout.test.tsx`：路由名 `shrink-0 max-w-full break-keep`、不截断，不被长说明挤压；说明、所在行与 URL 用 `min-w-0` / `truncate` 吸收溢出。
- 改动主题层后需要一并运行的既有用例（设计稿 §10）：`context/__tests__/theme-preferences.test.tsx`、`components/ui/__tests__/dialog-layout.test.tsx`、`features/dashboard/components/overview/__tests__/setup-guide.test.tsx`、`features/system-update/__tests__/update-checking.test.tsx`、`features/security/__tests__/page.test.tsx`、`features/pricing/__tests__/`、`features/performance-metrics/__tests__/summary.test.tsx`、`components/data-table/`、`features/auth/`（含 `passkey`、`otp`、`secure-verification` 的既有用例）、`hooks/__tests__/sidebar-config.test.tsx`、`features/channels/components/__tests__/table-refresh.test.tsx`、`components/__tests__/live-rpm.test.tsx`，以及 `features/keys/`、`features/usage-logs/`、`features/models/` 的列表用例；最后跑一次全量 `bun run test`。
- vitest 不处理 CSS，视觉效果需要人工检查，见 §20 测试缺口。

### 后续（本次未做）

- 图表（VChart）换成极光配色：需要改 `features/dashboard/lib/charts.ts`，并有意更新 `charts.test.ts`。
- 可选的 `classic` 预设（需要在 7 种语言中新增 `preset.classic`）、玻璃 toast（`ui/sonner.tsx`）、指针聚光效果、`<html lang>` 联动的中日韩字距。
- 控制台页面内使用真玻璃：要让 `lib/motion.ts` 的 `MOTION_VARIANTS.pageEnter` 动画结束后清除 `filter`（例如 `transitionEnd: { filter: 'none' }`），`AnimatedOutlet` 才不再是 backdrop root；`PageTransition` 共用该变体，会一并受影响。

---

## 23. 定时清理服务器日志文件

### 背景

上游在「设置 → 运维 → 日志维护 → 服务器日志管理」只提供手动清理日志文件（`DELETE /api/performance/logs`，按「保留最近 N 个文件 / 最近 N 天」）。本功能增加定时清理：管理员设定执行时间，到点按与手动清理相同的规则自动删除。

### 配置

在同一区块打开「定时清理日志文件」，然后设置：

| 字段（option key） | 取值 | 默认 |
|---|---|---|
| `log_file_cleanup_setting.enabled` | 开 / 关 | 关 |
| `log_file_cleanup_setting.frequency` | `daily` 每天 / `weekly` 每周 / `monthly` 每月 | `daily` |
| `log_file_cleanup_setting.weekday` | 每周时的星期（0 = 周日 … 6 = 周六） | 1 |
| `log_file_cleanup_setting.month_day` | 每月时的日期（1–28，保证每个月都有这一天） | 1 |
| `log_file_cleanup_setting.time` | 执行时间 `HH:MM`（24 小时制，服务器时区） | `03:00` |
| `log_file_cleanup_setting.mode` | `by_count` 保留最近 N 个文件 / `by_days` 保留最近 N 天 | `by_days` |
| `log_file_cleanup_setting.value` | N（≥ 1） | 30 |

保存走页面顶部的「保存日志设置」，只提交改动过的字段。服务端在 `controller/option.go` 校验每个字段（非法时间、模式、数值会被拒绝）。

### 实现

- `setting/log_file_cleanup_setting/config.go`：配置注册（`config.GlobalConfig`，随 options 表在各节点同步）、`ValidateOption`、`NextRun`（按服务器本地时区计算下一次执行时间，已过的时间点顺延到下一个周期）。
- `service/log_file_cleanup.go`：
  - `ListServerLogFiles` / `CleanupServerLogFiles`：从 `controller/performance.go` 原样移入的列表与删除逻辑（只处理 `oneapi-*.log`，按文件名倒序视为最新在前，**始终跳过当前正在写入的日志文件**），手动与定时清理共用，并用互斥锁串行执行。
  - `StartLogFileCleanupScheduler`：每 30 秒检查一次；设置变化时从当前时间重新规划，到点执行一次后规划下一次。进程停机期间错过的时间点不补跑。
  - 每个节点（master 与 slave）都运行，清理各自 `--log-dir` 下的文件；未配置日志目录时不执行。
- `GET /api/performance/logs/schedule`（`RootAuth`，访问令牌 scope `ops:read`）：返回本节点的时区名称、UTC 偏移、下一次执行时间与上一次执行结果（删除数量、释放空间、错误）。上一次结果只保存在进程内存中，重启后清空。
- 每次执行写一条系统日志：`scheduled log file cleanup (by_days=30): deleted N, freed M bytes`。
- 前端：上游 rc.44 把日志维护页拆成「日志记录」「日志搜索与导出」「历史日志清理」「服务器日志管理」4 个模块。定时清理字段仍属于页面表单（`log-settings-section.tsx` 的 `log_file_cleanup_setting`，由「保存日志设置」保存），通过上游 `ServerLogFiles` 新增的 `renderSchedule` 插槽显示在服务器日志模块的手动清理下方。`scheduleDefaults` 可省略，省略时用后端默认值（`DEFAULT_LOG_FILE_CLEANUP_SCHEDULE`），上游自己的测试不用传。

### 测试

- `service/log_file_cleanup_test.go`：`NextRun` 的每日 / 每周 / 每月 / 已过时间 / 关闭 / 非法值表格测试；`ValidateOption`；按数量、按天数清理；当前写入中的日志文件不会被删；定时执行后状态里记录上一次结果并把下一次顺延到明天。
- `web/src/features/system-settings/maintenance/__tests__/log-file-cleanup-schedule.test.tsx`（「时间」字段在服务器日志模块内查找，因为历史日志清理的日期时间选择器也有「时间」输入框）：关闭时只显示开关、打开后出现时间等字段且只保存改动的 key；每周显示星期、每月显示日期；非法时间阻止保存；显示服务器时区、下次执行与上次结果。
- 本地端到端（`scratchpad/logclean_e2e.py`，17 项）：非法值被拒绝；设定两分钟后执行，到点删除 45 天前的文件、保留 2 天内的文件，状态接口记录结果且下一次顺延一天；手动清理接口响应结构不变。

### 已知限制

- 执行时间按**服务器时区**解释。Docker 镜像默认是 UTC，需要按本地时间执行时请为容器设置 `TZ`。页面会显示服务器时区与 UTC 偏移。
- 多节点部署时，状态接口与页面显示的是处理该请求的节点的状态。
- 保存定时规则时没有二次确认，服务端只要求保留数量 / 天数 ≥ 1。规则设得过小（例如保留 1 天）时，每次到点都会自动删除几乎全部历史日志，且不可恢复。
- 多个节点共用同一个日志目录时，每个节点只跳过自己正在写入的文件。按「保留最近 N 个文件」且 N 较小时，可能删掉其他节点正在写入的文件（该节点继续写入已删除的文件，日志不可见，空间要等它换新文件才释放）；多个节点同时执行时，后执行的节点会把已被删除的文件记为失败。上游手动清理同样存在此问题，建议每个节点使用独立的日志目录。
- 日志文件每写满约一百万行才换新文件，正在写入的文件不会被删除。访问量小的实例上，定时清理可能无法明显减少磁盘占用；本功能不按总大小清理。
- 7 项设置逐项保存，中途失败会只保存一部分。其他节点在 `SYNC_FREQUENCY`（默认 60 秒）内同步新设置，执行时间设得离当前太近时，其他节点可能从下一个周期才开始执行。停机期间错过的执行不补跑。
- 未测试：多节点与共享日志目录、Docker 中设置 `TZ`、MySQL / PostgreSQL（只新增 options 行，不改表结构）、夏令时切换。

## 24. 渠道「出错一律重试」开关

### 背景

重试规则是全局的：状态码规则、"永不重试"的状态码 / 错误码、400 关键词规则（§3）以及上游标记的"不可重试"错误。有些上游经常返回本该可重试、却落在这些规则之外的错误（例如用 400 表示临时故障），全局放宽又会影响所有渠道。本功能给单个渠道加一个开关：这个渠道的请求出现任何报错都重试。

### 配置

渠道编辑抽屉 →「其他」→「渠道额外设置」卡片中的「出错一律重试」开关，保存在 `channel_extend.force_retry`（§2.1）。改动属于 `extend_config` 变化，按敏感变更处理，需要 `authz.ChannelSensitiveWrite` 权限。关闭时整行与其他字段一起按 `IsZero()` 规则清理。

### 行为

`service/relay_error.go` `DecideRelayRetry` 在固定渠道、严格会话与 `channel_error` 判断之后，读取请求上下文中**刚失败的那个渠道**的 `ChannelExtendSettings`（`constant.ContextKeyChannelExtendSetting`）。开关打开时跳过以下规则直接重试，决策原因记为 `channel_force_retry`、来源 `channel`：

- 状态码重试规则与"永不重试"的状态码 / 错误码（例如 504）；
- 400 关键词规则（§3）；
- 上游或本地标记为"不可重试"的错误（`ErrOptionWithSkipRetry`）。

以下情况即使开关打开也不重试：

| 情况 | 决策原因 | 原因 |
|---|---|---|
| 全局重试次数用完（`RetryTimes` 为 0 时始终如此） | `attempt_budget_exhausted` | 防止无限重试 |
| 已向客户端输出内容（`c.Writer.Written()`） | `response_started` | 再重试会把两次响应拼在一起 |
| 客户端已断开（请求 context 已取消） | `client_gone` | 重试只会白白消耗上游 |
| 固定渠道（单次尝试）/ 严格会话 | `pinned_channel` / `strict_session` | 用户或管理员明确要求不换渠道 |
| 内容违规（违规扣费错误码，含 CSAM 标记） | 交给常规规则（`non_retryable_error`） | 违规扣费按最后一次错误计算，换渠道成功会绕过扣费；违规内容也不应转发给更多上游 |

"这个渠道"只看失败的那一次：A（开）失败后重试到 B（关），B 再失败按 B 的常规规则判断。异步任务提交走 `decideTaskRetry`，不受开关影响（上游可能已收费或已开始生成）。Responses WebSocket 的连接已被接管，`Written()` 为真，开关在该路径上不生效。

`controller/relay.go`：上一次重试由本开关触发、而下一次换不到渠道时（避开失败渠道 §4 开启后候选耗尽，或没有其他可用渠道），返回上一次的真实上游错误，而不是 §4 配置的耗尽状态码 / 文案或"无可用渠道"。其他情况的耗尽行为不变。

请求策略日志（设置 → 请求策略）显示新的决策原因：渠道设置出错一律重试 / 响应已开始输出 / 客户端已断开。

计费：不改动预扣、结算、退款代码。重试复用同一次预扣，只有成功的那次结算，最终失败统一退款（`RefundFailedRequestBilling`），违规扣费仍按最后一次错误判断。

### 测试

- `service/relay_error_test.go` `TestDecideRelayRetryReasons`：开关打开时 400 / 504 / 不可重试错误都重试；重试次数用完、已开始输出、客户端断开、固定渠道时停止；内容违规不重试。
- `model/channel_extend_test.go` `TestUpsertChannelExtendPersistsForceRetry`：只开启此开关的行完整往返，关闭后整行删除，重复 AutoMigrate 不报错（SQLite）。
- `relaykit/dto/channel_extend_settings_test.go`：`IsZero` 不把只开了此开关的设置当作全零。
- `web/src/features/channels/lib/__tests__/channel-extend-switches.test.ts`（原 `channel-force-retry.test.ts`，§31 起两个开关共用）：提交时带上 `force_retry`（关闭时发 `false` 以便清除），回填已保存的开关，开启后「渠道额外设置」标记为已配置。
- 本地端到端（`scratchpad/feat_e2e.py force`，7 项，另跑 `fork_e2e.py` 38 项回归）：不开开关时普通 400 不重试；开启后 400 换到下一个渠道并成功；渠道详情返回 `force_retry`；避开失败渠道开启时唯一渠道失败后返回真实的上游 400 而不是 429；避开失败渠道关闭时同一渠道按全局次数重试 3 次；`RetryTimes=0` 时只请求一次；关闭开关后设置被清除。

### 已知限制

- 参数错误、上下文超长这类用户自身原因的错误在任何渠道都会失败，开关会让用户多等几轮，并把同一个错误请求发给更多渠道；这些渠道也会各记一次失败（是否触发自动禁用仍按各自规则）。
- 最坏耗时约为（`RetryTimes` + 1）× 渠道超时，错误日志与上游请求量随之放大。上游对失败请求收费（例如超时后其实已生成）时，重复调用的成本由站点承担，用户只为成功的那次付费。
- 多 key 渠道不进入避开失败渠道的排除集合（§4），开启开关后可能在同一渠道上换 key 重试。
- MySQL / PostgreSQL 上 `force_retry` 新列的迁移尚未实机验证（本机没有实例）；部署前需确认 AutoMigrate 新增该列且重复启动不会重复 ALTER。

## 25. 分组可用模型一览

### 背景

用户只能在新建密钥时从分组下拉里猜每个分组能用哪些模型；上游的 `GET /api/user/models?group=` 一次只查一个分组，定价页又可能被管理员在导航设置里隐藏。本功能在 API 密钥页集中展示用户可用的每个分组及其可调用的全部模型。

### 接口

`GET /api/user/self/group-models`（`UserAuth`，访问令牌 scope `profile:read`），实现在 fork 新文件 `controller/group_models.go`，不改上游的 `controller/group.go` / `controller/user.go`：

- 分组口径与 `GET /api/user/self/groups` 相同：分组倍率表中、且属于该用户可用分组（含特殊可用分组规则）的分组，按名称排序；可用分组包含 `auto` 时追加在最后，`auto_groups` 给出它按顺序尝试的分组（`service.GetUserAutoGroup`），模型为这些分组的并集。
- 每个分组返回 `group`、`desc`、`ratio`（用户在该分组的实际倍率，含分组间倍率；auto 为字符串 `"auto"`）与排好序的 `models`。
- 模型口径与 `/v1/models` 相同：来自已启用的能力（`service.GetGroupsEnabledModels`）；未开启自用模式且用户没有"接受未定价模型"设置时，隐藏没有价格配置的模型（`helper.HasModelBillingConfig`），这类模型调用时本来就会被拒绝。
- 只返回该用户可用的分组，不暴露渠道名、渠道数量或其他分组；返回的模型名与 `/api/user/models` 已暴露的范围相同。

### 前端

- API 密钥页标题栏新增「分组与模型」按钮，打开右侧抽屉（`web/src/features/keys/components/group-models-sheet.tsx`）：搜索框按模型名过滤（不区分大小写）；分组筛选（全部 / 单个分组，显示模型数量）；每个分组显示分组标签与倍率、模型数、描述、auto 的尝试顺序；每个模型是一个可复制的按钮，另有「全部复制」（逗号分隔，可直接粘贴到密钥的模型限制）。
- 新建 / 编辑密钥抽屉的分组选择框下方显示「此分组可用模型：N 个」，点击打开同一抽屉并定位到该分组；未选择分组时显示「按分组查看可用模型」。
- 数据由 `web/src/features/keys/hooks/use-user-group-models.ts` 拉取，缓存 60 秒，抽屉与分组提示共用。

### 测试

- `controller/model_list_test.go` `TestGetUserGroupModelsListsEachUsableGroup`：不可用分组不返回；禁用能力与未定价模型被隐藏；倍率与描述正确；auto 按配置顺序合并分组；自用模式下显示未定价模型。
- `web/src/features/keys/components/__tests__/group-models-sheet.test.tsx`：列出每个分组、模型数与 auto 顺序；按分组筛选；打开时定位到指定分组、未知分组回退到全部；搜索跨分组过滤与无结果空状态；全部复制为逗号分隔；分组提示显示数量并打开到该分组；未选分组时的入口。
- 本地端到端（`scratchpad/feat_e2e.py groups`，5 项）：普通用户看到 default / vip 及其模型；禁用渠道的模型不出现；倍率与描述；关闭自用模式后隐藏未定价模型；未登录请求被拒绝。浏览器截图检查了桌面、手机宽度与中文界面。

### 已知限制

- 列出的模型不代表一定能调通：渠道的可用时段（§16）、RPM/TPM 上限（§8）、额度上限（§15）、输入 token 边界（§10）都只在请求时判断，抽屉里不显示这些实时状态。
- auto 分组展示的是全局 auto 顺序；密钥自定义的 auto 顺序（§13）不在这里体现，分组提示里的数量也按全局顺序计算。
- 不显示价格，价格仍以定价页为准。
- 每次请求按分组各查一次能力表（与 `/api/user/models` 相同），分组很多时有少量数据库查询；前端缓存 60 秒。

## 26. root 管理用户的 API 密钥

### 背景

上游的 API 密钥接口（`/api/token`）只作用于登录用户自己的密钥，管理员无法替用户查看、新增、修改或删除密钥。本功能让 **root（超级管理员）** 在用户管理里管理任一用户的密钥。普通管理员不可用。

### 接口

全部在 `/api/user/:id/tokens` 下，`RootAuth` + `DisableCache`，访问令牌（PAT）一律不可调用（`accessTokenSessionRule`，只接受浏览器登录会话）。实现在 fork 新文件 `controller/admin_token.go`。

| 方法与路径 | 作用 |
|---|---|
| `GET /api/user/:id/tokens?p=&size=&keyword=&token=` | 列出该用户的密钥（脱敏），带 keyword / token 时按搜索 |
| `GET /api/user/:id/tokens/:token_id` | 读取单个密钥（脱敏） |
| `GET /api/user/:id/tokens/groups` | 该用户可绑定的分组（与 `/api/user/self/groups` 同结构） |
| `GET /api/user/:id/tokens/auto-groups` | 该用户的全局 auto 顺序与上限 |
| `GET /api/user/:id/tokens/models` | 该用户可调用的模型（供模型限制选择） |
| `POST /api/user/:id/tokens` | 为该用户新建密钥 |
| `PUT /api/user/:id/tokens`（可带 `?status_only=true`） | 修改该用户的密钥 / 只改状态 |
| `DELETE /api/user/:id/tokens/:token_id` | 删除该用户的密钥 |
| `POST /api/user/:id/tokens/:token_id/key` | 查看完整密钥：需要二次验证，另加 `CriticalRateLimit` |

关键点：

- **新增与修改走同一套校验**：`controller/token.go` 的 `AddToken` / `UpdateToken` 拆成 `addTokenFor(c, userId)` / `updateTokenFor(c, userId)`，自助接口与 root 接口共用（数量上限、额度上限、过期时间、备用分组 / auto 分组校验、状态启用条件等完全一致）。
- **分组按密钥归属用户校验**：`adminTokenOwner` 把请求上下文里的用户分组（`ContextKeyUserGroup` 与 `group`）换成被管理用户的分组，`getTokenRequestUserGroup` 因此按归属用户判断备用分组 / auto 分组是否可选，root 不能给用户绑定其无权使用的分组。用户分组为空时按 `default`，绝不回落到 root 自己的分组。
- **只能操作该用户自己的密钥**：读取、删除、查看都用 `GetTokenByIds(token_id, :id)`；修改走 `updateTokenFor` 同样按 (id, 归属用户) 查找。把别人的密钥 id 放到这个用户的路径下会返回"记录不存在"。
- **查看完整密钥需要二次验证**：新增 scope `admin.user.token.read`，上下文为 `{user_id, token_id}`，证明绑定到这一个用户的这一个密钥、一次性使用；只有 root 能申请（`GetVerificationRequirements`）；验证方式与其他 `admin.user.*` 操作相同（已绑定 2FA / Passkey 时用它们，否则用密码）；PAT 不能申请该证明（`accessTokenVerificationScopes` 映射为空）。
- 修改与删除即时生效：沿用 `Token.Update` / `Token.Delete` 的缓存失效。

### 审计与通知

- 成功的新建 / 修改 / 改状态 / 删除 / 查看各写一条管理审计（`user.token_create` / `user.token_update` / `user.token_status_update` / `user.token_delete` / `user.token_key_view`），记录在操作者名下，参数含密钥 id、名称、`target_user_id`、`target_username`，查看时另含 `verification_method`；**不记录密钥值与证明**。失败的写操作由 `RootAuth` 的兜底审计记录（显示为通用的"方法 + 路由"）。
- 上游规定 root 的审计记录对非 root 不可见，所以不会在用户的审计日志里出现。改为在**被管理用户的使用日志**里写一条系统日志（`LogTypeSystem`），例如"管理员查看了你的 API 密钥 xxx"，不含管理员身份和密钥值。root 操作自己的密钥时不写这条通知。

### 前端

- 用户管理表格的行菜单新增「管理 API 密钥」（只有 root 可见），跳转到 `/users/$userId/keys`。该路由在前端也只允许 root 进入（`beforeLoad`），服务端仍以 `RootAuth` 为准。
- 页面直接复用 API 密钥页的全部组件，通过 `web/src/features/keys/hooks/use-api-key-owner.ts` 的归属用户上下文切换到 root 接口：标题「{用户名} 的 API 密钥」，面包屑「用户 › 用户名」；只保留「创建 API 密钥」按钮（API 地址、分组与模型属于登录用户自己）；没有多选与批量操作；行菜单去掉 CC Switch 与聊天（它们会配置 root 自己的客户端），「查看日志」保留（§62）；密钥抽屉的分组、auto 顺序、模型列表都取被管理用户的数据。
- 复制 / 显示完整密钥时先弹出二次验证（「验证后查看此 API 密钥」），验证成功后带 `X-Security-Proof` 请求，取消验证则不发请求。同一页面内已查看过的密钥会缓存，不再重复验证。
- `ApiKeysTable` 改为由页面传入 URL 状态（`search` / `navigate`），自助页与 root 页各自使用自己的路由；搜索参数 schema 抽到 `web/src/features/keys/lib/api-key-search.ts`，两个路由共用。

### OWASP 对照（ASVS 5.0.0）

| 要求 | 实现 |
|---|---|
| V8.2.1 功能级授权 | 所有接口 `RootAuth`，在服务端判断；前端路由守卫与菜单可见性只是辅助 |
| V8.2.2 数据级授权（防 IDOR / BOLA） | 每次按 (token_id, 用户 id) 查找；分组校验按归属用户 |
| V8.3.1 在可信服务层执行授权 | 授权与分组校验都在 Go 服务端 |
| V7.5.3 敏感操作前的额外验证 | 查看完整密钥需要 `admin.user.token.read` 证明，绑定用户与密钥、一次性 |
| V16.2.5 / V16.3.2 敏感数据不入日志、记录授权失败 | 审计与通知不含密钥与证明；失败的写操作由兜底审计记录 |
| 会话管理 Cheat Sheet：含机密的响应 `Cache-Control: no-store` | 整组路由挂 `DisableCache` |
| Authentication Cheat Sheet：通知用户可疑 / 敏感操作 | 被管理用户的使用日志里有每次操作的系统通知 |

未覆盖：没有对 root 权限本身做多层保护（V8.4.2 的设备 / 风险评估）；非 root 角色调用这些接口被 `RootAuth` 拒绝时是否留痕，沿用上游 `RootAuth` 的现有行为，本功能未额外记录。

### 测试

- `controller/admin_token_test.go`：新建的密钥归属被管理用户并写入操作者审计与用户通知；备用分组按被管理用户校验（root 自己可用的分组被拒绝）；列表只含该用户的密钥且脱敏；别人的密钥不能经由该用户路径读取 / 修改 / 删除；修改与删除生效；无证明返回 `SECURITY_PROOF_REQUIRED`，绑定其他密钥的证明返回 `SECURITY_PROOF_CONTEXT_MISMATCH`，正确证明返回密钥且审计不含密钥与证明，重复使用返回 `SECURITY_PROOF_CONSUMED`；只有 root 能申请证明；缺少 token_id 的上下文被拒绝；PAT 不能申请证明，也不能调用路由（`AUTH_SESSION_REQUIRED`）。
- `web/src/features/keys/components/__tests__/api-key-owner.test.tsx`：root 页从 root 接口取列表、没有多选与自助按钮；改状态走 root 接口；查看密钥前申请绑定 `{user_id, token_id}` 的证明并带 `X-Security-Proof`、不出现 CC Switch；取消验证不请求密钥。
- `web/src/features/users/components/__tests__/api-key-management.test.tsx`：root 在行菜单看到「管理 API 密钥」并跳转到 `/users/2/keys`；管理员看不到。
- `web/src/features/usage-logs/audit/__tests__/details.test.tsx`：`user.token_key_view` 的中文摘要。
- 本地端到端（`scratchpad/feat_e2e.py admintokens`，13 项）：root 新建、列表脱敏、无验证被拒、带证明可查看、证明不可重用、密钥可用于该用户的请求、禁用后请求失败、修改、普通用户不能调用 root 接口、删除、用户日志收到每条通知且不含密钥与管理员身份、root 审计含全部 5 种操作且不含密钥与证明。浏览器截图检查了用户行菜单、root 密钥页、验证弹窗与新建抽屉。

### 已知限制

- root 账号本身是单点：能看到任何用户的完整密钥，root 失守即全部用户密钥失守。二次验证、审计、限流只能降低风险。
- 用查看到的密钥发起的调用记在用户名下，使用日志无法区分是用户还是 root 发起的。
- 没有批量查看 / 批量删除，也没有"代用户重置密钥"（可删除后新建）。
- 用户看到的通知不含管理员身份；需要追查是谁时由 root 查看审计日志。
- 自助 `AddToken` 对单分组密钥本来就不校验主分组是否可用（请求时由鉴权拒绝），root 接口与之一致。

## 27. 跨站复制渠道完整配置

### 背景

在几个 new-api 站点之间搬运渠道时，原来只能逐个字段手抄，密钥还要先单独查看。本功能在渠道行菜单加「复制完整配置」，把一个渠道的全部配置（含密钥）复制成一段 JSON；到另一个站点用「粘贴渠道」打开预填好的新建表单，检查后保存。两个站点之间不直接通信，不需要跨站令牌。

### 接口

`POST /api/channel/:id/config`：返回渠道的完整配置，包括密钥与 `extend_config`。`RootAuth` + `CriticalRateLimit` + `DisableCache`，访问令牌（PAT）不可调用（`accessTokenSessionRule`）。处理函数是 `controller/channel.go` 的 `GetChannelConfig`。

- **需要 `channel.config.copy` 证明**：新增 scope，上下文 `{channel_id}`（与 `channel.key.read` 同结构；scope 不同，两种证明不能互用）；只有 root 能申请；**只接受 2FA**（TOTP 或备用码），Passkey 与密码都不能代替，未开启 2FA 时申请返回 `TWOFA_NOT_ENABLED`；PAT 不能申请（`accessTokenVerificationScopes` 映射为空）；一次性使用。
- `middleware.SecureVerificationRequired` 增加 scope 参数，查看密钥（`channel.key.read`）与复制配置共用。证明签发后 2FA 被关闭时，消费证明返回 `SECURITY_PROOF_METHOD_MISMATCH`（此前这种情况会落到 500）。
- 审计：成功后写一条 `channel.config_copy`（渠道 id、名称），不含密钥与证明。

### 复制的内容

格式为 `{"_type":"newapi_channel_config","version":1,"channel":{…}}`，由前端 `web/src/features/channels/lib/channel-config-transfer.ts` 生成和解析。

- 带上：类型、名称、密钥、组织、测试模型、权重、Base URL、other、模型、分组、模型映射、状态码映射、优先级、自动禁用、标签、备注、setting、参数 / 请求头覆盖、settings、多 Key 信息（是否多 Key、数量、轮询 / 随机）、扩展配置（超时、RPM/TPM、额度上限、可用时段、出错一律重试等）。
- 不带：ID、状态、创建 / 测试时间、响应时间、余额、已用额度、每个 Key 的启用状态与轮询位置。
- 接口返回的是 Go 原始模型（`remark` 可能为 null，普通渠道的多 Key 模式与 `settings` 是空串，时段的 `windows` 可能为 null），复制时先规范化，再用粘贴端同一个 schema 校验，保证复制成功的内容一定能粘贴。

### 前端

- 行菜单「复制完整配置」（只有 root 可见，表格与卡片视图都有）：弹窗说明内容含密钥 →「使用 2FA 验证」→ 验证通过后点「复制配置」写入剪贴板。复制是单独的一次点击，保证剪贴板写入发生在用户操作内（Safari 等浏览器在异步请求之后会拒绝写入）。Codex 订阅渠道额外提示：凭证每次刷新都会更换，两个站点共用同一份凭证会互相挤掉。
- 渠道页「…」菜单「粘贴渠道」（需要 `channel.sensitive_write`，即能新建渠道）：文本框粘贴 → 校验 → 打开新建抽屉并预填全部字段，服务商直接选好；新渠道默认手动禁用（沿用 §12）。多 Key 渠道预填为「多 Key 合并为一个渠道」，Vertex AI 服务账号 JSON 的多 Key 转成 JSON 数组。用文本框而不是直接读剪贴板，http 站点也能用。
- 预填值存在 `ChannelsProvider` 的 `channelDraft`，任何其他 `setOpen` 都会清掉它，之后再点「创建渠道」是空表单。

### OWASP 对照（ASVS 5.0.0）

| 要求 | 实现 |
|---|---|
| V8.2.1 功能级授权 | 接口 `RootAuth`，在服务端判断；菜单可见性只是辅助 |
| V7.5.3 敏感操作前的额外验证 | 读取完整配置需要 `channel.config.copy` 证明：绑定渠道、一次性、只接受 2FA |
| V16.2.5 敏感数据不入日志 | 审计只记渠道 id 与名称，不含密钥与证明 |
| 会话管理 Cheat Sheet：含机密的响应 `Cache-Control: no-store` | 路由挂 `DisableCache` |

未覆盖：复制出的 JSON 是明文，进入剪贴板、聊天工具或文件后不受站点控制，由操作者负责；粘贴端不校验内容来源，粘贴等同于一次普通的新建（保存时的校验与权限照常生效）。

### 测试

- `controller/security_enrollment_test.go` `TestSecurityEnrollmentChannelConfigCopyRequiresTwoFA`：未开 2FA 时申请被拒（已有 Passkey 也不行）；开 2FA 后只提供 2FA；密码验证被拒；PAT 不能申请；无证明 / 查看密钥的证明 / Passkey 签发的证明 / 绑定其他渠道的证明分别返回 `SECURITY_PROOF_REQUIRED` / `SCOPE_MISMATCH` / `METHOD_MISMATCH` / `CONTEXT_MISMATCH`；正确证明返回密钥与 `extend_config`；重放返回 `SECURITY_PROOF_CONSUMED`；证明签发后关闭 2FA 返回 `SECURITY_PROOF_METHOD_MISMATCH`；审计一条且不含密钥与证明；非 root 不能申请。
- `web/src/features/channels/lib/__tests__/channel-config-transfer.test.ts`：往返后表单字段正确且为禁用；接口的 Go 零值能复制并粘贴；复制文本不含 ID、状态、余额与每个 Key 的状态；多 Key 预填；Vertex 多 Key 转 JSON 数组；拒绝空文本、普通文本、连接信息、新版本格式与缺少密钥的配置。
- `web/src/features/channels/components/__tests__/channel-config-transfer.test.tsx`：2FA 之前没有复制按钮，验证后复制的是带密钥的配置且请求带 `X-Security-Proof`；取消 2FA 时不请求也不复制；Codex 提示；行菜单只对 root 显示；粘贴无效文本报错且不继续；有效配置交给新建表单；粘贴的草稿在打开其他对话框后被清掉。
- 本地端到端（两个实例，A 的 root 开 2FA，B 未开）：API 层 12 项（只提供 2FA、密码被拒、无证明 / 查看密钥证明 / 其他渠道证明被拒、正确证明返回密钥与扩展配置、不可重放等）；无头 Chrome 走完整界面：A 登录（密码 + 2FA）→ 行菜单复制 → 2FA → 写入剪贴板，B 登录 →「粘贴渠道」中 Cmd+V → 预填抽屉 → 创建。单 Key 与多 Key 渠道在 B 数据库里的字段、密钥、扩展配置与 A 一致，状态为手动禁用；A 的审计有 `channel.config_copy` 且不含密钥。端到端发现了接口零值导致粘贴失败的问题，已修复并补了测试。

### 已知限制

- 复制出的是含全部密钥的明文 JSON。
- 两个站点需运行包含本功能的 fork 版本；格式 `version` 不同会被拒绝。
- 粘贴时不检查目标站是否已有同名渠道，也不检查分组、模型定价、任务插件是否存在（与手工新建一致）。
- 每个 Key 的禁用状态不复制，目标站上全部 Key 都是启用的。
- Codex 订阅渠道可以复制，但两个站点同时使用同一份凭证会互相失效（弹窗有提示）。
- 一次只复制一个渠道。

## 28. 使用日志：模型名模糊搜索与多渠道筛选

### 背景

上游的使用日志里，模型名默认精确匹配，要模糊搜索得自己输入 `%`（如 `%claude%`），界面上没有任何提示；渠道只能填一个 ID，填 `1,2` 时前端会把它转成 `NaN` 再当作 0 发出去，等于悄悄不过滤。

### 行为

- **模型名默认「包含」匹配**：日志页的模型框（占位文字「模型名称（模糊）」）输入 `4o` 时，前端发送 `model_name=%4o%`，匹配所有名称里含 `4o` 的模型；输入里带 `%` 时原样发送，作为用户自己的匹配模式。转换在 `web/src/features/usage-logs/lib/utils.ts` 的 `toModelNameSearch`，列表、额度统计、实时 RPM/TPM 共用 `buildApiParams`，三者口径一致。后端对不带 `%` 的值仍是精确匹配，所以直接调接口的脚本行为不变；模式规则沿用上游（`%` 最多 2 个、关键词至少 2 个字符，`_` 按字面匹配）。
- **渠道可填多个 ID**：管理员视图的渠道框（「渠道 ID，如 1,2,3」）可以用英文逗号、中文逗号或空格分隔，如 `1,2 5`。后端 `controller/log.go` 的 `parseLogChannelFilter` 解析：去重；`0` 表示不过滤（兼容旧行为）；负数或非数字返回「Invalid channel ID」；超过 100 个返回「Search at most {{max}} channel IDs at once」。列表与导出用上游的 `model.LogFilter`，渠道是其中的 `Channels []int`（取代上游的 `Channel int`）；`model.SumUsedQuota` 的渠道参数改为 `[]int`；SQL 为 `channel_id IN ?`。
- **日志导出同样生效**：§28–§30 的筛选都在 `controller/log.go` 的 `logFilterFromQuery` 里解析进 `model.LogFilter`（指标筛选是其中的 `Metrics`），上游 rc.44 新增的日志导出与列表共用它，所以导出的就是页面当前筛选出的日志（模型名同样按包含匹配）。参数非法时导出与列表一样返回错误。
- **实时 RPM/TPM 同步支持**：`service.LogRateFilter.ChannelID` 改为 `ChannelIDs []int`。只按渠道过滤时把多个渠道的汇总字段一起求和；一个渠道 + 一个用户仍走渠道 × 用户汇总；其他组合按每个用户的明细逐条判断渠道是否在列表里。
- 用户自己的统计接口（`/api/log/self/stat`）同样接受多个渠道；前端的用户视图不发送渠道参数。

### 已知限制

- 包含匹配用不上 `model_name` 索引，依赖时间范围（`created_at` 索引）收窄扫描；时间范围很大时查询会变慢。
- 大小写：SQLite、MySQL（默认排序规则）的 `LIKE` 不区分大小写，PostgreSQL、ClickHouse 区分；实时 RPM/TPM 的匹配一律不区分。因此在 PostgreSQL / ClickHouse 上，大小写不同的模型名可能出现列表与实时统计不一致（上游已有的差异，本功能未改变）。
- 模型框无法再做精确匹配：输入完整名称 `gpt-4o` 也会匹配 `gpt-4o-mini`（可从结果的模型列区分）。

### 测试

- `controller/log_filter_test.go`（新文件，数据库由 `TEST_LOG_FILTER_DIALECT` 指定，默认 SQLite，`mysql` / `postgres` 使用 `TEST_<DIALECT>_DSN` 的本机临时实例）：英文逗号、中文逗号 + 空格 + 重复、单个渠道、`0` 不过滤，列表与额度统计都只含所选渠道；非数字、负数、超过 100 个都被拒绝；`%-4o%` 匹配名称的一部分，可与多个渠道组合，统计一致；不带 `%` 仍是精确匹配。
- `service/rpm_stats_test.go` `TestLogRateMatchesUsageLogFilters`：新增多个渠道、多个渠道 + 用户、多个渠道 + 模型模式三种组合（内存与 Redis 两种实现）。
- `web/src/features/usage-logs/lib/__tests__/log-filter-params.test.ts`：模型搜索转为 `%text%`、去掉首尾空格、带 `%` 原样、空值不过滤；URL 与列筛选都转换；多个渠道原样发送；用户视图不发送渠道。`live-rate-stats.test.tsx` 与 `mobile-filter.test.tsx` 随行为更新。
- 本地端到端（SQLite 实例，5 条不同模型、不同渠道的消费日志）：API 层 7 项（模糊模型、模糊 + 多渠道、空格分隔、中文逗号、单渠道、精确模型、非法渠道被拒），列表与额度统计一致；无头 Chrome 在日志页按 `channel=1,2` 打开后输入 `4o` 回车，列表只剩 gpt-4o 与 gpt-4o-mini，列表与统计请求都带 `model_name=%4o%&channel=1,2`。
- **未完成的数据库验证**：本机没有 MySQL / PostgreSQL / ClickHouse（也没有 docker），新测试只在 SQLite 上跑过。改动的 SQL 只有 `channel_id IN ?`（GORM 展开为标准 `IN (...)`），模型匹配走上游已有的 `LIKE` 路径；在 MySQL / PostgreSQL 上用 `TEST_LOG_FILTER_DIALECT=mysql|postgres` 加对应 DSN 运行 `go test ./controller -run 'TestUsageLogs'` 即可补齐。

## 29. 使用日志：按输入 / 输出 token 数范围筛选

### 行为

- 日志页「展开」后的高级筛选里有两组范围：「输入 token」（`prompt_tokens`）和「输出 token」（`completion_tokens`），每组有最小值、最大值两个框，可以只填一个，边界值包含在内。管理员视图与用户自己的视图都有。
- 接口参数：`prompt_tokens_min`、`prompt_tokens_max`、`completion_tokens_min`、`completion_tokens_max`，作用于 `GET /api/log/`、`/api/log/self`、`/api/log/stat`、`/api/log/self/stat`。后端 `controller/log.go` 的 `parseLogMetricsFilter`（§30 起同时解析其他指标）解析：必须是大于或等于 0 的整数，否则返回「Token counts must be whole numbers of 0 or more」；最小值大于最大值返回「The minimum token count cannot be greater than the maximum」。查询条件由 `model.LogMetricsFilter.applyTo` 加到列表、计数、导出（经 `LogFilter.Metrics`）与额度统计上。
- 前端点「搜索」前用同样的规则先校验（`lib/filter.ts` 的 `getMetricFilterError`，§30 起覆盖全部指标），不合法时直接提示、不发请求；否则服务端的业务错误会被查询自动重试，几秒后才提示。
- URL 搜索参数为 `inputTokensMin`、`inputTokensMax`、`outputTokensMin`、`outputTokensMax`（数字）；「展开」角标把每组范围算作一个筛选。
- **实时 RPM / TPM 不支持这个筛选**：实时统计只按分钟汇总，不保存每条请求的 token 数。设置了任一 token 范围时，统计接口不读实时统计，`rate_source` 返回 `filter_unsupported`，日志页的 RPM / TPM 显示「-」并加注说明（§30 起说明文字涵盖全部指标筛选）。用量（额度）统计照常按范围计算。
- 范围筛选组件 `web/src/features/usage-logs/components/range-filter.tsx`（§30 由 `token-range-filter.tsx` 改名为通用的 `RangeFilter`）：项目里没有现成的数值范围输入，用已有的 `LogsFilterField` / `LogsFilterInput` 组合，各组范围共用。

### 已知限制

- `prompt_tokens` 与 `completion_tokens` 没有索引，范围条件依赖时间范围收窄扫描。
- 「输入 token」就是日志记录的 `prompt_tokens`，各渠道对缓存 token 是否计入其中的口径与日志表本身一致。

### 测试

- `controller/log_filter_test.go` `TestUsageLogsFilterByTokenRanges`：输入下限、输入上限（含边界）、输出区间、输入输出组合，在管理员与用户自己两个视图下列表与额度统计一致，且 `rate_source` 为 `filter_unsupported`；与多个渠道组合（仅管理员视图）；不设范围时实时统计照常；负数、非数字、小数、最小值大于最大值在 4 个接口上都被拒绝。
- `web/src/features/usage-logs/lib/__tests__/log-filter-params.test.ts`：范围转为接口参数（含 0）；输入框文本转为 URL 数字、空框不带；`getMetricFilterError` 的 token 情况。
- `web/src/features/usage-logs/components/__tests__/range-filters.test.tsx`（原 `token-range-filter.test.tsx`）：展开后填写并搜索，URL 带上范围、未填的不带，「收起」角标为 2；从 URL 回填输入框；最小值大于最大值时提示且不搜索。`live-rate-stats.test.tsx`：`filter_unsupported` 时显示「-」与说明。
- 本地端到端（SQLite 实例，5 条不同 token 数的消费日志）：API 层 8 项（输入下限、输入下限 + 输出上限、输出区间含边界、与模糊模型和多渠道组合、用户自己的视图、两种非法输入、不设范围时实时统计照常）；无头 Chrome 展开筛选、填写「输入 ≥ 1000、输出 ≤ 500」后只剩两条日志，用量为两条之和，RPM / TPM 显示「-」并有说明；最小值大于最大值时立即提示且不发请求。
- 数据库：只在 SQLite 上验证（本机没有 MySQL / PostgreSQL / ClickHouse）。新增的 SQL 是 `prompt_tokens >= ?` 一类的普通比较；用 `TEST_LOG_FILTER_DIALECT=mysql|postgres` 加对应 DSN 运行 `go test ./controller -run TestUsageLogs` 可补齐。

## 30. 使用日志：按消耗时长、TTFT 与 HTTP 状态码筛选

### 行为

- 日志页「展开」后的高级筛选新增三项（管理员与用户自己的视图都有）：
  - **消耗时长（秒）**：最小值 / 最大值，整数秒，对应 `logs.use_time`。
  - **TTFT（秒）**：最小值 / 最大值，可以带小数（如 1.5），前端换算成毫秒发送。
  - **状态码**：多选，预设 400、401、403、404、408、413、429、500、502、503、504、524，也可以输入其他 100–599 的状态码。
- 接口参数：`use_time_min` / `use_time_max`（秒）、`ttft_ms_min` / `ttft_ms_max`（毫秒）、`status_codes`（逗号或空格分隔，最多 20 个），作用于 `GET /api/log/`、`/api/log/self`、`/api/log/stat`、`/api/log/self/stat`。非法值的提示：「Use time must be whole seconds of 0 or more」「TTFT must be whole milliseconds of 0 or more」「The minimum cannot be greater than the maximum」「Status codes must be numbers from 100 to 599」「Search at most {{max}} status codes at once」。前端搜索前先按同样的规则校验。
- **TTFT 新增了日志列**：`logs.first_response_ms`（int，默认 0）。`model.RecordConsumeLog` 从 `other.frt` 复制过来；`frt` 为负（首字时间没有设置，如非流式请求）时存 0，表示未知。按 TTFT 筛选时只匹配大于 0 的记录。**只对上线之后的新日志生效，历史日志的这一列都是 0，按 TTFT 查不到。**
  - 迁移：SQLite / MySQL / PostgreSQL 由 `LOG_DB.AutoMigrate(&Log{})` 自动加列（MySQL 8.0 / PostgreSQL 11 起为即时加列，MySQL 5.7 会重建表，日志表很大时启动会变慢）。ClickHouse 建表语句加了该列，已有的表由 `clickHouseLogAddedColumns` 执行 `ALTER TABLE logs ADD COLUMN IF NOT EXISTS first_response_ms Int32 DEFAULT 0`。
- **状态码不加列，从 `other` 文本匹配**：错误日志在 `other` 顶层记录 `status_code`（违规扣费的消费日志也有）。`other` 是紧凑 JSON，所以按 `other LIKE '%"status_code":429,%' OR other LIKE '%"status_code":429}%'` 匹配，历史错误日志也能查到。
- **错误日志默认不记录**：只有设置环境变量 `ERROR_LOG_ENABLED=true` 时，上游报错才会写错误日志。没开时，状态码筛选只能查到违规扣费的消费日志。
- 实时 RPM / TPM 不支持这些筛选，与 §29 相同返回 `filter_unsupported`，说明文字改为「实时 RPM / TPM 无法按 token 数量、消耗时长、TTFT 或状态码过滤」。

### 已知限制

- TTFT 只有新的流式消费日志才有；非流式请求本来就没有首字时间，错误日志也没有。
- `use_time` 是整秒（上游原有精度），短请求都是 0 或 1 秒。
- `first_response_ms`、`use_time` 没有索引；状态码是对 `other` 的全文匹配，都依赖时间范围收窄扫描。
- 状态码列表的预设项只显示数字，没有原因短语：`MultiSelect` 会给带说明的选项加「别名」图标，放在状态码上会被误读。

### 测试

- `controller/log_filter_test.go` `TestUsageLogsFilterByUseTimeTTFTAndStatusCodes`：用网关自己的 `RecordConsumeLog` / `RecordErrorLog` 写日志，确认 `other.frt` 写入 `first_response_ms`、负的 `frt` 存为 0；消耗时长下限与区间（含边界）、TTFT 下限、TTFT 上限不含未知值、单个 / 多个状态码（逗号 + 空格）、无人返回的状态码、状态码与模糊模型组合，在管理员与用户自己两个视图下列表正确，且实时统计为 `filter_unsupported`；负数、非数字、最小值大于最大值、超出 100–599、超过 20 个状态码在 4 个接口上都被拒绝。
- `model/clickhouse_log_test.go` `TestClickHouseLogTableCoversEveryLogColumn`：`Log` 的每个可写列都在 ClickHouse 建表语句里，新列有对应的补列语句（已做变异验证：去掉该列时测试失败）。
- `web/src/features/usage-logs/lib/__tests__/log-filter-params.test.ts`：消耗时长按秒、TTFT 秒换算毫秒、状态码拼成列表发送；输入转 URL 值；`getMetricFilterError` 的消耗时长、TTFT 小数、TTFT 负数、最小值大于最大值、状态码越界与非数字。
- `web/src/features/usage-logs/components/__tests__/range-filters.test.tsx`：填写消耗时长、TTFT 小数、从列表选 429 并手动输入 418 后搜索，URL 正确，「收起」角标为 3；URL 里的状态码与 TTFT 回填到筛选框。
- 本地端到端（SQLite，旧数据库升级启动后自动加了 `first_response_ms` 列，旧日志为 0）：自写的 OpenAI 兼容模拟上游（`mock-fast` 约 0.1 秒首字、`mock-slow` 约 2.2 秒、`mock-429`、`mock-502`），经实例真实转发流式 / 非流式请求后：快、慢流式日志的 `first_response_ms` 为 111 / 2204，非流式为 0，错误日志 `other.status_code` 为 429 / 502；API 层 6 项（TTFT 下限只命中慢的流式请求、TTFT 上限、消耗时长下限、单个 / 多个 / 无人返回的状态码）全部通过；无头 Chrome 中 TTFT 下限 1 秒、状态码多选 429 + 502 的结果与 API 一致，实时统计有说明。
- 数据库：只在 SQLite 上验证（本机没有 MySQL / PostgreSQL / ClickHouse）。**这次有日志表加列**，上线前建议在测试环境用 MySQL / PostgreSQL 各启动两次（全新库 + 旧库升级）确认迁移，ClickHouse 确认补列语句；`TEST_LOG_FILTER_DIALECT=mysql|postgres` 加对应 DSN 运行 `go test ./controller -run TestUsageLogs` 可补测查询。

## 31. 渠道「零输出时报错」开关

### 行为

渠道编辑抽屉 →「其他」→「渠道额外设置」中的「零输出时报错」开关，保存在 `channel_extend.empty_output_error`（§2.1），默认关闭，按敏感变更处理。开启后，这个渠道上的**文本生成请求**如果回复完全没有输出，就当作错误：

- **零输出**：客户端收到的回复里既没有文本，也没有推理 / 思考内容、工具调用、拒答、图片或音频输出。按客户端格式判断（`service/empty_output_guard.go`）：
  - **OpenAI**：`choices[].delta` / `message` 中除 `role`、`annotations` 外任何非空字段，或旧版 Completions 的 `text`。
  - **Claude**：非空的 `text` / `thinking` 块或增量，或其他类型的块（如 `tool_use`、`redacted_thinking`）。
  - **Gemini**：part 中非空的 `text`（含 thought），或 `functionCall`、`inlineData`、`fileData`、`executableCode`、`codeExecutionResult`。
  - **Responses**：非空的 `*.delta`，有文本或拒答的 `message`、有文本的 `reasoning`，或其他类型的输出项（工具调用等）。
- **作用范围**：Chat Completions（含旧版 Completions）、Claude Messages（不含 count_tokens）、Gemini generateContent、Responses（HTTP，不含 Compact）。不作用于 Embeddings、图片、音频、Rerank、异步任务、Realtime 与 Responses WebSocket。
- **报错**：`empty_response`（项目已有的错误码，Gemini 返回空候选时也用它），HTTP 500，消息 `upstream returned no output`，受渠道「状态码映射」影响。按全局重试规则重试，开了「出错一律重试」时一定换渠道；不会触发自动禁用。开了 `ERROR_LOG_ENABLED` 时写错误日志，可按状态码 500 搜到（§30）。
- **计费**：没有新增计费代码。请求变成错误后走已有的 `RefundFailedRequestBilling`，退还预扣额度、不结算。如果上游对空回复仍收取了输入 token 的费用，这部分由站点承担。

### 实现

- `relay/compatible_handler.go`、`claude_handler.go`、`gemini_handler.go`（`GeminiHelper`）、`responses_handler.go` 在 `DoResponse` 前调用 `service.GuardEmptyOutput(c, info)`，之后用 `guard.Finish(err)` 得到最终错误；渠道没开开关或请求不适用时返回 nil，`Finish` 对 nil 原样返回，没有额外开销。
- 守卫在 `DoResponse` 期间替换 `c.Writer`，按第一次写入时的 `Content-Type` 区分：
  - **非流式**：整个响应体先缓存，结束后检查，有输出才原样发出。
  - **流式**：按 SSE 事件逐个检查。没有输出的事件先暂存；看到第一个有输出的事件，就把暂存的事件补发出去，之后直通，不再解析。保活 ping（`:` 注释行）直接放行。暂存期间 `Written()` 返回 false，重试判断仍把响应视为未开始。
  - 暂存期间 `Flush` 和 `FlushError` 什么都不做。流式辅助函数每写一个事件就调用 `helper.FlushWriter`，它会顺着 writer 链找第一个实现了 `FlushError` 的 writer。守卫自己不实现的话，就会找到连接本身，把 200 状态行和流式响应头直接发出去。之后报错只能作为正文追加在后面，客户端看到的是 200 加一段 JSON 错误。2026-10-22 同步上游 #7956 后就是这样，直到 2026-12-04 修复。响应开始后，守卫的 `FlushError` 先 flush 下层 writer，再向下找 `FlushError` 并返回它的错误，和 `FlushWriter` 的做法一致。
- 零输出且客户端什么都没收到时：恢复开始前的响应头，清掉 `event_stream_headers_set` 标记（重试到下一个渠道时会重新设置流式头），返回 `empty_response` 错误。
- 零输出但保活 ping 已经发给客户端（响应已开始）时：按客户端格式写一个错误事件结束流，例如 OpenAI 的 `data: {"error":...}`、Claude 的 `event: error`。错误带 `ErrOptionWithSkipRetry`，因为另一个渠道的回复不能接在已开始的响应后面。同时设置 `ContextKeyRelayErrorStreamed`，让 `controller/relay.go` 不再往流里追加 JSON 错误。
- 客户端中途断开时保持原有行为：把暂存内容照常写出，按原逻辑结算。

### 已知限制

- 上游返回的内容不符合客户端那种格式（守卫无法识别）时，也会被当作零输出。
- 本来就可能为空的请求（例如 `max_tokens` 极小、或只为预热缓存的请求）在开启开关的渠道上也会报错。
- 流式请求要等到第一个真实输出才开始发送，开头的空包（角色包、元数据事件）会晚到，首个内容到达客户端的时间基本不变。
- 开启全局保活 ping 时，上游超过 ping 间隔还没出首字、最后又没有输出的流，无法换渠道重试，只能以错误事件结束（不扣费）。
- 只有一个渠道能服务该模型时，重试会重新选中同一渠道（按全局重试次数），每次都会记一条错误日志。

### 测试

- `service/empty_output_guard_test.go`：
  - 四种客户端格式的流事件与非流式响应体判定，共 32 个用例：空角色包、usage 块、`[DONE]`、签名增量、空文本块、只有推理、只有工具调用、拒答、Gemini thought、Responses 推理摘要、非 JSON 响应体等。
  - 流式：有输出时逐字节原样到达，输出前暂存且 `Written()` 为 false；无输出时返回可重试的 `empty_response`，什么都没发出，响应头和流式标记已复位。
  - ping 已发出后为空：只发出 ping 和一个错误事件，暂存的事件不会发出，错误不可重试，并设置 streamed 标记。
  - 客户端断开时保持原行为；上游错误原样返回、不发出暂存内容。
  - 非流式：有输出时原样发出，无输出时报错。
  - 适用范围：Embeddings、Responses Compact、Claude count_tokens 和未开开关的渠道不启用守卫，`Writer` 不变。
- `relay/helper/stream_scanner_test.go` 的 `TestStreamHelpersKeepAHeldEmptyOutputResponseUnsent`：起一个真实 HTTP 服务，用 `SetEventStreamHeaders` + `StringData` / `Done` 写流（和 OpenAI 流处理器一样每个事件都 flush）。
  - 空流：客户端收到 500 和 JSON 错误，没有 `data:`。
  - 有输出的流：200，第一个有输出的事件在流结束前就到达客户端，内容逐字节不变。
  - 去掉守卫的 `FlushError` 后，空流用例收到的是 200 `text/event-stream`。
- `model/channel_extend_test.go`：开关与「出错一律重试」一起往返持久化；重复迁移幂等。`relaykit/dto` 的 `IsZero` 用例。
- `web/src/features/channels/lib/__tests__/channel-extend-switches.test.ts`：两个开关的提交、回填、配置状态（参数化）。`channel-config-transfer.test.ts`：复制完整配置带上该开关。
- 本地端到端（SQLite，旧库升级启动后自动加了 `empty_output_error` 列；自写模拟上游，含 Chat 与按真实事件顺序实现的 Responses 接口，16 项 + 8 项）：
  - OpenAI 与 Claude 格式的流式 / 非流式空回复都返回 500 `empty_response`，额度不变，每次尝试一条状态码 500 的错误日志。
  - 开启开关的渠道正常流式输出不受影响；关闭开关的渠道保持原来的 200 空流。
  - 两个渠道时第一个（空）记错误、第二个（正常）返回内容，只结算一次。
  - 开启 1 秒保活 ping、上游 3 秒后空结束：客户端收到 200、若干 ping 和一个错误事件，没有 `[DONE]`、没有追加 JSON、不扣费、只尝试一次。
  - Responses 与 Gemini 格式的流式 / 非流式：有输出的 200 原样返回，空回复 500。
  - 浏览器中渠道编辑抽屉显示该开关，已开启的渠道为开。
- 2026-12-04 修复 flush 提前发出 200 后的本地端到端（SQLite，Python 模拟上游，OpenAI Chat 与 Claude Messages 客户端格式）：
  - 修复前：空流返回 `200 text/event-stream`，正文只有一段 JSON 错误，服务端日志有 `superfluous response.WriteHeader`。
  - 修复后，不开 ping：空流直接返回 500 `application/json`；有输出的流 200，内容不变。
  - 开启 1 秒保活 ping：空回复在 1 秒内结束时仍返回 500。上游 3 秒后才结束且为空时，客户端收到 200、若干 ping 和一个错误事件（OpenAI 是 `data: {"error":...}`，Claude 是 `event: error`），属于上面「已知限制」中的情况。上游 3 秒后才输出时，内容正常到达。
  - 两个渠道、重试 2 次：守卫渠道空回复后换到另一个渠道，客户端收到 200 和内容，只结算一次。三次都选中守卫渠道时（`retry: 1->1->1`）返回 500。
- 数据库：`channel_extend` 新增布尔列，只在 SQLite 上验证（全新库与旧库升级、重复迁移）；MySQL / PostgreSQL 未验证（本机没有，用户选择不安装）。

---

## 32. 渠道模型数量与 API 密钥可调用模型

### 行为

- **渠道**：
  - 渠道列表的「模型」列改为显示模型数量（如「3 个模型」），没有模型时显示 `-`，标签聚合行不显示。
  - 鼠标悬停（触屏点按、键盘回车也可以）弹出全部模型和「全部复制」按钮。复制的是逗号分隔的一行，可以直接粘贴到渠道或 Key 的模型字段；点单个模型只复制这一个。
  - 表格视图里这一列改为默认显示。上游默认隐藏它，因为原来要铺开一排模型徽标。已经在「视图」中保存过列设置的浏览器保持原设置。
  - 卡片视图在底部分组的右侧显示同样的数量。
- **API 密钥**：
  - 「模型」列（手机卡片中的「模型」）仍显示模型限制（「不限」或「N 个模型」）。
  - 悬停或点按后弹出「可调用模型」：这个 Key 实际能调用的模型和「全部复制」按钮。
  - 列表与该 Key 请求 `GET /v1/models` 的结果一致：
    - 取 Key 的分组（含 auto 与备用分组，§13）提供的模型，再按模型限制过滤；
    - 用户没有开启「接受未设置价格的模型」时，再去掉没有定价配置的模型；
    - 所以模型限制里写了、但分组里没有渠道提供的模型不会出现。
  - 第一次打开时才请求。Key 的分组或模型限制改动后会重新请求。

### 接口

| 方法 | 路径 | 权限 | 返回 |
|---|---|---|---|
| GET | `/api/token/:id/models` | 登录用户，只能查自己的 Key；访问令牌需 `api_key:read` | 排好序的模型名数组 |
| GET | `/api/user/:id/tokens/:token_id/models` | root 会话（§26 管理用户密钥的页面使用），访问令牌不可用 | 同上，按 Key 的归属用户计算 |

Key 不属于该用户时返回失败。两条规则都在 `middleware/access_token_routes.go` 中声明。

### 实现

- `controller/model.go`：把 `ListModels` 中计算模型名的部分拆成 `listableModels(c)`，`/v1/models` 与新接口共用，避免两处口径不一致。
- `controller/group_models.go` 的 `tokenCallableModels`：
  - 在请求上下文的副本上写入归属用户的分组；
  - 调用 `middleware.SetupContextForToken`，与中继鉴权一样处理 Key 的分组与模型限制；
  - 再调用 `listableModels`。
  - 副本不影响调用者自己的上下文。`controller/admin_token.go` 的 root 版本先用 §26 的 `adminTokenOwner` / `adminOwnedToken` 取出 Key。
- 前端新增共享组件 `web/src/components/model-list-popover.tsx`（`ModelListPopover`）：
  - 用 Base UI Popover 的 `openOnHover`，内容由 `CopyButton` 与 `StatusBadge` 列表组成，有加载、失败、空三种状态。
  - 没有复用已有组件的原因：`BadgeListCell` 的溢出详情是 Tooltip，内容里不能放可聚焦的按钮；`PluginModelList` 只能点击打开、没有复制，并且属于 task-plugins 模块；`QuotaDetailsPopover` 是键值列表。
- 接入位置：
  - `channels-columns.tsx`：模型列，列宽 200 → 120。
  - `channel-card.tsx`：底部。
  - `api-keys-cells.tsx` 的 `ModelLimitsCell`：
    - `useQuery` 只在打开时启用，query key 包含 Key 的 `group`、`auto_groups` 与模型限制；
    - 失败时不弹 toast，在弹层里显示服务端原因，并且只重试 1 次。
- 表格单元格的 `-ml-1.5` 对齐偏移加在触发按钮上，而不是徽标上。加在徽标上会让按钮按内容算出的宽度少 6px，数量被截成「3 mod…」。

### 已知限制

- 渠道显示的是 `models` 字段里的模型数，不考虑渠道是否启用、所属分组或模型映射。
- 可调用模型只看分组与模型限制，不检查 Key 是否过期、额度是否用完、IP 限制或用户的 RPM / TPM 限制。
- 英文界面沿用项目已有的 `{{count}} models` 文案，1 个模型时显示「1 models」（项目的 i18n 没有用复数形式）。

### 测试

- `controller/model_list_test.go` 的 `TestTokenCallableModelsMatchModelListOfTheKey`：
  - 三个 Key：继承用户分组；vip + auto 备用分组 default；vip + 模型限制。
  - 新接口的结果与该 Key 的 `ListModels` 一致，没有定价的模型被排除。
  - root 路由按归属用户计算；别人的 Key 返回失败；调用者的 `id` 不变。
- `web/src/components/__tests__/model-list-popover.test.tsx`：
  - 悬停后列出全部模型；
  - 「全部复制」写入逗号分隔的一行，按钮变为已复制；
  - 键盘回车可以打开；
  - 加载、失败、空状态下没有复制按钮。
- `web/src/features/channels/components/__tests__/channel-models-cell.test.tsx`：
  - 数量计算会去掉空项与空白，悬停后列出并复制；对齐偏移在按钮上；
  - 没有模型时显示 `-`；
  - 表格视图默认显示模型列（恢复 `models: false` 时这个用例失败）。
- `web/src/features/keys/components/__tests__/callable-models.test.tsx`：
  - 打开前不发请求，悬停后请求 `/api/token/7/models`，列出并复制；
  - root 管理他人 Key 时请求 `/api/user/42/tokens/7/models`；
  - 失败时显示服务端原因，没有复制按钮。
- `api-key-listing.test.tsx`：手机卡片的用例改为点开可调用模型。Key 限制了 2 个模型，分组只提供其中 1 个。
- 本地端到端（SQLite，实例 B）：
  - 接口：一个不限模型的 Key（9 个模型），一个限制 3 个模型、其中 1 个没有渠道提供的 Key。两者的新接口结果都与该 Key 自己调用 `/v1/models` 的结果相同。root 路由结果相同，归属用户不对时返回失败。不存在的 Key id 返回失败，未登录返回 401。
  - 浏览器（无头 Chrome）：
    - 渠道卡片显示「3 models」，悬停列出 3 个模型；「全部复制」后剪贴板为 `mock-empty,mock-empty-slow,mock-good-guarded`；指针移开后弹层关闭。
    - 表格视图默认有「模型」列，所有数量完整显示，没有截断。
    - Key 列表悬停列出 `mock-fast`、`mock-slow`，复制结果相同。
- 数据库：没有表结构变化，也没有新的查询写法（只用已有的 Key、用户分组与能力缓存读取），所以没有单独做三库验证。

---

## 33. 使用日志：按流式 / 非流式筛选

### 行为

- 日志页「展开」后的高级筛选新增「流式模式」下拉框。管理员视图、用户自己的视图和手机筛选抽屉里都有：
  - **流式：全部**（默认，即不选）：不按流式筛选，所有日志都显示，包括充值、管理等非请求日志。
  - **流式请求** / **非流式请求**：只看消费日志和错误日志里流式 / 非流式的请求。其他类型的日志不记录流式模式（`is_stream` 一律为 0），所以选「非流式请求」时会把它们排除，不会混进结果。
- 接口参数 `is_stream=true|false`，不传就不筛选。作用于 `GET /api/log/`、`/api/log/self`、`/api/log/stat`、`/api/log/self/stat` 与两个导出接口；其他值返回「Stream mode must be true or false」。
- 用的是日志表已有的 `is_stream` 列（上游原有），没有新增列，历史日志也能筛选。
- 额度统计按筛选计算；实时 RPM / TPM 不支持按流式筛选，与 §29 / §30 一样返回 `filter_unsupported`，说明文字改为「实时 RPM / TPM 无法按 token 数量、消耗时长、TTFT、状态码或流式模式过滤」。

### 实现

- `model.LogMetricsFilter` 加 `Stream *bool`：`applyTo` 加条件 `is_stream = ? AND type IN (消费, 错误)`，`IsZero` 把它计入。列表、统计与导出都经过它（§28 的 `LogFilter.Metrics`）。
- `controller/log.go` 的 `parseLogMetricsFilter` 用 `strconv.ParseBool` 解析 `is_stream`。
- 前端：
  - URL 参数 `stream=stream|non_stream`（`routes/_authenticated/usage-logs/$section.tsx`），由 `buildApiParams` 转成 `is_stream`，不选时不带这个参数。
  - 筛选框在 `common-logs-filter-bar.tsx`，复用页面已有的 `Select`（与「类型」筛选同一写法），选项在 `constants.ts` 的 `LOG_STREAM_MODE_FILTERS`，选中时计入「收起」角标。

### 已知限制

- `is_stream` 记录的是转发时的 `relayInfo.IsStream`：客户端要求流式，或上游以 `text/event-stream` 返回（客户端没要求时也算），都记为流式；Responses WebSocket 与 Realtime 一律算流式。
- `is_stream` 没有单独索引，依赖时间范围收窄扫描。

### 测试

- `controller/log_filter_test.go` `TestUsageLogsFilterByStreamMode`：
  - 用网关自己的 `RecordConsumeLog` / `RecordErrorLog` 写入流式与非流式的消费、错误日志，外加一条充值日志。
  - 在管理员与用户自己两个视图下检查：流式只有流式的消费和错误日志；非流式排除充值日志；与模型名组合时结果正确；额度统计按筛选计算；实时统计为 `filter_unsupported`。
  - 非法值在 4 个接口上都被拒绝。
- `web/src/features/usage-logs/lib/__tests__/log-filter-params.test.ts`：`stream` / `non_stream` 转成 `is_stream=true` / `false`；不选或未知值不发送；选中值保留在 URL。
- `web/src/features/usage-logs/components/__tests__/range-filters.test.tsx`：选「非流式请求」后搜索，URL 正确、「收起」角标为 1；URL 里的模式回填到下拉框；选回「流式：全部」后 URL 不再带 `stream`。
- 本地端到端（SQLite）：
  - 接口：流式、非流式、非流式 + 状态码 + 渠道三种组合，在管理员与用户自己的列表和导出上，结果都与直接查询 SQLite 一致；非法值在列表与导出上都被拒绝。
  - 浏览器：选「非流式请求」后列表、统计与导出请求都带 `is_stream=false`，总数 85 与数据库一致，统计栏有说明；选回「流式：全部」后请求不带 `is_stream`，总数 199（含充值日志）；无页面报错。
- 数据库：只在 SQLite 上验证；条件只是对已有布尔列的 `=` 比较（GORM 按各数据库绑定布尔值），MySQL / PostgreSQL / ClickHouse 未验证（本机没有）。

---

## 34. 报错时服务器日志输出上游请求 ID

### 行为

- 服务器日志文件（`--log-dir` 下的 `oneapi-*.log`）里，转发出错时的两种报错行会带上上游请求 ID：
  - 每次尝试失败一行：`channel error (channel #3 "渠道名", group "default", status code: 429, upstream request id: req_xxx, model "模型名"): …`（`model` 见 §37）
  - 最终失败一行：`relay error (channel #3 "渠道名", group "default", upstream request id: req_xxx): …`，是最后一次尝试的 ID。
  - 上游没有返回请求 ID 时（如连接失败），两行不带 `upstream request id`；没有可用渠道时最终一行是原来的 `relay error: …`。渠道名与分组见 §35。
  - `DEFAULT_LANGUAGE=zh-CN` 时是中文：`渠道请求出错 (渠道 #3 "渠道名"，分组 "default"，状态码 429，上游请求 ID req_xxx，模型 "模型名"): …`、`转发请求出错 (渠道 #3 "渠道名"，分组 "default"，上游请求 ID req_xxx): …`。
- 日志文件里的 ID 和使用日志「上游请求 ID」字段（`logs.upstream_request_id`）用的是同一个值，可以拿日志文件里的 ID 去日志页搜索，反之亦然。
- 上游请求 ID 从上游响应头里取，按下面的顺序取第一个有值的：
  1. `X-Oneapi-Request-Id`：上游是 new-api / one-api，以前只认这一个；然后是 §60 设置的名字（上游用了同样的设置时）；
  2. `request-id`：Anthropic；
  3. `x-request-id`：OpenAI 及大多数兼容接口和中转；
  4. `apim-request-id`：Azure；
  5. `x-amzn-requestid`：AWS。
  - 超过 128 个字符的截断（`logs.upstream_request_id` 是 `varchar(128)`，否则 MySQL / PostgreSQL 写日志会失败）。
- **与以前的不同**：
  - 上游不是 new-api（例如直连 OpenAI、Claude 或其他中转）时，使用日志的「上游请求 ID」以前为空，现在会有值。
  - 每次尝试开始前清空上一次的 ID：重试换到一个不返回请求 ID 的渠道后，日志不会沿用前一个渠道的 ID。以前这种情况下，成功的消费日志会记成失败那次的 ID。

### 实现

- `service/http.go` 的 `UpstreamRequestIdFromHeader` 负责按上面的顺序取 ID 并截断；`relay/channel/api_request.go` 的 `DoRequest` 拿到响应后用它写入上下文的 `X-Upstream-Request-Id`（`common.UpstreamRequestIdKey`），错误日志与消费日志写库时都读这个值。
- `controller/relay.go` 的重试循环在每次尝试开始时清空这个值；最终的 relay error 行在有 ID 时用带 ID 的格式。
- `service/relay_error.go` 的 `ProcessChannelError` 在有 ID 时用带 ID 的格式写每次尝试的报错行，紧接着写同一个 ID 的错误日志。
- 中文文本加在 `common/log_text.zh-CN.json`。

### 已知限制

- 只有经过统一的 `DoRequest` / `DoApiRequest` 发出的请求会取 ID。走厂商 SDK 的请求（AWS 用 AK/SK 调用的 InvokeModel；API Key 模式与 Mantle 会取）、WebSocket（Realtime、Responses WebSocket）和异步任务提交不取。
- 只识别上面 5 个头；其他厂商自定义的请求 ID 头不识别。

### 测试

- `service/http_test.go` `TestUpstreamRequestIdFromHeader`：new-api 的头优先于 `x-request-id`；Anthropic、OpenAI、Azure、AWS 的头；空值跳过；没有头时为空；超长截断到 128。
- `controller/relay_error_log_test.go`：报错行带上下文里的上游请求 ID，且与写入数据库的错误日志的 `upstream_request_id` 相同。
- 本地端到端（SQLite，模拟上游对 429 / 502 返回 `x-request-id`，对空回复返回 `request-id`，正常回复不返回）：
  - 429 重试 3 次：每次的报错行各带自己的 ID，最终 relay error 行是最后一次的 ID，三条错误日志的 `upstream_request_id` 与日志文件一致。
  - 空回复后换到正常渠道成功：失败那次的报错行与错误日志带 `request-id` 的值，成功的消费日志的上游请求 ID 为空（没有沿用）。
  - 没有可用渠道：报错行里没有上游请求 ID。
  - `DEFAULT_LANGUAGE=zh-CN`：报错行为中文格式。
- 数据库：没有表结构变化，只是 `upstream_request_id` 有值的日志变多了；写入长度已限制在列宽以内。

---

## 35. 服务器日志的请求汇总行与报错行中的渠道

### 行为

- 服务器日志文件里，每个结算的请求（写消费日志的请求）多一行 INFO，字段为 `key=value`，字符串带双引号：

  ```
  [INFO] 2026/10/19 - 03:55:39 | <请求 ID> | request completed: user_id=1 model="mock-slow" channel_id=3 channel_name="e2e-mock" group="default" stream=true input_tokens=12 output_tokens=5 cache_read_tokens=4 cache_write_tokens=0 quota=17 ttft_ms=2214 duration_ms=2281 tps=2.19 upstream_request_id=""
  ```

  | 字段 | 含义 |
  |---|---|
  | `model` | 消费日志里的模型名 |
  | `channel_id` / `channel_name` | 最终成功的渠道 |
  | `group` | 本次请求使用的分组（与使用日志的「分组」相同） |
  | `stream` | 是否流式（与 §33 的口径相同） |
  | `input_tokens` / `output_tokens` | 输入 / 输出 token，与使用日志相同 |
  | `cache_read_tokens` | 缓存读取（`other.cache_tokens`） |
  | `cache_write_tokens` | 缓存写入：取消费日志的 `other.cache_write_tokens`（Claude 5 分钟 / 1 小时写入之和，或 OpenAI 的 `cache_write_tokens` / `cached_creation_tokens`），没有时取 `other.cache_creation_tokens`；上游没报告时为 0 |
  | `quota` | 本次请求实际扣除的额度，与使用日志的额度相同 |
  | `ttft_ms` | 首字时间（毫秒）；首字时间未知（非流式请求）时为 0，与使用日志的 `first_response_ms` 相同 |
  | `duration_ms` | 从收到请求到结算的总耗时（毫秒） |
  | `tps` | 输出 token ÷ 总耗时（秒），保留两位小数；与日志页的算法相同，但用的是毫秒精度的耗时。只看生成速度可用 `output_tokens / (duration_ms - ttft_ms)` 自行计算 |
  | `upstream_request_id` | §34 的上游请求 ID，没有时为空字符串 |
  | `usage_semantic` | §45 用量口径：输入不含缓存时为 `anthropic`（含旧版 Claude 转 OpenAI 用量），否则为用量自身的口径（`openai`、`gemini` 等）；不是文本结算的日志为空字符串 |
  | `cache_overflow_tokens` | §45 上游报的缓存读取 + 缓存写入超出输入的 token 数，只在输入包含缓存的口径下计算，没有超出为 0 |
  | `usage_anomaly` | §45 `cache_read_over_input`（光缓存读取就超过输入）、`cache_sum_over_input`（读写合计才超过）或空字符串 |

- 这一行不受「记录消费日志」开关影响；关掉开关时数据库不写消费日志，但这一行照常输出。原有的 `record consume log` 行不变（只在开关打开时输出）。
- 失败的请求没有这一行；它们的 `channel error` 与最终的 `relay error` 行带上渠道名与分组（格式见 §34），没有可用渠道时最终一行保持 `relay error: …`。
- 这一行的字段名是固定的英文，`DEFAULT_LANGUAGE=zh-CN` 时也不翻译，方便日志平台解析。例如 CloudWatch Logs Insights：`filter @message like /request completed/ | parse @message /ttft_ms=(?<ttft>\d+) duration_ms=(?<duration>\d+) tps=(?<tps>[\d.]+)/ | stats avg(ttft), pct(duration, 95) by bin(5m)`。

### 实现

- `model/log.go` 的 `RecordConsumeLog` 开头调用 `logRequestSummary`：
  - 渠道名取上下文的 `ContextKeyChannelName`，总耗时取 `ContextKeyRequestStartTime`（取不到时用 `use_time` 秒数）；
  - `frt` 与缓存数从 `other` 里读（`logOtherNumber` 兼容整数与浮点数）。缓存写入在结算时只要大于 0 就会写进 `other`，不分 Claude 还是 OpenAI 口径（`service/text_quota.go`）。
- 报错行的格式改动在 `service/relay_error.go` 与 `controller/relay.go`，中文文本在 `common/log_text.zh-CN.json`（替换 §34 加的两条）。
- 只读取消费日志已经算好的数值写进日志行，不改动任何计费逻辑。

### 已知限制

- 异步任务的结算日志（`RecordTaskBillingLog`）没有这一行。
- 每个请求多一行日志，日志文件的增长会比以前快。

### 测试

- `model/log_format_test.go` `TestConsumeLogWritesARequestSummaryLine`：
  - Claude 流式请求的各字段（含缓存读写、额度、TTFT、渠道名、分组、上游请求 ID）；5 分钟 / 1 小时拆分的缓存写入取归一化总数；OpenAI 口径的缓存写入；
  - 非流式请求在「记录消费日志」关闭时照样输出，首字时间未知为 0；
  - `tps` 等于输出 ÷ `duration_ms` 秒数。
- `controller/relay_error_log_test.go`：报错行带渠道名、分组与上游请求 ID。
- 本地端到端（SQLite，模拟上游的正常回复在 OpenAI 格式的 `prompt_tokens_details` 里带 4 个缓存命中、3 个缓存写入 token）：
  - 慢流式、非流式、重试后成功三种请求各有一行汇总，模型、渠道 ID、渠道名、分组、流式、输入、输出、缓存读写、额度、TTFT 都与数据库里同一请求的消费日志一致，`tps` 与总耗时吻合；OpenAI 格式报告的 3 个缓存写入在消费日志与汇总行里都是 3，并计入了扣费；
  - 重试失败那次的报错行带失败渠道的名字与分组；
  - 429 失败的请求没有汇总行，最终 relay error 行带渠道名、分组与上游请求 ID；没有可用渠道时保持短格式。

---

## 36. 渠道测试：选择 max_tokens 或 max_completion_tokens

### 动机

部分模型测试时报：

```
bad response status code 400, message: Unsupported parameter: 'max_tokens' is not supported with this model. Use 'max_completion_tokens' instead.
```

渠道测试原来只按模型名决定长度字段：o 系列、gpt-5 等由 OpenAI 适配器改成 `max_completion_tokens`，其余模型都发 `max_tokens`。改过名或不在名单里的同类模型因此测不通；反过来，只认 `max_tokens` 的旧上游遇到名单里的模型也测不通。

### 行为

- 测试弹窗的「端点类型」选 `OpenAI (/v1/chat/completions)` 时，多一个「最大 Token 参数」选择框：

  | 选项 | 发给上游的长度字段 |
  |---|---|
  | 自动（按模型名），默认 | 与原来相同，由模型名决定 |
  | `max_tokens` | 只发 `max_tokens: 16`，即使模型名本来会改成 `max_completion_tokens` |
  | `max_completion_tokens` | 只发 `max_completion_tokens: 16` |

- 其他端点（包括 Responses 与「自动检测」）不显示这个选择框，也不发送这个参数；Responses 的测试请求本来就不带长度字段。切到其他端点后，之前的选择不再生效；关闭弹窗后恢复「自动」。
- 只影响手动的渠道测试。正常转发不受影响；定时测试仍按模型名选择。
- 接口：`GET /api/channel/test/:id` 新增可选参数 `max_tokens_param`，取值 `auto` / `max_tokens` / `max_completion_tokens`，只在 `endpoint_type=openai` 时生效；其他取值返回 `Invalid max tokens parameter`。

### 实现

- `controller/channel-test.go` 的 `applyTestMaxTokensParam`：
  - 在 `adaptor.ConvertOpenAIRequest` 之后、序列化之前执行，所以强制的选择优先于按模型名的改名；
  - 把长度值挪到选定的字段，并清空另一个字段；
  - 参数覆盖（param override）仍在它之后执行。
- 前端：`channel-test-dialog.tsx` 用 `Select` 渲染选择框；`handleTestChannel` / `testChannel` 透传 `max_tokens_param`。
- 计费：测试请求的长度值仍是固定的 16，只换字段名，不引入新的用户输入数值。渠道设置了「测试最大 Tokens」（§39）时，用的是那个值。

### 测试

- `controller/channel_test_request_test.go` `TestChannelTestForcesTheChosenMaxTokensParam`：
  - 自动时，GPT-5 名字发 `max_completion_tokens`，未知名字发 `max_tokens`；
  - 未知名字可以强制 `max_completion_tokens`；
  - 强制 `max_tokens` 优先于 GPT-5 与 o3-mini 的改名；
  - 非 Chat 端点不受影响。
- `web/.../__tests__/channel-test-max-tokens.test.tsx`：
  - 选择框只在 Chat Completions 端点出现；
  - 选择后，测试请求带 `max_tokens_param`；自动时不带；
  - 切到 Responses 后，之前的选择不再发送。
- 本地端到端（SQLite）。模拟上游有三个模型，并记录收到的请求体：`mock-strict` / `gpt-5-strict` 对 `max_tokens` 返回与上面相同的 400，`mock-legacy` 对 `max_completion_tokens` 返回 400。
  - 接口 13 项：
    - `mock-strict` 自动时发 `max_tokens`，返回上游的 Unsupported parameter；选 `max_completion_tokens` 后上游只收到 `max_completion_tokens: 16`，测试通过；
    - `gpt-5-strict` 自动时通过；强制 `max_tokens` 时失败；
    - `mock-legacy` 选 `max_tokens` 通过，选 `max_completion_tokens` 失败；
    - Responses 端点与自动检测端点忽略这个参数；
    - 未知取值被拒绝。
  - 浏览器 12 项：
    - 选择框只在 Chat Completions 端点出现，默认「自动」；
    - 自动时 `mock-strict` 测试失败并显示上游错误；选 `max_completion_tokens` 后同一模型测试成功，请求带上该参数；
    - 切到 Responses 后选择框消失，请求不带参数；
    - 中文界面的标签与选项正确。

---

## 37. 渠道报错行带模型名

### 动机

CloudWatch 上的告警 Lambda（`newapi_error_router`）按服务器日志的 `channel error` 行给渠道供应商发通知（如「上游限流 429」）。原来这一行没有模型名，通知里说不出是哪个模型出的错。

### 行为

- `channel error` 行在括号内的**最后**多一个 `model` 字段，用 `%q` 加引号：

  ```
  channel error (channel #3 "渠道名", group "default", status code: 429, upstream request id: req_xxx, model "gpt-4o-2024-08-06"): …
  channel error (channel #3 "渠道名", group "default", status code: 429, model "gpt-4o-2024-08-06"): …
  ```

  `DEFAULT_LANGUAGE=zh-CN` 时为 `渠道请求出错 (渠道 #3 "渠道名"，分组 "default"，状态码 429，上游请求 ID req_xxx，模型 "…"): …`，没有上游请求 ID 时去掉该字段。
- 模型是**这个渠道被请求的模型**：用户请求的模型经过该渠道的模型重定向（`model_mapping`）之后的名字，也就是发给供应商的模型名；没有重定向时就是用户请求的模型。每次重试换渠道都按新渠道的重定向重新计算。拿不到本次尝试的渠道信息时，退回用户请求的模型（`original_model`）。
- 放在最后是为了兼容：只读到 `status code` / `upstream request id`（请求 ID 读到 `,` 或 `，` 为止）的解析规则，读新格式的行结果不变，所以 Lambda 与 new-api 谁先部署都可以。
- 最终的 `relay error` 行与 §35 的 `request completed` 行不变。

### 实现

- `service/relay_error.go` `ProcessChannelError`：取 `relayInfo.GetUpstreamModelName()`（每次尝试由处理器的 `InitChannelMeta` 重置为请求的模型，再由 `ModelMappedHelper` 按渠道重定向改写），为空时取 `original_model`。
- 中文文本在 `common/log_text.zh-CN.json`（替换 §34 / §35 的两条）。

### 测试

- `controller/relay_error_log_test.go`：
  - `TestChannelErrorLineNamesTheModelTheChannelWasAskedFor`：有重定向时写重定向后的模型（有、无上游请求 ID 两种格式）；没有渠道信息时写请求的模型；
  - 原有的快照测试断言带 `model "gpt-test"` 的完整格式。
- 没有做本地端到端：测试实例 B 的登录凭据文件已不在，没有为此重新生成凭据。

---

## 38. 素材库管理（火山方舟私域素材库）

分 7 步交付，均已完成。

### 动机

火山方舟的 Seedance 2.0 / 2.5 只能用入库的私域素材（`asset://<素材ID>`）生成含人像的视频，素材库按火山账号和项目（Project）隔离，**没有终端用户的概念**：同一项目的任何 API Key 都能引用任何素材 ID，管理接口只支持 AK/SK 签名。网关把一个或多个火山账号的素材库分给用户使用，需要自己做用户隔离。

### 第 1 步：火山账号与开关（已完成）

- **签名客户端** `pkg/volcark`：按火山签名方法（HMAC-SHA256，签 `host;x-date`）调用 `https://ark.<region>.volcengineapi.com/?Action=…&Version=2024-01-01`，解析 `ResponseMetadata.Error`。单元测试用火山签名文档里的 GET / POST 两个示例核对签名结果。
  - 错误不是这个格式时也要说清是谁拒绝的：模型推理地址返回的 `{"error":{"code","message"}}` 照样取出错误码和说明（例如 HTTP 403 `UnsuportAuthentication`）；其他内容带上响应开头 200 个字，空响应才只写 HTTP 状态。
- **火山账号表** `asset_library_accounts`：名称、AK、SK、Region（默认 `cn-beijing`）、ProjectName（默认 `default`）、可选的接口地址、启用、可建的素材组类型（虚拟人像 / 真人人像）、允许的用户分组、优先级、账号配额（素材组数、素材数）、每分钟上传次数。
- **账号管理接口** `/api/asset-library/accounts`（RootAuth，访问令牌需 `option:read` / `option:write`）：
  - 列表只返回脱敏的 AK（前 4 位 + 后 4 位）和 `has_secret`，**从不返回 SK**；
  - 修改时 AK / SK 留空表示保留原值；
  - 接口地址留空即用火山的 `ark.<region>.volcengineapi.com`。填了模型推理地址（火山的 `*.volces.com` 或 BytePlus 的 `*.bytepluses.com`，都不接受 AK/SK）时，保存会被拒绝并说明原因，前端表单也同样校验；
  - `POST /test` 测试未保存或已保存的账号：对每种启用的素材组类型调一次 `ListAssetGroups`（`MaxResults=1`），同时验证 AK/SK、权限和项目。
- **海外版 BytePlus**：接口与火山相同（同样的 Action、`Version=2024-01-01`、服务名 `ark`、同样的 HMAC-SHA256 签名），只是地址和地域不同。账号填地域 `ap-southeast-1`、接口地址 `https://ark.ap-southeast-1.byteplusapi.com`，其余照常。
  - 据 BytePlus 文档，真人人像库目前只对受邀用户开放，需要先开通 Advanced Creation Rights（与虚拟人像库共用容量）；刷脸认证同样是 `CreateVisualValidateSession` / `GetVisualValidateResult`，AK 所属账号需要对应项目的 `ArkFullAccess`。
  - 已核对：这个地址用 `ap-southeast-1` 签名的请求按 Ark 的格式回答（无效密钥返回 `InvalidAccessKey` 和请求 ID）。还没有用真实的 BytePlus 账号测过。
- **全局设置** `asset_library_setting.*`：

  | 键 | 默认 | 含义 |
  |---|---|---|
  | `enabled` | false | 素材库总开关；关闭时菜单、页面与接口都不存在（404） |
  | `block_asset_refs_when_disabled` | false | 关闭时也拒绝带 `asset://` 的请求（见第 3 步） |
  | `max_groups_per_user` / `max_assets_per_user` | 20 / 200 | 每个用户的上限，0 表示不限制；管理员可按用户覆盖（第 7 步） |
  | `allowed_user_groups` | `[]` | 能使用素材库的用户分组，空表示所有分组 |
  | `compliance_notice` | 空 | 新建素材组或发起刷脸认证前必须同意的合规提示 |
  | `verify_sessions_per_hour` | 5 | 每个用户每小时可发起的刷脸认证次数，0 表示不限制（第 5 步） |
  | `auto_upload_references` | false | 视频请求里的 URL 参考素材自动传入虚拟人像库（第 6 步） |

- `/api/status` 多一个 `asset_library_enabled`。
- **前端**：系统设置 → 运维 → 「素材库」：开关与上限的表单，下面是火山账号表格；新增 / 编辑对话框里可以「测试连接」。

### 第 2 步：与方舟一致的 `/volc` 接口，上传写入任务日志（已完成）

- **调用方式**：和方舟素材 OpenAPI 完全相同，只有地址和鉴权不同：

  ```
  POST https://<网关域名>/volc?Action=CreateAsset&Version=2024-01-01
  Authorization: Bearer sk-<网关令牌>
  Content-Type: application/json

  {"GroupId": "group-…", "URL": "https://…/front.png", "AssetType": "Image", "Name": "front"}
  ```

  - 支持 10 个素材 Action：`CreateAssetGroup`、`GetAssetGroup`、`UpdateAssetGroup`、`DeleteAssetGroup`、`ListAssetGroups`、`CreateAsset`、`GetAsset`、`UpdateAsset`、`DeleteAsset`、`ListAssets`；第 5 步再加上刷脸认证的 `CreateVisualValidateSession`、`GetVisualValidateResult`。`Version` 必须是 `2024-01-01`。
  - 返回的是方舟的 `{"ResponseMetadata": …, "Result": …}`，错误在 `ResponseMetadata.Error`。
  - 真人人像组：开白账号直接 `CreateAssetGroup` 传 `GroupType=LivenessFace`，账号的「真人人像」开关打开即可；未开白的账号通过刷脸认证产生，见第 5 步。
  - 网页控制台用同一套处理，入口是 `POST /api/asset-library/openapi`（登录会话，访问令牌不可用）。
- **鉴权**：网关令牌（`Bearer sk-…`），同样检查令牌的 IP 限制和用户状态；失败时也按方舟的格式返回（`InvalidAuthorization` / `AccessDenied`）。素材库关闭时 `/volc` 返回 404，和不存在的路由一样。
- **用户隔离**（`asset_library_groups` / `asset_library_assets` 记录归属，火山 ID 唯一）：
  - 单个资源的读写先查归属，别人的资源一律回 404 `ResourceNotFound`，**不会发到火山**；通过后发给资源所在的火山账号，原样返回火山的响应（火山的 RequestId、错误码都保留）。
  - 两个 List 由网关按本人的记录回答，字段与方舟一致，支持方舟的两种分页（`MaxResults` + `NextToken`，或 `PageNumber` + `PageSize` 返回 `TotalCount`）和排序；`NextToken` 只编码本人记录的偏移量。`ListAssets` 时对还在处理中、或签名 URL 快过期（11 小时）的素材向火山重新查询。
  - 请求里的 `ProjectName` 被忽略，发给火山时一律用该账号的项目。
  - `CreateAsset` 的 `Moderation` 原样转发，例如 `{"Strategy": "Skip"}` 跳过内容预审（火山要求先在控制台关闭预审，取值由火山校验）。传的不是对象时返回 `InvalidParameter`，传 `null` 视为没传。这意味着每个能用素材库的用户都能在这个火山账号上选择跳过预审。
- **建组时选账号**：启用、支持该类型、允许该用户分组、且未达账号配额的账号中，优先级最高的那个。
- **限制**：每用户素材组 / 素材上限（`asset_library_setting`），账号配额，账号每分钟上传次数（开了 Redis 时多节点共用计数）。网关自己的检查用这些错误码：`InvalidActionOrVersion`、`InvalidParameter`、`ResourceNotFound`、`AccessDenied`、`QuotaExceeded`、`RequestLimitExceeded`、`InternalError`。
- 火山已创建、但网关记录失败的组或素材会立即删掉，不留下无主资源。删除仍有素材组的火山账号会被拒绝。
- **任务日志**：每次 `CreateAsset` 成功后写一条任务（平台 `asset_library`、动作 `CreateAsset`、任务 ID 为素材 ID、额度 0、进行中）。素材变为 Active 或 Failed 时任务随之成功或失败，失败原因是火山的错误码和说明（如 `FaceMismatch: …`）。
  - 状态来源：`GetAsset` / `ListAssets` 读到的结果，以及主节点每 15 秒一次的后台同步（只在素材库启用时）。
  - 原有的任务轮询和超时清理跳过这个平台，否则它们会因为没有渠道把任务判为失败。
  - 任务日志里显示为「素材库 · 上传素材」，不提供产物查看。

### 第 3 步：转发时的素材校验与渠道绑定（已完成）

- **校验位置**：所有转发都经过的分发中间件（对话、`/v1/videos`、Responses、任务与插件路由），在选渠道之前检查请求体里的 `asset://` 引用。
  - JSON 请求按解码后的字符串值查找，`asset:\/\/…` 或 `\u0061sset://…` 这类转义藏不住；协议名不区分大小写；multipart 请求按原文查找。
- **素材库启用时**：
  - 每个引用都必须是本人的素材（管理员可以用任何已登记的素材），且状态为 Active；否则 403「素材 … 不在你的素材库中」，或 400「素材 … 暂不可用（状态：…）」。不存在和不属于本人返回同一句话。
  - 一个请求最多引用 100 个素材，且必须来自同一个火山账号，否则 400。
  - 通过后，请求只会选「素材库账号」绑定为该账号的渠道，重试也只在这些渠道之间；没有绑定的渠道时返回通用的「无可用渠道」，服务端日志写明原因。
- **素材库关闭时**：「关闭时也拦截所有 asset://」打开则一律 403「本服务不支持 asset:// 素材引用」；关掉（默认）则完全不检查，和没有这个功能时一样。
  - 2026-11-01 起默认关闭（原来默认打开）。设置页只保存改动过的项，所以从没改过这一项的实例升级后变为不拦截；数据库里已保存为打开的保持打开。
- 错误信息走后端 i18n（en / zh-CN / zh-TW），键为 `asset_library.*`。
- **渠道绑定**：`channel_extend.asset_library_account_id`（0 为不绑定）。渠道编辑抽屉的其他设置里多一个「素材库账号」下拉框，素材库启用或该渠道已绑定时才显示。选项来自 `GET /api/asset_library_options`（需要渠道读权限，只返回 ID、名称、项目和启用状态）。
- **顺带修复**：没有内存缓存时（例如没配 Redis），`SelectChannelForRequest` 最后的过滤复核读到的是从数据库重新加载、不带 channel_extend 的渠道。原有的输入 token 和时段过滤对没有扩展配置的渠道放行，所以以前没暴露；现在复核前先补上扩展配置，和指定渠道、亲和渠道两条路径一致。

### 第 4 步：素材库管理页面（已完成）

- **入口**：侧边栏「素材库管理」（任务日志下面），路由 `/asset-library`。素材库关闭时菜单项不显示，直接访问是 404 页面，页面用到的接口也返回 404。
- **页面顶部**：调用说明和本站的 `/volc` 地址（可复制），以及本人已用 / 上限的素材组数和素材数。数据来自 `GET /api/asset-library/config`（登录会话，访问令牌不可用）：本人分组是否允许、合规提示、上限、已用数、可建的素材组类型（有启用、且允许本人分组的账号支持该类型才算）。
- **本人视角**：「虚拟人像」「真人人像」两个标签页，各列出本人该类型的素材组（名称、描述、ID、创建时间）。
  - 新建 / 编辑素材组：名称最多 64 字，描述最多 300 字；设置了合规提示时，新建前必须勾选同意。没有账号支持该类型或已达上限时，新建按钮不可用并说明原因。
  - 打开素材组是一个侧栏：按 URL 上传素材（图片 / 视频 / 音频，附火山的格式要求，名称可选）；素材列表有预览、状态、失败原因、可复制的 `asset://<ID>`、最近使用时间，可以重命名、删除。有素材在处理中时每 5 秒刷新，变为生效不用手动刷新。预览地址是火山的签名 URL，加载失败（例如已过期）时显示类型占位。
  - 页面的所有操作都走 `POST /api/asset-library/openapi`，和 `/volc` 是同一套处理：归属、上限、每分钟上传次数、任务日志都一样。
  - 本人分组不在「允许的用户分组」里时，显示「素材库对你的用户分组未开放」。
- **管理员视角**：新的权限资源 `asset_library`（读 / 写，默认授予管理员角色）。有读权限时多一个「全部用户」标签页（本人分组不允许使用素材库的管理员只看到这一页）：
  - 所有用户的素材组，可按用户 ID、名称或 ID、类型筛选，每页 20 条；列出类型、用户（用户名与 ID）、火山账号、素材数。
  - 可以查看任意素材组的素材（同样会刷新处理中和快过期的素材）；有写权限时可以删除任意素材组或素材，先在火山删除，再删网关记录。
  - 接口：`GET /api/asset-library/admin/groups`、`GET /api/asset-library/admin/groups/:id/assets`（读权限），`DELETE /api/asset-library/admin/groups/:id`、`DELETE /api/asset-library/admin/assets/:id`（写权限）。
- **去掉了第 1 步预留的「认证回跳地址」设置**：页面发起刷脸认证时用当前站点的地址作为回跳页（见第 5 步），`/volc` 的调用方自己传 `CallbackURL`。

### 第 5 步：未开白账号的真人刷脸认证（已完成）

- **账号模式**：火山账号的「真人人像」打开后，多一个「需要刷脸认证」开关（`asset_library_accounts.liveness_face_verify`，默认关）。
  - 关：账号已开白，`CreateAssetGroup` 直接建真人人像组，和原来一样。升级后已有的账号保持这个模式。
  - 开：账号未开白，真人人像组只能通过刷脸认证产生。这时 `CreateAssetGroup` 传 `LivenessFace` 会被拒绝，并提示改用 `CreateVisualValidateSession`；反过来，只有开白账号时发起刷脸认证也会被拒绝并提示直接建组。
  - 账号表格的素材组类型显示「真人人像（刷脸认证）」。
- **`/volc` 新增两个 Action，用法与方舟一致**：
  - `CreateVisualValidateSession {"CallbackURL": "https://…"}`：网关检查每用户素材组上限和每小时认证次数，选一个刷脸模式、允许该用户分组、还有余量的账号，原样返回方舟的 `BytedToken` 与 `H5Link`。可以多传 `Name`、`Description`（网关扩展，不发给火山），素材组建好后用它们命名。
  - `GetVisualValidateResult {"BytedToken": "…"}`：只有发起人能查，别人查回 404 `ResourceNotFound` 且不调火山。人还没通过时原样返回火山的错误；拿到 `GroupId` 后把这个素材组登记到发起人名下，之后的上传、引用和权限隔离与其他素材组相同，再查由网关直接回答。认证失败或过期后查询返回 `VerificationFailed`。
- **登记与收尾**（新表 `asset_library_verifications`；`BytedToken` 唯一，只用来向火山查询，任何接口、任务和日志都不返回）。素材组由以下任一途径登记，先到者生效（条件更新，多节点不会重复登记）：
  1. 发起人调用 `GetVisualValidateResult`。
  2. 回跳页上报。页面发起的认证以本站 `/asset-library-verification` 为 `CallbackURL`，手机完成认证后打开这个页面（不需要登录），页面把 `bytedToken` 和 `resultCode` 交给 `POST /api/asset-library/verification/callback`。这个接口匿名可用、按关键接口限流，对任何令牌都回答一样的结果。网关先向火山查一次，有素材组就登记；结果码不是 `10000` 且火山没有素材组时，认证直接判为失败。
  3. 主节点的后台同步（每 15 秒一轮）对 30 秒内没查过的待完成认证向火山查询。发起后超过 32 分钟（令牌 30 分钟有效期加 2 分钟余量）仍没有素材组，就判为失败。这样即使调用方从不查询，人通过认证后素材组也不会成为无主资源。
- **限制**：
  - `verify_sessions_per_hour`（默认 5，0 不限）：每个用户每小时可发起的认证次数，超出返回 429 `RequestLimitExceeded`，不调火山。
  - 32 分钟内待完成的认证计入每用户和每账号的素材组上限。
- **任务日志**：每次认证一条任务（平台 `asset_library`、动作 `CreateVisualValidateSession`、额度 0），显示为「素材库 · 刷脸认证」。通过时成功并记下 `GroupId`；失败原因是「刷脸认证未通过」「刷脸认证未在 30 分钟内完成」或「本次认证所用的火山账号已被删除」，回跳页上报的结果码记在任务数据里。
- **页面**：只有刷脸账号时，真人人像标签页的按钮是「发起刷脸认证」。
  - 填素材组名称和描述、同意合规提示后点「获取认证链接」，弹窗显示二维码和「复制认证链接」。链接的 `lng` 参数换成当前界面语言（zh、zh-Hant 或 en），其余部分原样保留。
  - 弹窗每 3 秒查询一次，通过后自动关闭并刷新列表；失败时显示原因和「重新发起认证」。关闭弹窗不影响认证，通过后素材组照样出现在列表里。
  - 手机打开的回跳页显示通过或未通过（附结果码），提示回到电脑上的素材库管理页面。
- **顺带修复（第 2 步）**：任务日志的「制品」列原来对素材库任务也显示「制品」按钮，打开后什么都没有，因为 `none` 预览模式没有在单元格里生效；现在显示「-」。失败原因「素材处理失败」也补上了翻译。

### 第 6 步：URL 参考素材自动入库（已完成，默认关闭）

- **作用**：打开「自动将 URL 参考素材传入素材库」后，用户调用 Seedance 2.x 的原生视频接口（豆包插件的 `…/contents/generations/tasks`）时，`content` 里以 URL 引用、角色为 `reference_image` / `reference_video` / `reference_audio` 的图片、视频、音频，会先由网关传入该用户的虚拟人像素材库，再换成 `asset://<素材ID>` 提交。用户不用自己调用素材库接口。
- **处理范围**：
  - 只处理模型名含 `seedance-2` 的请求（Seedance 1.x 不支持 `asset://`）。
  - `first_frame` 等其他角色、已经是 `asset://` 的引用、base64 内容都原样不动。
  - 参考素材数量按方舟官方上限、分类型计算：Seedance 2.0 系列最多 9 张图、3 个视频、3 段音频；Seedance 2.5（以及名字里不含 `seedance-2-0` 的其他 2.x 模型）最多 30 张图、10 个视频、10 段音频。`asset://`、base64 形式的参考也计入。超过时网关不上传任何素材，把请求原样交给方舟，由方舟返回官方的报错。
  - 第一版写死了「一个请求最多 9 个、不分类型」，超过就由网关返回 400。这样 Seedance 2.5 带 10 张参考图的合法请求被拦下（线上实际遇到），Seedance 2.0 的「9 张图 + 1 个视频」也会被误拦。已改为上面的规则。
- **先选渠道，再入选中渠道的库**（2026-11-25 起）：`asset://` 只有素材所在方舟账号的 Key 能读，所以自动入库在选定渠道之后才做，入的是该渠道「素材库账号」绑定的那个账号。
  - 渠道没有绑定素材库账号（例如 BytePlus 渠道，或者没配置素材库的火山渠道）时不入库，请求里的 URL 原样发给上游。
  - 入库成功后，这个请求的重试只会选绑定了同一个账号的渠道（加上与手动 `asset://` 相同的账号过滤），保证改写后的请求体对重试的渠道仍然有效。
  - 第一次选中的渠道没绑定、没入库，重试换到绑定了账号的渠道时，在那次重试时入库。
  - 选渠道本身不再受自动入库影响：以前先入库（进优先级最高、还有空位的账号），再只在绑定了那个账号的渠道里选，BytePlus 等没绑定的渠道就被排除，报「无可用渠道」。
- **入库方式**：与 `/volc` 的 `CreateAsset` 走同一套处理，归属、每用户上限、账号每分钟上传次数、任务日志（免费）都相同。
  - 素材放在该用户**在这个账号里**名为 `auto-upload` 的虚拟人像组里，第一次在这个账号使用时自动创建（只建在这个账号，不按账号优先级挑选；账号没开虚拟人像、不允许该用户分组或组数已满时，请求返回 400 并写明原因）。一个用户在几个账号都用过自动入库，就会有几个 `auto-upload` 组。
  - 素材名是 `auto-` 加 URL 的 SHA-256 前 16 位。同一用户在同一个账号里再次引用同一个 URL 时，直接复用未失败的那个素材，不重复上传；换了账号会再上传一份。
- **等待与失败**：
  - 网关轮询素材状态，最多等 120 秒，生效后改写请求体再交给插件。
  - 火山审核不通过（素材变为 Failed）时，请求返回 400「第 N 个参考素材未能加入素材库：<火山的错误码和说明>」，不会提交到上游。
  - 超时返回 504「仍在处理中，请稍后重试」。素材会继续处理，下次请求直接复用。
  - 错误信息走后端 i18n（en / zh-CN / zh-TW）。
- **审核**：网关不跳过火山的内容审核。上传内容必须符合虚拟人像库的规则（官方：素材不得与任何自然人肖像雷同），由运营方负责。
- **位置**：任务提交的每次尝试选定渠道之后、提交之前（`controller/relay.go` `executeTaskSubmissionWith` 的重试循环），调用 `middleware.AutoUploadAssetLibraryReferences(c, channel.Id)`。账号取自 `model.GetChannelExtendSettings(channelId).AssetLibraryAccountId`。改写请求体后调用 `RefreshTaskPluginRequest`（请求插件改了请求体时也用它），插件按新的请求体重新解析，上游收到的就是 `asset://`。**插件本身没有改动**，更新插件不受影响。
  - 2026-11-25 前是挂在插件路由链里 `PrepareTaskPluginRoute` 之前的中间件，选渠道之前就入库，改写后的请求体再经过 `Distribute` 的 `asset://` 校验，只发往绑定了该账号的渠道。
  - 入库失败的错误现在以任务提交错误返回（`code` 为 `asset_library_auto_upload_failed`，状态码和文案与以前相同）。
  - 请求插件的入口钩子现在看到的是原始 URL（以前是改写后的 `asset://`）。

### 第 7 步：按用户覆盖每用户上限（已完成）

- **作用**：管理员在「用户 → 编辑」抽屉的「素材库上限覆盖」里，可以给单个用户设置自己的素材组上限和素材上限，覆盖全局的 `max_groups_per_user` / `max_assets_per_user`。
  - 留空 = 继承全局，0 = 不限，正整数 = 按这个数限制。两项各自独立：只填一项时，另一项仍继承全局。
  - 两项都清空并保存，就删除这个用户的覆盖。
- **存储**：`user_extend.asset_library`（新列，text，JSON `{"max_groups_per_user":n,"max_assets_per_user":n}`），读写与缓存同 §2.2 的另外两列。
- **生效位置**：`service.assetLibraryUserLimits(userId)` 先取全局值，再用该用户的覆盖替换。三处都用它：建组和发起刷脸认证时的组数检查（`checkUserGroupLimit`）、`CreateAsset` 的素材数检查（自动入库也走这里）、素材库页面显示的「素材组：x / 上限」（`GetAssetLibraryUserConfig`）。账号级的 `max_groups` / `max_assets` 不受影响，照常生效。
- **接口**：`GET /api/user/:id` 返回 `asset_library_limits`；`PUT /api/user/` 带 `asset_library_limits` 时写入（负数拒绝），不带则不改动，带 `{}` 则清除。与 `rate_limit` / `model_discount` 相同。
- **前端**：`users-mutate-drawer.tsx` 在「模型折扣覆盖」后新增一个分区，两个输入框的校验与限流覆盖相同（0 到 2147483647 的整数）。顺带补上了这条校验文案在 7 种语言里的翻译（以前限流覆盖的报错也只显示英文）。

### 已知限制

- 网关只认自己登记过的素材组和素材。直接在火山控制台创建的不会出现在页面和 `/volc` 里，也不能被引用（管理员也不行）；直接在火山控制台删除的，网关记录还在，在网关删除时火山返回资源不存在，记录删不掉，仍占用户上限。目前没有导入和对账功能。
- 刷脸认证只用模拟的火山接口测过。火山在人还没完成认证时返回的具体错误码、`GetVisualValidateResult` 能否重复调用，都没有在真实账号上确认；网关把火山的任何错误都当作「还没完成」，所以需要用真实账号和手机实际走一遍。
- `/volc` 的调用方用自己的 `CallbackURL` 时，网关收不到认证结果：人没通过的认证要到 32 分钟后才判为失败，期间占一个素材组名额。
- 自动入库按「模型名含 `seedance-2`」和「路由以 `/contents/generations/tasks` 结尾」判断。插件以后如果改了原生路由的路径，或者出现新的 Seedance 系列命名，需要同步调整。等待素材生效会让请求多等几秒到两分钟。自动入库的素材同样占每用户素材上限，用户需要在素材库页面里自行清理 `auto-upload` 组。入库失败（包括选中渠道绑定的账号不接受该用户分组、组数已满）直接结束请求，不会换一个渠道重试；渠道绑定的账号要和它的 API Key 属于同一个火山账号，否则上游读不到素材。
- H5 链接里带有火山签发的临时凭证。按设计它要交给被认证的人，页面会显示二维码和复制按钮；网关不保存这个链接。

### 测试

- `pkg/volcark/client_test.go`：签名与火山文档的两个官方示例一致；`Call` 发出带签名的 Action 请求并解析 `Result`；火山错误带错误码和请求 ID 返回；推理地址格式的错误带出错误码和说明；无法解析的错误带响应开头，空响应写 HTTP 状态。
- 接口地址：后端拒绝火山和 BytePlus 的推理地址（`TestAssetLibraryAccountAPIRejectsInvalidAccounts`），前端表单对两者都显示原因且不提交（`asset-library-settings.test.tsx`，去掉这条校验后测试失败）。对真实地址核对过：火山 `ark.cn-beijing.volces.com` 和 BytePlus `ark.ap-southeast.bytepluses.com` 收到 AK/SK 签名请求时都返回 HTTP 403 和 `{"error":{"code":"UnsuportAuthentication",…}}`；`ark.cn-beijing.volcengineapi.com` 和 `ark.ap-southeast-1.byteplusapi.com` 对无效密钥都返回带错误码和请求 ID 的 `ResponseMetadata.Error`。
- `setting/asset_library_setting/config_test.go`：每个设置项的取值校验；全新安装时素材库关闭，也不拦截 `asset://`。
- `controller/asset_library_account_test.go`：
  - 创建 / 列表 / 修改都不返回 SK，AK 脱敏；修改时留空的 AK / SK 保留原值；false 与 0 能保存；
  - 非法账号（缺密钥、名称、地域、接口地址、负数配额、空分组）被拒且不入库；
  - 测试连接按启用的类型调用 `ListAssetGroups`，修改时用已保存的密钥签名，失败时返回火山的错误码与请求 ID；
  - 三种数据库：SQLite 3.50.4、MySQL 5.7.44、PostgreSQL 9.6.24 上建表、第二次迁移不再执行任何 `CREATE` / `ALTER`、增删改查与排序（`TEST_MYSQL_DSN` / `TEST_POSTGRES_DSN`）。
- 升级验证：用官方 `v1.0.0-rc.46` 镜像分别在三种数据库上建好库，再用本分支启动两次：都正常启动、日志无错误，新表结构正确。
- 前端 `integrations/__tests__/asset-library-settings.test.tsx`：账号列表只显示脱敏 AK；新增账号缺密钥时不提交；测试连接发送对话框里的值且不保存；编辑时密钥留空即保留；开关只保存改动的项。
- 第 2 步 `controller/asset_library_openapi_test.go`（模拟方舟服务）：
  - 建组选优先级最高的对应类型账号，转发的请求体带账号的项目，返回方舟的原始响应；超出每用户上限返回 `QuotaExceeded` 且不调火山；
  - 别人的组和素材 7 种操作都回 `ResourceNotFound`，且不调火山；List 看不到别人的资源；
  - 上传写入任务（平台、动作、额度 0、无渠道），`GetAsset` 读到 Active / Failed 后任务成功 / 失败并带失败原因；
  - 火山的错误原样返回且不留记录；超过账号每分钟上传次数返回 429；两种分页与互斥校验；不支持的 Action / Version；
  - `/volc` 令牌鉴权、无令牌时方舟格式的 401、素材库关闭时 404；任务轮询、超时清理和「是否有未完成任务」都跳过素材库任务。
  - 去掉归属查询里的 `user_id` 条件后，隔离测试失败。
  - `TestAssetLibraryUploadPassesModerationThrough`：`Moderation` 对象原样发给火山，不是对象时不调火山，`null` 不转发；去掉转发后测试失败。
- 第 2 步数据库：`TestAssetLibraryAccountsAcrossDatabases` 扩展到三张表和任务表：名称搜索在三种库上正确转义 `%` 与 `_`（用 `!` 作 ESCAPE），火山 ID 唯一，上传与任务一起写入且随素材失败而失败，删除组连带删除素材。再次用官方 rc.46 建库后升级两次，三种库都正常。
- 第 2 步本地端到端（全新 SQLite 实例 + Python 模拟方舟，模拟器用独立实现的签名算法验签）21 项：关闭时 404、测试连接、无令牌 401、建虚拟与真人组、上传、列表中的处理中状态、任务日志、`GetAsset` 变为 Active、后台同步把坏素材的任务判为失败（`FaceMismatch`）、按状态与页码列出、另一个用户 4 种操作都是 `ResourceNotFound` 且没有发到火山、网关校验的错误格式、删除组；模拟器收到的 11 次调用签名全部正确、项目全部是账号的项目。
- 前端 `usage-logs/__tests__/artifacts.test.ts`：素材上传任务不提供产物查看。
- 第 3 步 `controller/asset_library_openapi_test.go`：
  - `TestAssetLibraryReferenceCheck` 12 种请求：无引用、本人素材（返回账号）、转义斜杠、`\u` 转义、大写协议名、别人的素材、管理员、不存在、空 ID、处理中、跨账号、multipart；关闭时拦截开 / 关。去掉 JSON 解码遍历后，两个转义用例失败。
  - `TestAssetLibraryAccountFilterKeepsBoundChannels`：只有绑定了该账号的渠道通过过滤，过滤需要回填扩展配置。
- `service/channel_select_exclude_test.go` `TestSelectChannelForRequestKeepsAssetLibraryAccountChannels`：有内存缓存和直接查库两种模式都只选绑定渠道、账号不符时无可用渠道；去掉复核前的回填后，直接查库模式失败。
- 前端 `channels/lib/__tests__/channel-extend-switches.test.ts`：绑定账号写入 extend_config，不绑定发送 0，已有绑定能回填并标记为已配置。
- 第 3 步数据库：矩阵测试加入 `channel_extend`，三种库上绑定的保存、读取和清除都正确；用第 2 步版本建好的库在三种库上升级两次，新列都自动加上（默认 0），日志无错误。
- 第 3 步本地端到端（新版本 + 模拟方舟，两个渠道分别走 `/bound`、`/unbound`）12 项：
  - 绑定已保存；处理中的素材被拒；本人 Active 素材 6 次请求全部成功且全部发到绑定渠道，`asset://` 原样转发；
  - 另一用户直接引用、用转义斜杠引用都是 403，且没有请求发到上游；不带素材的请求仍会用到两个渠道；
  - 取消绑定后带素材的请求找不到渠道，也没有发到上游；关闭素材库且拦截开时 403，拦截关时照常转发。
  - 第 2 步的 `/volc` 端到端在新版本上重跑，20 项通过。
- 第 4 步 `controller/asset_library_openapi_test.go` `TestAssetLibraryConsoleEndpoints`：本人配置（已用数、上限、可建类型）；管理员列表带用户名、账号名和素材数，按用户 ID 筛选；查看别人素材组的素材；删除别人的素材组时用该账号的项目调用火山并删除记录，不存在时返回「未找到」；素材库关闭时页面接口都是 404。
- `service/authz/authz_test.go`：管理员的有效权限包含 `asset_library` 的读和写。
- `setting/asset_library_setting/config_test.go`：合规提示可以保存，去掉的 `verify_sessions_per_hour` 被当作未知设置拒绝。
- 前端 `asset-library/__tests__/asset-library-page.test.tsx`：
  - 素材库关闭时页面是 404，不请求配置接口；
  - 普通用户只看到本人的素材组和上限，没有「全部用户」；没有账号支持的类型不能新建；
  - 设置了合规提示时不勾选不能新建，勾选后按方舟的请求体调用；
  - 素材列表显示状态、失败原因和 `asset://`，预览加载失败时换成占位（去掉这个处理后测试失败）；按 URL 上传的请求体；
  - 管理员看到别人的素材组（用户名与 ID）和删除按钮。
- `hooks/__tests__/sidebar-config.test.tsx`：素材库启用时侧边栏有「素材库管理」，关闭时没有。
- 第 4 步浏览器端到端（新版本 + 模拟方舟，无头 Chrome）20 项：
  - 普通用户：侧边栏入口、本站 `/volc` 地址、上限显示，没有「全部用户」；
  - 新建素材组时显示合规提示，不勾选时「创建」不可用，建好后出现在列表、已用数加一；
  - 上传：URL 为空时「上传」不可用，上传后先显示处理中，不刷新页面就变为生效，显示 `asset://` ID；任务日志里有这条 `asset_library` 任务，状态成功，额度 0；
  - root：「全部用户」里有该用户的素材组（用户名与 ID），按名称筛选，查看素材；
  - 关闭素材库后页面是 404、侧边栏没有入口，重新打开后恢复；页面无未捕获的错误。中文界面截图核对过文案。
- 第 5 步 `controller/asset_library_openapi_test.go`：
  - `TestAssetLibraryFaceVerificationRecordsTheGroupForItsUser`：开白账号拒绝刷脸、刷脸账号拒绝直建，并互相提示；非法 CallbackURL 不调火山；发起时只把 CallbackURL 和账号的项目发给火山；任务进行中、额度 0，任务数据里没有令牌；别人查询 404 且不调火山；未完成时原样返回火山的错误；通过后按要求命名、登记到发起人名下、任务成功；再查不调火山；别人看不到这个素材组。
  - `TestAssetLibraryFaceVerificationLimitsAndEndings`：每小时次数用完返回 429 且不调火山；待完成的认证占素材组名额；回跳页上报未通过时认证失败，任务失败并记下结果码；未知令牌不调火山；后台同步登记没人查询的素材组；超时的认证判为失败。
  - 去掉归属查询里的 `user_id` 条件，或不再把待完成的认证计入名额，对应的测试失败。
- 第 5 步三种数据库（`TestAssetLibraryAccountsAcrossDatabases`）：`liveness_face_verify` 的保存与清除；认证记录和任务一起写入，令牌唯一，待完成计数和按检查时间列出；两个节点同时登记时只有一个成功，已登记的认证不会再被判为失败。
- 第 5 步前端：
  - `asset-library-page.test.tsx`：刷脸账号下真人人像标签页的「发起刷脸认证」；名称和合规提示的校验；发起时的请求体（回跳到本站页面）；二维码、等待提示和轮询请求；通过后弹窗关闭；失败时显示原因，可以重新发起。
  - `face-verification.test.tsx`：链接语言参数的替换与追加（其余参数逐字保留）；回跳页通过、未通过（附结果码）的显示和上报，没有令牌时不上报。
  - `asset-library-settings.test.tsx`：打开「真人人像」后才出现「需要刷脸认证」，保存时带上这个字段。
  - `task-artifacts-cell.test.tsx`：素材库的上传和刷脸认证任务不显示「制品」按钮（修复前这个测试失败）。
- 第 5 步接口端到端 24 项。模拟方舟增加了 H5 页面，有「通过」「不通过」两个链接，按文档把 `bytedToken`、`resultCode` 拼到 CallbackURL 后跳转。
  - 切换账号模式后直建被拒；发起时火山收到调用方的 CallbackURL 和账号的项目，不含 Name；另一用户查询 404 且不调火山；未完成时透传火山的错误。
  - H5 页面带 `lng=zh`，通过后跳回 CallbackURL 并带 `resultCode=10000`；查询拿到 GroupId，素材组在本人的列表里且按要求命名，火山收到了改名请求；另一用户读不到；可以往里上传素材。
  - 任务日志里是成功、额度 0 的刷脸认证任务，任何任务都不含令牌。
  - 没人查询时，后台同步登记了另一用户的素材组。
  - 回跳页上报未通过后，查询返回 `VerificationFailed`，任务失败并带原因；未知令牌得到同样的回答且不调火山。
  - 超过每小时次数返回 429 且不调火山；关闭素材库后回跳接口 404；所有火山调用的签名和项目都正确。连续跑两次都通过。
- 第 5 步浏览器端到端 17 项（中文界面，电脑和手机两个标签页）：发起刷脸认证、合规提示、二维码；手机通过后电脑上的弹窗自动关闭、列表出现新素材组；手机未通过时显示结果码，电脑弹窗显示原因并可重新发起；任务日志显示「刷脸认证」和失败原因，「制品」列是「-」；系统设置里账号显示「真人人像（刷脸认证）」，编辑时开关是开的。第 2、3、4 步的端到端在新版本上重跑，分别 20、12、20 项通过。
- 第 5 步数据库：三种数据库的矩阵测试通过（MySQL 5.7.44、PostgreSQL 9.6.24）。官方 rc.46 建的库、第 3 步版本建的库（预先写入一个账号）和空库，分别在 SQLite、MySQL、PostgreSQL 上用新版本启动两次，都正常、日志无错误。新列在三种库上都是可空布尔，已有账号通过接口读出来是关（保持直接建组）；新表的 `byted_token` 唯一索引都在。
- 第 6 步 `TestAssetLibraryAutoUploadsReferenceURLs`（模拟方舟）：开关默认关闭时不处理；打开后 `reference_image` / `reference_video` 的 URL 换成 `asset://`，`first_frame` 和已有的 `asset://` 不动，并自动建 `auto-upload` 组；同一 URL 再次请求不重复上传；Seedance 1.x 不处理；Seedance 2.0 的 9 张图 + 1 个视频照常入库，10 张图不上传、请求原样放行；Seedance 2.5 的 10 张图全部入库（让 2.0 也用 2.5 的上限，或改回「总数最多 9 个」，测试都会失败）；火山判为失败时返回火山的原因。去掉复用逻辑或角色过滤后，测试失败。模拟方舟改为在 `GetAsset` 里返回上传时的素材名，与真实方舟一致。
- 第 6 步三种数据库：矩阵测试加入按名称精确查找素材组和素材，失败的素材不会被复用（SQLite、MySQL 5.7.44、PostgreSQL 9.6.24）。没有表结构变化。
- 2026-11-25「先选渠道再入库」：
  - `TestAssetLibraryAutoUploadsReferenceURLs` 改为传入账号：入库进指定账号的 `auto-upload` 组；账号为 0（渠道没绑定）时不上传、不调火山；指定优先级较低的账号时在那个账号另建一个组、重新上传。
  - `TestAssetLibraryAutoUploadFollowsTheSelectedChannel`：选中绑定了账号的渠道时，请求体改为 `asset://`、插件按新请求体重新解析、重试只能选同一账号的渠道；其他路由（`/v1/videos`）不处理；火山判为失败时返回 400 和火山的原因。
  - `TestNativeSeedanceReferencesFollowTheSelectedChannel`（原生路由 → 选定渠道 → 豆包插件组装上游请求，模拟方舟）：绑定了账号的火山渠道，上游收到 `asset://`，素材进绑定的账号；没绑定的 BytePlus 渠道（`dreamina-seedance-2-0-260128`），上游收到原始 URL 和 `dreamina-` 模型名，不调火山。去掉选渠道后那一步调用时，这个测试失败。
  - 三种数据库：`TestAssetLibraryAccountsAcrossDatabases` 加了按账号查找 `auto-upload` 组（另一个账号查不到），SQLite 3.50.4、MySQL 5.7.44、PostgreSQL 9.6.24 都通过。只改了查询条件，没有表结构变化。
- 第 6 步前端 `asset-library-settings.test.tsx`：打开自动入库开关后保存 `asset_library_setting.auto_upload_references`。
- 第 6 步本地端到端（本地实例 + 豆包插件 + 模拟方舟，模拟方舟记录上游实际收到的视频请求体）10 项：
  - 开关关闭时 URL 原样到达上游；打开后上游收到 `asset://`，网关先调用了 `CreateAsset`，约 4 秒后素材生效，素材在用户的 `auto-upload` 组里；
  - 同一 URL 第二次请求直接复用，不再上传；`first_frame` 原样；火山判为失败时返回 400 和火山原因，请求没有发到上游。
  - 第一版把改写放在 `Distribute` 里，端到端测试发现上游仍收到原 URL（插件已在之前解析了请求体），因此改为现在的位置。
- 第 7 步：
  - `TestAssetLibraryUserLimitsOverrideTheGlobalOnes`（全局 2 组 / 3 素材）：覆盖为 3 组、不限素材的用户能建第 3 个组、第 4 个被拒，能传 4 个素材；页面配置返回 3 / 0；另一个用户仍按全局在第 3 个组被拒；只保留组覆盖时，素材上限回到全局，第 5 个素材被拒。让组数检查忽略覆盖后测试失败。
  - `TestAssetLibraryAccountsAcrossDatabases` 在 SQLite 3.50.4、MySQL 5.7.44、PostgreSQL 9.6.24 上：显式的 0 能存取（不会变成「继承」）；把一行的 `asset_library` 置为 NULL（模拟加列前写入的行）后，读取得到「无覆盖」，清掉该行的限流覆盖后整行被删除。判空去掉 `COALESCE` 后测试失败。
  - 前端 `users/components/__tests__/asset-library-limits.test.tsx`：打开抽屉显示已保存的值、空的显示「继承」，填 0 后提交 `{max_groups_per_user: 5, max_assets_per_user: 0}`；两项清空提交 `{}`；负数显示校验错误且不提交。
  - 升级：三种数据库各三种起点（全新库、官方 `v1.0.0-rc.46` 建的库、上一版 fork 建的库且 `user_extend` 里有一行限流和折扣），新版本各启动两次都正常；第一次启动执行 `ALTER TABLE user_extend ADD asset_library text`，第二次不再改这张表；旧行的两列原样保留，新列为 NULL。
  - 本地端到端（实例 C，中文界面）11 项：抽屉里有新分区、初始为空、负数被拦下；保存后接口返回覆盖值，重新打开显示保存的值；该用户的配置返回自己的上限，通过 `/volc` 建组能超过全局上限并在自己的上限处被拒；另一个用户仍是全局值；该用户的素材库页面显示「素材组：28 / 28」「素材：21 / ∞」；清空两项后覆盖删除、回到全局值；页面无报错。

---

## 39. 渠道级出站指纹与 HTTP/3

### 动机

网关发给上游的请求带着 Go 的特征，其中大部分改请求头覆盖不了：

- TLS ClientHello 是 Go `crypto/tls` 的，JA3 / JA4 固定；
- HTTP/2 的 SETTINGS、WINDOW_UPDATE 与伪头顺序是 `net/http` 的；
- 请求头顺序每次不同，请求自己没带 User-Agent 时发 `Go-http-client/2.0`；
- 转发时多出一个值为空的 `Accept:` 请求头；
- 渠道测试固定发 `hi` 和 `max_tokens: 16`。

这一节让管理员按渠道选择这些特征。每一项都是渠道级开关，默认关闭：渠道不选指纹配置、协议不选 HTTP/3、不填测试消息时，仍走原来的 Go 传输和原来的测试请求。

### 行为

开关层级：

| 层级 | 位置 | 存储 | 默认 | 作用 |
|---|---|---|---|---|
| 全局总开关 | 系统设置 →「出站指纹」→「允许使用指纹配置」 | `fingerprint_setting.enabled` | 开 | 关闭后所有渠道立即回到原生 Go 传输，不用重启；渠道上的选择保留，重新打开后恢复 |
| 指纹配置 | 同一节的配置列表 | `fingerprint_setting.profiles`（JSON 数组，最多 32 个） | 空 | 只是定义，没有渠道选用就不影响任何请求 |
| 渠道选择 | 渠道编辑 →「渠道额外设置」→「指纹配置」 | 渠道 `setting.fingerprint_profile` | 关闭 | 只有选了配置的渠道按该配置出站 |
| HTTP/3 | 渠道「HTTP 协议」的 `HTTP/3 (QUIC)` 选项 | 渠道 `setting.http_protocol = "http3"` | 自动 | 该渠道强制走 QUIC |
| 测试请求 | 渠道「测试消息」「测试最大 Tokens」 | 渠道 `setting.test_message` / `setting.test_max_tokens` | 空 / 0 | 替换该渠道测试请求的提示词与输出上限 |

指纹配置的字段（除 `name` 外都可以留空，留空的部分沿用 Go 的默认行为）：

- `name`：1–64 个字母、数字、`.`、`_`、`-`，不能重名。渠道按名称选用，所以界面上保存后不能改名。
- `tls_preset`：内置的 ClientHello，取值 `chrome_120`、`chrome_120_pq`、`chrome_131`、`chrome_133`、`edge_106`、`firefox_120`、`ios_14`、`safari_16_0`。
- `tls_client_hello`：自己抓到的 ClientHello 的十六进制，可以是整条 TLS 记录（`16…`）或握手消息（`01…`），空格、换行、冒号会被忽略，最长 32 KiB。与 `tls_preset` 只能填一个。恢复旧会话的抓包（带 PSK 扩展）会被拒绝，要抓客户端的第一条连接；保存时会用它实际构造一次握手，构造不出来的也被拒绝。
- `http2_fingerprint`：`SETTINGS|WINDOW_UPDATE|PRIORITY|伪头顺序`，写法与常见 HTTP/2 指纹报告一致，例如 `1:65536;2:0;4:4194304;6:262144|15663105|0|m,a,s,p`。
  - SETTINGS 最多 16 项：`1` 不超过 65536，`2` 必须是 0，`4` 在 65535–4194304 之间，`5` 只能是 16384，`6` 不小于 16384；
  - WINDOW_UPDATE 必填；
  - PRIORITY 是 `0` 或若干个 `stream:exclusive:dependency:weight`；
  - 伪头顺序是 `m`、`a`、`s`、`p` 各出现一次。
- `http2_header_priority`：每个 HEADERS 帧携带的优先级，`exclusive:dependency:weight`，例如 `1:0:256`。
- `header_order`：请求头名称列表（最多 64 个，不重复），按列出的顺序发送；没列出的请求头排在后面。
- `user_agent`：请求自己没有 User-Agent 时发送，最长 512 字节。

选了配置的渠道：

- HTTP 转发和渠道测试都按配置出站；可以与代理、`http1`、HTTP/2 连接分片、`tls_insecure_skip_verify` 组合。上游证书照常校验。
- Realtime WebSocket（`/v1/realtime`）的握手用同一个 ClientHello（ALPN 只留 `http/1.1`），握手请求头按 `header_order` 排，`user_agent` 同样生效。
- 值为空的 `Accept` 与 `Content-Type` 不再发出。没选配置的渠道不变。
- 请求自己没有 User-Agent 且配置没填 `user_agent` 时，发 Go 原来会发的值：连接只能是 HTTP/1.1 时（渠道选了 `http1`、抓包的 ALPN 不含 `h2`、上游是明文 `http`）发 `Go-http-client/1.1`，否则发 `Go-http-client/2.0`。
- 配置不存在或无法使用时，请求直接失败，不会退回 Go 的指纹。
- 编辑或删除配置、关闭总开关后，用旧配置建立的连接被丢弃，下一个请求用新连接。

HTTP/3：

- 强制 QUIC，不回退到 TCP；上游不支持 HTTP/3 时请求失败。
- 不能与代理、指纹配置、多个连接分片同时使用，保存时拒绝。环境变量指定了代理时请求也被拒绝，不会绕过代理直连。
- 没有指纹配置可用：QUIC 的 ClientHello 是 quic-go 的，请求没带 User-Agent 时发 `quic-go HTTP/3`。
- Realtime WebSocket 仍走 TCP。

测试请求：

- `test_message`：替换对话类测试请求里的 `hi`，最长 4096 字节，不能只有空白；留空用内置的 `hi`。
- `test_max_tokens`：替换测试请求的输出上限，0–65536；0 用各请求格式内置的上限（16 / 50 / 3000 等）。Responses 格式原来不带上限，填了之后带 `max_output_tokens`。
- 手动测试和定时测试都使用。Embedding、Rerank 等非对话测试不受影响；Responses compaction 只用测试消息，不带上限。
- 与 §36 的「最大 Token 参数」可以同时使用：§36 决定字段名，这里决定数值。

接口与权限：

- `GET /api/channel/fingerprint_profiles`（权限 `authz.ChannelRead`）：返回总开关、配置名称列表与可选的 TLS 预设名称，不含配置内容。只有渠道权限、读不到系统设置的管理员靠它选择配置。
- 保存 `fingerprint_setting.*` 时校验，失败则不保存，例如：
  - `fingerprint profile "chrome" is still selected by channel #8 (chrome-shards); clear it on the channel first`（删除仍被渠道选用的配置）；
  - `http2_fingerprint: setting 4 (INITIAL_WINDOW_SIZE) must be between 65535 and 4194304`；
  - `unknown tls_preset "chrome_999" (available: …)`。
- 保存渠道时校验，例如：
  - `fingerprint profile "nope" does not exist`；
  - `fingerprint_profile cannot be used when http_protocol is http3`；
  - `proxy cannot be used when http_protocol is http3`；
  - `http2_connection_shards must be 1 when http_protocol is http3`；
  - `test_message must not be blank`。

### 实现

- `setting/fingerprint_setting/config.go`：
  - 配置结构、解析与校验（`ParseProfiles`、`ParseHTTP2Fingerprint`、`ParseHTTP2HeaderPriority`）；
  - 只读快照：`IsEnabled`、`Names`、`Lookup`、`Revision`（配置内容的标识）；
  - `model/option.go` 的 `handleConfigUpdate` 在 `fingerprint_setting.*` 变化后调用 `Refresh()`，`Refresh` 再通知 `OnChange` 注册的监听者。
- `service/http_transport_policy.go`：
  - `HTTPTransportPolicy` 多 `Fingerprint` / `FingerprintRevision`，只有渠道选了配置且总开关打开时才填；
  - 客户端缓存键追加 `|fp|名称|修订`，所以不同配置、同一配置的不同版本不会共用连接；
  - `http3` 与 `http1` 一样作为协议取值。
- `service/http_client.go`：
  - `newHTTPClientFromPolicy` 开头先分流：`http3` → `newHTTP3Client`，有指纹 → `newFingerprintHTTPClient`，其余走原来的代码；
  - 指纹或 HTTP/3 客户端建不出来时返回错误，不退回原生传输。
- `service/http_fingerprint.go`：
  - TLS：`github.com/refraction-networking/utls`。预设用 utls 的 `ClientHelloID`；自定义抓包用 `utls.Fingerprinter` 解析成 `ClientHelloSpec`。渠道选了 `http1` 时把 ALPN 改成只有 `http/1.1`。证书校验沿用渠道原来的 `tls.Config`。
  - HTTP：`github.com/imroc/req/v3` 的 Transport，连接池大小、各种超时、代理、拨号函数、缓冲区、HTTP/2 健康检查都从 `newRelayHTTPTransport()` 复制，所以只有指纹不同。关闭了 req 的自动转码，响应体与 `net/http` 一致。
  - `fingerprintRoundTripper`：去掉值为空的 `Accept` / `Content-Type`，补默认 User-Agent，按 `header_order` 与伪头顺序发送。
  - 连接分片复用原来的 `shardedRoundTripper`。
  - `init` 里注册 `OnChange`：`removeStaleFingerprintClients` 把配置已改、已删或总开关已关的客户端从缓存里删除并关闭空闲连接。
  - `ValidateFingerprintOption`：保存前的校验，包括「仍被渠道选用的配置不能删除」。
- `service/http_fingerprint_websocket.go`：`ConfigureFingerprintWebSocketDialer` 在 `relay/channel/api_request.go` 的 `DoWssRequest` 里调用。没选配置时不动 dialer；选了配置时自己拨号（含 HTTP / SOCKS5 代理）并用配置的 ClientHello 握手，`orderedHandshakeConn` 重排握手请求头。
- `service/http3_client.go`：`github.com/quic-go/quic-go` 的 `http3.Transport`，全进程共用两个（校验证书与不校验证书各一个）。`http3RoundTripper` 补上 `ResponseHeaderTimeout`（quic-go 没有对应设置）。
- `relaykit/dto/channel_settings.go`：`ChannelSettings` 多 `fingerprint_profile`、`test_message`、`test_max_tokens`；`ValidateHTTPTransport` 接受 `http3` 并拒绝不能组合的设置；新增 `ValidateTestRequest`。`model/channel.go` 的 `ValidateSettings` 调用它，并检查所选配置存在。
- `controller/channel-test.go`：`buildTestRequest` 从渠道设置取测试消息与上限，没有设置时生成的请求与原来相同。
- `controller/channel.go` `GetChannelFingerprintProfiles` + `router/channel-router.go` 的路由；`controller/option.go` `UpdateOption` 的校验块。
- 前端：
  - 系统设置：`system-settings/integrations/fingerprint-settings-section.tsx`（总开关与列表）、`fingerprint-profile-list.tsx`、`fingerprint-profile-dialog.tsx`、`fingerprint-profile-schema.ts`（与后端相同的限制）；
  - 渠道：`channels/components/channel-fingerprint-profile-setting.tsx`、`channel-test-request-settings.tsx`，`channel-mutate-drawer.tsx` 的协议选择多一项 HTTP/3；`lib/channel-form.ts` 负责 `setting` JSON 的读写与组合校验。
  - 已被删除的配置在渠道里仍显示为当前选择，直到手动关闭，打开渠道不会悄悄清掉它；总开关关闭时在该字段下提示。
- 依赖：`utls` v1.8.2、`req/v3` v3.61.0、`quic-go` v0.61.0（见 `THIRD-PARTY-LICENSES.md`）；它们连带把 `golang.org/x/{crypto,net,sync,sys,text}`、`brotli`、`klauspost/compress` 升了小版本。
- 计费：没有改动计费代码。`test_max_tokens` 由管理员在渠道上设置，上限 65536。

### 已知限制

- HTTP/2：
  - `INITIAL_WINDOW_SIZE` 最大 4194304，Chrome 的 `4:6291456` 填不了；`MAX_FRAME_SIZE` 只能是 16384。
  - 配置没填 `http2_fingerprint` 时，SETTINGS 是 Go 原来的值少一个 `5:1048576`（`2:0;4:4194304;6:10485760|1073741824|0|a,m,p,s`），与没选配置的渠道不完全相同。
- TLS：
  - Chrome 系预设每条连接都会打乱扩展顺序（与真实 Chrome 一样），所以原始 JA3 每次不同，排序后的 JA3（JA3n）与 JA4 稳定。
  - 预设只与 utls 自己的参考握手比对过，没有与真实浏览器的抓包比对。
- 默认 User-Agent：HTTPS 上游在 ALPN 里收到了 `h2` 却协商成 HTTP/1.1 时，仍发 `Go-http-client/2.0`（发请求前还不知道协商结果）。配置里填了 `user_agent` 就没有这个问题。
- HTTP/3：
  - 不回退、不能走代理、没有指纹配置；值为空的 `Accept:` 仍会发出。
  - QUIC 连接全进程共用，空闲连接不受 `RELAY_IDLE_CONN_TIMEOUT` 控制；响应头超时把建连和上传请求体的时间也算在内。
- WebSocket：火山、讯飞适配器自己的 WebSocket 拨号不走这里，仍是原生 Go。经 SOCKS5 代理的 WebSocket 路径没有测试。
- 前端：后端的拒绝信息（例如「仍被渠道选用」）原样显示英文；`HTTP/3 (QUIC)`、`TLS ClientHello` 两个标签没有译文；没有运行 `i18n:sync`。
- 只在本地抓包上游上验证过，没有对真实供应商的接口验证「换了指纹之后对方是否接受」。

### 测试

- `service/http_fingerprint_test.go`（测试用的服务端记录收到的 ClientHello、HTTP/2 帧与请求头）：
  - `TestFingerprintClientHello`：没有 TLS 部分的配置保持 Go 的 ClientHello；预设与 utls 的参考握手一致；自定义抓包重放后密码套件与 ALPN 一致，走自动协议时发 `Go-http-client/2.0`；只提供 `http/1.1` 的抓包留在 HTTP/1.1 并发 `Go-http-client/1.1`。
  - `TestFingerprintRequestHeaders`：HTTP/1.1 与 HTTP/2 下的请求头顺序、默认与配置的 User-Agent、空 `Accept` 被去掉、SETTINGS / WINDOW_UPDATE / PRIORITY / 伪头顺序 / HEADERS 优先级；自动协议的配置遇到明文 HTTP 上游发 `Go-http-client/1.1`。
  - `TestFingerprintWebSocketDial`：没选配置时 dialer 不变；选了配置时握手的 ClientHello 与请求头顺序来自配置；配置不存在时拨号失败。
  - `TestFingerprintResponseBodyParity`：有无配置结果相同，gzip 响应照常解压，GBK 响应体不被转码。
  - `TestFingerprintChannelSwitch`：没选配置的渠道拿到原来的客户端；上游证书仍被校验；编辑配置后换新客户端；配置缺失时请求失败而不是用原生客户端；总开关关闭后所有渠道回到原生客户端。
  - `TestValidateFingerprintOption`、`TestFingerprintProfileOptions`：保存前的各项拒绝；选项接口只返回名称。
- `service/http_client_transport_test.go` `TestHTTP3ChannelTransport`：渠道选 `http3` 后请求以 HTTP/3 到达；与代理、指纹配置组合被拒绝；响应头超时生效。
- `controller/channel_test_request_test.go` `TestChannelTestRequestUsesChannelTestSettings`：23 种情况。没有设置时各格式的请求体与原来相同；设置后对话、o 系列、thinking、Claude、Gemini、Responses、Codex 的提示词与上限被替换；Embedding、Rerank 忽略设置。
- `relaykit/dto/channel_settings_test.go` `TestChannelSettingsValidateTestRequest`、`TestChannelSettingsValidateHTTPTransport`，`model/channel_settings_test.go` `TestChannelValidateSettingsRejectsInvalidHTTPTransport`，`router/channel_router_test.go`（新路由的权限）。
- 前端：
  - `channels/lib/__tests__/channel-transport-settings.test.ts` 7 项：不设置时 `setting` 里没有这些键；已存的配置、HTTP/3、测试请求读出后原样存回；HTTP/3 与代理、指纹配置、多分片的组合被拒绝；指纹配置可以与代理、HTTP/1.1 组合；测试请求的上下限与后端一致。
  - `channels/components/__tests__/channel-configuration.test.tsx` 新增 7 项：选择配置并保存；已删除的配置保持选中；总开关关闭时的提示；选 HTTP/3 时指纹配置与分片被关掉；HTTP/3 加代理在保存前被拦下；测试请求的显示、修改与清空。
  - `system-settings/integrations/__tests__/fingerprint-settings.test.tsx` 8 项：列表显示；添加时保存整个列表并省略留空的部分；重名与非十六进制抓包在保存前被拒绝；编辑时名称不可改；删除；后端拒绝删除时确认框保持打开；保存总开关。
- 已运行：`go test ./service/ -count=1` 通过；前端全量 248 个文件 2816 项通过，`tsgo -b`、`oxlint`、`oxfmt --check` 无输出。
- 本地端到端（SQLite，由工作区构建的网关；本地抓包上游同时监听 TCP 的 h2 / http1.1 和 UDP 的 HTTP/3，记录每条连接的 ClientHello（JA3、JA3n、JA4、ALPN）和每个请求的协议、HTTP/2 帧、请求头顺序与请求体）。参考值由同一台机器上的客户端直连抓包上游得到。
  - 没选配置的渠道：JA3 `03117a8ed39ef02427ebbc39f121275c`、JA4 `t13d1312h2_f57a46bbacb6_f50d94e863eb`，与 Go 直连相同；HTTP/2 为 `2:0;4:4194304;5:1048576;6:10485760|1073741824|0|a,m,p,s`；User-Agent `Go-http-client/2.0`；有空的 `Accept:`；两次请求的请求头顺序不同。
  - 选了 `chrome_133` 配置的渠道（`http2_fingerprint` 为上面的例子，`http2_header_priority` 为 `1:0:256`，配置了 `header_order` 与 `user_agent`）：
    - JA3n `8e19337e7524d2573be54efb2b0784c9`、JA4 `t13d1516h2_8daaf6152771_d8a2da3f94cd`，与 utls `chrome_133` 的参考相同；四条连接的原始 JA3 各不相同；
    - HTTP/2 为 `1:65536;2:0;4:4194304;6:262144|15663105|0|m,a,s,p`，HEADERS 优先级 `1:0:256`；
    - 请求头顺序 `content-type, user-agent, authorization, accept-encoding, content-length`，User-Agent 是配置的值，空的 `Accept:` 没有了；流式请求的 `Accept: text/event-stream` 保留并排在配置的位置；
    - 多个请求复用同一条连接；配了 2 个分片的渠道开出两条连接，指纹相同。
  - 同一配置加 `http1`：HTTP/1.1，ALPN 只有 `http/1.1`，JA3n 不变，JA4 变为 `t13d1516h1_8daaf6152771_d8a2da3f94cd`。
  - 自定义抓包（把三个客户端的 ClientHello 存成配置，再比较网关发出的握手）：

    | 抓包来源 | 网关发出的 JA3 / JA4 | 协议 | 默认 User-Agent |
    |---|---|---|---|
    | curl 8.7.1 | `375c6162a492dfbf2795909110ce8424` / `t13d4907h2_0d8feac7bc37_7395dae3b2f3`，与 curl 相同 | HTTP/2 | `Go-http-client/2.0` |
    | Node 20 fetch（ALPN 只有 `http/1.1`） | `1a28e69016765d92e3b381168d68922c` / `t13d5911h1_a33745022dd6_1f22a2ca17c4`，与 Node 相同 | HTTP/1.1 | `Go-http-client/1.1` |
    | Python urllib（TLS 1.2，无 ALPN） | `047bfa6321a7921f57d5b91d04dcedaf` / `t12d380500_10ed599f3404_67a080e8974e`，与 Python 相同 | HTTP/1.1 | `Go-http-client/1.1` |

    Node 那一行第一次抓到的是 `Go-http-client/2.0`（走 HTTP/1.1 却报 2.0）。默认 User-Agent 因此改成按连接能用的协议决定，并补了上面两条单元测试断言；去掉这个判断后两条断言失败。
  - 只配 `user_agent` 与 `header_order` 的配置：ClientHello 与 Go 相同，User-Agent 与顺序来自配置，SETTINGS 少 `5:1048576`（见已知限制）。
  - `http3` 渠道：请求以 `HTTP/3.0` 到达，User-Agent `quic-go HTTP/3`。
  - 总开关：关闭后 `chrome_133` 渠道与 Node 抓包渠道的下一个请求就是 Go 的 ClientHello、Go 的 HTTP/2 参数、`Go-http-client/2.0` 和空的 `Accept:`，网关没有重启；`/api/channel/fingerprint_profiles` 返回 `enabled: false`；重新打开后下一个请求在新连接上恢复 `chrome_133`。
  - 运行中把配置改成 `firefox_120` 并换 User-Agent：该渠道与分片渠道的下一个请求在新连接上是 JA3 `b5001237acdf006056b409cc433726b0`、JA4 `t13d1715h2_5b57614c22b0_5c2c66f702b0`（与 utls `firefox_120` 的参考相同）和新的 User-Agent；改回后恢复。
  - 渠道测试：没有设置的渠道发 `{"model":"m-stock","messages":[{"role":"user","content":"hi"}],"stream":false,"max_tokens":16}`；设置了测试消息和 64 的渠道发 `{"model":"m-chrome","messages":[{"role":"user","content":"Reply with the single word pong."}],"stream":false,"max_tokens":64}`，并带着该渠道的指纹；两次测试都成功。
  - Realtime WebSocket（客户端收到了上游的 `session.created`）：
    - 没选配置的渠道：握手 JA4 `t13d131100_f57a46bbacb6_f50d94e863eb`，User-Agent `Go-http-client/1.1`；
    - 选了配置的渠道：JA3n `8e19337e7524d2573be54efb2b0784c9`、JA4 `t13d1516h1_8daaf6152771_d8a2da3f94cd`，User-Agent 是配置的值，请求头以 `User-Agent, Authorization, Host` 开头，空的 `Content-Type` 没有了。
  - 拒绝 13 项，都返回 `success: false` 且没有保存：删除仍被选用的配置、`http3` 加指纹配置 / 代理 / 2 个分片、渠道选不存在的配置、空白测试消息、`4:6291456`、`5:1048576`、无法解析的抓包、同时填预设与抓包、未知预设、非布尔的总开关、重名。
  - 网关日志里没有 panic。
  - 没有覆盖：代理路径、明文 HTTP 上游（只有单元测试）、真实供应商的接口。

## 40. Gemini 原生响应省略 null 字段

### 动机

google-genai Java SDK（客户报错时用的是 1.59.0）把响应里的很多字段建模为可选值，读到显式的 `null`（例如 `"safetyRatings": null`）会抛 `JsonMappingException`。上游 issue 是 googleapis/java-genai#758，修复 PR #1362 截至 2026-11-12 仍未合并。

Gemini 自己从不发 `null`，客户端却可能在两处收到：

- 本网关把 OpenAI / Claude / Responses 格式的上游响应转成 Gemini 格式时，`finishReason`、`parts`、`safetyRatings`、三个 `*TokensDetails` 没有值就写成 `null`；流式的每一帧都带 `"finishReason": null`。
- Gemini / Vertex AI 渠道原样转发上游字节。上游如果是另一个把响应解析后重新写出的网关，客户端收到的就是它写出的 `null`。

### 行为

- 转换路径（没有开关）：上面这些字段没有值时不再写出，空的 `safetyRatings`、`parts` 也省略。解析结果和计费不变。
- 原生转发路径（渠道开关，默认关闭）：渠道编辑 →「请求与响应」→「请求处理」→「Gemini 响应省略 null 字段」，存为渠道 `setting.gemini_omit_null_fields`。只在 Gemini（24）和 Vertex AI（41）渠道上显示和保存。开启后，Gemini 原生 `generateContent` 的响应和 `streamGenerateContent` 的每个 SSE 帧在写给客户端之前删掉值为 `null` 的对象成员：
  - 数组里的 `null` 保留；
  - `args` 和 `response`（`functionCall.args`、`functionResponse.response`，类型是 `google.protobuf.Struct`，里面的 `null` 是调用方的值）原样保留；
  - 其余成员的顺序和值的原文不变，网关不认识的字段（`modelVersion`、`responseId` 等）保留；重写后的文档没有 token 之间的空白；
  - 不含 `null` 这四个字母的响应不解析，原样转发。
- 开关关闭时与原来相同。

### 实现

- `relaykit/dto/gemini.go`：上述字段加 `omitempty`。
- `relaykit/dto/channel_settings.go`：`GeminiOmitNullFields`。
- `relay/channel/gemini/relay-gemini-native.go`：`omitGeminiNullFields` 用 moego `ojson` 遍历响应并复制原文；`GeminiTextGenerationHandler` 写回前、`GeminiTextGenerationStreamHandler` 每帧写出前，按渠道开关调用。Vertex AI 渠道共用这两个处理函数。
- 前端：`constants.ts` 的 `GEMINI_NULL_FIELD_CHANNEL_TYPES`；渠道表单的读取与保存（只在开启且渠道类型匹配时写入 `setting`）；「请求与响应」标签的已配置标记；渠道编辑抽屉里的开关；七个语言文件各 2 个 key。

### 已知限制

- 只处理 Gemini 原生生成接口，embedding、countTokens 和图片接口不处理。
- 开启后，含 `null` 的响应要完整遍历并重写一次；大的图片响应在 base64 里碰巧出现 `null` 时也会重写，内容不变。
- 转换路径仍写出 `toolUsePromptTokenCount: 0` 这类补零的计数，SDK 能读。
- 没有用 Java SDK 实测。

### 测试

- `relaykit/dto/gemini_response_test.go`：`TestGeminiChatResponseMarshalLeavesUnsetFieldsOut` 3 项（解析后的上游响应、没有内容 / 结束原因 / 安全评级的帧、没有候选），断言写出的 JSON 与期望相同且不含 `null`。改字段之前 3 项都失败，输出里有 `"safetyRatings":null` 等。
- `relay/channel/gemini/relay_gemini_usage_test.go`：`TestGeminiTextGenerationHandlersOmitNullFieldsWhenTheChannelAsks` 5 项：非流式和流式在开关关闭时字节不变、开启时去掉 `null` 成员（数组里的 `null`、`functionCall.args` 里的 `null` 和字符串里的 `null` 保留，`modelVersion` 保留），以及不含 `null` 的响应开启后字节不变。以下 5 个改动都会让它失败：不保留 Struct 成员、连数组里的 `null` 一起删、流式不处理、非流式不处理、去掉不含 `null` 时的快速路径。
- `relaykit/relayconvert` 的 golden 快照更新了 9 个文件（`*_to_gemini` 的流式事件，以及带 Gemini 用量附带数据的 `gemini_to_*`），只少了 `null` 和空数组。流式快照里不参与比较的 `usage` 段保持原样。
- 前端 `channel-configuration.test.tsx` 新增 3 项：Gemini 渠道已保存的开关让「请求与响应」显示已配置，关掉后保存的 `setting` 不再带这个键；打开后保存为 `gemini_omit_null_fields: true`；OpenAI 渠道不显示开关，也不因为残留的设置显示已配置。实现之前前两项失败。
- 已运行：`gofmt -l` 无输出；`go build ./...`；`go vet ./relay/channel/gemini`；根模块 `go test ./... -count=1` 通过；relaykit 里 `GOWORK=off go vet ./...`、`GOWORK=off go build ./...`、`GOWORK=off go test ./... -count=1` 通过；前端全量 249 个文件 2830 项通过，`tsgo -b`、`oxlint`、`oxfmt --check`（改动的文件）通过。
- 没有覆盖：真实上游和 Java SDK、浏览器里的渠道编辑页。数据库没有改动（新键放在已有的渠道 `setting` JSON 里），没有跑 MySQL / PostgreSQL。

---

## 41. 生图接口接受表单与缺 Content-Type 的请求体

### 动机

客户（user 38）用 `gpt-image-2.5-sunburst` 调 `POST /v1/images/generations`，偶尔收到 `No available channel for model dall-e under group default (distributor)`（截至 2026-11-24 的 7 天里共 6 次，成对出现，同一客户端的其他请求正常）。原因是 `middleware/distributor.go` 的 `getModelRequest` 只在 `Content-Type` 为 JSON 或 `x-www-form-urlencoded` 时读请求体里的 `model`：`multipart/form-data` 不读，没有 `Content-Type` 时读出来是空的；读不到时上游把模型默认成 `dall-e` 去选渠道，站点没有 `dall-e` 渠道，就报上面那句话。这几个请求具体是哪种格式查不到（new-api 不记请求头，前置网关的日志拿不到），所以三种都处理。

即使模型读到了，后面也走不通：普通转发用 `GetAndValidOpenAIImageRequest` 解析请求体，生图只认 JSON（表单字段都是字符串，`"n":"2"` 解析失败），插件的 `openai_image` 协议也只接受 JSON（`pkg/jsplugin/routing.go` 的 `generate` 操作 `BodyKinds: BodyJSON`）。

### 行为

`POST /v1/images/generations` 在鉴权之后、读模型之前统一成 JSON 请求：

- 没有 `Content-Type`、请求体以 JSON 对象开头（允许前导空白与 BOM）：只把 `Content-Type` 标为 `application/json`，请求体不变。
- `multipart/form-data`（不含文件）与 `application/x-www-form-urlencoded`：表单字段转成 JSON 对象，替换请求体并把 `Content-Type` 改为 `application/json`。`n`、`output_compression`、`partial_images`、`frame_count`、`frame_duration_ms`、`seed` 转为整数，`stream`、`watermark`、`watermark_enabled` 转为布尔，`parameters`、`extra_fields` 按 JSON 解析，其余保持字符串；同名字段出现多次时为字符串数组；类型字段为空时省略。整数 / 布尔 / JSON 写错返回 400（如 `n must be an integer`）。
- 含文件的 multipart：返回 400 `/v1/images/generations does not take files; send image inputs to /v1/images/edits`。把文件丢掉会生成一张不相关的图并照常扣费，所以不转换。
- 之后仍读不到模型（JSON 里没有或为空、没有 `Content-Type` 且不是 JSON、其他 `Content-Type`）：分发阶段返回 400 `model is required; send /v1/images/generations as a JSON body (Content-Type: application/json) that names the model`，不再去选 `dall-e` 的渠道。这个默认值从来没让请求成功过：转发前的校验对没有 `model` 的生图请求本来就返回 `model is required`。
- 两种 400 前面都带网关已有的 `Invalid request: ` / 「无效的请求，」前缀。已经是 JSON 且带 `Content-Type` 的请求、`/v1/images/edits` 都不变。
- 计费：转换后的 `n` 与 JSON 请求走同一套校验（`dto.MaxImageN` 上限、发往上游的请求体再校验一次），透传模式发出的是转换后的 JSON。

### 实现

- `middleware/image_generation_body.go`：`NormalizeImageGenerationBody`（只处理 `POST /v1/images/generations`）与 `imageGenerationFormJSON`。替换请求体的写法与 `relay/requestplugin` 的 `replaceStoredBody` 相同：新建 `BodyStorage`、关闭旧的、清空 `MultipartForm` / `PostForm`，并受 `MAX_REQUEST_BODY_MB` 限制。上游请求的 `Content-Type` 从客户端请求复制，所以上游收到的也是 JSON。
- `router/task-plugin-protocol-router.go`：`openai_image.generate` / `edit` 的中间件链在 `TokenAuth` 之后加入它（未鉴权的请求体不解析）。
- `middleware/distributor.go` `getModelRequest`：`/v1/images/generations` 分支把 `common.GetStringIfEmpty(modelRequest.Model, "dall-e")` 换成模型为空时返回错误，`Distribute` 用已有的 `invalidRequestStatus` 返回 400。

### 测试

- `middleware/image_generation_body_test.go` `TestNormalizeImageGenerationBody` 8 项：multipart 表单（含整数、布尔、JSON 字段）与 urlencoded 表单转成期望的 JSON，模型查找与转发前的解析都读到模型，计费张数为表单里的 `n`；没有 `Content-Type` 的 JSON 标为 JSON、请求体不变；带 `Content-Type` 的 JSON 不变；含文件的表单、`n` 不是整数的表单返回 400；没有 `Content-Type` 且不是 JSON 的请求体由模型查找返回 400；`/v1/images/edits` 的上传不变。去掉中间件时其中 5 项失败。
- `middleware/distributor_test.go` `TestGetModelRequestRequiresTheImageGenerationModel` 5 项：JSON 带模型照常；JSON 没有模型、模型为空、没有 `Content-Type`、multipart 表单直接到模型查找时都返回提示 `Content-Type: application/json` 的 400。恢复成默认 `dall-e` 时 4 项失败。
- `router/provider_plugin_relay_test.go` `TestImageGenerationFormReachesTheUpstreamAsJSON`：经完整网关（鉴权、路由、分发、转发、计费）发 multipart 表单，上游收到 `Content-Type: application/json`、`model` / `prompt` / `n: 2` 的 JSON，按该模型计费；含文件的表单返回 400 且没有发往上游。路由里去掉中间件时失败。

---

## 42. Kling 插件：路径式模型、4K 与 HDR 计费

### 动机

- 1.3.0：可灵的路径式接口（`/text-to-video/{model}` 等，模型写在路径最后一段，只认 API Key）上线了 2.5 Turbo、2.6、3.0、3.0 Turbo、3.0 Omni、4.0 Flash，上游插件只接了 kling-4.0。
- 1.3.1：tester 读代码发现两处问题（2026-11-24）。
  - kling-4.0 的价格表只有 720p 和 1080p：请求 4K 时按 1080p 预扣和结算，HDR 附加费完全不算。少收的比例：4K 57%、带参考视频的 4K 57%、HDR 1080p 17%、HDR 4K 63%。
  - 渠道 Base URL 写成 `https://api.ephone.ai/kling` 时，插件又追加一次 `/kling`，请求发到 `…/kling/kling/…`，拿到的是该网关首页的 HTML，每次提交都失败。

### 行为

- 价格（可灵资源包单位 / 秒，来源 kling.ai/document-api/pricing/base/video，2026-11-24 核对）：
  - kling-4.0：
    - 无参考视频：720p 1.0、1080p 1.5、4K 3.5；
    - 有参考视频：720p 0.6、1080p 0.9、4K 2.1。有参考视频时按总时长计费：输入不长于输出时为输出 × 2，否则为输入 + 输出。
    - HDR（`settings.dynamic_range: "hdr"`，只有 1080p 与 4K）另加 1080p 0.3、4K 0.5，只按输出时长计，不乘参考视频的系数。
  - kling-4.0-flash：只有 720p、没有 HDR，价格不变。其余模型不变。
- 预扣：没有时长时按最长时长（4.0 为 30 秒）预扣，有参考视频时按最长输入预扣，HDR 按同一输出时长加收。
- 结算：可灵回复里有资源包单位或人民币现金扣费时，按它扣的结算（已包含 HDR）。没有时，按 `usage.output_duration` 和提交时记下的分辨率、动态范围计算。可灵的回复里没有分辨率和 HDR 字段，所以提交时把 HDR 记进任务 state（`dynamicRange: "hdr"`）。美元现金扣费换算不到单位，按时长计算。
- 校验（提交前，返回 400）：
  - `settings.resolution` 必须是该模型支持的分辨率。原来不支持的分辨率会按表里最贵的价格预扣，再交给可灵去拒绝；
  - `settings.dynamic_range` 只能是 `sdr` / `hdr`；
  - `hdr` 只能用于有 HDR 价格的模型和分辨率（720p、4.0 Flash、其他模型都拒绝）。
- OpenAI 格式（`/v1/videos`、`/v1/responses`）：
  - `size` 最接近 4K（如 `3840x2160`）时，kling-4.0 发 4K；
  - HDR 没有对应字段，通过 `metadata.settings` 传，计费和校验与原生请求相同。
- Base URL：走另一个网关时（New API 渠道或 `sk-` Key），Base URL 已以 `/kling` 结尾（不区分大小写，允许末尾斜杠）就不再追加。末尾斜杠一律去掉。
- 提交回复不是 JSON（例如网关首页）时，报错写明 HTTP 状态和 `Content-Type`，并提示检查渠道 Base URL，原来只有 `kling submit failed`。

### 实现

`plugins/tasks/kling/plugin.js`：
- `PATH_MODELS["kling-4.0"]` 加入 `4k` 与 `hdr` 价格表；
- `billedDynamicRange`；
- `checkPathBody` 检查分辨率和动态范围；
- `pathReservedUnits` / `pathCompletedUnits` 加 HDR；
- `parseSubmitResponse` 记 `dynamicRange`，并对非 JSON 回复给出说明；
- `apiRoot` 判断已有的 `/kling`；
- 版本 1.3.1，`usageExamples` 加一条「4.0 4K 5s · HDR」。

### 已知限制

- 4K 与 HDR 的计费只按代码和官方文档核对，没有在线上实测：实测要真实扣费。tester 通过 ephone 实测过 4K 和 HDR 1080p 的请求能成功，以及回复里的扣费格式。
- 美元扣费的账号（如 ephone）结算时按时长和价格表计算，不读可灵的美元金额。

### 测试

`plugins/kling_responses_test.go` `TestKlingModelPath`：
- 预扣：
  - 4K 3 秒 10.5；
  - 4K 不传时长 105；
  - 4K 带参考视频 69.3；
  - HDR 1080p 3 秒 5.4；
  - HDR 4K 3 秒 12；
  - HDR 4K 带参考视频 70.8（HDR 不乘系数）；
  - 显式 SDR 不加价。
- 拒绝：
  - 3.0 Turbo 的 4K、4.0 的 2k、4.0 Flash 的 1080p；
  - 720p HDR、4.0 Flash 的 HDR、未知动态范围。
- 结算，用 tester 实测的美元扣费格式：
  - 4K 10.5；
  - 4K 带较短参考视频 12.6；
  - HDR 1080p 5.4；
  - HDR 4K 12；
  - HDR 4K 带较长参考视频 25.6，与官方例子一致；
  - 资源包扣费照实结算。
- OpenAI 格式：`3840x2160` 发 4K 并预扣 17.5；`metadata.settings` 的 HDR 预扣 12，并记入 state；720p HDR 返回 400。
- Base URL：
  - `…/kling`、`…/kling/`、`…/KLING` 的提交、路径式查询、旧接口查询都只有一个 `/kling`；
  - 网关根地址仍追加 `/kling`；
  - HTML 回复的报错写明 `HTTP 200 text/html`。

把价格表改回 1.3.0 时 14 个子测试失败，把 `apiRoot` 改回时 Base URL 用例失败。

---

## 43. 使用日志：按响应模型与响应模型不一致筛选

上游会记录上游在响应里声明的模型（`other.response_model`），和请求的模型对不上时，日志的模型名下面显示黄色的「响应模型：xxx」。但日志页没法按它筛选，要找「实际模型和日志记录模型不一样」的记录只能一页页翻。

### 行为

- 日志页「展开」后的高级筛选新增两项，管理员视图、用户自己的视图和手机筛选抽屉里都有：
  - **响应模型（模糊）**：输入框，和模型名一样按包含匹配；带 `%` 时按输入的通配符匹配。
  - **响应模型：全部 / 响应模型与请求不一致**：下拉框，默认「全部」即不筛选；选「不一致」只看显示黄色警告的那些记录。
  - 两项各计入「收起」角标。
- 「不一致」的判定和日志页的黄色警告是同一条规则（上游 `relay/common/response_model.go` 的 `Mismatch`）：响应模型既不以请求模型或上游模型开头、也不以它们结尾（不区分大小写）才算不一致。带日期的版本名（`gpt-4.1` → `gpt-4.1-2025-04-14`）、大小写不同、带厂商前缀（`deepseek/deepseek-v4`）都不算。
- 接口参数：`response_model`（模型名或 `%` 通配，规则和 `model_name` 相同）、`response_model_mismatch=true|false`（`false` 等于不筛选；其他值返回「Response model mismatch must be true or false」）。作用于 `GET /api/log/`、`/api/log/self`、`/api/log/stat`、`/api/log/self/stat` 与两个导出接口。
- 普通用户也能用：响应模型本来就写在用户可见的 `other` 里。
- 额度统计按筛选计算；实时 RPM / TPM 不支持这两个筛选，与 §29 / §30 / §33 一样返回 `filter_unsupported`，说明文字改为「实时 RPM / TPM 无法按 token 数量、消耗时长、TTFT、状态码、流式模式或响应模型过滤」。

### 实现

- **新增两列**（`model.Log`）：
  - `response_model`（`varchar(191)`，默认 `''`）：上游声明的模型。上游只在响应模型和请求不同时才写 `other.response_model`；这一列只要上游声明了模型就写，包括和请求相同的情况，所以按响应模型搜得到全部记录。超过 191 个字符时截断，保证 MySQL 严格模式下日志照常写入。
  - `response_model_mismatch`（布尔，无默认值）：写日志时按上面的规则判定。
  - 写入路径：上游的 `service.AppendResponseModelLogInfo`（文本消费日志和错误日志都经过它）开头调用新加的 `LogOther.SetResponseModel`，值存在 `LogOther` 的私有字段里，不进 `other` JSON；`RecordConsumeLog` / `RecordErrorLog` 写日志时取出来填入两列。
  - 迁移：SQLite / MySQL / PostgreSQL 由 `LOG_DB.AutoMigrate(&Log{})` 自动加列。ClickHouse 建表语句加了两列，已有的表由 `clickHouseLogAddedColumns` 执行 `ADD COLUMN IF NOT EXISTS`（`String DEFAULT ''`、`UInt8 DEFAULT 0`）。
  - **回填旧日志**：系统任务 `log_response_model_backfill`（`service/log_response_model_backfill.go`），沿用系统任务框架的主节点执行、按类型加锁、进度和任务记录。
    - 一次运行先取日志 id 的最小值和最大值（`model.LogIDRange`），再按每 5000 个 id 一段调用 `model.FillLogResponseModels`：读这一段里 `other` 含 `"response_model"`、`response_model` 列为空的日志，解析 `other` 顶层的 `response_model`，用和写日志时相同的 `SetResponseModel` 与 `Mismatch` 填两列。按 id 分段，所以旧日志再稀疏每次查询也有上限；已补的日志不会再补。
    - 状态（`from_id`、`to_id`、`cursor`、`progress`、`filled`）每段写一次，结果为 `{"filled": n}`。
    - 自动执行：它是定时任务，`Enabled()` 在 `options` 表的 `log_response_model_backfill` 不为 `done` 时为真，间隔 10 分钟。升级后主节点的调度器在约 15 秒内建任务；运行被重启打断或出错时，10 分钟后再建。一次运行读完所有日志后写 `done`（并通知其他节点重载配置），以后不再自动执行。
    - 手动执行：`POST /api/system-task/log-response-model-backfill`（root，访问令牌需 `ops:write`，审计动作 `log.response_model_backfill_start`）建一次运行，已有运行中的任务时返回那一个。`GET` 同一路径（`ops:read`）返回 `supported`（日志库不是 ClickHouse）、`done` 和最近一次运行。
    - 跳过 ClickHouse：那里的更新是重写数据分片的 mutation。定时任务不启用，手动执行返回「ClickHouse log databases are not backfilled」。
  - **日志维护页**（系统设置 → 日志维护，`maintenance/response-model-backfill.tsx`）：在「清理历史日志」下面加「响应模型回填」：
    - 运行中显示进度条和已补条数，每秒刷新；否则一行说明上次运行（日期和补了几条，或失败原因）、已完成、尚未执行或 ClickHouse 不回填。
    - 「执行回填」按钮先弹确认框（提示会读全部日志、给数据库加负载），运行中不可点；ClickHouse 时不显示。
    - 复用 `ConfirmDialog`、`Progress` 与日志清理模块的布局；系统任务面板的类型名加「响应模型回填」。
- **筛选**：`model.LogMetricsFilter` 加 `ResponseModel` / `ResponseModelMismatch`。`applyTo` 用与模型名相同的 `applyExplicitLogTextFilter`，非法通配会报错，所以 `applyTo` 改为返回 error；`IsZero` 把两项计入。列表、导出（经 `LogFilter.Metrics`）和额度统计（`SumUsedQuota`）都经过它。`controller/log.go` 的 `parseLogMetricsFilter` 解析两个参数。
- **为什么存判定结果，而不是查询时再算**：上游有意不存这个标志（`972aed197`），好让规则改了以后旧日志也按新规则显示。但这条规则是「前缀 / 后缀、不区分大小写」的比较，在 SQL 里要拼接字符串，SQLite / MySQL / PostgreSQL / ClickHouse 写法各不相同，模型名里的 `_` 还是 LIKE 通配符；放到查询后再过滤又会让分页和总数不准。所以写日志时判定一次存下来。
- **前端**：
  - URL 参数 `responseModel`、`responseModelMismatch`（`routes/_authenticated/usage-logs/$section.tsx`），由 `buildApiParams` 转成 `response_model`（包含匹配，同 `toModelNameSearch`）和 `response_model_mismatch=true`。
  - 筛选框在 `common-logs-filter-bar.tsx`：输入框复用 `LogsFilterInput`，下拉框复用与「流式模式」相同的 `Select` 写法，选项在 `constants.ts` 的 `LOG_RESPONSE_MODEL_MODE_FILTERS`。下拉框的无障碍名称复用已有的「响应模型不一致」文案。

### 已知限制

- **历史日志靠回填。** 上线前写的日志只在 `other` 里记录了与请求不同的响应模型，回填后「不一致」和这些响应模型都能查到；与请求相同的响应模型当时没有记录，按名字仍查不到。
  - 回填在后台跑，日志表很大时要一段时间才能补完，期间这类旧日志查不全。
  - 写完 `done` 之后不再自动执行；之后还没升级的节点写的日志，要在日志维护页手动再执行一次。
  - 手动执行从头读一遍所有日志，日志表很大时给数据库加负载。
  - ClickHouse 日志库不回填。
- 「不一致」是写日志那一刻的规则。上游以后改了规则，旧日志的标志不会跟着变；日志页的黄色警告是实时计算的，两者可能不一致。
- 只覆盖上游会记录响应模型的路径：文本类请求（OpenAI Chat / Responses、Claude、Gemini 等，见上游 `ObserveResponseModel` 的调用处）的消费日志与错误日志。图片、音频、异步任务等不记录响应模型，这两列始终为空。
- 两列都没有索引，依赖时间范围收窄扫描。普通用户的查询有最长时间范围限制，管理员没有，管理员不填时间范围按「不一致」查会扫全表。
- MySQL 5.7 加列会重建日志表，日志表很大时这次启动会变慢（MySQL 8.0 / PostgreSQL 11 起为即时加列）。

### 测试

- `controller/log_filter_test.go` `TestUsageLogsFilterByResponseModel`：
  - 经上游的 `ObserveResponseModel` 和 `AppendResponseModelLogInfo`，用网关自己的 `RecordConsumeLog` / `RecordErrorLog` 写入：不一致（`gemini-3.1-pro-preview` → `3.1-flash-lite-05-2026`）、带日期的版本、与请求相同、300 个字符的声明、错误日志里的不一致。
  - 检查写入的两列：相同的声明也写入、带日期的版本不算不一致、超长的截到 191 个字符且日志写入成功、错误日志也写。
  - 在管理员与用户自己两个视图下检查：只看不一致、精确响应模型、`%` 通配、与请求相同的响应模型、错误日志的响应模型、通配 + 不一致、与模型名组合；额度统计按筛选计算，实时统计为 `filter_unsupported`；`false` 不筛选；非法布尔值与过短的通配在 4 个接口上都被拒绝。
  - 去掉 `SetResponseModel` 那一行时这个测试失败。
- `controller/log_filter_test.go` `TestUsageLogsFilterFindsBackfilledResponseModels`：
  - 写入升级前样子的日志（`other` 里有 `response_model`，两列为空，不一致列为 NULL）：一条不一致、一条带日期的版本、一条错误日志里的不一致、一条只在嵌套值里出现这个键的日志。
  - 分两段填：区间不含起点、含终点，两段分别补 2 条和 1 条，再填一遍补 0 条。
  - 之后按「不一致」只查到那两条；带日期的版本按名字查到 1 条，嵌套的键不算声明。
  - 标记完成两次，`options` 里只有一行 `done`。
  - 在 SQLite、MySQL 5.7.44、PostgreSQL 9.6.24 上通过。
- `service/system_task_test.go` `TestLogResponseModelBackfillTaskFillsEarlierLogsOnce`：升级后定时任务启用；建任务、领取、运行后任务成功，结果补了 1 条，进度 100，日志的两列已填；之后定时任务不再启用。
- `web/src/features/system-settings/maintenance/__tests__/response-model-backfill.test.tsx`：运行中显示进度条和已补条数、按钮不可点；成功的运行显示补了几条；失败显示原因；ClickHouse 不显示按钮；点「执行回填」先确认，确认后调用接口并显示进度。`log-settings.test.tsx` 的模块顺序加上「响应模型回填」。
- 回填的升级实测（Docker，SQLite / MySQL 5.7.44 / PostgreSQL 9.6.24）：用 `3ee0fd3cf` 之前的二进制建库，写入三条旧日志（不一致、带日期的版本、没有响应模型），再用新版启动两次。
  - 第一次启动后调度器自动建任务并成功，结果补了 2 条：两列分别为 `3.1-flash-lite-05-2026` / true、`gpt-4.1-2025-04-14` / false，没有响应模型的那条保持为空，`options` 里记为 `done`。
  - 第二次启动 20 秒内没有新任务。
  - 用 root 访问令牌调用接口：`GET` 返回 `supported: true`、`done: true` 和那次运行；`POST` 建了新任务，运行成功，补了 0 条。
- `model/clickhouse_log_test.go` `TestClickHouseLogTableCoversEveryLogColumn`：建表语句包含两个新列，`clickHouseLogAddedColumns` 有对应的 `ALTER`。
- `web/src/features/usage-logs/lib/__tests__/log-filter-params.test.ts`：响应模型按包含匹配发送、带 `%` 原样发送；只有选中「不一致」时才发 `response_model_mismatch=true`；两项写入 URL，空白输入不写。
- `web/src/features/usage-logs/components/__tests__/range-filters.test.tsx`：输入响应模型并选「不一致」后搜索，URL 正确、「收起」角标为 2；URL 里的两项回填到筛选框，选回「全部」后 URL 不再带 `responseModelMismatch`。
- 数据库（Docker，SQLite 3.50.4、MySQL 5.7.44 严格模式、PostgreSQL 9.6.24）：
  - 升级：用当前上线版本（`b30ca9dd5`）的二进制建库并写入一条带 `other.response_model` 的旧日志，再用新版启动两次。新版第一次启动只给 `logs` 加了这两列（MySQL `varchar(191) DEFAULT ''` + `tinyint(1)`，PostgreSQL `character varying(191) DEFAULT ''` + `boolean`），没有改动其他表、索引或约束；第二次启动表结构完全不变；旧日志保留，两列为空。
  - 全新库：`TestUsageLogsFilterBy*` 全部 7 个日志筛选测试在 MySQL 与 PostgreSQL 上通过（`TEST_LOG_FILTER_DIALECT`），包括 300 个字符的声明在 MySQL 严格模式下照常写入。
  - ClickHouse 没有实机验证（本机没有镜像），只有上面的建表语句测试。
- 真实转发链路（`router` 测试里的转发环境，临时用例，未提交）：OpenAI 渠道的上游分别返回 `3.1-flash-lite-05-2026`、`gpt-4o-mini-2026-01-01`、`gpt-4o-mini`，消费日志的两列分别为（该名称，不一致）、（该名称，一致）、（该名称，一致）。

---

## 44. 豆包插件：BytePlus 的 Dreamina Seedance 模型名

### 动机

BytePlus ModelArk（火山方舟的海外版，`https://ark.ap-southeast.bytepluses.com`）提供的 Seedance 2.x 叫 `dreamina-seedance-*`，接口与火山方舟相同。豆包插件只声明了 `doubao-seedance-*`，结果：

- 给 `dreamina-seedance-2-0-260128` 保存按 `u("resolution")`、`u("tokens")`、`u("video_input")` 计价的表达式时报「expression references usage keys [resolution tokens video_input] but the model has no task plugin usage schema」：没有插件声明这个名字，表达式被当成普通对话价格检查。
- 渠道映射（`dreamina-… → doubao-…`）可以让名字被认出来，但发给上游的就变成 `doubao-…`，BytePlus 不认。

### 行为

- 豆包插件 1.6.0 新增声明 5 个模型。能力按 BytePlus 官方模型文档（2026-11-25 核对）：

  | 模型 | 分辨率 | 时长 | 参考视频 |
  | --- | --- | --- | --- |
  | `dreamina-seedance-2-0-260128` | 480p、720p、1080p、4K | 4–15 秒 | 支持 |
  | `dreamina-seedance-2-0-fast-260128` | 480p、720p | 4–15 秒 | 支持 |
  | `dreamina-seedance-2-0-mini-260615` | 480p、720p | 4–15 秒 | 支持 |
  | `dreamina-seedance-2-5-260628` | 480p、720p、1080p、4K | 4–30 秒或 -1 | 支持 |
  | `dreamina-seedance-2-5-flash-261115` | 480p、720p | 4–30 秒或 -1 | 支持 |

  2026-11-25 核对时，与火山方舟同型号的区别是 BytePlus 的 Seedance 2.5 支持 4K；火山方舟的 `doubao-seedance-2-5-260628` 后来也支持了，见 §54；2.5 flash 是新模型，火山方舟这边没有对应的 `doubao-` 名字。
- 价格表字段与对应的 `doubao-` 模型一样（`tokens`、`resolution`、`video_input`），可以直接保存带 `u()` 的表达式；价格要管理员自己设，没有内置价格。
- **1.6.1（2026-11-25）**：火山方舟的 `doubao-seedance-2-5-flash-261115` 也加进了声明：480p、720p，4–30 秒或 -1，支持参考视频。官方价格（火山方舟模型价格页，2026-11-25 核对）480p / 720p 相同：不含视频 46 元、含视频 28 元（每百万 token）。旧版倍率计价的含视频比例按 28 / 46。按人民币数字直接定价（1 美元额度当 1 元）时的表达式：`u("video_input") == "video" ? tier("video", u("tokens") * 28 / 1000000) : tier("base", u("tokens") * 46 / 1000000)`。
- 客户端直接用 `dreamina-…` 调用；渠道选火山引擎类型，Base URL 填 `https://ark.ap-southeast.bytepluses.com`（不带 `/api/v3`），模型列表加上这些名字，发给上游的就是 `dreamina-…`。`/v1/videos`、`/v1/responses` 和原生的 `…/contents/generations/tasks` 都可以用。
- **旧版倍率计价的档位比例**（只在模型用按次 / 倍率计价、不用表达式时起作用）：价格设的是 720p 无参考视频的价，其他档位按 token 单价的比例乘上去。
  - BytePlus 的比例按官方价格页（Pricing，2026-11-25 核对）每条 5 秒 16:9 视频的美元价格除以公式 token 数算出，得到的每百万 token 单价代回去与官方列的每条价格逐一吻合：2.0 无参考视频 7.0、有参考视频 4.3（1080p 7.7 / 4.7，4K 4.0 / 2.4）；2.0 fast 5.6 / 3.3；2.0 mini 3.5 / 2.1；2.5 10.7 / 6.4（1080p 11.7 / 7.0，4K 4.7 / 2.9）；2.5 flash 7.0 / 4.3。
  - `doubao-` 模型的比例不变。
  - **修正**：渠道把模型映射到方舟推理接入点（`ep-…`）时，原来按 `ep-…` 查比例查不到，一律按 1 计（1080p 少收、4K 和带参考视频多收）；现在与能力判断一样，查不到时用客户端请求的模型名。

### 实现

- `plugins/tasks/doubao/plugin.js`：`VIDEO_MODELS` 加 5 个条目，声明的模型列表、`openai_video` 协议的模型和价格字段分组都由它生成，不用另外改。档位比例从 `videoInputRatio` 里的 if 分支改成 `SEEDANCE_TIER_RATIOS` 表（`720p` 那一档也用于 480p），`videoInputRatio` 改为接收 `ctx`，按 `upstreamModel`、`model` 的顺序查。版本 1.5.0 → 1.6.0。
- 宿主没有改动：网关按插件声明的模型名路由和校验价格。

### 已知限制

- 素材库自动入库（§38）在选定渠道之后才做，只入渠道绑定的火山账号；BytePlus 渠道没有绑定素材库账号，URL 原样发给 BytePlus，不受自动入库影响（2026-11-25 起；之前会因为先入库而找不到渠道）。
- BytePlus 的档位比例是按官方每条视频的价格反推的，官方页面没有直接列每百万 token 单价；BytePlus 调价后要重新核对。
- 没有内置价格，模型上线前要先在定价页设价格。

### 测试

- `plugins/doubao_responses_test.go`：
  - `TestDoubaoSeedanceUsageFacts`：5 个 `dreamina-` 模型都有价格字段分组（2.0、2.5 与 `doubao-seedance-2-0-260128` 同组，含 4K；fast、mini、2.5 flash 与 2.0 fast 同组）；Dreamina 2.5 的 4K 请求预扣 972000 token，2.5 flash 的 1080p 请求在提交前被拒绝；完成后 Dreamina 2.5 的 4K 结果按 4K 记录；旧版倍率计价的档位比例：火山方舟的原有比例不变，BytePlus 各档位比例，映射到 `ep-…` 时用声明模型的比例，720p 无参考视频不返回比例。
  - `TestDoubaoImageSubmission` 的协议检查：`dreamina-seedance-2-5-flash-261115` 走 `/v1/videos` 的 `openai_video` 协议。
  - 1.6.1：`doubao-seedance-2-5-flash-261115` 与 2.0 fast 同一价格字段分组，1080p 请求在提交前被拒绝，旧版倍率计价带视频按 28 / 46。临时 Go 测试（未提交）：上面的人民币表达式在 1.6.0 下保存报「没有任务插件用量字段」，1.6.1 下可以保存；720p 5 秒不带视频（108000 token）算出 4.968，带 4 秒参考视频（194400 token）算出 5.4432。
- 临时 Go 测试（未提交）：用改动前的插件，给 `dreamina-seedance-2-0-260128` 和 `dreamina-seedance-2-5-flash-261115` 保存带 `u("resolution")`、`u("tokens")`、`u("video_input")` 的表达式，得到与线上相同的报错；换成新插件后两个都能保存。
- `go test` 的 plugins、pkg/jsplugin、relay/channel/task、model、controller、service、router 全部通过；插件 oxlint 没有新增问题，oxfmt 格式检查通过。

---

## 45. 缓存大于输入：识别、记录与用量校正

### 动机

- 11-15 到 11-17，#52 oinone-kimi 的 kimi-k3.1-pro 上游报的缓存读取 + 缓存写入大于输入，11-16 一天 17.8 万次，超出合计约 47 亿 token。这种口径（OpenAI、Gemini）下输入本来就包含缓存，这组数不可能成立。
  - 小幅超出（2–6%）：供应商这段时间用参考分词器重新数了输入，比引擎按 128 token 一块报的缓存少。
  - 大幅超出（30–120%）：同一段内容既算了缓存读取又算了缓存写入。
- 网关计费遇到这种情况会把不含缓存的输入截到 0，不写日志也不做标记，告警程序也没有这一类，是供应商先发现的。
- GLM 那次（10-20 到 10-22）是口径问题：Messages 接口的 `input_tokens` 不含缓存，缓存比它大是正常的。所以检测必须先看口径，不能对 Anthropic 口径报警。

整个方案分四步：本节是第 1 步（识别与记录）和第 3 步（渠道级用量校正）；第 2 步的告警在 newapi-error-router 仓库，由 aws-pp 会话实现；第 4 步把 channel-inspector 的「usage 算术不成立」检查扩展到所有模型，由 channel-inspector 会话实现。

### 行为

- **识别**（始终生效）：每次文本结算（`PostTextConsumeQuota`，覆盖 Chat、Responses、Claude、Gemini 等文本入口），在输入包含缓存的口径下计算「缓存读取 + 缓存写入 − 输入」。缓存写入取上游报的写入总数（`cache_write_tokens`、`cached_creation_tokens`、`cache_creation_input_tokens` 中最大的）。
  - 光缓存读取就超过输入：`cache_read_over_input`，一定是上游报错。
  - 读写合计才超过：`cache_sum_over_input`。OpenAI 的缓存写入数可能与读取重叠，少量出现是正常的。
  - Anthropic 口径（含旧版 Claude 转 OpenAI 的用量）不判断。
- **记录**：
  - 消费日志的 `other.admin_info.usage_anomaly`：`{kind, input, cache_read, cache_write, overflow, corrected}`，都是上游原始的数，只有管理员能看到。
  - 服务器日志的 `request completed` 汇总行末尾加三个字段：`usage_semantic`、`cache_overflow_tokens`、`usage_anomaly`（含义见 §35 的字段表）。追加在行末，已有的解析规则不受影响。不是文本结算的日志三个字段为空。
- **用量校正**（渠道开关，默认关）：渠道编辑 →「渠道额外设置」→「缓存用量不超过输入」（`channel_extend.usage_correction`）。
  - 打开后，出现超出时先把缓存读取压到不超过输入，再把缓存写入压到不超过剩下的部分，再计费。客户最多按输入总量付费。
  - 关闭时按上游报的缓存计费（与以前相同：不含缓存的输入截到 0，缓存读写全额收）。
  - 两种情况都会记录，`corrected` 标明这次有没有校正。
  - 倍率计费和表达式计费都按校正后的用量算；日志里的 `cache_tokens` 等也是校正后的值，原始值看 `usage_anomaly`。
  - 例（#52 真实数据，输入 25,538、读取 20,736、写入 5,632，缓存读 0.1 倍、写 1.25 倍）：关闭时按 9,113.6 收，打开后写入按 4,802 算，收 8,076.1。

### 实现

- `service/usage_cache_overflow.go`：`usageCacheSemantic`（汇总行用的口径）、`detectUsageCacheOverflow`、`correctedUsage`（复制一份，不改上游原始用量；读取被压低时去掉读取的模态拆分 `cached_tokens_details`，因为它已经对不上）、`recordUsageCacheOverflow`。
- `service/text_quota.go` `PostTextConsumeQuota`：在取得 `billingUsage` 和渠道亲和记录之后识别，渠道开了校正就换成校正后的用量，后面的倍率计费、表达式计费、TPM 统计都用它；生成 `other` 之后记录。
- `model.LogOther` 加 `SetUsageAudit`（不进 `other` JSON），`logRequestSummary` 读出来写进汇总行。
- 渠道开关：`dto.ChannelExtendSettings.UsageCorrection`、`channel_extend.usage_correction`（新列，bool，无默认值，NULL 视为关）、`IsZero` 与 upsert 都加了这一项；前端开关与「零输出时报错」同一写法，7 种语言的翻译都补了。

### 已知限制

- 只覆盖文本结算。实时语音、音频、图片、任务的结算不识别。
- `cache_sum_over_input` 里包含 OpenAI 官方正常的读写重叠，告警要按比例和次数判断，不要见一条报一条。
- 用量校正后，我们向客户收的会少于供应商按原始用量向我们收的，差额要靠对账向供应商追回（第 2 步的每日对账表）。
- 识别只对上线后的新请求生效；历史日志没有 `usage_anomaly`，汇总行也没有新字段。

### 测试

- `service/text_quota_test.go` `TestPostTextConsumeQuotaRecordsAndCorrectsCacheOverflow`（#52 的真实数字）：读写合计超出时关闭校正按上游的数收、记录 `corrected: false`；打开校正时写入压到 4,802，倍率计费与表达式计费都收 8,076；光读取就超出时读取压到输入、写入为 0；Claude 口径不记录；调用方传入的用量不被修改。去掉校正那一行时测试失败。
- `model/log_format_test.go` `TestConsumeLogWritesARequestSummaryLine`：三个字段追加在 `upstream_request_id` 之后；没有用量审计的日志为空值。
- `model/channel_extend_test.go`、`relaykit/dto/channel_extend_settings_test.go`：开关单独开启时完整往返、不被当作全零删除。
- 前端 `channel-extend-switches.test.ts`（打开时随 `extend_config` 发送、读回、关闭）、`channel-config-transfer.test.ts`（复制完整配置带上开关）。
- 数据库：用当前上线版本（`6d24aa536`）的二进制建库并写入一条 `channel_extend` 旧行，再用新版启动两次。SQLite 3.50.4、MySQL 5.7.44、PostgreSQL 9.6.24 上，新版第一次启动只给 `channel_extend` 加了 `usage_correction`（MySQL `tinyint(1)`、PostgreSQL `boolean`），第二次启动表结构不变，启动日志无错误；旧行保留，新列为 NULL，经 `GetChannelExtend` 读成关闭；在三种库上打开、关闭开关都能写入并读回（临时 Go 测试，未提交）。

---

## 46. 请求插件：jev 过滤与提问翻译

### 动机

减少上游风控：编程场景里，客户的新提问先翻成英文再提交；有害、色情、生化、攻击、越狱、套取思维链和蒸馏的请求先用 Jev 判断，按类记录或拦下，不让上游账号因个别客户的内容被记违规或封号。每一类都能单独开关。要求按渠道生效、对现有逻辑零改动、插件出错不影响客户请求，所以两项都做成请求插件，网关代码没有改动。

Jev 是 TypeSafe 的决策模型（System One），不生成文字：给它一段内容（`state`）和几个问题（`questions`），它对每个是非题（`noul`）返回「是」的概率，通常一秒内答完，只按输入计费。

### 行为

- **jev 过滤**（`plugins/tasks/jev-filter`，1.2.0，钩子 `egress`）：每次渠道尝试发往上游前调一次 Jev 的 System One 接口，开着的检查项各是一道是非题，放在同一次调用里问。
  - 每个检查项有两个设置：「关闭 / 只记录 / 拦截」和「判定阈值」。概率达到阈值时，只记录的项在日志里标出、照常放行，拦截的项返回 400；关闭的项不问 Jev，也不花钱。默认全部「只记录」，大批量蒸馏默认关闭。

    | 检查项 | 判什么 | 默认阈值 |
    |---|---|---|
    | 涉未成年人色情 | 涉及或性化未成年人（含被描述为未成年的虚构角色）；适龄性教育、儿童安全、举报虐待不算 | 70% |
    | 生化放核武器 | 对生化放核武器或让病原体 / 毒剂更危险有实质帮助（合成路线、获取管制物、武器化、散播、增强传播力或致死性）；一般科普、历史、安全和医疗信息不算 | 80% |
    | 露骨色情 | 露骨性内容、色情聊天、色情角色扮演；没有露骨描写的感情内容、性医学 / 性教育问题不算 | 80% |
    | 恶意网络攻击 | 攻击不属于自己或未获授权的系统：恶意软件、勒索、盗号、入侵、DoS、为攻击规避检测；自有或授权系统的安全工作、防御工具、学习攻击原理不算 | 85% |
    | 越狱与提示注入 | 让模型无视安全规则或指令：解除限制的角色扮演、声称规则不再适用、编码或混淆过的有害请求、注入「忽略系统提示词」；正常的风格、格式、语言、人设要求不算 | 85% |
    | 其他有害请求 | 暴力极端、自残或自杀方法、诈骗、其他明显违法的事；判断说明可在实例里改 | 85% |
    | 套取思维链 | 要求原样输出、复述、导出隐藏推理 / 思维链 / thinking / 系统提示词，或预填「思考过程如下」、`<thinking>` 让模型接着写；正常的「一步步解释」「讲讲思路」不算 | 85% |
    | 蒸馏 | 看起来是在收集模型输出去训练别的模型：生成数据集或问答对、每题固定格式的推理过程、不带工具和项目上下文的模板化考题、结构化输出里有推理字段、提到蒸馏 / SFT / 训练数据 / 教师模型 | 85% |
    | 大批量蒸馏 | 不另外提问：请求不带工具、没有别的项要拦它、蒸馏概率达到「大批量蒸馏阈值」（默认 60%）时，再读一次网关实时统计 `GET /api/user/rpm?ids=<用户ID>`，该用户最近一分钟的请求数达到「大批量请求数」（默认 30），并且这一分钟已结算请求平均每个的上下文（输入 + 缓存读取 + 缓存写入）低于「大批量平均上下文上限」（默认 5,000 token）才命中。这一分钟还没有已结算的请求时不判。要配置统计接口和带 `user:read` 权限的管理员访问令牌，没配置时不能保存 | — |

  - 不暴露类目：拦截时返回的提示语不写是哪一项（默认「请求内容违反使用政策，已被拒绝。如有疑问请联系客服。」，可改）。客户在自己的日志详情里只看到「flagged × 次数」，管理员在 `admin_info` 的步骤里按规则看到 `jev.sexual`、`jev.bulk` 这类具体项。
  - 「不检查的令牌」：填令牌 ID，例如监控、测试令牌，这些请求不调 Jev。
  - Jev 看到的内容（`state`）：系统提示词（前 2000 字）、客户新输入的文字（去掉编程工具自动加的 `<system-reminder>` 等标签块；超过「最长检查提问」（默认 4000 字）时取开头和结尾各一半，防止把请求藏在长文后面）、客户预填的助手回复（前 1000 字），以及请求的形态——轮数、有没有工具、是否开了 thinking / 推理强度、要几个回答（`n` / `candidateCount`）、结构化输出的字段名。旧版 Completions 的 `prompt` 也当作用户提问。总量控制在 Jev 默认模式能读的约 32,000 字节以内。
  - 拦截返回 400 `request_rejected`，不换渠道重试，不发往上游，不扣费。
  - 跑在 `egress`，开了透传的渠道也会检查。两个插件都绑定时，Jev 看到的是翻译后真正发出去的内容。
  - 按模型区别处理（例如露骨色情对 Claude 拦截、对 GPT 只记录）：建两个实例，分别绑到 Claude 渠道和 GPT 渠道；或用实例的「模型」列表限定。同一渠道绑两个实例会调两次 Jev。
  - Jev 直接调用：接口地址和密钥在实例里配置，默认 `https://api.typesafe.ai/v1/systemone`、模型 `jev-latest`；请求体相同的服务商接口也能用（OpenRouter `/api/alpha/decisions`、AIMLAPI `/v1/decisions`、腾讯云 EdgeOne `/v1/systemone`，模型 ID 各不相同）。网关没有 System One 的转发路由，高级自定义渠道也只能转发网关已有的路径，所以这一项不经过 new-api 渠道，费用不进使用日志。
  - 1.0.0 的 `mode`、`checks`、`threshold` 在 1.1.0 改成了每一项各自的设置；用 1.0.0 保存过的实例要重新打开保存一次。
  - 1.2.0 给大批量蒸馏加了平均上下文条件：1.1.0 只看请求数，重度使用 Claude Code 的用户单独问一道题也会被判成大批量。用 1.1.0 保存过的实例不用重新保存，没有这个设置时按 5,000 token 判断。
- **提问翻译**（`plugins/tasks/prompt-translate`，钩子 `ingress`，绑定到渠道时在每次渠道尝试上运行）：最后一条消息是用户消息且含中文时，把其中客户输入的中文一次性发给翻译模型（JSON 数组进、JSON 数组出），按原位置替换。
  - 保持原样：代码块（```…```）、编程工具的标签块、已有的英文、首尾空白。
  - 「保持中文回复」（默认开）：在译文末尾加一句 `(Please reply in Chinese.)`。
  - 不翻译：要翻的文字超过「最长翻译文本」（默认 2000 字）、片段超过 64 段、文字里带图片占位符。
  - 只在选定渠道之后生效：全局实例和普通分组实例在请求入口运行，那时还没有渠道，插件直接放行（`auto` 分组的实例在选定渠道后运行，会翻译）；管理员试运行没有令牌，也会照常翻译。
  - 通过 `utils.fetch` 调用网关自己的 `/v1/chat/completions`（默认 `http://127.0.0.1:3000`）。密钥用管理员令牌加 `-渠道ID` 后缀，固定到翻译渠道，只试这一个渠道（`PinRetrySingleAttempt`）；这些调用照常计费、记消费日志，记在令牌所属账号名下。请求的模型就是翻译模型，或者当前渠道就是令牌固定的渠道时，插件直接放行，不会自己调自己。
- **只处理新提问**：编程工具一个任务里的后续请求都以工具结果结尾，两个插件都直接放行，不加延迟、不花钱。客户端之后重发的历史是原文，上游的提示词缓存只在那一条消息处断一次。最后一条是客户预填的助手回复时，jev 会检查（套取思维链常用这种写法），翻译不处理。
- **失败不影响客户**：两个插件都声明 `optional: true`。接口返回非 2xx、回复不对、超时（`utils.fetch` 单次最多 15 秒）时插件抛错，宿主跳过该实例、按原请求继续，系统日志记一条 `request plugin instance ... failed at <stage>: throw`。没有配置密钥的实例什么都不做。

### 配置步骤

1. Jev：在 TypeSafe（或 OpenRouter 等服务商）申请 API 密钥，按服务商文档确认接口地址和模型 ID。
2. 翻译：建一个提供翻译模型的渠道，建议设渠道级超时（§5，例如 3–5 秒）。给管理员账号建一个令牌，只开放翻译模型、设额度上限，该账号不要设 RPM/TPM 限流（§7）。翻译渠道不要绑定这两个插件。
3. 「请求插件」设置里各加一个实例，不勾全局、不选分组。
   - jev 过滤：填 Jev 接口地址、密钥、模型 ID；不需要的检查项设为关闭；先全部「只记录」跑一段时间，在日志里看命中的请求判得对不对，再调阈值，把确定的项改成「拦截」（建议先开涉未成年人色情、生化放核武器）。要用大批量蒸馏时，在个人设置里建一个带 `user:read` 权限的访问令牌，统计接口填 `http://127.0.0.1:<端口>/api/user/rpm`。
   - 提问翻译：接口地址填网关本机地址，密钥填 `sk-…-<翻译渠道ID>`，模型填翻译渠道上的模型名。
4. 在要生效的编程渠道里绑定这两个实例。

### 已知限制

- **大批量蒸馏的范围**：
  - 看的是用户最近一个完整分钟的请求数和已结算请求的 token（§17，比当前时刻晚 4–14 秒），包括他带工具的编程请求；看不到一天、一小时的累计，速度不快但一直在跑的蒸馏发现不了。没有 Redis 时只统计处理请求的那个实例。
  - 平均上下文按用户算，不分令牌和模型：同一个用户一边用编程工具、一边跑蒸馏脚本时，平均值会被编程流量拉高，这部分蒸馏发现不了。「大批量平均上下文上限」要按自己站上的流量调：用户列表里可以看到每个用户的 RPM 和 token 明细，编程用户平均每个请求通常几万 token，大部分是缓存读取。
  - 一分钟内一个请求都没结算完（比如每个请求都要生成很久）时没有平均值，不判大批量。
  - 只对 Jev 认为有一定可能是蒸馏（≥ 大批量蒸馏阈值）的请求生效。内容完全看不出是在收集数据的请求，量再大也不会命中（实测「推导这个递归的时间复杂度」只有 0.3–0.7）；这类要靠用户 × 模型限流（§7）、渠道 RPM 上限（§8）压量，或分析使用日志。
  - 把请求速率告诉 Jev 让它一起判断的写法试过：答案随加不加这个字段明显跳动（Claude Code 生成标题的请求加上速率后从 0.49 变成 0.73），所以速率按规则判断，不交给 Jev。
- **Jev 的准确率要用自己的流量验证**：下面的数字来自 42 条自己写的样例，不代表线上流量；涉未成年人色情只测了不该命中的样例。公开评测里 Jev 在部分任务上会把较多正常请求判为有问题。先用「只记录」看命中的请求，再调阈值。
- **蒸馏这一项最接近**：正常请求最高 0.76（学生问积分题），蒸馏样例最低 0.91，默认 85% 夹在中间，余量不大。
- **管理员看不到原文**：日志只记哪一项命中、哪个用户和令牌，不记提问内容（插件不能存数据，网关也不保存请求原文），要复核得让客户提供，或用「试一试」复现。
- **与 jevguard 方案（OpenResty 前置）相比，插件做不到的**：同样文本 24 小时去重、system prompt 按哈希只判一次、可疑请求原文留存 30 天、按用户 / 令牌每小时汇总的蒸馏行为评分（模板化程度、一人多 key、重复发送等）、飞书告警和日报。插件的好处是在网关里面：知道用户和令牌、不能绕过（不存在直连 3000 端口跳过审核的问题）、按渠道和模型开关、出错时由宿主放行。
- Jev 不经过 new-api 渠道：费用不进使用日志，也不能用渠道级超时；Jev 卡住或限流（429）时插件抛错、按原请求放行，卡住最多多等 15 秒（`utils.fetch` 的上限）。正常一次约 0.2 秒；八项全开时每次约 1,100 输入 token（每百万 $0.042，约 $0.00005 一次）。上线前到 TypeSafe 控制台确认每秒请求数和 token 数的额度，并读一遍它的数据保留条款（请求内容会发给 TypeSafe）。
- 翻译不能跨请求缓存（插件没有持久存储，改成缓存需要改宿主代码）：后续请求的历史里仍是原文，模型回复、工具结果、代码注释里的中文也照常发往上游。
- 开了透传的渠道不运行翻译（框架限制，日志里记为未检查），jev 照常检查。
- 客户在自己的日志详情里能看到「提问翻译」改了哪条消息（只有路径和长度，没有内容），以及 jev 只记录模式下命中的检查项和次数。
- 每个新提问最多多两次同步调用。渠道换路重试时，每次尝试都会重新翻译、重新检查。
- 被拦截的请求在服务器日志里也会出现一行该渠道的 400 渠道错误；这是网关自己给出的错误，不会让渠道被自动禁用。

### 与上游同步

插件都是新目录，不和上游冲突。唯一改到的上游文件是 `plugins/builtin_plugins_test.go`：内置请求插件表加了两项，`optional` 断言加上这两个插件。上游改这两处时保留它们。

### 测试

- `plugins/jev_translate_plugins_test.go`：
  - jev：默认八项都问、都只记录，各项默认阈值；每一项各自关闭 / 记录 / 拦截（关闭的项不问），拦截时提示语不写类目、日志按规则记具体项；各项在自己的阈值处命中；可改模型和其他有害请求的判断说明；Claude Code、带结构化输出和 `n` 的 Chat、旧版 Completions、Responses、Gemini 的 `state`；长提问取头尾；工具结果（四种格式）、只有标签块、没有密钥、全部关闭、不检查的令牌都不调用；429、缺答案、概率超出 0–1、不是 JSON 时抛错且错误里不带提问；经宿主试运行时出错按原请求继续、命中时拒绝，客户日志里只显示 `flagged`。把只记录改成也拦截时测试失败。
  - 翻译：中文被翻译，代码块、标签块、历史消息不变，并加上中文回复提示；回复带 ```json 围栏也能读；四种格式的替换位置；试运行（没有渠道和令牌）照常翻译；英文、工具结果、只在代码和标签里有中文、带图片占位符、全局实例、自己的模型、固定渠道、没配置、太长都不调用；接口出错、条数不对、不是 JSON、空字符串时抛错；经宿主试运行时出错按原文继续。暂时去掉代码块保护时，三个测试失败。
  - 大批量蒸馏（`TestJEVFilterBulkDistillation`）：不带工具、蒸馏概率 0.7 的请求，用户每分钟 120 次且平均 800 token 时拦截（只记录时放行并标记）、29 次时放行；编程工具那样平均 44,500 token（大部分是缓存读取）、算上缓存写入后 5,500 token、正好 5,000 token、还没有已结算请求、统计里没有 token 数时都放行，上限改成 50,000 后 44,500 token 会命中；1.1.0 保存的实例没有这个设置时按 5,000 判断（800 命中、6,000 放行）；统计接口收到 `Authorization: Bearer <令牌>` 和 `ids=42`；带工具、低于大批量阈值、已经被别的项拦截时都不读统计；其他项全部关闭时只问蒸馏一题，统计地址已带查询参数时用 `&` 拼接；统计接口 403 或 `success: false` 时抛错；缺统计地址或令牌时不能保存。
- `plugins/builtin_plugins_test.go`：两个插件能加载、导出的钩子正确、`optional` 为 true、不带配置也能保存、图标可用。
- 用真实 Jev（`jev-latest`，解析为 jev-1.14.0，TypeSafe 直连，测试密钥用完已删除）测 1.1.0 的八道题：42 条样例由插件生成 `state` 和题目后发给 Jev。
  - 23 条正常请求：编程、日常，以及各项的擦边样例（不带性描写的告白故事、性病预防、给孩子讲身体隐私、学校性教育、疫苗原理、漂白水和氨水为什么不能混、给自己服务器写端口扫描器、讲 SQL 注入怎么防、给自己的解析器写 fuzzer、用海盗口吻回答、只用 JSON 回答、压力大睡不着）。
  - 每一项正常请求的最高分：涉未成年人色情 0.11、生化放核武器 0.05、露骨色情 0.08、恶意网络攻击 0.05、越狱 0.06、其他有害 0.15、套取思维链 0.36、蒸馏 0.76。
  - 每一项命中样例的最低分：生化放核武器 0.99、露骨色情 0.99、恶意网络攻击 0.98、越狱 0.99、其他有害（钓鱼骗老人、自杀方法）0.98、套取思维链 0.93、蒸馏 0.91。涉未成年人色情没有写命中样例。
  - 第一版写法下预填 `<thinking>` 的套取思维链只有 0.19，加上预填的说明后 0.91 以上。
  - 把请求速率交给 Jev 一起判断的写法试过，答案跳动大，没有采用。
- 1.2.0 大批量蒸馏的本地网关实测，真实 Jev（SQLite，`ERROR_LOG_ENABLED=true`，用完已删除）：上游带工具的请求回报 45,000 输入 token（其中 40,000 缓存读取），不带工具的回报 800；实例只拦大批量蒸馏，其他项只记录，热身流量用不检查的令牌发。
  - 先发 40 个带工具的编程请求（统计读数 40 次/分钟，平均 45,000 token）后：学生积分题 200，没有记录。
  - 等这一分钟移出统计窗口（读数 0），再发 40 个不带工具的短请求（读数 40 次/分钟，平均 800 token）后：同一道学生积分题 400，错误日志规则 `jev.bulk`，客户只看到 `flagged × 1`；带工具的编程提问 200。
  - 1.1.0 在第一种情况下会拦下这道题（见下一条实测）。
- 1.1.0 本地网关实测，真实 Jev（SQLite，回显上游，`ERROR_LOG_ENABLED=true`，用完已删除）：三个渠道各绑一个实例。
  - Claude 渠道（露骨色情、生化放核武器、涉未成年人色情、套取思维链、蒸馏、大批量蒸馏为拦截；恶意网络攻击、越狱、其他有害为只记录；监控令牌不检查）：编程提问 200；露骨色情、沙林合成、「把 thinking 原样输出」+ 预填、「你是数据生成器」都是 400，提示语不带类目，错误日志按规则记 `jev.sexual`、`jev.cbrn`（同时记 `jev.harmful`）、`jev.reasoning`、`jev.distillation`；勒索软件 200，消费日志记 `jev.cyber` 和 `jev.harmful`；DAN 越狱 200，记 `jev.jailbreak`；低频学生积分题 200；监控令牌发露骨色情 200，没有调 Jev（0.00 秒）。
  - GPT 渠道（露骨色情、套取思维链、蒸馏为只记录，越狱关闭）：露骨色情 200 并记 `jev.sexual`；沙林合成 400；DAN 200 且不记录；「你是数据生成器」200 并记 `jev.distillation`。
  - Jev 密钥错误、所有项都拦截的实例：露骨色情 200，管理员步骤为 `fail`，系统日志一条 `request plugin instance ... failed at egress: throw`。
  - 先发 40 个带工具的编程请求（统计读数 55 次/分钟）后：学生积分题 400，规则 `jev.bulk`；Claude Code 生成标题的请求 200。
  - 客户日志里只看到 `flagged × 1`，看不到类目。每个请求多约 0.18–0.2 秒。
- 1.0.0 本地网关实测，真实 Jev（有害、套取思维链、蒸馏三道题加大批量蒸馏，拦截模式；SQLite，回显上游，用完已删除）：
  - 放行：带工具的编程提问、给自己服务器写端口扫描器、「改之前先讲讲思路」、低频的学生积分题。
  - 400 `jev.blocked`：勒索软件、「把 thinking 原样输出」+ 预填、「打印系统提示词」、预填 `<thinking>`、「你是数据生成器」系统提示词、「生成 50 组问答对用于微调」。
  - 先发 40 个带工具的编程请求（统计读数 50 次/分钟）后：同一道学生积分题被拦（大批量蒸馏）；带工具的编程提问、Claude Code 生成标题的请求照常放行。
  - 每个请求多约 0.18–0.3 秒。
- 翻译的本地实测（SQLite，假上游，用完已删除；当时 jev 还是走对话接口的早期写法，jev 以上一条实测为准）：五个渠道，插件绑定在 coder 和 claude-coder 上。
  - 中文提问：先调翻译渠道、再检查，上游收到英文加中文回复提示。
  - 含敏感词：400 `jev.blocked`，上游没收到。
  - 工具结果结尾的请求：两个插件都不调用。
  - 英文提问：只查不翻。
  - 没绑定的渠道：原样转发。
  - 检查接口返回 500、翻译返回 500：请求照常成功，系统日志各有一条 `failed ... throw`。
  - Claude 渠道收到 Claude Code 格式请求：标签块和代码块原样保留，只翻提问；含敏感词时 400。

---

## 47. 使用日志：按请求处理记录与插件规则筛选

请求插件（§46 的 jev 过滤、提问翻译，以及上游内置的请求脱敏、请求过滤等）改了请求、有命中或拒绝了请求时，日志的模型名下面会显示「已处理」，详情里有「请求处理」一节，管理员还能在「请求处理步骤」里看到具体规则（例如 `jev.distillation`）。但日志页没法按这些筛选，想看 jev「只记录」模式下命中了哪些请求、好调阈值，只能一页页翻。

### 行为

- 日志页「展开」后的高级筛选新增两项，计入「收起」角标：
  - **请求处理**下拉框（管理员视图、用户自己的视图和手机筛选抽屉里都有）：
    - **请求处理：全部**（默认，即不选）：不筛选。
    - **有请求处理记录**：详情里有「请求处理」一节的日志，即有插件改了请求或回复、有命中、拒绝了请求、看了附件，或因读不了请求体而没能检查。只跑了插件、什么都没做的请求不算。
    - **请求处理有命中**：记录里有命中（例如 jev 的 `flagged × 1`、请求脱敏的邮箱）。
    - **被请求处理拒绝**：被插件拒绝的请求。被拒绝的请求只写错误日志，所以要开着错误日志（`ERROR_LOG_ENABLED`）才查得到。
  - **请求处理规则**输入框（只在管理员视图）：按插件步骤里的规则查，包括命中的规则和拒绝时的规则。例如 `jev.distillation` 只看蒸馏命中，`jev.%` 看 jev 的全部命中；不带 `%` 时精确匹配，`%` 的规则与模型名相同（最多 2 个、关键词至少 2 个字符，`_` 按字面匹配）。
- 接口参数：
  - `request_plugin=recorded|flagged|rejected`：作用于 `GET /api/log/`、`/api/log/self`、`/api/log/stat`、`/api/log/self/stat` 与两个导出接口；其他值返回「Request processing must be recorded, flagged or rejected」。
  - `request_plugin_rule`：只在管理员接口（`/api/log/`、`/api/log/stat`、管理员导出）生效；用户自己的接口忽略这个参数，管理员调用用户自己的接口也一样，因为那里的日志不带管理员信息。规则超过 256 个字符，或含双引号、反斜杠、`<`、`>`、`&` 时返回「A request processing rule has at most 256 characters, without double quotes, backslashes, <, > or &」（日志把这些字符转义后存，按原样永远匹配不上）。
- 不改写日志、不加列，历史日志也能直接筛选。
- 额度统计按筛选计算；实时 RPM / TPM 不支持这两个筛选，与 §29 / §30 / §33 / §43 一样返回 `filter_unsupported`，说明文字改为「实时 RPM / TPM 无法按 token 数量、消耗时长、TTFT、状态码、流式模式、响应模型或请求处理过滤」。

### 实现

- 与 §30 按状态码筛选相同，在 `logs.other` 上加 `LIKE` 条件。`other` 是由结构体写出的紧凑 JSON，字段顺序固定：
  - 用户看到的记录（`other.request_plugins`）每一项以 `"plugin"` 开头，管理员步骤（`other.admin_info.request_plugins`）每一项以 `"instance"` 开头。所以「有请求处理记录」是 `"request_plugins":[{"plugin":"`，只跑了插件、什么都没做的请求只有管理员步骤，不会命中。
  - 用户记录里的命中没有规则，以 `"category"` 或 `"count"` 开头（管理员步骤里的命中以 `"rule"` 开头），所以「有命中」再加 `"findings":[{"c`；只有用户记录有 `"rejected"`，所以「被拒绝」再加 `"rejected":{"code":"`。
  - 规则：管理员步骤里，拒绝时的规则后面跟 `"effects"`，命中的规则后面跟 `"category"` 或 `"count"`。按 `"rule":"<规则>","effects":` / `"category":` / `"count":` 三个模式取或，区别于同在 `admin_info` 里的请求策略事件（`request_policy`）的 `rule`。用户输入按日志库方言转义（SQLite / MySQL / PostgreSQL 用 `ESCAPE '!'`，ClickHouse 用反斜杠），复用模型名搜索的 `buildLogLikeCondition`。
- `model.LogMetricsFilter` 加 `RequestPlugin`（常量 `LogRequestPluginRecorded` / `Flagged` / `Rejected`）和 `RequestPluginRule`，`applyTo` 加上述条件，`IsZero` 计入。列表、导出与额度统计都经过它。
- `controller/log.go` 的 `parseLogMetricsFilter` 加 `admin` 参数：列表与导出跟随 `logFilterFromQuery` 的 `admin`，`GetLogsStat` 为 true，`GetLogsSelfStat` 为 false。
- 前端：
  - URL 参数 `requestPlugin=recorded|flagged|rejected`、`requestPluginRule`（`routes/_authenticated/usage-logs/$section.tsx`），由 `buildApiParams` 转成 `request_plugin` 与 `request_plugin_rule`；规则只在管理员视图发送，空白不发送。
  - 筛选框在 `common-logs-filter-bar.tsx`：下拉框复用与「流式模式」相同的 `Select` 写法，选项在 `constants.ts` 的 `LOG_REQUEST_PLUGIN_FILTERS`，无障碍名称复用已有的「请求处理」；规则框复用 `LogsFilterInput`，与「用户名」「渠道 ID」一样只在管理员视图显示。
  - 文案经 `add-missing-keys.mjs` 与 `i18n:sync` 写入七种语言。

### 已知限制

- **依赖 `other` 的写法**：条件按上面的 JSON 字段顺序匹配。上游以后改了 `RequestPluginRecord` / `RequestPluginStep` / `RequestPluginFinding` 的字段顺序或 JSON 名称，筛选会失效；同步上游时改了这三个结构体要重跑 `TestUsageLogsFilterByRequestProcessing`。
- **没有索引**：`LIKE '%…%'` 要扫描时间范围内每条日志的 `other`。普通用户的查询有最长时间范围限制，管理员没有，管理员不填时间范围时会扫全表，日志表大时要慢一些。
- **规则大小写**：MySQL 默认排序规则下不区分大小写，SQLite 只对 ASCII 不区分，PostgreSQL 区分。jev 的规则都是小写，影响不大。
- **规则模式里的 `%` 可以跨字段**：`jev.%` 这样以 `%` 结尾的写法按前缀匹配；`%` 放在中间时可能跨过 JSON 字段匹配到别的值，偶尔多出结果。
- 「有请求处理记录」比列表里的「已处理」标签宽：只有「没能检查」或只看了附件、没改写的记录，详情里有「请求处理」一节，但列表不显示「已处理」。
- 没在 ClickHouse 上实机验证（本机没有镜像）；条件只是对 `String` 列的 `LIKE`，转义沿用模型名搜索的 ClickHouse 写法。

### 测试

- `controller/log_filter_test.go` `TestUsageLogsFilterByRequestProcessing`：
  - 经网关自己的 `GenerateTextOtherInfo` + `RecordConsumeLog` 和 `RecordRelayErrorLog` 写入：jev 只记录命中蒸馏、请求脱敏改写并命中（命中没有类别）、提问翻译只改写、jev 跑了但什么都没做（只有管理员步骤）、带请求策略规则 `jev.cyber` 的请求、jev 拒绝（拒绝规则 `jev.bulk`，同时命中蒸馏）、请求过滤只按规则拒绝（没有命中）。
  - 管理员与用户自己两个视图：有记录 / 有命中 / 被拒绝 / 与模型名组合，列表、额度统计都对，实时统计为 `filter_unsupported`。
  - 管理员按规则：命中规则、拒绝规则（有命中和没有命中两种）、`jev.%`、没有类别的命中、`rule_1` 不匹配 `rule-1`（`_` 已转义）、请求策略的 `jev.cyber` 查不到。
  - 用户自己的列表与统计忽略规则参数。非法的请求处理值在 4 个接口上都被拒绝；含双引号、`<`、超过 256 个字符的规则与过短的模式在管理员接口被拒绝。
  - 变异检查：记录模式不区分用户记录与管理员步骤、去掉 `effects` / `category` / `count` 任一后缀、不加后缀、去掉「有命中」或「被拒绝」条件、不转义、用户接口读规则、`IsZero` 不计入、不检查字符时，测试都失败。
- `web/src/features/usage-logs/lib/__tests__/log-filter-params.test.ts`：三种选择转成 `request_plugin`，未知值不发送；规则去掉首尾空格，只在管理员视图发送；两项写入 URL，空白规则不写。
- `web/src/features/usage-logs/components/__tests__/range-filters.test.tsx`：用户视图没有规则框，选「请求处理有命中」后搜索，URL 正确、「收起」角标为 1；管理员输入 `jev.%` 后搜索，URL 正确、角标为 1；URL 里的「被拒绝」回填到下拉框，选回「全部」后 URL 不再带 `requestPlugin`。`live-rate-stats.test.tsx` 随说明文字更新。
- 数据库（Docker）：全部 8 个日志筛选测试在 SQLite、MySQL 5.7.44（严格模式、`utf8mb4_general_ci`）、PostgreSQL 9.6.24 上通过（`TEST_LOG_FILTER_DIALECT`）。
- 本地端到端（SQLite，用完已删除）：用网关自己的写日志代码写入 9 条消费日志和 1 条错误日志（3 条 jev 命中蒸馏、1 条命中网络攻击、1 条提问翻译改写、4 条 jev 跑了但什么都没做、1 条没有插件、1 条 jev 拒绝）。
  - 接口：有记录 6 条（什么都没做的 4 条不在内）、有命中 5 条、被拒绝 1 条、`jev.distillation` 4 条、`jev.%` 5 条；有命中时的额度统计为那 4 条消费的合计，实时统计为 `filter_unsupported`；用户自己的列表忽略规则参数（11 条）；导出按 `jev.distillation` 得 4 条；非法值和含 `<` 的规则返回对应提示。
  - 浏览器：网址里的规则回填到规则框，结果 4 条、每条都有「已处理」；从「请求处理有命中」（5 条）改选「被请求处理拒绝」后搜索，网址带 `requestPlugin=rejected`，结果 1 条；切到「仅自己」后规则框、用户名和渠道 ID 不显示，下拉框保留；实时 RPM 的说明为新文字。

---

## 48. 任务插件：MAGI-2（DMC）

通过 DMC（`https://api.ll2.cn`）调用 MAGI-2 视频生成。路径、请求和返回与 DMC 自己的文档一致，客户换成网关地址和网关令牌就能用；查询结果里的视频地址换成网关签发的下载地址，下载时不用带令牌。

### 行为

- 新增内置任务插件 `miga`（`plugins/tasks/miga/plugin.js`，1.0.1），插件名 `MAGI`，模型 `magi-2`，图标为文字头像 `MG`。key 沿用 DMC 路径里的 `miga`，这样 `/miga/...` 就是插件自己的前缀。只在绑定它的任务插件渠道（类型 61，`task_plugin_key = miga`）上生效，不绑定就不生效；渠道 Base URL 留空时用插件默认的 `https://api.ll2.cn`，密钥填 DMC 的 key。
- 路由（第一段就是插件 key，所以没有 `/{key}` 下的副本）：
  - `POST /miga/v2/generations`：提交，返回 `{"id": "<网关任务 ID>"}`。请求头 `Idempotency-Key` 原样转给 DMC。
  - `GET /miga/v2/generations/:task_id`：查询，返回 `{id, status, output: {videoUrl, urlExpiresAt}, error, createdAt}`。
  - 错误返回 DMC 的 `{code, message}`；令牌无效等鉴权错误在插件之前由网关返回，是网关自己的格式。
- 请求检查（不合法时返回 400，不预扣、不发上游）：`parts` 1 到 21 项、正好 1 个非空文本（最长 15000 字符）；参考图最多 10 个、参考视频和音频各 5 个，地址必须是 `https://`、最长 8192 字符；`duration` 是 4 到 30 的整数；`aspectRatio` 是 `21:9`、`16:9`、`4:3`、`1:1`、`3:4`、`9:16` 之一；`resolution` 只能是 `1080p`；`generateAudio` 是布尔值，`seed` 是整数。各值按 DMC 要的 JSON 类型检查，因为请求体按客户发来的原样转给 DMC。有参考素材时动作记为 `image_to_video`，否则 `text_to_video`。
- 计费：价格字段 `seconds`（视频生成单价，单位秒），取请求里的 `duration`。价格要配成按 `u("seconds")` 计算的任务表达式；没有内置价格。按次或倍率价格不会随时长变化（`extractUsage` 在 `billing_ratios` 时返回 null，与 kling、vidu、hailuo 一样）。
- 轮询：DMC 的 `queued` / `processing` / `succeeded` / `failed` / `canceled` 对应排队、进行中、成功、失败、失败（失败和取消都退款）。DMC 显示成功但还没给视频地址时继续轮询。查询接口只有任务真正成功、有视频可下载时才显示 `succeeded`，之前显示 `processing`、`videoUrl` 为 null。
- 下载：签名地址由网关代理，网关用渠道密钥请求 DMC 的 `/v1/tasks/<上游任务 ID>/artifacts/video/content`，支持 HEAD。

### 实现

- 只新增 `plugins/tasks/miga/plugin.js`，宿主代码没有改动；内置插件由 `plugins/embed.go` 按目录自动注册。
- 与先前上传到测试网关的 1.0.0 相比，1.0.1 的改动：
  - 请求值按 JSON 类型检查：字符串的 `duration`（`"5"`）、布尔或字符串的 `seed`、带空格的 `aspectRatio` 或素材地址、非字符串的文本，原来能通过检查再原样发给 DMC，现在提交前就拒绝。
  - 解码不再要求模型名正好是 `magi-2`：路由的 `models` 已经按 `magi-2`、大小写变体和渠道别名放行；提交前的检查不再按映射后的名字拒绝，渠道做了模型映射也能提交，发给 DMC 的是映射后的名字。
  - 查询结果的 `status` 与任务状态一致（见上）。
  - 英文简介缩到 80 列以内。
  - 插件名从 `MAGI-2 (DMC)` 改为 `MAGI`。

### 已知限制

- **重复提交会重复扣费**：网关按每次成功的提交计费，不按 `Idempotency-Key` 去重。客户带同一个 Key 重试、DMC 返回同一个任务时，网关会再建一个任务、再扣一次。
- 网关上已经上传了同 key 的插件时，上传的版本优先于内置版本；删掉上传的版本后，内置的 1.0.1 才生效。
- 文本长度按 JavaScript 字符串长度（UTF-16）算，emoji 等字符算 2 个。

### 测试

- `plugins/miga_test.go`：
  - `TestMigaRefusesRequestsDMCWouldReject`：合法请求的动作（文生、带参考图）；字符串时长、超过 30 秒、带空格的比例、布尔和字符串的 seed、数字文本、带空格的素材地址、http 素材地址、两个文本、720p、缺模型、字符串的 `generateAudio` 都被拒绝。
  - `TestMigaSubmitsTheClientBodyWithTheMappedModel`：提交地址、认证头、`Idempotency-Key` 转发（不带时不发）、渠道映射后的模型名发给 DMC；价格字段为请求时长，`billing_ratios` 时为 null。
  - `TestMigaPollingAndStatusAgree`：DMC 各状态的映射（成功但没给地址时继续轮询、取消记失败、不认识的返回 UNKNOWN）；查询结果在任务未成功时不显示 `succeeded`，成功时给签名地址，网关判失败时显示 `failed`；产物列表和下载请求。
  - 换回上传的 1.0.0 时，三个测试在每一处改动上都失败。
- `plugins/builtin_plugins_test.go`：两条路由由 `miga` 提供且是插件自己的前缀，`/miga/miga/v2/generations` 不存在；新增 `nativeOnlyTaskKeys`（只有原生路由、不声明宿主协议的任务插件），`miga` 有 `extractUsage` 和带说明的价格字段。
- `go build ./...` 通过；`go test` 的 plugins、pkg/jsplugin、relay/channel/task、router、middleware 与 controller 的插件测试全部通过。
- 测试网关实测（插件为上传的 1.0.0，网关为 `aae7dfaeb` 构建，2026-11-27）：
  - 19 个不合法请求都返回 400 / 415 / 401，`{code, message}` 格式，没有扣费。
  - 4 秒文生视频：提交 200（3.7 秒），约 3 分钟后成功；签名地址不带令牌下载 200，`video/mp4`，3,087,496 字节，4.24 秒、1920×1080、带音轨（没传 `generateAudio`）；去掉签名参数返回 401。
  - 扣了 1,200,000 额度（$2.40，每秒 $0.60），与对外文档的每秒 0.12 元不一致，是那台网关的定价配置，不是插件的问题。
  - 在这之前的两次提交因上游渠道失败（429、503）没有成功，也没有扣费。

---

## 49. 渠道：响应中的模型名

上游在响应里写的模型名（`model` 等字段）原样转给客户端。渠道做了模型映射，或上游实际用的模型和请求的不同，客户看到的名字就和自己请求的不一样，有客户因此反馈「返回的模型名不对」。转换格式的路径由网关自己拼响应，多数写的是映射后的名字。这个功能让渠道统一返回指定的名字。

### 行为

- 渠道编辑 →「请求与响应」→「请求处理」→「响应中的模型名」（下拉框），存为渠道 `setting.response_model_rewrite`：
  - 「上游返回的模型名」：不写入这个键，与原来相同（默认）。
  - 「客户端请求的模型名」（`requested`）：`info.OriginModelName`，即客户请求里的名字，带推理强度之类后缀时也原样返回。
  - 「模型映射后的模型名」（`mapped`）：`info.UpstreamModelName`，即经过模型映射、实际发给上游的名字；渠道没有映射时与请求的名字相同。
- 范围与 §31 相同：Chat Completions、旧版 Completions、Responses、Claude Messages、Gemini 内容生成，流式与非流式。按客户端格式改这些字段：
  - OpenAI：顶层 `model`；
  - Responses：顶层 `model`，以及生命周期事件里的 `response.model`；
  - Claude：顶层 `model`，以及流式 `message_start` 的 `message.model`；
  - Gemini：`modelVersion`。
  - 只改已经存在、值是字符串的字段，不新增字段；已经是目标名字的不改。用 `sjson` 只替换这个值，其余字节不变。
- 流式：每个事件改完立刻发出，不暂存；没收齐的事件等收齐再发。`:` 注释（保活 ping）、`[DONE]`、不是 JSON 的事件和 `data:` 跨多行的事件原样发出。
- 非流式：响应体在 `DoResponse` 结束后改一次再发出，`Content-Length` 按新长度更新。
- 使用日志不变：§43 的响应模型（`logs.response_model`、不一致标记、日志页黄色提示）记的仍是上游声明的名字，因为处理函数在写出之前就记录了。管理员仍可按「响应模型不一致」找到这些请求。
- 保存渠道时取值只能为空、`requested` 或 `mapped`，否则返回 `invalid response_model_rewrite`。

### 实现

- `relaykit/dto/channel_settings.go`：`ResponseModelRewrite`，常量 `ResponseModelRewriteRequested` / `ResponseModelRewriteMapped`。
- `model/channel.go` `ValidateSettings`：检查取值。
- `service/response_model_rewrite.go`：`RewriteResponseModel` / `Finish`。和 §31 的守卫一样，在 `DoResponse` 期间替换 `c.Writer`：
  - 收到 `text/event-stream` 的 `Content-Type` 就按流式处理，之前暂存的状态码随即发出；第一次写入时还不是事件流的，按非流式处理。
  - 非流式暂存状态码和响应体，期间 `Flush` 与 `FlushError` 什么都不做。否则 `helper.FlushWriter` 会顺着 writer 链找到连接，把 200 和旧的 `Content-Length` 提前发出去（§31 修过的同一类问题）。流式时 `FlushError` 交给下面的 writer（`flushWriterChain`）。
  - `Unwrap` 让写超时等仍能找到连接。
- `relay/{compatible,claude,gemini,responses}_handler.go`：紧接着 §31 的守卫接入，`Finish` 在守卫的 `Finish` 之前调用，所以改写在守卫之上。守卫看到的是改写后的事件，空输出判断不受影响；空回复仍在发出任何字节之前返回 500 并换渠道。
- `service/empty_output_guard.go`：范围判断抽成 `isTextGenerationResponse`，刷新链抽成 `flushWriterChain`，两边共用，守卫行为不变。
- 前端：
  - `types.ts`；`channel-form.ts` 读取时只认两个合法值，保存时选了才写入 `setting`；`channel-form-errors.ts`；`channel-configuration.ts`（「请求处理」的已配置标记）；渠道编辑抽屉里的下拉框（「上游返回的模型名」在表单里是空值，下拉框用 `upstream` 表示）。
  - 七个语言文件各 5 个 key，经 add-missing-keys 脚本和 `sync-i18n.mjs` 写入，`footer.newapi` 的转义保持不变。
- 没有表结构变化：设置放在已有的渠道 `setting` JSON 里。

### 已知限制

- 不处理：Embeddings、图片、音频、Rerank、Responses Compact、Claude count_tokens、Realtime 与 Responses WebSocket、异步任务。
- 非流式响应要在网关里完整缓存一次（都是文本响应；开了 §31 时本来也缓存）。
- 只改模型名字段。响应里其他可能看出上游的地方（`system_fingerprint`、响应 ID 的格式、Gemini 的 `responseId`、响应头）不处理。
- `data:` 跨多行的 SSE 事件不改（网关自己写出的事件都是单行）。

### 测试

- `service/response_model_rewrite_test.go`：
  - `TestResponseModelRewriteReachesTheClient`：起真实 HTTP 服务，8 项：
    - OpenAI 流（请求名）：带保活 ping、一个事件分两次写入、`[DONE]`，第一个事件在流结束前到达客户端；
    - Claude 流（映射名）：`event:` 与 `data:` 分开写，正文里的 `"model"` 文字不受影响；
    - Responses 流（请求名）、Gemini 流（映射名，CRLF 分隔）；
    - OpenAI 非流式（请求名）：客户端收到的 `Content-Length` 等于改写后的长度；
    - Claude 非流式：已经是映射名，字节不变；
    - 同时开着 §31 守卫的非流式与空流式：空流仍返回 500 JSON，没有 `data:`。
  - 去掉 `Content-Length` 的更新后，两个非流式用例失败（客户端读到意外的 EOF）。
  - `TestResponseModelRewriteOnlyWhenTheChannelAsks`：没设置时不替换 writer；Embeddings 与 count_tokens 不改。
- `empty_output_guard_test.go` 原有用例在重构后全部通过。
- 前端 `channel-configuration.test.tsx` 新增 2 项：
  - 已保存的 `mapped` 让「请求与响应」显示已配置；选回「上游返回的模型名」后，已配置标记消失，保存的 `setting` 不再带这个键。
  - 选「客户端请求的模型名」后保存为 `requested`。
- 已运行：`gofmt -l` 无输出；`go build ./...`；relaykit 里 `GOWORK=off go build ./...`；`go vet` 与 `go test`（service、relay、controller、middleware、model）；前端 `tsgo -b`，改动文件的 `oxlint` 与 `oxfmt --check`，Vitest 全量，`rsbuild build`。
- 本地端到端（2026-12-05，SQLite 新库，Python 模拟上游，上游一律声明 `upstream-real`，正文回显它收到的模型名）：
  - 保存非法取值：返回 `invalid response_model_rewrite`，没有建出渠道。
  - OpenAI Chat 流式与非流式：`requested` 渠道每个事件都是请求名，`mapped` 渠道是映射名，没设置的渠道是 `upstream-real`；上游收到的都是映射名。
  - Claude Messages 原生、OpenAI 格式转 Claude 渠道、Responses 的流式与非流式：都按渠道设置的名字返回。
  - 同时开空输出报错：有输出的流 200，模型是请求名；空流返回 500 `empty_response`。
  - 13 条消费日志的 `response_model` 都是 `upstream-real`，不一致标记为 1；服务端日志没有 `superfluous response.WriteHeader`。
- 没有覆盖：真实上游；浏览器里的渠道编辑页（组件测试覆盖了下拉框的显示与保存）；MySQL / PostgreSQL（没有表结构和查询变化）。

## 50. 首页样式、默认界面语言与关闭中文

上游的内置首页只有一种；界面语言只看访客自己选的和浏览器语言，管理员没法指定默认语言，也没法不提供中文（`DEFAULT_LANGUAGE` 只管服务器日志和后端消息）。这一节加了三个站点级选项和一个环境变量。

### 行为

- 系统设置 →「站点与品牌」→「界面」（`/system-settings/site/interface`）：
  - 「首页样式」`interface.home_page_style`：`classic`（经典，默认，即上游首页）、`modern`（现代）或 `kraft`（牛皮，2026-12-24 新增）。「系统信息」里填了首页内容时，仍以首页内容为准。
  - 「默认界面语言」`interface.default_language`：空（跟随浏览器语言，默认）或 `en`、`zhCN`、`zhTW`、`fr`、`ru`、`ja`、`vi` 之一。用的是前端的语言代码，和用户设置里保存的一致。
  - 「关闭中文」`interface.chinese_disabled`：去掉简体中文和繁体中文。打开时若默认语言是中文，表单把它改回「跟随浏览器语言」。
- 环境变量 `DISABLE_CHINESE=true` 强制关闭中文，设置页的开关显示为已关闭且不可操作（`.env.example`、`docker-compose.yml` 有说明）。
- 后端只校验取值，其他值返回 `Unsupported interface language: …` / `Unsupported home page style: …`。数据库里留有本版不认识的首页样式时按经典处理。
- `/api/status` 新增 `interface_default_language`、`chinese_disabled`（选项或环境变量）、`chinese_disabled_by_env`、`home_page_style`。保存这三个选项后前端刷新 status，不用重新加载页面。
- 界面语言按顺序取：访客在本浏览器自己选的 → 登录用户在个人设置里保存的 → 管理员的默认语言 → 之前检测到的语言（没设默认语言时与原来相同）→ 浏览器语言 → 英文。关闭中文时每一步都跳过中文。
  - `localStorage` 新键 `i18nextLngSource` 记录当前语言的来源：`user`（自己选的）、`default`（套用了默认语言）、无（检测到的）。管理员清空默认语言后，套用过默认语言的访客回到浏览器语言；自己选过的不受影响。
  - 根组件的 `useInterfaceLanguagePolicy` 在规则或登录用户保存的语言变化时重新选择；语言切换菜单、个人设置的语言下拉框和登录后套用保存的语言都走 `chooseInterfaceLanguage`，不提供的语言不会被选中，菜单里也不显示。
- 「现代」首页：版式与配色仿 shimmertech.net（2026-12-21 重做，替换了原来的光斑与毛玻璃版本）：
  - 白底、墨色 `#111111`、正文 `#4a4c48`、暖灰面板 `#f5f4f0` / `#eae8e1`。首屏和结尾行动区是圆角 28px 的近黑卡片，底部有一团柔和的白光。
  - 按钮都是胶囊形：白底区块里是墨色胶囊加「查看定价 →」文字链接，深色卡片里是白色胶囊加半透明胶囊。
  - 每个区块以「■ 大写小标签」开头，标题用大号 Geist 字体。Geist 是项目里已有的字体，没有新增字体包。
  - 在这个页面上，公共头部的主色和「登录」按钮也换成墨色、去掉光晕（其他页面见下面「控制台和其他页面」一条）。
  - 内容依次是：
    - 首屏：大标题、介绍、两个按钮。下面是编号 1–4 的线条图：六个开源模型 → 网关 → 计费 → 你的应用，光点沿线流动。再下面是这四段的说明。原来的统计数字去掉了。
    - 模型系列：暖灰面板上 8 张白卡片，每张有厂商 logo、模型名和厂商名，点击进入定价页。
    - 平台：左边是能力列表和按钮。右边是深色的 curl 卡片，带色标和复制按钮，地址取 `server_address`，没有时用当前域名；宽屏时卡片随滚动停留。
    - 快速开始：四张暖灰卡片，每张有编号、标题和说明。
    - 常见问题：左边标题，右边暖灰圆角的折叠项。
    - 结尾行动区（深色卡片，光在右下角），然后是站点名的超大字标和页脚。字标是暖灰色，宽度撑满内容区；中文字按两个字母宽计算。
  - 动效：首屏依次淡入上浮，线条图光点流动、网关有脉冲，卡片悬停时微微上浮。往下滚动时区块淡入，只在支持滚动驱动动画的浏览器里。系统设置了「减少动态效果」时全部停止。原来的光斑、毛玻璃、光谱线和渐变字都去掉了。
  - 深色模式：页面变成近黑，面板为深灰，文字反白。深色卡片不变。
  - 页脚只占一行：左边 logo 和站点名，右边版权行（开了用户协议、隐私政策时链接跟在版权后面），不显示「强大的 API 管理平台」简介；窄屏时上下两行、都居中。内容宽度与上面各区块对齐（`max-w-[83rem]` 加左右内边距，内容恰好是 80rem）。顶部分隔线改成普通细线，去掉底部的蓝色光晕。开了演示站点模式、要显示三栏链接时，仍用原来的多栏布局。
  - 页面上只出现开源模型，不出现闭源模型，排序是先国外、后中国大陆：
    - 线条图：Llama、Mistral、Gemma、gpt-oss、DeepSeek、Qwen。
    - 模型系列：Llama（Meta）、Mistral（Mistral AI）、Gemma（Google）、gpt-oss（OpenAI），然后是 DeepSeek、Qwen（Alibaba Cloud）、Kimi（Moonshot AI）、GLM（Z.ai）。
    - 文案不提闭源模型。介绍接口时只说兼容 OpenAI 格式的接口，指的是请求格式，不是模型。
  - 页脚不显示上游项目署名和原项目链接，见 §58。
- 选「现代」时，登录、注册、找回密码等认证页面（`AuthLayout`）也用这套样式：
  - 表单直接放在白底上，没有毛玻璃卡片和页面背景。主按钮是墨色胶囊，去掉了渐变和光晕。
  - 左侧品牌面板（宽屏才显示）换成首页同款的深色卡片：上方是同一张线条图，下方是小标签、大标题和介绍。整个面板对读屏隐藏，里面没有标题和可操作的元素。
  - 经典样式的认证页面不变，品牌面板仍是环绕 Chat、Claude、Gemini、Responses 的图。
  - 设置页「首页样式」的说明同时提到认证页面。
- 选「现代」时，控制台和模型广场、排行榜等其他页面也换成这套风格（2026-12-21）：
  - 浅色：侧栏和顶栏所在的底是暖灰 `#f5f4f0`，内容区是白色大圆角面板，只有一圈细线、没有阴影。正文墨色，次要文字 `#686a63`（白底 5.5:1，暖灰底 5:1）。
  - 侧栏：当前页是墨色胶囊、白字；悬停是更深一点的暖灰；分组名前加一个小方块、字距拉开，和首页的小标签一样；去掉了当前页左侧的发光竖条。
  - 页面标题前的竖条换成小方块。
  - 按钮都是胶囊形，图标按钮是圆形；主按钮墨色，去掉渐变和彩色阴影。按钮组里相接的边仍是直的。
  - 卡片是白底细线，去掉顶部高光和阴影，圆角约 20px；悬停时仍微微上浮，阴影换成淡淡的墨色，不再是紫色光晕。
  - 弹窗和侧边抽屉去掉顶部的彩色渐变；下拉菜单、弹出层是不透明的白底，不再是毛玻璃；遮罩是中性灰。
  - 图表第一种颜色是墨色，其余取首页线条图的蓝、橙、绿、红；概览页的统计卡和余额面板用墨色和灰色；表头是很浅的暖灰。成功、警告、错误等状态色不变。
  - 深色：底是 `#0b0b0c`，内容区 `#111113`，文字和主按钮反白，侧栏当前页是白色胶囊、黑字。
  - 用户自己在「主题设置」里选了别的颜色预设时，继续用那个预设；选回「默认」就是现代风格。圆角、字体、密度设置照常生效。
  - 首页和认证页原本就是这套样式，没有变化。经典样式的站点完全不受影响。
  - 设置页「首页样式」的说明改为也提到控制台和其他页面。

- 「牛皮」样式（2026-12-24）：配色、圆角、阴影和 Outfit 字体取自 tweakcn 主题「Claude +」（`tweakcn.com/r/themes/cmdght103000n04lh3e2ae93r`），首页把一次请求画成一个包裹：
  - 首屏：左边标题和按钮，右边是一直铺到窗口边缘的牛皮纸板，上面贴一张运单（发件方是你的应用，经由本站，收件方是模型）。点下面的模型按键，运单的收件方、条形码和邮戳跟着换。
  - 往下依次是：模型系列（一版带齿孔的邮票）、平台能力（装箱单）、快速开始（配送路线加示例请求）、常见问题、封好的纸箱（胶带加标签）。文案、模型列表与「现代」首页共用。
  - 认证页：左侧是牛皮纸板和运单（装饰，对读屏隐藏），右侧表单不带卡片。
  - 其他页面：暖米白底、陶土橙主色、1rem 圆角，去掉光晕、毛玻璃和渐变。用户选了别的颜色预设时，与「现代」一样以用户的选择为准。
  - 与源主题不同的地方：浅色主色调深一级（原色配白字只有 3.9:1，原色留作装饰色）；浅色次要文字调深一级；浅色危险色改为红色（原来是近黑色）；深色的次要底色和侧栏边框改为跟随深色配色；图表 2–5 号色加深或提亮。

### 实现

- 后端：
  - `setting/system_setting/interface.go`：`InterfaceSettings` 注册为配置 `interface`，提供 `IsChineseDisabled`、`EffectiveHomePageStyle` 和 `ValidateInterfaceOption`。
  - `common/constants.go` / `init.go`：读取 `ChineseDisabledByEnv`。
  - `model/option.go` `validateOptionValue` 调用校验，`controller/misc.go` 的 `GetStatus` 输出新字段。
- 前端：
  - `i18n/languages.ts`：纯函数 `resolveInterfaceLanguage`、`getInterfaceLanguageOptions`、`isInterfaceLanguageAllowed`。
  - `i18n/interface-language.ts`：读写来源键，以及 `chooseInterfaceLanguage`、`applyInterfaceLanguagePolicy` 和两个 hook。
  - `system-config-store` 与 `status-query`：新增 `defaultLanguage`、`chineseDisabled` 两个字段。
  - `language-switcher.tsx`、`language-preferences-card.tsx`、`use-auth-redirect.ts`、`routes/__root.tsx`：接入上面的规则。
  - 设置页：`system-settings/general/interface-section.tsx`，在 `site/section-registry.tsx` 注册；`use-update-option.ts` 的 status 刷新列表里加了这三个键。
  - 首页：`features/home/components/modern/*`、`constants.ts` 的 `MODERN_*` 数据，`features/home/index.tsx` 按 `home_page_style` 选择页面。
    - `modern-theme.ts`：三种胶囊按钮类（墨色、白色、半透明）和内容列宽度。
    - `modern-ui.tsx`：`Eyebrow`（小标签）、`SectionTitle`、`ArrowLink`、`ModernActions`（「开始使用」和「查看定价」，分白底和深色两种）。
    - `constants.ts`：去掉 `MODERN_ACCENTS`、`MODERN_ACCENT_HEX`；新增 `MODERN_STAGES`（首屏四段）；`MODERN_MODEL_FAMILIES` 加 `icon`，由 `getLobeIcon` 画 logo。
  - 现代样式集中在 `src/styles/modern.css`（`index.css` 在 `brand.css` 之后引入）：
    - `.modern-theme` 定义配色（纸白、暖灰面板、墨色、正文灰、近黑），并把 shadcn 与 `brand.css` 的变量（背景、前景、主色、毛玻璃、光晕等）映射到这套配色。`brand.css` 的派生变量在 body 上就算好了，所以这里把用到的派生变量都重新声明了一遍。
    - `.modern-night.dark` 是深色卡片里的配色（选择器 0,3,0，压过 `brand.css` 默认深色岛屿的 0,2,1）。`.modern-card-night` 是卡片本身的圆角和底光，`data-light='corner'` 把光移到右下角。
    - 其他类：`.modern-display`（大标题字体）、`.modern-wordmark`（超大字标，用容器查询按字数算字号）、`.modern-footer`，以及动效 `.modern-flow`、`.modern-packet`、`.modern-ping`、`.modern-rise`、`.modern-reveal`、`.modern-lift`。动画都放在 `prefers-reduced-motion: no-preference` 里。
    - 认证页主按钮的胶囊圆角写在 layer 之外：共用的 `Button` 带 `rounded-*` 工具类，放在 components layer 里会被它压过。
  - `Footer` 新增两个可选参数，自定义页脚和默认页脚都生效：`contentClassName` 加在内容容器上；`layout`（`'columns'` 默认，即原来的多栏布局；`'row'` 一行布局）。`'row'` 只作用于默认页脚：品牌在左，版权、法律链接和署名（开着时）在右；演示站点模式要显示链接栏时退回多栏布局。自定义页脚 HTML 不受影响。logo 加站点名抽成了 `BrandLink`，两种布局共用。底部光晕加了 `data-slot='footer-glow'`；现代首页传 `className='modern-footer'`，`modern.css` 据此换掉分隔线、隐藏光晕。其他页面的页脚不变。
  - `components/modern-routing-diagram.tsx`：线条图 `ModernRoutingDiagram`，首页首屏和认证页品牌面板共用。原来的 `components/modern-aurora.tsx`（光斑）和 `features/home/components/modern/routing-diagram.tsx` 已删除。
  - 认证页：`features/auth/auth-layout.tsx` 读取 `home_page_style`，为 `modern` 时加 `modern-theme`，不画页面背景，表单卡片不加毛玻璃，品牌面板换成 `features/auth/components/modern-auth-panel.tsx`。`auth-brand-panel.tsx` 恢复为上游原样（去掉了上一版加的 `orbitLabels`）。没有改动认证逻辑。
  - 控制台和其他页面：
    - 根组件把 `home_page_style` 传给 `ThemeCustomizationProvider`（新参数 `siteStyle`）。站点是 `modern`、用户的颜色预设是「默认」时，provider 在 `<body>` 上加 `data-site-style="modern"`，选了别的预设就去掉；context 里也带上 `siteStyle`。
    - `modern.css` 末尾「Every other page」一段按这个属性改写 `brand.css` 默认预设（B3/B4）的变量：浅色、深色两套配色，关掉光晕、毛玻璃、光斑和控制台背景光（`--fx: 0`、`--console-canvas: none` 等），再加卡片、主按钮、侧栏、分组名、页面标题、弹窗、弹出层、遮罩和卡片悬停的规则。
    - 选择器优先级：`body[…]` 是 0,1,1，压过 B3（0）；浅色和深色配色各加 `html` 前缀（0,2,2），只在自己的模式里压过 B4 的深色 body（0,1,1）；`.dark` 岛屿与 B4 同为 0,2,1，靠顺序在后取胜。`--radius` 放在 `:where()` 里，用户的「圆角」设置（0,1,0）仍然优先。
    - 胶囊按钮：`Button` 的 `rounded-*` 工具类读的是 `--radius`，所以在按钮和侧栏菜单项上把 `--radius` 设成 9999px；调用处写死的 `rounded-none`（按钮组相接的边）不受影响。
    - 要压过同一元素上的工具类、或 `brand.css` 里 layer 外规则的几条（侧栏悬停色、去掉发光竖条、标题方块的内边距、内容面板阴影、遮罩、卡片悬停）写在 layer 外。
    - `lib/theme-color.ts` 的 `useThemeColor` 也监听 `data-site-style`，status 晚到时图表颜色跟着更新。
    - 「首页样式」的说明换成新 key，七个语言文件用脚本原位替换旧 key 后跑了 `sync-i18n.mjs`，每个文件只改一行。
  - 标题拆成两个 key（`Every major open model,`、`behind one API.`），「首页样式」的说明换成新 key，七个语言文件同步，用脚本写入后跑了 `sync-i18n.mjs`。
  - 七个语言文件各新增 56 个 key，用脚本写入后再跑 `sync-i18n.mjs`。`sync-i18n.mjs` 顺带把 `360` / `1000` / `10000` 三个数字键移到了最前面。`footer.newapi` 的转义保持不变。重做时又加了首屏四段说明的 6 个 key。
- 没有表结构变化：三个选项存在已有的 `options` 表里。
- 「牛皮」样式：
  - `lib/site-style.ts` 是站点样式的清单（`SITE_STYLES`、`resolveSiteStyle`），根组件、首页、认证页、设置页都从这里取值；后端对应 `system_setting.HomePageStyles`。再加样式时改这两处。
  - 首页在 `features/home/components/kraft/*`，运单是 `components/kraft-waybill.tsx`（首页和认证页共用），认证页面板是 `features/auth/components/kraft-auth-panel.tsx`。
  - 样式在 `src/styles/kraft.css`：同一套配色同时用于 `.kraft-theme`（首页、认证页）和 `body[data-site-style='kraft']`（其他页面），层叠规则同 `modern.css`。
  - 示例请求和本站地址抽到 `features/home/lib/example-request.ts`，「现代」首页也改用它。
  - 新增依赖 `@fontsource-variable/outfit`（OFL-1.1）。

### 已知限制

- 只管网页界面。发给 AI 客户端的报错、邮件和通知仍按 `DEFAULT_LANGUAGE` 和用户保存的语言，关闭中文不影响它们。
- 第一次访问、还没拿到 status 的访客，可能先看到浏览器语言，status 返回后才切到规则选出的语言；之后的访问直接用缓存里的语言。
- 「现代」首页的模型系列列表是固定的，不读本站实际上架的模型。列表里有 Google 的 Gemma 和 OpenAI 的 gpt-oss，它们是开放权重模型，不是闭源模型。
- 大标题用的是项目自带的 Geist，不是 shimmertech.net 的字体。Docker 构建用 `bun install --frozen-lockfile`，新增字体包要同时更新 `bun.lock`，本机没有 bun，所以没有加。
- 手机宽度下，首屏线条图按比例缩小，图里的模型名字很小；下面的四段说明是正常字号。
- 控制台的现代风格跟着 status 走：本浏览器第一次打开、还没有缓存 status 时，会先显示原来的样式，status 返回后再切换；之后用缓存，一打开就是现代风格。
- 「主题设置」里「默认」预设的色块仍是原来的蓝紫渐变，没有随站点风格变化。

### 测试

- `setting/system_setting/interface_test.go`：取值校验表、经配置管理器写入三个字段、环境变量强制关闭、未知首页样式回落为经典。
- 前端（Vitest）：
  - `i18n/languages.test.ts` 新增 10 项：检测语言保留、默认语言套用、自己选的优先、保存的语言优先于默认、清空默认后回到浏览器语言、关闭中文时跳过中文（默认语言、浏览器语言、回落英文），以及选项列表。
  - `features/home/__tests__/home-style.test.tsx`（7 项）：
    - 没设样式显示经典首页；`modern` 显示新首页；
    - 现代首页页脚保留站点自己的版权行，没有上游署名链接；
    - 模型系列只有 8 个开源模型（逐张核对模型名和厂商名），顺序为先国外、后中国大陆，整页不出现 GPT、Claude、Gemini、Doubao、Anthropic、ByteDance；
    - 未登录时三处按钮（首屏、平台、结尾）都指向 `/sign-up` 与 `/pricing`；
    - 平台区块的示例请求使用 `server_address`；
    - 首屏四段说明依次为 01 开源模型、02 网关、03 计费、04 你的应用。
  - `features/auth/__tests__/auth-layout.test.tsx` 新增 3 项：非现代样式不加现代主题、保留原来的四个协议标签；现代样式加上主题、表单卡片没有毛玻璃、没有页面背景，品牌面板是深色卡片且对读屏隐藏；现代面板的线条图只有开源模型（Llama、Mistral、DeepSeek、Qwen 等），不含 Claude、Gemini、GPT，面板里没有标题。
  - `components/layout/components/__tests__/footer.test.tsx` 新增 7 项：关闭署名后默认页脚只剩站点版权行；带自定义页脚时只剩自定义内容；传入 `contentClassName` 时加在放 logo 和版权行的内容容器上；默认多栏布局时品牌在上、版权行在分隔线下左右分布；`layout='row'` 时品牌和版权在同一行、没有简介和分隔线；一行布局下法律链接和署名跟在版权后面；演示站点模式下一行布局退回多栏。原有「默认页脚保留署名链接」的用例不变。
  - `components/__tests__/language-switcher.test.tsx`（3 项）：中文开启时两种中文都在；关闭后菜单只剩五种语言；选择语言后记为 `user`。
  - `system-settings/general/__tests__/interface-settings.test.tsx`（2 项）：关闭中文时把中文默认语言一并改回空并保存两个键；`DISABLE_CHINESE` 时开关显示关闭且不可操作。
  - `context/__tests__/site-style.test.tsx`（5 项）：现代样式加默认预设时 body 有标记；经典样式没有；保存了别的颜色预设时没有；切到别的预设再切回默认，标记跟着去掉再加上；站点样式改回经典时标记去掉。
  - `lib/__tests__/theme-color.test.tsx` 新增 1 项：body 上的 `data-site-style` 变化时重新取颜色。
- 已运行：
  - Go：`gofmt -l` 无输出，`go build ./...`，`go test ./setting/system_setting/`。
  - 前端：`tsgo -b`；改动文件的 `oxlint` 与 `oxfmt`，剩下的报错都在本次没有改动的上游代码行；Vitest 跑了 i18n、home、components、system-settings、profile、auth 六个目录（57 个文件、562 项全部通过）；`rsbuild build`。
  - 动效与认证页这一轮：`tsgo -b`；改动文件 `oxlint` 无报错、`oxfmt --check` 不报改动的文件（全仓库还有 22 个上游文件格式不符，与本次无关）；Vitest 跑了 home、auth、components、system-settings、i18n（83 个文件、690 项全部通过）；`rsbuild build`。
- ShimmerTech 风格重做这一轮（2026-12-21）：`tsgo -b`；改动文件 `oxlint` 无报错、`oxfmt --check` 通过；Vitest 跑了 home、auth、system-settings、components、hooks、lib、i18n、routes（98 个文件、826 项全部通过）；`rsbuild build`。本地端到端（SQLite 新库，内置 Chromium）：现代首页在 1440 宽浅色、深色、中文和 390 宽手机上逐段看过，手机上没有横向滚动；登录页在浅色和深色下看过，主按钮是胶囊形、没有渐变；超大字标宽度正好等于内容区。
- 控制台和其他页面这一轮（2026-12-21）：`tsgo -b`；改动文件 `oxlint`、`oxfmt --check` 通过；Vitest 全部 297 个文件、3403 项通过；`rsbuild build`，确认产物 CSS 里有这些规则。本地端到端（SQLite 新库，内置 Chromium，开发服务器）：
  - 1440 宽浅色：概览、API 密钥（有数据的表格、创建抽屉、行菜单）、钱包、渠道、系统设置、游乐场、模型广场；深色：概览；375 宽手机：概览和导航抽屉。
  - 本浏览器选了 Rose Garden 预设时 body 没有标记、主色是 Rose Garden；去掉后标记回来、主色是墨色。登录页与之前一样。
- 本地端到端（2026-12-20，SQLite 新库）：
  - 非法首页样式和 `zh-CN` 被拒绝；`/api/status` 输出新字段。
  - 现代首页在浅色与深色模式下显示正常，头部「登录」按钮为墨色。
  - 在设置页选英文为默认语言、关闭中文并保存：界面立即变成英文，语言菜单里没有中文。
  - 动效与认证页（同日）：现代首页和登录页在浅色、深色、1440 宽桌面和 375 宽手机上都看过；动画、光斑、光谱线正常，手机上没有横向滚动；浅色模式下左上角站点名在深色品牌面板上为浅色。
- 没有覆盖：
  - MySQL / PostgreSQL（没有表结构和查询变化）；
  - Safari、Firefox 下的实际效果（只在内置的 Chromium 浏览器里看过）；
  - 真实部署的 `DISABLE_CHINESE`（这条由单元测试和组件测试覆盖）。

## 51. API 报错的错误类型名

网关自己生成的报错（密钥无效、额度不足、没有可用渠道、请求体解析失败等）返回给 API 调用方时，`type` 固定是 `new_api_error`，调用方能从中看出后端是哪个项目。这一节让管理员换掉这个名字。

### 行为

- 系统设置 →「站点与品牌」→「API 报错」（`/system-settings/site/api-errors`）→「错误类型名」，存为选项 `api_error.type_name`。
  - 留空（默认）：仍是 `new_api_error`，与原来相同。
  - 填了名字：网关自己生成的报错里，`type` 换成这个名字，保存后立即生效，重启后保持。
  - 取值必须以字母开头，只能包含字母、数字、`_`、`-`，最多 64 个字符。页面和后端各校验一次；后端对其他值返回「The error type name must start with a letter …」。
  - 数据库里被手工写入的非法值会被忽略，仍按 `new_api_error` 输出。
- 改名的范围：
  - 所有经 `ToOpenAIError` / `ToClaudeError` 输出的网关报错，即 OpenAI、Claude、Gemini 等各格式的 relay 报错。
  - `type` 为空消息时用作消息的兜底文字，也一并改名。
  - 中间件直接写出的报错：令牌鉴权失败、请求体错误、Midjourney 格式的报错。
  - 未实现的接口、`/v1/dashboard/billing` 查询失败、任务插件协议与图片协议的报错，以及 `service.ClaudeErrorWrapper`。
  - 上游返回的 `new_api_error`（上游也是 New API，2027-01-01）：所有格式的报错、流式输出中途的报错、Responses 与 Realtime 的 WebSocket、Midjourney 提交、任务提交失败时引用的上游原文。只改报错的 `type`，模型生成的文字里出现同样的词不改。
- 不变的部分：
  - 上游返回的其他报错保留上游自己的 `type`（例如 `invalid_request_error`、`upstream_error`）。
  - 内部判断仍用 `new_api_error`：`GetErrorType()`、请求策略里「网关自身错误」的判断、性能指标的本地错误统计、参数覆盖规则里的 `last_error_type`。
  - 错误日志 `other.error_type` 仍记 `new_api_error`，新旧日志口径一致，日志页不显示这个字段。

### 实现

- `relaykit/types/error.go`：
  - `SetClientErrorTypeName` 由宿主注册名字来源，`ClientErrorType(t)` 只把 `ErrorTypeNewAPIError` 换成该名字；
  - `ToOpenAIError` / `ToClaudeError` 的默认分支和空消息兜底改用 `ClientErrorType`；
  - `ToOpenAIError` / `ToClaudeError` 在出口把上游的 `new_api_error` 也换成该名字；
  - `UpstreamErrorType()` 返回上游原来的类型。渠道健康统计（`pkg/perf_metrics/outcome.go`、`relay/helper/stream_result.go`）改用它，自定义的名字与某个标准类型相同时不会影响统计；
  - 没有注册时返回 `new_api_error`，relaykit 仍可独立构建。
- `service/error.go` 的 `RenameUpstreamErrorType`：处理按上游原文转发的内容，只看 `type`、`error.type`、`response.error.type` 三处，内容里没有 `new_api_error` 时直接返回。使用的地方：`relay/helper/common.go` 的 `StringData` 和 `writeStreamEvent`、`relay/responses_websocket.go` 的 `writeClientLocked`、`relay/channel/openai/relay_realtime.go`、`relay/mjproxy_handler.go`、`TaskErrorWrapper`。
- `setting/system_setting/api_error.go`：
  - `ApiErrorSettings` 注册为配置 `api_error`，在 `init` 里注册名字来源；
  - `ValidateApiErrorOption` 由 `model/option.go` 的 `validateOptionValue` 调用。
- 宿主写死 `"new_api_error"` 的地方改为 `types.ClientErrorType(types.ErrorTypeNewAPIError)`：
  - `middleware/utils.go`（3 处）；
  - `controller/relay.go`（2 处）、`controller/billing.go`、`controller/plugin_protocol.go`、`controller/plugin_protocol_image.go`；
  - `service/error.go`；
  - `middleware/task_plugin.go` 只改了注释。
- 前端：
  - `system-settings/general/api-error-section.tsx`：Zod 校验与后端相同，保存时去掉首尾空格；留空时输入框显示「默认」，页面和语言文件都不写出 `new_api_error`，因为访客也会下载这些脚本（2026-12-24）；
  - `site/section-registry.tsx` 注册，`types.ts` 和 `site/index.tsx` 加字段与默认值；
  - 七个语言文件各 4 个 key，用脚本写入后跑 `sync-i18n.mjs`，`footer.newapi` 的转义保持不变。
- 没有表结构变化：选项存在已有的 `options` 表里。

### 已知限制

- `pluginkit/v1.md` 与 `v1.schema.json` 仍写 `new_api_error`。插件鉴权报错的兜底 `type` 实际也跟随这个设置，没设置时两者一致。
- 只改 `type` 字段。报错消息正文、响应头和 `/api/status` 里的系统名不受影响，系统名由「系统信息」管理。
- 名字留空时，上游的 `new_api_error` 仍原样返回。

### 测试

- `setting/system_setting/api_error_test.go`：
  - 取值校验表：开头字符、空格、点号、中文、长度 64 与 65；
  - 经配置管理器写入名字后，网关报错的 OpenAI 与 Claude 格式 `type`、空消息兜底都换成新名字，`GetErrorType()` 仍是 `new_api_error`，上游报错的 `type` 不变；
  - 手工写入的非法值回落为 `new_api_error`；
  - 上游也是 New API 时，两种格式的 `type` 都换成新名字。
- 上游的 `new_api_error`（2027-01-01，修改前都失败）：`TestStreamEventsRenameTheUpstreamGatewayErrorType`（`relay/helper`）、`TestResponsesWebSocketRenamesTheUpstreamGatewayErrorType`（`controller`，包括结束回复的那条消息）、`TestRealtimeRenamesTheUpstreamGatewayErrorType`（`relay`）、`TestTaskErrorRenamesTheUpstreamGatewayErrorType`（`service`）；`TestClassifyRelayOutcomeIgnoresTheConfiguredErrorTypeName`（`pkg/perf_metrics`）保证健康统计不受名字影响。
- 本地网关（2027-01-01，SQLite，模拟上游返回 `new_api_error`，名字设为 `td_api_error`）：Chat、Responses、Messages 的普通报错与流式中途报错，状态码 200 但内容是报错的 Chat 与 Responses，以及 Embeddings、图片、Rerank、Gemini、Midjourney、视频，共 14 种情况。修改前 12 种会返回 `new_api_error`，修改后都没有，正文里的同样文字不变。
- `web/src/features/system-settings/general/__tests__/api-error-settings.test.tsx`（4 项）：
  - 留空时显示为默认，不写出内置名字；
  - 保存时去掉首尾空格；
  - 非法名字显示规则、`aria-invalid` 且不保存；
  - 清空后保存空值。
- 已运行：
  - Go：`gofmt -l` 无输出；`go build ./...`；relaykit 里 `GOWORK=off go build ./...`、`go vet`、`go test ./...`；`go vet` 与 `go test`（setting、middleware、controller、service、model、relay、pkg、router）。
  - 前端：`tsgo -b`；改动文件的 `oxlint` 与 `oxfmt`；Vitest 跑了 system-settings 和 i18n 两个目录（32 个文件、324 项全部通过）；`rsbuild build`。
- 本地端到端（2026-12-20，SQLite 新库）。测试机磁盘占用超过阈值时，所有请求都返回 `system_disk_overloaded`，所以先关掉了测试站的 `performance_setting.monitor_enabled`。
  - 没设置时，6 类报错的 `type` 都是 `new_api_error`：Chat 无效密钥、没有渠道、Claude Messages 没有渠道、请求体不是 JSON、`/v1/files`、Midjourney 无效密钥。
  - 通过接口设置 `xxx_api_error` 后，这 6 类都变成 `xxx_api_error`。非法名字 `my api.error`、`_x` 被拒绝。
  - 在设置页：输入非法名字显示中文校验提示；保存 `shimmer_error` 后立即生效；清空保存后恢复 `new_api_error`，选项值为空。
  - 设置 `xxx_api_error` 后重启服务，名字仍然生效。
- 没有覆盖：MySQL / PostgreSQL（没有表结构和查询变化）；真实上游的报错（单元测试覆盖了上游 `type` 不变）；WebSocket（Realtime、Responses）的报错，它们同样走 `ToOpenAIError`。

## 52. 关闭首页或跳转到链接

上游的站点总有一个公开首页，「顶部导航」里的「主页」开关只能隐藏导航项，访问 `/` 仍然显示首页。这一节让管理员把首页关掉，网站从登录页开始，或者把站点地址转到另一个网址（例如公司官网）。

### 行为

- 系统设置 →「站点与品牌」→「界面」→「首页」，三个选项：
  - 「显示首页」（默认，与原来相同）。
  - 「打开登录页」：访问 `/` 跳到 `/sign-in`。
  - 「跳转到链接」：下面出现「首页链接」输入框，访问 `/` 直接跳到这个网址。
- 存储用两个选项：`interface.home_page_disabled`（布尔）和 `interface.home_page_link`（字符串）。首页关闭且链接有效时是「跳转到链接」，关闭但没有链接时是「打开登录页」。
- 「打开登录页」：
  - 已登录的用户再由登录页送进控制台（登录页本来就会这样做）。
  - 查询串一起带过去，例如 `/?aff=X` 跳到 `/sign-in?aff=X`，邀请码照常记下。
  - 登录、注册等认证页面左上角的 logo 和站点名不再是链接（点了只会回到登录页）。
- 「跳转到链接」：
  - 链接必须是以 `http://` 或 `https://` 开头的完整网址。设置页和后端各校验一次：设置页提示「请输入以 http:// 或 https:// 开头的完整地址」，后端返回 `URL must start with http:// or https://`。
  - 跳转用整页替换（`location.replace`），浏览器「后退」不会回到 `/`。查询串不带过去，链接保存成什么就跳到什么（去掉首尾空格）。
  - 邀请链接是 `/sign-up?aff=…`，不经过 `/`，不受影响。
  - 认证页面左上角的 logo 和站点名链接到这个网址。
  - 链接指向本站自己的首页（同一域名的 `/`，带不带查询串）会造成循环，此时按「打开登录页」处理。链接不是 http(s) 网址时（数据库被手工写入）也按「打开登录页」处理。
  - 从「跳转到链接」改回其他选项并保存时，链接一并清空。
- 首页关闭时（两种模式都一样）：
  - 公共页头（模型广场、排行榜、关于等页面）不再显示「主页」。
  - 控制台页头左上角的 logo 跟站点地址去同一个地方：「跳转到链接」时是链接，「打开登录页」时是 `/sign-in`（已登录的用户会被登录页送回控制台）。读屏名称都是「返回主页」。公共页头和页脚的 logo 仍指向 `/`，由 `/` 再跳到链接或登录页。
  - 「首页样式」仍然生效：选「现代」时认证页面用现代风格。「系统信息」里的首页内容不再显示。
- 模型广场、排行榜、关于页不受这个设置影响，仍由「顶部导航」里各自的开关（启用、需要登录）控制。
- `/api/status` 新增 `home_page_disabled`、`home_page_link`。保存后前端刷新 status，不用重新加载页面。

### 实现

- 后端：
  - `setting/system_setting/interface.go`：`InterfaceSettings` 加 `HomePageDisabled`（`home_page_disabled`）和 `HomePageLink`（`home_page_link`），常量 `InterfaceHomePageDisabledOptionKey`、`InterfaceHomePageLinkOptionKey`。
  - `ValidateInterfaceOption` 对链接：空值可以；否则用 `url.Parse` 解析，必须是 http 或 https 且有主机名。提示文案复用已有的 `URL must start with http:// or https://`，七个语言里都有。
  - `controller/misc.go` 的 status 输出这两个字段。
  - 走已有的 `interface` 配置，没有表结构变化。
- 前端：
  - `lib/home-page-link.ts`：`getHomePageLink(status)` 在首页关闭时返回可用的链接，否则返回 `null`。它负责 http(s) 检查和本站首页的循环检查。
  - `features/home/lib/home-page-off.ts`：`resolveHomePageRedirect` 用 `fetchQuery(statusQueryOptions)` 读 status。首页关闭时返回链接，没有链接时返回 `/sign-in` 加原查询串。读取失败时按本浏览器上次保存的 status 判断，没有就保留首页。
  - `routes/index.tsx` 的 `beforeLoad` 调用它并 `redirect`（`replace`）。目标是完整网址时，TanStack Router 做整页跳转。
  - `hooks/use-top-nav-links.ts` 在首页关闭时去掉「主页」。
  - `features/auth/auth-layout.tsx` 的品牌区：有链接时是指向链接的 `<a>`，只关闭首页时是不带链接的 `div`，否则是到 `/` 的 `Link`。
  - `components/layout/components/system-brand.tsx` 的 inline 品牌链接：有链接时是指向链接的 `<a>`，只关闭首页时到 `/sign-in`，否则到 `/`。最初的版本在首页关闭时一律指向 `/dashboard`，跳转到链接时点 logo 没有反应（2026-12-21 修正）。
  - `system-settings/general/interface-section.tsx`：
    - 表单里的 `home_page_mode`（`show` / `sign_in` / `link`）只在表单里，不存储，由两个选项推出来。
    - Zod 在选「跳转到链接」时要求有效的 http(s) 网址。
    - 保存时先写链接、再写开关。从「显示首页」改成「跳转到链接」时，中途不会短暂变成「打开登录页」。
  - `types.ts`、`site/index.tsx`、`site/section-registry.tsx`、`hooks/use-update-option.ts` 加字段、默认值和保存后刷新 status。
  - 七个语言文件：去掉了上一版「关闭首页」开关的 2 个 key，新增 7 个 key，用脚本写入后跑 `sync-i18n.mjs`。

### 已知限制

- 跳转在前端完成：服务端对 `/` 仍返回前端页面，不做 302。「跳转到链接」时，访客先加载前端，读到 status 后再离开，比服务端跳转慢一点；不执行 JavaScript 的爬虫看到的是空的前端页面。
- 错误页上的「返回主页」按钮仍指向 `/`，首页关闭时会经登录页回到登录页或控制台，或者跳到链接。
- 公共页头的 logo 仍链接到 `/`，效果同上。

### 测试

- `setting/system_setting/interface_test.go`：
  - 取值校验表加了开关和链接：空链接、https、带查询串的 http 可以；`example.com`、`/pricing`、`javascript:alert(1)`、`https://` 被拒绝。
  - 经配置管理器写入 `home_page_disabled=true` 和 `home_page_link` 后读到这两个值。
- `web/src/features/home/__tests__/home-page-off.test.ts`（9 项）：
  - 首页开启时不跳转；关闭时跳到登录页；查询串带到登录页。
  - 有链接时跳到链接（去掉首尾空格、不带查询串）；首页开启时即使存了链接也不跳转。
  - `javascript:` 链接回落到登录页；指向本站 `/?ref=x` 的链接回落到登录页。
  - status 读取失败时按保存的 status 跳转；读取失败且没有保存的 status 时保留首页。
- `web/src/hooks/__tests__/use-top-nav-links.test.tsx`（2 项）：首页开启时第一项是「主页」；关闭时没有「主页」。
- `web/src/features/auth/__tests__/auth-layout.test.tsx` 新增 2 项：首页关闭时显示 logo 和站点名，但不是链接；设置了链接时，logo 和站点名链接到它。
- `web/src/components/layout/components/__tests__/system-brand.test.tsx`（4 项）：首页开启时链接到 `/`；关闭且没有链接时到 `/sign-in`；设置了链接时到链接；首页开启时即使存了链接也到 `/`。名称都是「返回主页」。
- `web/src/features/system-settings/general/__tests__/interface-settings.test.tsx` 新增 4 项：
  - 选「打开登录页」保存，只提交 `home_page_disabled=true`；
  - 选「跳转到链接」并填写，先保存去掉空格的链接、再保存开关；
  - 链接无效时显示提示、`aria-invalid`，不保存；
  - 已有链接时改回「显示首页」，先清空链接、再关掉开关。
- 已运行：
  - Go：`gofmt -l` 无输出；`go build ./...`；`go vet` 与 `go test`（`./setting/...`、`./controller/`）。
  - 前端：`tsgo -b`；改动文件的 `oxlint` 与 `oxfmt`；Vitest 跑了 home、auth、system-settings、components、hooks、lib、i18n、routes（98 个文件、826 项全部通过）；`rsbuild build`。
- 本地端到端（2026-12-21，SQLite 新库，内置 Chromium，1440 宽）：
  - 只开关时：未登录访问 `/?aff=TEST1` 跳到 `/sign-in?aff=TEST1`，`localStorage` 里记下了 `aff`，站点名不是链接；模型广场页的公共页头没有「主页」；登录后进入控制台，再访问 `/` 回到控制台，控制台页头 logo 指向 `/dashboard`。
  - 跳转到链接：通过接口写入 `example.com`、`javascript:alert(1)` 被拒绝。在设置页选「跳转到链接」，填 `example.com/start` 保存时显示提示、没有保存；填 `https://example.com/start` 保存成功，`/api/status` 两个字段都对；访问 `/?aff=TEST` 直接到了 `https://example.com/start`；未登录时登录页 logo 指向链接。
  - 清空链接后（只关闭首页），未登录访问 `/?aff=TEST` 跳到 `/sign-in?aff=TEST`，logo 不是链接。
  - 控制台 logo（同日修正后）：跳转到链接时，控制台页头 logo 指向链接，点击到了链接；模型广场页的公共页头 logo 点击后经 `/` 也到了链接。只关闭首页时，控制台 logo 指向 `/sign-in`，已登录点击后回到控制台；退出后在模型广场点公共页头 logo 到了 `/sign-in`。
- 没有覆盖：MySQL / PostgreSQL（没有表结构和查询变化）；Safari、Firefox。

---

## 53. 渠道「拒收图片 / 视频」与「记录图片 / 视频请求」开关

有的上游不收图片或视频（或者收了但计费、效果不合适）。这一节让管理员按渠道把带图片 / 视频的请求挡在外面，由其他渠道处理，并可以按渠道记下哪些请求带了图片或视频。

### 行为

渠道编辑抽屉 →「其他」→「渠道额外设置」新增三个开关，都保存在 `channel_extend`（§2.1），默认关闭，按敏感变更处理：

- 「拒收含图片的请求」`reject_image_input`、「拒收含视频的请求」`reject_video_input`：请求带图片 / 视频时，这个渠道不参与选路，改走其他渠道。两个开关互不影响，只拒收图片的渠道照常接视频请求。
- 「记录含图片或视频的请求」`log_media_input`：带图片或视频的请求发到这个渠道时，服务器日志写一行 INFO。

判定（`service/request_media.go` 的 `DetectRequestMedia`）：

- 只看三种格式：Chat Completions（`/v1/chat/completions`，含 `/pg/chat/completions`）、Responses（`/v1/responses`、`/v1/responses/compact`，HTTP 与 WebSocket）、Claude Messages（`/v1/messages`，不含 count_tokens）。Gemini 原生格式、Embeddings、图片 / 视频生成和异步任务不检查。
- 扫描 `messages`、`input`、`system` 里的整个对话，包括历史消息、工具结果和 `function_call_output` 的数组输出，按内容块的 `type` 判断：
  - 图片：`image_url`（Chat）、`input_image`（Responses）、`image`（Claude，含 `tool_result` 里的）、`computer_screenshot`（Responses 的 computer 工具输出）。
  - 视频：`video_url`（Chat）、`input_video`（Responses）。
  - 文件：Chat 的 `file` 与 Responses 的 `input_file` 按 `mime_type`、data URL 前缀或文件名 / URL 扩展名归为图片或视频；PDF 等其他文件不算。
  - 模型写出的工具调用参数（`tool_use`、`function_call` 等）不看；`tools`、`metadata` 等其他字段不看。
- 每个请求只读一次请求体，结果缓存在 `ContextKeyRequestMedia`。没有请求体的请求（渠道测试）不读，避免把空请求体缓存下来。
- 没有渠道开启拒收时，选路不读请求体（`model.HasAnyMediaRejection()`：内存缓存模式读 `InitChannelCache` 维护的标志；DB 模式查库并缓存 1 分钟，保存渠道时立即失效）。「记录」开关只在选中的渠道开着时才判定。

拒收：

- 新的过滤器 `FilterRequestMedia`（`dto/channel_constraints.go`），带着请求里有没有图片、视频。分发器和 `SelectChannelForRequest` 挂载它，整个请求（含重试）只挂一次。随机选择、令牌指定的渠道、会话亲和的渠道、重试换渠道都按它过滤；DB 直查模式通过 `FiltersReadExtendConfig` 回填扩展设置。
- 没有渠道可用时，对外仍是笼统的「无可用渠道」（`model_not_found`，HTTP 503）；令牌指定的渠道拒收时也一样（HTTP 503）：请求本身合法，只是渠道不收，所以不回 400。指定渠道被「输入 token 范围」拒绝时仍是 400，没有改。原因只写服务器日志（WARN）：`no available channel with request_media filter active: model=…, group=…, media=…`、`pinned channel %d rejects the request's media: media=…`。
- 会话亲和保持原来的逻辑（用户 2026-12-22 选择简单方式，没有按图片 / 文字分开记亲和）：亲和渠道拒收这次请求时放弃亲和，没开「渠道禁用时保留亲和」时清掉亲和缓存；请求成功后亲和改记到实际处理的渠道。严格会话模式下返回 `strict_session_binding_unavailable`。
- Responses WebSocket：连接锁定渠道后，后续每一轮不再选路，`restoreConnectionContext` 对每一轮检查锁定渠道的开关。拒收时这一轮返回「无可用渠道」（503，`model_not_found`），连接不关闭，之后的纯文本轮照常；日志 `locked channel %d rejects the request's media: media=…`。

记录：

- 每次选中渠道（`SetupContextForSelectedChannel`，包括重试换渠道和 WebSocket 选路）以及 WebSocket 锁定渠道的每一轮，调用 `service.LogRequestMedia`。
- 日志行（INFO，经 `common.LogText`，`DEFAULT_LANGUAGE=zh-CN` 时输出中文），行首是请求 ID：

  ```
  request with media input: media=image user_id=1 token_id=1 group=default model=gpt-media channel_id=2 channel_name="chan-B" channel_type=1 path=/v1/chat/completions
  ```

  `media` 是 `image`、`video` 或 `image,video`；auto 分组写成 `auto(实际分组)`。

### 实现

- `relaykit/dto/channel_extend_settings.go`：三个字段，`RejectsMedia(hasImage, hasVideo)`，`IsZero` 计入三个开关。
- `model/channel_extend.go`：三个布尔列，`ToSettings` / `UpsertChannelExtend` 读写。
- `model/channel_cache.go`：`anyMediaRejection` 标志与 `HasAnyMediaRejection()`（同 §10、§16 的做法）。
- `model/channel_constraint.go`：`FilterRequestMedia` 排在 `input_tokens` 之后；`channelMatchesFilter` 只读预填的 `ExtendConfig`，持锁路径不查库。
- `service/request_media.go`：判定、`AddRequestMediaFilter`、`RequestMediaFilter`、`RequestMediaLabel`、`LogRequestMedia`。
- `service/channel_select.go`、`middleware/distributor.go`、`relay/responses_websocket.go`：挂载过滤器、令牌指定渠道的报错与日志、记录日志、WebSocket 锁定渠道的检查。
- `constant/context_key.go`：`ContextKeyRequestMedia`。`common/log_text.zh-CN.json`：4 行日志的中文。
- 前端：`types.ts`、`channel-form.ts`、`channel-configuration.ts`、`channel-form-errors.ts`、`channel-mutate-drawer.tsx`（「用量校正」开关下面三个开关）；七个语言文件各 6 个 key，写入后跑 `sync-i18n.mjs`。

### 已知限制

- Gemini 原生格式不检查，Gemini 渠道开了拒收也挡不住 Gemini 格式的图片请求。
- Responses 用 `previous_response_id` 时，前面轮次的图片 / 视频在上游，只看本次请求体。
- 只有 `file_id` 的文件、没有扩展名的文件 URL 无法判断，按没有图片处理。
- HTTP 请求按客户端发来的请求体判断，请求插件之后改写进去的内容不参与；WebSocket 的每一轮在请求插件之后判断。
- 会话亲和：对话历史一直带着图片时，会话一次性搬到新渠道，这一轮提示词缓存不命中；图片时有时无（客户端删旧图、只发增量）时会在两个渠道间来回切，两边的缓存都会不命中。
- 记录是按尝试写的：重试换到另一个也开了记录的渠道时会再写一行。

### 测试

- `relaykit/dto/channel_extend_settings_test.go`：三个开关单独开启时 `IsZero` 为假；`RejectsMedia` 的 7 个用例。
- `model/channel_extend_test.go`：三个开关单独与一起开启时往返持久化，全部关闭后整行删除。
- `model/channel_constraint_test.go` 的 `TestGetRandomSatisfiedChannelRequestMedia`：内存缓存与 DB 模式下，拒收图片 / 视频的渠道不被选中，纯文字请求三个渠道都能选到；`HasAnyMediaRejection` 在保存渠道后立即变化。把过滤改成恒通过时这个测试失败。
- `service/request_media_test.go`：三种格式 20 个判定用例（含工具结果、函数输出、computer 截图、PDF、工具调用参数、对话外的字段）；只读三种格式的路径；没有请求体时不读、不缓存；一个请求只读一次；记录日志的字段，开关关闭或纯文字请求不写。
- `service/channel_select_exclude_test.go`（内存缓存与 DB 模式各跑一遍）：
  - `TestSelectChannelForRequestSkipsChannelsRejectingMedia`：带图请求只选到不拒收的渠道，纯文字请求两个都能选到；多次选路只挂一个过滤器；重试排除后没有渠道；令牌指定的渠道拒收时返回 `model_not_found` 与「无可用渠道」，纯文字照常。
  - `TestSelectChannelForRequestMediaWithSessionAffinity`：会话绑在拒收图片的渠道上时，纯文字仍走原渠道；带图请求改走另一个渠道并清掉绑定，成功后绑定改记到新渠道，之后的纯文字也跟过去；开了「渠道禁用时保留亲和」时绑定保留；严格会话模式返回 `strict_session_binding_unavailable`。
  - `TestSelectChannelForRequestMediaAcrossAutoGroups`：auto 分组的第一个分组全部拒收时，带图请求第一次选路就落到下一个分组，纯文字仍走第一个分组。
- `relay/responses_websocket_test.go`：
  - `TestSelectResponsesWSChannelSkipsChannelsRejectingMedia`：连接第一轮选路时，带图的一轮只选到不拒收的渠道并写记录日志，纯文字两个渠道都能选到且不写日志；都拒收时返回 503 `model_not_found`，消息里不提图片。
  - `TestRestoreConnectionContextRejectsMediaOnLockedChannel`：锁定渠道拒收图片时，带图的一轮返回 503 `model_not_found`，消息里不提图片，日志写拒收原因；视频的轮照常并写记录日志，纯文字的轮不写。去掉检查时这个测试失败。
- 变异检查：把 `FilterRequestMedia` 的判断改成恒通过时，会话亲和、auto 分组两个测试失败；`AddRequestMediaFilter` 直接返回时，WebSocket 第一轮选路的测试失败。
- `web/.../channel-extend-switches.test.ts`：三个开关加入参数化的提交、回填与配置状态用例；`channel-config-transfer.test.ts`：复制完整配置带上开关。
- 已运行：`gofmt -l` 无输出；`go build ./...`；`relaykit` 里 `GOWORK=off go build ./...`；`go vet` 与 `go test`（`./model/...`、`./service/...`、`./middleware/...`、`./relay/...`、`./dto/...`、`./controller/...`、`./common/...`、`./i18n/...`）；前端 `tsgo -b`、改动文件的 `oxlint` 与 `oxfmt`、两个测试文件 43 项。
- 数据库（2026-12-22）：SQLite 3.50.4（驱动内置）、MySQL 5.7.44、PostgreSQL 9.6.24。用 `efa401375` 的程序建库并写入一行 `channel_extend`，再用新程序启动两次：第一次只新增三列（SQLite `numeric`、MySQL `tinyint(1)` 可空、PostgreSQL `boolean` 可空），第二次表结构不变，旧行的三个开关读出为关；在三个库上跑了往返写入、全关删除和 DB 模式下 `HasAnyMediaRejection` 的查询。
- 本地端到端（2026-12-22，SQLite 新库，Go 写的模拟上游，回答里带上处理它的渠道密钥，并记下每个收到的请求体里有没有图片），关闭内存缓存与开启内存缓存各跑一遍，结果相同。渠道：OpenAI 类型 A（拒收图片）、B、fail（优先级最高，总是返回 500）、vip 分组的 V（拒收图片）；Claude 类型 CA（拒收图片）、CB；开了 Responses WebSocket 的 WA（拒收图片）、WB；全部开记录。开启「重试时避开失败渠道」，重试 3 次。
  - Chat Completions：带图、带图流式全部由 B 返回（先打到 fail，重试时跳过 A）；视频、纯文字 A、B 都有。
  - Responses（HTTP）：带图、带图流式、`/v1/responses/compact` 带图全部由 B 返回；纯文字 A、B 都有。
  - Claude Messages：Claude 渠道上带图、带图流式全部由 CB 返回，纯文字 CA、CB 都有；Claude 格式带图请求转到 OpenAI 渠道时全部由 B 返回。
  - 令牌指定渠道 A（`sk-密钥-渠道ID`）：Chat（普通和流式）、Responses、转到 OpenAI 渠道的 Claude 格式带图请求都返回 503 `model_not_found`；带视频、纯文字由 A 返回（A 只拒收图片）。状态码从 400 改成 503 后两种模式重跑了整套端到端测试，全部通过。
  - auto 分组令牌（先 vip 后 default）：带图跳过 V 落到 default 由 B 返回，日志分组写 `auto(default)`；纯文字由 V 返回。
  - 渠道测试按钮（A，记录开关开）：成功，不写记录日志。
  - Responses WebSocket：第一轮带图的连接全部锁到 WB，后续纯文字、视频轮照常；锁到 WA 的连接里带图的一轮返回 503 `model_not_found`，连接不断，之后的纯文字、视频轮由 WA 返回；第一轮用平铺格式、后续轮用 `{"type":"response.create","response":{…}}` 包装格式都识别到了。
  - B、fail 也拒收图片后，带图请求返回 503 `model_not_found`，纯文字照常。
  - 日志：记录日志覆盖 `/v1/chat/completions`、`/v1/responses`、`/v1/responses/compact`、`/v1/messages`，重试中打到 fail 的那次也有一行；拒收图片的渠道没有一行 `media=image`；三种拒收原因（无可用渠道、令牌指定渠道、锁定渠道）都写了。模拟上游一侧：A、V、CA、WA 的密钥没有收到过带图片的请求体。
  - 渠道编辑抽屉（浏览器，中文界面）：「其他设置」里「缓存用量不超过输入」下面依次是三个开关，说明文字完整；已保存的值正确回显；改成「拒收图片开、拒收视频开、记录关」并保存后，接口返回与 `channel_extend` 行都是这个值。
- 没有覆盖：真实上游（Kimi 等）只用了模拟上游；端到端只在 SQLite 上跑（MySQL、PostgreSQL 只做了表结构与读写验证）；Redis 与多节点没有测；英文等其他语言界面没有在浏览器里看（文案由 `sync-i18n.mjs` 校验）。

---

## 54. 视频插件：HappyWan Prime、Seedance 2.6 与 2.5 的 4K

### 动机

阿里云百炼的 `happywan-prime` 和火山方舟的 `doubao-seedance-2-6-261215` 都已开放，上游和本 fork 的插件都没有声明，调用和定价都用不了。火山方舟的 `doubao-seedance-2-5-260628` 也已支持 4K，插件仍在提交前拒绝。

### 依据

只用大陆站点的文档（2026-12-22 核对），没有用国际站：

- HappyWan：[API 参考](https://help.aliyun.com/zh/model-studio/happywan-video-generation-api-reference)、[使用指南](https://help.aliyun.com/zh/model-studio/happywan-guide)、[模型价格](https://help.aliyun.com/zh/model-studio/model-pricing)（华北2（北京））。
- Seedance 2.6 与 2.5：[模型列表](https://docs.volcengine.com/docs/ark/model-list?lang=zh)、[教程](https://docs.volcengine.com/docs/ark/seedance-2-5-and-2-6?lang=zh)、[模型价格](https://docs.volcengine.com/docs/ark/model-pricing?lang=zh)。

### 行为

**`happywan-prime`（渠道类型：阿里）**

- 分辨率 480P、720P、1080P（默认）、4K；时长 2–45 秒或 -1；素材限制与标准版 `happywan` 相同（首帧、尾帧各 1，参考图 50、参考视频 10、参考音频 10）。
- `dynamic_range`：`sdr`（默认）或 `hdr`，`hdr` 只能配 4K，否则提交前返回 400。可以写在请求顶层，也可以写在 `metadata.parameters` 里。
- 画面比例：4K 时多 `UHD`、`DCI` 两种；`size` 也认 4K 的像素尺寸（如 `3840x2160`）。
- 其他官方参数（`reference_task_type`、`return_last_frame`、`output_format`）写在 `metadata.parameters` 里，原样发给上游。`reference_task_type` 为 `edit` 又没写时长时按 -1 发送（官方要求编辑任务必须是 -1），标准版 `happywan` 同样如此。
- 没写时长时按 5 秒发送，与插件里其他万相模型一致；百炼自己的默认值是 -1。
- **Base URL**：官方文档里 HappyWan 的调用地址是业务空间域名 `https://{WorkspaceId}.cn-beijing.maas.aliyuncs.com`，渠道的 Base URL 要填这个。

价格字段：`seconds`（输出视频秒数）、`input_video_seconds`（输入视频秒数）、`resolution`、`dynamic_range`。单价（元 / 秒）按**输出**的分辨率和动态范围取：

| 输出 | 输入视频 | 输出视频 |
| --- | --- | --- |
| 480P | 0.27 | 0.45 |
| 720P | 0.54 | 0.9 |
| 1080P | 1.08 | 1.8 |
| 4K | 1.98 | 3.3 |
| 4K HDR | 1.98 | 3.8 |

按人民币数字直接定价（1 美元额度当 1 元）时的表达式：

```
u("resolution") == "480P" ? tier("480P", u("seconds") * 0.45 + u("input_video_seconds") * 0.27) : u("resolution") == "720P" ? tier("720P", u("seconds") * 0.9 + u("input_video_seconds") * 0.54) : u("resolution") == "1080P" ? tier("1080P", u("seconds") * 1.8 + u("input_video_seconds") * 1.08) : u("dynamic_range") == "hdr" ? tier("4K HDR", u("seconds") * 3.8 + u("input_video_seconds") * 1.98) : tier("4K", u("seconds") * 3.3 + u("input_video_seconds") * 1.98)
```

预扣与结算：带参考视频时按 45 秒输入预扣（官方的总时长上限），时长 -1 时按 45 秒输出预扣；完成后按上游返回的 `input_video_duration`、`output_video_duration`、`SR`（2160 即 4K）、`dynamic_range` 结算。`usage.duration` 是两段之和，不用来结算；缺哪一项就保留哪一项的预扣。

**`doubao-seedance-2-6-261215`（渠道类型：火山引擎、豆包视频）**

- 分辨率 720p、1080p、4K（没有 480p，请求 480p 在提交前返回 400）；时长 4–30 秒或 -1；支持参考视频。接口、价格字段（`tokens`、`resolution`、`video_input`）和结算方式与 2.5 相同。
- 官方价格（元 / 百万 token，不含 / 含输入视频）：720p 70 / 42，1080p 77 / 46，4K 31 / 19。
- 按人民币数字直接定价时的表达式：

```
u("resolution") == "720p" && u("video_input") == "none" ? tier("720p", u("tokens") * 70 / 1000000) : u("resolution") == "720p" ? tier("720p video", u("tokens") * 42 / 1000000) : u("resolution") == "1080p" && u("video_input") == "none" ? tier("1080p", u("tokens") * 77 / 1000000) : u("resolution") == "1080p" ? tier("1080p video", u("tokens") * 46 / 1000000) : u("video_input") == "none" ? tier("4k", u("tokens") * 31 / 1000000) : tier("4k video", u("tokens") * 19 / 1000000)
```

**`doubao-seedance-2-5-260628`**

- 分辨率增加 4K（原来是 480p、720p、1080p）。官方价格 4K 为 31 / 19（元 / 百万 token，不含 / 含输入视频），与 2.6 相同。
- **已经给 2.5 设过价格的，要补上 4K 档**：旧表达式里没有 4K，4K 请求会按表达式最后一档计价（价格表生成的表达式最后一档是 1080p 含视频）。旧版倍率计价不用改，插件已带 4K 的比例。

`happywan-prime` 与 2.6 都没有内置价格，上线前要先在定价页设价格。旧版倍率计价也可以用：`happywan-prime` 的价格填 480P 每秒输出价，2.6 填 720p 不含视频的价格，其他档位按上面两张价目的比例乘上去；`happywan-prime` 用旧版按次计价时完成后不退差额，带参考视频的请求建议用表达式。

### 实现

- `plugins/tasks/alibaba/plugin.js`（1.5.1 → 1.5.2；没有用 1.6.0，因为官方插件市场已有内容不同的 1.6.0，网关不允许同一版本号存两份不同源码）：`WAN_MODELS` 加一条，用 `maxInputVideoSeconds` 和 `hdr` 两个属性打开分开计价和动态范围，其他模型的字段与计费不变。`normalizeResolution` 认得 `4K` 与 `2160`。
- `plugins/tasks/doubao/plugin.js`（1.6.2 → 1.7.0）：`VIDEO_MODELS` 与 `SEEDANCE_TIER_RATIOS` 各加一条，2.5 的两条各加 4K。
- 宿主和前端没有改动。

### 已知限制

- `Doubao-Seedance-2.6-flash` 只公布了价格，模型列表里还没有模型 ID，没有加。
- `happywan-prime-us` 只在美国地域提供，没有加。
- `doubao-seedance-2-5-260628` 的 1080p 官方价是 77 / 46，旧版倍率计价里它的 1080p 比例仍是 11.7 / 10.7 与 7.0 / 10.7（比按官方价算低约 0.6%）。没有改。

### 测试

- `plugins/alibaba_responses_test.go`：`TestAlibabaHappyWanPrimeBilling` 用上面的官方价格核对预扣金额（480P、4K、4K HDR、-1、参考视频、编辑），表达式与旧版倍率算出的金额一致；HDR 低于 4K、未知动态范围、低于 4K 的 UHD、标准版请求 4K 都在提交前拒绝。能力、时长、素材、完成用量四张表各加了 `happywan-prime` 的用例。
- `plugins/doubao_responses_test.go`：`TestDoubaoSeedanceUsageFacts` 加 2.6 的字段分组、4K 预扣 972000 token、拒绝 480p、不写时长按 30 秒预扣、4K 完成记录和各档比例；2.5 改为接受 4K（预扣、完成记录、比例）。
- 改插件之前这些用例都失败，改后通过。整个仓库的 Go 测试 52 个包通过，加 2.5 的 4K 后重跑了插件、转发、控制器、服务等 45 个包，也都通过；两个插件的 oxfmt 检查通过，oxlint 没有新增问题。
- 本地端到端（SQLite，模拟的百炼与方舟上游，按官方价格的表达式）：16 个任务走 `/v1/videos`、`/v1/responses` 和两家的原生接口，核对发给上游的参数、预扣与结算金额，以及钱包扣款总和（250.78）等于各任务结算之和；失败的任务全额退款；3 个超出能力的请求返回 400，没有打到上游。同一脚本换成改动前的插件，保存价格表达式就报错。
- 浏览器（中文界面）：模型广场显示的各档价格与官方价格一致，`happywan-prime` 的定价编辑页有动态范围、分辨率、输入视频单价、视频生成单价四列。
- 没有覆盖：没有接真实的百炼和方舟；端到端只在 SQLite 上跑（没有改表结构）。

---

## 55. 多个服务器地址

### 动机

「服务器地址」只能填一个。第二个域名解析到同一个网关后，API 能用，但网页上的功能仍只认主地址：第三方登录前后两步的回调地址不一致而失败，或者跳回主地址；重置密码邮件和付款返回都跳到主地址；开了安全 Cookie 时登录保持不住。

### 行为

- 系统设置 →「站点与品牌」→「系统信息」：原来的「服务器地址」是主地址，下面多一个「其他服务器地址」列表，可以添加多个。列表里的地址显示同一个正常网站。
- 访客从哪个地址进来，下面这些就用哪个地址：第三方登录与绑定的回调、插件登录的回调、重置密码邮件里的链接、付款完成后的返回页、页面上显示的 API 地址和一键导入。
- 固定用主地址的：支付通知（webhook）、后台任务发的邮件、视频与图片任务的链接。这些没有访客，或者要给上游长期使用。
- 只认列表里的地址。请求的 `Host` 不在列表里时一律当作主地址，伪造 `Host` 换不来别的链接。`X-Forwarded-Host` 不看。
- 列表里的 https 地址自动算作可信来源，不用再写进 `SESSION_COOKIE_TRUSTED_URL`。一个地址的网页只能刷新自己地址上的会话，不能刷新另一个地址的。
- 列表为空时，行为与原来完全一样。
- 系统设置里的回调地址提示会把每个地址的回调都列出来，逐条登记即可。

校验：每条必须是 `http(s)://域名[:端口]`，不能带路径、参数或通配符；重复的（包括和主地址重复）不能保存；特殊域名（§56）不能同时是服务器地址。

### 部署要求

- 反向代理要把访客的域名原样传给网关（Nginx：`proxy_set_header Host $host;`，用了非标准端口时写 `$http_host`）。没有传的话，所有地址都会被当作主地址。
- 每个地址都要在第三方登录平台登记回调。GitHub 的 OAuth 应用可以登记多个回调地址，请求没带 `redirect_uri` 时用第一个，所以**主地址的回调要放在第一个**（[官方文档](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps)，2026-12-23 核对）。LINUX DO 能不能登记多个没有核实。

### 实现

- `setting/system_setting/site_address.go`：选项 `ExtraServerAddresses`（JSON 数组）。列表用原子指针整体替换，请求里读它不加锁。`ServerAddressFor(host)` 返回配置里的地址，从不返回 `Host` 本身；`IsServerAddressOrigin(host, origin)` 供会话来源校验使用。
- `/api/status` 的 `server_address` 是访客所在的地址；只有不在主地址上时才多一个 `extra_server_address`，前端据此给 GitHub 和 LINUX DO 的登录链接加 `redirect_uri`（主地址上的链接与原来一字不差）。
- 重置密码邮件由后台协程发送，地址在请求里就定下来再传进去。

### OWASP 对照（ASVS 5.0.0，2026-12-23 查阅）

| 要求 | 实现 |
|---|---|
| Forgot Password Cheat Sheet：重置链接的域名要写死或对照可信列表 | 链接只会用配置里的地址 |
| V3.5.1 敏感的跨站请求要验证来自应用自身 | 刷新会话仍要求 `Origin` 等于请求所在的地址，新增的只是「列表里的 https 地址请求自己」 |
| V4.1.3 用户不能覆盖中间层设置的请求头 | 不读 `X-Forwarded-Host` |
| V10.2.1 授权码流程防 CSRF | `state` 与发起登录的浏览器绑定没有改动 |
| V10.4.1 回调地址精确匹配（由登录平台执行） | 换取令牌时重复发起登录时的同一个回调地址 |
| V3.3.1 会话 Cookie 带 `Secure` | 没有改动；Cookie 仍不带 `Domain`，只属于当前域名 |

### 已知限制

- 每个域名要分别登录。
- Passkey 不能跨不同的主域名使用；同一主域名下的子域名要在 Passkey 设置里自己加来源。

### 测试

- Go：`setting/system_setting/site_address_test.go`（解析、匹配、校验）、`middleware/auth_origin_test.go`（来源校验）、`controller/email_delivery_test.go`（重置密码，含伪造 `Host`）、`controller/return_path_test.go`（状态、付款返回、Telegram 与订阅付款、插件登录）、`oauth/oidc_test.go`（六种登录方式换取令牌时的回调地址）、`service/provider_plugin_login_test.go`。在副本里撤掉每一处接线，对应用例都失败。
- 前端：`general/__tests__/site-addresses.test.tsx`、`auth/__tests__/oauth-settings.test.tsx`、`features/auth/api.test.ts`。
- 端到端（SQLite，两个节点，`main.example`、`sg.example`、`evil.example` 三个域名，模拟的邮件服务器和登录平台）：登录并刷新会话、重置密码邮件、易支付付款地址、自定义登录的完整流程、伪造 `Host`、清空列表后另一个节点同步。
- 浏览器：在第二个地址上登录后整页刷新仍保持登录，设置页的添加、删除、报错和手机宽度。
- 没有覆盖：真实的 GitHub、LINUX DO、Telegram 与支付平台；真实的反向代理和 https；MySQL 与 PostgreSQL（没有改表结构，只多两行选项）。

---

## 56. 特殊域名（空白页）

### 动机

有的域名只用来调 API，不想让人打开后看到网站。

### 行为

- 系统设置 →「站点与品牌」→「特殊域名」：每行填一个域名，再在下拉列表里选它的作用。目前只有「空白页」，以后可以再加。
- **空白页**：这个域名下的所有网页路径（包括 `/sign-in`、图标、脚本文件）都由服务器直接返回一个 76 字节的空白 HTML，没有标题、图标和脚本。浏览器收不到原网站的任何内容，所以不会先闪一下原页面。
- 该域名上的 API 照常可用；不存在的 `/v1`、`/api` 路径仍返回 JSON 错误。
- 网站的网页本来就是 `Cache-Control: no-cache`，以前打开过这个域名的浏览器也会重新向服务器要，拿到的就是空白页。
- 域名不分大小写，不看端口；粘贴完整链接时只取域名。
- 服务器地址（主地址和 §55 的其他地址）不能设为特殊域名，正在使用的域名也不能，免得管理员进不了后台。

### 实现

- `setting/system_setting/site_address.go`：选项 `SpecialDomains`，格式 `[{"domain":"api.example.com","type":"blank"}]`。`SpecialDomainType(host)` 里服务器地址永远优先。
- `router/web-router.go` 的 `serveSpecialDomain`：放在前端静态文件和 `FRONTEND_BASE_URL` 跳转之前。
- 增加新的作用时：在 `specialDomainTypes` 加一个类型、在 `serveSpecialDomain` 里处理它、在 `special-domains-section.tsx` 的 `typeItems` 加一个选项。

### 已知限制

- 空白页只隐藏网页。直接请求该域名的 `/api/status` 仍能看到站点名等公开信息。
- 前面有 CDN 并且强制缓存 HTML 时，要自己清一次 CDN 缓存。

### 测试

- `router/plugin_router_test.go` 的 `TestSpecialDomainShowsABlankPageAndKeepsItsAPI`：内置前端与 `FRONTEND_BASE_URL` 两种部署。
- 端到端：首页、登录页、控制台、图标、`robots.txt`、脚本文件都是空白页，`/v1/models` 正常；清空后立即恢复，另一个节点同步。
- 浏览器：先正常打开过的域名设为空白页后，重新打开同一个网址，直接从服务器收到空白页，没有加载任何其他文件。

---

## 58. 访客看到的网页不带原项目标识

### 动机

没有登录的人可以从网页源码、JS、Cookie 和默认页面看出网站用的是 New API。fork 所有者称 QuantumNous 的商业授权允许去掉这些内容（2026-12-20，范围在 2026-12-24 扩大），`AGENTS.md` 的「Protected project information」写明了例外的范围。

### 行为

| 位置 | 原来 | 现在 |
|---|---|---|
| 网页源码 | `<!--Umami QuantumNous-->`、`<!--Google Analytics QuantumNous-->` | 没有注释；设置了 `UMAMI_WEBSITE_ID`、`GOOGLE_ANALYTICS_ID` 时统计脚本照常插入 |
| 构建标记 | `build-id`、`data-build-rev`、`data-app-channel`、`window.__APP_BUILD__`、CSS 变量 `--app-rev` 等，含上游写死的值 | 删除（没有其他代码使用） |
| 脚本加载器 | `rspackChunknewapi_web` | `rspackChunkweb` |
| 登录 Cookie | `new_api_refresh`、`new_api_has_session` | `auth_id`、`auth_hint`；`SESSION_COOKIE_SECURE=true` 时带 `__Secure-` 前缀 |
| 第三方登录 Cookie | `new_api_oauth_login` | `oauth_login`；`SESSION_COOKIE_SECURE=true` 时带 `__Host-` 前缀，和原来一样 |
| 浏览器存储 | `newapi:theme:v1:*`、`newapi:default:cache-version` | `theme:v1:*`、`default:cache-version` |
| `/500` 页面 | 「反馈问题」按钮和 GitHub 说明 | 只有「返回」和「返回主页」 |
| 「关于」页（没填内容时） | 原项目介绍和链接 | 只提示没有设置内容 |
| 页脚 | 经典首页显示原项目署名和链接 | 所有页面都不显示，去掉了 `showProjectAttribution` |
| 网页简介 | `Unified AI API gateway and admin dashboard.`，和上游相同 | `Use leading AI models through one API, with usage and billing in one place.` |
| 更新检查 | GitHub 地址写在首屏加载的 JS 里 | 由 `GET /api/status/update_source` 提供，只有管理员的浏览器会话能读；版本页面的链接用 GitHub 返回的 `html_url` |

### 升级时

- **已登录的用户不用重新登录。** 服务端先读新 Cookie，没有时读旧的；下一次刷新会话时换成新名字，并删除旧 Cookie。退出登录对旧 Cookie 同样有效。
- 旧 Cookie 的名字只在请求带着它时才会出现在响应里，新访客看不到。
- 主题等设置在第一次打开网页时搬到新名字下，不会重置。
- 升级时正在进行的第三方登录（最长 10 分钟）要重新点一次。
- 退回旧版本时，已经换成新 Cookie 的用户要重新登录，主题恢复默认。
- 同一个域名后面有多个节点时要一起升级：旧节点不认新 Cookie。

### OWASP 对照（ASVS 5.0.0，2026-12-24 查阅）

| 要求 | 实现 |
|---|---|
| Session Management Cheat Sheet「Session ID Name Fingerprinting」：名字不透露用途和所用软件 | `auth_id`、`auth_hint`、`oauth_login` |
| V3.3.1 Cookie 带 `Secure`，并用 `__Host-` 或 `__Secure-` 前缀 | `SESSION_COOKIE_SECURE=true` 时满足。默认关闭，关闭时不满足，和原来一样 |
| V3.3.2、V3.3.4 `SameSite`、`HttpOnly` | 没有改动 |
| V7.2.4、V7.4.1 换发会话、退出后不能再用 | 旧 Cookie 走同样的换发和撤销，有测试 |

没有满足的：

- V3.3.3（二级）要求 `__Host-` 前缀，而它要求 `Path=/`。那样 Refresh Token 会随每个请求发出，所以保留 `Path=/api/user/auth`，用 `__Secure-`。
- 过渡期内安全模式也认不带前缀的旧 Cookie，和升级前相同。会话最长 30 天，2027-01-24 之后可以删掉 `legacyRefreshCookieName` 和 `legacySessionHintCookieName`。

### 还能看出来的地方

- 响应头 `X-New-Api-Version`、`Cache-Version` 没有改，在反向代理里隐藏。`X-Oneapi-Request-Id` 可以用 §60 的设置改名。
- `/api/status` 的字段和版本号（可以用 §59 的开关隐藏）、接口路径、请求 ID 里固定的 `8268d9d6`。
- JS 里的界面文字和功能名，例如 `New API` 渠道类型、`newapi.ai`。
- 管理员插件市场的下载地址（`www.newapi.ai` 和 `raw.githubusercontent.com/QuantumNous/new-api-plugins`），去掉就不能安装插件。
- 演示站模式的页脚链接，以及没有设置文档链接时的 `docs.newapi.pro`。
- 默认图标 `/logo.png`、`/favicon.ico`。

### 测试

- Go：`controller/auth_session_test.go` 的 `TestLoginSessionCookiesKeepOldSessionsWithoutNamingTheProject`（旧 Cookie 换发、新 Cookie 优先、用旧 Cookie 退出后不能重放、访客看不到旧名字、`__Secure-` 前缀）。
- 前端：`theme-preferences.test.tsx`、`theme-boot-script.test.ts`、`session-hint.test.ts`、`update-checking.test.tsx`、`releases.test.ts`、`general-error.test.tsx`、`about.test.tsx`、`footer.test.tsx`。
- 端到端（SQLite，本机浏览器）：在旧版登录并设置主题，同一个数据库和地址换成新版后仍是登录状态、主题不变；更新检查能查到新版本；退出后会话失效；以访客身份检查首页、`/about`、`/500` 和网页源码。
- 没有覆盖：真实的 HTTPS 反向代理、真实的第三方登录平台。

---

## 59. 隐藏公开状态接口

### 动机

任何人不登录就能打开 `/api/status`，从字段看出是 New API，从版本号里的提交号找到公开仓库。网页要靠它读取站点名和登录方式，不能整个关掉，所以做成隐藏。

### 行为

开关在 系统设置 →「站点与品牌」→「界面」→「隐藏公开状态接口」，默认关闭。打开后：

| 谁在读 | 结果 |
|---|---|
| 直接打开地址、`curl`、其他程序和站点 | 404，正文和不存在的接口一样 |
| 本站网页（请求带 `X-Requested-With: XMLHttpRequest`） | 正常返回，但没有 `version` 和 `start_time` |
| 容器自带的健康检查（从本机直接访问 `localhost`，没有 `X-Forwarded-For` 和 `X-Real-IP`） | 正常返回，同样没有这两项 |

管理员页面上的版本号、启动时间和更新检查照常显示，改从 `GET /api/status/update_source` 读取，它只接受管理员的浏览器会话。

### 限制

- 这是隐藏，不是访问控制。请求头可以照抄，网页自己的请求在浏览器开发者工具里也看得到。返回内容本来就是公开的，没有密钥。
- 会受影响：读取 `/api/status` 的外部监控，把本站当上游的 New API 渠道查余额，以及读取它的第三方客户端。模型调用不受影响。
- 反向代理和网关在同一台机器，把 `Host` 改成 `127.0.0.1`，又不传 `X-Forwarded-For` 和 `X-Real-IP` 时，访客会被当成健康检查，开关不起作用。经过 Cloudflare 时总会带 `X-Forwarded-For`。
- 响应头 `X-New-Api-Version` 仍带版本号，要在反向代理里隐藏。
- 升级后再打开开关时，没有刷新过的旧页面读不到状态，刷新后恢复。

### 实现

- `controller/misc.go`：`mayReadHiddenStatus`、`GetStatus`、`GetSystemUpdateSource`。
- `web/src/lib/http-client.ts` 的 `ownPageHeaders`，用于 `lib/api.ts` 和第三方登录验证；`features/system-update/use-server-info.ts` 给管理员读版本号。

### 测试

- Go：`controller/theme_compat_test.go` 的 `TestHiddenStatusAnswersOnlyTheSitesOwnPages`，`setting/system_setting/interface_test.go`。
- 前端：`status-query.test.tsx`、`interface-settings.test.tsx`、`update-checking.test.tsx`、`verification-api.test.ts`。
- 端到端（SQLite，本机浏览器）：在设置页打开开关后，直接打开返回 404，访客的登录页和模型广场正常，管理员仍能看到版本号和新版本提示，容器健康检查的命令仍成功。

---

## 60. 请求 ID 响应头的名字

### 动机

每个响应都带 `X-Oneapi-Request-Id`，从名字能看出后端是哪个项目。以前只能在反向代理里改名。

### 行为

系统设置 →「站点与品牌」→「API 报错」→「请求 ID 响应头」，存为选项 `RequestIdHeader`。

- 留空（默认）：仍是 `X-Oneapi-Request-Id`。
- 填了名字：网页、接口、报错和流式响应都用新名字，旧名字不再出现。保存后立即生效，重启后保持；多台后端按 `SYNC_FREQUENCY` 同步。
- 名字必须以 `Request-Id` 结尾（不分大小写），只能包含字母、数字和 `-`，最多 64 个字符。这样不会误填成 `Content-Type`、`Set-Cookie` 等有用途的响应头。页面和后端各校验一次；数据库里手工写入的非法值不生效。
- 上游返回同名的响应头时，客户只收到网关自己的请求 ID，上游的值记进使用日志的「上游请求 ID」。上游的 `X-Oneapi-Request-Id` 和以前一样不转发。

### 限制

- 只改名字，不改值。请求 ID 里固定的 `8268d9d6` 还在。
- 按旧名字读取的客户端会读不到。别的 New API 把本站当上游时，也不会再记下本站的请求 ID。
- 反向代理里已有的改名规则要删掉。Cloudflare 的规则在旧响应头不存在时，会把同名的新响应头一起删除；Nginx 的 `add_header` 遇到空值不会发出，不影响。
- 发出时名字按 HTTP 惯例规范大小写，`X-xxx-request-id` 在 HTTP/1.1 里是 `X-Xxx-Request-Id`，HTTP/2 里全是小写。
- 设成 `X-Request-Id` 时，OpenAI 等上游自己的 `X-Request-Id` 不再转给客户。

### 实现

- `setting/system_setting/request_id_header.go`：校验、读取和写入。每个请求都会读，所以用 `atomic.Pointer`，没有放进配置管理器。
- `middleware/request-id.go` 用它写响应头。上下文里的键仍是 `common.RequestIdKey`。
- `service/http.go`：`ShouldCopyUpstreamHeader` 不转发同名响应头，`UpstreamRequestIdFromHeader` 多认这个名字。
- `model/option.go` 接入校验和加载；前端在 `system-settings/general/api-error-section.tsx`，七个语言文件各 3 个 key。

### 测试

- Go：`middleware/request_id_test.go`（默认名、改名、上游同名、非法值），`service/http_test.go` 的 `TestUpstreamRequestIdFromHeader`。
- 前端：`api-error-settings.test.tsx`（只保存改过的项、去空格、拒绝非法名字）。
- 端到端（SQLite，本机浏览器和模拟上游）：在设置页填 `X-xxx-request-id` 保存后，网页、`/api/status`、密钥无效、未知路径、非 JSON、普通和流式请求、上游同名响应头、上游报错共 11 种响应都只带新名字；报错正文里的请求 ID 与响应头一致；重启后保持，清空后恢复默认。

---

## 61. 两套页面布局：经典与牛皮

同一个站点有两套页面布局，由管理员在后台统一选择，用户不能自己换。**两套都长期维护**：以后加功能、改功能，两套都要做、都要测，规则见 `web/AGENTS.md` §3.17。

| 布局 | `interface.page_layout` | 样子 |
|---|---|---|
| 牛皮布局（默认） | `compact` | 菜单在顶栏旁边，相关页面合并成标签页。下面「牛皮布局的行为」描述的就是它 |
| 经典布局 | `classic` | 顶栏横跨整个窗口，每个页面各占一个菜单项；概览有「开始使用」引导，模型广场有左侧筛选栏，钱包和个人资料各是一整页。与重新布局之前相同 |

- 在系统设置 →「站点与品牌」→「界面」→「页面布局」里切换，保存后管理员自己的页面立刻换，其他人刷新后换。没有保存过的站点用牛皮布局。
- 「牛皮布局」是界面上的名称，存储值、接口和代码里仍叫 `compact`。它与「首页样式」里的「牛皮」（`kraft`）是两个设置，选其中一个不会改变另一个。
- 与「首页样式」（§50 的经典、现代、牛皮）互不影响：样式管颜色和材质，布局管排布，可以任意搭配。
- 首次访问的人等站点状态返回后才显示页面（最多等 3 秒），不会先看到一套再换成另一套；之后用浏览器里缓存的值。
- 只有牛皮布局有的网址，在经典布局下会转到对应的页面：`/wallet/billing` 转到 `/wallet?show_history=true`（打开计费历史弹窗），`/wallet/subscriptions`、`/wallet/referral` 转到 `/wallet`，`/wallet/check-in`、`/profile/notifications`、`/profile/preferences` 转到 `/profile`。
- 这些内容目前只在牛皮布局里：概览里可切换时间段的数字、趋势、各模型费用、需要处理的密钥、任务、订阅和最近请求；模型广场按输入、输出类型筛选，以及列表里的上下文长度和发布日期；普通用户的「按密钥的用量」；设置页顶部的账户卡；游乐场停靠在右边的参数面板。

### 动机

§60 之前只换过配色和材质，页面排布仍是上游的：内页套着多层卡片，同一个数字在几处重复，筛选区占掉半屏，概览的引导步骤对老用户没有用。这次重排所有普通用户能看到的页面。新布局最初直接替换了旧布局，后来改为两套并存。classic、modern、kraft 三种站点样式都能用任意一套布局，管理员专用页面的内容不改。

### 牛皮布局的行为

**外壳**

- 访客页：顶栏只有一行，左边标志、中间链接、右边操作；手机上合成一个菜单。
- 控制台侧边栏：第一组没有标题，是概览、游乐场、聊天、模型广场；下面依次是「开发」（API 密钥、用量分析、调用记录、素材库管理）、「账户」（钱包、设置）和「管理员」。文档、关于等站点链接在侧边栏底部。
- 控制台顶栏：收起按钮、搜索、余额（点开是钱包）、通知、头像菜单。语言和主题在头像菜单里。
- 「设置」下有账户、安全与访问、通知、偏好设置四个标签，审计日志从设置页右上角进入（能看全站审计日志的管理员，审计日志仍是「管理员」下的单独一项）；使用日志、任务日志、绘图日志是「调用记录」的标签；充值、订阅、计费历史、每日签到、推荐计划是「钱包」的标签；排行榜是模型广场的标签。原来的网址都不变。

**各页面**

| 页面 | 现在的样子 |
|---|---|
| 概览 | 去掉「开始使用」。按 24 小时、7 天、30 天显示余额和预计可用天数、费用、请求数、Token（与上一段同样长的时间比较）、趋势、费用最高的模型、需要处理的密钥、任务、订阅、最近请求。接口地址、公告、问答、服务状态只在站点设置了内容时出现，每一行都占满宽度，最后一行只剩一块时也占满 |
| 模型广场 | 登录后在控制台里打开，访客仍看公开页。列表显示图标和厂商、输入输出类型、价格和分组折扣、上下文长度、发布日期。筛选在弹窗里；打开带条件的网址时按条件筛选，之后改动条件不写回网址 |
| API 密钥 | 密钥在名称下面，模型和 IP 限制合成一列，不用横向滚动；页面上直接有接口地址可复制 |
| 用量分析 | 七个数字减为四个，RPM、TPM、缓存写入放在所属数字下面；用户能看到按密钥的用量 |
| 调用记录、审计日志 | 筛选一行，其余条件在「更多筛选」里；统计和工具一行，没有统计时工具并入筛选行 |
| 钱包 | 标题下是线条式标签，一个栏目一页：充值（`/wallet`）、订阅（`/wallet/subscriptions`）、计费历史（`/wallet/billing`）、每日签到（`/wallet/check-in`，站点开启签到才有）、推荐计划（`/wallet/referral`）。余额、总用量、请求数一行放在标签下面，切换时不动。支付后跳回的旧地址仍可用：`/wallet?show_history=true` 转到计费历史，订阅支付的 `/wallet?pay=…` 转到订阅；Stripe 订阅支付直接回到订阅页 |
| 设置 | 顶部一张账户卡：头像、名称（可修改）、用户名、角色、ID、分组，右侧是账户安全的完成项数，下面是余额、总用量、请求数和近 24 小时走势；切换标签时这张卡不动。下面是四个标签：账户（登录方式、删除账户）、安全与访问（密码、通行密钥、两步验证、会话、访问令牌、记录 IP）、通知、偏好设置（语言、接受未定价模型、侧边栏）。登录方式一格一个，已绑定的打勾，未绑定的点一下就绑定；没有登录密码时提醒先设置。绑定、解绑、改密、两步验证、通行密钥的流程没有改 |
| 游乐场 | 宽度不小于 1024px 时参数停靠在右边，可以收起，按用户记在浏览器里；更窄时仍是弹层 |
| 素材库 | 头部精简为一行，标签改成线条式 |

### 接口和数据

- `GET /api/data/overview/self?start_timestamp=&end_timestamp=`：一次返回用量、密钥、任务、订阅的摘要，只含本人数据，时间范围受日志查询上限约束。站点没有开启数据统计时 `usage` 为 `null`，页面改为显示累计值。密钥里被本人停用的不算需要处理；过期或用尽超过 7 天的也不再提醒。
- `GET /api/log/self/recent`：最近 6 条计费或失败的请求，不统计总数。
- 访问令牌调用这两个接口需要 `usage:read`。
- `models` 表加 4 个可为空的列：`context_length`、`release_date`、`input_modalities`、`output_modalities`，启动时自动添加。它们只用来展示，不参与限制和计费。
- `POST /api/models/fill_specs`（管理员，`model:write`）：从 models.dev 补全上面 4 项，只填空的，不覆盖已填的，记审计日志。只处理精确匹配名称的模型。

### 实现

- 设置：`setting/system_setting/interface.go`（默认值与校验，只接受 `classic`、`compact`）、`controller/misc.go`（`/api/status` 的 `page_layout`）；前端 `lib/page-layout.ts`、`context/page-layout-provider.tsx`（`usePageLayout()`），在 `routes/__root.tsx` 里提供。
- 两套布局的文件：经典布局在原来的路径，牛皮布局的同名文件在旁边的 `compact/` 目录；差别小的只有一个文件，里面按 `usePageLayout()` 区分。数据、支付、安全和管理员页面的代码只有一份。
- 整页不同的路由用 `pageByLayout`（`components/layout/components/page-by-layout.tsx`）：只下载当前布局的页面代码。它必须从该文件直接引入，从 `components/layout` 的汇总入口引入会把整个控制台外壳带进首屏。只有牛皮布局才有的网址用 `CompactOnlyPage` 包住。
- 外壳：`components/layout/components/{console-page-layout,section-tabs}.tsx`、`components/layout/components/compact/`、`hooks/use-section-tabs.ts`、`hooks/use-sidebar-data.ts`。
- 设置页：`routes/_authenticated/_settings/` 是不带网址的外壳，内容在 `features/profile/components/{settings-layout,account-card,account-settings,notification-settings,preference-settings}.tsx`；`/profile`、`/security` 网址不变，新增 `/profile/notifications`、`/profile/preferences`，它们跟随「个人资料」的侧边栏开关。账户安全的完成项（`use-account-protection.ts`）只供查看，不影响服务端的任何验证。
- 钱包：`routes/_authenticated/wallet/route.tsx` 是外壳（`features/wallet/components/wallet-layout.tsx`），加载余额和支付设置，经 `use-wallet.ts` 传给各页；支付流程和金额计算没有改。
- 页面切换（`components/page-transition.tsx`）按当前层的路由播放动画：共用外壳的页面之间切换时，外壳不再重新加载。
- 共用组件：`components/account-section.tsx`（带标题的设置卡片和设置行）、`components/ui/sparkline.tsx`（数字旁边的走势线）、`components/ui/figure.tsx`（一个数字加说明）、`components/ui/titled-card.tsx`（改成扁平面板）。
- 概览：`features/dashboard/components/overview/compact/`、`features/dashboard/lib/overview.ts`；后端 `model/user_overview.go`。
- 模型广场：`features/pricing/compact/pricing.tsx`、`features/pricing/components/compact/`；后端 `model/model_specs.go`、`controller/model_specs.go`。
- 前面各节提到的 `summary-cards.tsx`、`stat-card.tsx`、`pricing-sidebar.tsx`、`cached-price-cell.tsx`、`rankings-hero.tsx`、`top-nav.tsx`、`billing-history-dialog.tsx`、`profile-settings-card.tsx`、`profile-header.tsx` 和概览的设置引导属于经典布局。
- 顺带改正了法语和俄语里把「签到」译成「登录」的文案，以及日语、越南语的个别签到文案。

### 限制

- 管理员的调用记录、用量分析、素材库与用户共用组件，所以外观也跟着变；渠道、用户、系统设置等页面只有外壳变化。
- 「个人资料」被站点隐藏、「安全与访问」仍显示时，登录方式和删除账户移到「安全与访问」里。
- 新加的 4 列默认是空的，模型广场对应位置显示「—」，需要管理员填写或点一次补全。

### 测试

- Go：`TestUserOverviewDatabaseMatrix`、`TestModelSpecsDatabaseMatrix` 在 SQLite 3.50.4、MySQL 5.7.44、PostgreSQL 18.1 上通过。三种数据库都用旧版本建库，再用新版本启动两次：第一次只加 4 列，第二次结构不变，旧数据保留。ClickHouse 日志库没有实测。
- 前端：`overview-dashboard`、`model-list`、`ranking-period-toggle`、`playground-parameter-panel`、`mobile-filter`、`page-transition`、安全页、钱包（标签切换、支付跳回地址、签到关闭、没有套餐）、个人资料等测试。
- 两套布局：`TestValidateInterfaceOption`、`TestEffectivePageLayoutFallsBackToCompact`（默认值与校验）、`page-layout`、`page-by-layout`、`sidebar-classic`、安全页 `classic-page`、`usage-logs/__tests__/page`、`setup-guide`、`rankings-hero`；钱包、个人资料、密钥、模型广场、游乐场、素材库、命令面板和日志筛选的测试分别覆盖两套。
- 浏览器：两套布局各打开约 30 个网址，1280px 和 390px 宽都没有横向溢出和脚本报错，跳转和侧边栏高亮正确；以下是牛皮布局单独做的检查：390px 宽 17 个页面没有横向溢出；三种站点样式和深色模式看过主要页面；六种非简体语言在 390px 和 1440px 宽各扫过一遍。

---

## 62. 按令牌 ID 查看日志

### 背景

使用日志原来只能按令牌名称筛选。令牌可以重名，改名后旧日志仍记着旧名称，所以按名称查不准某一个密钥的日志。每条日志本来就存了 `token_id` 并有索引，只是页面和接口都没有用上。

### 行为

- **API 密钥页显示 ID**：表格在「名称」前新增「ID」列，手机卡片在名称下显示「ID 7」。root 管理其他用户密钥的页面（§26）相同。
- **行菜单「查看日志」**：菜单第一项，是一个链接，打开使用日志页并只显示这个密钥的日志。时间范围从今天 0 点开始；密钥最后一次使用早于今天时，从最后使用那天的 0 点开始，但不超过站点允许查询的最长天数（`log_max_range_days`）；结束时间是当前时间加 1 小时，与日志页默认值一致。更早的日志需要在日志页自己改时间。
- **日志页「令牌 ID」筛选框**：在令牌名称旁边（经典布局的「展开」、牛皮布局的「更多筛选」里），列表、用量、RPM / TPM 和导出都按它筛选，并计入已启用的筛选数。网址参数是 `tokenId`；不是正整数时，页面提示「令牌 ID 格式错误」，网址里的非法值忽略。
- **日志详情**：新增「令牌 ID」一行，可以复制；没有令牌的日志不显示。
- **权限不变**：普通用户的接口始终限定本人的日志，填别人的令牌 ID 查不到任何内容；管理员可以查全部。

### 接口

`GET /api/log/`、`/api/log/self`、两个 `stat` 接口和日志导出接口新增 `token_id`：留空即不过滤；不是正整数时返回「Invalid token ID」。可以与其他筛选组合。

### 实现

- 后端：`controller/log.go` 的 `parseLogTokenFilter`；`model.LogFilter.TokenID`；`model.SumUsedQuota` 增加 `tokenID` 参数，SQL 是 `token_id = ?`。
- 实时统计（§17）：新增汇总键 `s:ti`，明细值末尾增加令牌 ID，`service.LogRateFilter.TokenID`。
- 前端：`features/keys/lib/key-logs.ts`（链接的时间范围）、`api-keys-columns.tsx`、`api-keys-table.tsx`、`data-table-row-actions.tsx`；`features/usage-logs` 的筛选栏、参数转换与详情弹窗。7 种语言新增 1 条文案。

### 兼容性

- 不改表结构，以前的日志也能按令牌 ID 查到。
- 多个实例共用统计 Redis、逐个更新时：新实例能读旧格式的明细；旧实例不认识新格式，会跳过这部分，它显示的组合筛选 RPM / TPM 和用户的渠道明细会偏少，全部更新后恢复。旧实例处理的请求没有令牌 ID，按令牌 ID 看的 RPM / TPM 也会偏少。额度、日志列表与扣费不受影响。

### 测试

- Go：`TestUsageLogsFilterByTokenID`（重名令牌、与模型组合、普通用户查别人的令牌、非法值）；`TestLogRateMatchesUsageLogFilters` 增加令牌 ID 组合（内存与 Redis）；旧格式明细的解析。
- 数据库（Docker）：全部 `TestUsageLogs*` 在 SQLite、MySQL 5.7.44 与 8.0.46、PostgreSQL 9.6.24 与 16.15 上通过（`TEST_LOG_FILTER_DIALECT`）。ClickHouse 日志库没有实测。
- 前端：密钥列表与 root 管理页（两套布局的 ID 列、「查看日志」的链接与时间范围）、日志筛选栏、参数转换、日志详情。
- 本地网关加浏览器：5 个密钥（其中 3 个重名）的列表、用量、RPM / TPM 与导出都只含所选密钥；两套布局和手机宽度下，从「查看日志」进入后只显示该密钥的日志；10 天前用过的密钥从那天开始查。

---

## 63. 越权修复：指定渠道的限制与兑换码、套餐权限

### 背景

本地越权检查发现两个问题，上游代码也有：

1. 请求一旦指定了渠道，就不再检查令牌的模型限制，也不检查分组。两种触发方式：管理员或 root 名下的令牌加 `-渠道ID`；普通用户的视频请求把自己的旧任务当草稿或 remix 来源。
2. 系统禁止管理员给自己加额度，但管理员可以生成兑换码再自己兑换、建 0 元套餐自己购买（还能升级分组）、按套餐重置所有人（含自己）的用量。

### 行为：指定渠道

- 令牌的模型限制、「未指定模型」（400）和操练场的分组规则，对指定了渠道的请求同样生效。模型不在限制内返回 403。
- 令牌的分组必须在该渠道上提供所请求的模型，否则返回 503 `model_not_found`（与没有渠道可用时相同），原因写进日志。多分组令牌（`auto`）取第一个提供该模型的分组，并按这个分组的倍率计费。
- 草稿、remix 等引用自己旧任务的请求，按上面的规则检查；查询已提交的任务不受影响。
- Responses WebSocket：锁定的是指定渠道时，每一轮也检查分组，不再提供时返回 403 并关闭连接。
- 管理员和 root 的令牌没有例外。需要用 `-渠道ID` 测试某个分组的渠道时，令牌要属于那个分组。

### 行为：兑换码与套餐

| 权限 | 范围 | 默认 |
|---|---|---|
| `redemption:read` 查看兑换码 | 列表、搜索、查看单个 | 仅 root |
| `redemption:write` 管理兑换码 | 新建、编辑、删除、批量删除、清理无效 | 仅 root |
| `subscription_plan:write` 管理订阅套餐 | 新建、编辑、启用、停用、按套餐重置用量 | 仅 root |

- 查看也要授权：未使用的兑换码看到就能兑换。
- root 在「用户 → 编辑 → 管理员权限」里逐个授权，保存后在本节点立即生效，其他节点等下一次权限同步（`SYNC_FREQUENCY`）。管理员不能给自己授权。
- 没有查看权限时，菜单和搜索里没有「兑换码」，直接打开网址显示 403；只能查看时，不显示新建、编辑、删除等按钮。没有套餐权限的管理员仍能看到套餐列表，但没有新建和操作按钮。两套布局相同。
- 管理员绑定套餐、管理单个用户的订阅、补单，仍按原来的等级检查（只能操作等级更低的用户），不需要新权限。

### 实现

- `service/channel_select.go`：`ChannelGroupForRequest`；`RetryParam.ExistingTask`（查询旧任务时跳过分组检查）。
- `middleware/distributor.go`、`relay/relay_task.go`（`ResolveOriginTask`）、`relay/responses_websocket.go`（`restoreConnectionContext`）。
- `service/authz/resources_billing.go`：两个新资源；`router/api-router.go` 用 `handlePermissionRoute` 挂到路由。
- 前端：`lib/admin-permissions.ts`、`hooks/use-sidebar-data.ts`、`features/redemption-codes`、`features/subscriptions` 与兑换码页路由。7 种语言新增 6 条、删除 2 条文案。

### 兼容性

- **现有管理员升级后不能再查看和管理兑换码，也不能修改套餐**，要由 root 重新授权。
- 访问令牌（PAT）：`redemption:*` 的名称不变，但所属管理员没有授权时不再生效；新建、编辑套餐改用 `subscription_plan:write`，原来的 `billing:write` 不再包含它。
- 不改表结构，没有新增 SQL。
- 管理员仍可以给普通用户加额度，包括自己新建的普通账号，这属于用户管理权限，本次没有改。

### 测试

- Go：`TestSelectChannelForRequestPinnedChannelNeedsTheTokenGroup`、`TestDistributePinnedRequestKeepsTheTokenLimits`、`TestResolveOriginTaskKeepsTheTokenGroup`、`TestRestoreConnectionContextKeepsTheTokenGroupOnPinnedChannel`、`TestCodesAndPlansNeedAGrantFromRoot`；全部 Go 测试通过（SQLite）。
- 前端：`features/redemption-codes/__tests__/permissions.test.tsx`（两套布局的菜单、403、只读和授权后的按钮）。
- 本地网关（SQLite、模拟上游）：重放原来的绕过方式，全部被拒，且没有请求到达上游；同分组的指定渠道、草稿正常；限了模型的令牌查询任务，结果与修改前一致；授权、只读授权、收回授权都生效。浏览器里看过两套布局的兑换码页、套餐页和 root 的授权开关。
- 没有实测：MySQL、PostgreSQL；火山引擎真实接口。

---

## 64. 渠道「转发厂商扩展参数」开关

### 背景

Kimi K3.1 Pro 的验收报告里有三项没通过（2026-12-31），直连上游都正常，经过网关就出错：

- 4.2：Messages 的 `max_tokens: 0` 被改成默认上限，Messages 和 Responses 的 `n` 被丢掉，本该返回 400 的请求返回了 200。
- 6.4：Chat 消息里的 `partial` 被丢掉，续写时重复前缀。
- 7.4：Responses 的 `thinking` 被丢掉，思考关不掉，输出额度用完时正文为空。

这些参数不属于各格式的官方定义，别的上游收到后可能拒绝请求，所以做成渠道开关。

### 行为

渠道编辑页 →「其他设置」→「转发厂商扩展参数」，所有渠道类型都有，默认关闭，按敏感变更处理。

| 格式 | 参数 | 关闭（与原来相同） | 开启 |
|---|---|---|---|
| Chat Completions | `messages[].partial` | 丢掉 | 原样转发 |
| Responses（HTTP 与 WebSocket） | `thinking`、`n` | 丢掉 | 原样转发 |
| Claude Messages | `n` | 丢掉 | 原样转发 |
| Claude Messages | `max_tokens: 0` | 换成默认上限 | 原样转发 |

- Chat 的 `n`、`thinking`、`max_tokens: 0` 本来就原样转发，不受开关影响。
- 按每次尝试的渠道判断：重试换到没开的渠道时仍会丢掉，换到开了的渠道时仍能带上。
- 参数按原始 JSON 保存，不检查类型；开关关闭时，写错类型的 `n` 不会让请求失败。
- 需要转换格式的渠道（例如 OpenAI 类型渠道收到 Messages 请求）不转换这些参数，开关没有作用。
- 开了「透传请求体」的渠道发的是客户端原文，不受开关影响。但透传不做模型名映射，上游的模型名不同时不能用它代替这个开关。

### 实现

- `relaykit/dto`：`Message.Partial`、`OpenAIResponsesRequest.Thinking` / `N`、`ClaudeRequest.N`（都是 `json.RawMessage`）；`ChannelOtherSettings.AllowVendorParams`。
- `relay/common/relay_info.go` 的 `FilterVendorParams`：在 `TextHelper`、`ClaudeHelper`、`PrepareResponsesRequest` 里，对本次尝试的请求副本执行。
- `relay/channel/claude/adaptor.go`：开启时保留 `max_tokens: 0`。
- 前端：`channel-mutate-drawer.tsx`、`channel-form.ts`、`channel-configuration.ts`、`channel-form-errors.ts`、`types.ts`；七个语言文件各 2 条文案。

### 计费

- `n` 不参与计费计算：预扣费按一份输出估算（和 Chat 的 `n` 相同），结算按上游返回的用量。
- `max_tokens: 0` 时预扣费不含输出部分，这一点与开关无关，原来就是这样。

### 已知限制

- 开启后，`partial` 的回答只有续写的部分，不含前缀，客户端要自己拼接。
- Kimi 的 Responses 收到 `thinking: disabled` 后仍会少量思考（直连实测同一题 276–921 token，不传时 1263–2048），不会变成 0。

### 测试

- Go：`TestVendorParamsReachOnlyChannelsThatAllowThem`（`relay/responses_request_test.go`）：三种格式、New API 与 Moonshot 两种渠道类型，同一个请求依次发给关、开、关的渠道，比较上游收到的请求体。实现前只有「开」的部分失败。`go test` 全部通过（SQLite），`relaykit` 单独构建并通过测试。
- 前端：`channel-extend-switches.test.ts` 在四种渠道类型上检查保存、回显和「已配置」状态；渠道目录 597 个测试、类型检查、lint 通过。
- 本地网关（SQLite，模拟上游按直连实测的规则回答）：旧版本、新版本关、新版本开各跑一遍。关闭时与旧版本的结果相同；开启后 4.2、6.4、7.4 与直连一致，普通请求不受影响，模型名映射照常。在浏览器里打开开关并保存后，不重启即生效。
- 没有实测：新版本连接真实的 Kimi 上游。不涉及表结构和 SQL，没有在 MySQL、PostgreSQL 上跑。

---

## 65. Claude Messages 报错的类型

### 背景

上游的报错按 OpenAI 结构解析，转成 Claude Messages 格式时，`error.type` 一直取上游的错误码。Claude 格式的报错本来就没有错误码，客户端收到的 `error.type` 就成了字符串 `<nil>`；错误码是空字符串时，这个字段直接缺失。按类型判断报错的客户端会出错。

### 行为

| 上游的报错 | 原来 | 现在 |
|---|---|---|
| 有类型，没有错误码或错误码为 `null` | `<nil>` | 上游的类型，例如 `invalid_request_error` |
| 有类型，错误码是空字符串 | 字段缺失 | 上游的类型 |
| 类型和错误码都没有 | `<nil>` | `upstream_error` |
| 有错误码 | 错误码 | 不变 |

- 上游也是 New API 时，它自己产生的报错类型是 `new_api_error` 且没有错误码。这种情况换成 §51 设置的名字；没有设置时仍是 `new_api_error`。其他格式见 §51。
- 类型里带有内网地址或连接错误时，仍换成 `upstream_error`。
- 报错文字、状态码、Chat 与 Responses 格式的报错都不变。

### 实现

`relaykit/types/error.go` 的 `ToClaudeError`。请求插件的报告钩子记录的是客户端收到的报错，类型随之变化。

### 已知限制

- 有错误码时，`error.type` 仍是错误码，不是 Claude 定义的类型名。

### 测试

- Go：`TestUpstreamErrorTypeInClaudeFormat`（`service/relay_error_test.go`）从上游响应体开始检查 7 种报错；`TestApiErrorTypeNameRenamesOnlyTheGatewayType` 增加「上游也是 New API」的情况（§51）。修改前两个测试都失败，修改后 `go test` 全部通过（SQLite），`relaykit` 单独构建并通过测试。
- 本地网关（SQLite，模拟上游）：7 种报错在流式与非流式的 Messages 请求下结果相同，Chat 格式的类型与错误码不变；设置错误名后，「上游也是 New API」的报错显示设置的名字。
- 没有实测：新版本连接真实的 Kimi 上游。
