# GIF of Piggy 上架进度清单

更新日期：2026-12-25 ｜ 当前版本：0.8.0（GitHub Release 已建，Edge 商店提交待补发）｜ 状态：**已上架 Microsoft Edge 加载项商店；v0.8.0 的 GitHub 侧发布（tag/Release/打包）已通过 GitHub Actions 自动化流程完成，Edge 商店提交这一步因 secrets 读取异常失败，待修复后重新提交**（2026-12-25）｜ 商店页：https://microsoftedge.microsoft.com/addons/detail/fbjcfkfheejellmpjeimkieanadkgkfe （Store ID `0RDCKBZJ5THK`）｜ 产品名：**GIF of Piggy**（2026-12-24 由 GIF Hunter 更名，文件名前缀 `GIFOfPiggy`）

> ℹ️ **v0.8.0 本次更新内容**（原计划 0.7.0，因 workflow 的 `--bump minor` 在远程已是 0.7.0 的基础上又自动升了一次，最终定格为 0.8.0，内容不变）：① 隐私政策链接迁移到合并后的单仓库地址（`https://monsterscoming.github.io/gif-of-piggy/privacy/`）；② 新增「自由裁剪」工具（截图编辑器 + GIF 编辑器均支持，手机相册式交互）。两项合并为一次提交，减少审核次数。提交方式：GitHub Actions `Release` workflow 一键完成"升版本号 → 打包 → git 提交推送 → 建 GitHub Release → 调 Edge Publish API 上传并提交审核"全流程（这是该自动化流程第一次在真实正式提交上使用，GitHub 侧步骤全部成功，仅 Edge Publish API 一步失败）。
>
> ⚠️ **待办**：① 修复 `EDGE_CLIENT_ID`/`EDGE_API_KEY`/`EDGE_PRODUCT_ID` 三个 repo secrets 读取为空的问题（已确认是空字符串被当作 secret 内容写入，而非 secrets 不存在），重新正确写入后用 `store/release.py --publish-only` 补上 Edge 商店提交这一步；② 审核通过、商店页确认已显示 v0.8.0 后，再执行历史遗留的"删除两个旧 GitHub 仓库"操作（`gif-of-piggy-privacy`、`gif-of-piggy-icon`）；③ 商店截图/宣传素材暂未更新为裁剪功能的新界面，非阻塞项，有空再补。

---

## 一、已经准备好的（可直接用）

