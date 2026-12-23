# 快速上手（中文） · [English](GETTING-STARTED.md)

KartSim Mods 给**你自己那份 KartSim** 加车手、服装、车辆涂装和表情包。它不修改 KartSim，也不含任何游戏文件。

## 需要什么
- 能运行的 KartSim（见它的 README：Git LFS、Node.js 22+、Go、MySQL、Redis，或者 Docker）。在它的 `client/` 里运行一次 `npm install`。
- 本工具需要 Node.js **22.2 或更新**。

## 安装并在游戏里看到（5 步）
1. 取得本仓库：`git clone https://github.com/Rexsoli/kartsim-mods && cd kartsim-mods`
2. 指向你的 KartSim（只读）：`node cli/kartmod.mjs link /你的/KartSim路径`
3. 打开 mod。带代码的 mod（`claude-lady`、`claude-paint`）必须自己确认，先看过它们的 `mod.ts`：
   ```
   node cli/kartmod.mjs enable claude-lady --allow-code
   node cli/kartmod.mjs enable claude-paint --allow-code
   node cli/kartmod.mjs enable claude-lady-racing      # 或 claude-lady-dress
   ```
4. 照常启动 KartSim 自己的服务（在 KartSim 文件夹里 `./run-full-local.sh`），再在另一个终端、本文件夹里运行：`node loader/dev.mjs`（端口 8790）。
5. 打开 <http://127.0.0.1:8790/>，登录，开一场比赛。车手是克劳德大小姐，三辆车（白色骑士、等離子 FXT-R、低音炮 V1）换成橙色涂装。

**关掉、还原：** 网址后加 `?mods=off`，或者直接打开 KartSim 自己的页面（8780）。KartSim 一个文件都没改。`node cli/kartmod.mjs disable claude-lady` 把某个 mod 从列表去掉。

同时开两套衣服只会穿一套：用第一个启用的，页面会提示；用 `?outfit=dress`、`?outfit=racing`、`?outfit=classic` 选择。

想要文件而不是开发服务器：`node loader/build.mjs` 生成 `./build/`（里面有 KartSim 代码，不要上传）。

## 不写代码做自己的 mod
例：换掉克劳德大小姐的一张表情图。
1. 在浏览器里打开 `editor/index.html`（在本文件夹运行 `python3 -m http.server`，再开 <http://127.0.0.1:8000/editor/index.html>）。
2. 点 **New**。填 id（`my-face`）、名字、作者。类型选 `rider`，Requires 填 `claude-lady`，Slot 填 `faces`。
3. **Add files** 选你的 PNG，文件名必须和原图一样，例如 `face-2.png`（2048×2048；原图在 `mods/claude-lady/claude/`：0 平常、1 得意、2 大笑、3 难过、9 半闭眼、10 闭眼、11 新纪录）。名字不对就点 **rename**。
4. 点 **Validate** 检查，再点 **Pack**，得到 `my-face-0.1.0.kartmod`。
5. `node cli/kartmod.mjs unpack my-face-0.1.0.kartmod`（解到 `mods/my-face`），`node cli/kartmod.mjs enable my-face`，重启 `node loader/dev.mjs`。她大笑的脸就换成你的了。
6. 分享 `.kartmod` 文件。收到带 `code` 的 mod 会有警告：它会在游戏页面里运行代码，请先读过。

更多：[格式](format.md) · [每个 mod 里有什么](provenance.md) · [规则](rules.md)。
