# Linux Mint 旧笔记本 + Sakura Frp 部署指南

本指南适用于把**「五合一终极牌桌」**部署在你家中一台闲置的 **Linux Mint** 旧笔记本上，配合 **Sakura Frp** 内网穿透，让中国大陆的朋友**不用装任何软件、打开浏览器就能直接联机**（完全不依赖 PeerJS / Google STUN / GitHub Pages）。

> 硬件要求极低：回合制牌桌后端 + 静态网页总共占内存不到 **50MB**，十年前的双核笔记本也能稳定带动几十个房间。

---

## 一、安装 Git 与 Node.js 20 LTS（Linux Mint 终端）

按 `Ctrl + Alt + T` 打开终端，逐行执行：

```bash
sudo apt update
sudo apt install -y git curl ca-certificates
```

安装 Node.js 20 LTS（如果国内访问 `deb.nodesource.com` 较慢，可先用淘宝 nvm 源或直接用下方命令）：

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
node -v   # 应输出 v20.x.x
npm -v
```

> **提示**：如遇 `npm install` 下载慢，可先切换国内 npm 镜像：
> ```bash
> npm config set registry https://registry.npmmirror.com
> ```

---

## 二、拉取项目并启动本地测试

```bash
mkdir -p ~/apps && cd ~/apps
git clone https://github.com/AGleeman/fusion-tabletop-4p.git
cd fusion-tabletop-4p
npm install
npm run build
npm run server
```

看到以下输出即表示启动成功：

```text
  五合一终极牌桌 · 自建一体化服务器已启动！
  本机访问:   http://127.0.0.1:3000
  局域网访问: http://192.168.x.x:3000
  WebSocket:  ws://127.0.0.1:3000/ws
```

先在同一 Wi-Fi 的手机浏览器打开上面显示的 `http://192.168.x.x:3000` 测试，确认网页和房间大厅显示 **`🟢 自建服已连接`**。测试完按 `Ctrl + C` 停止（下面配置后台常驻）。

> 若 Linux Mint 启用了防火墙（UFW），放行 3000 端口（局域网用；Sakura Frp 走本机 `127.0.0.1` 不受影响）：
> ```bash
> sudo ufw allow 3000/tcp
> ```

---

## 三、配置开机自启（systemd）+ 合盖不休眠

### 1. 游戏服务器开机自启

查询 `node` 绝对路径（通常是 `/usr/bin/node`）：

```bash
which node
```

创建服务文件（把 `<你的用户名>` 换成 `whoami` 的输出）：

```bash
sudo tee /etc/systemd/system/fusion-tabletop.service > /dev/null <<EOF
[Unit]
Description=Fusion Tabletop Game Server
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=$(whoami)
WorkingDirectory=$HOME/apps/fusion-tabletop-4p
Environment=PORT=3000
Environment=HOST=0.0.0.0
ExecStart=$(which node) server/index.mjs
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable --now fusion-tabletop
sudo systemctl status fusion-tabletop
```

查看实时日志：

```bash
journalctl -u fusion-tabletop -f
```

### 2. 合盖不休眠 + 电池保护

编辑 `logind.conf`：

```bash
sudo nano /etc/systemd/logind.conf
```

找到下面三行（去掉开头的 `#` 并改成 `ignore`）：

```ini
HandleLidSwitch=ignore
HandleLidSwitchExternalPower=ignore
HandleLidSwitchDocked=ignore
```

保存退出（`Ctrl+O` 回车，`Ctrl+X`），然后重启服务：

```bash
sudo systemctl restart systemd-logind
```

同时打开 Linux Mint 桌面：**菜单 → 系统设置 → 电源管理**：
- 将「插电时合上盖子」改为 **不执行任何操作**；
- 将「插电时挂起/休眠」改为 **从不**。
- 长期插电建议：若电池可拆卸建议拆下（仅用电源适配器）；不可拆卸则在 BIOS 中把充电上限设为 60%–80%，防止电池鼓包。

---

## 四、配置 Sakura Frp 内网穿透

### 1. 在 Sakura Frp 网页端创建隧道
1. 登录 Sakura Frp 控制台（`https://www.natfrp.com/`）并确认已完成实名认证（国内穿透必须）。
2. 进入 **服务 → 隧道列表 → 创建隧道**：
   - **节点**：选择一个**中国大陆**、延迟低、负载低的普通节点（无需选 HTTP/HTTPS 建站节点，**不需要备案/域名**）。
   - **隧道类型**：选 **`TCP 隧道`**。
   - **本地 IP**：`127.0.0.1`
   - **本地端口**：`3000`
   - **远程端口**：留空自动分配，或填一个你喜欢的空闲端口（记下最终分配的端口）。
   - 创建完成后，记下隧道的 **访问密钥（Token）** 和 **隧道 ID**（在「配置文件」或「启动命令」按钮里可以直接复制形如 `-f xxxxxxxx:123456` 的参数）。

### 2. 在 Linux Mint 安装 `frpc`

先确认 CPU 架构（旧笔记本绝大多数是 `x86_64`，对应 `amd64`）：

```bash
uname -m
```

然后打开 Sakura Frp 控制台 → **软件下载** → **Linux** → 选择对应架构（通常为 `amd64`），复制官方提供的最新下载命令到终端下载并赋予执行权限，放到 `/usr/local/bin/frpc`：

```bash
# 示例（具体下载链接请以 Sakura Frp 控制台「软件下载」页面最新链接为准）：
sudo curl -Lo /usr/local/bin/frpc "<控制台复制的 Linux amd64 下载链接>"
sudo chmod +x /usr/local/bin/frpc
/usr/local/bin/frpc -v
```

### 3. 测试运行并配置 `frpc` 开机自启

先手动测试（把 `<你的Token>` 和 `<隧道ID>` 替换为控制台真实值）：

```bash
/usr/local/bin/frpc -f <你的Token>:<隧道ID>
```

看到日志输出类似 **`隧道启动成功`** 且显示 **`连接地址: xx.frp-xxx.top:12345`**（记住这个地址和端口），按 `Ctrl + C` 停止，改为 `systemd` 后台常驻：

```bash
sudo tee /etc/systemd/system/sakura-frpc.service > /dev/null <<'EOF'
[Unit]
Description=Sakura Frp Client
After=network-online.target fusion-tabletop.service
Wants=network-online.target

[Service]
Type=simple
ExecStart=/usr/local/bin/frpc -f <你的Token>:<隧道ID>
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable --now sakura-frpc
sudo systemctl status sakura-frpc
```

---

## 五、发给朋友联机 & 日常维护

- **发给朋友的网址**：直接发送 `http://<Sakura节点域名>:<远程端口>/`（例如 `http://sh-bgp.frp.example:12345/`）。
  - 注意是 **`http://`**（同源自动走 `ws://.../ws`，**无需 SSL 证书、不触发浏览器拦截、无视 4G/5G/校园网 NAT**）。
  - 房主建房后点击 **「📋 复制邀请链接」** 发给朋友，朋友打开自动直达该房间（带 `?room=房间号`）。
- **以后更新游戏版本**（只需 3 条命令）：

```bash
cd ~/apps/fusion-tabletop-4p
git pull && npm install && npm run build
sudo systemctl restart fusion-tabletop
```

- **排查小贴士**：
  - 打开 `http://<你的地址>:<端口>/api/health`，若返回 `{"ok":true,"mode":"self-host",...}` 说明网页与后端均已连通；
  - 若打不开，分别检查 `systemctl status fusion-tabletop` 和 `systemctl status sakura-frpc`（以及 Sakura Frp 控制台里该隧道是否在线）。
