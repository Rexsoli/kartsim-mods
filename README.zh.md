# KartSim Mods（中文）

给你自己那份 KartSim 做和分享 mod 的独立工具包：车手、服装、车辆涂装、动作和表情。**它不修改 KartSim**：只读取你本机的 KartSim 源码，把自己的页面构建到本文件夹的 `build/`。想还原，直接打开原版，或在网址后加 `?mods=off`。

> 状态：早期。清单格式、命令行和编辑器已测试可用；加载器已写好，还没有在真实 KartSim 上构建验证；我们自己的 mod 正在移入。

## 快速开始

```bash
node cli/kartmod.mjs link /你的/KartSim路径      # 只读
node cli/kartmod.mjs enable 某个mod              # 先把 mod 放进 mods/
(cd /你的/KartSim路径/client && npm install)    # 只需一次
node loader/build.mjs                            # 生成 ./build/（不要提交）
```

用任意静态服务器打开 `editor/index.html`，可以新建、导入、预览、检查、打包 mod。

## 自带的 mod

| mod | 内容 | 带代码 |
|---|---|---|
| `claude-lady` | 车手模型、六个表情、坐姿和冲线抱胸动作 | 是 |
| `claude-paint` | 三辆车的配色和车身标志 | 是 |

哪些在包里、哪些在运行时从你的游戏里读：见 [docs/provenance.md](docs/provenance.md)。洋裙、赛车手服之后加入。

## 自己做一个 mod

1. `node cli/kartmod.mjs new my-mod`，或用编辑器。
2. 编辑 `mods/my-mod/mod.json`（见 [docs/format.md](docs/format.md)），把图片、模型、参数放进文件夹，列在 `data` 里。
3. `validate` 检查，`pack` 打包成 `out/my-mod-0.1.0.kartmod`。
4. 分享 `.kartmod` 文件或文件夹。

## 安全

- 没有 `code` 的 mod 只含数据（图、模型、参数）。带代码的 mod 默认关闭，要用 `--allow-code` 明确启用，编辑器导入时会提示“这个 mod 会运行代码”；编辑器本身从不运行 mod 代码。
- 解包时拒绝写到 mod 文件夹外面的路径。
- 不要上传游戏原版文件，见 [docs/rules.md](docs/rules.md)。

## 声明

爱好者作品，非官方，与 OpenAI、Anthropic 和游戏公司无关；标志和角色归各自所有者，仅限非商用。部分图片由 ChatGPT 生成。

## 许可证

代码 MIT，模型和图片 CC BY-NC 4.0（署名、不可商用）。细节和不在授权范围内的内容（标志、KartSim）见 [LICENSES.md](LICENSES.md)。
