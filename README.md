# 网页表单助手

一个基于 Chrome Manifest V3 的轻量插件，用来保存当前页面表单模板，并在相同页面一键回填，适合后台录入、运营、客服、销售等重复填表场景。

## 功能

- 扫描当前页面可用表单字段
- 保存当前页面表单内容为模板
- 按当前页面路径匹配模板并一键回填
- 管理已保存模板（重命名、删除）
- 模板数据保存在 `chrome.storage.local`

## 当前支持

- `input[type=text|email|number|tel|url|search|date|datetime-local|month|time|week]`
- `textarea`
- `select`
- `checkbox`
- `radio`

默认不处理以下字段：

- `password`
- `hidden`
- `file`
- `disabled`
- `readonly`

## 项目结构

```text
web-form-helper/
├─ manifest.json
├─ content/
│  └─ content.js
├─ lib/
│  ├─ field-utils.js
│  └─ storage.js
├─ popup/
│  ├─ popup.html
│  ├─ popup.css
│  └─ popup.js
└─ options/
   ├─ options.html
   ├─ options.css
   └─ options.js
```

## 工作方式

### Popup

插件主入口，负责：

- 读取当前页面表单
- 勾选要保存的字段
- 保存模板
- 应用当前页面模板
- 进入模板管理页

### Options

模板管理页，负责：

- 查看全部模板
- 按页面分组展示模板
- 重命名模板
- 删除模板

### Content Script

注入页面并负责：

- 扫描表单字段
- 提取字段值
- 根据模板回填字段
- 触发页面常见表单事件，提升兼容性

## 模板匹配规则

当前版本按 **页面路径** 匹配模板：

- `scopeKey = origin + pathname`

例如：

- `https://example.com/admin/user/create`

这意味着同一个域名下的不同页面默认不会共用模板，优点是更稳、误填更少。

## 本地安装

1. 打开 Chrome
2. 进入 `chrome://extensions/`
3. 打开右上角“开发者模式”
4. 点击“加载已解压的扩展程序”
5. 选择当前项目目录：
   - `D:\WorkSpace\IdeaProject\web-form-helper`

## 使用方法

1. 打开一个包含表单的页面
2. 点击插件图标
3. 点击“读取当前表单”
4. 输入模板名称
5. 勾选要保存的字段
6. 点击“保存模板”
7. 下次回到同一页面时，点击“应用模板”即可回填

## 已知限制

- 当前主要兼容原生表单元素
- 对某些高度定制的前端组件库页面，字段识别或回填可能不完全稳定
- 模板默认保存在当前浏览器本地，不支持云同步
- 目前没有图标资源，适合开发和本地加载阶段使用

## 后续可扩展方向

- 页面级 / 站点级双模板范围
- 模板导入导出
- 字段映射与别名
- 更复杂的后台流程加速能力
- 更完善的 UI 和图标

## 版本

当前版本：`0.1.0`
