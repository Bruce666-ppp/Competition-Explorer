# Opportunity Explorer · 个人机会探索平台

**🌐 [Launch Web App · 打开网页应用](https://bruce666-ppp.github.io/Competition-Explorer/)**

**V1.1 — Opportunity Intelligence Upgrade** · 开发分支

上面的线上链接仍运行 main 中的 V1.0。体验 V1.1 请运行下方本地构建命令。原版截图和基准报告保留作对照。[查看 V1.1 测试与数据报告](docs/V1.1_REPORT.md)

首页可以按近期发现、开放中、7 天内截止、准备充足、准备紧张、时间不足和即将开放查看。详情里的时间线区分当前申请、后续提交和活动日期。选择项目并确认材料后，可对比从零准备与使用现有材料。工时支持本机调整，匹配分数与正式资格分别显示。
Discover. Match. Participate. Grow.

用个人档案或已有项目寻找可参与的机会。平台把同一活动的不同角色分开，按原文证据解释参与资格、实际可行性、项目复用条件和材料缺口。Competition Explorer 作为竞赛分类保留。核心功能无需账号、付费服务或任何大模型 API。

![机会探索页面](docs/discover.png)

## 快速启动

Windows 使用 Node.js 22.12 或更新版本。双击 **start.cmd**，按终端提示打开 [本地应用](http://127.0.0.1:4192/)。首次从源码启动需要联网安装依赖。已有 dist 的版本可直接启动。不要双击 HTML。更换浏览器或地址会切换存储空间。

```powershell
npm ci
npm run build
node serve.mjs
```

开发时运行 `npm run dev`。查看 [部署说明](docs/DEPLOYMENT.md) 中的测试步骤、工作流与 GitHub Pages 准备情况。

## 试用

1. 在「个人档案」新建任意档案，也可以直接以访客身份浏览。选择期望的领域和角色。资格未知时查看详情，不要把匹配分数当成录取概率。
2. 在「我的项目」添加文字、PDF、PPTX、DOCX、Markdown、JSON、HTML 或公开 GitHub 仓库。核对候选属性、关键词、已有材料及参与条件，再查看反向匹配。
3. 在 FOSDEM 详情比较参会、演讲、展位和志愿者。每个角色独立收藏。追踪页管理时间、任务和自填进度。设置页可备份和恢复数据。

![项目反向匹配，使用明确标记的虚构测试项目](docs/reverse.png)

[查看多角色活动详情](docs/roles.png) · [查看移动端](docs/mobile.png)

## 范围与数据

分类支持竞赛、演讲、项目展示、交流活动、学术、公开征集、创业、工作坊、人才计划与志愿服务。支持普通参与者、演讲者、项目展示者、竞赛选手、投稿者、创业项目方、工作坊参与者和志愿者。

2027-01-01 快照收录 16 组来源、18 个活动和 26 条有原文的角色记录。公开征集已有独立样本。公告发现支持 FOSDEM、HKSTP 和港科大创业中心。人工核对与程序复核分开记录。

Python 3.11+ 使用标准库。以下命令依次校验现有数据、发现待审核线索、复核到独立文件，并检查新文件。只有审核后的公开记录才能进入公共数据集。复核失败时保留缓存并返回非零退出码。Windows 的 refresh.cmd 可直接更新工作副本。

```powershell
python collector.py
python collector.py --discover
python collector.py --audit --out audit.local.json
python collector.py --refresh --out candidate.local.json
npx --no-install tsx tests/validate.ts candidate.local.json
```

## Architecture and verification

React + TypeScript + Vite serve the static client. IndexedDB stores private records in this browser. A Python collector verifies evidence independently. A weighted inverted index feeds BM25, TF-IDF cosine, taxonomy and role signals into deterministic constraints and three configurable scoring models. Local parsers use PDF.js, fflate, the XML DOM and parse5. The client never uploads personal documents.

Run `npm test`, `python -m unittest discover -s tests`, `npm run bench`, then `npm run build` and `npm run e2e`. Playwright needs Chromium or an installed Chrome with PW_CHANNEL set to chrome. The Pages workflow only builds artifacts. Deployment and schedules are disabled.

This alpha uses a small reviewed snapshot and limited rule templates. OCR, automatic global crawling, live application submission and background notifications are unavailable. Ordinary webpage text imports use the CLI, saved files or pasted text. See the known limitations before relying on any match.

| Guide | Details |
| --- | --- |
| Product | [Specification](docs/PRODUCT_SPEC.md) · [Architecture](docs/ARCHITECTURE.md) · [Privacy](docs/PRIVACY.md) |
| Data | [Model](docs/DATA_MODEL.md) · [Sources](docs/DATA_SOURCES.md) · [Roles](docs/ROLE_ENGINE.md) · [Eligibility](docs/ELIGIBILITY_RULES.md) |
| Matching | [Parsing](docs/DOCUMENT_PARSING.md) · [Retrieval](docs/ALGORITHM_DESIGN.md) · [Reverse matching](docs/REVERSE_MATCHING.md) · [Scoring](docs/SCORING_MODEL.md) |
| Evaluation | [Benchmarks](docs/MATCHING_EVALUATION.md) · [Test report](docs/TEST_REPORT.md) · [Limitations](docs/KNOWN_LIMITATIONS.md) |
