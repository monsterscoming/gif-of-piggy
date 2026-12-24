# GIF of Piggy 隐私政策 / Privacy Policy

生效日期 / Effective date：2026-12-24

> 本文件是 `privacy-site/index.html` 的文字源稿，两份内容保持一致。若以后要补充联系邮箱，记得两边同步。

---

## 中文版

GIF of Piggy（以下简称"本扩展"）是一款在 Microsoft Edge / Google Chrome 中运行的浏览器扩展，用于对当前网页做整页长截图，以及把当前标签页的操作录制为 GIF / WebM 动图。

本扩展的设计原则是**完全在本机运行**：代码中不包含任何网络请求，不把任何数据发送到本扩展开发者或任何第三方。

### 一、我们收集哪些信息

**本扩展不收集、不传输、不出售任何个人信息。**

本扩展没有账号体系，没有服务器，不包含统计、埋点或广告组件，也不会读取你的浏览历史、Cookie、账号密码、表单内容、键盘输入或页面文本。

### 二、在本机处理与保存的数据

为了完成截图 / 录制功能，本扩展会在你的浏览器本地处理以下数据，但**全部只停留在你的设备上**：

| 数据 | 用途 | 存储位置 | 保留时间 |
|---|---|---|---|
| 你主动截图或录制的页面画面 | 拼接长截图、编码 GIF/WebM、在编辑器中标注与裁剪 | 仅在扩展页面 / 内存中临时处理 | 关闭编辑器标签页后即释放；导出的文件只写入你的「下载」目录，由你自行管理 |
| 当前标签页标题 | 生成默认文件名（`前缀_类型_页面标题_时间戳`） | 仅录制会话期间的临时内存会话存储 | 关闭浏览器后自动清除 |
| 设置项（界面语言、默认录制档位、自定义档位参数、文件名前缀、体积预警阈值） | 记住你的使用偏好 | `chrome.storage.local`（本机，不参与浏览器账号同步） | 直到你修改设置或卸载本扩展 |
| 本地统计（长截图 / 录制的成功失败次数、平均文件体积） | 在设置页只读展示 | `chrome.storage.local`（本机） | 可在设置页一键清空，卸载本扩展时一并删除 |
| 截图编辑器的「复制」操作 | 仅在你点击「复制」按钮时，把当前截图以 PNG 图片写入系统剪贴板 | 系统剪贴板 | 由操作系统与你自己管理；本扩展不会读取剪贴板内容 |

### 三、数据共享与第三方

- 本扩展**不会**向开发者、广告商、数据经纪商或任何第三方出售、出租、共享、转让任何数据。
- 本扩展不加载任何远程代码或远程资源。GIF 编码库 `gifenc`（MIT 协议）已随扩展本地打包。
- 设置页的打赏入口只展示随扩展本地打包的静态收款码图片；本扩展不参与任何支付处理，不读取、不存储、不传输任何支付信息。打赏完全自愿。
- 本隐私政策页面可能托管在 GitHub Pages 上；你访问该页面时，GitHub 可能按其自身隐私政策记录常规访问日志（如 IP 地址）。这是托管平台的行为，与本扩展自身无关。

### 四、权限用途说明

| 权限 | 用途 |
|---|---|
| `activeTab` | 仅在你点击扩展按钮或使用快捷键时，临时访问当前标签页 |
| `scripting` | 向当前标签页注入本地打包的采集函数，用于滚动并逐屏截图 |
| `tabCapture` | 仅在你点击「录制」后，捕获当前标签页的画面用于录制 |
| `offscreen` | 使用隐藏的离屏页面完成截图拼接、GIF 编码与视频录制 |
| `downloads` | 把生成的截图 / GIF / WebM 文件保存到你的下载目录 |
| `storage` | 在本机保存你的设置与本地统计 |
| `clipboardWrite` | 仅在你点击「复制」时，把截图写入剪贴板 |

