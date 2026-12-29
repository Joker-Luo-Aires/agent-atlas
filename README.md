# Agent Atlas · 智能体论文库

**[论文库](https://joker-luo-aires.github.io/agent-atlas/)** · [研究图谱](https://joker-luo-aires.github.io/agent-atlas/#map) · [论文雷达](https://joker-luo-aires.github.io/agent-atlas/#radar) · [学习指南](https://joker-luo-aires.github.io/agent-atlas/#paths) · [我的书架](https://joker-luo-aires.github.io/agent-atlas/#shelf)

这是一个面向工程应用与通用智能体研究的开放论文索引。站点保存题录、摘要、导读、原文链接与论文首页缩略图，不托管论文 PDF 或全文译文。首页概览从正式库统计文献、研究方向、综述与精读篇数，不受当前筛选条件或雷达候选影响。

## 如何开始

站点使用统一的论文卡片。右上角的日夜开关可以调整阅读亮度，偏好保存在当前浏览器。收藏用书签标记，点击「对读」后按钮显示「✓ 已选」。再次点击可移出对读，不会取消收藏。点顶部天平旁的数量可打开对读，点旁边的 × 可清空对读选择。

- 想先了解一个方向，可以从[设计优化](https://joker-luo-aires.github.io/agent-atlas/#paths?route=design)、[建模与仿真](https://joker-luo-aires.github.io/agent-atlas/#paths?route=sim)或[智能体基础](https://joker-luo-aires.github.io/agent-atlas/#paths?route=general)的阅读路线开始。
- 想找具体论文，按 `/` 聚焦搜索框。使用 `Ctrl K` 或 `⌘ K` 随时查找正式库内论文，上下键选取，回车打开详情。按 `?` 打开使用指南。
- 想追踪高水平期刊和会议，可以打开[中科院一区或 CCF A](https://joker-luo-aires.github.io/agent-atlas/#library?rank=elite)，再叠加方向、论文类型和年份。选择[期刊](https://joker-luo-aires.github.io/agent-atlas/#library?pub=journal)或[会议](https://joker-luo-aires.github.io/agent-atlas/#library?pub=conference)可以单独浏览。手机端在「筛选」中选择。

## 检索与阅读

搜索框左侧可选「综合」「题名」「作者」「摘要」或「来源」。在「作者」中输入 `Yue Li` 会匹配同一作者，查合著请用 `作者:Yue 作者:Li`。带字段的条件优先于下拉选择。摘要检索会显示命中片段，点片段可定位到详情中对应语言的摘要。

综合检索包括中英文摘要，优先展示题录、标签与导读已经满足条件的论文。搜索 CFD 会扩展到 OpenFOAM，搜索 OpenFOAM 则保留该软件名。完整姓名有歧义时可以写 `作者:"Shunyu Yao"`。在论文库中点击详情的方向或技术标签会沿用已有筛选。摘要或 PDF 索引加载失败时，页面会显示提示，点「重试」可保留当前条件重新查询。雷达单独加载。

列表上方可以切换列表、精简和网格视图。手机上点顶部的「…」切换精简列表。向下翻阅后，顶部会显示「回到检索」和「筛选」。在「阅读资料」里可以分别查找[能在站内阅读的 PDF](https://joker-luo-aires.github.io/agent-atlas/#library?resource=pdf)、[双语摘要](https://joker-luo-aires.github.io/agent-atlas/#library?resource=dual)、[带实验图表的导读](https://joker-luo-aires.github.io/agent-atlas/#library?resource=evidence)或[依据全文整理的导读](https://joker-luo-aires.github.io/agent-atlas/#library?resource=full)。图表筛选只统计本站导读里整理的实验表或图。

| 想做什么 | 操作示例 |
| --- | --- |
| 用多个关键词缩小范围 | [CFD 多智能体](https://joker-luo-aires.github.io/agent-atlas/#library?q=CFD+多智能体)，可结合方向、发表渠道、年份和等级筛选 |
| 按作者和论文名查找 | `作者:Yao "ReAct"` 或 `author:Yao title:ReAct`，引号可关闭同义词扩展 |
| 查某年会议论文 | [来源:ICML 年份:2026](https://joker-luo-aires.github.io/agent-atlas/#library?q=来源:ICML+年份:2026) |
| 排除主题、指定标签 | `CAD -综述` 或 `标签:有限元`，支持 DOI、arXiv 编号和常见原文地址 |
| 查摘要中的术语 | 用 `摘要:方程` 或 `abstract:"scientific equation discovery"` 单独搜索双语摘要，普通关键词仍优先查题录和导读 |
| 回到上次的话题 | 选择「保存检索」，从快捷访问或使用指南中打开。条件将应用于最新正式库 |
| 导入文献管理工具 | 列表右上角下载按钮可批量导出全部匹配项，支持 BibTeX、RIS 和含中文导读的 Markdown |
| 对照论文证据 | 点「对读」选择 2–3 篇，比较方法、证据、复核要点与来源，支持 Markdown 导出。手机上按维度纵向排列，点题名查看详情后可回到对读表 |

打开 [SR-Scientist](https://joker-luo-aires.github.io/agent-atlas/#library?id=srscientist) 可以先看问题、方法、关键发现和结论边界，再在「中文译文」和「英文原文」之间切换。实验表附原文页码。作者姓名旁可展开完整题录、分区依据与其他版本。

### 阅读原文

桌面首次打开站内阅读器时会显示导读，已设置的阅读方式优先。手机点「文本」可以改成单栏阅读，选择会保留在这台设备。浏览器后退可从 PDF 回到原详情或列表，阅读相关论文后也可返回上一篇的位置。

在带文字层的 PDF.js 原文或文本模式中，选中同一页的文字，点「摘录到笔记」。也可从「笔记」插入页码。摘录带有版本与页码，点笔记下方的页码可返回对应的在线 PDF。在支持高亮的浏览器，同页能唯一定位的原句会重新标亮。删除笔记中的对应摘录即可取消标亮。浏览器原生 PDF 查看器不支持这些操作，本机 PDF 的标记只记录文字和页码，需自行重新选取文件。

列表的「原文」打开来源网页，「PDF」直接进入站内阅读器。阅读器优先打开允许嵌入的正式版，其次为可用的 arXiv 版本。核对数据时请留意版本和页码。论文详情左上角的「论文目录」可以跳转到题录、摘要、实验、笔记和引用关系等现有章节。详情的「复制链接」只分享单篇论文，保留整套检索条件时请复制列表页地址。

打开 [SPADA](https://joker-luo-aires.github.io/agent-atlas/#library?id=spada)，点首页缩略图或「阅读 PDF」查看 ICML 论文集原文。点「译文」开启英中对照，宽屏下左侧保留原版 PDF，右侧连续显示中文。拖动中间分隔条调宽，双击恢复 60% 的原文宽度。手机上点「原文」「译文」切换，上下滑动即可跨页阅读。可以随时切换到「导读」或「笔记」。

1. 支持英中翻译的浏览器可用内置语言包。首次使用时按提示启用，已就绪时直接翻译。
2. 如果内置翻译不可用，或希望换引擎，点「使用兼容语言包」。网站会按需提供约 39 MB 的简体中文模型，在浏览器的独立线程里运行。适用于支持 WebAssembly、Web Worker、DecompressionStream 和 Web Crypto 的新版本浏览器。阅读中点译文面板底部的引擎名称即可重新选择。
3. 在原文或译文栏上下滚动都能连续翻页。默认开启「跟随」，另一栏按页码和页内进度同步。关闭「跟随」可分别滚动，重新开启时原文会对齐译文。译文按段显示，优先翻译当前页，再准备相邻页。鼠标悬停任一侧的段落时，英文标黄，中文标浅蓝。移开即恢复。点击段落可定位另一侧。
4. 模型和阅读偏好可按浏览器缓存。新设备、无痕窗口或清理缓存后可能需要重新启用。网站不向翻译服务器发送 PDF、正文或译文。关闭阅读器或换版本时清空该文的翻译缓存。笔记仍按原有方式保存在本机。

两种引擎共用本地术语表。翻译前会标记可识别的术语、作者名和模型名，译后还原。若标记缺失或重复，会用原句重译。右栏会提示译文中与提取的英文不一致的小数或百分比。即使数值相同，也请核对指标、单位、否定和适用条件。点击面板下方的引擎名称可切换可用引擎，对比同一段的译法。

机器翻译供初读。可识别的跨页断句会合并到其中一页翻译，核对时可一起查看相邻页。识别出的独立公式和数字表格在原版对照模式下尽量显示原页区域。复杂分栏、嵌入公式和图中文字可能提取不完整。扫描页未做 OCR。若正式版只能在浏览器原生查看器中显示，请从「译文」切换到已核对的 arXiv 版，或选择本机带文字层的 PDF。切换后按所选版本的内容和页码对照。

点「文本」可连续阅读可复制的文字。点底部「英文全文」在独立网页提取整篇英文。这一入口如另行启用浏览器的整页翻译，翻译服务及隐私设置由浏览器决定。

封面直接取自所标版本的 PDF 第一页。优先使用正式版。出版方限制嵌入时，点「正式版 PDF」在新标签页查看。若有已核对的作者公开稿，可另选「站内读 arXiv」。实验引用按实际核对的版本定位，例如 SR-Scientist 的表 1 跳至 arXiv 第 6 页。未找到公开原文时，保留出版链接，也可以点「读本机 PDF」。选择的文件只在当前浏览器处理。站内页码按论文和版本在本机记录，不写入公开书架。

本次核对的 270 篇正式库记录中，216 篇附真实首页，其中 125 篇使用正式发表版，91 篇使用标明版本的 arXiv 首页。204 篇有站内阅读入口，其中 171 篇默认使用 PDF.js，另 33 篇默认使用浏览器 PDF 查看器。后者的翻页、搜索与移动端显示能力取决于设备。来源网站可能更改权限或暂时无法连接，必要时请在新标签页中打开原文。其余 12 篇有首页的论文提供外部 PDF 链接。54 篇尚无经核实的公开 PDF。

2026-12-23 的正式库有 270 篇中文导读，其中 253 篇附英文摘要和 AI 辅助中文译文。每篇注明摘要来源，个别论文引用的是预印本、机构库或权威索引版本，标点、公式和换行按网页阅读需要做了排版处理。其余 17 篇仅做题录导读，保留出版链接。译文和导读供初读，引用数据和技术细节请核对原文。

六个方向各有一条学习路线、一组专题对读和四道自测题。路线进度由书架中的「已读」「已复现」统计。详情页可调整正文字号、记笔记、查原始文献、切换相邻论文。17 篇核心精读附原文定位，其中 9 篇提供可核对的实验图表。131 篇已补充可核实的卷号、页码或文章编号。正式引用前仍需对照出版页核验版本、作者和题录完整性。

建议从[仿真对读与自测](https://joker-luo-aires.github.io/agent-atlas/#paths?route=sim)、[OpenFOAM 工具预算](https://joker-luo-aires.github.io/agent-atlas/#library?id=harness)或 [AI Scientist 的 Nature 研究](https://joker-luo-aires.github.io/agent-atlas/#library?id=ai-nature)开始。AI Scientist 的两份早期公开稿与后来的综合性研究分列，研讨会评审的重复报道应视为同一组实验。

## 研究图谱

[领域关联](https://joker-luo-aires.github.io/agent-atlas/#map)来自每篇论文的主方向和技术标签。可以先选[建模与仿真](https://joker-luo-aires.github.io/agent-atlas/#map?node=sim)，再选「有限元」。也可以只选一个标签，比较它在不同工程领域的使用情况。线宽反映同时符合方向和标签的论文数。每篇有一个主方向，可以有多个标签，标签数不宜相加。图中优先展示代表标签，其他标签可从下拉菜单选取。

[研究脉络](https://joker-luo-aires.github.io/agent-atlas/#map?graph=time&node=general)按题录年份串起不同阶段的研究问题与代表论文。选择年份查看该方向对应的论文。选集的年份分布不代表整个学科的发文量。

[论文引用](https://joker-luo-aires.github.io/agent-atlas/#map?graph=cite&focus=mech)以单篇论文为中心。点相邻标题可把它切换为中心，点「依据」可核对来源和参考文献位置。箭头从引用方指向被引方。数据来自 Crossref 的 reference 字段和 arXiv HTML 参考文献表，按 DOI、arXiv 编号或规范化题名与库内论文匹配。引用到预印本的关系可能合并到正式版的同一条目。文献版本更新、元数据缺失和标题变化可能造成遗漏或误配。

中心论文、两侧论文卡片和定位建议均显示已核实的分区或等级，暂未核实的地方显示发表类型。列表里的被引数字可以直接进入引用图。

当前匹配到 **1,291 条库内引用，涉及 216 篇论文**。没有连线只表示尚未匹配，不能据此推断一篇论文的全网被引次数。领域连线只表示主题关联。

## 收录与标注

2026-12-23 的正式库有 270 篇，含 29 篇综述。六个方向覆盖工程设计与优化、CAD / CAE / CFD、工业数据与决策、自主科研、其他工程应用和通用智能体。选集依据工程相关性、方法代表性、评测价值和可核查性整理，也收录部分方法基础与对照基线。

| 整理深度 | 篇数 | 内容 |
| --- | ---: | --- |
| 普通收录 | 199 | 题录、译题、问题与方法导读、阅读提示、可核实的双语摘要和原文入口 |
| 重要解读 | 54 | 增加方法、证据和阅读注意事项 |
| 核心精读 | 17 | 增加研究问题、技术步骤、关键实验、结论边界和原文定位 |

检索来源包括 arXiv、OpenAlex、Crossref、出版商和会议官方论文页。中文内容由 AI 辅助整理。核心精读核对公开全文，其余导读可依据题录与摘要整理。实验数据来自原作者报告，本站未复现。复核建议和迁移思路属于编辑分析。论文及其内容权利归原作者与出版方。

92 篇为期刊论文，112 篇为会议论文，24 篇为专题轨道或其他论文集，42 篇暂按预印本或开放稿列出。已核实的正式版本与预印本尽量合并，保留现有标识和各版本入口。日期按来源精度展示。仅列出预印本的条目仍有可能存在后续发表版本。

- **中科院 2025 年 3 月升级版大类分区**按刊名和 ISSN 匹配，对照 [ShowJCR 的分区表快照](https://github.com/hitfyd/ShowJCR/tree/4687a8f608f20aaf004299992f5d347dba009361/中科院分区表及JCR原始数据文件) 与 JustScience 对应年份记录。各期刊可从论文详情查看记录。一区 69 篇、二区 14 篇、三区 3 篇、四区 2 篇。Top 标识、SCIE 收录与大类分区分别展示，ESCI 期刊单独标明。此处没有采用 JCR 四分位。
- **CCF 分级**采用上述 ShowJCR 快照的 `CCF2026-UTF8.csv` 匹配会议和期刊。A 类 104 篇、B 类 17 篇、C 类 8 篇。Findings、Workshop、专题轨道和未核实主会资格的记录不套用主会等级。正式认定请核对 [CCF 官方目录](https://www.ccf.org.cn/Academic_Evaluation/By_category/)。
- 两套标注可同时存在，一区或 CCF A 去重后共 166 篇。未能核实的来源不推测等级。分区与等级用于筛选发表渠道，单篇论文仍需评估证据质量和适用条件。

## 书架与跨设备同步

打开书架可以继续上次阅读。在正式库论文详情的「论文目录」选择「阅读状态与专题」，可以把论文加入多个本机专题。通过「我的专题」按研究问题浏览。专题独立于书架，不随书架公开。

对读有实验图表的论文时，可逐篇查看原始指标、实验条件和来源，Markdown 按当前显示的论文导出。不同任务和数据集的指标应分别理解。

「我的笔记」支持导出便于阅读的 Markdown，或备份可恢复的 JSON。先处理未保存的冲突草稿，再备份。在另一设备打开「我的笔记 → 恢复备份」，选择文件、核对数量并确认。恢复只补空白笔记，跳过已有内容、草稿和未收录的论文。JSON 仅含本库已保存的笔记和必要标识，不包含专题、书架或阅读历史。恢复需要支持 Web Locks 的新版浏览器和 HTTPS 或本地预览环境。

多个标签页同时修改同一篇笔记时，遇到冲突会保留两版供合并。存储不足时，请先导出 Markdown，避免关页丢失尚未保存的内容。

最近阅读、本地笔记、关注词、对读选择、自评与保存的检索仅存于当前浏览器。清理站点数据前可在「我的笔记」导出 Markdown 备份。笔记不会随书架上传，也不包含在普通题录导出中。

打开[我的书架](https://joker-luo-aires.github.io/agent-atlas/#shelf)即可查看已发布的论文与进度。无需登录、勾选、生成令牌或导入。网站优先使用同仓库 [bookshelf 分支](https://github.com/Joker-Luo-Aires/agent-atlas/blob/bookshelf/shelf.json)的公开记录，同时读取随 Pages 发布的同站快照和浏览器缓存。每篇以更新时间较新的状态为准，保留移除记录，避免旧副本恢复已删除的收藏。

新收藏、进度调整和移除先保存在当前浏览器。访客不能修改站主的公开书架。站主可以一次发布多项变更。

1. 在论文旁点书签，或在书架中调整阅读进度。
2. 打开「我的书架」，点「发布到公开书架」，核对更改后选择「去 GitHub 确认」。
3. 用仓库所有者账号在 GitHub 提交预填的公开 Issue。工作流校验账号、论文编号、进度和时间戳后写入书架，触发站点快照更新并关闭 Issue。其他浏览器会自动读取，发布和缓存更新可能需要几分钟。每批最多 30 项。

**公开范围**包括论文编号、阅读进度、变更时间、Issue 和 Git 历史。删除收藏不会清除旧记录。笔记与候选清单不参与发布。不同设备请保持时钟准确。

「书架选项」中保留了复制本机书架链接及站主的可选自动写入。自动写入仅在可信设备使用，只给本仓库授予短期 Contents 读写权限。细粒度令牌只在当前页面内存中使用，关页后失效的是本次连接。可在 [GitHub 设置](https://github.com/settings/personal-access-tokens)撤销令牌。请勿把令牌发到聊天或提交到仓库。

## 每日追踪

GitHub Actions 计划于每天 UTC 05:23（北京时间 13:23）运行，平台可能排队或延迟。也可在 [Actions](https://github.com/Joker-Luo-Aires/agent-atlas/actions/workflows/publish.yml) 中手动运行。雷达页显示最近检索时间与成功的查询组数。

每日运行 10 组查询，保留近 30 天的候选。按 DOI、arXiv 编号、独立会议论文页和规范化题名去重，已收录的论文会从雷达中排除。

- arXiv 的 4 组查询覆盖工程应用、自主科研、通用智能体和智能体运行框架与效率。按首次提交日期回查近 30 天，每页最多读取 200 条，依次读取后续页。
- Crossref 的 6 组查询回看近 10 天，包括 3 组期刊查询、1 组已标注中科院一区或二区的 SCIE 期刊定向检索、2 组会议论文集检索。会议论文集候选的主会资格需人工核对。
- 优先按题名判断工程和科研方向。运行框架与效率方向还会结合摘要检索 agent harness、harness engineering 等术语，并检查智能体、上下文工程、token 用量等线索。相关论文归入通用智能体，每个发表日期单独保留最多 3 篇，优先保留题名直接命中的论文。原有通用智能体每天最多 6 篇。关键词和每日限额仍可能造成遗漏。

部分查询中断时显示实际完成数，全部失败时保留原站。定时更新只写入 `docs/data/radar.json`。雷达保留来源提供的英文摘要。已有译文随同一条目保留，新候选有英文摘要时先展示原文，正式入库时核对版本并补充中文。正式库和候选分开维护。可以用「设置关注」在本机按关键词过滤当前候选，每行一组词。同一行内全部命中，多行之间满足任意一行即可。选中候选后，可在收录清单中指定整理深度，再复制给 Codex。也可以把论文链接或 PDF 发给 Codex，核对版本、整理内容后再入库。

## 维护

- `docs/data/library.json` 存放正式库。请保持 `id` 唯一且稳定，保留已合并条目的预印本入口和首次提交日期。候选转正时移除雷达中的重复项。
- `docs/data/abstracts.json` 按正式论文 ID 存放研究问题、阅读提示和可核实的中英文摘要。收录时同时维护两份数据。缺少摘要时只写题录导读，勿将回译或推测当成英文原文。
- `docs/data/pdfs.json` 按 ID 存放版本、公开链接、打开方式与页数。先核对出版记录、作者、题名和 PDF 内容。`published` 排在 `arxiv` 前，`docs/covers/<id>.webp` 对应第一项。仅在来源允许跨域读取时选 `js`，允许嵌入但不支持跨域读取时选 `native`，其余选 `external`。新增来源时同步核查 `scripts/check.py` 的域名和模式。雷达候选转正时同步迁移 ID 并复核正式版本。
- 本地制作首页缩略图时安装 `pypdfium2` 和 `Pillow`，在仓库根目录运行 `python scripts/cover.py 论文ID 本机PDF路径`。核对脚本输出与首页，更新版本清单，再运行 `python scripts/check.py` 和 `node scripts/check-web.cjs`。仅提交缩略图和版本信息。没有经核实的 PDF 时不生成替代图。
- `docs/data/venues.json` 仅存放本站已核对的来源标注及其出处。新增期刊须核对 ISSN 和同一版大类分区。`docs/app.js` 中的 `routes` 定义阅读路线。`docs/learning.js` 存放指南、自测与阅读工具，`docs/discovery.js` 负责检索、筛选和关注词。
- 领域图谱从正式库实时计算。`docs/data/citations.json` 以引用论文 ID 为键，每条记录包括被引论文 ID、数据源、匹配方式和参考文献键。使用 `python scripts/citations.py 论文ID` 追踪新增论文的参考文献，或用 `--all` 检查全库是否有新增关系。脚本只追加关系，需人工审查变更并移除误配或失效的边。
- `scripts/radar.py` 负责发现新论文。手动更新前先同步远程快照，避免覆盖定时提交。推送到 main 后，工作流校验数据和脚本并只发布 `docs` 文件夹。每次发布使用 `scripts/shelf.py snapshot` 注入当前公开书架。Issue 确认发布会触发重建，可选自动写入则由浏览器直接读取最新公开文件。

本地预览使用 Python 3.10+ 标准库和现代浏览器，前端无需打包。

```sh
python scripts/check.py
python -m http.server 8080 --bind 127.0.0.1 --directory docs
```

打开[本地预览](http://127.0.0.1:8080)。手动刷新候选可运行 `python scripts/radar.py`。

使用 Node.js 离线运行以下检查。

| 命令 | 检查范围 |
| --- | --- |
| `node scripts/check-web.cjs` | 题录、阅读路线、研究脉络、引用标注、论文段落和译文术语 |
| `node scripts/check-search.cjs` | 题名、作者、缩写边界、摘要片段、排序及 DOI、arXiv 和来源链接识别 |
| `node scripts/check-exports.cjs` | 全库与候选的 BibTeX、RIS、Markdown 导出以及笔记隔离 |
| `node scripts/check-library.cjs` | 日夜切换、对读选中状态与收藏独立性、桌面和手机宽度下的筛选、书架、阅读、对读及图谱跳转，需要 Playwright 和 Chrome |
| `node scripts/check-scroll.cjs` | 用临时生成的 39 页文档和模拟译文检查连续滚动、双向跟随、缩放、跳页和续读，需要 Playwright 和 Chrome |
| `node scripts/check-reading.cjs` | 弱网重试、筛选、浏览器返回、摘录标记与续读，需要 Playwright 和 Chrome |
| `node scripts/check-workspace.cjs` | 多标签冲突、输入法、实验数据和对读导出一致性，需要 Playwright 和 Chrome |
| `node scripts/check-topics.cjs` | 本机专题添加、移除、返回和公开书架隔离，需要 Playwright 和 Chrome |
| `node scripts/check-notebook.cjs` | 笔记备份、恢复预览、并发与配额，需要 Playwright 和 Chrome |

图标来自 [Lucide](https://lucide.dev/)，附[许可文本](docs/assets/lucide-LICENSE.txt)。站点标识使用原创 SVG 图形。

阅读器使用 [PDF.js 6.5.438](https://github.com/mozilla/pdf.js) 的浏览器兼容构建，附 [Apache 2.0 许可](docs/assets/pdfjs-6.5.438/LICENSE)和 [WASM 组件许可](docs/assets/pdfjs-6.5.438/wasm)。论文首页缩略图仅用于文献识别，原文版权归相应权利人。

兼容语言包使用 Mozilla Bergamot 和英中翻译模型，附 [MPL 2.0 许可](docs/assets/bergamot-0.6/LICENSE)与[来源说明](docs/assets/bergamot-0.6/NOTICE.md)。模型随静态站点分发，日常发布无需联网重建。需要从上游重建时可运行 `python scripts/prepare-translation.py`，若更换模型或分块方式，请同时更新目录版本、加载脚本和缓存标识。
