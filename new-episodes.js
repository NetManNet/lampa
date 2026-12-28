(function () {
    'use strict';

    if (window.plugin_my_new_episodes) return;
    window.plugin_my_new_episodes = true;

    var KEY = 'my_new_episodes';

    function load() {
        var data = Lampa.Storage.get(KEY, {});
        return data && typeof data === 'object' ? data : {};
    }

    function save(data) {
        Lampa.Storage.set(KEY, data);
    }

    function key(card) {
        return (card.source || 'tmdb') + ':' + card.id;
    }

    function fromTmdb(card) {
        var source = card.source || 'tmdb';
        return source === 'tmdb' || source === 'cub';
    }

    function nameOf(card) {
        return card.name || card.title || card.original_name || card.original_title;
    }

    function clean(text) {
        return String(text || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/g, '');
    }

    function api(path, ok, fail) {
        var url = Lampa.TMDB.api(path + (path.indexOf('?') < 0 ? '?' : '&') +
            'api_key=' + Lampa.TMDB.key() + '&language=ru');
        new Lampa.Reguest().silent(url, ok, fail);
    }

    // Номер сериала в TMDB: для Filmix и KinoPub ищем по названию и году
    function tmdbId(card, ok, fail) {
        if (fromTmdb(card)) return ok(card.id);

        var name = card.original_name || card.original_title || nameOf(card);
        var year = parseInt(card.first_air_date || card.release_date || card.year, 10);
        if (!name) return fail();

        api('search/tv?query=' + encodeURIComponent(name), function (found) {
            var match = ((found && found.results) || []).filter(function (item) {
                var same = clean(item.original_name) === clean(name) || clean(item.name) === clean(name);
                var itemYear = parseInt(item.first_air_date, 10);
                return same && (!year || !itemYear || Math.abs(year - itemYear) <= 1);
            })[0];
            if (match) ok(match.id);
            else fail();
        }, fail);
    }

    // Сериалы из «Позже» и «Закладок»
    function shows() {
        var seen = {};
        var list = [];
        ['wath', 'book'].forEach(function (type) {
            (Lampa.Favorite.get({ type: type }) || []).forEach(function (card) {
                // у TMDB и CUB фильмы отсеиваем сразу
                if (fromTmdb(card) && !(card.name || card.original_name)) return;
                if (seen[key(card)]) return;
                seen[key(card)] = true;
                list.push(card);
            });
        });
        return list;
    }

    // Уведомление в стандартный колокольчик Lampa
    function notify(card, season, episode) {
        Lampa.Notice.pushNotice('lampa', {
            id: 'ep:' + key(card) + ':' + season + ':' + episode,
            from: 'new-episodes',
            title: nameOf(card),
            text: 'Вышла новая серия: сезон ' + season + ', серия ' + episode,
            time: Date.now(),
            card: card,
            method: 'tv'
        });
    }

    function check() {
        var queue = shows();

        function next() {
            var card = queue.shift();
            if (!card) return;
            tmdbId(card, function (id) { api('tv/' + id, function (info) {
                var ep = info && info.last_episode_to_air;
                if (ep) {
                    var data = load();
                    var code = ep.season_number * 1000 + ep.episode_number;
                    var old = data[key(card)];
                    if (old && code > old.code) notify(card, ep.season_number, ep.episode_number);
                    data[key(card)] = { code: code };
                    save(data);
                }
                next();
            }, next); }, next);
        }
        next();
    }

    function start() {
        setTimeout(check, 5000);
    }

    if (window.appready) start();
    else Lampa.Listener.follow('app', function (e) {
        if (e.type === 'ready') start();
    });
})();