| 项目 | 位置 | 状态 |
|---|---|---|
| 隐私政策（文字源稿，中英双语） | `store/privacy-policy.md` | ✅ 已写好 |
| 隐私政策（网页版，自包含无外部资源） | `docs/privacy/index.html` | ✅ 已写好 |
| 隐私政策在线地址（GitHub Pages） | https://monsterscoming.github.io/gif-of-piggy/privacy/ | ✅ **已上线，HTTP 200** |
| 问题反馈入口（GitHub Issues） | https://github.com/monsterscoming/gif-of-piggy/issues | ✅ 用主仓库的 Issues |
| 商店文案：简短描述 / 详细描述（中英） | `store/store-listing.md` 第二、三节 | ✅ 已写好 |
| 权限理由（7 项，中英双语） | `store/store-listing.md` 第五节 | ✅ 已写好 |
| 单一用途声明 / 远程代码声明 | `store/store-listing.md` 第四节、第六节 | ✅ 已写好 |
| 数据披露问卷答案（收集？出售？远程代码？） | `store/store-listing.md` 第六节 | ✅ 已写好 |
| 打包脚本 | `store/pack.py` | ✅ 已写好并跑通 |
| 待上传的 zip 包 | `dist/gif-of-piggy-v0.6.1.zip`（59 个文件，291.4 KB，含 `_locales`） | ✅ 已生成 |
| GitHub 仓库（扩展源码，公开） | https://github.com/monsterscoming/gif-of-piggy | ✅ 已推送 v0.6.1；最新 Release 附带 `gif-of-piggy-v0.6.1.zip`：https://github.com/monsterscoming/gif-of-piggy/releases/tag/v0.6.1 |
| 正式图标（像素风小猪，用户提供） | `icons/icon16…256.png`（11 档尺寸），256 源稿 `store/icon-256.png` | ✅ 已按最近邻由 256 源稿生成 16/20/24/28/32/40/48/64/96/128/256 共 11 档并在 manifest 登记（原占位图弃用） |
| 图标全套源文件（SVG、暗色版、v2/v3 归档、生成脚本、spec） | `design/icon/`（https://github.com/monsterscoming/gif-of-piggy/tree/main/design/icon ） | ✅ 已并入主仓库（原 `gif-of-piggy-icon` 独立仓库待删） |
| 界面中英文切换（设置页 → 常规 → 界面语言） | `lib/i18n.js` + 各页面 `data-i18n` | ✅ 已实现并实测（中/英初始渲染 + 设置页切换实时生效） |
| 设置页打赏入口（微信 / 支付宝收款码） | `settings/settings.html` + `assets/donate/` | ✅ 已实现；✅ 真实收款码已替换（由你的两张海报裁剪：wechat 507×507、alipay 713×713） |
| 名称 / 商标检索（已完成，现名通过） | `store/name-check.md` | ✅ 现名 **GIF of Piggy**：两店无同名 + USPTO 无同名/近似商标；原名 GIF Hunter 因同名美国注册商标已弃用 |
| 商店截图（4 张，1280×800，像素风新版 UI） | `store/screenshots/`：`01-longshot-editor.png`、`02-popup-panel.png`、`03-gif-editor.png`、`04-settings.png` | ✅ 已生成（无头 Edge + mock chrome API 打开真实页面渲染截图，详见第二节第 2 条） |
| 整体 UI 像素风改版（popup / 设置页 / 两个编辑器） | `lib/theme.css`、`assets/icons/*.svg`、`lib/fonts/Silkscreen-*.woff2` | ✅ 已完成：统一取色于正式图标（`#2b2128` `#ffc9d4` `#f28c93`）、2px 实线描边 + 硬投影像素风格、自绘 20 枚线性像素图标替换全部 emoji/纯文字按钮、品牌字样改用本地打包的 Silkscreen 像素字体（仅作用于拉丁字符，中文自动走原字体不受影响）、顺带修复设置页统计卡片"0 成功0 失败"缺分隔符的小 bug |

### 名称检索结论（2026-12-24，完整报告见 `store/name-check.md`）

- **现名 `GIF of Piggy`（已确定）**：Chrome Web Store 搜索 `gif of piggy` 返回 "No search results"；Edge Add-ons 13 条均为无关结果（Peppa Pig / Guinea Pig 壁纸、GIF Maker、GIF Blocker 等），无同名；USPTO 按 `gif of piggy`、`gifofpiggy`、`piggy`+`gif` 检索均为 0 条，未发现相同或近似商标；通用网页检索未发现同名软件。
- **原名 `GIF Hunter`（已弃用）**：两店同样无同名扩展，但 USPTO 查出有效注册商标 **`GIFHUNTER`**（注册号 6906261，第 20 类家具/家纺，权利人深圳公司），与原名仅差一个空格，故决定改名；旧检索记录保留在 `store/name-check.md` 第二部分备查。
- **命名约定**：扩展显示名 / 商店名 `GIF of Piggy`；默认文件名前缀 `GIFOfPiggy`（设置页可改）；本地目录名仍为 `gif-hunter/`（仅内部路径，不影响用户）。
- **未完成项（低风险，可手工复核）**：中国商标网 https://sbj.cnipa.gov.cn/ 查 `GIF of Piggy`（重点第 9 / 42 类）；TMview / WIPO 因网络与人机验证未能自动查。

### 隐私政策维护说明

