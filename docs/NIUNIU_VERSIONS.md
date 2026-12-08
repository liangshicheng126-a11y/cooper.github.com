# niuniu 演示（cooperliang.top/niuniu/）— 版本记录与回退指南

niuniu 的所有文件都在 `public/niuniu/` 里，和网站其他页面互不影响。
每次改动推送到 `main` 都会留下一条 git 记录，GitHub Pages 会在推送后约 1–3 分钟自动更新线上页面。

## 版本列表

| 版本 | 记录编号（commit） | 日期 | 内容 |
|---|---|---|---|
| v1 | `7cc53a6` | 2026-12-06 | 首版上线：首页 + 底部导航 4 个主页面（社牛、地图、聚牛、我的） |
| v2 | `8d07aef` | 2026-12-07 | 加入完整消息模块；修复订场跨年时的月份显示 |
| v3 | `02e956d` | 2026-12-07 | 加入笔记详情、发布、草稿、个人主页；点赞改红心 |
| v4 | `02d8516` | 2026-12-08 | 加入个人中心二级页；客服三个按钮文字居中、「全部」Tab 下划线、钱包卡片移到余额下方 |
| v5 | `4017e8f` | 2026-12-08 | 更新消息、笔记、我的、地图页面；搜索栏顶部去掉白色卡片 |

以后每完成一批改动，在表格末尾加一行。

## 回退方法：只把 niuniu 恢复到某个版本

不影响网站其他页面，也不删除任何历史（回退本身也是一条新记录，随时可以再"回退的回退"）。

```bash
git checkout main && git pull
git checkout <记录编号> -- public/niuniu     # 例如 02e956d 回到 v3
git commit -m "Roll back niuniu demo to v3 (02e956d)"
git push origin main
```

## 只撤销某一次改动（保留之后的其他改动）

```bash
git revert <那次改动的记录编号>
git push origin main
```

## 查看全部改动记录

```bash
git log --oneline -- public/niuniu
```
