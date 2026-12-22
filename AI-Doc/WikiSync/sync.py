"""Local one-way sync. The Chinese source is always read-only."""
from __future__ import annotations

import argparse
from contextlib import contextmanager
import datetime
from fnmatch import fnmatchcase
import os
import sys
import time
from pathlib import Path, PurePosixPath

from wiki_text import DOCS, parse, render, remove_ext, local_doc, map_dest, outline, toc_links, manual_pairs
from translate import Engine, digest, read_json, save_json, save_bytes

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
VERSION=1
INIT_HINT='尚未建立同步记录。请双击“同步英文.bat”并按回车，或在项目根目录运行“同步英文.bat init”。'


def safe(base,name):
    p=PurePosixPath(name)
    if not name or name=='.' or '\\' in name or ':' in name or p.is_absolute() or '..' in p.parts:
        raise ValueError('无效相对路径 '+name)
    target=base.joinpath(*p.parts)
    if not target.resolve().is_relative_to(base.resolve()):
        raise ValueError('文件超出文档目录 '+name)
    return target


def content(file):
    return file.read_bytes() if file.is_file() else None


def fingerprint(file):
    data=content(file)
    return digest(data) if data is not None else None


def read_text(file):
    return file.read_text(encoding='utf-8-sig')


def write_text_bytes(text,old):
    # Retain local line endings and UTF-8 BOM on existing pages.
    data=text.encode('utf-8')
    if old and b'\r\n' in old:
        data=data.replace(b'\n',b'\r\n')
    if old and old.startswith(b'\xef\xbb\xbf'):
        data=b'\xef\xbb\xbf'+data
    return data


def ignored(name,patterns):
    return any(fnmatchcase(name,pat) for pat in patterns)


def now():
    return datetime.datetime.now().strftime('%Y%m%d-%H%M%S-%f')


def note(s):
    print(s,flush=True)


