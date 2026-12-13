# HOYO-MiX Online 前端设计规范

视觉样式见 **[visual-style-spec.md](./visual-style-spec.md)**（色彩、排版、间距、动效、玻璃拟态、控件等取值不在此重复）。

本规范覆盖架构、目录、状态、数据、播放器、布局与工程化约定，作为开发与维护的参考基准。

应用主题由独立的 `theme` Pinia store 管理，`ThemeMode` 为 `'system' | 'light' | 'dark'`，默认 `'system'`；仅持久化 `mode`，`isDark` 根据用户选择与系统偏好计算。初始化在应用挂载前完成，监听系统明暗变化，并同步根元素 `dark` class、`color-scheme` 与浏览器 `theme-color`。入口页内脚本提前读取同一存储键 `theme`，异常或无效记录回退至跟随系统，减少首屏闪烁。设置页和导航栏复用 `ThemeSwitcher`，分别提供三档单选与循环切换。

---

## 1. 项目概述

米哈游（HoYoverse）游戏原声带（OST）在线收听网站，收录原神、星穹铁道、绝区零、崩坏 3/学园 2、未定事件簿等游戏的专辑与歌曲，提供在线播放、歌词、歌单、随机播放、排行榜、统计、账号与收藏。纯前端 SPA，数据来自独立音乐/用户 API。

---

## 2. 技术栈

| 类别 | 选型 |
| --- | --- |
| 框架/构建 | Vue 3.5（`<script setup>` + TS 6）、Vite 8 + rolldown |
| 路由/状态 | vue-router 5（History 模式）、Pinia 4 + `pinia-plugin-persistedstate` |
| 数据请求 | @tanstack/vue-query 5（读取）、原生 fetch 封装（写入） |
| 样式/图标 | UnoCSS（`unocss/vite` + `@unocss/preset-wind3`）、@lucide/vue |
| 其他 | OverlayScrollbars、ECharts 6 + vue-echarts、better-auth、vue-sonner、vuedraggable、@vueuse/core |
| 代码规范 | @antfu/eslint-config（无分号、单引号、2 空格） |

---

## 3. 目录结构

```
plugins/            # 自定义 Vite 插件（buildInfo、injectHead）
src/
├── main.ts         # 应用入口（装配 router/pinia/vue-query/scrollbars）
├── App.vue         # 全局壳：BackgroundLayer + Header + 路由视图 + 播放器 + Toaster
├── api/            # 按业务拆分接口（music / comment / notification / emoticon / media / misc）
├── composables/queries.ts  # Vue Query 统一入口，queries/ 按业务实现 Hook
├── store/          # Pinia：main、player、auth、media-source
├── router/         # routes.ts（懒加载路由表）+ index.ts
├── views/          # 页面级组件
├── components/     # common/、player/、playlist/、user/、icon/、业务组件
├── constants/      # 常量与环境变量（音质、产品映射、媒体源区域等）
├── types/          # 数据模型（TS 接口）
├── utils/          # 纯函数（时间、歌词、封面、播放器、Media Session 等）
└── assets/         # tailwind.css、style.css、图片
```

---

## 4. 架构与分层

- **API 层（`api/`）**：按业务拆分网络接口。音乐服务接口位于 `music.ts`，表情目录位于 `emoticon.ts`，媒体源测速位于 `media.ts`，更新日志等难归类接口位于 `misc.ts`。`utils/fetch.ts` 的 `fetchJson`/`fetchJsonMutation` 提供统一请求封装（`credentials: include`、404 抛 `NotFoundError`、`{error}` 消息），接口以 `xxxApi` 命名。
- **数据访问层（`composables/queries.ts`）**：`useXxxQuery` 封装 queryKey、enabled、staleTime。
- **状态层（`store/*`）**：Pinia 承载全局 UI 与播放器状态。
- **工具层（`utils/*`）**：算法与展示辅助函数；纯格式化函数接收显式语言参数，展示封装读取当前界面语言。
- **视图/组件层**：页面与通用/业务组件。

