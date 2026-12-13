const labels={ko:['아카식 기록관','모든 이야기가 지식이 되는 곳.','공식 공개 세계','별의 가족'],en:['Akashic Intelligence','Where Every Story Becomes Knowledge.','Official public worlds','Family of Stars'],ja:['アカシック記録館','すべての物語が知識になる場所。','公式公開世界','星の家族']};
export function renderAkashic(html,lang,worlds){
 const [name,summary,worldLabel,familyLabel]=labels[lang],prefix=lang==='ko'?'':'../';
 const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const list=worlds.map(w=>'<li><a href="'+esc(w.url)+'" target="_blank" rel="noopener noreferrer">'+esc(w.name)+'</a></li>').join('');
 const section='    <section id="akashic-intelligence" aria-labelledby="akashic-title">\n      <p class="akashic-kicker">AKASHIC INTELLIGENCE · KNOWLEDGE · PROVENANCE · CONTINUITY</p>\n      <h2 id="akashic-title">'+name+'</h2>\n      <p>'+summary+'</p>\n      <div class="akashic-fallback"><h3>'+worldLabel+'</h3><ul>'+list+'</ul><a href="#family-of-stars">'+familyLabel+'</a></div>\n    </section>\n';
 return html.replace('</head>','  <link rel="stylesheet" href="'+prefix+'src/components/akashic-intelligence.css">\n</head>').replace(/(<a href="#family-of-stars">[^<]*<\/a>)/,'$1<a href="#akashic-intelligence">'+name+'</a>').replace('    <section id="about"',section+'    <section id="about"');
}
