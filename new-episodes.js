(function () {
    'use strict';

    if (window.plugin_my_new_episodes) return;
    window.plugin_my_new_episodes = true;

    var KEY = 'my_new_episodes';
    var button;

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

    function fresh() {
        var data = load();
        return shows().filter(function (card) {
            return data[key(card)] && data[key(card)].unread;
        });
    }

    function updateButton() {
        if (button) button.find('.my-count').text(fresh().length || '');
    }

    function check() {
        var queue = shows();
        var found = 0;

        function next() {
            var card = queue.shift();
            if (!card) {
                updateButton();
                if (found) Lampa.Noty.show('Вышли новые серии. Сериалов: ' + found);
                return;
            }
            tmdbId(card, function (id) { api('tv/' + id, function (info) {
                var ep = info && info.last_episode_to_air;
                if (ep) {
                    var data = load();
                    var code = ep.season_number * 1000 + ep.episode_number;
                    var old = data[key(card)];
                    var isNew = !!old && code > old.code;
                    if (isNew) found++;
                    data[key(card)] = {
                        code: code,
                        unread: isNew || !!(old && old.unread),
                        text: 'Сезон ' + ep.season_number + ', серия ' + ep.episode_number
                    };
                    save(data);
                }
                next();
            }, next); }, next);
        }
        next();
    }

    function openList() {
        var controller = Lampa.Controller.enabled().name;
        var data = load();
        var items = fresh().map(function (card) {
            return { title: nameOf(card), subtitle: data[key(card)].text, card: card };
        });

        if (!items.length) {
            Lampa.Noty.show('Новых серий пока нет');
            return;
        }

        Lampa.Select.show({
            title: 'Новые серии',
            items: items,
            onSelect: function (item) {
                Lampa.Controller.toggle(controller);
                var current = load();
                current[key(item.card)].unread = false;
                save(current);
                updateButton();
                Lampa.Activity.push({
                    component: 'full',
                    id: item.card.id,
                    method: 'tv',
                    card: item.card,
                    source: item.card.source || 'tmdb'
                });
            },
            onBack: function () {
                Lampa.Controller.toggle(controller);
            }
        });
    }

    function start() {
        button = $('<div class="head__action selector">' +
            '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2">' +
            '<path d="M6 16V10a6 6 0 0 1 12 0v6l2 2H4zM10 21h4"/></svg>' +
            '<span class="my-count"></span></div>');
        button.on('hover:enter', openList);
        $('.head__actions').prepend(button);
        updateButton();
        setTimeout(check, 5000);
    }

    if (window.appready) start();
    else Lampa.Listener.follow('app', function (e) {
        if (e.type === 'ready') start();
    });
})();
