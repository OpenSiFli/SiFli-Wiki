"""Extract the text that is safe to translate from SiFli's MyST/RST sources."""
from __future__ import annotations

from collections import Counter, defaultdict
from dataclasses import dataclass
from difflib import SequenceMatcher
import posixpath
import re
from urllib.parse import unquote, urlsplit

CN = re.compile(r'[\u3400-\u9fff]')
DOCS = ('.md', '.rst')
FENCE = re.compile(r'^(\s*)(`{3,}|~{3,}|:{3,})\s*(?:\{([\w:-]+)\})?(.*)$')
RST = re.compile(r'^(\s*)\.\. ([\w-]+)::\s*(.*)$')
OPTION = re.compile(r'^(\s*:[\w-]+:\s*)(.*)$')
MARK = re.compile(r'@@(\d+)@@')
NUMBER = re.compile(r'\d+(?:\.\d+)*')
TECH = re.compile(r'(?<![A-Za-z0-9_])(?:SF(?:32|30)\w*(?:-\w+)*|(?:P[AB]|GPIO|QSPI|UART|I2C|SPI|VDDIO|PWM|ADC)_?\d+[A-Za-z0-9_]*|0x[\da-fA-F]+|[A-Za-z]\w*_\w+)(?![A-Za-z0-9_])',re.ASCII|re.I)
# Every named group is also a link destination that can be remapped locally.
PROTECT = re.compile(
    r'(?P<md>\]\((?:[^()\n]|\([^()\n]*\))*\))|(?P<def>^\[[^]\n]+\]:[ \t]*.+$)'
    r'|(?P<rst><(?:https?://|[./]|[^\s<>]*[/#])[^<>]*>)'
    r'|(?P<parameter><(?![a-zA-Z][\w:-]*\s+[\w:-]+=)[^<>\n]*[\u3400-\u9fff][^<>\n]*>)'
    r'|(?P<html></?[a-zA-Z][a-zA-Z0-9-]*(?:\s[^<>]*)?/?>)'
    r'|(?P<url>https?://[^\s<>"，。；）]+)'
    r'|(?P<ref>\]\[[^]\n]+\])|``[^`]*``|`[^`\n]+`(?!_)|\{[\w:-]+\}`[^`]+`'
    r'|:[\w:-]+:`[^`]+`|&(?:\w+|#\d+);|[a-zA-Z0-9._+-]+@[\w.-]+\.[a-zA-Z]+'
    r'|\\[|*`\[\]]|\*\*|__|`__?|`|\[|\]|[|]|!\[|\$\$[^$]*\$\$|\$[^$]+\$'
    r'|\{[A-Za-z0-9_.:-]+\}|@@\d+@@')
RAW = {'code', 'code-block', 'literalinclude', 'raw', 'math', 'mermaid', 'sourcecode', 'parsed-literal'}
DIRECT = {'image', 'figure', 'include', 'download', 'literalinclude'}
WIKI = 'https://wiki.sifli.com/'


def local_doc(page, dest):
    """Resolve a local Sphinx target, leaving fragments out of page identity."""
    path = unquote(dest.split('#')[0].split('?')[0]).rstrip('/')
    if not path or '://' in path or path.startswith('//'):
        return ''
    path = posixpath.normpath(posixpath.join(posixpath.dirname(page), path)).lstrip('/')
    return remove_ext(path)


def remove_ext(path):
    return re.sub(r'\.(?:rst|md|html)$', '', path, flags=re.I)


def map_dest(page, dest, cfg, docs, learned):
    if not dest:
        return dest
    for rules in (cfg['page_links'].get(page, {}), cfg['links']):
        if dest in rules:
            return rules[dest]
    if dest in learned:
        return learned[dest]
    paths = {remove_ext(k): remove_ext(v) for k, v in cfg['paths'].items()}
    if dest.startswith((WIKI, 'http://wiki.sifli.com/')):
        x = urlsplit(dest)
        p = remove_ext(unquote(x.path).strip('/'))
        if p in docs and not p.startswith(('en/', '_static/', '_images/')):
            # Do not invent a translated fragment. Use a page-specific rule for those.
            if x.fragment:
                return dest
            return WIKI+'en/'+paths.get(p,unquote(x.path).lstrip('/').removesuffix('.html'))+(
                '.html' if x.path.endswith('.html') else '')+('?' + x.query if x.query else '')+('#'+x.fragment if x.fragment else '')
        return dest
    if re.match(r'(?:\w+:|//|#)', dest):
        return dest
    key = local_doc(page,dest)
    if key in paths:
        source = cfg['paths'].get(page,page)
        base = posixpath.dirname(source) or '.'
        new = '/'+paths[key] if dest.startswith('/') else posixpath.relpath(paths[key],base)
        tail = re.search(r'(\.(?:md|rst|html))?([?#].*)?$',dest)[0]
        return new + tail
    return dest