- 在线页面 = 主仓库 `docs/privacy/index.html`（GitHub Pages 源 = `main` 分支 `/docs` 目录），改这里的文件即可，Pages 约 1 分钟自动重建；地址 https://monsterscoming.github.io/gif-of-piggy/privacy/ 。旧地址 `monsterscoming.github.io/gif-of-piggy-privacy/` 暂时做了跳转页，待 Partner Center 里的隐私政策链接更新后即可删除旧仓库。
- 联系入口目前用的是 **GitHub Issues**：https://github.com/monsterscoming/gif-of-piggy/issues （你的 GitHub 资料里没有公开邮箱，所以没有写邮箱）。
- 如果以后想换成联系邮箱：同时改 `store/privacy-policy.md`、`docs/privacy/index.html` 两处。

> ⚠️ **仓库合并后的两件待办（用户操作）**
> 1. Partner Center → GIF of Piggy → **Privacy** 页 → Privacy policy URL 改为 `https://monsterscoming.github.io/gif-of-piggy/privacy/`（旧地址目前有跳转页兜底）→ 保存并 Publish。
> 2. 上一步生效后，删除两个旧仓库：GitHub → `monsterscoming/gif-of-piggy-privacy` → Settings → Danger Zone → Delete this repository；`monsterscoming/gif-of-piggy-icon` 同样操作。（本机 token 没有 delete_repo 权限，需网页手动删）

---

## 二、还需要你补充的（按优先级）

### 1. 正式图标与打赏收款码（已完成）

- **正式图标（已完成）**：已用你提供的 `gif-of-piggy-256.png`（256×256 像素风小猪，16×16 像素格）生成 `icons/icon{16,20,24,28,32,40,48,64,96,128,256}.png` 共 11 档尺寸（全部最近邻、无插值色），并在 `manifest.json` 的 `icons` 与 `action.default_icon` 中全部登记——对应 100% / 125% / 150% / 175% / 200% 等屏幕缩放，浏览器可直接取到等大图标，不再缩放采样导致发糊。256 源稿留档在 `store/icon-256.png`。
- **打赏收款码（已完成）**：已用你提供的两张收款海报裁剪出二维码本体，替换 `assets/donate/wechat.png`（507×507）与 `assets/donate/alipay.png`（713×713），只保留二维码与白边，不含海报文字与昵称。
- 以后若换图标：用新 256 源稿按最近邻生成上述 11 档尺寸覆盖 `icons/`，再执行 `python store/pack.py` 重新打包即可。

> **关于「Store listing 里加不了中文」**：2026-12-24 已修复——根因是旧包（0.6.0）没有 `_locales`，Partner Center 只能从安装包里识别出 English (United States)。0.6.1 起 `manifest.json` 带 `default_locale: "en"` + `_locales/en` / `_locales/zh_CN` 的 `ext_name` / `ext_description`，上传新包后 Store listing 会出现中文（简体）语言行。

### 2. 商店截图（已完成）

4 张，均为 **1280×800** PNG，已按 4 个场景用 v0.6 像素风新版界面自动生成（无头 Edge 打开真实扩展页面渲染截图，mock 了 `chrome.*` 与示例内容）：

| 序号 | 文件 | 画面 | 展示要点 |
|---|---|---|---|
| 1 | `store/screenshots/01-longshot-editor.png` | 长截图编辑器：一篇长文网页 + 红色箭头指向"投稿 & 报错"提示框 + 马赛克遮挡邮箱/微信号 | 整页长图 + 标注/马赛克能力 |
| 2 | `store/screenshots/02-popup-panel.png` | popup 面板（真实渲染内嵌于品牌背景）：长截图 / 录制 GIF 两个按钮 + 快捷键小字 + 档位下拉 + 左侧卖点文案 | 入口简单直接 |
| 3 | `store/screenshots/03-gif-editor.png` | GIF 编辑器：12 帧时间轴缩略图 + 预览画面选中已有矩形标注（蓝色虚线框 + 手柄）+ 右侧面板滚到导出区（预计大小 + 导出按钮） | 可选中、移动、缩放、改属性 + 导出 |
| 4 | `store/screenshots/04-settings.png` | 设置页（滚动到录制/命名与体积/快捷键/本地统计）：默认档位、文件名前缀、体积预警、快捷键、本地统计（12 成功·1 失败 / 8 成功·0 失败 / 平均 GIF 1.11 MB / 平均 WebM 742 KB） | 本地可控、无云端 |