> 约定：**读取走 vue-query，写入走 store 内直接调 API**。跨组件/持久化/高频状态进 Pinia；查询结果需全局共享时用 `watch(..., { immediate: true })` 反填 store（如 `main` 的 `albumList`）。

### 4.1 启动流程（`main.ts`）

`OverlayScrollbars` 插件 → `createPinia`+持久化 → `app.use(router/pinia/VueQueryPlugin)` → 挂载。`App.vue` 内为主内容区装配 OverlayScrollbars、初始化播放器，拉取专辑列表与应用配置，装配认证会话。

### 4.2 前端语言与翻译约定

- Vue I18n 使用 Composition API，全局入口位于 `src/i18n/`；`zh-CN`（简体中文）、`zh-TW`（繁体中文）、`en`（English）的 JSON 资源随应用加载，缺少译文时回退简体中文。资源采用业务语义 key，三种语言必须拥有相同 key 和命名插值参数。
- 独立 `language` store 只持久化 `preference: 'auto' | 'zh-CN' | 'zh-TW' | 'en'`，默认 `auto`。挂载前恢复偏好并初始化语言，更新 `html lang` 与 `og:locale`。存储损坏、无效值或存储不可用时仍可正常使用；设置页“外观 → 语言”提供切换入口。
- 自动模式只看浏览器第一首选语言（`navigator.languages[0]`，缺失时使用 `navigator.language`）。中文显式 `Hans` / `Hant` 优先于地区；`TW/HK/MO` 使用繁体，其他中文使用简体；非中文使用英文，缺失或格式无效时使用简体。自动模式响应 `languagechange`，手动模式优先于环境，恢复自动模式时重新识别。
- 仅翻译前端自有文案，包括操作、选项标签、状态、校验、错误兜底、图表、tooltip 和无障碍名称。接口返回的名称、描述、歌词、标签、制作角色、公告、更新日志、用户内容及错误消息保持原样；不添加语言请求参数、语言路由或改变查询缓存、排序、提交值。公告缺省标题在显示层翻译，参与已有已读标识计算的规范化数据保持稳定。
- 组件与展示辅助函数通过 `@/i18n` 的 `t`、`formatNumber` 使用当前语言；`t` 支持命名插值和第三参数单复数计数，数字插值自动本地化。选项使用响应式计算或标签 getter，避免在模块初始化时固定译文。SEO 文案传入 getter / computed；图表配置显式依赖语言。切换不重新挂载页面，不重置播放、表单、弹窗或滚动。
- 组合数量与单位时翻译完整句子，英文提供单复数分支；不要拼接中文量词。原始文本不得作为翻译 key，也不对页面或后端字段运行简繁转换。`useLocalizedText` 保留持续校验提示的生成函数，`LocalizedError` 保留前端错误 key 与参数，使这些提示随语言更新；后端消息保留字符串，已经弹出的 Toast 保留创建时语言。
- `src/i18n/formatters.ts` 提供显式 locale 的纯格式化函数，`utils/time.ts` 为前端提供当前语言封装，保留现有相对时间阈值和本地时区。仅日期字符串按日历日期格式化，避免 UTC 解析造成跨日；歌曲时长仍为 `mm:ss` / `h:mm:ss`，输入值、API 参数和排序数据保持原格式。
- 新增文案时同步维护三份资源，检查语言识别、持久化与异常存储、资源 key / 插值一致性、消息编译、单复数与格式化、原文透传和公告标识稳定性。浏览器验收需覆盖语言切换、刷新恢复、窄屏长文案及真实 Chromium 109，不能用修改 UA 代替。

---

## 5. 路由设计

History 模式，全部 `() => import(...)` 懒加载；`scrollBehavior` 返回时保留滚动位置（延迟 100ms），否则回顶。路由表中路径、名称、视图一一对应，页面统一 `() => import('@/views/...')`。要点：`Music` 视图同时服务「专辑内单曲」与「歌单内单曲」两条路由；`/:pathMatch(.*)*` 兜底 404。新增页面：在 `routes.ts` 加一条 → 在 `views/` 建 `.vue`。

---

## 6. 状态管理（Pinia）

