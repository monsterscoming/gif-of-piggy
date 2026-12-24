# GIF of Piggy 商店上架文案

本文件汇总提交 Microsoft Edge 加载项商店 / Chrome 网上应用店时需要填写的文字，可直接复制粘贴。中英文都已备好，按商店界面需要的语言取用。

---

## 一、基本信息

| 字段 | 中文 | English |
|---|---|---|
| 扩展名称 | GIF of Piggy | GIF of Piggy |
| 简短描述（manifest 已用，≤132 字符） | 一键整页长截图 + 网页操作录制为 GIF/WebM。零特权（不使用 debugger）、零上传、零网络请求。 | Full-page screenshots and tab recording to GIF/WebM. No debugger permission, no uploads, no network requests. |
| 建议分类（Edge） | 开发者工具 / 生产力 | Developer tools / Productivity |
| 建议分类（Chrome） | Developer Tools | Developer Tools |
| 支持页面 / 支持链接 | https://github.com/monsterscoming/gif-of-piggy-privacy/issues | 同左 |
| 隐私政策链接 | https://monsterscoming.github.io/gif-of-piggy-privacy/ | 同左 |
| 语言 | 简体中文、English | — |

> 商店的「简短描述」由 manifest.json 的 `description` 决定；当前 manifest 里是中文。如果面向国际用户，可以考虑把 manifest 的 description 改成英文，或保持中文（Edge 商店会展示 manifest 的 description）。提交前再确认一次。

---

## 二、详细描述（中文）

GIF of Piggy 是一款在浏览器里完成「整页长截图」和「网页操作录制为 GIF / WebM」的小工具。所有处理都在你的电脑本地完成：不上传、不联网、不申请 debugger 权限。

■ 整页长截图
· 一键滚动拼接整页：只截取当前标签页，自动处理粘性导航栏，输出完整长图
· 超长页面自动分段导出，避免单张图过大
· 截图编辑器：画笔、矩形、箭头、文字、马赛克（遮挡账号、密钥等敏感信息）
· 区域级撤销 / 重做，适合很长的页面
· 页面内缩放（按钮 / Ctrl+滚轮 / 快捷键），工具栏固定不动、不跟着缩放
· 下载前可修改文件名；支持「下载 PNG」或「复制到剪贴板」

■ 网页操作录制为 GIF / WebM
· 录制当前标签页：滚动、点击、输入等操作都会被记录下来
· 边录边编码 + 与上一帧相同的静止帧自动合并，30 秒自动停止
· 三档预设（小体积 / 标准 / 高质量）+ 自定义档位（长边上限 / 帧率 / 颜色数）
· 录制结束自动进入 GIF 编辑器：
  - 时间轴缩略图，支持单选、Shift 连选、Ctrl 多选；删除选中、仅留选中、恢复全部帧
  - 逐帧标注：画笔 / 矩形 / 箭头 / 文字 / 马赛克，可选「仅当前帧」或「应用到全部帧」
  - 选中已有标注（选择工具）后可直接拖动移动、拖角点或端点缩放、单独删除，并直接修改它的颜色、线宽与作用范围
  - 导出设置：GIF / WebM、尺寸挡位（原始 / 75% / 50% / 25% / 1280 / 960 / 720 / 480 / 自定义）、帧率、颜色数、循环方式、文件名
  - 导出前实时显示预计文件大小，超过预警阈值会标红提醒
  - 支持保存当前帧 PNG、下载原始 WebM
· 录制中工具栏图标显示 REC 标记，防止忘记停止

■ 轻量与隐私
· 不使用 debugger 权限，不申请 <all_urls> 全站访问权限
· 无任何网络请求、无统计埋点、无广告、无需登录
· 设置与本地统计只存在本机，可随时清空

■ 界面语言
· 界面支持简体中文 / English，可在设置页「常规 → 界面语言」随时切换（默认跟随浏览器语言）
· 弹窗、设置页、截图编辑器、GIF 编辑器全部文案同步切换

■ 打赏（完全免费）
· 本扩展完全免费，没有任何付费功能或功能限制
· 设置页提供可选的打赏入口（微信 / 支付宝收款码），完全自愿，不影响任何功能

■ 使用方式
1. 点击工具栏的 GIF of Piggy 图标
2. 点「长截图」或「录制 GIF」；也可用默认快捷键 Alt+Shift+S / Alt+Shift+R（可在浏览器扩展快捷键页修改）
3. 截图或录制结束后自动打开编辑器，编辑完成后导出

■ 说明
· 长截图目前只支持页面根滚动（文档整体滚动），暂不支持内嵌滚动容器、iframe 内容，超长页分段导出的多张图不进入编辑器
· 仅支持 http / https 页面（浏览器内置页、扩展商店页无法截取）
· 单次录制上限 30 秒