本扩展不申请 `debugger` 权限，不申请任何网站的全部主机权限（无 `<all_urls>`）。

### 五、政策更新

如果本扩展的数据处理方式发生变化，我们会在本页面更新政策并修改生效日期。由于本扩展不收集任何联系方式，重大变更也只会通过商店更新说明与本页面告知。

### 六、联系方式

如对本隐私政策有疑问，请通过 GitHub 提交 Issue：https://github.com/monsterscoming/gif-of-piggy-privacy/issues

---

## English Version

GIF of Piggy ("the Extension") is a browser extension for Microsoft Edge and Google Chrome that captures full-page scrolling screenshots of the current web page and records activity in the current tab as GIF or WebM animations.

The Extension is designed to run **entirely on your device**: its code contains no network requests and sends no data to the developer or to any third party.

### 1. Information We Collect

**The Extension does not collect, transmit, or sell any personal information.**

It has no accounts and no servers, and it contains no analytics, telemetry, or advertising components. It does not read your browsing history, cookies, passwords, form data, page text, or keystrokes.

### 2. Data Processed and Stored Locally

To provide screenshots and recording, the Extension processes the following data on your device only:

| Data | Purpose | Where it is stored | Retention |
|---|---|---|---|
| Page content you explicitly capture or record | Stitching long screenshots, encoding GIF/WebM, annotating and trimming in the editor | Temporary processing in extension pages / memory only | Released when the editor tab is closed; exported files are written only to your Downloads folder and are managed by you |
| Current tab title | Generating the default file name | In-memory session storage during a recording session only | Cleared when the browser is closed |
| Settings (interface language, default recording preset, custom preset parameters, file name prefix, size warning threshold) | Remembering your preferences | `chrome.storage.local` (local device; not synced to your browser account) | Until you change them or uninstall the Extension |
| Local counters (screenshot/recording success and failure counts, average file size) | Read-only display on the settings page | `chrome.storage.local` (local device) | Can be cleared on the settings page; removed when the Extension is uninstalled |
| The "Copy" action in the screenshot editor | Writes the current screenshot to the system clipboard as a PNG image only when you click "Copy" | System clipboard | Managed by the operating system and by you; the Extension never reads the clipboard |

### 3. Sharing and Third Parties

- The Extension does **not** sell, rent, share, or transfer any data to the developer, advertisers, data brokers, or any third party.
- The Extension loads no remote code or remote resources. The GIF encoding library `gifenc` (MIT license) is bundled locally with the Extension.
- The tip section on the settings page only displays static payment QR code images bundled with the Extension. The Extension does not process payments and does not read, store, or transmit any payment information. Tipping is entirely voluntary.
- This policy page may be hosted on GitHub Pages. When you visit it, GitHub may keep standard access logs (such as IP addresses) under its own privacy policy. That is the hosting platform's behavior and is unrelated to the Extension itself.

### 4. Permissions

| Permission | Why it is needed |
|---|---|
| `activeTab` | Grants temporary access to the current tab only when you click the extension button or use its keyboard shortcut |
| `scripting` | Injects the locally bundled capture function into the current tab to scroll and capture the page screen by screen |
| `tabCapture` | Captures the current tab's video stream only after you click "Record" |
| `offscreen` | Uses a hidden offscreen document to stitch screenshots, encode GIF frames, and record video |
| `downloads` | Saves the generated screenshot, GIF, or WebM file to your Downloads folder |
| `storage` | Saves your settings and local counters on your device |
| `clipboardWrite` | Writes the screenshot to the clipboard only when you click "Copy" |

The Extension does not request the `debugger` permission and does not request host access to all websites (no `<all_urls>`).

### 5. Changes to This Policy

If the Extension's data practices change, we will update this page and its effective date.

### 6. Contact

If you have questions about this Privacy Policy, please open an issue on GitHub: https://github.com/monsterscoming/gif-of-piggy-privacy/issues
