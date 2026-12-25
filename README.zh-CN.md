# CiteKit · AI 回答引用组件

[在线演示](https://b612xxxx.github.io/citekit/demo/) · [下载 v0.1.0](https://github.com/B612XXXX/citekit/releases/tag/v0.1.0) · [English](README.md)

CiteKit 把 Markdown 回答里的 `[1]` 这类标记变成可交互的引用。鼠标悬停或键盘聚焦时会显示来源预览。点击、轻触或按 Enter 可展开出处并打开原始网页。组件接收回答和来源数据，可以接入现有的问答页面。

![从回答中的引用编号打开来源预览](demo/citekit.gif)

## 试用

打开[在线演示](https://b612xxxx.github.io/citekit/demo/)，点击 **Replay streaming** 可查看来源记录到达后引用如何更新。也可以解压仓库源码，直接打开 `demo/index.html` 离线试用。

## 安装和接入

在自己的项目里安装 GitHub Release 提供的 npm 包。

```sh
npm install https://github.com/B612XXXX/citekit/releases/download/v0.1.0/citekit-ui-0.1.0.tgz
```

如果项目使用 Vite 等构建工具，在页面放入 `<div id="answer"></div>` 和可选的 `<aside id="sources"></aside>`。

```js
import { createCitations } from 'citekit-ui';
import 'citekit-ui/style.css';

const citations = createCitations(document.querySelector('#answer'), {
  sourcesTarget: document.querySelector('#sources'),
  labels: {
    citation: '引用',
    source: '来源',
    sources: '出处列表',
    openSource: '打开来源',
    close: '关闭引用',
  },
});

citations.render({
  content: '汝瓷烧制技艺于 **2011 年**列入第三批国家级非遗名录。[1]',
  sources: [{
    id: 1,
    title: '国务院关于公布第三批国家级非物质文化遗产名录的通知',
    publisher: '国务院',
    quote: '第三批国家级名录于 2011 年公布。',
    url: 'https://zwgk.mct.gov.cn/zfxxgkml/fwzwhyc/202012/t20201206_916812.html',
    links: [
      { title: '汝州市项目档案', url: 'https://www.ihchina.cn/project_details/14705.html' },
    ],
  }],
});
```

原生 HTML 可通过样式表标签加载 `src/citekit.css`，通过普通脚本标签加载 `dist/citekit.browser.js`，再调用 `CiteKit.createCitations(...)`。分发浏览器脚本时请保留同目录的许可文件。在 React 或 Vue 中，可在元素挂载后创建实例，卸载时调用 `destroy()`。回答容器与来源列表容器的子元素由 CiteKit 管理。

## 流式输出

```js
citations.reset();
citations.append('相关信息见正式通知。[1');
citations.addSources([{ id: 1, title: '国务院名录通知' }]);
citations.append(']');
```

收到文本增量时调用 `append(chunk)`，收到出处数据时调用 `addSources(records)`。两者可按任意顺序到达。后端如果返回完整的最终回答，可用 `render({ content, sources })` 替换整段内容。

## 数据约定

- `id` 使用正整数，与回答里的引用编号对应。同一个编号可以重复出现。未匹配的编号保留为文本。
- `title`、`publisher`、`quote` 分别显示标题、发布者和摘录或摘要。缺少标题时使用来源编号。
- `url` 提供主要出处，`links` 提供更多 `{title, url}`。组件只接受绝对 HTTP(S) 来源地址，并在同一条来源内去重。
- 代码和 Markdown 链接中的方括号保留原样。原始 HTML 按文本显示，Markdown 图片会被略过。
- `sourcesTarget` 的列表只显示回答已引用的来源，按首次出现顺序排列。出处和事实的对应关系由应用提供。

使用 `reset()` 清空回答，使用 `destroy()` 销毁实例并清除相关监听器。预览挂载到 `document.body`，可在 `:root` 或 `body` 上设置 `--citekit-accent`、`--citekit-color-scheme` 等 CSS 变量。完整选项见 [英文 README](README.md#data-and-options)。

## 本地构建与测试

使用 Node.js 20 或以上版本。

```sh
npm ci
npx playwright install chromium
npm test
npm pack
```

可以用 `CITEKIT_BROWSER` 指定本机 Chromium 浏览器的可执行文件路径。

CiteKit 源自 HeritageDatabase。代码和文档采用 [MIT 许可证](LICENSE)，浏览器包中依赖的授权信息见 [第三方声明](THIRD_PARTY_NOTICES.md)。
