(function () {
    'use strict';

    if (window.plugin_my_trailers) return;
    window.plugin_my_trailers = true;

    function clean(text) {
        return String(text || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/g, '');
    }

    function api(path, ok, fail) {
        var url = Lampa.TMDB.api(path + (path.indexOf('?') < 0 ? '?' : '&') +
            'api_key=' + Lampa.TMDB.key() + '&language=ru');
        new Lampa.Reguest().silent(url, ok, fail);
    }

    // Ищем фильм или сериал в TMDB по названию и году
    function find(card, ok) {
        var tv = !!(card.name || card.original_name || card.number_of_seasons);
        var type = tv ? 'tv' : 'movie';
        var name = card.original_name || card.original_title || card.name || card.title;
        var year = parseInt(card.first_air_date || card.release_date || card.year, 10);
        if (!name) return;

        api('search/' + type + '?query=' + encodeURIComponent(name), function (found) {
            var match = ((found && found.results) || []).filter(function (item) {
                var same = [item.original_title, item.original_name, item.title, item.name].some(function (n) {
                    return n && clean(n) === clean(name);
                });
                var itemYear = parseInt(item.release_date || item.first_air_date, 10);
                return same && (!year || !itemYear || Math.abs(year - itemYear) <= 1);
            })[0];
            if (match) ok(type, match.id);
        });
    }

    function play(videos) {
        var controller = Lampa.Controller.enabled().name;
        var items = videos.map(function (v) {
            return {
                title: v.name,
                subtitle: v.iso_639_1 === 'ru' ? 'Русский' : 'Английский',
                id: v.key,
                url: 'https://www.youtube.com/watch?v=' + v.key,
                youtube: true
            };
        });

        Lampa.Select.show({
            title: 'Трейлеры',
            items: items,
            onSelect: function (item) {
                Lampa.Controller.toggle(controller);
                if (Lampa.Platform.is('android') && Lampa.Storage.field('player_launch_trailers') === 'youtube') {
                    Lampa.Android.openYoutube(item.id);
                } else {
                    Lampa.Player.play(item);
                    Lampa.Player.playlist(items);
                }
            },
            onBack: function () {
                Lampa.Controller.toggle(controller);
            }
        });
    }

    Lampa.Listener.follow('full', function (e) {
        if (e.type !== 'complite') return;

        var card = e.data.movie;
        var source = card.source || e.object.source;
        if (source !== 'filmix') return;

        var html = e.object.activity.render();
        if (html.find('.full-start-new__buttons .view--trailer, .my-trailer').length) return;

        find(card, function (type, id) {
            api(type + '/' + id + '/videos?include_video_language=ru,en', function (data) {
                var videos = ((data && data.results) || []).filter(function (v) {
                    return v.site === 'YouTube';
                }).sort(function (a, b) {
                    return (b.iso_639_1 === 'ru') - (a.iso_639_1 === 'ru');
                });
                if (!videos.length || html.find('.my-trailer').length) return;

                var button = $('<div class="full-start__button selector my-trailer">' +
                    '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2">' +
                    '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9l5 3-5 3z"/></svg>' +
                    '<span>Трейлеры</span></div>');
                button.on('hover:enter', function () {
                    play(videos);
                });

                var row = html.find('.full-start-new__buttons');
                var options = row.find('.button--options');
                if (options.length) options.before(button);
                else row.append(button);
            });
        });
    });
})();
