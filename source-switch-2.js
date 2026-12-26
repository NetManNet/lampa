(function () {
    'use strict';

    if (window.plugin_my_source_switch_2) return;
    window.plugin_my_source_switch_2 = true;

    // Порядок кнопок слева направо
    var SOURCES = [
        { id: 'filmix', title: 'Filmix', label: 'FX', color: '#2f7cf6' },
        { id: 'pub', title: 'KinoPub', label: 'KP', color: '#e5484d' },
        { id: 'tmdb', title: 'TMDB', label: 'TM', color: '#12a594' },
        { id: 'cub', title: 'CUB', label: 'CB', color: '#e8890c' }
    ];

    function available(id) {
        return id === 'tmdb' || id === 'cub' ||
            !!(Lampa.Api.sources && Lampa.Api.sources[id]);
    }

    function openSource(s) {
        if (!available(s.id)) {
            Lampa.Noty.show('Источник ' + s.title + ' не подключён');
            return;
        }
        Lampa.Storage.set('source', s.id);
        Lampa.Activity.replace({
            source: s.id,
            title: Lampa.Lang.translate('title_main') + ' - ' + s.title
        });
    }

    function openMenu() {
        var controller = Lampa.Controller.enabled().name;
        var current = Lampa.Storage.get('source', 'tmdb');
        var items = SOURCES.filter(function (s) {
            return available(s.id);
        }).map(function (s) {
            return { title: s.title, source: s, selected: s.id === current };
        });

        Lampa.Select.show({
            title: 'Каталог',
            items: items,
            onSelect: function (item) {
                Lampa.Controller.toggle(controller);
                openSource(item.source);
            },
            onBack: function () {
                Lampa.Controller.toggle(controller);
            }
        });
    }

    function icon(s) {
        return '<svg viewBox="0 0 24 24" width="24" height="24">' +
            '<rect width="24" height="24" rx="6" fill="' + s.color + '"/>' +
            '<text x="12" y="16" text-anchor="middle" font-family="Arial, sans-serif" ' +
            'font-size="11" font-weight="bold" fill="#fff">' + s.label + '</text></svg>';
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

        buttons.push(button(
            '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2">' +
            '<path d="M4 7h14l-4-4M20 17H6l4 4"/></svg>', openMenu));

        var head = $('.head__actions');
        buttons.slice().reverse().forEach(function (el) {
            head.prepend(el);
        });
    }

    if (window.appready) addButtons();
    else Lampa.Listener.follow('app', function (e) {
        if (e.type === 'ready') addButtons();
    });
})();