- 都来自真实运行画面（演示网页内容为示例素材，非虚构功能）；`store/screenshots/` 会被 `pack.py` 自动排除，不会打进扩展包。
- 如需换成你自己录制的画面，直接覆盖同名文件即可（记得保持 1280×800）。
- **宣传磁贴（已完成）**：`store/promo/` 下 4 张——小磁贴 440×280（`promo-small-440x280-zh.png` / `-en.png`）、大磁贴 1400×560（`promo-large-1400x560-zh.png` / `-en.png`），中文版给中文详情页用、英文版给 English 详情页用。
- **商店 Logo**：`store/store-logo-300.png`（300×300 透明底，16×16 像素格 × 18px 重新生成，Partner Center → Store listing → 扩展徽标 上传此文件；也可用 `store/icon-256.png`）。
- **搜索词建议**（每语言最多 7 个）：英文 `screenshot` `long screenshot` `full page screenshot` `gif recorder` `screen recorder` `gif maker` `webm`；中文 `截图` `长截图` `网页长截图` `GIF 录制` `录屏` `GIF 制作` `标注`。

### 3. 注册开发者账号（必须）

- **Edge 加载项商店（主目标）**：用微软账号登录 Microsoft Partner Center，按官网指引完成开发者注册，再进入「Edge 扩展」创建提交。注册费与认证要求以官网当期说明为准。
- **Chrome 网上应用店（可选，想双平台再做）**：Google 开发者账号一次性 $5 注册费，入口 https://chrome.google.com/webstore/devconsole 。

### 4. 提交审核（必须）

Edge 提交流程：

1. Partner Center → Edge 扩展 → 新建提交 → 上传 `dist/gif-of-piggy-v0.6.1.zip`（**必须 0.6.1 及以上**：旧包没有 `_locales`，商店识别不到简体中文语言，无法添加中文详情页）。
2. 商店列表信息（名称、简短描述、详细描述、分类、语言）按 `store/store-listing.md` 第一至三节粘贴。
3. 截图用第 2 步准备的素材，图标用替换后的正式图标。
4. 隐私政策链接填：`https://monsterscoming.github.io/gif-of-piggy/privacy/`
5. 权限理由逐项粘贴 `store/store-listing.md` 第五节（7 个权限：`activeTab` `scripting` `tabCapture` `offscreen` `downloads` `storage` `clipboardWrite`）。
6. 数据披露问卷按第六节：全部选「不收集 / 否」，远程代码选「否」。
7. 单一用途说明粘贴第四节。
8. 提交后等待审核（周期以商店反馈为准，通常几个工作日到两周）。被拒时按邮件指出的条款改文案或代码，不要重复提交同一份材料。

Chrome 提交流程类似：Developer Dashboard → New item → 上传同一个 zip → 填 Store listing / Privacy practices / Distribution。

### 5. 可选项

- **manifest 描述语言**：已由 `_locales/en` 与 `_locales/zh_CN` 本地化（manifest 里 `name`/`description` 用 `__MSG_ext_name__` / `__MSG_ext_description__` 占位符），改简短描述时改对应 `messages.json` 再重打包即可。
- **截图编辑器与 GIF 编辑器能力对齐**（非上架阻塞）：目前只有 GIF 编辑器支持「选中已有标注移动 / 缩放 / 改属性」，截图编辑器暂未覆盖；文案已在 `store-listing.md` 中避免夸大。