| Store | 职责 |
| --- | --- |
| `main` | 专辑/产品列表、背景 `backgroundUrl`、搜索开关、专辑布局偏好 `albumLayoutMap`、随机歌单配置与结果、收藏 `favoriteSongIds`/`favoritePlaylistIds` |
| `player` | 播放器状态机（见 §8） |
| `audio-effects` | 音效开关、参数、均衡器草稿与自定义预设 |
| `media-source` | 媒体源选择与延迟测速：`selectedSource` + 自动模式最低延迟节点 → `effectiveSource`；`testLatency()` 多轮 HEAD 测速取均值 |
| `auth` | better-auth `useSession()` 派生 `user`/`isLoggedIn`；`requireLogin()` 守卫 |

游戏列表统一读取 `main.productList`。它按 `/app-config` 的产品配置汇总全库专辑数和歌曲数，按歌曲数降序排列，同数保留配置顺序。页面只筛选适用的游戏。已有的名称、别名或 ID 子集用 `main.sortProductKeys` 排序，未配置项排在末尾。筛选条件、艺术家个人参与曲数不改变游戏顺序。

约定：持久化用 `persist: { pick: [...] }` 指定字段；`main` 收藏采用**乐观更新**（先改本地、失败回滚并抛错）。`auth`/`media-source` 用 setup 语法，`main`/`player` 用 options 语法。

---

## 7. 数据层

### 公告

公告读取配置服务 `hoyomix.notice` 的有序 JSON 数组字符串，每个元素包含 `title`、`summary`、`publishedAt`、`updatedAt`、`important`、`content`，正文为 Markdown。通过 `api/misc.ts` → `useNoticeQuery` 读取，staleTime 为 1 小时。只接受数组，不兼容旧单篇对象；空配置/空数组隐藏，空正文条目不展示，格式错误可重试。顺序由管理端保存的数组决定，不再按日期重排。

公告轮播位于反馈页，多条时每 5 秒切换，并提供上一条/下一条按钮；悬停、焦点位于卡片内、公告弹窗打开或页面不可见时暂停。单条不轮播。点击当前卡片打开该篇全文。`NoticeDialog` 使用 lg 尺寸，多条时左侧为可滚动公告侧栏，右侧独立滚动正文，切换后正文回到顶部。

顶栏站内信按钮左侧提供公告入口，游客也可使用；存在任意未读公告时显示红点，弹窗左侧的未读条目也显示红点。点击入口默认打开第一篇未读公告，没有未读则打开第一篇；反馈页卡片打开当前轮播的公告。

notice store 将状态分为 `readKeys`（已读）和 `promptedKeys`（重要公告已弹窗），分别持久化。列表中存在未弹窗的重要公告时自动打开，默认选中第一篇未弹窗的重要公告。每次打开弹窗将全部重要公告记为已弹窗，但只将当前显示的一篇记为已读；点击侧栏再标记对应篇已读。未查看的重要公告可持续显示红点，但不会重复自动弹窗。弹窗打开期间同步最新列表时采用相同规则。排序、JSON 格式及未知字段变化不影响单篇内容指纹；已知元数据或正文变更视为新版本。Markdown 禁止源 HTML 并过滤危险链接。

### 查询约定

- 全局 `queryClient`：`staleTime 5min`、`retry 1`、`refetchOnWindowFocus: false`。
- 各查询定制 `staleTime`（专辑 10min、歌词 30min、公告 1h 等），用 `computed` queryKey 与 `enabled` 控制。
- 新接口流程：`api/` 对应业务文件加函数 → 在 `composables/queries/` 按业务添加 Hook，由 `queries.ts` 统一导出 → 组件调用 hook。
- 环境变量 → 常量：`apiBase`、`resourceBase`、`userApiBase`、`feedbackPageUrl`。

---

## 8. 播放器子系统

分层：**store（player）+ 单例 AudioPlayer（声音引擎）+ 若干 UI 组件**。

### 8.1 声音引擎（`utils/player.ts`）