def inline(text, mapper):
    protected = []
    def stash(m):
        val = m[0]
        # A Sphinx doc role has visible prose and a separate, protected target.
        # Keep implicit titles and other roles opaque, including Chinese filenames.
        if val.startswith(':doc:`'):
            role = re.fullmatch(r':doc:`([^`<>\n]+?)([ \t]*)<([^`<>\n]+)>`', val)
            if role and role[1].strip() and role[3].strip() and not MARK.search(role[1]):
                first = len(protected)
                protected.extend([':doc:`', role[2]+'<'+mapper(role[3])+'>`'])
                return f'@@{first}@@'+role[1]+f'@@{first+1}@@'
        if m.lastgroup == 'parameter':
            first=len(protected)
            protected.extend(['<','>'])
            return f'@@{first}@@'+val[1:-1]+f'@@{first+1}@@'
        if m.lastgroup == 'md':
            val = ']('+mapper(val[2:-1])+')'
        elif m.lastgroup == 'rst':
            val = '<'+mapper(val[1:-1])+'>'
        elif m.lastgroup == 'html':
            val = re.sub(r'(\b(?:src|href)\s*=\s*["\x27])([^"\x27]+)(["\x27])',
                         lambda h:h[1]+mapper(h[2])+h[3],val,flags=re.I)
        elif m.lastgroup == 'url':
            val = mapper(val)
        elif m.lastgroup == 'def':
            pre, url = re.match(r'(\[[^]]+\]:\s*)(.*)',val).groups()
            val = pre + mapper(url)
        # Sphinx authors also put figure/table cross-references in inline literals.
        if val.startswith(chr(96)) and CN.search(val):
            val=re.sub(r'^(\x60)(图|表)\s*(?=\d)',lambda q:q[1]+('Figure ' if q[2]=='图' else 'Table '),val)
            val=val.replace('电池供电系列','Battery-powered series').replace('3.3V供电系列','3.3V supply series')
        protected.append(val)
        return '@@%d@@' % (len(protected)-1)
    return PROTECT.sub(stash,text),protected


@dataclass
class Line:
    raw: str
    kind: str = 'raw'
    prefix: str = ''
    body: str = ''
    suffix: str = ''
    dest: str = ''
    group: int = -1

    def split(self, mapper):
        return inline(self.body,mapper)

    def build(self, translated, protected):
        return self.prefix+MARK.sub(lambda m:protected[int(m[1])],translated)+self.suffix


def phrase(raw, kind, pre='', tail='', dest='', group=-1):
    body = raw[len(pre):len(raw)-len(tail)] if tail else raw[len(pre):]
    pad = len(body)-len(body.lstrip())
    pre += body[:pad]
    body = body[pad:]
    return Line(raw,kind,pre,body.rstrip(),body[len(body.rstrip()):]+tail,dest,group)


