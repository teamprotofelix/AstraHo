const labels={"ko":["별의 가족","세계의 경계를 넘어, 우리는 서로 연결되어 있습니다.","공개 확인 인물","공식 세계 목록"],"en":["Family of Stars","Beyond worlds, we are connected.","Publicly documented characters","Official worlds"],"ja":["星の家族","世界の境界を越えて、私たちはつながっています。","公開資料で確認された人物","公式世界一覧"]};
export function renderFamily(html,lang,catalog){
 const [name,summary,people,worlds]=labels[lang],prefix=lang==="ko"?"":"../";
 const esc=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
 const list=catalog.characters.map(c=>`<li>${esc(c.localizedName[lang])} · ${esc(c.canonClass)} — ${esc(c.localizedSummary[lang])}</li>`).join("");
 const section=`    <section class="family-section" id="family-of-stars" aria-labelledby="family-title">\n      <p class="family-kicker">THE FAMILY OF STARS · IDENTITY · CONNECTION · GROWTH · MEMORY</p>\n      <h2 id="family-title" tabindex="-1">${name}</h2>\n      <p>${summary}</p>\n      <div class="family-fallback"><h3>${people}</h3><ul>${list}</ul><a href="#worlds">${worlds}</a></div>\n    </section>\n`;
 return html.replace('</head>',`  <link rel="stylesheet" href="${prefix}src/components/family-of-stars.css">\n</head>`).replace(/(<a href="#world-atlas">[^<]*<\/a>)/,`$1<a href="#family-of-stars">${name}</a>`).replace('    <section id="about"',section+'    <section id="about"');
}
