(function () {
    'use strict';

    if (window.plugin_my_start_fix) return;
    window.plugin_my_start_fix = true;

    function start() {
        var source = Lampa.Storage.get('source', 'tmdb');
        if (source === 'tmdb' || source === 'cub') return;

        var tries = 0;
        var timer = setInterval(function () {
            var ready = Lampa.Api.sources && Lampa.Api.sources[source];
            var active = Lampa.Activity.active();

            // ждём не дольше 20 секунд
            if (++tries > 40) clearInterval(timer);
            if (!ready || !active) return;
            clearInterval(timer);

            // если уже перешли в другой раздел или сменили источник, не мешаем
            if (active.component !== 'main' || Lampa.Storage.get('source', 'tmdb') !== source) return;

            Lampa.Activity.replace({
                source: source,
                title: active.title
            });
        }, 500);
    }

    if (window.appready) start();
    else Lampa.Listener.follow('app', function (e) {
        if (e.type === 'ready') start();
    });
})();
