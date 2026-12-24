# Telegram 手机版长按消息菜单层级架构

## 1. 核心结论

Telegram 手机版长按消息后的菜单，不是“原消息留在列表里，再复制一份消息放到遮罩里”，也不是“消息永远居中、下拉框再用 fixed 追坐标”。

正确的层级模型是：

1. **底层：原聊天页面**
   - 原来的消息列表、顶部栏、输入框仍然存在；
   - 长按后整页冻结，只作为背景，不再响应点击和滚动。

2. **中间层：全屏遮挡层**
   - `position: fixed; inset: 0`，覆盖整个屏幕，包括顶部栏和输入框；
   - 做背景模糊/压暗；
   - 点击空白区域关闭。

3. **最上层：选中的消息 + 下拉框组成的同一个纵向页面**
   - 只有两个矩形，从上到下排列：
     - 选中的消息（唯一展示的消息本体，不是额外复制一份）；
     - 固定间距 `gap`；
     - 下拉框。
   - 消息和下拉框属于同一个整体，一起定位、一起移动；
   - 下拉框永远只出现在消息下方，不使用单独 fixed 坐标去追气泡。

## 2. 位置计算规则

定义：

- `viewportH`：当前可见视口高度（移动端优先 `visualViewport.height`，回退 `window.innerHeight`）
- `originalTop` / `originalBottom`：长按前原消息气泡的屏幕位置（在打开遮罩前快照）
- `menuH`：下拉框高度
- `gap`：消息与下拉框间距
- `topInset`：顶部安全留白
- `bottomInset`：底部安全留白（不能和屏幕底边贴死）
- `naturalMessageH`：消息自然高度

### 2.1 先决定消息高度

消息内容区最大可用高度：

```text
messageMaxH = viewportH - topInset - bottomInset - gap - menuH
```

- 短消息：`naturalMessageH <= messageMaxH`，按自然高度显示；
- 长消息：`naturalMessageH > messageMaxH`，消息高度限制为 `messageMaxH`，内容区内部滚动；
- 整层高度：

```text
stackH = messageHeight + gap + menuH
```

### 2.2 再决定整层是否上抬

原消息下方剩余空间：

```text
spaceBelow = viewportH - bottomInset - originalBottom
```

下拉框需要的空间：

```text
required = gap + menuH
```

只有下方空间不足时才上抬：

```text
lift = max(0, required - spaceBelow)
stackTop = max(topInset, originalTop - lift)
```

等价写法：

```text
if (originalTop + stackH <= viewportH - bottomInset) {
    stackTop = originalTop
} else {
    stackTop = viewportH - bottomInset - stackH
}
stackTop = max(topInset, stackTop)
```

行为结果：

- 下方空间足够：`lift = 0`，消息完全不动；
- 下方空间不足：只上抬刚好够放下拉框的距离，底部保留 `bottomInset`；
- 消息很长：消息内容区内部滚动，整层从底部边界往上排：最下面是底部留白，上面是下拉框，再上面是消息；
- 极短屏幕连最小消息高度都放不下：消息 + 下拉框作为一个整体页面上下滚动。

## 3. 布局与实现原则

- 选中的消息和下拉框必须放在**同一个父容器**内；
- 整层只做一次位移（推荐对整层使用 `transform: translate3d` 或固定层坐标），不要分别给消息和下拉框算坐标；
- 下拉框作为消息下面的普通文档流矩形，菜单高度天然计入整层高度；
- 不再使用“复制一个 `MessageBubble` 到遮罩层 + 原消息留在列表 + 菜单独立 fixed”的三份结构；
- 长消息时限制的是消息内容区高度，消息气泡本身和下方菜单仍完整可见；
- 注意切分模式存在全局 `* { margin: 0 !important; }`，定位、间距不要依赖 `margin`；
- 打开遮罩前先快照原消息位置，避免打开后锁滚动、布局变化导致锚点偏移。

## 4. Telegram 桌面版 UI Automation 层级树实测

读取对象：Telegram Desktop，窗口标题 `‎快搜🔍资源搜索@kuai – (639946)`，主窗口 `class MainWindow`。

### 4.1 消息列表层级

```text
Window (MainWindow)
└─ Group (MainWidget)
   └─ Group (HistoryView::ChatWidget)
      ├─ Group (HistoryView::TopBarWidget)         顶部栏
      ├─ Group (Ui::ElasticScroll)                 消息滚动视口
      │  ├─ List "Messages" (HistoryView::ListWidget)
      │  │  ├─ ListItem                           一条消息
      │  │  │  ├─ DataItem "Sender"               发送者语义
      │  │  │  ├─ DataItem "Reply"                回复语义（有回复时）
      │  │  │  ├─ DataItem "Media type" / "Download" / "Filename" 等
      │  │  │  ├─ DataItem "Message"              消息正文语义
      │  │  │  ├─ DataItem "Delivery"             已读/送达语义
      │  │  │  ├─ DataItem "edited" / "Time"      编辑/时间语义
      │  │  │  └─ ...
      │  │  ├─ ListItem
      │  │  └─ ...（当前共 28 个 ListItem）
      │  ├─ Group (Ui::RpWidget)                   消息区右侧浮层容器
      │  └─ Group (Ui::ElasticScrollBar)           滚动条
      ├─ Group (Ui::ScrollArea)                    底部区域
      └─ Group (Ui::RpWidget)                      输入区
         ├─ Button "Add attachment"
         ├─ Edit "输入关键词，搜索频道、群组和资源"
         ├─ Button "Menu"
         ├─ Button "Hide bot keyboard"
         └─ Button "Record Video Message"
```

