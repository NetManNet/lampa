(function () {
    'use strict';

    if (window.plugin_my_head_editor) return;
    window.plugin_my_head_editor = true;

    var KEY = 'my_head_hidden';
    var COMMON = ['head__action', 'selector', 'focus', 'hover', 'active', 'animate', 'hide', 'my-head-off'];
    var NAMES = {
        'open--search': 'Поиск',
        'open--settings': 'Настройки',
        'open--profile': 'Профиль',
        'open--premium': 'Premium',
        'open--feed': 'Лента',
        'notice--icon': 'Уведомления',
        'full--screen': 'Полный экран'
    };

    function hidden() {
        var list = Lampa.Storage.get(KEY, []);
        return Array.isArray(list) ? list : [];
    }

    // Постоянный признак значка: особый класс, а если его нет, то рисунок
    function keyOf(el) {
        var classes = (el.getAttribute('class') || '').split(/\s+/).filter(function (c) {
            return c && COMMON.indexOf(c) < 0;
        });
        if (classes.length) return classes.sort().join(' ');
        var svg = el.querySelector('svg');
        return (svg ? svg.innerHTML : el.innerHTML).replace(/\s+/g, ' ').trim();
    }

    function icons() {
        return $('.head__actions > .head__action').not('.my-head-editor').toArray();
    }

    function apply() {
        var off = hidden();
        icons().forEach(function (el) {
            var key = keyOf(el);
            $(el).toggleClass('my-head-off', key !== 'open--settings' && off.indexOf(key) >= 0);
        });
    }

    function title(el, key, number) {
        var name = 'Значок ' + number;
        Object.keys(NAMES).forEach(function (c) {
            if (key.split(' ').indexOf(c) >= 0) name = NAMES[c];
        });
        var picture = el.querySelector('svg, img');
        return '<span style="display:inline-block;width:1.6em;height:1.6em;vertical-align:middle;margin-right:0.8em">' +
            (picture ? picture.outerHTML : '') + '</span>' + name;
    }

    function openList() {
        var controller = Lampa.Controller.enabled().name;
        var off = hidden();
        var items = [];

        icons().forEach(function (el) {
            var key = keyOf(el);
            // настройки не отключаются, чтобы не потерять к ним доступ
            if (key === 'open--settings' || $(el).hasClass('hide')) return;
            items.push({
                title: title(el, key, items.length + 1),
                key: key,
                checkbox: true,
                checked: off.indexOf(key) < 0
            });
        });

        Lampa.Select.show({
            title: 'Значки шапки (галочка = виден)',
            items: items,
            onCheck: function (item) {
                var list = hidden().filter(function (k) { return k !== item.key; });
                if (!item.checked) list.push(item.key);
                Lampa.Storage.set(KEY, list);
                apply();
            },
            onBack: function () {
                Lampa.Controller.toggle(controller);
            }
        });
    }

    function start() {
        $('body').append('<style>.head__action.my-head-off{display:none !important}</style>');

        var button = $('<div class="head__action selector my-head-editor">' +
            '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2">' +
            '<path d="M4 7h9m4 0h3M4 17h3m4 0h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg></div>');
        button.on('hover:enter', openList);
        $('.head__actions').append(button);

        apply();
        // значки других плагинов появляются позже
        new MutationObserver(apply).observe($('.head__actions')[0], { childList: true, subtree: true });
    }

    if (window.appready) start();
    else Lampa.Listener.follow('app', function (e) {
        if (e.type === 'ready') start();
    });
})();
