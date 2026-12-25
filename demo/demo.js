const answer = document.querySelector('#answer');
const citations = CiteKit.createCitations(answer, {
  sourcesTarget: document.querySelector('#sources'),
});
const sources = [
  {
    id: 1,
    title: 'Third national intangible heritage list',
    publisher: 'State Council of China',
    quote: 'The third national list was published in 2011. It lists Ru porcelain firing under the entries for Ruzhou and Baofeng.',
    url: 'https://zwgk.mct.gov.cn/zfxxgkml/fwzwhyc/202012/t20201206_916812.html',
    links: [
      {title: 'Ruzhou project record', url: 'https://www.ihchina.cn/project_details/14705.html'},
      {title: 'Baofeng project record', url: 'https://www.ihchina.cn/project_details/14704.html'},
    ],
  },
  {
    id: 2,
    title: 'Local overview of Ru porcelain firing',
    publisher: 'Pingdingshan Bureau of Culture, Radio, TV and Tourism',
    quote: 'The final paragraph of the local overview gives 2010 for inclusion in the third national list.',
    url: 'https://wglj.pds.gov.cn/contents/12740/241489.html',
  },
];
const content = [
  'Ru porcelain firing was included in the **third national list in 2011**. The list records the craft for both Ruzhou and Baofeng.[1]',
  'A local overview gives 2010.[2] The State Council notice is the publication that establishes the official listing year.[1]',
].join('\n\n');

citations.render({content, sources});

const replay = document.querySelector('#replay');
const status = document.querySelector('#status');
replay.addEventListener('click', () => {
  replay.disabled = true;
  status.textContent = 'Streaming answer…';
  citations.reset();
  const chunks = content.match(/.{1,8}|\n/g);
  let next = 0;
  const timer = setInterval(() => {
    if (next === 9) citations.addSources(sources.slice(0, 1));
    if (next === 34) citations.addSources(sources.slice(1));
    citations.append(chunks[next++]);
    if (next < chunks.length) return;
    clearInterval(timer);
    replay.disabled = false;
    status.textContent = 'Answer complete';
  }, 42);
});
