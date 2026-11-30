# 肤愈 · 湿疹日记

纯静态网页（HTML + CSS + 原生 JS），**零依赖、无需构建**。数据保存在浏览器本地（localStorage + IndexedDB），服务器只负责托管静态文件。

## 功能
- **看板娘「小愈」**：galgame 式立绘 + 对话框（打字机效果、点击推进），6 种表情会根据你的打卡情况、时间、病情变化做出反应；可以戳她
- **奖励系统**
  - 每日任务：最多 50⭐/天（瘙痒、3 次保湿、用药、部位/诱因、备注、全勤奖励）
  - 好感度等级 Lv.1–8（只增不减），升级有台词
  - 23 个成就（铜 / 银 / 金 / 虹 + 隐藏成就），解锁时弹出动画
  - 回忆相册：6 张特别 CG，达成里程碑（连续 7/30/100 天、保湿一周、POEM 进步、好感度 Lv.4）解锁
  - 奖励兑换：自定义现实奖励（如"奶茶一杯 300⭐"），用星星兑换，有兑换记录
- **今日打卡**：瘙痒 0–10 滑块、睡眠、保湿三次打卡、用药、发作部位、诱因、备注，自动保存，可补记
- **督促机制**：连续打卡环 + 断签保护卡、外用激素连续使用天数提醒、每周 POEM 提醒、导出 .ics 到手机日历
- **趋势**：瘙痒曲线（可触摸查看）、18 周打卡热力图、POEM 分级趋势、诱因相关性分析、用药天数
- **照片**：本地压缩存储、按部位筛选、滑块前后对比
- **就诊报告**：近 4 周汇总，正式样式，可打印 / 另存 PDF
- **响应式**：手机为顶部场景 + 底部导航；电脑（≥980px）为左侧立绘舞台 + 右侧内容
- 白天 / 夜晚主题（可跟随时间）、樱花飘落特效、PWA 离线可用

## 目录
```
index.html / style.css / app.js / sw.js / manifest.webmanifest / icon.svg
assets/chara/   立绘（6 表情）+ bust_ 半身像
assets/cg/      回忆 CG ×6
assets/bg/      白天 / 夜晚背景
```

## 本地预览
```bash
cd eczema-tracker
python -m http.server 8080
# 打开 http://localhost:8080
```
首次体验可在「我的 → 填充演示数据」查看趋势页效果。

## 部署到服务器（Nginx 示例）
1. 上传整个目录到服务器，例如 `/var/www/fuyu`
   ```bash
   scp -r eczema-tracker/* user@your-server:/var/www/fuyu/
   ```
2. Nginx 配置：
   ```nginx
   server {
       listen 80;
       server_name fuyu.example.com;
       return 301 https://$host$request_uri;
   }
   server {
       listen 443 ssl http2;
       server_name fuyu.example.com;
       ssl_certificate     /etc/letsencrypt/live/fuyu.example.com/fullchain.pem;
       ssl_certificate_key /etc/letsencrypt/live/fuyu.example.com/privkey.pem;

       root /var/www/fuyu;
       index index.html;

       location / { try_files $uri $uri/ /index.html; }
       location = /sw.js { add_header Cache-Control "no-cache"; }
       location ~* \.(css|js|svg|webmanifest)$ { add_header Cache-Control "no-cache"; }

       gzip on;
       gzip_types text/css application/javascript image/svg+xml application/manifest+json;
   }
   ```
3. 免费证书：`sudo certbot --nginx -d fuyu.example.com`
4. `sudo nginx -t && sudo systemctl reload nginx`

> **必须用 HTTPS**：Service Worker（离线 / 安装到桌面）只在 HTTPS 或 localhost 下生效。
> 如果服务器在中国大陆，域名需要完成 ICP 备案才能通过 80/443 访问。

## 更新版本
修改代码后，把 `sw.js` 里的 `VERSION` 改一下（如 `fuyu-v2`），用户下次打开即可拿到新版本。

## 隐私
所有记录和照片只存在用户自己的浏览器中，不会发送到服务器。换设备请用「导出备份 → 导入备份」。
