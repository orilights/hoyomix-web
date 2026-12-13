# HOYO-MiX Online 项目指引

## 开发与验证

- 只使用 pnpm。运行 `pnpm dev` 后通过 `localhost` 访问，避免触发后端 CORS 校验。
- 提交前运行 `pnpm lintf` 并检查差异。`pnpm lint` 检查代码规范，`pnpm build` 执行类型检查与生产构建。脚本以 [package.json](package.json) 为准。
- 不手改自动生成的 `src/auto-imports.d.ts` 和 `src/components.d.ts`。自动导入和组件解析配置见 [vite.config.ts](vite.config.ts)。

## 按任务查阅规范

架构与技术约定见[前端设计规范](docs/frontend-design-spec.md)，样式与控件约定见[视觉样式规范](docs/visual-style-spec.md)。

| 任务 | 重点约定 |
| --- | --- |
| 新增页面或调整状态 | 按[架构与分层](docs/frontend-design-spec.md#4-架构与分层)划分职责，遵循[路由设计](docs/frontend-design-spec.md#5-路由设计)和[状态管理](docs/frontend-design-spec.md#6-状态管理pinia)约定。 |
| 新增接口或查询 | 组件不直接调用 `fetch`。按[请求与缓存](docs/frontend-design-spec.md#请求与缓存)约定，在 [queries/](src/composables/queries/) 按业务实现 Hook，通过 [queries.ts](src/composables/queries.ts) 统一导出。 |
| 修改界面或文案 | 只保留帮助用户理解、判断或操作的[必要文案](docs/visual-style-spec.md#界面文案)。新增前端文案时按[翻译约定](docs/frontend-design-spec.md#42-前端语言与翻译约定)同步维护三种语言。 |
| 修改播放行为 | 遵循[播放器子系统](docs/frontend-design-spec.md#8-播放器子系统)约定，核对桌面、移动端和系统媒体控制的行为。 |
| 新增 CSS、浏览器 API 或修改构建配置 | 按[浏览器兼容](docs/frontend-design-spec.md#浏览器兼容)要求核对主应用与独立 Worker。兼容性验收使用真实旧内核，修改 UA 不能替代验证。 |

## 提交规范

- 标题使用 `<type>: <中文简述>`。类型用小写英文，英文冒号后空一格。简述以动词开头，末尾不加句号。复杂变更可空一行补充原因、实现要点或验证结果。
- 常用类型为 `feat`（新增功能或体验优化）、`fix`（修复）、`refactor`（重构）、`docs`（文档）和 `chore`（维护）。例如 `refactor: 按业务拆分查询模块和设置页面`。
- 版本提交沿用 bumpp 生成的 `chore: release vX.Y.Z`。合并提交和自动回滚提交保留 Git 生成的标题。

## 发布流程

1. 确认当前分支为 `dev`，已与远端同步，待发布变更均已提交且工作区干净。运行 `pnpm lint` 和 `pnpm build`，通过后再升级版本。
2. 按 [SemVer](https://semver.org/lang/zh-CN/) 选择版本号。不兼容变更升级主版本，向下兼容的新功能升级次版本，向下兼容的修复升级修订版本，后续位归零。从 `0.x` 升至 `1.0.0` 需明确确认。若目标版本或标签已存在，先核对对应提交，避免重复升级或覆盖标签。
3. 在 `dev` 使用 [bumpp](https://github.com/antfu-collective/bumpp) 提交版本变更、创建 `vX.Y.Z` 标签并推送分支和标签。不要手动修改 `package.json` 版本号代替 bumpp。

   ```sh
   pnpm dlx bumpp --commit --tag --push
   ```

4. 核实远端 `dev` 的版本提交和标签后，创建或复用从 `dev` 到 `main` 的 PR。标题为 `release vX.Y.Z`，描述包含主要变更和验证结果。
5. 确认 PR 无冲突且检查通过后，使用 merge commit 合并，保留版本提交与标签的关联，不删除 `dev` 分支。默认不创建 GitHub Release。
6. 核实 PR 合并结果和 `main` 部署状态。最终回复报告版本号、PR 链接、验证和部署结果，并附更新日志。

### 更新日志

每次发布都要编写更新日志。**仅在最终回复中以可复制的文本块交付**，由维护者手动更新。不得写入任何文件（含临时文件）、提交到仓库或发布到更新日志 API、公告等外部位置。

- 从 [src/api/misc.ts](src/api/misc.ts) 的 `getChangelog()` 获取近期条目，沿用其语言、日期与版本格式、分类和详细程度。使用实际版本号和用户时区的发布日期。
- 对比上一发布版本与本次版本的提交和代码，覆盖本次上线的全部用户可感知变更，包括此前已提交但尚未发布的内容。
- 按实际内容列出新增功能、优化改进和问题修复，保留 Beta 标识与适用范围，省略空分类、未发布功能和未经证实的效果。验证和部署结果单独报告。