class Wiki:
    def __init__(self,root=ROOT,home=HERE):
        self.root=root
        self.home=home
        self.zh=root/'source'/'zh_CN'
        self.en=root/'source'/'en'
        if (not self.zh.is_dir() or not self.en.is_dir() or
                self.en.resolve().is_relative_to(self.zh.resolve()) or
                self.zh.resolve().is_relative_to(self.en.resolve()) or
                self.en.resolve()!=root.resolve()/'source'/'en'):
            raise ValueError('找不到独立的 source/zh_CN 与 source/en 目录。')
        self.manifest=home/'state'/'baseline.json'
        self.cfg=read_json(home/'settings.json')
        if not isinstance(self.cfg,dict):
            raise ValueError('请检查 settings.json。')
        for k in ('paths','links','page_links','translations','page_text','glossary','extra_toc'):
            if not isinstance(self.cfg.get(k),dict):
                raise ValueError('配置项 '+k+' 应为对象。')
        for k in ('skip','keep_english','attachments'):
            if not isinstance(self.cfg.get(k),list) or not all(isinstance(v,str) for v in self.cfg[k]):
                raise ValueError('配置项 '+k+' 应为列表。')
        self.extensions=set(DOCS)|set(self.cfg['attachments'])
        self.snapshot=read_json(self.manifest,{})
        if self.snapshot and self.snapshot.get('version')!=VERSION:
            raise ValueError('同步记录版本不匹配。')
        self.before=self.snapshot.get('files',{})
        self.current={}
        self.destinations={}
        self.docs={}
        self.missing=[]
        self.nav=[]
        self.sections=[]
        self.changes=[]
        self.deleted=[]
        self.renamed={}
        self.extra=[]
        self.protected=[]
        self.manual=[]
        self.skipped={}
        self.warnings=[]
        self.source_text={}
        self.en_text={}
        self.bare={**self.cfg,'extra_toc':{}}
        self.cfg_hash=fingerprint(home/'settings.json')

    def dest(self,k):
        return self.cfg['paths'].get(k,k)

    def discover(self):
        for f in sorted(self.zh.rglob('*')):
            if f.suffix.lower() not in self.extensions or not f.is_file():
                continue
            k=f.relative_to(self.zh).as_posix()
            if any(p.startswith('.') or p=='__pycache__' for p in f.relative_to(self.zh).parts) or ignored(k,self.cfg['skip']):
                continue
            dst=self.dest(k)
            safe(self.zh,k)
            safe(self.en,dst)
            if PurePosixPath(dst).suffix.lower()!=f.suffix.lower():
                raise ValueError('映射的文件类型不一致 '+k)
            identity=dst.casefold()
            if identity in self.destinations:
                raise ValueError('两个中文文件使用相同的英文路径 '+dst)
            self.destinations[identity]=k
            if ignored(dst,self.cfg['keep_english']):
                self.protected.append(k)
                continue
            if k.endswith(DOCS):
                self.docs[remove_ext(k)]=k
                self.source_text[k]=read_text(f)
            self.current[k]=fingerprint(f)
            if k in self.source_text and read_text(f)!=self.source_text[k]:
                raise ValueError('读取时页面已变动，请重试 '+k)
        if not self.docs:
            raise ValueError('中文目录中没有可同步文档，已停止。')
        for k in self.current:
            old=self.before.get(k)
            dst=self.dest(k)
            exists=safe(self.en,dst).is_file()
            if self.snapshot and (not old or old['zh']!=self.current[k] or old['path']!=dst):
                self.changes.append(k)
            if not exists:
                self.missing.append(k)
            if k.endswith(DOCS) and exists:
                self.en_text[k]=read_text(self.en/dst)
                if old and fingerprint(self.en/dst)!=old['en']:
                    self.manual.append(k)
                zh=self.source_text[k]
                en=self.en_text[k]
                menu=toc_links((old or {}).get('text',zh),en,k,self.cfg) if 'toctree' in zh else {}
                m=lambda d:map_dest(k,d,self.cfg,self.docs,menu)
                a=[(r.group,r.dest) for r in parse(zh,k,self.cfg,m) if r.kind=='toc']
                b=[(r.group,r.dest) for r in parse(en,k,self.bare) if r.kind=='toc']
                if a!=b:
                    self.nav.append(k)
                if outline(zh,k,self.cfg,m)!=outline(en,k,self.bare):
                    self.sections.append(k)
        index='docs/product-index.rst'
        self.cfg['manual_pairs']=manual_pairs(self.source_text.get(index,''), self.en_text.get(index,''))
        self.deleted=[k for k,v in self.before.items() if k not in self.current
                      and not ignored(k,self.cfg['skip']) and k not in self.protected
                      and not ignored(v['path'],self.cfg['keep_english']) and v['en'] is not None]
        for k in self.changes:
            if k in self.before or k not in self.missing:
                continue
            matches=[p for p in self.deleted if self.before[p]['zh']==self.current[k]
                     and PurePosixPath(p).suffix==PurePosixPath(k).suffix
                     and self.before[p]['path']==p and self.dest(k)==k
                     and p.casefold() not in self.destinations]
            if len(matches)!=1 or sum(self.current[f]==self.current[k] for f in self.changes)!=1:
                continue
            prior=matches[0]
            if fingerprint(safe(self.en,prior))==self.before[prior]['en']:
                self.renamed[k]=prior
        for k,rules in self.cfg.get('review_notes',{}).items():
            if k in self.source_text:
                for item in rules:
                    if item['match'] in self.source_text[k]:
                        self.warnings.append(k+' — '+item['note'])
        self.extra=[f.relative_to(self.en).as_posix() for f in self.en.rglob('*')
                    if f.is_file() and f.suffix in DOCS and f.relative_to(self.en).as_posix().casefold() not in self.destinations]
        return self

    def entry(self,k,enhash):
        row={'zh':self.current[k],'en':enhash,'path':self.dest(k)}
        if k in self.source_text:
            row['text']=self.source_text[k]
        return row

    def init(self):
        if self.snapshot or self.manifest.exists():
            raise ValueError('已有基线，保留现有同步记录。')
        rows={k:self.entry(k,fingerprint(self.en/self.dest(k))) for k in self.current}
        self.snapshot={'version':VERSION,'files':rows,'last':None}
        self.before=rows
        save_json(self.manifest,self.snapshot)
        note(f'已记录基线，中文 {len(self.docs)} 页，附件 {len(rows)-len(self.docs)} 个。')

    def previous_hash(self,k):
        old=self.before.get(k,{})
        return old.get('en') if self.dest(k)==old.get('path') else None

    def plan(self,mode,files=()):
        # Historical gaps are reported separately. Daily updates include dependencies.
        self.skipped={}
        if files:
            selected=set()
            for s in files:
                s=s.replace('\\','/').removeprefix('source/zh_CN/').strip('/')
                matches={k for k in self.current if k==s or k.startswith(s+'/')}
                if not matches:
                    raise ValueError('没有匹配可同步的中文路径 '+s)
                selected|=matches
        elif mode=='gaps':
            selected=set(self.nav+self.missing)
        elif mode=='align':
            selected=set(self.nav+self.missing+self.sections+self.changes)
        elif mode=='all':
            selected=set(self.current)
        else:
            selected=set(self.changes)
        # Include absent pages linked from a changed toctree, then required local assets.
        parents={}
        todo={}
        for page,source in self.source_text.items():
            children=[]
            for row in parse(source,page,self.bare):
                if row.kind!='toc':
                    continue
                child=self.docs.get(local_doc(page,row.dest))
                if child:
                    children.append(child)
                    parents.setdefault(child,set()).add(page)
            todo[page]=children
        # Only *missing* targets are required for a page to be safe to install.
        # An independently edited child still exists and can be linked normally.
        required_by={}
        missing=set(self.missing)
        queue=list(selected)
        while queue:
            k=queue.pop()
            if k not in self.source_text:
                continue
            dependencies=missing.intersection(todo[k])
            for f in self.missing:
                if f in self.source_text:
                    continue
                rel=os.path.relpath(self.zh/f,(self.zh/k).parent).replace('\\','/')
                if rel in self.source_text[k] or '/'+f in self.source_text[k]:
                    dependencies.add(f)
            for child in dependencies:
                required_by.setdefault(child,set()).add(k)
            # A parent menu is a useful addition, not a prerequisite for its child.
            if k in missing:
                dependencies|={v for v in parents.get(k,set()) if v in self.nav}
            queue.extend(dependencies-selected)
            selected|=dependencies
        if files or not self.snapshot:
            return sorted(selected)
        for k in sorted(selected):
            target=self.dest(k)
            actual=fingerprint(safe(self.en,target))
            if actual!=self.previous_hash(k):
                self.skipped[k]='英文已删除' if actual is None else '英文已单独编辑或原路径已有文件'
        blocked=list(self.skipped)
        while blocked:
            child=blocked.pop()
            for page in required_by.get(child,()):
                if page not in self.skipped:
                    self.skipped[page]='缺少依赖 '+self.dest(child)
                    blocked.append(page)
        return sorted(selected.difference(self.skipped))

    def check(self,selection=None,echo_skips=True):
        pending=self.changes if selection is None else selection
        header=f'中文 {len(self.docs)} 页，已有英文对应页 {len(self.en_text)}，待同步 {len(pending)} 项。'
        note(header)
        skipped=[f'{self.dest(k)} — {reason}' for k,reason in self.skipped.items()]
        if skipped and echo_skips:
            note('已跳过以下文件，保留英文和原同步记录，其余文件继续处理。')
            for item in sorted(skipped):
                note('  '+item)
            note('冲突处理方法见 WikiSync/使用说明.md。')
        rows=['# SiFli Wiki 本地对齐检查','',header,'','检查时间 '+datetime.datetime.now().isoformat(timespec='seconds'),'']
        for title,group in [('本次计划',pending),('本次跳过，保留原同步记录',skipped),
                ('英文缺页',[p for p in self.missing if p in self.source_text]),
                ('英文缺附件',[p for p in self.missing if p not in self.source_text]),
                ('目录目标或顺序不同',self.nav),('标题、表格或插图结构待核对',self.sections),
                ('英文单独存在，保留',self.extra),('上次同步后英文有编辑',self.manual),
                ('文件改名，将沿用英文内容',[old+' → '+new for new,old in self.renamed.items()]),
                ('中文已移除，保留英文旧文件',[k for k in self.deleted if k not in self.renamed.values()]),('需留意',self.warnings)]:
            rows.extend([f'## {title}（{len(group)}）',''])
            if group:
                rows.extend('- `'+p+'`' for p in sorted(group))
                note(f'  {title} {len(group)} 项')
            else:
                rows.append('无')
            rows.append('')
        rows.append('只核对可识别的文档结构与文件变化。正文翻译质量和芯片参数仍以审校为准。')
        save_bytes(self.home/'检查结果.md',('\n'.join(rows)+'\n').encode('utf-8'))

    def prepare(self,selected,engine,refresh=False):
        if not self.snapshot:
            raise ValueError(INIT_HINT)
        original={}
        for k in selected:
            target=self.dest(k)
            old=self.before.get(k,{})
            actual=fingerprint(safe(self.en,target))
            original[k]=actual
            if actual!=self.previous_hash(k):
                raise ValueError(f'英文目标自基线后有修改或删除，已保留 {target}。核对后可用 accept --file "{k}" 登记英文版本再同步。')
            if old.get('path',target)!=target:
                self.warnings.append('旧映射保留在 '+old['path'])
        updates={}
        for k in selected:
            f=self.en/self.dest(k)
            old=self.before.get(k,{})
            if k in self.renamed:
                prior=self.renamed[k]
                data=safe(self.en,prior).read_bytes()
                if digest(data)!=self.before[prior]['en']:
                    raise ValueError('英文旧文件已更改 '+prior)
            elif k in self.source_text:
                text=self.source_text[k]
                if not text.strip() and old.get('text','').strip():
                    raise ValueError('中文页刚被清空，已保留英文原文 '+k)
                generated=render(text,old.get('text',''),self.en_text.get(k,''),k,
                                 self.cfg,self.docs,engine,refresh)
                data=write_text_bytes(generated,content(f))
            else:
                data=safe(self.zh,k).read_bytes()
            if digest(data)!=original[k]:
                updates[k]=data
        self.assert_current(original)
        return updates,original

    def assert_current(self,original):
        if fingerprint(self.home/'settings.json')!=self.cfg_hash:
            raise ValueError('生成期间例外配置发生变化，请重新运行。')
        for k,old in original.items():
            if k in self.renamed:
                prev=self.renamed[k]
                if safe(self.zh,prev).exists() or fingerprint(safe(self.en,prev))!=self.before[prev]['en']:
                    raise ValueError('原路径在同步过程中发生变化 '+prev)
            if fingerprint(safe(self.zh,k))!=self.current[k] or fingerprint(safe(self.en,self.dest(k)))!=old:
                raise ValueError('生成期间文件发生变化，请重新运行 '+k)

    def stage(self,updates):
        batch=self.home/'preview'/now()
        for k,b in updates.items():
            save_bytes(safe(batch,self.dest(k)),b)
        if updates:
            from preview_report import show_preview
            show_preview(self,batch,updates)
            note(f'预览共 {len(updates)} 个文件。请打开 '+str(batch/'英文同步预览.html'))
        else:
            note('英文内容没有变化。')
        return batch

    def commit(self,updates,original):
        # Save preimages in an ignored directory, then install by atomic rename per file.
        self.assert_current(original)
        tag=now()
        folder=self.home/'backups'/tag
        rows=dict(self.before)
        journal={}
        for k,previous in original.items():
            dst=self.dest(k)
            after=digest(updates[k]) if k in updates else previous
            rows[k]=self.entry(k,after)
            if k in updates:
                journal[dst]={'before':previous,'after':after}
                if previous is not None:
                    data=safe(self.en,dst).read_bytes()
                    if digest(data)!=previous:
                        raise ValueError('英文文件已被修改 '+dst)
                    save_bytes(safe(folder/'en',dst),data)
        relocated=[self.renamed[k] for k in updates if k in self.renamed]
        for prev in relocated:
            record=rows.pop(prev)
            journal[prev]={'before':record['en'],'after':None}
            save_bytes(safe(folder/'en',prev),safe(self.en,prev).read_bytes())
        if updates:
            save_json(folder/'previous.json',self.snapshot)
            save_json(folder/'changes.json',journal)
        self.assert_current(original)
        written=[]
        try:
            for k,data in updates.items():
                dst=self.dest(k)
                if fingerprint(safe(self.en,dst))!=original[k]:
                    raise ValueError('写入前发现英文页面有其他编辑 '+dst)
                save_bytes(safe(self.en,dst),data)
                written.append(dst)
            for prev in relocated:
                if safe(self.zh,prev).exists() or fingerprint(safe(self.en,prev))!=journal[prev]['before']:
                    raise ValueError('改名时检测到并发修改 '+prev)
                safe(self.en,prev).unlink()
                written.append(prev)
            for k in original:
                if fingerprint(safe(self.zh,k))!=self.current[k]:
                    raise ValueError('同步期间中文又有改动 '+k)
            snap={'version':VERSION,'files':rows,'last':tag if updates else self.snapshot.get('last')}
            save_json(self.manifest,snap)
        except BaseException:
            for dst in reversed(written):
                restore_one(safe(self.en,dst),folder,dst,journal[dst])
            raise
        note(f'完成。更新英文文档 {sum(k.endswith(DOCS) for k in updates)} 页，附件 {sum(not k.endswith(DOCS) for k in updates)} 个。')
        if updates:
            note('本次备份 '+str(folder))

    def rollback(self):
        tag=self.snapshot.get('last')
        if not tag:
            raise ValueError('没有可撤销的批次。')
        folder=safe(self.home/'backups',tag)
        previous=read_json(folder/'previous.json')
        changes=read_json(folder/'changes.json')
        if not previous or not changes:
            raise ValueError('备份不完整。')
        for dst,row in changes.items():
            if fingerprint(safe(self.en,dst))!=row['after']:
                raise ValueError('同步后又有修改，已保留 '+dst)
            if row['before'] is not None and fingerprint(safe(folder/'en',dst))!=row['before']:
                raise ValueError('备份文件不完整 '+dst)
        for dst,row in changes.items():
            restore_one(safe(self.en,dst),folder,dst,row)
        save_json(self.manifest,previous)
        note(f'已撤销批次 {tag} 的 {len(changes)} 个英文文件。')

    def accept(self,files):
        if not files:
            raise ValueError('请用 --file 指定核对过的中文相对路径。')
        for name in files:
            k=name.replace('\\','/').removeprefix('source/zh_CN/')
            if k not in self.before or k not in self.current or self.before[k]['path']!=self.dest(k):
                raise ValueError('请指定已登记的文档或附件 '+k)
            self.before[k]['en']=fingerprint(safe(self.en,self.dest(k)))
        save_json(self.manifest,self.snapshot)
        note('已登记指定英文文件，中文待同步修改仍会保留。')


