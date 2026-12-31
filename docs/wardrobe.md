# 赛道衣橱 · Track Wardrobe

[浏览人设图 / Open the lookbook](https://track-lookbook.awakebeak256.chatgpt.site)

先搭好自己的 KartSim 源码版和服务。在本仓库根目录执行下面的命令。以林间采集为例，启动后选择低音炮 V1，将网页地址的查询部分替换为 `?skin=claude&outfit=classic&routeBike=forest`。

With your own KartSim checkout and services running, run these commands in this repository. Select Low Bass V1 (1449) and use the query above for Forest Forager.

```sh
node cli/kartmod.mjs link /path/to/KartSim
node cli/kartmod.mjs enable claude-lady --allow-code
node cli/kartmod.mjs enable claude-lady-forest --allow-code
node loader/dev.mjs
```

每次选一行。替换上面第三条命令中的包名，纯数据包可省去 `--allow-code`。船长装须先启用海盗短装。切换启用列表后重启开发服务。

Pick one row. Use its package in the third command and restart the dev server after enabling packages. Data-only packs do not need code permission. Enable Pirate before Captain.

| 服装 / Look | Additional mod | URL query |
|---|---|---|
| 经典装 · Classic | — | `?skin=claude&outfit=classic` |
| 蓬蓬裙 · Dress | claude-lady-dress | `?skin=claude&outfit=dress` |
| 赛车服 · Racing | claude-lady-racing | `?skin=claude&outfit=racing` |
| 海盗短装 · Pirate | claude-lady-pirate | `?skin=claude&outfit=pirate` |
| 海盗船长 · Captain | claude-lady-captain | `?skin=claude&outfit=captain` |
| 炼金术士 · Alchemist | claude-lady-alchemist | `?skin=claude&outfit=classic&alchemist=1&hair=felix` |
| 蒸汽朋克 · Steampunk | claude-lady-steampunk | `?skin=claude&outfit=classic&steamBike=1` |
| 墨绿礼服 · Emerald Gown | claude-lady-estate | `?skin=claude&outfit=classic&estateBike=1` |
| 晴日轻装 · Sunny Streetwear | claude-lady-city-wave | `?skin=claude&outfit=classic&routeBike=city-wave` |
| 林间采集 · Forest Forager | claude-lady-forest | `?skin=claude&outfit=classic&routeBike=forest` |

后五款请用低音炮 V1，保留 `outfit=classic`。请勿同时设置多个造型开关。可选喝茶动作需要先运行 `node cli/kartmod.mjs enable claude-lady-finish`，再在地址后加 `&celebrate=tea`。图鉴展示设计稿，实机中的骑姿和手持物会有区别。

For the last five looks use Low Bass V1 and keep `outfit=classic`. Use only one look selector. For tea, enable `claude-lady-finish` and append `&celebrate=tea`. Illustrations show design poses. Riding poses and handheld props vary in game.

## 文件来源 / Provenance

海盗装与船长装共用自制皮帽网格和帽面图片。五款主题服装使用预先打包的 JavaScript，包含自制车手网格、发片、衣服和光照数据。晴日轻装和林间采集各自只装配一款。游戏骨架、车和赛道在本机加载。请参阅 [许可](../LICENSES.md)。

Pirate and Captain share a custom hat mesh and texture. The five themed add-ons ship prebuilt JavaScript with rider geometry, hair, garments and baked lighting. The bike, track and driving skeleton come from your own game. See [licenses](../LICENSES.md) and the [Three.js notice](three-LICENSE.txt).