def parse(text, path, cfg, mapper=lambda s:s):
    result = []
    frames = []
    rst = path.lower().endswith('.rst')
    block = None
    comment = False
    group = -1
    extras = cfg['extra_toc'].get(path,[])
    def end_toc(indent):
        if group != 0:
            return
        for s in extras:
            extra = toc_line(indent+s,group,lambda v:v)
            if extra.dest not in [r.dest for r in result if r.kind=='toc']:
                result.append(extra)
    for raw in text.splitlines():
        st = raw.strip()
        indent = raw[:len(raw)-len(raw.lstrip())]
        if comment or st.startswith('<!--'):
            comment = '-->' not in raw
            result.append(Line(raw))
            continue
        if block and st and len(indent)<=block[0]:
            if block[1]=='toctree':
                end_toc(' '*(block[0]+4))
            block=None
        if not rst:
            m=FENCE.match(raw)
            if frames and m and not m[3] and not m[4].strip() and m[2][0]==frames[-1][0][0] and len(m[2])>=len(frames[-1][0]):
                if frames[-1][1]=='toctree':
                    end_toc(indent)
                frames.pop()
                result.append(Line(raw,'close'))
                continue
            if frames and frames[-1][1] in RAW:
                result.append(Line(raw,'literal'))
                continue
            if m:
                tag=(m[3] or 'code').lower()
                if tag=='toctree':
                    group+=1
                frames.append((m[2],tag))
                pre=raw[:m.start(4)]
                if tag in DIRECT:
                    result.append(Line(pre+m[4].replace(m[4].strip(),mapper(m[4].strip())),'asset',dest=m[4].strip()))
                elif tag in ('table','grid-item-card','admonition','list-table','note','important','warning','tip'):
                    result.append(phrase(raw,'directive:'+tag,pre))
                else:
                    result.append(Line(raw,'open:'+tag))
                continue
        else:
            if block and block[1] in RAW:
                result.append(Line(raw,'literal'))
                continue
            m=RST.match(raw)
            if m:
                tag=m[2].lower()
                block=(len(indent),tag)
                if tag=='toctree':
                    group+=1
                pre=raw[:m.start(3)]
                if tag in DIRECT:
                    result.append(Line(pre+mapper(m[3]),'asset',dest=m[3]))
                elif tag in ('grid-item-card','admonition','table','list-table','rubric','topic','sidebar'):
                    result.append(phrase(raw,'directive:'+tag,pre))
                else:
                    result.append(Line(raw,'open:'+tag))
                continue
        top=block[1] if block else frames[-1][1] if frames else ''
        if not st or st.startswith('.. ') or re.fullmatch(r'[-=~^*+#_]{3,}',st) or re.fullmatch(r'\([^()]+\)=',st):
            result.append(Line(raw,'blank' if not st else 'raw'))
            continue
        opt=OPTION.match(raw)
        if opt and not st.startswith(':doc:`'):
            key=opt[1].strip()
            if key in (':alt:',':caption:',':title:',':description:'):
                result.append(phrase(raw,'option:'+key,opt[1]))
            elif key in (':link:',':img-top:',':target:',':img-bottom:'):
                result.append(Line(opt[1]+mapper(opt[2]),'option:'+key,dest=opt[2]))
            else:
                result.append(Line(raw,'option:'+key))
            continue
        if top=='toctree':
            result.append(toc_line(raw, group, mapper))
            continue
        if re.match(r'^\s*\[[^]]+\]:',raw):
            result.append(Line(phrase(raw,'ref',indent).build(*inline(st,mapper)),'ref'))
            continue
        lead=re.match(r'^(\s*(?:#{1,6}\s+|(?:[-+*]|\d+[.)])\s+(?:-\s+)?|>\s*)?)',raw)[1]
        kind='h'+str(lead.count('#')) if '#' in lead else 'table' if '|' in st else 'li' if lead.strip() else 'text'
        result.append(phrase(raw,kind,lead))
    if block and block[1]=='toctree':
        end_toc(' '*(block[0]+4))
    return result


def toc_line(raw,group,mapper):
    m=re.fullmatch(r'(\s*)(.*?)(\s*)<([^<>]+)>(\s*)',raw)
    if m:
        dest=mapper(m[4])
        return Line(raw,'toc',m[1],m[2],m[3]+'<'+dest+'>'+m[5],dest,group)
    dest=mapper(raw.strip())
    return Line(raw.replace(raw.strip(),dest),'toc',dest=dest,group=group)


def titles(text, path, cfg):
    return [(r.group,r.dest) for r in parse(text,path,cfg) if r.kind=='toc']


def validation_error(src, dst, from_engine=True):
    if not isinstance(dst,str) or not dst.strip() or '\n' in dst or '\r' in dst:
        return '缺失译文或出现换行'
    if CN.search(dst):
        return '译文仍含中文'
    if MARK.findall(src)!=MARK.findall(dst):
        return '保护标记 @@N@@ 缺失、增加或顺序改变'
    a,b=(MARK.sub(' ',s) for s in (src,dst))
    if CN.search(a) and not re.search('[A-Za-z]',b):
        return '译文缺少英文'
    for pattern,name in ((TECH,'型号或引脚'),(NUMBER,'数字')):
        before,after=Counter(pattern.findall(a)),Counter(pattern.findall(b))
        if before!=after:
            reasons=[]
            for label,counts in (('缺少',before-after),('多出',after-before)):
                if counts:
                    reasons.append(label+' '+'、'.join(counts.elements()))
            return name+'不一致，'+'，'.join(reasons)
    if from_engine and (re.search(r'https?://|<[/!a-zA-Z]|`|\||\]\(|\*\*|^#{1,6}\s',b)):
        return '译文增加了网址或格式标记'
    return ''