def restore_one(target,folder,dst,row):
    if fingerprint(target)!=row['after']:
        raise ValueError('文件与同步记录不同，请从备份核对 '+dst)
    if row['before'] is None:
        target.unlink()
    else:
        save_bytes(target,safe(folder/'en',dst).read_bytes())


@contextmanager
def locked(home):
    file=home/'state'/'run.lock'
    file.parent.mkdir(parents=True,exist_ok=True)
    with file.open('a+b') as lock:
        try:
            if os.name=='nt':
                import msvcrt
                lock.seek(0)
                msvcrt.locking(lock.fileno(),msvcrt.LK_NBLCK,1)
            else:
                import fcntl
                fcntl.flock(lock.fileno(),fcntl.LOCK_EX|fcntl.LOCK_NB)
        except OSError:
            raise ValueError('另一个窗口正在同步，请等它完成。') from None
        yield


def run(args):
    with locked(HERE):
        wiki=Wiki()
        if args.mode=='undo':
            wiki.rollback()
            Wiki().discover().check()
            return
        wiki.discover()
        if args.mode=='init':
            wiki.init()
            note('下次打开可选 1 同步之后的中文改动，或选 7 预览已有缺页。')
        if not wiki.snapshot and args.mode!='check':
            raise ValueError(INIT_HINT)
        if args.mode=='accept':
            wiki.accept(args.file)
            return
        selection=wiki.plan(args.mode,args.file)
        wiki.check(selection)
        if args.mode in ('init','check') or not selection:
            if not selection:
                note('本次没有可独立同步的文件。' if wiki.skipped else '目前没有本次需要更新的文件。')
            note('详细清单 '+str(HERE/'检查结果.md'))
            return
        note('本批文件')
        for item in wiki.warnings:
            if item.split(' — ',1)[0] in selection:
                note('  需留意 '+item)
        for p in selection[:20]:
            note('  '+p)
        if len(selection)>20:
            note('  其余见检查结果。')
        engine=Engine(HERE,wiki.cfg,args.offline)
        updates,before=wiki.prepare(selection,engine,args.retranslate)
        if args.preview:
            wiki.stage(updates)
        else:
            wiki.commit(updates,before)
            if updates:
                after=Wiki().discover()
                after.skipped=wiki.skipped
                after.check([k for k in after.changes if k not in wiki.skipped],echo_skips=False)