- 封装单个 `HTMLAudioElement`（`crossOrigin: anonymous`）。
- Web Audio 链路为媒体元素 → 音量平衡 → 音效 → `AnalyserNode`（fftSize 256）→ 输出。频谱使用处理后的信号。
- 音效（`utils/audio-effects.ts`）默认关闭，首次启用时创建前级、10 段均衡器、低音增强、空间混响和立体声矩阵，关闭时淡回直通并断开处理支路。自动前级根据滤波器合成频响、混响比例与立体声扩宽估算最大提升，有提升时额外衰减 1 dB，无法保证瞬时峰值。播放器信息中的响度估算只计算音量平衡。
- 空间混响（`utils/reverb.ts`）默认关闭，默认环境为音乐厅、湿声比例 15%。按采样率生成双声道脉冲响应，缓存最近一次使用的环境。混响位于立体声矩阵前，干湿声线性混合，0% 时断开卷积支路。切换环境交叉淡化，暂停、跳转和切歌时清除尾音。混响设置独立于均衡器预设。
- 设置页和全屏播放器菜单共用音效面板。均衡器预设只保存频段与前级，声音增强各项独立。编辑预设会切到自定义草稿，切换预设保留草稿。
- 单曲音量平衡默认开启，依赖 AudioContext。禁用 AudioContext 时暂停音量平衡、音效和频谱可视化，重新启用后恢复各自保存的开关状态。开启时根据媒体接口返回的整曲响度和真实峰值计算固定增益，目标 -18 LUFS，峰值上限 -1 dBTP，最大提升 6 dB。缺少数据时使用单位增益。切歌重置补偿，切换音质与备用源沿用同一首的测量值，用户音量独立保存。
- 自定义事件 `on/off/emit`（play/pause/ended/error/bufferupdate/loading 等）。
- **多 URL 故障切换**：`loadSong(urls)`，当前 URL 出错自动尝试下一个。
- 全局单例 `getAudioPlayer()`。

### 8.2 媒体源与音质（`utils/player-utils.ts` + `constants`）

- 音质：`9` 无损 / `5` 较高 320 / `1` 标准 128（`audioQualityOptions`）。
- `selectMediaUrls` 优先目标音质，失败**降级再升级**回退；`selectMediaUrlsWithSource` 优先所选媒体源。

### 8.3 播放 Store（`store/player.ts`）

- 状态：持久化（playlist/currentIndex/playMode/volume/quality/歌词外观）+ 运行时（isPlaying/currentTime/duration/bufferedEnd/loading/歌词/isFullscreen/showPlaylist）。
- 播放模式：`sequential`/`loop`/`single`/`shuffle`。
- 随机播放使用 `utils/shuffle.ts` 按 `songId` 管理每轮随机顺序，一轮内自动选曲不重复，跨轮首曲避开上一轮末曲（单曲队列除外）。当前歌曲及手动跳过、尝试播放失败的歌曲均计为已轮到；暂停、seek、切换音质和重载当前歌曲不推进顺序。
- `shuffleState` 随队列持久化，保存队列成员、剩余随机顺序、最近 200 条播放历史及游标；上一首返回实际历史，返回后下一首先恢复前进历史。主动点播其他歌曲截断前进历史，并从本轮剩余顺序中移除该歌曲。播放模式切换保留状态，期间选中的歌曲也计入进度。
- 随机模式下播放列表按已播放、当前歌曲、前进历史和剩余随机顺序展示，每首歌曲仅显示一次；随播放进度与新一轮洗牌更新，当前歌曲后紧邻实际下一首。显示“当前为打乱后的播放队列”提示，隐藏保存歌单入口、拖动手柄并禁用排序；点击、删除仍映射到原队列索引，退出随机模式恢复原队列顺序及保存、排序操作。
- 追加歌曲随机插入剩余顺序；删除歌曲同步移除剩余顺序与历史，删除当前歌曲时按随机顺序续播；拖动排序保留随机进度。替换/清空队列重置随机状态。刷新时校验持久化状态、清理失效 ID，旧版缺失状态自动初始化；桌面/移动端和系统媒体控制共用 Store 的切歌动作。
- 动作：`playSong`（重置状态 → vue-query 缓存取媒体 → 选 URL → 播放）、`togglePlay`、`replacePlaylist`、`addToPlaylist`（去重）、`removeFrom`/`reorderPlaylist`、`switchQuality`（可播放后 seek 回位）、`reloadCurrentSong`（切源后重载）。
- **错误恢复**：连续出错 ≥2 次判定服务不可用停止，否则自动切下一首并 toast。
- **Media Session**：对接系统媒体控制，更新 `playbackState` 与 `setPositionState`。

