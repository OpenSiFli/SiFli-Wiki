"""Self-contained local comparison for a preview batch."""
from difflib import unified_diff
from html import escape
from pathlib import Path
from wiki_text import DOCS
from translate import save_bytes


def show_preview(wiki,batch,updates):
    if not updates:
        return
    def link(f,label):
        return '<a target="_blank" rel="noopener" href="'+escape(f.resolve().as_uri(),quote=True)+'">'+escape(label)+'</a>'
    doc=[]
    assets=[]
    nav=[]
    review=[]
    for k,b in updates.items():
        dst=wiki.dest(k)
        current=wiki.en/dst
        original=wiki.zh/k
        draft=batch/dst
        if not k.endswith(DOCS):
            assets.append('<li>'+link(draft,dst)+' <small>'+str(len(b)//1024)+' KB</small></li>')
            continue
        key='f'+str(len(doc)+1)
        status='更新' if current.is_file() else '新增'
        if k in wiki.renamed:
            status='改名'
            current=wiki.en/wiki.renamed[k]
        nav.append('<a href="#'+key+'">'+escape(Path(dst).name)+'</a>')
        old=current.read_text(encoding='utf-8-sig').splitlines() if current.is_file() else []
        text=b.decode('utf-8-sig')
        new=text.splitlines()
        rows=[]
        if old:
            for line in list(unified_diff(old,new,n=2,lineterm=''))[2:]:
                cls={'+':'good','-':'bad','@':'meta'}.get(line[0:1],'')
                rows.append('<span class="'+cls+'">'+escape(line)+'</span>')
        else:
            rows.append(escape(text))
        pair='<div class="pair"><div><h3>中文原文</h3><pre>'+escape(wiki.source_text[k])+'</pre></div><div><h3>英文预览</h3><pre>'+escape(text)+'</pre></div></div>'
        links=[link(original,'中文源文件'),link(draft,'英文预览文件')]
        if current.is_file():
            links.append(link(current,'现有英文文件'))
        doc.append('<article id="'+key+'"><h2><b>'+status+'</b>'+escape(dst)+'</h2><div class="links">'+' '.join(links)+
                   '</div><details'+(' open' if old else '')+'><summary>'+('英文修改对照' if old else '完整英文')+
                   '</summary><pre class="diff">'+'\n'.join(rows)+'</pre></details><details'+('' if old else ' open')+
                   '><summary>中英文并排查看</summary>'+pair+'</details><a class="up" href="#top">回到顶部 ↑</a></article>')
        for rule in wiki.cfg.get('review_notes',{}).get(k,[]):
            if rule['match'] in wiki.source_text[k]:
                review.append('<li><a href="#'+key+'">'+escape(Path(k).name)+'</a>　'+escape(rule['note'])+'</li>')
    start="""<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>SiFli Wiki · 英文同步预览</title><style>
*{box-sizing:border-box}body{background:#f4f7fb;color:#1b334a;font:15px/1.6 "Segoe UI","Microsoft YaHei",sans-serif;margin:0}
main,header div{max-width:1420px;margin:auto;padding:18px 28px}header{background:#153650;color:white;border-top:4px solid #4ac6ac}h1,h2,h3,p{margin:5px 0}
h1{font-size:25px}h2{font-size:17px;overflow-wrap:anywhere;margin:0 0 8px}h3{font-size:14px;color:#49627b}
section,article{background:white;border:1px solid #d8e2eb;border-radius:10px;margin-bottom:16px;padding:16px 20px;scroll-margin:12px}
b{display:inline-block;background:#e4f6f0;color:#0a6c55;padding:2px 8px;border-radius:4px;font-size:13px;margin-right:9px}small{color:#5e7487}
a{color:#075ba4;text-underline-offset:3px;overflow-wrap:anywhere}nav,.links{display:flex;gap:5px 18px;flex-wrap:wrap;margin:8px 0 14px;font-size:14px}
nav a{padding:3px 7px;border-radius:5px;background:#f1f6fc;text-decoration:none}.pair{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;max-height:74vh;overflow:auto}
pre{margin:0;padding:12px;background:#f7f9fb;white-space:pre-wrap;overflow-wrap:anywhere;font:14px/1.65 Consolas,"Microsoft YaHei",monospace}
.diff{max-height:60vh;overflow:auto}.good{color:#09583d;background:#ddf8ec}.bad{color:#952c25;background:#ffebe7}.meta{color:#336995}
summary{font-weight:600;cursor:pointer;padding:9px 0}details{border-top:1px solid #e2e9f0}.up{display:block;font-size:13px;margin-top:10px;text-align:right}
li{overflow-wrap:anywhere}ul{margin:6px 0;padding-left:20px}.review{background:#fff7e7;border-color:#e6d7b2}.review h2{color:#845414}
@media(max-width:750px){main,header div{padding:12px}section,article{padding:12px}.pair{grid-template-columns:minmax(0,1fr)}pre{font-size:13px}h1{font-size:21px}}
</style></head><body id="top"><header><div><h1>SiFli Wiki · 英文同步预览</h1>"""
    result=start+f'<p>{len(doc)} 份英文文档　·　{len(assets)} 个附件　·　仅预览，正式文件尚未写入</p></div></header><main>'
    result+='<section><h2>本批页面</h2><nav>'+''.join(nav)+'</nav><p>展开“中英文并排查看”可核对原文。绿色行表示加入，红色行表示移除。正式同步会重新读取当前中文和例外配置。</p></section>'
    if review:
        result+='<section class="review"><h2>建议核对</h2><ul>'+''.join(review)+'</ul></section>'
    result+=''.join(doc)+'<section><h2>附件</h2><ul>'+''.join(assets)+'</ul></section></main></body></html>'
    save_bytes(batch/'英文同步预览.html',result.encode('utf-8'))
