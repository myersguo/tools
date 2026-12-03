# Excalidraw Slides

用 [Excalidraw](https://excalidraw.com) 手绘画板制作 **HTML 幻灯片**：每一页就是一块 Excalidraw 画板，可新增多页，支持导入 / 导出，导出结果是一个可离线打开的单文件 HTML。

## 功能

- **多页画板**：左侧页面列表，支持新增、复制、删除、拖拽排序（或 ↑↓ 按钮）；每页独立的画布与撤销历史
- **固定页面比例**：16:9 / 4:3 / 16:10，编辑区以虚线框标出页面范围，框外内容导出时被裁剪；「适应页面」一键回到页面视图
- **放映**：工具栏 `▶ 放映` 直接预览，与导出的 HTML 完全一致
- **导出**
  - **HTML 幻灯片**：单文件、无外部依赖（SVG 矢量 + 内嵌字体），可选内嵌可编辑数据
  - **项目文件** `.slides.json`：完整保存
  - 当前页 **SVG** / **.excalidraw**
- **导入**：项目 `.json`、导出的 `.html`（需内嵌可编辑数据）、普通 `.excalidraw` 文件（成为一页）；可选「替换」或「追加到末尾」
- **演讲备注**：每页可写备注，放映时按 `N` 显示
- **自动保存**到浏览器 localStorage

## 放映快捷键（导出的 HTML 内同样适用）

| 按键 | 作用 |
|------|------|
| `→` `↓` `Space` `PageDown` / `←` `↑` `PageUp` | 下一页 / 上一页 |
| `Home` / `End` | 首页 / 末页 |
| `G` | 总览网格（点击跳转） |
| `N` | 显示 / 隐藏备注 |
| `F` | 全屏 |
| `P` | 打印 / 导出 PDF（每页一张） |
| `Esc` | 退出总览 / 退出放映 |

也支持触屏左右滑动、滚轮翻页，URL `#3` 直达第 3 页。

## 本地开发

```bash
npm install
npm run dev      # 会先把 Excalidraw 字体复制到 public/excalidraw-assets（已 gitignore）
npm test         # 单元测试
npm run check    # 测试 + 类型检查 + 构建（CI 使用）
```

生产产物位于 `dist/`，`base` 为相对路径，可部署在任意子目录（GitHub Pages：`/tools/excalidraw-html/`）。

## 结构

```
src/
├── App.tsx                  # 工具栏、导入导出、状态
├── components/
│   ├── SlideEditor.tsx      # 单页 Excalidraw 画板 + 页面范围框
│   ├── SlideList.tsx        # 页面缩略图列表
│   └── Preview.tsx          # 放映（iframe 渲染导出的 HTML）
└── core/
    ├── types.ts             # Deck / Slide 数据模型
    ├── deck.ts              # 页面增删改排、序列化/解析、localStorage
    ├── exportSvg.ts         # 单页 → 固定页面尺寸的 SVG
    ├── exportHtml.ts        # 生成独立放映 HTML / 从 HTML 取回数据
    └── files.ts             # 下载与文件导入
```

## 项目文件格式

```jsonc
{
  "type": "excalidraw-html-deck",
  "version": 1,
  "title": "我的演示",
  "aspect": "16:9",
  "slides": [
    { "id": "...", "background": "#ffffff", "notes": "...", "elements": [/* Excalidraw elements */], "files": {/* 图片 */} }
  ]
}
```
