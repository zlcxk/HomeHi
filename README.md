# HomeHi

> 一个只属于你家的生活记录与日常安排空间。Self-hosted. No feed, no strangers, no ads.

[![License: MIT](https://img.shields.io/badge/license-MIT-2f6f4f)](LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-16.4-000)](https://nextjs.org)
[![Node.js](https://img.shields.io/badge/Node.js-22-3c873a)](https://nodejs.org)
[![Docker](https://img.shields.io/badge/Docker-ready-2496ed)](docker-compose.yml)

HomeHi 是一套可以部署在自己服务器或 NAS 上的家庭记录系统（目前只提供 AMD64 镜像）。它把「今天要做什么」和「我们记住了什么」放在同一个地方：日程、待办、照片、手记、家庭议题、物品清单、旅行打卡，都归在一个家庭空间里，数据存在你自己的磁盘上。

它不追求「社交」和「涨粉」：没有公开主页、没有推荐流、没有第三方统计脚本，也不要求把照片上传到任何人的云空间。一个实例服务一个家庭，成员由家庭管理员直接创建，不需要邀请码、不需要注册入口。家庭成员加入后可以共同查看和维护家庭内容。

文档：[用户指南](docs/user-guide/README.md) · [部署指南](docs/deployment/README.md) · [常见问题](docs/user-guide/faq.md) · [开源发布验收清单](docs/open-source-acceptance.md)

---

## 目录

- [这是什么](#这是什么)
- [功能](#功能)
- [设计原则](#设计原则)
- [技术栈](#技术栈)
- [快速开始](#快速开始)
- [配置](#配置)
- [部署](#部署)
- [数据、权限与备份](#数据权限与备份)
- [媒体处理](#媒体处理)
- [重复规则与提醒](#重复规则与提醒)
- [目录结构](#目录结构)
- [常用脚本](#常用脚本)
- [测试与代码质量](#测试与代码质量)
- [已知边界](#已知边界)
- [参与贡献](#参与贡献)
- [License](#license)

## 这是什么

大多数家庭工具是「给所有人用的」：注册、加好友、公开分享、时间线推荐。HomeHi 的假设相反——你们家的日子只对你们家有价值，也只需要你们家看到。

因此它是一个**单家庭、自托管、家庭成员共同维护**的应用：

- **数据归你**：SQLite 数据库 + 本地媒体目录（或你自己的 OSS Bucket），`npm run backup` 一条命令生成可校验的备份；完整导出默认关闭，需要时由家庭管理员显式开启。
- **家庭内部共享**：家庭是内容访问边界，成员之间不再设置 PRIVATE 私有隔离；媒体文件通过带鉴权的接口读取，不会公开到互联网或静态目录。
- **长期可读**：没有会员等级、没有云服务依赖，十年后照着 README 仍能把它跑起来。

## 功能

### 记录

| 模块 | 说明 |
| --- | --- |
| 时光 | 瞬间、手记、回顾、日常四种类型，按时间倒序，支持标签、关联家人、可见范围 |
| 照片与相册 | 拖拽上传、EXIF 拍摄时间、相册整理、原图保留，列表走缩略图 |
| 视频 | 自动转码为 H.264 MP4 并生成封面，原文件仍可下载 |
| 那年今天 | 自动找出往年同一天的内容，出现在今日页 |

### 安排

| 模块 | 说明 |
| --- | --- |
| 今日 | 当天日程与待办、接下来几天、最近的生活，一屏看到今天要做什么 |
| 日历 | 月视图、日程与全天事件、公历与农历（可选） |
| 重复日程 | 每天 / 每周 / 每月 / 每年，可设间隔与结束日期 |
| 待办 | 截止时间、优先级、负责人、完成记录 |
| 提醒 | 日程和待办按「提前 N 分钟」生成通知；配置 SMTP 后由 worker 发送邮件 |
| 生日 | 家人、好友与宠物的公历/农历生日提醒 |

### 家人与家庭

| 模块 | 说明 |
| --- | --- |
| 成员与好友 | 家人、好友、宠物档案，头像、生日、关联账号；记录时可选相关成员 |
| 家庭议题 | 需要一起决定的事：想法、意见、链接、附件、相关日期与待办 |
| 物品与资产 | 家里有什么、放在哪、保修到什么时候、值多少钱 |
| 搜索 | 跨瞬间、照片、日程、待办、成员、物品、标签搜索 |

### 旅行

| 模块 | 说明 |
| --- | --- |
| 主题打卡 / 单次旅行 | 长期主题（如「全国博物馆」）或一次性行程 |
| 内置模板 | 全国博物馆、山西古建筑、四大石窟、名山、湖泊、地标，共 6 套，附默认封面与地点清单 |
| 地点 | 高德 Web 服务 API 联想选点并保存坐标；未配置 Key 时直接手填 |
| 打卡 | 每个地点记录到访时间、感受、照片，进度按地点统计 |
| 链接 | 支持攻略网页、微信小程序链接与分享文案；小程序链接以「复制」方式打开 |

### 系统

- **导出**：默认关闭（`DATA_EXPORT_ENABLED=false`）。开启后仅家庭管理员可下载 ZIP（`homehi-data.json` + 原图/视频 + 议题附件），每次导出记入审计日志。
- **回收站**：删除的内容保留，恢复或彻底删除都由你决定。
- **存储后端**：本地目录或阿里云 OSS，可随时切换，历史文件按上传时的后端读取。
- **外观**：温暖编辑、孟菲斯、波普艺术、粘土拟态、瑞士编辑 5 种视觉风格；浅色、深色和跟随系统独立设置，并同步到账号。
- **PWA**：可添加到手机主屏幕，像 App 一样打开。
- **首次初始化**：访问 `/setup` 创建家庭空间与管理员账号，之后关闭注册入口。

## 设计原则

1. **家庭是权限边界。** 每个内容查询和写操作都以 `householdId` 为边界；成员之间共享内容，不存在跨家庭的数据路径。
2. **私有是默认值。** 内容默认家庭可见，也可以设为仅自己；列表、详情、搜索、API 都执行同一套可见性判断。
3. **媒体不裸露在静态目录。** `/api/media/*` 校验登录状态与资源权限后才返回文件；缩略图失败时回落到原文件，而不是让照片不可看。
4. **不做无意义的功能。** 没有统计卡片、没有排行榜、没有「活跃度」；首页只回答两个问题：今天要做什么、最近发生了什么。
5. **数据可带走。** 结构化的 JSON、原始媒体文件、可执行的备份脚本，缺一不可。

## 技术栈

- **框架**：Next.js 16（App Router、React Server Components、Server Actions）
- **UI**：React 19 + Tailwind CSS 4，图标使用 lucide-react
- **数据**：Prisma 6 + SQLite，迁移随仓库提交
- **认证**：邮箱 + 密码（bcrypt），JWT 会话存于 HttpOnly Cookie，有效期 30 天；支持通过注册邮箱发送一次性密码重置链接
- **媒体**：sharp 生成 WebP 变体，ffmpeg 转码视频并抽帧
- **存储**：本地文件系统或阿里云 OSS
- **后台任务**：独立 `worker` 进程（提醒投递、媒体补处理）
- **测试**：Vitest；类型检查：`tsc --noEmit`

```mermaid
flowchart LR
  B["浏览器 / PWA"] --> N["Next.js<br/>RSC · Server Actions"]
  N --> PR["Prisma"]
  PR --> DB[("SQLite<br/>data/homehi.db")]
  N --> ST["存储层<br/>本地目录 / 阿里云 OSS"]
  W["worker 进程"] --> PR
  W --> ST
  W --> SMTP["SMTP 邮件"]
  N -. "可选：地点联想" .-> AMAP["高德 Web 服务 API"]
```

Web 与 worker 共享同一个数据库和存储目录。web 负责页面与上传，worker 负责定时提醒和补齐媒体变体；只跑 web 也能用，但提醒不会发出、批量转码不会进行。

## 快速开始

### Docker（推荐，仅 AMD64）

```bash
uname -m                      # 必须是 x86_64 或 amd64；ARM64 不受支持
git clone https://github.com/zlcxk/HomeHi.git
cd HomeHi
# 在 deploy.sh 中填入项目负责人提供的 ACR 只读拉取凭证
bash deploy.sh
```

打开 `http://localhost:3000`，按提示在 `/setup` 建立家庭空间。脚本会自动生成 `.env` 和随机 `AUTH_SECRET`，首次启动会自动执行数据库迁移。

`docker-compose.yml` 启动两个容器（web + worker），使用 `HOMEHI_VERSION` 指定的 ACR 镜像，共享 `./data`、`./storage` 与 `./backups`；`.env` 里的变量会同时注入两者。NAS 上不构建镜像。

### 本地开发

推荐 Node.js 22（与 Docker 镜像一致）。视频转码需要 ffmpeg（系统安装，或依赖 `ffmpeg-static` 的自动回退）。

```bash
npm install
cp .env.example .env        # 修改 AUTH_SECRET
npm run dev:all             # 同时启动 web 与 worker
# 只要页面：npm run dev
```

数据库默认位于 `data/homehi.db`，`npm run dev` 会先执行 `prisma migrate deploy`。

### 第一次使用

1. `/setup` 创建家庭空间、管理员账号和时区。
2. 在「设置 → 家庭」添加成员（由管理员直接创建账号，成员登录后可改密码）。
3. 可选：在「设置 → 数据」载入示例数据，熟悉后再一键清空。
4. 可选：在「设置 → 邮件」配置 SMTP 并发送测试邮件，提醒才会真正发出。

## 配置

配置集中在 `.env`（参考 [`.env.example`](.env.example)）。除 `AUTH_SECRET` 外都有可用默认值。

| 变量 | 必填 | 默认 | 说明 |
| --- | --- | --- | --- |
| `AUTH_SECRET` | **是** | — | 会话签名密钥，至少 32 字符 |
| `DATABASE_URL` | 否 | `file:../data/homehi.db` | SQLite 路径，相对 `prisma/schema.prisma` |
| `NEXT_PUBLIC_APP_URL` | 否 | `http://localhost:3000` | 邮件和绝对链接使用的公开地址 |
| `HOMEHI_VERSION` | 否 | `latest` | Docker 镜像标签；`deploy.sh` / `update.sh` 会写回 `.env`，web 与 worker 共用 |
| `DEFAULT_TIMEZONE` | 否 | `Asia/Shanghai` | 新空间默认时区（IANA 名称） |
| `COOKIE_SECURE` | 否 | 自动 | 留空时依据 `x-forwarded-proto` 判断，全站 HTTPS 可设 `true` |
| `STORAGE_DRIVER` | 否 | `local` | `local` 或 `oss`；也可在「设置 → 存储」中修改 |
| `STORAGE_DIR` | 否 | `./storage` | 本地媒体目录，Docker 内为 `/app/storage` |
| `MAX_UPLOAD_MB` | 否 | `100` | 单个文件上传上限 |
| `OSS_REGION` / `OSS_BUCKET` / `OSS_ACCESS_KEY_ID` / `OSS_ACCESS_KEY_SECRET` / `OSS_ENDPOINT` / `OSS_PREFIX` | 否 | — | 使用 OSS 时填写 |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` / `SMTP_USER` / `SMTP_PASSWORD` / `SMTP_FROM` | 否 | — | 留空则通知显示「未配置」 |
| `AMAP_API_KEY` | 否 | — | 高德**Web 服务** Key（不是 JS API Key），仅服务端调用 |
| `AMAP_CITY` | 否 | 全国 | 限定地点联想城市，可填城市名或 adcode |
| `WORKER_POLL_SECONDS` | 否 | `30` | worker 轮询间隔 |
| `WORKER_REMINDER_HORIZON_DAYS` | 否 | `180` | 提前生成提醒的天数窗口 |
| `FFMPEG_PATH` | 否 | 自动探测 | 自定义 ffmpeg 路径 |
| `DATA_EXPORT_ENABLED` | 否 | `false` | 是否开启完整数据导出；关闭时前端入口隐藏，`/api/export` 也会拒绝 |
| `BACKUP_DIR` | 否 | `./backups` | `npm run backup` 的输出目录 |
| `BACKUP_KEEP` | 否 | `7` | 保留最近 N 份备份，更早的自动清理 |

> 使用阿里云 OSS 时，建议在 RAM 中为 HomeHi 单独创建子账号，只授予目标 Bucket 的读写权限并定期轮换密钥。AccessKey Secret 会以明文保存在数据库中，请限制数据库文件的访问权限。

## 部署

### 一键部署（NAS / Docker，仅 AMD64）

HomeHi 只发布 `linux/amd64` 镜像，位于阿里云 ACR：

- `registry.cn-hangzhou.aliyuncs.com/opxk-public/homehi-web`
- `registry.cn-hangzhou.aliyuncs.com/opxk-public/homehi-worker`

**不支持 ARM64。** 在 ARM 设备上运行会直接失败，部署脚本也会提前拒绝。

首次部署：

```bash
git clone https://github.com/zlcxk/HomeHi.git
cd HomeHi
# 按项目负责人提供的方式，在 deploy.sh 中填入 ACR 只读拉取凭证
bash deploy.sh              # 默认 latest；也可指定版本：bash deploy.sh 1.2.3
```

`deploy.sh` 依次完成：架构检查（`uname -m`）、Docker / Compose v2 检查、从 `.env.example` 生成 `.env` 并写入随机 `AUTH_SECRET`、创建 `data/ storage/ backups/`、登录 ACR、拉取 `HOMEHI_VERSION` 镜像、启动容器并等待 `GET /api/health`。

更新：

```bash
bash update.sh 1.2.3        # 固定到具体版本，并写回 .env
bash update.sh              # 沿用 .env 中的 HOMEHI_VERSION
bash update.sh latest       # 跟随 latest（不推荐长期使用）
```

- 数据卷：`./data`（SQLite）、`./storage`（本地媒体）、`./backups`（备份）。升级前建议先执行 `docker compose exec worker npm run backup`。
- 镜像版本：`docker-compose.yml` 使用 `${HOMEHI_VERSION}`，web 与 worker 始终同版本。
- 本机不构建镜像。`Dockerfile` 仅供项目维护者构建并推送 ACR，或在没有镜像的环境自行构建。
- 健康检查：`GET /api/health`。
- 反向代理：把 `NEXT_PUBLIC_APP_URL` 设为公开域名，并确保代理传递 `X-Forwarded-Proto`（HTTPS 时 `COOKIE_SECURE` 会自动启用）。

> 安全提醒：ACR 只读凭证按方案以明文保存在 `deploy.sh` 中，不要提交到公开仓库、复制到 issue 或截图，部署后建议 `chmod 700 deploy.sh update.sh`。泄露后请立即在 ACR 轮换。

### 不走 Docker

```bash
npm ci
npm run build
npm run start        # web，包含迁移
npm run worker:prod  # 另开进程
```

生产环境必须让 worker 常驻，否则提醒不会发出、批量媒体处理不会进行。进程管理交给 systemd、supervisor 或进程管理器即可。

## 数据、权限与备份

### 家庭访问边界

- 家庭成员共享家庭记录、日程、待办、媒体、档案、议题、资产和旅行；内容访问只由 `householdId` 隔离。
- `createdBy`、`uploadedBy` 用于显示创建者和追溯，不再限制同一家庭成员查看或共同维护内容。
- 媒体接口 `/api/media/[id]/{thumb,display,playback,file}` 仍要求登录并校验家庭归属；媒体不会通过静态资源公开到互联网。
- OWNER 只负责成员管理、家庭配置和系统级设置。历史 PRIVATE 内容在 2.0 迁移后会转为家庭共享，详见 [升级说明](docs/homehi-2.0-upgrade.md)。

### 导出与备份

| 方式 | 用途 |
| --- | --- |
| 设置 → 数据 → 导出 | **默认关闭**（`DATA_EXPORT_ENABLED=false`）。开启后仅家庭管理员可用，下载 `homehi-export-YYYY-MM-DD.zip`：`homehi-data.json`（完整结构化数据）、`media/`（原图与视频）、`topics/`（议题附件）。每次导出都会写入 `AuditLog` |
| `npm run backup` | 用 `VACUUM INTO` 生成一致性数据库快照，并复制本地媒体到 `backups/homehi-<时间戳>/`。快照失败直接中止，不会退化成不安全的热复制；默认保留最近 7 份 |
| `npm run restore -- <备份目录> --force` | 先停 web / worker，再恢复数据库与本地媒体。当前数据会重命名为 `*.before-restore-*`，确认无误后再删除 |
| 存储后端快照 | 使用 OSS 时，媒体请依赖 OSS 的版本控制或跨区域复制 |

导出的 ZIP 不落在 `public/` 或任何静态目录，只通过鉴权接口实时打包；关闭开关时接口返回 403。备份包含数据库和本地媒体，使用 OSS 时媒体不在备份内，需要单独保护 Bucket。建议在 cron 中每天执行一次备份，并把备份目录同步到另一块磁盘或对象存储。

## 媒体处理

上传响应立即返回，尺寸变体随后补齐：图片缩略图由 web 在后台生成，预览图在首次访问 `/api/media/[id]/display` 时生成；视频先由客户端抽取多个时间点并选最亮的一帧作封面，服务端会拒绝黑屏封面，缺失或旧版封面由 worker 重新抽帧（跳过开头和结尾，自动避开黑场），播放版由 worker 转码，失败的变体由 worker 定期重试。生成规则：

| 类型 | 规格 |
| --- | --- |
| 列表缩略图 | 长边 480px，WebP，质量 80 |
| 详情预览图 | 长边 960px，WebP，质量 80 |
| 视频封面 | 长边 720px，WebP |
| 视频播放版 | H.264 / AAC MP4，长边不超过 1280px |

- 原文件始终保留，`/api/media/[id]/file` 提供原图/原视频下载。
- 缩略图或转码失败时，页面回落到原文件，**不会因为处理失败导致媒体无法查看或下载**。
- 缩略图版本号（`THUMB_VERSION`）变更后，旧图会在下次读取或 worker 巡检时按新规格重建，不需要重新上传；视频封面使用独立的 `VIDEO_COVER_VERSION`，升级后旧封面会自动重做。
- 历史数据可批量补齐：

```bash
npm run media:backfill -- --type=all --retry-failed
npm run media:backfill -- --type=video --limit=20
```

## 重复规则与提醒

- 重复日程支持 `NONE / DAILY / WEEKLY / MONTHLY / YEARLY`，可设置间隔与结束日期；系统按家庭时区展开具体发生时间，夏令时跳变不会漂移。
- 提醒规则保存「提前多少分钟」的数组，日程或待办变化时重新计算。
- worker 每 30 秒轮询到期通知，最多尝试 5 次，重试间隔为 5 / 15 / 45 / 120 分钟；超过上限标记为失败，可在通知页查看。
- 未配置 SMTP 时，通知会明确显示「未配置」，而不是静默失败。

## 目录结构

```
app/
  (app)/            登录后的主界面：today、timeline、calendar、photos、tasks、
                    topics、assets、profiles、travel、settings、search、trash …
  (focus)/          专注编辑页：compose/*、*/edit
  api/              media、entries、export、geo（高德联想）、health、topic-attachments
  login/ setup/     登录与首次初始化
components/         界面组件（entries、pickers、travel、photos …）
lib/                领域逻辑：auth、access、media、video、recurrence、reminders、
                    travel、amap、storage、validation …
prisma/             schema、迁移、种子入口
scripts/            worker、backfill、backup、seed、ensure-dirs
tests/              Vitest 单元测试
docs/               产品评审记录与功能说明
public/travel/      内置旅行主题封面
```

## 常用脚本

| 命令 | 说明 |
| --- | --- |
| `npm run dev` / `npm run dev:all` | 开发服务器 / 同时启动 worker |
| `npm run build` / `npm run start` | 生产构建 / 生产启动（含迁移） |
| `npm run worker` / `npm run worker:prod` | 开发 / 生产运行 worker |
| `npm run media:backfill` | 补齐缺失或过期的媒体变体 |
| `npm run backup` | 备份数据库与本地媒体（一致性快照 + 保留策略） |
| `npm run restore -- <目录> --force` | 从备份恢复数据库与本地媒体 |
| `npm run db:migrate` / `db:deploy` / `db:studio` / `db:reset` | 迁移与数据库工具 |
| `npm run seed` | 载入示例数据 |
| `npm test` / `npm run test:watch` | 单元测试 |
| `npm run typecheck` | TypeScript 类型检查 |

## 测试与代码质量

```bash
npm run typecheck && npm test
```

测试覆盖链接规范化（含小程序链接与危险协议拦截）、坐标解析、重复规则、日期与农历、媒体路径、旅行模板完整性等纯逻辑部分。改动数据层或权限逻辑时，请先跑通类型检查与测试。

## 已知边界

- **仅 AMD64。** 官方镜像只构建 `linux/amd64`；ARM64（包括多数 ARM NAS 和树莓派）不受支持，`deploy.sh` 会直接拒绝。
- **一个实例 = 一个家庭。** 初始化后不再开放注册，成员由管理员创建；多家庭部署需要多个实例。
- **SQLite + 单节点。** 适合家庭规模（几个成员、几万张照片）。不支持多实例水平扩展；大规模场景请自行替换为 PostgreSQL。
- **提醒依赖 worker 与 SMTP。** 没有常驻 worker 或没有配置邮件，提醒不会送达；目前没有站内推送或第三方推送通道。
- **视频转码需要 ffmpeg。** 缺失时视频仍可上传与播放原文件，但没有封面与压缩版。
- **没有原生 App。** 以 PWA 方式安装到主屏幕；iOS 的部分后台能力受系统限制。

## 参与贡献

欢迎 issue 和 pull request。开发环境、测试要求、提交范围和敏感信息规范见 [CONTRIBUTING.md](CONTRIBUTING.md)。

发现安全问题请不要公开提交 issue，通过 GitHub 私下联系维护者 [@zlcxk](https://github.com/zlcxk)。

## License

[MIT](LICENSE) © HomeHi contributors

可自由使用、修改和分发，包括商业用途；请保留版权声明。项目包含的第三方组件、字体和 Docker 镜像中的系统软件按各自的许可证分发，详见 [NOTICE](NOTICE) 和 [app/fonts/OFL.txt](app/fonts/OFL.txt)。
