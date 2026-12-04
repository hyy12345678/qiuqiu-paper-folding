# 墨纸奇旅 · 球球的折纸大陆 (Qiuqiu's Ink-Fold Land)

[![CI](https://github.com/hyy12345678/qiuqiu-paper-folding/actions/workflows/ci.yml/badge.svg)](https://github.com/hyy12345678/qiuqiu-paper-folding/actions/workflows/ci.yml)
[![Deploy to GitHub Pages](https://github.com/hyy12345678/qiuqiu-paper-folding/actions/workflows/deploy.yml/badge.svg)](https://github.com/hyy12345678/qiuqiu-paper-folding/actions/workflows/deploy.yml)

> **水墨折纸美术 × 《动物森友会》萌系主角 × 《超级马力欧 3D 大陆》式 3D 箱庭闯关**

🎮 **在线试玩（GitHub Pages）**：https://hyy12345678.github.io/qiuqiu-paper-folding/

---

## 游戏特色

- **水墨折纸 × 卡通渲染**：宣纸丝纹与青绿/丹霞淡彩贴图、4 阶任天堂赛璐璐着色、角色暖墨棕轮廓描边与折纸地形锐利折痕线；远景层叠折纸远山、朱砂红日、漂浮祥云与盘旋千纸鹤。
- **萌系折纸主角“球球”**：《动物森友会》软糯大头比例 + 粉桃小三角鼻 + 迷你朱砂折纸纸船小帽；具备动态眨眼、待机左右轻瞥、跑跳欢笑、滑翔惊喜、受击与通关星星眼等丰富表情，空中长按可展开折纸鹤翼滑翔。
- **《超级马力欧 3D 大陆》式 3D 闯关手感**：
  - X/Y/Z 全向 3D 移动 + 固定斜俯视跟随镜头（`Q/E` 微调视角）+ 脚下清晰水墨落点影；
  - 跑跳冲刺、折纸鹤翼滑翔、翻滚与翻滚远跳、空中下压重印冲击波、踩怪高弹与顿帧反馈；
  - 朱砂印章触发 3D 空间逐节展开的**折纸长桥**、木鱼四拍节奏**红蓝翻折板**、折纸莲花弹簧、移动折纸画舟、朱金问号箱（顶出**金鹤折羽**强化）、3 种折纸敌人（墨团小妖 / 可踢壳的折纸甲虫 / 空中垫脚纸鹤）、3 枚金色折纸大星印与终点阶梯牌坊旗杆。
- **两卷完整手工关卡**：
  1. **第一卷 · 1-1 青绿折纸原**：青绿山水日景，主打 3D 折纸长桥展开、莲花弹跳、踩纸鹤拿高空星印与画舟渡谷。
  2. **第二卷 · 1-2 丹霞翻折阁**：丹霞秋墨暖调，主打红蓝木鱼节拍翻折板、纵深秘境折纸桥与高层阁楼冲刺。
- **纯 Web Audio 五声音阶音效**：无需外部音频文件，纯程序化合成古筝五声音阶吃币、折纸咔哒声、木鱼节拍与雅乐通关曲。

---

## 操作方式

### 桌面键盘
| 动作 | 按键 |
| --- | --- |
| 3D 移动 | `W / A / S / D` 或 `方向键` |
| 冲刺 | 按住 `Shift` |
| 跳跃 / 可变跳高 | `空格` / `K` / `Z` |
| 折纸鹤翼滑翔 | 空中长按跳跃键 |
| 翻滚 / 远跳 | 地面 `J` / `X`（翻滚中按跳跃 = 远跳） |
| 空中下压重印 | 空中 `C` / `Ctrl` |
| 微调视角 | 按住 `Q` / `E` |
| 快捷重开 | `R` |

### 移动端触屏
触屏设备会自动显示左下角 360° 虚拟摇杆与右下角「跳 / 滚 / 压」按钮。

---

## 本地运行与构建

```bash
npm install
npm run dev      # 启动本地开发服务器
npm run build    # TypeScript 检查并打包到 dist/
npm run preview  # 本地预览生产构建
```

## 技术栈

- **Three.js** + **TypeScript** + **Vite**
- 自写 3D 轴分离 AABB 物理求解器与脚底投影检测
- 纯程序化 Canvas 宣纸/折纸贴图 + Web Audio 五声音阶音效合成
