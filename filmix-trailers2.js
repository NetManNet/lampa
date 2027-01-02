(function () {
    'use strict';

    if (window.plugin_my_trailers) return;
    window.plugin_my_trailers = true;

    function clean(text) {
        return String(text || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/g, '');
    }

    function api(path, ok, fail) {
        var url = Lampa.TMDB.api(path + (path.indexOf('?') < 0 ? '?' : '&') + 'api_key=' + Lampa.TMDB.key());
        new Lampa.Reguest().silent(url, ok, fail);
    }

    // Трейлеры из TMDB для карточки Filmix
    function videos(card, type, ok, fail) {
        var name = card.original_name || card.original_title || card.name || card.title;
        var year = parseInt(card.first_air_date || card.release_date || card.year, 10);
        if (!name) return fail();

        api('search/' + type + '?query=' + encodeURIComponent(name), function (found) {
            var match = ((found && found.results) || []).filter(function (item) {
                var same = [item.original_title, item.original_name, item.title, item.name].some(function (n) {
                    return n && clean(n) === clean(name);
                });
                var itemYear = parseInt(item.release_date || item.first_air_date, 10);
                return same && (!year || !itemYear || Math.abs(year - itemYear) <= 1);
            })[0];
            if (!match) return fail();

            var lang = Lampa.Storage.field('tmdb_lang') || 'ru';
            api(type + '/' + match.id + '/videos?language=' + lang + '&include_video_language=' + lang + ',en', function (data) {
                ok({
                    results: ((data && data.results) || []).filter(function (v) {
                        return v.site === 'YouTube';
                    })
                });
            }, fail);
        }, fail);
    }

    function install() {
        // трейлеры YouTube всегда во встроенном плеере
        var play = Lampa.Player.play;
        Lampa.Player.play = function (data) {
            if (data && data.youtube && String(data.url).indexOf('youtube.com') >= 0) {
                Lampa.Player.runas('lampa');
                data.launch_player = 'lampa';
            }
            return play.apply(this, arguments);
        };

        var full = Lampa.Api.full;

        Lampa.Api.full = function (params, oncomplete, onerror) {
            var source = params.source || (params.card && params.card.source);
            if (source !== 'filmix') return full.apply(this, arguments);

            return full.call(this, params, function (data) {
                if (!data || !data.movie || (data.videos && data.videos.results && data.videos.results.length)) {
                    return oncomplete(data);
                }

                var finished = false;
                var timer = setTimeout(done, 5000); // карточка не должна зависнуть

                function done() {
                    if (finished) return;
                    finished = true;
                    clearTimeout(timer);
                    oncomplete(data);
                }

                var type = params.method === 'tv' || data.movie.name ? 'tv' : 'movie';

                videos(data.movie, type, function (result) {
                    if (!finished) data.videos = result;
                    done();
                }, done);
            }, onerror);
        };
    }

    if (window.appready) install();
    else Lampa.Listener.follow('app', function (e) {
        if (e.type === 'ready') install();
    });
})();