def valid(src, dst, from_engine=True):
    return not validation_error(src,dst,from_engine)


def signature(line):
    key=line.kind
    if key=='toc':
        return (key,line.group,line.dest)
    if not line.body:
        return (key,line.raw.strip())
    body,pieces=line.split(lambda s:s)
    return (key,tuple(p[:1] for p in pieces),tuple(NUMBER.findall(MARK.sub('',body))))


def parallel(zh, en):
    # Align page structure first. Never pair a changed run with different length by position.
    a=[r for r in zh if r.kind!='blank']
    b=[r for r in en if r.kind!='blank']
    sa,sb=map(lambda seq:[signature(r) for r in seq],(a,b))
    if sa==sb or (len(a)==len(b) and all(x.kind==y.kind for x,y in zip(a,b))):
        return list(zip(a,b))
    matches=SequenceMatcher(None,sa,sb,autojunk=False).get_matching_blocks()
    return [(a[i+k],b[j+k]) for i,j,n in matches for k in range(n)]


def toc_links(old, en, page, cfg):
    """Keep unmoved English external destinations paired within an existing menu."""
    if not old or not en:
        return {}
    bare={**cfg,'extra_toc':{}}
    def external(text):
        grouped=defaultdict(list)
        for row in parse(text,page,bare):
            if row.kind=='toc' and row.dest.startswith(('http://','https://')):
                grouped[row.group].append(row.dest)
        return grouped
    zh,english=external(old),external(en)
    candidates=defaultdict(set)
    for group,original in zh.items():
        other=english[group]
        if len(other)!=len(original):
            continue
        for x,y in zip(original,other):
            if x!=y and y not in original and x not in other:
                candidates[x].add(y)
    return {key:next(iter(values)) for key,values in candidates.items() if len(values)==1}


def reuse(old, en, page, cfg):
    memory=defaultdict(set)
    link_pairs=defaultdict(set)
    if not old or not en:
        return {},{}
    bare={**cfg,'extra_toc':{}}
    zh_rows=parse(old,page,bare)
    en_rows=parse(en,page,bare)
    for a,b in parallel(zh_rows,en_rows):
        if not a.body:
            continue
        if a.kind=='toc' and a.dest!=b.dest:
            continue
        zh_links=[]
        en_links=[]
        src,sp=a.split(lambda url:zh_links.append(url) or url)
        dst,dp=b.split(lambda url:en_links.append(url) or url)
        if len(zh_links)==len(en_links) and signature(a)==signature(b):
            for u,v in zip(zh_links,en_links):
                if (u!=v and (u.startswith(('http://','https://','#')) or '#' in u)
                        and v.count('://')<=1 and u.strip()==u and v.strip()==v and v not in old
                        and (v.startswith(('http://','https://','#')) or '#' in v)):
                    link_pairs[u].add(v)
        if (CN.search(src) and len(sp)==len(dp) and valid(src,dst,False)
                and all(x==y or (x.startswith(('](', '<')) and y.startswith(x[:1])) for x,y in zip(sp,dp))):
            memory[src].add(dst)
    # Also recognize reference definitions and named English manuals independently of line numbers.
    ref=re.compile(r'^\s*\[([^]]+)\]:\s*(https?://\S+)',re.M)
    refs=dict(ref.findall(en))
    for k,url in ref.findall(old):
        if k in refs and refs[k]!=url and url.strip()!=refs[k].strip() and refs[k].count('://')==1:
            link_pairs[url].add(refs[k])
    urls=lambda s:re.findall(r'https?://[^)\s<>"\x27]+',s)
    for u in urls(old):
        if u in en:
            continue
        code=re.search(r'\b(?:DS|UM|PB)\d{4}-',u,re.I)
        if code:
            alt=[v for v in urls(en) if code[0] in v and
                 re.search(r'datasheet|user[ %20]+manual|product[ %20]+brief',unquote(v),re.I)]
            if len(set(alt))==1:
                link_pairs[u].add(alt[0])
    only=lambda d:{k:next(iter(v)) for k,v in d.items() if len(v)==1}
    return only(memory),only(link_pairs)


