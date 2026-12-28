(function () {
    'use strict';

    if (window.plugin_my_filmix_reactions) return;
    window.plugin_my_filmix_reactions = true;

    // соответствие "movie_номерFilmix" → номер TMDB
    var ids = {};

    function clean(text) {
        return String(text || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/g, '');
    }

    function findId(card, type, ok, fail) {
        var name = card.original_name || card.original_title || card.name || card.title;
        var year = parseInt(card.first_air_date || card.release_date || card.year, 10);
        if (!name) return fail();

        var url = Lampa.TMDB.api('search/' + type + '?query=' + encodeURIComponent(name) +
            '&api_key=' + Lampa.TMDB.key() + '&language=ru');

        new Lampa.Reguest().silent(url, function (found) {
            var match = ((found && found.results) || []).filter(function (item) {
                var same = [item.original_title, item.original_name, item.title, item.name].some(function (n) {
                    return n && clean(n) === clean(name);
                });
                var itemYear = parseInt(item.release_date || item.first_air_date, 10);
                return same && (!year || !itemYear || Math.abs(year - itemYear) <= 1);
            })[0];
            if (match) ok(match.id);
            else fail();
        }, fail);
    }

    // Подставляем номер TMDB вместо номера Filmix
    function swap(params) {
        var id = params && ids[params.method + '_' + params.id];
        return id ? Object.assign({}, params, { id: id }) : params;
    }

    function install() {
        var cub = Lampa.Api.sources.cub;

        var full = Lampa.Api.full;
        Lampa.Api.full = function (params, oncomplete, onerror) {
            var source = params.source || (params.card && params.card.source);
            if (source !== 'filmix') return full.apply(this, arguments);

            return full.call(this, params, function (data) {
                if (!data || !data.movie) return oncomplete(data);

                var finished = false;
                var timer = setTimeout(done, 7000); // карточка не должна зависнуть

                function done() {
                    if (finished) return;
                    finished = true;
                    clearTimeout(timer);
                    oncomplete(data);
                }

                var type = params.method === 'tv' || data.movie.name ? 'tv' : 'movie';

                findId(data.movie, type, function (tmdb) {
                    var key = type + '_' + data.movie.id;
                    var query = { method: type, id: tmdb };
                    var left = 2;
                    ids[key] = tmdb;

                    function step() {
                        if (--left === 0) done();
                    }

                    cub.reactionsGet(query, function (json) {
                        data.reactions = json;
                        step();
                    });
                    cub.discussGet(query, function (json) {
                        data.discuss = json;
                        step();
                    }, step);
                }, done);
            }, onerror);
        };

        // «Все комментарии» и постановка реакции
        var get = cub.discussGet;
        cub.discussGet = function (params, ok, fail) {
            return get.call(this, swap(params), ok, fail);
        };

        var add = cub.reactionsAdd;
        cub.reactionsAdd = function (params, ok, fail) {
            return add.call(this, swap(params), ok, fail);
        };

        // Отправка своего комментария
        var api = Lampa.Account && Lampa.Account.Api;
        if (api && api.load) {
            var load = api.load;
            api.load = function (path, options, body) {
                if (path === 'discuss/add' && body && ids[body.id]) {
                    body.id = body.id.split('_')[0] + '_' + ids[body.id];
                }
                return load.apply(this, arguments);
            };
        }
    }

    if (window.appready) install();
    else Lampa.Listener.follow('app', function (e) {
        if (e.type === 'ready') install();
    });
})();
