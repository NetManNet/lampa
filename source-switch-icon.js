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

    if (window.appready) addButtons();
    else Lampa.Listener.follow('app', function (e) {
        if (e.type === 'ready') addButtons();
    });
})();