---

## 三、Detailed Description (English)

GIF of Piggy is a browser extension for full-page scrolling screenshots and recording activity in the current tab as GIF or WebM. Everything runs locally on your computer: no uploads, no network requests, and no debugger permission.

■ Full-page scrolling screenshot
· One-click scroll-and-stitch capture of the current tab, handling sticky navigation bars
· Very long pages are automatically split into multiple files to keep each image manageable
· Screenshot editor: pen, rectangle, arrow, text, and mosaic (to hide account names, keys, and other sensitive information)
· Region-level undo / redo, suitable for very tall pages
· In-page zoom (buttons / Ctrl+wheel / shortcuts) with a fixed toolbar that does not scale with the canvas
· Editable file name before saving; save as PNG or copy to clipboard

■ Tab activity recording to GIF / WebM
· Records the current tab: scrolling, clicks, typing, and other interactions are captured
· Encode-while-recording with duplicate static frames merged, automatic stop at 30 seconds
· Three presets (small / standard / high quality) plus a custom preset (long-edge limit / frame rate / color count)
· Opens the GIF editor automatically when recording stops:
  - Timeline thumbnails with single, Shift-range, and Ctrl multi-selection; delete selected, keep only selected, restore all frames
  - Per-frame annotations: pen / rectangle / arrow / text / mosaic, applied to the current frame only or to all frames
  - With the Select tool, existing annotations can be selected, moved, resized via corner or endpoint handles, deleted individually, and their color, line width, and frame scope can be changed directly
  - Export options: GIF or WebM, size presets (original / 75% / 50% / 25% / 1280 / 960 / 720 / 480 / custom), frame rate, color count, loop mode, file name
  - Live estimated output size before export, highlighted when it exceeds your warning threshold
  - Save the current frame as PNG, or download the original WebM
· A REC badge on the toolbar icon while recording

■ Lightweight and private
· No debugger permission and no <all_urls> host access
· No network requests, no analytics, no ads, no account required
· Settings and local counters stay on your device and can be cleared at any time

■ Interface language
· Interface available in Simplified Chinese and English; switch it anytime in Settings → General → Language (follows the browser language by default)
· The popup, settings page, screenshot editor, and GIF editor all switch together

■ Voluntary tips (completely free)
· The extension is completely free with no paid features or locked functionality
· Settings includes an optional tip section (WeChat / Alipay QR codes). Tipping is entirely voluntary and unlocks nothing

