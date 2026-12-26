(function () {
    'use strict';

    if (window.plugin_my_source_switch) return;
    window.plugin_my_source_switch = true;

    var SOURCES = [
        { id: 'tmdb', title: 'TMDB' },
        { id: 'cub', title: 'CUB' },
        { id: 'filmix', title: 'Filmix' },
        { id: 'pub', title: 'KinoPub' }
    ];

    function openMenu() {
        var controller = Lampa.Controller.enabled().name;
        var current = Lampa.Storage.get('source', 'tmdb');

        // filmix и pub показываются, только если их добавил другой плагин
        var items = SOURCES.filter(function (s) {
            return s.id === 'tmdb' || s.id === 'cub' ||
                (Lampa.Api.sources && Lampa.Api.sources[s.id]);
        }).map(function (s) {
            return { title: s.title, source: s.id, selected: s.id === current };
        });

        Lampa.Select.show({
            title: 'Каталог',
            items: items,
            onSelect: function (item) {
                Lampa.Controller.toggle(controller);
                Lampa.Storage.set('source', item.source);
                Lampa.Activity.replace({
                    source: item.source,
                    title: Lampa.Lang.translate('title_main') + ' - ' + item.title
                });
            },
            onBack: function () {
                Lampa.Controller.toggle(controller);
            }
        });
    }

    function addButton() {
        var button = $('<div class="head__action selector my-source-switch">' +
            '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2">' +
            '<path d="M4 7h14l-4-4M20 17H6l4 4"/></svg></div>');
        button.on('hover:enter', openMenu);
        $('.head__actions').prepend(button);
    }

    if (window.appready) addButton();
    else Lampa.Listener.follow('app', function (e) {
        if (e.type === 'ready') addButton();
    });
})();
