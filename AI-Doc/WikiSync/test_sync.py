"""Run with python -B -X utf8 AI-Doc/WikiSync/test_sync.py. No network or real Wiki edits."""
import contextlib
import io
import json
from pathlib import Path
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

import sync
from sync import Wiki, HERE, safe
from translate import Engine, save_json, read_json
from wiki_text import render, parse, map_dest, valid, titles, manual_pairs

CFG=read_json(HERE/'settings.json')
ZH='# 使用指南\n\n原有内容。\n\n[资料](https://docs.example/zh/1)\n'
EN='# User Guide\n\nExisting text.\n\n[Manual](https://docs.example/en/1)\n'


class SyncTest(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root=Path(tmp.name)
        self.z=self.root/'source'/'zh_CN'
        self.e=self.root/'source'/'en'
        self.home=self.root/'cfg'
        for folder in [self.z,self.e,self.home]:
            folder.mkdir(parents=True)
        self.write(self.z/'guide.md',ZH)
        self.write(self.e/'guide.md',EN)
        save_json(self.home/'settings.json',CFG)
        self.wiki().init()
        self.calls=[]

    def write(self,path,text):
        path.parent.mkdir(parents=True,exist_ok=True)
        path.write_bytes(text.encode())

    def wiki(self):
        return Wiki(self.root,self.home).discover()

    def fake(self,page,lines,glossary):
        self.calls+=lines
        d={'替换内容。':'Replacement text.','新页面':'New page','新增说明':'New description','新标题':'New title',
           '新增 @@0@@文字@@1@@':'Additional @@0@@text@@1@@','新文档':'New document','应用说明':'Application notes',
           '新入口':'New entry','名称':'Name','接口':'Interface','这是表格':'This is a table'}
        return [d[s] for s in lines]

    def go(self,mode='sync',files=(),backend=None):
        w=self.wiki()
        engine=Engine(self.home,w.cfg,backend=backend or self.fake)
        changes,old=w.prepare(w.plan(mode,files),engine)
        w.commit(changes,old)
        return changes

    def test_first_run_menu_and_existing_records(self):
        fresh=self.root/'fresh'
        save_json(fresh/'settings.json',CFG)
        baseline=fresh/'state'/'baseline.json'
        with patch.object(sync,'HERE',fresh), patch.object(sync,'Wiki',lambda:Wiki(self.root,fresh)), \
                patch.object(sync.sys,'argv',['sync.py','menu']), patch.object(sync,'Engine') as engine:
            for key in ['0','3']:
                with patch('builtins.input',return_value=key):
                    self.assertEqual(sync.main(),0)
                self.assertFalse(baseline.exists())
            with patch('builtins.input',return_value=''):
                self.assertEqual(sync.main(),0)
                self.assertEqual(sync.menu(),('sync',False))
            engine.assert_not_called()
            self.assertEqual((self.e/'guide.md').read_text(encoding='utf8'),EN)
            self.assertEqual((self.z/'guide.md').read_text(encoding='utf8'),ZH)
            initial=baseline.read_bytes()
            self.write(self.z/'guide.md',ZH+'新增说明\n')
            wiki=sync.Wiki().discover()
            self.assertEqual(wiki.plan('sync'),['guide.md'])
            with self.assertRaises(ValueError):
                wiki.init()
            self.assertEqual(baseline.read_bytes(),initial)

    def test_watch_requires_baseline(self):
        with patch.object(sync,'HERE',self.root/'fresh'), self.assertRaisesRegex(ValueError,'init'):
            sync.watch(None)

    def test_incremental_then_nested_edits_then_undo(self):
        src=ZH.replace('原有内容。','替换内容。')
        self.write(self.z/'guide.md',src)
        self.go()
        self.assertEqual(self.calls,['替换内容。'])
        self.assertEqual((self.e/'guide.md').read_text(),EN.replace('Existing text.','Replacement text.'))
        self.assertFalse(self.wiki().changes)
        self.write(self.z/'guide.md',src+'\n新增说明\n')
        self.go()
        self.assertEqual(self.calls,['替换内容。','新增说明'])
        self.wiki().rollback()
        self.assertNotIn('New description',(self.e/'guide.md').read_text())
        self.wiki().rollback()
        self.assertEqual((self.e/'guide.md').read_bytes(),EN.encode())
        self.assertEqual((self.z/'guide.md').read_bytes(),(src+'\n新增说明\n').encode())

    def test_directory_images_code_and_chinese_names(self):
        self.write(self.z/'guide.md',ZH+'\n```{toctree}\n:hidden:\n\n子目录/新文档\n```\n')
        self.write(self.z/'子目录/新文档.md','# 新文档\n```c\n// 示例不能翻译\nint a=2;\n```\n```{image} assets/测试.png\n:width: 20%\n```\n')
        self.write(self.z/'子目录/assets/测试.png','unchanged bytes')
        self.go()
        self.assertIn('子目录/新文档\n',(self.e/'guide.md').read_text())
        self.assertIn('// 示例不能翻译',(self.e/'子目录/新文档.md').read_text(encoding='utf8'))
        self.assertIn('assets/测试.png',(self.e/'子目录/新文档.md').read_text(encoding='utf8'))
        self.assertEqual(self.calls,['新文档'])
        self.assertEqual((self.e/'子目录/assets/测试.png').read_bytes(),b'unchanged bytes')
        self.wiki().rollback()
        self.assertFalse((self.e/'子目录/新文档.md').exists())
        self.assertFalse((self.e/'子目录/assets/测试.png').exists())

    def test_interrupted_batch_keeps_original(self):
        self.write(self.z/'guide.md',ZH+'替换内容。\n')
        self.write(self.z/'z.md','# 新标题\n')
        original=sync.save_bytes
        def fail_second(path,data):
            if path==self.e/'z.md':
                raise OSError('simulated install failure')
            original(path,data)
        with self.assertRaises(OSError), patch.object(sync,'save_bytes',fail_second):
            self.go()
        self.assertEqual((self.e/'guide.md').read_bytes(),EN.encode())
        self.assertEqual(set(self.wiki().changes),{'guide.md','z.md'})

    def test_bad_translation_and_number_change_stop_batch(self):
        self.write(self.z/'guide.md',ZH+'\n使用 PA12，电压 3.3 V。\n')
        self.write(self.z/'asset.png','demo')
        with self.assertRaisesRegex(ValueError,'第 7 行型号或引脚不一致，缺少 PA12，多出 PA21'):
            self.go(backend=lambda page,lines,glossary:['Use PA21 at 1.8 V.'])
        self.assertFalse((self.e/'asset.png').exists())
        self.assertEqual((self.e/'guide.md').read_bytes(),EN.encode())

    def test_both_edited_and_modified_after_sync(self):
        self.write(self.z/'guide.md',ZH+'替换内容。\n')
        self.write(self.e/'guide.md',EN.replace('Manual','English manual'))
        with self.assertRaises(ValueError):
            self.go(files=['guide.md'])
        self.wiki().accept(['guide.md'])
        self.go()
        self.assertIn('English manual',(self.e/'guide.md').read_text())
        self.write(self.e/'guide.md','user changed it')
        with self.assertRaises(ValueError):
            self.wiki().rollback()
        self.assertEqual((self.e/'guide.md').read_text(),'user changed it')

    def test_skip_conflicts_in_preview_and_sync(self):
        prior=self.wiki().before['guide.md']
        self.write(self.z/'guide.md',ZH+'替换内容。\n')
        self.write(self.e/'guide.md','hand-edited')
        self.write(self.z/'new.md','# New guide\n')
        args=SimpleNamespace(mode='sync',file=[],offline=True,preview=True,retranslate=False)
        out=io.StringIO()
        with patch.object(sync,'HERE',self.home), patch.object(sync,'Wiki',lambda:Wiki(self.root,self.home)), contextlib.redirect_stdout(out):
            sync.run(args)
            self.assertFalse((self.e/'new.md').exists())
            self.assertTrue(list((self.home/'preview').glob('*/new.md')))
            self.assertFalse(list((self.home/'preview').glob('*/guide.md')))
            self.assertIn('guide.md',out.getvalue())
            args.preview=False
            sync.run(args)
        self.assertEqual((self.e/'new.md').read_bytes(),b'# New guide\n')
        self.assertEqual((self.e/'guide.md').read_bytes(),b'hand-edited')
        self.assertIn('跳过',(self.home/'检查结果.md').read_text(encoding='utf8'))
        w=self.wiki()
        self.assertEqual(w.before['guide.md'],prior)
        self.assertEqual(w.changes,['guide.md'])
        self.assertFalse(w.plan('watch'))
        self.assertIn('guide.md',w.skipped)
        w.rollback()
        self.assertFalse((self.e/'new.md').exists())
        self.assertEqual((self.e/'guide.md').read_bytes(),b'hand-edited')

    def test_deleted_attachment_blocks_only_its_dependents(self):
        self.write(self.z/'assets/p.png','first')
        self.go()
        (self.e/'assets/p.png').unlink()
        self.write(self.z/'nested/page.md','# New page\n\n![demo](../assets/p.png)\n')
        self.write(self.z/'index.md','# Index\n\n```{toctree}\nnested/page\n```\n')
        self.write(self.z/'free.md','# Free\n')
        for mode in ['sync','watch','gaps','align','all']:
            w=self.wiki()
            self.assertEqual(w.plan(mode),['free.md','guide.md'] if mode=='all' else ['free.md'],mode)
            self.assertEqual(set(w.skipped),{'index.md','nested/page.md','assets/p.png'})
        self.go()
        self.assertFalse((self.e/'index.md').exists())
        self.assertFalse((self.e/'nested/page.md').exists())
        self.assertFalse((self.e/'assets/p.png').exists())
        self.wiki().accept(['assets/p.png'])
        self.go()
        self.assertTrue((self.e/'index.md').exists())
        self.assertEqual((self.e/'assets/p.png').read_bytes(),b'first')

    def test_deleted_child_holds_back_toc_but_edited_child_exists(self):
        self.write(self.z/'index.md','# Index\n\n```{toctree}\nguide\n```\n')
        self.write(self.z/'guide.md',ZH+'替换内容。\n')
        (self.e/'guide.md').unlink()
        w=self.wiki()
        self.assertFalse(w.plan('sync'))
        self.assertEqual(set(w.skipped),{'index.md','guide.md'})
        self.write(self.e/'guide.md','Reviewed locally')
        self.assertEqual(self.wiki().plan('sync'),['index.md'])

    def test_edited_attachment_and_new_path_collision(self):
        self.write(self.z/'img.png','source')
        self.go()
        self.write(self.e/'img.png','localized')
        self.write(self.z/'img.png','source update')
        self.write(self.z/'existing.md','# New page')
        self.write(self.e/'existing.md','# English only')
        self.write(self.z/'free.md','# Free\n')
        w=self.wiki()
        self.assertEqual(w.plan('sync'),['free.md'])
        self.assertEqual(set(w.skipped),{'img.png','existing.md'})
        self.go()
        self.assertEqual((self.e/'img.png').read_bytes(),b'localized')
        self.assertNotIn('existing.md',self.wiki().before)

    def test_english_changed_after_plan_still_stops_batch(self):
        self.write(self.z/'guide.md',ZH+'替换内容。\n')
        self.write(self.z/'free.md','# Free\n')
        w=self.wiki()
        selected=w.plan('sync')
        self.write(self.e/'guide.md','Updated after planning')
        with self.assertRaises(ValueError):
            w.prepare(selected,Engine(self.home,w.cfg,backend=self.fake))
        self.assertFalse((self.e/'free.md').exists())

    def test_edit_in_flight(self):
        self.write(self.z/'guide.md',ZH+'替换内容。\n')
        def mutate(page,lines,glossary):
            self.write(self.z/'guide.md',ZH+'新增说明\n')
            return self.fake(page,lines,glossary)
        with self.assertRaises(ValueError):
            self.go(backend=mutate)
        self.assertEqual((self.e/'guide.md').read_bytes(),EN.encode())

    def test_doc_role_reuses_visible_labels_without_changing_paths(self):
        zh=('   使用 :doc:`芯片选型工具 <../silicon/chip-selector>` 或查看 :doc:`芯片型号指南 <../silicon/芯片型号指南>`。\n'
            '      * SF32LB57-DevKit-EPD（:doc:`使用指南 <../board/EPD>`）\n'
            ':doc:`使用指南 <guide>`\n')
        en=('   Use the :doc:`Chip Selector <../silicon/chip-selector>` or see :doc:`chip model guide <../silicon/芯片型号指南>`.\n'
            '      * SF32LB57-DevKit-EPD (:doc:`User Guide <../board/EPD>`)\n'
            ':doc:`User Guide <guide>`\n')
        engine=Engine(self.home,CFG,offline=True)
        for _ in range(2):
            result=render(zh,zh,en,'docs/product-index.rst',CFG,{},engine)
            self.assertEqual(result,en)
            en=result
        self.assertEqual(engine.sent,0)

    def test_doc_role_translates_caption_only_and_checks_boundaries(self):
        page='docs/index.rst'
        src=':doc:`使用指南 <../application/E墨水屏>`'
        fragment='@@0@@使用指南@@1@@'
        def generate(answer):
            def translate(name,missing):
                self.assertEqual(missing,{fragment:1})
                return {fragment:answer}
            return render(src,'','',page,CFG,{},SimpleNamespace(translate=translate))
        self.assertEqual(generate('@@0@@User Guide@@1@@'),':doc:`User Guide <../application/E-paper>`')
        for bad in ('User Guide', '@@0@@@@1@@User Guide', '@@0@@使用指南@@1@@', '@@0@@User Guide >@@1@@'):
            with self.assertRaises(ValueError):
                generate(bad)
        fixed=':doc:`../silicon/芯片型号指南` and :ref:`中文标记`'
        self.assertEqual(render(fixed,'','',page,CFG,{},Engine(self.home,CFG,offline=True)),fixed)

    def test_rst_and_alias(self):
        page='index.rst'
        raw='新标题\n=====\n\n.. toctree::\n    :caption: 应用笔记\n    :hidden:\n\n    application/E墨水屏\n    新入口 <guide>\n\n.. code-block:: c\n\n    // 原样保留\n'
        self.write(self.z/page,raw)
        self.go()
        result=(self.e/page).read_text(encoding='utf8')
        self.assertIn('New title\n=========',result)
        self.assertIn('application/E-paper',result)
        self.assertIn('New entry <guide>',result)
        self.assertIn('// 原样保留',result)
        self.assertIn(':caption: Application Notes',result)

    def test_english_only_and_exclusion(self):
        self.write(self.z/'tools/墨水屏波形转换工具.md','# 新标题\n')
        self.write(self.z/'appnote/index.md','# 应用笔记\n\n```{toctree}\n:hidden:\n\n../guide\n```\n')
        extra=CFG['keep_english'][0]
        self.write(self.e/extra,'Keep unchanged')
        self.go()
        self.assertFalse((self.e/'tools/墨水屏波形转换工具.md').exists())
        self.assertEqual((self.e/extra).read_text(),'Keep unchanged')
        # A preserved draft must not reappear in the published table of contents.
        self.assertNotIn(Path(extra).stem,(self.e/'appnote/index.md').read_text(encoding='utf8'))

    def test_custom_english_toc(self):
        entry='English supplement <supplement>'
        cfg={**CFG,'extra_toc':{'appnote/index.md':[entry]}}
        save_json(self.home/'settings.json',cfg)
        self.write(self.z/'appnote/index.md','# 应用笔记\n\n```{toctree}\n:hidden:\n\n../guide\n```\n')
        self.go()
        self.assertIn(entry,(self.e/'appnote/index.md').read_text(encoding='utf8'))

    def test_wrong_path_and_links(self):
        for s in ['../zh_CN/index.md','C:/a.md','/a.md','x\\..\\a.md']:
            with self.assertRaises(ValueError):
                safe(self.e,s)
        for src,dst in [('https://wiki.sifli.com/guide.html','https://wiki.sifli.com/en/guide.html'),
                        ('https://wiki.sifli.com/_static/tool.html','https://wiki.sifli.com/_static/tool.html'),
                        ('../application/E墨水屏.md','../application/E-paper.md')]:
            self.assertEqual(map_dest('folder/index.md',src,CFG,{'guide'},{}),dst)

    def test_repeated_sync_uses_cached_preview(self):
        self.write(self.z/'guide.md',ZH+'新增说明\n')
        w=self.wiki()
        out,_=w.prepare(w.plan('sync'),Engine(self.home,w.cfg,backend=self.fake))
        self.assertTrue(out)
        self.assertEqual((self.e/'guide.md').read_bytes(),EN.encode())
        self.go(backend=lambda *a:self.fail('should be cached'))
        self.assertEqual(self.go(),{})

    def test_rename_and_revert(self):
        self.write(self.z/'index.md','# 应用笔记\n```{toctree}\nguide\n```\n')
        self.go()
        (self.z/'guide.md').rename(self.z/'新文档.md')
        self.write(self.z/'index.md','# 应用笔记\n```{toctree}\n新文档\n```\n')
        self.go(backend=lambda *a:self.fail('rename should reuse the complete English file'))
        self.assertEqual((self.e/'新文档.md').read_bytes(),EN.encode())
        self.assertFalse((self.e/'guide.md').exists())
        self.assertIn('新文档',(self.e/'index.md').read_text(encoding='utf8'))
        self.wiki().rollback()
        self.assertFalse((self.e/'新文档.md').exists())
        self.assertEqual((self.e/'guide.md').read_bytes(),EN.encode())

    def test_preserve_english_after_delete_or_empty_save(self):
        self.write(self.z/'guide.md','')
        with self.assertRaises(ValueError):
            self.go()
        (self.z/'guide.md').unlink()
        self.write(self.z/'new.md','# 新文档\n')
        self.go()
        self.assertEqual((self.e/'guide.md').read_bytes(),EN.encode())

    def test_english_figure_and_fixed_links(self):
        cfg={**CFG,'keep_images':{'guide.md':[{'ref':'img.png','after':'原有内容。'}]},
             'page_links':{'guide.md':{'https://docs.example/zh/1':'https://en.example/1'}}}
        original=EN.replace('Existing text.','Existing text.\n<img src="img.png" />')
        engine=Engine(self.home,cfg,backend=self.fake)
        result=render(ZH,ZH,original,'guide.md',cfg,{},engine)
        self.assertIn('<img src="img.png" />',result)
        self.assertIn('https://en.example/1',result)
        self.assertNotIn('https://docs.example/zh/1',result)

    def test_english_link_with_same_label_and_different_url(self):
        changed=ZH.replace('https://docs.example/zh/1','https://docs.example/zh/2')
        self.write(self.z/'guide.md',changed)
        self.go()
        self.assertIn('https://docs.example/zh/2',(self.e/'guide.md').read_text())

    def test_english_menu_url_survives_new_caption(self):
        old='# 使用指南\n```{toctree}\n旧目录 <https://example.org/zh/docs>\n```\n'
        en='# User Guide\n```{toctree}\nOld menu <https://example.org/en/docs>\n```\n'
        new=old.replace('旧目录','新入口')
        engine=Engine(self.home,CFG,backend=self.fake)
        output=render(new,old,en,'index.md',CFG,{},engine)
        self.assertIn('New entry <https://example.org/en/docs>',output)
        self.assertNotIn('https://example.org/zh/docs',output)
        configured={**CFG,'links':{'https://example.org/zh/docs':'https://example.org/uk/docs'}}
        output=render(new,old,en,'index.md',configured,{},engine)
        self.assertIn('https://example.org/uk/docs',output)

    def test_epd_fixed_text_preserves_counts_and_markers(self):
        page='board/sf32lb57x/SF32LB57-DevKit-EPD.md'
        samples=CFG['page_text'][page]
        self.assertGreaterEqual(len(samples),3)
        engine=Engine(self.home,CFG,offline=True)
        source='\n'.join(s.replace('@@0@@','**').replace('@@1@@','**').replace('@@2@@','**').replace('@@3@@','**')
                         for s in samples)
        result=render(source,'','',page,CFG,{},engine)
        self.assertIn('**SF32LB57GYD7N6**',result)
        self.assertIn('**FL**',result)
        self.assertIn('**CH334P**',result)
        self.assertEqual(engine.sent,0)
        with self.assertRaisesRegex(ValueError,'第 37 行数字不一致，多出 2'):
            Engine(self.home,CFG,backend=lambda *args:['2 channels']).translate(page,{'两路':37})
        self.assertFalse(valid('三轴','3-axis'))
        self.assertTrue(valid('三轴','three-axis'))
        self.assertFalse(valid('3 轴','three-axis'))

    def test_board_manual_pairing_from_local_product_index(self):
        path='board/epd.md'
        base='https://downloads.sifli.com/docs/57X/DS5702-'
        cn,en=base+'CN-v1.pdf',base+'EN-v2.pdf'
        pair=f'Chinese <{cn}> | English <{en}>'
        self.write(self.z/'docs/product-index.rst',pair.replace('Chinese','中文'))
        self.write(self.e/'docs/product-index.rst',pair)
        self.write(self.z/path,f'[Datasheet]({cn})')
        wiki=self.wiki()
        engine=Engine(self.home,wiki.cfg,offline=True)
        updates,_=wiki.prepare([path],engine)
        self.assertEqual(updates[path].decode(),f'[Datasheet]({en})')
        self.assertEqual(manual_pairs(pair,pair.replace('EN-v2','EN-v3')),{})
        self.assertEqual(manual_pairs(pair.replace(en,en.replace('DS5702','DS5701'))),{})
        self.assertEqual(manual_pairs(f'Chinese <{cn}>'),{})
        def generate(text,**overrides):
            return render(text,'','',path,{**wiki.cfg,**overrides},{},engine)
        for text in [f'[Chinese]({cn})',f'[CN]({cn}) [EN]({en})',f'[Data]({cn}) [More]({en})']:
            self.assertEqual(generate(text),text)
        self.assertIn('override.pdf',generate(f'[Datasheet]({cn})',page_links={path:{cn:'override.pdf'}}))
        self.assertEqual(render(pair,'','','docs/product-index.rst',wiki.cfg,{},engine),pair)

    def test_marker_loss(self):
        self.assertFalse(valid('@@0@@引脚@@1@@','Pin'))
        self.assertFalse(valid('@@0@@说明@@1@@','@@0@@中文@@1@@'))
        self.assertTrue(valid('@@0@@说明@@1@@','@@0@@Description@@1@@'))


if __name__=='__main__':
    with contextlib.redirect_stdout(io.StringIO()):
        unittest.main(verbosity=2)
