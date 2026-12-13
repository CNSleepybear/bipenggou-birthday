# 毕棚沟 · 和你再走一次

**[在线漫游](https://cnsleepybear.github.io/bipenggou-birthday/)** · [插画素材和提示词](assets/valley/ART.md) · [MIT 许可](LICENSE)

一份可以在浏览器里散步的生日礼物。沿着栈道经过龙王海、红石滩和磐羊湖，打开三个红信箱，等湖边的灯串亮起，吹蜡烛，读一封信。

![毕棚沟的雪山、彩林和湖边的两个人](previews/screen.jpg)

## 做一份自己的礼物

1. 打开[在线演示](https://cnsleepybear.github.io/bipenggou-birthday/)，点封面右下角的羽毛笔，或在电脑上按 **Ctrl + Shift + E**。
2. 改称呼、落款和生日信。点三张插画可换成自己的照片，也可以只改文字。
3. 选 **导出礼物 HTML**，用 Chrome 或 Edge 打开下载好的文件检查一遍，把这个文件私下发给对方。对方无需联网或安装开发工具。

「保存」仅保存到当前浏览器。照片压缩和打包在本机完成。导出文件内含可读取的照片和信件原文，**请勿将私人配置或导出的礼物提交到公开仓库**。本仓库使用示例文案和插画。

| 沿湖漫游 | 夜晚许愿 |
| --- | --- |
| ![栈道](previews/scene.jpg) | ![生日餐桌](previews/wish.jpg) |

## 操作

| 想做什么 | 怎么操作 |
| --- | --- |
| 行走与环顾 | 方向键、WASD、滚轮、触屏箭头或点栈道。拖动环顾，Shift 加速 |
| 找信箱 | 点信箱、地名、底部按钮或按 E。按空格暂停自动行走 |
| 换视角与拍照 | 眼睛按钮或 C 切换双人跟随和第一人称。指南针回正，相机保存风景照 |
| 重读明信片 | 右上角旅行手记。地图上的爱心标出当前位置 |
| 许愿 | 集齐三张后去湖边，按住按钮约 1.6 秒，或聚焦按钮并长按回车或空格 |

## 本地开发

使用 Node.js 20 或更新版本。Three.js 已随项目提供，启动和打包均无需安装依赖。

```sh
git clone https://github.com/CNSleepybear/bipenggou-birthday.git
cd bipenggou-birthday
npm start
```

打开 [本机编辑页](http://127.0.0.1:7102/)。执行 `npm run build` 会从 `config.js` 和项目资源生成单文件离线版。直接双击源码中的 `index.html` 可能受本地模块限制。3D 需要 WebGL 2，不支持时自动进入明信片模式。

用本机 Chrome 和 Playwright 做可选流程测试，先执行 `npm install --no-save --package-lock=false playwright` 和 `npm run build`，再执行 `node tests/smoke.cjs file walk all` 或 `node tests/smoke.cjs file walk all phone`。测试会将截图保存到 `tests/output`。

## 实现与致谢

- `valley.js` 实现栈道、人物、镜头和湖面反射。`details.js` 生成草甸、飞鸟、信箱和餐桌。手记地图与 3D 场景共用地形函数。
- `gift.js` 管理游览、音乐盒、许愿和本地编辑。`pack.js` 将模型代码、贴图和信件打包到一份 HTML。
- 路线取材于[毕棚沟的湖泊、彩林和红石](https://www.bipenggou.com/spots/)，地形与距离做了艺术化处理。视角切换、环境细节和性能分档的思路受到 blendi 的 The Wandering House 启发。封面、明信片及部分贴图使用 AI 辅助生成。
- 项目采用 [MIT 许可](LICENSE)。Three.js 保留其[原始许可](vendor/THREE-LICENSE.txt)。

