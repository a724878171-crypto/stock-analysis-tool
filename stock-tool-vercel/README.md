# A股K线分析工具 - Vercel 部署指南

## 📁 文件说明

| 文件/文件夹 | 说明 |
|------------|------|
| `index.html` | 主页（已添加免责声明） |
| `monitor.html` | 监控面板 |
| `terms.html` | 使用条款（新增） |
| `privacy.html` | 隐私政策（新增） |
| `vercel.json` | Vercel 配置文件（新增） |
| `indicators.js` | 技术指标计算 |
| `signals.js` | 信号检测 |
| `sector_strategies.js` | 板块策略 |
| `images/` | 图片资源 |
| `grid/` | 网格回测工具 |

---

## 🚀 部署步骤

### 方式一：通过 GitHub 部署（推荐）

#### 1️⃣ 上传到 GitHub
```bash
# 1. 在 GitHub 创建新仓库（如：stock-analysis-tool）
# 2. 在本文件夹打开命令行：
git init
git add .
git commit -m "Stock analysis tool - public release"
git branch -M main
git remote add origin https://github.com/你的用户名/stock-analysis-tool.git
git push -u origin main
```

#### 2️⃣ 部署到 Vercel
1. 访问 https://vercel.com 并登录（可用 GitHub 账号）
2. 点击 "Add New..." → "Project"
3. 选择 "Import Git Repository"
4. 连接 GitHub，选择 `stock-analysis-tool` 仓库
5. 点击 "Deploy"
6. 等待 1-2 分钟完成部署

#### 3️⃣ 获取访问地址
部署成功后，Vercel 会提供：
- 默认域名：`https://stock-analysis-tool.vercel.app`
- 或自定义域名

---

### 方式二：直接拖拽部署

1. 访问 https://vercel.com 并登录
2. 将整个 `stock-tool-vercel` 文件夹拖拽到 Vercel 部署页面
3. 等待部署完成

---

## ⚙️ 自定义域名（可选）

1. 在 Vercel 项目设置中找到 "Domains"
2. 添加您的自有域名
3. 按照提示配置 DNS 解析

---

## ✅ 功能说明

### 免责声明
- **首次访问**：自动弹出免责声明弹窗
- **顶部横幅**：提醒用户这是学习工具
- **使用条款**：`/terms.html`
- **隐私政策**：`/privacy.html`

### 主要功能
- A股实时K线分析
- 多种技术指标（MACD、RSI、KDJ）
- 信号检测和提醒
- 网格回测工具
- 监控面板

---

## 📌 注意事项

1. **数据来源**：使用公开 API，可能有延迟
2. **仅供学习**：不构成投资建议
3. **HTTPS**：Vercel 自动提供 SSL 证书
4. **CDN 加速**：全球 CDN 自动加速

---

## 🔗 相关链接

- Vercel 官网：https://vercel.com
- GitHub：https://github.com

---

**部署完成后，您就可以将链接分享给任何人了！** 🎉
