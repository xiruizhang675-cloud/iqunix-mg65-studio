# 参与贡献 (Contributing)

欢迎任何形式的 Issue、PR、体验建议以及对其他 VIA 键盘的适配贡献！

## 开发调试流程
1. Fork 本仓库并在本地运行 `pnpm install`。
2. 运行 `pnpm dev` 启动热重载开发窗口。
3. 提交代码前请确认类型检查与构建通过：
   ```bash
   npx tsc --noEmit
   pnpm run build
   ```

## 适配其他 VIA v11 键盘的思路
如果你想基于本项目适配其他同系列或标准 VIA v11 键盘，主要只需修改以下文件：
- `shared/mg65-layout.ts`：替换目标键盘的 `VID`、`PID`、矩阵行列数、实体按键坐标、自定义键码与灯效列表。
- `src/components/KeyboardCanvas.tsx`：按目标键盘的外观调整键帽样式或右侧功能区组件。
- `electron/via-hid.ts`：若目标固件使用不同的 RGB Channel 或协议版本（如 v9 / v12），调整对应常量即可。
