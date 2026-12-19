# Agent Atlas · 智能体论文库

**[打开网站](https://joker-luo-aires.github.io/agent-atlas/)** · [论文雷达](https://joker-luo-aires.github.io/agent-atlas/#radar) · [阅读路线](https://joker-luo-aires.github.io/agent-atlas/#paths) · [更新记录](https://github.com/Joker-Luo-Aires/agent-atlas/actions/workflows/publish.yml)

面向工程应用与通用智能体研究的开放论文索引。可以从一条阅读路线开始，也可以直接检索论文，查看中文导读、原文链接和 BibTeX。

## 浏览与使用

- 按 `/` 聚焦搜索框。空格连接的检索词需同时匹配，例如 `CFD 多智能体`、`有限元 反馈`。支持中英文题名、作者、年份、技术标签、导读、DOI 和 arXiv 编号。站内索引不含论文全文。
- 按方向、年份、类型和技术标签筛选。点击论文标题查看详细资料，使用“复制链接”分享，也可以复制简版 BibTeX。正式引用时请对照出版页补全卷期、页码等字段。
- 初次阅读可从[智能体基础](https://joker-luo-aires.github.io/agent-atlas/#paths?route=general)、[设计优化](https://joker-luo-aires.github.io/agent-atlas/#paths?route=design)或[建模与仿真](https://joker-luo-aires.github.io/agent-atlas/#paths?route=sim)开始。
- 书架支持待读、在读、已读、已复现。网站内容和仓库完全公开。每位访客的收藏、阅读进度和待收录清单仅保存在当前浏览器。可复制书架链接，在另一台设备确认合并。链接中包含论文标识与进度，分享给他人时对方也能看到这些信息。

## 收录与证据

首批于 2026-12-20 整理。围绕工程设计与优化、CAD / CAE / CFD、工业数据与决策、自主科研、其他工程应用、通用智能体六个方向，从 arXiv、OpenAlex 和 Crossref 检索，按工程相关性、方法代表性、评测价值和可核查性选取 122 篇，含 11 篇综述。选集不代表文献的穷尽统计或质量排名。部分相关文章以方法基础或对照基线收录。

| 整理深度 | 首批数量 | 内容 |
| --- | ---: | --- |
| 普通收录 | 94 | 题录、中文译题、简要导读、技术标签和原文入口 |
| 重要解读 | 22 | 增加方法、证据与阅读注意事项 |
| 核心精读 | 6 | 增加研究问题、技术步骤、关键实验、结论边界与原文定位 |

中文内容由 AI 辅助整理。核心精读核对公开全文，其余导读可依据题录与摘要整理。实验数据来自原作者报告，未在本站复现。复核建议和迁移思路属于编辑分析。本文库仅保存元数据、导读和链接，不托管 PDF。论文及其内容权利归原作者与出版方。

记录优先合并已核对的期刊版与预印本。日期取所列来源的出版日期或 arXiv 首次提交日期，保留来源提供的精度。仅标记 arXiv 的记录不表示已经同行评审，也不能据此断言没有正式发表。首页的更新日期为雷达最近一次成功获取候选数据的日期。

## 每日追踪

GitHub Actions 每日 UTC 05:23（北京时间 13:23）计划运行，平台可能排队或延迟。可在 [Actions](https://github.com/Joker-Luo-Aires/agent-atlas/actions/workflows/publish.yml) 中手动运行。查询分为 arXiv 与 Crossref 各三组，按标题识别研究主题，回看近 10 天，按日期和方向限量，保留近 30 天的候选。按 DOI、arXiv 编号和规范化标题去重。不同题名的版本仍需复核。标题匹配可能漏收或误收，周末可能没有新增预印本。

部分查询中断时显示实际完成数，全部失败时终止更新并保留原站。定时更新只写入 `docs/data/radar.json`。正式库和候选列表分开维护。选中候选后，在收录清单中指定整理深度，复制给 Codex。也可以把论文链接或 PDF 发给 Codex，核对出版信息、确认版本后再入库。

## 维护

- `docs/data/library.json` 是正式库，每篇使用稳定且唯一的 `id`。保持既有标识可避免读者的书架链接失效。
- `scripts/radar.py` 实现候选追踪。复用前先在 Git 中同步最新雷达快照，避免覆盖定时提交。
- `docs/app.js` 中的 `routes` 定义阅读路线，引用正式库标识。新增记录时请补齐中文导读、标签和来源；若候选已转正，同步移除对应候选。
- 使用 Python 3.10+ 标准库和现代浏览器即可预览，前端不需要打包。推送到 main 后，工作流校验数据并只发布 `docs` 文件夹。

```sh
python scripts/check.py
python -m http.server 8080 --bind 127.0.0.1 --directory docs
```

通过 [本地预览](http://127.0.0.1:8080) 打开。手动刷新候选可以运行 `python scripts/radar.py`。无需在仓库中放置 API 密钥或访问令牌。

图标来自 [Lucide](https://lucide.dev/)，附[许可文本](docs/assets/lucide-LICENSE.txt)。首页多智能体协作图为本站绘制的 SVG 示意图。