---

## 三、提审前 30 秒自检

- [x] `icons/` 已是正式图标（像素风小猪：256 源稿 → 16/48/128 最近邻生成）
- [x] `assets/donate/wechat.png` 与 `assets/donate/alipay.png` 已换成真实收款码（由提供海报裁剪）
- [ ] 设置页切换到 English / 简体中文后，popup、设置页、两个编辑器文案都正确
- [x] 已运行 `python store/pack.py`，`dist/gif-of-piggy-v0.6.1.zip` 为最新
- [ ] 在浏览器里打开 https://monsterscoming.github.io/gif-of-piggy/privacy/ ，中英文都能正常显示
- [ ] 商店文案中没有「最」「第一」「唯一」等绝对化用语
- [x] 商店截图 4 张已准备（`store/screenshots/`，1280×800，v0.6 像素风界面）
- [ ] 提交页面的权限理由 7 项都填了
- [ ] 数据披露全部为「不收集 / 否」

---

## 四、已上架与后续版本更新流程

**已上架**：v0.6.1（2026-12-25 确认），商店页 2 种语言（English / 简体中文）。

每次更新按下面走（**手动上传流程**，推荐先用这个）：

1. 改代码 → 本地 `edge://extensions` 加载「解压缩的扩展」自测。
2. 改 `manifest.json` 的 `version`（如 `0.6.1` → `0.6.2`，必须是比已上架版本更高的新号，不能重复用）。
3. （可选）更新 `store/store-listing.md` 的说明/版本记录；如有新功能，重拍 `store/screenshots/` 并到 Partner Center 更新对应语言的 Store listing。
4. `python store/pack.py` → 生成 `dist/gif-of-piggy-v0.6.2.zip`（记得删旧 zip 或上传时选对新文件）。
5. 本地自测 zip：解压后在 `edge://extensions` 加载，确认能用、无报错。
6. （推荐）`git add -A && git commit && git push`，并建新的 GitHub Release（tag 如 v0.6.2，上传 zip）。
7. Partner Center → Edge 扩展 → 选中 GIF of Piggy → 左侧 **Packages（包）** → 上传新 zip，等到包校验通过。
8. 左侧 **Submit your extension**：认证说明可写本次更新要点（英文，如 "v0.6.2: bug fixes and stability improvements"）；若没改隐私/权限，Privacy 页沿用即可。
9. 右上角 **Publish** → 状态变 In review → 审核通过后变 **In the store**，已安装用户会自动收到更新（浏览器会定期检查，最长约 24–48 小时推全量）。

**注意**：
- 任何新增权限 / 涉及数据处理的改动，要同步改 Privacy 页的权限理由与隐私政策（GitHub 上的隐私页），审核会更久。
- 审核期间当前已上架版本仍在服务用户；想改正在审的内容要 **Cancel submission** 后重新 Publish（审核从头开始）。
- 改商店名是大操作（name 在 manifest 的 `_locales/*/messages.json` 里），非必须别动。
- 要加新商店语言：新增 `_locales/<locale>/messages.json` 后重新打包上传，Store listings 会出现该语言行。
- 想以后自动化：Partner Center 左侧 **Publish API** 开启并生成 Client ID + API Key（约 72 天过期），配合 Extension overview 里的 Product ID（GUID）调用 `https://api.addons.microsoftedge.microsoft.com/v1/products/{productID}/submissions/draft/package` 上传并发布；可接 GitHub Actions。

### 自动发布脚本：`store/release.py`（已写好，可直接用）

一条命令跑完「升版本号 → 打包 → git commit + tag + push → 调 Edge Update REST API 上传并发布」：