### 8.4 歌词（`utils/lyric.ts` + `PlayerLyrics`）

- LRC 解析 `[mm:ss.xx]`，`mergeLyrics` 合并原文与翻译（±0.01s 模糊匹配）；同一时间戳的多行按原顺序换行合并，共同高亮和跳转，带时间戳的空行仅作为歌词结束标记，不在列表中占位或触发滚动；无时间戳则纯文本展示。
- 来源 `ncm`/`qq` 由 `selectLyricProvider` 按平台与偏好选择。
- `PlayerLyrics`：逐行高亮、自动滚动（用户滚动暂停 3s）、点击 seek、可开关翻译、偏移与字号调节。

### 8.5 播放器 UI（`components/player/`）

`PlayerBar`（常驻播放条，移动端横滑切歌、上滑超过 80px 展开全屏）、`PlayerControl`/`PlayerControlMobile`、`PlayerPlayBtn`、`PlayerProgress`（进度/缓冲，支持拖拽）、`PlayerBarSongInfo`、`PlayerFullscreen`（全屏大屏 + 动态渐变背景 + 下滑收起）、`PlayerLyrics`、`PlayerSpectrum`、`PlayerPlaylist`（vuedraggable 排序/删除/清空）。

移动端播放条的整个歌曲信息区域（封面、歌名、专辑／当前歌词及区域内空白）均可点击打开全屏播放器，支持键盘激活；滑动切歌期间禁用点击入口，右侧操作按钮独立。

移动端全屏播放器（<768px）由 `PlayerFullscreenMobile` 承载：顶部歌曲与专辑信息、中部自适应大封面或完整歌词、底部进度与独立播放控制。全屏期间隐藏移动端 `PlayerBar` 并取消其 72px 占位；桌面保留原布局及常驻播放条。`PlayerControlMobile` 提供播放模式、定时、歌词/封面切换、队列和更多入口；音质、音量、翻译、频谱、封面设置和浏览器全屏收于更多菜单。首次使用默认封面视图，已有持久化选择继续生效。

移动端队列统一从屏幕底部展开并保留安全区，非全屏时覆盖底部播放条，保留原队列操作。移动端可从面板顶部下拉关闭，阈值与全屏播放器一致（超过80px）；不足阈值或触摸取消时回弹，顶部按钮区域也支持下拉，轻触仍执行按钮操作；列表滚动与拖动排序各自处理。顶部使用 Pointer Events 和 `touch-action: none`，识别出纵向拖动后捕获指针，拖动过程中同步更新面板位移并禁用过渡，避免每帧重渲染队列；回弹途中重新按住时从当前可见位置继续拖动。桌面队列沿用右侧面板。移动端布局使用容器实测尺寸、安全区留白、矮屏压缩及横屏双列；空间不足时允许纵向滚动。移动端底部控制采用紧凑间距与较小图标，保留44px工具触摸区和52px主播放触摸区。移动端全屏播放器的顶部按钮行始终可下拉收起，包含两侧按钮。歌词视图以常态区域的中线对齐，滚动容器始终覆盖沉浸态的最大范围。控件显隐只改变歌词的裁切和渐隐边界，保留当前行位置及正在进行的滚动。封面视图维持固定布局。沉浸时保留顶部按钮与上一曲／播放或暂停／下一曲。歌曲信息、可拖动进度条、时间和底部工具淡出并设为 `inert`，播放进度仅由屏幕底部的细线显示。菜单、队列和定时面板打开期间暂停自动隐藏。进度条移动端触摸区为 44px，支持键盘方向键（5秒）及 Home/End，默认共享样式不变。


### 8.6 定时播放

