# CLAUDE.md — Claude Code 适配入口

@AGENTS.md

以上导入的 AGENTS.md 是共同规则的唯一来源。本文件只补充 Claude Code 的使用方式；如有冲突，以 AGENTS.md 为准。

## Claude Code 补充

- 开发任务按 `task-run` Skill 执行；涉及共享工作区、切换 Agent、额度不足或接手工作时按 `workspace-handoff` Skill 执行。
- 软硬规则分离：保持本文件与 `AGENTS.md` 精简，只将零例外红线放入 Claude Code Hooks / deny rules / 确定性校验脚本；风格偏好与阶段性提醒不塞进硬规则文件。
- 子代理（subagent）仅用于只读的搜索与定位；不得用来扩大任务范围或增加额外审查轮次。
- Plan 模式只用于跨多个模块或需要用户授权的任务；普通任务直接实施。
- Claude Code 的权限设置（允许执行的命令等）不替代 AGENTS.md 第 3 节授权边界。
- 与 Codex 分工时，职责与约束同 AGENTS.md 第 4 节，不因客户端不同而改变。