1. 在 Partner Center 获取 3 个值：**Publish API** 页的 `Client ID` 与新建的 `API key`（约 72 天过期）、Extension overview → Extension identity 的 `Product ID`（小写 GUID）。
2. 复制 `store/publish.env.example` 为 `store/publish.env`，把 3 个值填进去（该文件已 gitignore，不会被提交）。也可以直接用系统环境变量 `EDGE_CLIENT_ID` / `EDGE_API_KEY` / `EDGE_PRODUCT_ID`。
3. 发版：
   - `python store/release.py --notes "v0.6.2: bug fixes"` → 自动升 patch 版本（0.6.1→0.6.2）、打包、commit+tag+push、上传 zip、轮询校验、提交发布（状态变 In review）
   - `--bump minor` / `--bump major` 或 `--version 0.7.0` 指定版本；`--skip-git` 不碰 git；`--no-push` 只本地 commit；`--skip-edge` 只打包+git；`--dry-run` 只打印计划不改任何东西。
   - 提交后仍需等微软审核（In review → In the store），审核通过用户自动更新。
4. 说明：API 只能上传包 + 发布，不能改商店文案/截图等元数据（改这些仍去 Partner Center 网页）；首次创建产品也只能在网页做（已完成）。

### GitHub Actions 自动发布（工作流已配好）

- `.github/workflows/ci.yml`：每次 push 到 `main` 或开 PR 自动跑「manifest 校验 + 试打包 + Python/JS 语法检查」，有问题在 Actions 页面标红，当版本管理门禁用。
- `.github/workflows/release.yml`：在 GitHub 仓库页面 → **Actions** → 左侧 **Release** → **Run workflow** 填表单：
  - `bump`：`patch` / `minor` / `major`
  - `notes`：更新说明（同时作为 GitHub Release 说明与 Edge 认证 Notes）
  - `publish_to_edge`：勾选 = 同时上传并发布到 Edge 商店；取消 = 只升版本、打 tag、发 GitHub Release
  自动执行：升版本 → 打包 → commit + tag + push → 建 GitHub Release 并附 zip → 调 Edge API 上传/轮询/发布（提交后变 In review，之后等审核）。
- **首次使用前**在 GitHub 仓库 **Settings → Secrets and variables → Actions → New repository secret** 添加 3 个 secret（名字必须与下面一致）：
  - `EDGE_CLIENT_ID`
  - `EDGE_API_KEY`（约 72 天过期，过期后在这里更新即可）
  - `EDGE_PRODUCT_ID`
  三个值在 Partner Center 获取：Microsoft Edge 程序 → 左栏 **Publish API**（Client ID / API key，点 `Create API credentials`）；**Product ID** 在扩展的 Extension overview → Extension identity 里。
- 两种方式任选：本地 `python store/release.py --notes "..."`（需本地建 `store/publish.env`），或在 GitHub Actions 页面点 Run workflow（需配置上面 3 个 secret）。

---

## 五、文件索引

```
gif-hunter/
├── store/
│   ├── CHECKLIST.md          # 本文件
│   ├── privacy-policy.md     # 隐私政策文字源稿
│   ├── privacy-site/
│   │   └── index.html        # 隐私政策网页版（已同步到 GitHub）
│   ├── store-listing.md      # 商店文案 / 权限理由 / 问卷答案
│   ├── name-check.md         # 名称 / 商标检索报告（含结论与风险）
│   ├── pack.py               # 打包脚本
│   └── icon-256.png          # 图标 256×256 源稿（正式图标）
├── lib/
│   ├── theme.css             # 四页面共用的像素风设计令牌（色板/描边/阴影/图标映射）
│   └── fonts/                # 本地打包的 Silkscreen 像素字体（woff2 + OFL 许可证文本）
├── assets/
│   ├── icons/                # 自绘像素风线性图标（20 枚 SVG，CSS mask 方式引用）
│   └── donate/                # 打赏收款码（wechat.png / alipay.png）
└── dist/
    └── gif-of-piggy-v0.6.1.zip # 商店上传包（由 pack.py 生成）
```
