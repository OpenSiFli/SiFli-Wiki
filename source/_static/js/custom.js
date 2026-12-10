// 自动语言检测和跳转
(function() {
    var preferredLanguageKey = 'preferredLanguage';
    var autoRedirectKey = 'languageRedirected';
    var currentPath = window.location.pathname;
    var currentSearch = window.location.search || '';
    var currentHash = window.location.hash || '';

    function isRootPath(path) {
        return path === '/' || path === '/index.html';
    }

    function normalizePreferredLanguage(language) {
        if (language === 'en' || language === 'zh-CN') {
            return language;
        }
        return '';
    }

    function getBrowserPreferredLanguage() {
        var browserLang = (navigator.language || navigator.userLanguage || '').toLowerCase();
        return browserLang.split('-')[0] === 'en' ? 'en' : 'zh-CN';
    }

    function pathForLanguage(path, language) {
        if (language === 'en') {
            if (path === '/en' || path.startsWith('/en/')) {
                return path;
            }
            return path === '/' || path === '/index.html' ? '/en/' : '/en' + path;
        }

        if (path === '/en') {
            return '/';
        }
        if (path.startsWith('/en/')) {
            return path.replace(/^\/en/, '') || '/';
        }
        return path;
    }

    function redirectToLanguage(language) {
        var targetPath = pathForLanguage(currentPath, language);
        if (targetPath !== currentPath) {
            window.location.replace(targetPath + currentSearch + currentHash);
            return true;
        }
        return false;
    }

    var preferredLanguage = normalizePreferredLanguage(localStorage.getItem(preferredLanguageKey));

    // 用户已经手动选择过语言时，始终尊重该选择，不再按浏览器语言覆盖。
    if (preferredLanguage) {
        redirectToLanguage(preferredLanguage);
        return;
    }

    // 没有用户偏好时，只在首次访问根路径时根据浏览器语言做一次引导。
    if (!sessionStorage.getItem(autoRedirectKey)) {
        sessionStorage.setItem(autoRedirectKey, 'true');
        if (isRootPath(currentPath)) {
            redirectToLanguage(getBrowserPreferredLanguage());
        }
    }
})();

document.addEventListener('DOMContentLoaded', function() {
    var links = document.querySelectorAll('a');
    var currentHost = window.location.hostname;

    links.forEach(function(link) {
        var href = link.href;
        try {
            var linkUrl = new URL(href);
            // 检查是否为外部链接
            if (linkUrl.hostname !== currentHost && (href.startsWith('http:') || href.startsWith('https:'))) {
                link.setAttribute('target', '_blank');
                link.setAttribute('rel', 'noopener noreferrer');
            }
        } catch(e) {
            // 处理无效URL
        }
    });
    
    // 用户手动切换语言后保存偏好，后续页面加载时不再被浏览器语言改回去。
    var languageLinks = document.querySelectorAll('.nav-languages-choices a');
    languageLinks.forEach(function(link) {
        link.addEventListener('click', function() {
            try {
                var linkUrl = new URL(link.href);
                var preferredLanguage = linkUrl.pathname === '/en' || linkUrl.pathname.startsWith('/en/') ? 'en' : 'zh-CN';
                localStorage.setItem('preferredLanguage', preferredLanguage);
                sessionStorage.setItem('languageRedirected', 'true');
            } catch(e) {
                // 处理无效URL
            }
        });
    });
});