def unchanged_rows(zh,en,page,cfg,mapper):
    """Reuse existing prose only if its source and layout are still identifiable."""
    if not zh or not en:
        return {}
    bare={**cfg,'extra_toc':{}}
    rows=parse(zh,page,bare)
    right=parse(en,page,bare)
    clean=lambda rs:[r for r in rs if r.kind!='blank']
    a,b=clean(rows),clean(right)
    if len(a)!=len(b) or any(x.kind!=y.kind for x,y in zip(a,b)):
        return {}
    found=defaultdict(set)
    for x,y in zip(a,b):
        if not x.body or not y.body or x.kind=='toc' or x.prefix!=y.prefix:
            continue
        raw,parts=x.split(mapper)
        dst,eparts=y.split(lambda s:s)
        if not CN.search(raw) or CN.search(dst) or MARK.findall(raw)!=MARK.findall(dst):
            continue
        if any(u!=v for u,v in zip(parts,eparts)):
            continue
        if not valid(raw,dst,False):
            # Preserve a legacy spelling only if the text didn't change and the
            # difference consists of decimal digits written as English words.
            original=MARK.sub(' ',raw)
            previous=MARK.sub(' ',dst)
            old=NUMBER.findall(original)
            new=NUMBER.findall(previous)
            known={'one':'1','two':'2','three':'3','four':'4','five':'5','six':'6','seven':'7','eight':'8','nine':'9','ten':'10'}
            spelled=[known[w] for w in re.findall(r'\b(?:one|two|three|four|five|six|seven|eight|nine|ten)\b',previous.lower())]
            if not spelled or Counter(old)!=Counter(new+spelled) or Counter(TECH.findall(original))!=Counter(TECH.findall(previous)):
                continue
        found[x.raw].add(y.raw)
    return {k:next(iter(v)) for k,v in found.items() if len(v)==1}


def manual_pairs(*indexes):
    """Use only unambiguous same-code pairs explicitly listed together in the local indexes."""
    link=re.compile(r'(中文|Chinese|English)\s+<(https://downloads\.sifli\.com/[^<>\s]+/((?:DS|UM|PB)\d{4})-[^<>\s]+\.pdf)>')
    pairs=defaultdict(set)
    for text in indexes:
        for line in text.splitlines():
            links=link.findall(line)
            if len(links)!=2:
                continue
            (label,cn,code),(target,english,other)=sorted(links,key=lambda item:item[0]=='English')
            if label!='English' and target=='English' and code==other and cn!=english:
                pairs[cn].add(english)
    return {cn:next(iter(values)) for cn,values in pairs.items() if len(values)==1}


