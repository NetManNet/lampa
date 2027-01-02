(function () {
    'use strict';

    if (window.plugin_my_source_switch_2) return;
    window.plugin_my_source_switch_2 = true;

    // Порядок кнопок слева направо
    var SOURCES = [
        { id: 'filmix', title: 'FILMIX', label: 'FX' },
        { id: 'pub', title: 'KINOPUB', label: 'KP' },
        { id: 'tmdb', title: 'TMDB', label: 'TM' },
        { id: 'cub', title: 'CUB', label: 'CB' }
    ];

    var picked = false;
    var ours = false;
    var BACKUP = 'my_source_default'; // каталог из настроек до переключения

    function restore() {
        var saved = Lampa.Storage.get(BACKUP, '');
        if (!saved) return;
        ours = true;
        Lampa.Storage.set('source', saved);
        ours = false;
        Lampa.Storage.set(BACKUP, '');
    }

    // сменили каталог в настройках вручную: это новый стартовый
    Lampa.Storage.listener.follow('change', function (e) {
        if (e.name === 'source' && !ours) Lampa.Storage.set(BACKUP, '');
    });

    // при запуске возвращаем каталог из настроек
    restore();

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
        // чтобы левое меню открывало тот же каталог
        if (!Lampa.Storage.get(BACKUP, '')) Lampa.Storage.set(BACKUP, Lampa.Storage.get('source', 'tmdb'));
        ours = true;
        Lampa.Storage.set('source', s.id);
        ours = false;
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

    // Исправление запуска: ждём каталог из настроек и перезагружаем главную
    function fixStart() {
        var saved = Lampa.Storage.get('source', 'tmdb');
        if (saved === 'tmdb' || saved === 'cub') return;

        var tries = 0;
        var timer = setInterval(function () {
            var active = Lampa.Activity.active();
            // ждём не дольше 20 секунд
            if (++tries > 40) clearInterval(timer);
            if (!available(saved) || !active) return;
            clearInterval(timer);

            // если уже выбрали другой каталог или ушли с главной, не мешаем
            if (picked || active.component !== 'main') return;
            var found = SOURCES.filter(function (s) { return s.id === saved; })[0];
            showMain(saved, found ? found.title : saved);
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
        fixStart();
    }

    if (window.appready) start();
    else Lampa.Listener.follow('app', function (e) {
        if (e.type === 'ready') start();
    });
})();
