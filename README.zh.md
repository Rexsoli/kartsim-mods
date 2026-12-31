# KartSim Mods（中文）

[![林间采集与晴日轻装人设图](docs/wardrobe.jpg)](https://track-lookbook.awakebeak256.chatgpt.site)

**赛道衣橱**　<https://track-lookbook.awakebeak256.chatgpt.site>

点击上方人设图，浏览全部 10 套服装。[查看服装选择与安装方法](docs/wardrobe.md)

**需要你自己搭好 KartSim 的源码版并能运行；Docker 和在线网站暂不支持。**

给你自己那份 KartSim 做和分享 mod 的独立工具包：车手、服装、车辆涂装、动作和表情。**它不修改 KartSim**：只读取你本机的 KartSim 源码，把自己的页面构建到本文件夹的 `build/`。想还原，直接打开原版，或在网址后加 `?mods=off`。

> 状态：早期。清单格式、命令行和编辑器已测试可用；加载器（开发服务器和构建）已在真实 KartSim 客户端上测过，车手、衣服、车辆涂装都在比赛里亲眼看到；KartSim 自己的登录后端我们没测（用的是它的离线回放页）。见 [docs/testing.md](docs/testing.md)。

## 快速开始

完整步骤和不写代码的教程：**[docs/GETTING-STARTED.zh.md](docs/GETTING-STARTED.zh.md)**（English: [docs/GETTING-STARTED.md](docs/GETTING-STARTED.md)）。

```bash
node cli/kartmod.mjs link /你的/KartSim路径                 # 只读
node cli/kartmod.mjs enable claude-lady --allow-code
node loader/dev.mjs                                        # KartSim 自己的服务先开着；端口 8790
```

## 自带的 mod

| mod | 内容 | 带代码 |
|---|---|---|
| `claude-lady` | 车手模型、六个表情、坐姿和冲线抱胸动作 | 是 |
| `claude-paint` | 三辆车的配色和车身标志 | 是 |
| `claude-lady-dress`、`claude-lady-racing` | claude-lady 的两套衣服（只有数据，一次只穿一套） | 否 |
| `claude-lady-pirate`、`claude-lady-captain` | 海盗短装、船长长外套，共用三角帽 | 否 |
| `claude-lady-alchemist`、`claude-lady-steampunk`、`claude-lady-estate` | 炼金术士、蒸汽朋克、墨绿礼服 | 是 |
| `claude-lady-city-wave`、`claude-lady-forest` | 晴日轻装、林间采集 | 是 |
| `claude-lady-finish` | 可选喝茶动作 | 否 |

哪些在包里、哪些在运行时从你的游戏里读：见 [docs/provenance.md](docs/provenance.md)。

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
