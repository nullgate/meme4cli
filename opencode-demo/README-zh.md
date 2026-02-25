# opencode-demo

[meme4cli](https://github.com/nullgate/meme4cli) 的演示项目 — 为 AI agent 提供跨会话记忆，集成为 [opencode](https://github.com/anomalyco/opencode) 插件。

> 仅在 opencode 1.2.10 + Claude Opus 4.6 下测试过。其他版本/模型可能可用，但未经验证。

## 这是什么？

meme4cli 让你的 AI agent 拥有跨会话的持久记忆。agent 可以存储、搜索、编辑、废弃和评论备忘录，数据保存在本地 SQLite 数据库中。

插件为 agent 提供 5 个工具：

| 工具 | 说明 |
|------|------|
| `meme_write` | 存储备忘录（摘要、详情、关键词、分类） |
| `meme_read` | 按关键词、分类或自由文本搜索备忘录 |
| `meme_amend` | 编辑已有备忘录 |
| `meme_deprecate` | 将备忘录标记为已废弃 |
| `meme_comment` | 为备忘录追加评论 |

## 快速开始

```bash
# 1. 克隆并进入演示目录
git clone https://github.com/nullgate/meme4cli.git
cd meme4cli/opencode-demo

# 2. 启动 opencode
opencode
```

插件从 `.opencode/plugins/meme4cli.ts` 自动加载，数据存储在 `.opencode/meme4cli.db`。

## 示例 Prompt

### 写入备忘录

```
记住我们的 API 限流是每分钟 100 次请求。
分类设为 "config"，关键词 "api, rate-limit"。
```

```
我们刚决定新服务用 PostgreSQL 替代 MySQL。
把这个决定存到你的记忆里。
```

```
记录以下信息：部署目标 us-east-1，端口 8080，健康检查路径 /healthz。
分类 "infra"，关键词 "deploy, aws, health"。
```

### 搜索备忘录

```
你知道我们 API 配置的相关信息吗？查一下你的记忆。
```

```
搜索你的记忆，找找和部署相关的内容。
```

```
你有 "config" 分类下的备忘录吗？
```

### 编辑备忘录

```
更新备忘录 202602.0003 — 限流已经提高到 200/分钟了。
```

```
上一条备忘录的摘要不对，改成 "PostgreSQL 仅用于用户服务"。
```

### 废弃备忘录

```
废弃备忘录 202602.0001，已经不再适用了。
```

```
把所有关于旧 MySQL 方案的备忘录标记为已废弃。
```

### 追加评论

```
给备忘录 202602.0004 加个评论："2026 年 2 月确认仍然有效"。
```

```
在部署备忘录上补充一条 — 还需要开放 443 端口。
```

### 一次性测试所有工具

```
测试 meme4cli 的全部 5 个工具：创建几条备忘录，搜索它们，
编辑一条，废弃一条，再给另一条加个评论。
然后把结果展示给我。
```

### 跨会话回忆

第一次会话：
```
记住 CI 流水线大约需要 12 分钟，主要瓶颈是集成测试。
分类 "ci"，关键词 "pipeline, slow, tests"。
```

第二次会话：
```
我们的 CI 为什么慢？查查你的记忆里有没有相关信息。
```

## 工作原理

1. 插件向 opencode 注册 5 个 MCP 风格的工具
2. agent 调用工具时，插件对 `.opencode/meme4cli.db` 执行相应的 SQL 操作
3. 备忘录使用 `YYYYMM.NNNN` 格式的 ID（按月自增）
4. 已废弃的备忘录默认不出现在搜索结果中（使用 `include_deprecated` 可以包含它们）

## 配置

| 环境变量 | 说明 |
|----------|------|
| `MEME4CLI_DB` | SQLite 文件路径（默认：`.opencode/meme4cli.db`） |

## 兼容性

| 组件 | 已测试版本 |
|------|-----------|
| opencode | 1.2.10 |
| 模型 | Claude Opus 4.6 |
| 运行时 | Bun (bun:sqlite) |

其他支持 tool-use 的模型应该也能用，但 prompt 行为可能有差异。

## 许可证

MIT