// 工具下载链接：历史版本下拉菜单
(function() {
    var TEXT = {
        zh: { chip: '历史版本', head: '历史版本', count: ' 个版本', latest: '最新' },
        en: { chip: 'Versions', head: 'Version history', count: ' versions', latest: 'latest' }
    };

    var CHEVRON = '<svg class="tool-dl-caret" width="9" height="9" viewBox="0 0 12 12" aria-hidden="true" focusable="false">' +
        '<path d="M2.8 4.4 6 7.6l3.2-3.2" fill="none" stroke="currentColor" stroke-width="1.5" ' +
        'stroke-linecap="round" stroke-linejoin="round"/></svg>';

    var DOWNLOAD = '<svg class="tool-dl-icon" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" focusable="false">' +
        '<path d="M6 2v6.2M3.4 6.2 6 8.8l2.6-2.6M2.6 10.2h6.8" fill="none" stroke="currentColor" ' +
        'stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

    var menuEl = null;
    var activeButton = null;

    function getDataUrl() {
        var script = document.querySelector('script[src*="_static/js/custom.js"]');
        if (!script) {
            return null;
        }
        return script.src.replace(/\/js\/custom\.js(\?.*)?$/, '/data/tool-versions.json');
    }

    function isEnglish() {
        return (document.documentElement.lang || '').toLowerCase().indexOf('en') === 0;
    }

    function text() {
        return isEnglish() ? TEXT.en : TEXT.zh;
    }

    function make(tag, className) {
        var el = document.createElement(tag);
        if (className) {
            el.className = className;
        }
        return el;
    }

    function ensureMenu() {
        if (menuEl) {
            return menuEl;
        }
        menuEl = make('ul', 'tool-dl-menu');
        menuEl.setAttribute('role', 'menu');
        menuEl.hidden = true;
        document.body.appendChild(menuEl);

        // 点击菜单项后收起菜单（链接会在新标签页打开）。
        menuEl.addEventListener('click', function(event) {
            if (event.target.closest && event.target.closest('a')) {
                closeMenu();
            }
        });

        // 上下方向键在版本之间移动，Esc 关闭并把焦点还给触发按钮。
        menuEl.addEventListener('keydown', function(event) {
            var items = Array.prototype.slice.call(menuEl.querySelectorAll('a'));
            var index = items.indexOf(document.activeElement);
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault();
                if (!items.length) {
                    return;
                }
                var next = event.key === 'ArrowDown' ? index + 1 : index - 1;
                if (index < 0) {
                    next = event.key === 'ArrowDown' ? 0 : items.length - 1;
                }
                next = (next + items.length) % items.length;
                items[next].focus();
            } else if (event.key === 'Escape') {
                event.preventDefault();
                closeMenu(true);
            } else if (event.key === 'Tab') {
                closeMenu();
            }
        });

        return menuEl;
    }

    function closeMenu(focusButton) {
        if (!activeButton) {
            return;
        }
        var button = activeButton;
        activeButton = null;
        button.setAttribute('aria-expanded', 'false');
        if (menuEl) {
            menuEl.hidden = true;
        }
        if (focusButton) {
            button.focus();
        }
    }

    function positionMenu(button, menu) {
        var rect = button.getBoundingClientRect();
        var menuWidth = menu.offsetWidth;
        var menuHeight = menu.offsetHeight;
        var left = rect.right - menuWidth;
        var top = rect.bottom + 6;

        if (left + menuWidth > window.innerWidth - 8) {
            left = window.innerWidth - menuWidth - 8;
        }
        if (left < 8) {
            left = 8;
        }
        if (top + menuHeight > window.innerHeight - 8) {
            var above = rect.top - menuHeight - 6;
            top = above > 8 ? above : Math.max(8, window.innerHeight - menuHeight - 8);
        }

        menu.style.left = Math.round(left) + 'px';
        menu.style.top = Math.round(top) + 'px';
        // 让菜单的横向原点靠近按钮，动画从按钮一侧展开。
        menu.style.transformOrigin = (rect.left + rect.width / 2 - left) + 'px top';
    }

    function openMenu(button, tool) {
        var menu = ensureMenu();
        var t = text();
        menu.textContent = '';

        // 标题行：工具名 + 版本数量
        var head = make('li', 'tool-dl-head');
        head.setAttribute('role', 'presentation');
        var name = make('strong');
        name.textContent = tool.name || tool.id;
        var count = make('span');
        count.textContent = tool.versions.length + (/^\s/.test(t.count) ? t.count : ' ' + t.count);
        head.appendChild(name);
        head.appendChild(count);
        menu.appendChild(head);

        tool.versions.forEach(function(item, index) {
            var li = make('li');
            li.setAttribute('role', 'none');

            var link = make('a');
            link.href = item.url;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            link.setAttribute('role', 'menuitem');
            link.title = item.version + (item.date ? ' · ' + item.date : '');

            var ver = make('span', 'tool-dl-ver');
            ver.appendChild(document.createTextNode(item.version));
            if (index === 0) {
                var tag = make('em', 'tool-dl-tag');
                tag.textContent = t.latest;
                ver.appendChild(tag);
            }

            var date = make('span', 'tool-dl-date');
            date.textContent = item.date || '';

            link.appendChild(ver);
            link.appendChild(date);
            link.insertAdjacentHTML('beforeend', DOWNLOAD);
            li.appendChild(link);
            menu.appendChild(li);
        });

        menu.hidden = false;
        positionMenu(button, menu);

        menu._toolId = tool.id;
        button.setAttribute('aria-expanded', 'true');
        activeButton = button;
    }

    function enhance(tools) {
        var t = text();
        var links = document.querySelectorAll('a[href]');

        tools.forEach(function(tool) {
            if (!tool.versions || !tool.versions.length) {
                return;
            }
            var prefixes = tool.url_prefixes || [];
            if (!prefixes.length) {
                return;
            }

            Array.prototype.forEach.call(links, function(link) {
                if (link.closest('.tool-dl')) {
                    return;
                }
                var href = link.href || '';
                var matched = prefixes.some(function(prefix) {
                    return href.indexOf(prefix) === 0;
                });
                if (!matched) {
                    return;
                }

                var wrapper = make('span', 'tool-dl');
                link.parentNode.insertBefore(wrapper, link);
                wrapper.appendChild(link);

                var button = make('button', 'tool-dl-toggle');
                button.type = 'button';
                button.setAttribute('aria-haspopup', 'menu');
                button.setAttribute('aria-expanded', 'false');
                button.setAttribute('aria-label', t.head + ': ' + (tool.name || tool.id));

                var chip = make('span', 'tool-dl-toggle-text');
                chip.textContent = t.chip;
                button.appendChild(chip);
                button.insertAdjacentHTML('beforeend', CHEVRON);
                wrapper.appendChild(button);

                button.addEventListener('click', function(event) {
                    event.preventDefault();
                    if (activeButton === button) {
                        closeMenu();
                        return;
                    }
                    closeMenu();
                    openMenu(button, tool);
                });

                button.addEventListener('keydown', function(event) {
                    if (event.key === 'ArrowDown') {
                        event.preventDefault();
                        if (activeButton !== button) {
                            closeMenu();
                            openMenu(button, tool);
                        }
                        var first = menuEl && menuEl.querySelector('a');
                        if (first) {
                            first.focus();
                        }
                    }
                });
            });
        });

        document.addEventListener('click', function(event) {
            if (!activeButton || !event.target.closest) {
                return;
            }
            if (event.target.closest('.tool-dl') || event.target.closest('.tool-dl-menu')) {
                return;
            }
            closeMenu();
        });

        document.addEventListener('keydown', function(event) {
            if (event.key === 'Escape') {
                closeMenu();
            }
        });

        window.addEventListener('resize', closeMenu);
        window.addEventListener('scroll', closeMenu, true);
    }

    document.addEventListener('DOMContentLoaded', function() {
        if (!document.querySelector('a[href*="downloads.sifli.com/tools/"]')) {
            return;
        }
        var dataUrl = getDataUrl();
        if (!dataUrl) {
            return;
        }
        // 版本清单是静态 JSON，会被浏览器缓存；加时间戳强制每次取最新，
        // 否则改完 tool-versions.json 刷新页面看到的还是旧列表。
        var requestUrl = dataUrl + (dataUrl.indexOf('?') < 0 ? '?' : '&') + 't=' + Date.now();
        fetch(requestUrl, { cache: 'no-store' })
            .then(function(response) {
                return response.ok ? response.json() : null;
            })
            .then(function(data) {
                if (data && data.tools) {
                    enhance(data.tools);
                }
            })
            .catch(function() {
                // 数据缺失时保持原始下载链接，不影响页面使用。
            });
    });
})();