- 全屏播放器的定时按钮打开 `PlayerSleepTimer` 面板，桌面和移动端复用 `AppDialog` 弹窗并跟随应用亮暗主题；按钮使用 `AppButton`，模式切换使用 `SegmentSwitch` 的 `block` 模式（铺满父容器、选项等宽；默认关闭以保留其他页面的内容宽度布局）。提供时长滑块（5–120 分钟、步长 5、默认 30）和歌曲数量（1–50 首、默认 5），运行中可取消或重新设置；修改选项后点击“重新开始”才替换当前任务。
- 时长从开启时持续倒计时，暂停和缓冲期间仍计时。可勾选“播放完最后一首歌曲”（默认关闭）：到时正在播放则等待当前歌曲结束，等待期间手动切歌立即暂停；到时已暂停或无歌曲则直接结束。
- 歌曲模式计入自然结束和手动切歌，单曲循环每播完一次计一首。进度拖动、暂停恢复、音质和音源重载不计数；自动错误恢复不计数。达到目标时在下一次自动播放之前拦截并暂停。
- `player` store 保存任务运行状态，并仅持久化 `sleepTimerPreferences`。`App.vue` 的全局时钟按截止时间校准，并在页面可见性变化、聚焦和恢复时立即检查；退出全屏后继续执行，刷新后取消任务并保留偏好。
- 开启或取消任务不改变播放状态，任务完成保留队列。加载中的媒体请求和音源重试受暂停保护，避免任务完成后恢复播放。

---

## 9. 全局 UI / 布局

```
BackgroundLayer（固定模糊背景，双图层 500ms 交叉淡入，上方统一白色半透明叠层）
Header（透明固定顶栏；全屏播放时隐藏）
DesktopSidebar（≥1280px 挂载，固定宽 240px，独立滚动；全屏播放时由播放器覆盖并禁用交互，动画期间保留底层画面）
└─ 主内容区（透明，固定于顶栏与播放条之间，使用 OverlayScrollbars 独立滚动；px-4→md:px-16→xl:px-8；桌面左侧让位 240px；pt-6 pb-7）
   └─ <router-view> + Transition「page-fade」(0.3s out-in)
PlayerPlaylist / PlayerBar / PlayerFullscreen（全局常驻，不随路由销毁）
Toaster（全局提示）
```

- 背景 `backgroundUrl` 由各页面 `onMounted` 经 `store.setBackground(...)` 设置（如专辑封面 128px）。
- Header 左侧返回/主页/设置，右侧搜索（`Ctrl/Cmd+K`）、通知、用户信息。
- 桌面 Header 随内容右移，隐藏主页和设置按钮；侧栏提供发现、我的音乐、创建和收藏歌单，底部固定设置与反馈。游戏分类继续由首页提供。底部播放器维持全宽，侧栏下缘避让其 72px 高度；首页内容不变。
- 个人歌单查询以用户 ID 区分缓存，仅登录后启用；歌单创建、编辑、删除和收藏成功后使对应查询失效。侧栏复用现有查询及新建弹窗；歌单页标签通过 Vue Router query 同步，以支持侧栏跳转与前进后退。

---

## 10. 通用组件规范（`components/common/`）