■ How to use
1. Click the GIF of Piggy icon in the toolbar
2. Click "Long screenshot" or "Record GIF"; default shortcuts are Alt+Shift+S / Alt+Shift+R (editable on the browser's extension shortcuts page)
3. The editor opens automatically when capture or recording finishes; export when done

■ Notes
· Long screenshot supports root document scrolling only; embedded scroll containers and iframes are not supported, and split images from very long pages are not opened in the editor
· Works on http / https pages only (browser internal pages and extension store pages cannot be captured)
· A single recording is limited to 30 seconds

---

## 四、单一用途说明 / Single Purpose

**中文：** GIF of Piggy 只有一个用途：对用户当前正在查看的标签页进行用户主动发起的截图或录制——生成整页长截图，或把标签页操作录制并编码为 GIF / WebM——然后在本地编辑并保存结果。

**English:** GIF of Piggy has a single purpose: to let the user capture content from the tab they are currently viewing — either a full-page scrolling screenshot or a recording of tab activity encoded to GIF/WebM — on explicit user action, and then edit and save the result locally.

---

## 五、权限用途说明（逐项）

Edge Partner Center 与 Chrome 开发者后台都要求逐权限说明理由，下面两份可直接粘贴。

### 中文版

| 权限 | 理由 |
|---|---|
| `activeTab` | 仅当用户点击扩展按钮、使用快捷键或点击扩展菜单时，临时获得当前标签页的访问权限，用于对用户明确选择的页面执行截图或录制。本扩展不预先申请任何网站的访问权限。 |
| `scripting` | 用户发起长截图后，将随扩展本地打包的采集函数注入当前标签页，由它滚动页面并通知后台逐屏捕获画面。注入的函数全部来自扩展本地文件，不加载任何远程代码。 |
| `tabCapture` | 仅在用户点击「录制 GIF」并确认后，获取当前标签页的视频流，用于在本地编码为 GIF / WebM。其他时间不捕获任何标签页内容。 |
| `offscreen` | 使用隐藏的离屏文档承载 canvas 拼接、GIF 编码与 MediaRecorder 录制，使长截图和录制可以在不显示额外窗口的情况下完成。 |
| `downloads` | 将用户生成的长截图 / GIF / WebM 文件保存到浏览器默认下载目录。 |
| `storage` | 在用户本机保存设置（默认录制档位、自定义档位参数、文件名前缀、体积预警阈值）以及本地统计（成功失败次数、平均文件体积）。数据不参与浏览器账号同步，也不上传。 |
| `clipboardWrite` | 仅在用户于截图编辑器中点击「复制」按钮时，把当前截图以 PNG 图片写入系统剪贴板。本扩展不会读取剪贴板内容。 |

### English

| Permission | Justification |
|---|---|
| `activeTab` | Grants temporary access to the current tab only after the user clicks the extension button, uses its shortcut, or opens its menu, so the extension can capture or record the page the user explicitly chose. No host permissions are requested in advance. |
| `scripting` | After the user starts a long screenshot, injects the locally bundled capture function into the current tab to scroll the page and request viewport captures from the background worker. All injected code is shipped with the extension; no remote code is loaded. |
| `tabCapture` | Captures the current tab's video stream only after the user clicks "Record GIF", so the recording can be encoded locally to GIF / WebM. No tab content is captured at any other time. |
| `offscreen` | Uses a hidden offscreen document to run canvas stitching, GIF encoding, and MediaRecorder, so long screenshots and recordings can complete without opening an extra window. |
| `downloads` | Saves the user's generated screenshot, GIF, or WebM file to the browser's default Downloads folder. |
| `storage` | Saves settings (default recording preset, custom preset parameters, file name prefix, size warning threshold) and local counters (success / failure counts, average file size) on the user's device. The data is not synced to a browser account and is never uploaded. |
| `clipboardWrite` | Writes the current screenshot to the system clipboard as a PNG image only when the user clicks "Copy" in the screenshot editor. The extension never reads the clipboard. |

---

## 六、数据披露 / 隐私实践表单怎么填

两家商店的问卷本质相同，按下表勾选：

| 问题 | 回答 |
|---|---|
| 是否收集或使用用户数据（个人身份、健康、财务、认证、个人通信、位置、网页历史、用户活动、网站内容）？ | **否 / No** — 全部不勾选 |
| 是否向第三方出售或转让用户数据？ | **否 / No** |
| 是否将数据用于与核心功能无关的目的？ | **否 / No** |
| 是否将数据用于判断信用度或放贷？ | **否 / No** |
| 是否使用远程代码（Remote code）？ | **否 / No**，所有逻辑随扩展打包 |
| 是否包含广告？ | **否 / No** |
| 是否提供账号或付费功能？ | **否 / No** |
| 是否收集网页历史 / 标签页内容？ | **否 / No**（仅在你主动操作时读取当前标签页内容用于本地生成本地文件，不存储、不传输） |

> 说明：截图 / 录制内容只在本地内存临时处理并写入你的下载目录，不构成「收集」；本地设置（含界面语言偏好）与统计也不离开设备；设置页的打赏入口只展示随扩展打包的静态收款码图片，不参与任何支付处理、不接触任何支付信息，打赏完全自愿。问卷里如实选「不收集任何数据」与隐私政策一致。

---

## 七、商店素材（截图与图标已备好）

| 素材 | 内容 | 文件 / 规格 |
|---|---|---|
| 截图 1 | 长截图编辑器（长文网页 + 箭头 + 马赛克） | `store/screenshots/01-longshot-editor.png`（1280×800） |
| 截图 2 | popup 面板（两个主按钮 + 快捷键小字 + 档位下拉） | `store/screenshots/02-popup-panel.png`（1280×800） |
| 截图 3 | GIF 编辑器（时间轴 + 选中已有标注 + 导出区） | `store/screenshots/03-gif-editor.png`（1280×800） |
| 截图 4 | 设置页（默认档位、命名与体积、快捷键、本地统计） | `store/screenshots/04-settings.png`（1280×800） |
| 宣传磁贴（已完成） | 小磁贴 440×280、大磁贴 1400×560，各含中/英两版 | `store/promo/promo-small-440x280-zh.png`、`-en.png`；`promo-large-1400x560-zh.png`、`-en.png` |
| 图标 | ✅ 已替换为正式图标（像素风小猪；256×256 源稿 `store/icon-256.png`，已生成 16–256 共 11 档 PNG 并在 manifest 登记） | PNG，透明背景 |

> 4 张截图均为 v0.6 像素风新版界面、真实页面渲染；Edge / Chrome 两店均可直接用 1280×800 规格。

---

## 八、提审前文案自检

- [ ] 文案里没有「最」「第一」「唯一」等绝对化用语（已按此要求撰写）
- [ ] 不暗示与 Microsoft / Google 官方有关联（未出现）
- [ ] 描述与实际功能一致：长截图不支持内嵌滚动容器、iframe、分段图进编辑器、录制 30 秒上限——已在说明中如实写出
- [ ] 隐私政策链接可访问（GitHub Pages 已上线后验证一次）