观察结论：

- Telegram Desktop 的 `Messages` 是标准 `List`，每条消息对应一个 `ListItem`；
- 消息内部不是“克隆消息组件”结构，而是同一个 `ListItem` 下的多个 `DataItem` 语义节点：`Sender`、`Reply`、`Message`、`Delivery`、`Time` 等；
- `ListItem` 的 `Name` 是整条消息文本的聚合；其 `BoundingRectangle` 就是该消息在原列表中的位置和高度；
- 当前窗口里 `Ui::ElasticScroll` 视口为 `479,381,861,408`；`Messages` 列表整体从 `y=-17741` 延伸到 `y=1509`，说明只有视口附近部分在屏幕内，其余在滚动区外；
- 当前尚未打开下拉框，因此层级树中还没有菜单节点。

### 4.2 下拉框打开后的层级

用户已取消继续读取桌面版下拉框层级树；以下实现按 1～3 节的交互模型落地，不再以桌面版层级树作为依据。

## 5. 前端落地实现（2026-12-21）

### 5.1 文件改动

- `src/components/AiSession/AiChat/ChoosedMessageOverlay.vue`
  - 遮罩层通过 `Teleport to="body"` 挂到 `body`，`position: fixed` 全屏覆盖顶部栏、消息列表和输入框；
  - 不再复制 `MessageBubble` / `SplitMessageBubble`；
  - 长按时把原 `.message-item` DOM 节点（头像 + 气泡整条消息）移动到遮罩层，原位置留下等高占位节点保持列表高度，关闭时原样放回并恢复内联样式；
  - 消息和 `MessageOptionMenu` 放在同一个 `.overlay-stack` 纵向容器内，只对整层做一次定位；
  - 布局计算（含头像宽度 `avatarOffset = avatarWidth + gap`）：
    - `maxBubbleWidth = max(80, viewportW - SIDE_INSET * 2 - avatarOffset)`
    - `messageMaxH = max(96, viewportH - TOP_INSET(16) - BOTTOM_INSET(24) - MENU_GAP(10) - menuHeight)`
    - 消息自然高度超过 `messageMaxH` 时，给原气泡设置 `max-height` + `overflow-y: auto`，实现长消息内部滚动；
    - `stackH = messageH + MENU_GAP + menuHeight`
    - `stackTop = clamp(originalTop, TOP_INSET, viewportH - BOTTOM_INSET - stackH)`：下方放得下时原位不动，放不下才只抬刚好够放下拉框的距离；
    - 下拉框在气泡下方对齐，并用 `avatarOffset + MENU_INDENT` 的 `padding` 缩进，避开消息头像；
    - 极端小屏整层高度超过视口时，用 `.overlay-stage` 撑高，遮罩层作为整页滚动容器，让“消息 + 下拉框”一起上下滚动；
  - `.overlay-stack.is-ready` 使用 `overlay-lift` keyframes，从 `translateY(originalTop - stackTop) scale(0.96)` 弹到原位，抬升时带有轻微回弹；
  - 关闭时先播放退出动画（`overlay-drop` 整层收回原位 160ms，下拉框 `menu-fade-out` 淡出 120ms），180ms 后再恢复原消息 DOM、隐藏菜单并清空状态；`modalStore.hideOverlay()` 不再同步隐藏菜单，避免下拉框来不及淡出；
  - `visualViewport` / `window` 尺寸变化时重新计算布局；
  - 关闭时恢复原消息 DOM、样式和气泡滚动位置；
  - 遮罩点击判定按“真实目标”判断：命中 `.message-item`（头像/气泡）或 `.context-menu` 不关闭，其余区域（包括下拉框左右两侧、消息左右两侧的透明区域）全部关闭；
  - 关闭时在 watcher 内统一清空 `messageOptionMenu.visible` 和 `activeMessageId`，保证同一消息可以再次长按。

- `src/components/AiSession/AiChat/MessageBubble.vue` / `SplitMessageBubble.vue`
  - 长按入口只检查 `messageOptionMenu.visible` / `overlay.visible`，不再用可能残留的 `activeMessageId` 阻止下一次长按；
  - 每次 `touchstart` 先清掉旧定时器，避免旧长按定时器干扰。

- `src/components/AiSession/MessageOptionMenu.vue`
  - 增加 `embedded` 属性；嵌入遮罩层时改为普通文档流（`position: static`），不再用 `fixed` 追消息坐标；
  - 暴露 `measure()` / `menuEl` / `menuWidth`，供外层统一测量菜单高度后计算整层位置；
  - 菜单文字禁止选中（`user-select: none`），嵌入遮罩层时关闭自身缩放淡入，由 `.overlay-stack` 统一执行上弹动画；
  - 点击菜单项关闭遮罩时同步清空 `activeMessageId`，保证同一消息可以再次长按。

- `src/stores/modalStore.js`
  - `overlay` 增加 `anchor`，在 `showOverlay(dom, item)` 里于移动前快照原气泡的 `top/bottom/left/right/width/height`；
  - `overlay.dom` 统一存气泡本体；`hideOverlay()` 清空 `anchor`。

### 5.2 验证

- `npm run build` 构建通过。