| 组件 | 说明 |
| --- | --- |
| `Dropdown` | 下拉菜单：`alignment`/`position`（up/down/**auto** 翻转）/`dark`；点击外部关闭、`disabled` 项 |
| `AppSelect` | 自绘单选：`modelValue` 与 `options`，36px 高度，亮暗主题、选中标记、禁用项；菜单 Teleport 至 body 并自适应翻转。支持方向键、Home/End、Enter/Space、Escape、Tab 和文字定位；使用 combobox/listbox 语义 |
| `Tooltip` | `placement`/`align`/`theme`；支持 touch 切换 |
| `AppDialog` | 模态（`Teleport to body`）：`size` sm/md/lg/xl，最大宽度分别为 384/448/512/800px，默认 sm；公告使用 xl。`closeOnClickOverlay` 默认 true，含表单或输入控件的对话框必须设为 false；关闭按钮与 `Esc` 仍可关闭，支持 title/footer 插槽 |
| `SegmentSwitch` | 单选分段切换；底色 `bg-black/5 dark:bg-white/5`，保留暗色描边及激活项 `bg-blue-500/90`；`block` 铺满父容器并等分选项，默认按内容宽度显示 |
| `LazyImg` / `CoverImage` | 懒加载淡入图 / 方形封面（`pt-[100%]`） |
| `PageHeader` | 标题 + 副标题 + `extra` 插槽 |
| `AsyncFade` | 异步内容淡入容器 |

> 基础按钮使用 `components/common/AppButton.vue` 统一变体、尺寸、焦点和禁用态；筛选/分段、开关、列表行和播放器沉浸控制等特殊控件保留专用实现。输入框仍按页面内联规范维护。

互斥模式与内容标签统一复用 `SegmentSwitch`，包括随机播放生成模式、定时播放模式、搜索类型、热榜周期、歌单列表，以及专辑/歌曲/歌单/游戏详情的移动端内容切换。保留原有状态、条件选项、评论数量和响应式显示；多选筛选、媒体源卡片、列表行及专用播放器控件按各自交互维护。

移动端可编辑歌单提供“调整顺序”模式，复用 `SongList`：隐藏时长、显示右侧拖拽手柄，支持边缘自动滚动。排序保存在本地草稿，保存时统一提交，取消恢复原序；有未保存更改时离开页面提示保存或放弃，保存失败保留草稿。桌面端继续使用行内拖拽自动保存，歌单排序不修改当前播放队列。

随机播放提供 0–120 秒的最短时长滑块，步长 10，默认 0（无限制），设置通过 `randomPlaylistMinDuration` 本地持久化。两种生成模式均传递 `/random-playlist` 的 `minDuration` 参数，后端在随机抽样前排除小于阈值的歌曲，等于阈值的歌曲保留。

随机播放的歌曲数量使用 10–200 首滑块，步长 5，默认 20；实时显示所选数量并沿用 `randomPlaylistLimit` 的本地持久化。两种生成模式均通过 `/random-playlist` 的 `limit` 参数请求数量，后端上限同为 200；候选歌曲不足时返回实际可用数量。

---

## 11. 交互与可用性

- **快捷键**：`Space` 播放/暂停（输入框内不响应）、`↑/↓` 音量、`Ctrl/Cmd+K` 搜索、弹层 `Esc` 关闭。
- **响应式**：移动优先，断点 `sm/md/lg/xl`；移动端播放条左右滑动切歌、全屏下滑关闭。
- **反馈**：所有异步有 loading 态（`LucideLoader2 animate-spin` + 文案）；成功/失败用 vue-sonner toast；收藏/歌单乐观更新。
- **404**：API 404 → `NotFoundError` → 重定向 `/404`，经 `errorMessage` 查询参数展示。

---

## 12. 认证与用户体系

基于 better-auth：`createAuthClient({ baseURL: userApiBase })` + `useSession()`。`AuthDialog` 处理登录/注册；需登录操作走 `auth.requireLogin()` 守卫。登录态变化时 `App.vue` 拉取/清空收藏。`user/` 组件负责用户信息、头像与通知中心（`NotificationBell`/`Dialog`/`Panel`，未读数、已读/删除、批量已读）。

---

## 13. 工程化与构建

- **浏览器兼容**：Chromium 内核最低支持 Chrome / Edge 109；其他构建目标保持 Firefox 114、Safari / iOS 16.4。Vite 的 JS、CSS 和独立图片缓存 Worker 均显式设置目标。UnoCSS 通过 `plugins/unoBrowserCompat.ts` 为 OKLCH 调色板、主题透明背景和 Oklab 渐变生成 `@supports` 兼容分支；现代浏览器保留原有颜色与插值方式，旧内核使用 RGB 及普通渐变。主题透明背景同时维护 `--theme-surface-rgb` / `--theme-overlay-rgb` 通道变量。禁止换行使用 `whitespace-nowrap`；新增运行时 API 仍需检查目标浏览器支持情况，构建转换不会自动补齐 API。兼容验证使用真实 Chromium 109 的生产构建，并对照现代浏览器检查亮暗主题、悬浮提示、主按钮、筛选条与遮罩；不能用修改 UA 代替旧内核测试。

- **图片缓存**：入口注册 `/image-cache-sw.js`，由 `plugins/imageCacheWorker.ts` 将 `service-worker/image-cache-sw.js` 及 Workbox 依赖独立打包（开发环境也提供相同脚本），不依赖外部脚本 CDN，不预缓存页面或接管导航。使用 Workbox 路由及 `CacheFirst` 策略，缓存 `VITE_RESOURCE_BASE` 下 `/cover/ncm/`、`/cover/qq/` 的专辑封面（所有现有尺寸），以及 `https://icdn.amarea.cn/gi-assets/img/` 目录下请求过的所有文件（含子目录，不限制扩展名或 Content-Type）。沿用 `hoyomix-images-v1`，两类资源共用 Cache Storage。容量插件负责后台写入，数据总上限为 100 × 1024 × 1024 字节，超过时按写入顺序淘汰旧资源；不缓存失败响应、空文件或单个超过上限的文件。大小索引在每次 Worker 启动后首次写入或统计时分批扫描一次，此后增量维护；只有写入、统计和清理进入串行队列，图片读取不等待该队列。跨域请求使用 CORS 读取实际数据大小，无法读取时回退到原始请求并跳过缓存；缓存访问失败也回退到原始请求。
- **缓存管理**：`utils/image-cache.ts` 通过 MessageChannel 与 Service Worker 通信；`composables/useImageCache.ts` 在每次打开设置页时读取一次用量，不定时刷新。设置的「缓存」区块展示图片数据大小、数量，支持手动刷新和清理；清理使此前未完成的下载失效，避免清理后旧请求重新写入。仅清理本站图片缓存，浏览器存储元数据及 HTTP 缓存不计入用量。不支持 Service Worker 的环境显示提示；生产环境需 HTTPS，开发用 localhost。

- **Vite**：别名 `@ → src`；代码分割为 `echarts-core`（echarts/zrender/tslib，优先级 50）、`core`（Vue/router/Pinia，优先级 30）、`vendor`（其余非图表依赖，优先级 20）和 `pages`（views，优先级 10）。统计页保留动态导入图表入口，图表引擎与 Vue 适配层按需加载。引擎不依赖通用 vendor，业务依赖更新不会连带改变其 hash；图表引用范围、图表依赖及构建工具版本仍会影响产物。
- **插件**：`vue()`、`UnoCSS()`（`uno.config.ts` 配置 `presetWind3`，通过 `uno-theme.ts` 和兼容规则保留原有视觉取值）、`AutoImport`（vue/vue-router/pinia）、`Components`（自动解析组件 + 透传 `Lucide*`/`OverlayScrollbarsComponent`）、`buildInfo()`（注入 `__BUILD_TIME__`）、`injectHead()`（构建时注入 base64 到 `<head>`）。
- **约定**：`ref`/`computed`/`watch`/`useRoute`/`storeToRefs` 等由 auto-import 自动引入，无需手写 import；`auto-imports.d.ts`/`components.d.ts` 勿手改。
- **脚本**：`dev`/`build`（`vue-tsc -b && vite build`）/`preview`/`lint`/`lintf`；包管理器 **pnpm**。

---

## 14. 一致性约定（开发注意）

1. 新查询按业务放入 `composables/queries/`，从 `composables/queries.ts` 统一导出；纯函数放 `utils/`。
2. 全局共享的查询结果用 `watch(..., { immediate: true })` 反填 Pinia。
3. 样式优先 UnoCSS 工具类；定制滚动条/过渡放 `assets/style.css`。
4. 图标用 `Lucide*`，品牌图标放 `components/icon`。
5. 所有交互反馈经 toast；所有异步有 loading 态。
6. 播放/歌词 UI 挂在 `App.vue` 全局层，路由切换不影响播放器。
7. 遵循 @antfu/eslint-config（提交前跑 `pnpm lintf`），类型导入用 `import type`。
