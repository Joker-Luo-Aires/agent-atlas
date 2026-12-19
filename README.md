# Agent Atlas · 智能体论文库

**[论文库](https://joker-luo-aires.github.io/agent-atlas/)** · [研究图谱](https://joker-luo-aires.github.io/agent-atlas/#map) · [论文雷达](https://joker-luo-aires.github.io/agent-atlas/#radar) · [学习指南](https://joker-luo-aires.github.io/agent-atlas/#paths) · [我的书架](https://joker-luo-aires.github.io/agent-atlas/#shelf)

这是一个面向工程应用与通用智能体研究的开放论文索引，提供中文导读、检索、研究图谱和原文入口。只保存论文信息、导读和链接，不托管论文 PDF。

## 如何开始

- 想先了解一个方向，可以从[设计优化](https://joker-luo-aires.github.io/agent-atlas/#paths?route=design)、[建模与仿真](https://joker-luo-aires.github.io/agent-atlas/#paths?route=sim)或[智能体基础](https://joker-luo-aires.github.io/agent-atlas/#paths?route=general)的阅读路线开始。
- 想找具体论文，按 `/` 聚焦搜索框。使用 `Ctrl K` 或 `⌘ K` 随时查找正式库内论文，上下键选取，回车打开详情。按 `?` 打开使用指南。
- 想追踪高水平期刊和会议，可以打开[中科院一区或 CCF A](https://joker-luo-aires.github.io/agent-atlas/#library?rank=elite)，再叠加方向、论文类型和年份。选择[期刊](https://joker-luo-aires.github.io/agent-atlas/#library?pub=journal)或[会议](https://joker-luo-aires.github.io/agent-atlas/#library?pub=conference)可以单独浏览。手机端在「筛选」中选择。

## 检索与阅读

| 想做什么 | 操作示例 |
| --- | --- |
| 用多个关键词缩小范围 | [CFD 多智能体](https://joker-luo-aires.github.io/agent-atlas/#library?q=CFD+多智能体)，可结合方向、发表渠道、年份和等级筛选 |
| 按作者和论文名查找 | `作者:Yao "ReAct"` 或 `author:Yao title:ReAct`，引号可关闭同义词扩展 |
| 查某年会议论文 | [来源:ICML 年份:2026](https://joker-luo-aires.github.io/agent-atlas/#library?q=来源:ICML+年份:2026) |
| 排除主题、指定标签 | `CAD -综述` 或 `标签:有限元`，支持 DOI、arXiv 编号和常见原文地址 |
| 回到上次的话题 | 选择「保存检索」，从快捷访问或使用指南中打开。条件将应用于最新正式库 |
| 导入文献管理工具 | 列表右上角下载按钮可批量导出全部匹配项，支持 BibTeX、RIS 和含中文导读的 Markdown |
| 对照论文证据 | 点击天平图标选择 2–3 篇，比较方法、证据、复核要点与来源，支持 Markdown 导出 |

六个方向各有一条学习路线、一组专题对读和四道自测题。路线进度由书架中的「已读」「已复现」统计。详情页可调整正文字号、记笔记、查原始文献、切换相邻论文。16 篇核心精读附原文定位，其中 8 篇提供可核对的实验图表。127 篇已补充可核实的卷号、页码或文章编号。正式引用前仍需对照出版页核验版本、作者和题录完整性。

建议从[仿真对读与自测](https://joker-luo-aires.github.io/agent-atlas/#paths?route=sim)、[OpenFOAM 工具预算](https://joker-luo-aires.github.io/agent-atlas/#library?id=harness)或 [AI Scientist 的 Nature 研究](https://joker-luo-aires.github.io/agent-atlas/#library?id=ai-nature)开始。AI Scientist 的两份早期公开稿与后来的综合性研究分列，研讨会评审的重复报道应视为同一组实验。

## 研究图谱

[领域关联](https://joker-luo-aires.github.io/agent-atlas/#map)来自每篇论文的主方向和技术标签。可以先选[建模与仿真](https://joker-luo-aires.github.io/agent-atlas/#map?node=sim)，再选「有限元」。也可以只选一个标签，比较它在不同工程领域的使用情况。线宽反映同时符合方向和标签的论文数。每篇有一个主方向，可以有多个标签，标签数不宜相加。图中优先展示代表标签，其他标签可从下拉菜单选取。

[研究脉络](https://joker-luo-aires.github.io/agent-atlas/#map?graph=time&node=general)按题录年份串起不同阶段的研究问题与代表论文。选择年份查看该方向对应的论文。选集的年份分布不代表整个学科的发文量。

[论文引用](https://joker-luo-aires.github.io/agent-atlas/#map?graph=cite&focus=mech)以单篇论文为中心。点相邻标题可把它切换为中心，点「依据」可核对来源和参考文献位置。箭头从引用方指向被引方。数据来自 Crossref 的 reference 字段和 arXiv HTML 参考文献表，按 DOI、arXiv 编号或规范化题名与库内论文匹配。引用到预印本的关系可能合并到正式版的同一条目。文献版本更新、元数据缺失和标题变化可能造成遗漏或误配。

中心论文、两侧论文卡片和定位建议均显示已核实的分区或等级，暂未核实的地方显示发表类型。列表里的被引数字可以直接进入引用图。

当前匹配到 **1,256 条库内引用，涉及 211 篇论文**。没有连线只表示尚未匹配，不能据此推断一篇论文的全网被引次数。领域连线只表示主题关联。

## 收录与标注

2026-12-20 的正式库有 265 篇，含 26 篇综述。六个方向覆盖工程设计与优化、CAD / CAE / CFD、工业数据与决策、自主科研、其他工程应用和通用智能体。选集依据工程相关性、方法代表性、评测价值和可核查性整理，也收录部分方法基础与对照基线。

| 整理深度 | 篇数 | 内容 |
| --- | ---: | --- |
| 普通收录 | 199 | 题录、中文译题、简要导读、技术标签和原文入口 |
| 重要解读 | 50 | 增加方法、证据和阅读注意事项 |
| 核心精读 | 16 | 增加研究问题、技术步骤、关键实验、结论边界和原文定位 |

检索来源包括 arXiv、OpenAlex、Crossref、出版商和会议官方论文页。中文内容由 AI 辅助整理。核心精读核对公开全文，其余导读可依据题录与摘要整理。实验数据来自原作者报告，本站未复现。复核建议和迁移思路属于编辑分析。论文及其内容权利归原作者与出版方。

88 篇为期刊论文，112 篇为会议论文，24 篇为专题轨道或其他论文集，41 篇暂按预印本或开放稿列出。已核实的正式版本与预印本尽量合并，保留现有标识和各版本入口。日期按来源精度展示。仅列出预印本的条目仍有可能存在后续发表版本。

- **中科院 2025 年 3 月升级版大类分区**按刊名和 ISSN 匹配，对照 [ShowJCR 的分区表快照](https://github.com/hitfyd/ShowJCR/tree/4687a8f608f20aaf004299992f5d347dba009361/中科院分区表及JCR原始数据文件) 与 JustScience 对应年份记录。各期刊可从论文详情查看记录。一区 65 篇、二区 14 篇、三区 3 篇、四区 2 篇。Top 标识、SCIE 收录与大类分区分别展示，ESCI 期刊单独标明。此处没有采用 JCR 四分位。
- **CCF 分级**采用上述 ShowJCR 快照的 `CCF2026-UTF8.csv` 匹配会议和期刊。A 类 101 篇、B 类 17 篇、C 类 8 篇。Findings、Workshop、专题轨道和未核实主会资格的记录不套用主会等级。正式认定请核对 [CCF 官方目录](https://www.ccf.org.cn/Academic_Evaluation/By_category/)。
- 两套标注可同时存在，一区或 CCF A 去重后共 162 篇。未能核实的来源不推测等级。分区与等级用于筛选发表渠道，单篇论文仍需评估证据质量和适用条件。

## 书架与跨设备同步

最近阅读、本地笔记、关注词、对读选择、自评与保存的检索仅存于当前浏览器。清理站点数据前可在「我的笔记」导出 Markdown 备份。笔记不会随书架上传，也不包含在普通题录导出中。

默认情况下，访客的收藏、待读、在读、已读、已复现状态和待收录清单保存在当前浏览器。复制书架链接会把标识与进度放入链接，接收者可以选择合并。

[公开书架](https://github.com/Joker-Luo-Aires/agent-atlas/blob/bookshelf/shelf.json)保存在本站同一仓库的 `bookshelf` 分支。所有人都能看到论文编号、进度和更新时间，包括 Git 历史中的旧记录和删除痕迹。待收录清单不参与同步。

1. 只读设备可在「我的书架」点击「合并公开书架」，也可以勾选自动读取。此操作不会上传本机书架。
2. 仓库所有者可以点击「连接 GitHub」，在 GitHub 创建短有效期的细粒度个人访问令牌。只选 `Joker-Luo-Aires/agent-atlas`，仅授予 `Contents` 读写权限和默认的 Metadata 读取权限。GitHub 的 Contents 写权限覆盖整个仓库，请妥善保管。
3. 仅在可信设备的[正式站点](https://joker-luo-aires.github.io/agent-atlas/#shelf)输入令牌。令牌只保留在当前页面内存中，仅发送给 GitHub API。刷新、关页或断开后写入需重新授权。不要把令牌提交到仓库、贴进聊天或书架链接。可在 [GitHub 设置](https://github.com/settings/personal-access-tokens)撤销。
4. 连接时合并本机记录，之后每次修改自动写入，窗口获得焦点和定时检查时拉取更新。离开前可点「立即同步」并确认成功。每篇论文按最近修改时间合并，请保持设备时钟准确。删除操作保留空状态以防旧收藏重新出现。发生并发写入冲突时重新读取最新文件再合并。网络失败时保留本机记录，可在恢复后重试。

## 每日追踪

GitHub Actions 计划于每天 UTC 05:23（北京时间 13:23）运行，平台可能排队或延迟。也可在 [Actions](https://github.com/Joker-Luo-Aires/agent-atlas/actions/workflows/publish.yml) 中手动运行。雷达页显示最近检索时间与成功的查询组数。

目前包括 3 组 arXiv 查询、3 组 Crossref 期刊查询、1 组已标注中科院一区或二区的 SCIE 期刊定向检索、2 组 Crossref 会议论文集检索。回看近 10 天，按标题识别研究主题，按日期和方向限量，保留近 30 天候选。按 DOI、arXiv 编号、独立会议论文页和规范化题名去重。标题匹配可能漏收或误收，论文集候选的主会资格需人工核对。

部分查询中断时显示实际完成数，全部失败时保留原站。定时更新只写入 `docs/data/radar.json`。正式库和候选分开维护。可以用「设置关注」在本机按关键词过滤当前候选，每行一组词。同一行内全部命中，多行之间满足任意一行即可。选中候选后，可在收录清单中指定整理深度，再复制给 Codex。也可以把论文链接或 PDF 发给 Codex，核对版本、整理内容后再入库。

## 维护

- `docs/data/library.json` 存放正式库。请保持 `id` 唯一且稳定，保留已合并条目的预印本入口和首次提交日期。候选转正时移除雷达中的重复项。
- `docs/data/venues.json` 仅存放本站已核对的来源标注及其出处。新增期刊须核对 ISSN 和同一版大类分区。`docs/app.js` 中的 `routes` 定义阅读路线。`docs/learning.js` 存放指南、自测与阅读工具，`docs/discovery.js` 负责检索、筛选和关注词。
- 领域图谱从正式库实时计算。`docs/data/citations.json` 以引用论文 ID 为键，每条记录包括被引论文 ID、数据源、匹配方式和参考文献键。使用 `python scripts/citations.py 论文ID` 追踪新增论文的参考文献，或用 `--all` 检查全库是否有新增关系。脚本只追加关系，需人工审查变更并移除误配或失效的边。
- `scripts/radar.py` 负责发现新论文。手动更新前先同步远程快照，避免覆盖定时提交。推送到 main 后，工作流校验数据和脚本并只发布 `docs` 文件夹。书架写入不触发 Pages 重建。

本地预览使用 Python 3.10+ 标准库和现代浏览器，前端无需打包。

```sh
python scripts/check.py
python -m http.server 8080 --bind 127.0.0.1 --directory docs
```

打开[本地预览](http://127.0.0.1:8080)。手动刷新候选可运行 `python scripts/radar.py`。

已安装 Node.js 时，可运行 `node scripts/check-web.cjs` 离线检查检索、题录、阅读路线、研究脉络与引用两侧的标注。

图标来自 [Lucide](https://lucide.dev/)，附[许可文本](docs/assets/lucide-LICENSE.txt)。首页插图使用 AI 生成，主题为阅读论文的智能体。