def render(text, old, en, page, cfg, docs, engine, refresh=False):
    memory,learned=reuse(old,en,page,cfg)
    learned.update(toc_links(old,en,page,cfg))
    # Only infer the language for new single manual links. Preserve explicit language
    # choices, bilingual lists, unchanged legacy destinations and page-specific rules.
    if page.startswith('board/') and page.endswith('.md'):
        for label,url in re.findall(r'\[([^\]\n]+)\]\((https://downloads\.sifli\.com/[^()\s]+\.pdf)\)',text):
            english=cfg.get('manual_pairs',{}).get(url)
            if (english and english not in text and text.count(url)==1 and not (en and url in old)
                    and not re.search(r'中文|英文|Chinese|English|\b(?:CN|EN)\b',label,re.I)):
                learned.setdefault(url,english)
    if refresh:
        memory={}
    mapper=lambda dest:map_dest(page,dest,cfg,docs,learned)
    lines=parse(text,page,cfg,mapper)
    fixed={**cfg['translations'],**cfg['page_text'].get(page,{})}
    unchanged={} if refresh else unchanged_rows(old,en,page,cfg,mapper)
    work=[]
    missing={}
    verbatim={}
    for n,row in enumerate(lines):
        if not row.body:
            continue
        src,protected=row.split(mapper)
        result=src
        if CN.search(src):
            if src not in cfg['page_text'].get(page,{}) and row.raw in unchanged:
                verbatim[n]=unchanged[row.raw]
                continue
            result=cfg['page_text'].get(page,{}).get(src,memory.get(src,fixed.get(src)))
            if result is not None and not valid(src,result,False):
                raise ValueError(f'{page} 第 {n+1} 行固定译文与源文的数字或标记不符')
            if result is None:
                missing.setdefault(src,n+1)
        work.append((n,src,protected,result))
    answers=engine.translate(page,missing)
    output=[r.raw for r in lines]
    for n,raw in verbatim.items():
        output[n]=raw
    for n,src,protected,dst in work:
        if dst is None:
            dst=answers.get(src)
            if not valid(src,dst):
                raise ValueError(f'{page} 第 {n+1} 行翻译缺失或标记、型号、数值不匹配')
        for j,piece in enumerate(protected):
            if piece == ':doc:`':
                def label(value):
                    return value.partition(f'@@{j}@@')[2].partition(f'@@{j+1}@@')[0]
                before,after=label(src),label(dst)
                if before!=after and (not valid(before,after) or re.search(r'[<>`]',after)
                                      or after!=after.strip()):
                    raise ValueError(f'{page} 第 {n+1} 行 :doc: 显示文字异常，请检查译文。')
        if lines[n].kind=='table':
            boundaries=[i for i,v in enumerate(protected) if v=='|']
            def cells(value):
                for j in boundaries:
                    value=value.replace('@@%d@@'%j,'|')
                return [MARK.sub('',s) for s in value.split('|')]
            for before,after in zip(cells(src),cells(dst)):
                if (Counter(TECH.findall(before))!=Counter(TECH.findall(after)) or
                        Counter(NUMBER.findall(before))!=Counter(NUMBER.findall(after))):
                    raise ValueError(f'{page} 第 {n+1} 行的表格数字或型号跨列，请检查译文。')
        output[n]=lines[n].build(dst,protected)
    if page.endswith('.rst'):
        for i,s in enumerate(output):
            if not re.fullmatch(r'([=~^#*\-])\1{2,}',s):
                continue
            before=output[i-1] if i else ''
            after=output[i+1] if i+1<len(output) else ''
            title=before if before.strip() else after
            if title:
                output[i]=s[0]*max(len(s),len(title))
    # Keep English-only figures that fill a known gap in the Chinese original.
    for rule in cfg.get('keep_images',{}).get(page,[]):
        ref=rule['ref']
        if ref in text or not en or ref not in en:
            continue
        hits=[t for t in en.splitlines() if ref in t and '<img' in t]
        positions=[i for i,r in enumerate(lines) if rule['after'] in r.raw]
        if len(hits)!=1 or len(positions)!=1:
            raise ValueError(page+' 中英文专用配图的位置有变化，请核对 keep_images 配置。')
        i=positions[0]
        output[i]+='\n'+hits[0]
    generated='\n'.join(output)+('\n' if text.endswith(('\n','\r')) else '')
    bare={**cfg,'extra_toc':{}}
    actual=parse(generated,page,bare)
    if [(r.group,r.dest) for r in actual if r.kind=='toc']!=[(r.group,r.dest) for r in lines if r.kind=='toc']:
        raise ValueError(page+' 的英文目录校验失败')
    shape=lambda rows:[r.kind for r in rows if re.fullmatch(r'h[1-6]|open:.*|directive:.*|asset|close|literal|option:.*',r.kind)]
    if shape(actual)!=shape(lines):
        raise ValueError(page+' 的标题、代码块或指令结构有变化。')
    if len(output)!=len(lines) or (text.strip() and not generated.strip()):
        raise ValueError(page+' 的行结构校验失败')
    return generated


def outline(text,path,cfg,mapper=lambda s:s):
    rows=parse(text,path,cfg,mapper)
    extra={item['ref'] for item in cfg.get('keep_images',{}).get(path,[])}
    shape=[]
    for row in rows:
        if re.fullmatch(r'h[1-6]|open:toctree|directive:table|asset|open:tip|open:list-table',row.kind):
            shape.append((row.kind,mapper(row.dest)))
        if row.body:
            for img in re.findall(r'<img\b[^>]*?\bsrc=["\x27]([^"\x27]+)',row.body,flags=re.I):
                if img not in extra:
                    shape.append(('img',mapper(img)))
        if path.endswith('.rst') and row.kind=='raw' and re.fullmatch(r'([=~^#*\-])\1{2,}',row.raw):
            shape.append(('heading',row.raw[0]))
    return shape
