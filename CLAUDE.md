# 项目规则

- 禁止在 Git 提交信息中添加 Claude 的 `Co-Authored-By` 署名，也不要添加 `Claude-Session` 等任何 Claude 相关的说明行。
- 提交的作者和提交者必须是仓库所有者本人（Dzreal），不能使用 Claude 或 Anthropic 的名字和邮箱。
- 不开 Pull Request，所有修改直接提交到 `master` 分支。
- 其他编码规范见 `.agents/rules/rules.md`。

# 前端开发与 UI 修改规范

以下规范对本仓库所有前端开发和 UI 修改自动生效，无需每次重复提醒：

- 以 Apple.com 官网为最高视觉设计标准，而不是简单模仿 iOS 系统界面。
- 使用 `.claude/skills/apple/`（来自 KanishkRanjan/apple-design-skill）指导整体布局、字体、配色、留白和视觉层级；营销型页面（如首页）重点参考其中的 `references/marketing-web.md`，工具页面参考 `references/components.md` 和 `references/layout.md`。
- 使用 `.claude/skills/apple-design/`（来自 emilkowalski/skills）优化动画、交互和视觉细节。
- 禁止滥用渐变、阴影、圆角卡片、胶囊标签和液态玻璃效果。
- 避免千篇一律的 AI 生成式网站风格。
- 保持克制、精致、统一的视觉语言。
- 不改变现有业务逻辑。
- 完成后通过浏览器截图检查实际渲染效果，并主动修正设计偏差。
- 后续所有前端开发任务均自动应用上述规范。
