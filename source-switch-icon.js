(function () {
    'use strict';

    if (window.plugin_my_source_switch_2) return;
    window.plugin_my_source_switch_2 = true;

    // Порядок кнопок слева направо
    var SOURCES = [
        { id: 'filmix', title: 'Filmix', label: 'FX' },
        { id: 'pub', title: 'KinoPub', label: 'KP' },
        { id: 'tmdb', title: 'TMDB', label: 'TM' },
        { id: 'cub', title: 'CUB', label: 'CB' }
    ];

    var DEFAULT = 'filmix'; // каталог при запуске
    var picked = false;

    function available(id) {
        return id === 'tmdb' || id === 'cub' ||
            !!(Lampa.Api.sources && Lampa.Api.sources[id]);
    }

    function openSource(s) {
        if (!available(s.id)) {
            Lampa.Noty.show('Источник ' + s.title + ' не подключён');
            return;
        }
        picked = true;
        Lampa.Storage.set('source', s.id);
        showMain(s.id, s.title);
    }

    // Из карточки или другого раздела открываем главную выбранного каталога
    function showMain(id, title) {
        var page = {
            url: '',
            component: 'main',
            source: id,
            page: 1,
            title: Lampa.Lang.translate('title_main') + ' - ' + title
        };
        var active = Lampa.Activity.active();
        if (active && active.component === 'main') Lampa.Activity.replace(page);
        else Lampa.Activity.push(page);
    }

    // При каждом запуске возвращаем Filmix, когда MODS's его подключит
    function openDefault() {
        var tries = 0;
        var timer = setInterval(function () {
            var active = Lampa.Activity.active();
            // ждём не дольше 20 секунд
            if (++tries > 40) clearInterval(timer);
            if (!available(DEFAULT) || !active) return;
            clearInterval(timer);

            // если уже выбрали другой каталог или ушли с главной, не мешаем
            if (picked || active.component !== 'main') return;
            Lampa.Storage.set('source', DEFAULT);
            showMain(DEFAULT, 'Filmix');
        }, 500);
    }

    function icon(s) {
        return '<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">' +
            '<text x="12" y="17" text-anchor="middle" font-family="Arial, sans-serif" ' +
            'font-size="14" font-weight="bold">' + s.label + '</text></svg>';
    }

    function button(html, action) {
        var el = $('<div class="head__action selector">' + html + '</div>');
        el.on('hover:enter', action);
        return el;
    }

    function addButtons() {
        var buttons = SOURCES.map(function (s) {
            return button(icon(s), function () { openSource(s); });
        });

        var head = $('.head__actions');
        buttons.slice().reverse().forEach(function (el) {
            head.prepend(el);
        });
    }

    function start() {
        addButtons();
        openDefault();
    }

    // сразу, чтобы Lampa по возможности стартовала с Filmix
    Lampa.Storage.set('source', DEFAULT);

    if (window.appready) start();
    else Lampa.Listener.follow('app', function (e) {
        if (e.type === 'ready') start();
    });
})();