def stamp():
    base=ROOT/'source'/'zh_CN'
    values=[]
    for f in base.rglob('*'):
        if f.is_file():
            try:
                st=f.stat()
                values.append((str(f),st.st_size,st.st_mtime_ns))
            except OSError:
                pass
    return tuple(sorted(values))


def watch(args):
    if not (HERE/'state'/'baseline.json').is_file():
        raise ValueError(INIT_HINT)
    note('监视中文目录，保存并停止编辑 8 秒后同步。Ctrl+C 退出。')
    last=stamp()
    changed=time.monotonic()-9
    while True:
        cur=stamp()
        if cur!=last:
            changed=time.monotonic()
            last=cur
        if changed and time.monotonic()-changed>=8:
            changed=None
            try:
                run(args)
            except (ValueError,OSError) as exc:
                note('本批暂停，保留原文件。'+str(exc))
            note('继续等待中文修改…')
        time.sleep(2)


def menu():
    note('\nSiFli Wiki  中文 → 英文\n')
    if not (HERE/'state'/'baseline.json').is_file():
        note('首次使用，请在编辑中文前建立本地同步记录。')
        note('初始化只记录当前中英文文件，不改动文档，也不调用翻译服务。')
        note('已有的中文修改将作为起点，不会自动补译。')
        note('\n  1  建立同步记录（直接回车）\n  3  只检查差异\n  0  退出')
        modes={'1':'init','3':'check'}
    else:
        note('  1  同步本次中文改动（直接回车）\n  2  监听保存，自动同步\n  3  只检查差异')
        note('  4  补齐缺页、目录和附件\n  5  只预览本次改动\n  6  撤销上次同步\n  7  只预览缺页、目录和附件\n  8  预览含章节和配图的结构对齐\n  9  应用含章节和配图的结构对齐\n  0  退出')
        note('\n新增译文将通过本机配置的 Codex 服务生成，已有译文优先复用。')
        modes={'1':'sync','2':'watch','3':'check','4':'gaps','5':'sync','6':'undo','7':'gaps','8':'align','9':'align'}
    n=input('请选择 [1] ').strip() or '1'
    if n in ('0','q','Q'):
        return None,False
    if n not in modes:
        raise ValueError('无效选项。')
    return modes[n],n in ('5','7','8')


def main():
    cli=argparse.ArgumentParser(description='SiFli 中文 → 英文，本地同步')
    cli.add_argument('mode',nargs='?',default='sync',
        choices=['init','check','sync','gaps','align','all','watch','undo','accept','menu'])
    cli.add_argument('--file',action='append',default=[],help='指定中文相对路径，可重复')
    cli.add_argument('--offline',action='store_true',help='仅使用本地已有译文')
    cli.add_argument('--preview',action='store_true',help='仅写预览，不更新英文站')
    cli.add_argument('--retranslate',action='store_true',help='跳过旧页面的行对照')
    args=cli.parse_args()
    if args.mode=='menu':
        args.mode,args.preview=menu()
        if args.mode is None:
            return 0
    if args.mode=='watch':
        watch(args)
    else:
        run(args)
    return 0


if __name__=='__main__':
    try:
        sys.exit(main())
    except KeyboardInterrupt:
        note('已停止。')
        sys.exit(130)
    except (ValueError,OSError,KeyError,TypeError) as exc:
        note('未完成。'+str(exc))
        sys.exit(1)
